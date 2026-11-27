"""Read local artifacts only. Never launch or attach to a game process."""
from pathlib import Path
import hashlib
import json
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / 'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js'
EXPECTED_CLIENT = '8119b255755d4b537b0adcaa4eacb5d6cb8bf1aa6c16c684758cfc19d84abd55'

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()

lines = BUNDLE.read_text(encoding='utf-8').splitlines()
methods = []
owner = module = ''
for index, line in enumerate(lines):
    if line.startswith('/***/ "'):
        module = line.split('"')[1]
    cls = re.match(r'(?:let \w+ = (?:\w+ = )?class|class) (\w+)', line)
    if cls:
        owner = cls.group(1)
    method = re.match(r'^    (?:static )?(\w+)\(.*\) \{$', line)
    if not method:
        continue
    end = index + 1
    while end < len(lines) and lines[end] != '    }':
        end += 1
    if end == len(lines):
        continue
    body = '\n'.join(lines[index + 1:end]).strip()
    reason = None
    if not body and method.group(1).startswith(('Server', '_Server')):
        reason = 'empty server-named method; implementation absent here, not proof every hook needs code'
    elif re.fullmatch(r"\{\s*throw new Error\('Cannot access [^']+ on Client'\);\s*\}", body):
        reason = 'explicit client-only rejection stub'
    elif re.fullmatch(r'\{\s*\(0, Assert_1.assert\)\(false\);\s*\}\s*return null;', body):
        reason = 'unconditional assertion and null return'
    methods.append({'owner': owner, 'method': method.group(1), 'line': index + 1,
                    'endLine': end + 1, 'module': module, 'missingImplementation': reason})

def reference(owner, name):
    matches = [row for row in methods if row['owner'] == owner and row['method'] == name]
    if len(matches) != 1:
        raise RuntimeError(f'Expected one source method for {owner}.{name}, found {len(matches)}')
    return matches[0]

client = ROOT / 'runtime/client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'
client_hash = digest(client)
if client_hash != EXPECTED_CLIENT:
    raise RuntimeError('Client identity differs; do not use recorded offsets')
image = (ROOT / 'runtime/client-image.bin').read_bytes()
gate_evidence = []
for rva, expected, target, phase in [
    (0x2271ffe, '0f85d1000000', 0x22720d5, 'local input collection'),
    (0x2272744, '0f8510050000', 0x2272c5a, 'local presentation'),
]:
    actual = image[rva:rva + 6]
    decoded_target = rva + 6 + struct.unpack('<i', actual[2:])[0]
    verified = (actual.hex() == expected and decoded_target == target and
                image[rva-7:rva].hex() == '80bb800b000000')
    if not verified:
        raise RuntimeError(f'Unexpected native scheduling instructions at {rva:#x}')
    gate_evidence.append({'phase': phase, 'rva': hex(rva), 'expectedBytes': expected,
                          'skipTarget': hex(target), 'savedImageVerified': verified,
                          'runtimeBehaviorVerified': False})

scope = [
    ('_LibDuality', 'SpawnRedeployDiscForPlayer'),
    ('JS_DualityRedeployDisc', 'StartPawnRedeploy'),
    ('DeployState', 'onCommitRedeploy'),
    ('JS_DualityRedeployDisc', 'OnRedeploySuccess'),
    ('_LibDuality', 'TryDeployPawnToLocation'),
    ('Swap_FinishTransfer', 'tryPossess'),
    ('JS_SpectrePlayerController', 'ServerRequestPurchaseShopItemForSelf'),
    ('JS_SpectrePlayerState', 'HandleServerRequestPurchaseShopItem'),
    ('ShopEconomy', 'HandleWeaponPurchase'),
    ('ShopEconomy', 'GiveWeaponToPawn'),
    ('ShopEconomy', 'HandleArmorPurchase'),
    ('_LibScript', 'GetGameMode'),
]
pak_list = ROOT / 'logs/pak-file-list.txt'
listed_bundles = []
for line in pak_list.read_text(encoding='utf-8').splitlines():
    if line.startswith('  ') and '\\ScriptBundles\\' in line:
        listed_bundles.append(line.split(maxsplit=2)[-1])
report = {
    'scope': 'original two-body training range; offline file analysis only',
    'gameLaunched': False,
    'gameplayRestored': False,
    'clientSha256': client_hash,
    'bundleSha256': digest(BUNDLE),
    'savedMemoryImageSha256': hashlib.sha256(image).hexdigest(),
    'listedScriptBundles': sorted(set(listed_bundles)),
    'listingLimit': 'Only the previously inspected PAK listing is covered; absence is not a complete archive-wide proof.',
    'sourceEvidence': [reference(*item) for item in scope],
    'explicitStubsAndEmptyServerMethods': [row for row in methods if row['missingImplementation']],
    'nativeSchedulingCandidate': gate_evidence,
    'retiredFromStartup': ['setup-squad.js', 'squad-pucks.js', 'local-controls.js',
                           'local-armory.js', 'local-combat.js', 'squad-labels.js'],
    'requiredInGameChecks': ['sustained WASD movement with no blackouts or jumps',
        'camera follows original input while walking and crouching', 'jump, land, slopes, stairs and collision',
        'native two-body swap both directions with separate health and inventory',
        'original puck throw, bounce, invalid landing, timed redeploy and cancellation',
        'each original gun: equip, fire modes, ADS, reload, recoil, spread, damage and penetration',
        'original buy menu, both-body inventory assignment, refund and armor',
        'fresh restart and extended session stability'],
}
output = ROOT / 'logs/recovery-audit.json'
output.write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps({'report': str(output), 'sourceReferences': len(report['sourceEvidence']),
                  'stubCandidates': len(report['explicitStubsAndEmptyServerMethods']),
                  'nativeGatesVerified': len(gate_evidence), 'gameLaunched': False,
                  'gameplayRestored': False}))
