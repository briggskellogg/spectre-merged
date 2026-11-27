"""Correlate saved native instructions with saved reflection/component evidence.

No process APIs, DLL loading, input, network or game startup. Assertions establish
only the candidate's identity and scope, never audiovisual acceptance.
"""
import csv
import hashlib
import json
import struct
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'runtime/python-libs'))
from capstone import Cs, CS_ARCH_X86, CS_MODE_64
from capstone.x86 import X86_OP_IMM, X86_OP_MEM

data = (ROOT / 'runtime/client-image.bin').read_bytes()
md = Cs(CS_ARCH_X86, CS_MODE_64)
md.detail = True
start, end = 0x34340b0, 0x3434442
instructions = list(md.disasm(data[start:end], start))
assert sum(i.size for i in instructions) == end-start
assert instructions[-1].address + instructions[-1].size == end
by_address = {i.address: i for i in instructions}
assert data[0x343432d:0x3434334].hex() == '80bb1401000003'
branch = by_address[0x3434341]
assert branch.mnemonic == 'je' and branch.size == 2 and branch.operands[0].imm == 0x3434353
assert by_address[0x3434346].mnemonic == by_address[0x343434e].mnemonic == 'call'
assert by_address[0x3434346].operands[0].imm == 0x3440980
assert by_address[0x343434e].operands[0].imm == 0x3441440
# One original Tick call can be redirected; duplicate dispatch is forbidden.
tick = list(md.disasm(data[0x3431070:0x3431228], 0x3431070))
sites = [i.address for i in tick if i.mnemonic == 'call' and
         i.operands[0].type == X86_OP_IMM and i.operands[0].imm == start]
assert len(sites) == 1

properties = {}
with (ROOT / 'logs/optic-properties.tsv').open(encoding='utf-8') as stream:
    for row in csv.reader(stream, delimiter='\t'):
        if len(row) >= 5 and row[0] == 'SpectreWeapon':
            properties[int(row[3])] = row[1]
components = None
for line in (ROOT / 'runtime/current-weapon-components.txt').read_text(encoding='utf-8').splitlines():
    if line.startswith('{'):
        value = json.loads(line)
        if 'weapon' in value:
            components = dict(value['weapon'])
assert components is not None
evidence = []
for function, finish, field in [(0x3440980, 0x34413f5, 0x1568), (0x3441440, 0x34418eb, 0x14e8)]:
    # Explicit disassembly windows, not claimed unwind function bounds.
    decoded = list(md.disasm(data[function:finish], function))
    reads = [hex(i.address) for i in decoded if any(
        o.type == X86_OP_MEM and o.mem.disp == field for o in i.operands)]
    name = properties[field]
    value = components[name]
    assert reads and 'UNiagaraComponent' in value
    evidence.append({'calleeRva': hex(function), 'fieldOffset': hex(field),
                     'savedPropertyName': name, 'savedValue': value, 'fieldReferences': reads})
assert 'NS_MuzzleFlash_AR' in components[properties[0x14d0]]
report = {
    'scope': 'Opt-in original weapon effects update, not full weapon restoration',
    'gameLaunched': False, 'processAttached': False, 'liveVerified': False,
    'savedImageSha256': hashlib.sha256(data).hexdigest(),
    'candidateFunction': {'start': hex(start), 'end': hex(end),
        'boundaryEvidence': 'Contiguous decoded instructions including cold initialization; live unwind coverage must still verify exactly',
        'sha256': hashlib.sha256(data[start:end]).hexdigest()},
    'changedBranch': {'rva': hex(branch.address), 'original': branch.bytes.hex(),
        'candidate': '9090', 'meaning': 'Do not skip the two original Niagara updates solely because this local weapon has Role=Authority'},
    'originalTickCallSite': hex(sites[0]),
    'componentEvidence': evidence,
    'preserved': ['dirty flag and owner/mesh guards', 'original first/third-person selection',
        'original component attachment, transforms and authored Niagara parameters',
        'weapon/actor authority', 'original shot, damage, recoil and sound computations',
        'original executable bytes', 'v47 DLL retained on disk'],
    'limits': ['Not evidence that muzzle/fire state events reach these components.',
        'Not a firing audio fix or a recoil fix.',
        'Not an established cause of movement/loading blackouts.',
        'Runtime hash/unwind verification can reject the candidate; no fallback byte patches.',
        'Saved component sample comes from an earlier rifle session, not a fresh observation.']
}
# A second isolated candidate restores the original firing event's ViewState
# impulse and sound start/update/stop paths. These are code identities, not a
# claim that the native virtual event is reached in standalone gameplay.
fire_start,fire_end=0x343fb70,0x3440027
fire=list(md.disasm(data[fire_start:fire_end],fire_start))
assert sum(i.size for i in fire)==fire_end-fire_start
for offset,target in [(0x9f0,fire_start),(0x9f8,0x3440030)]:
    assert struct.unpack_from('<Q',data,0x76ab4e8+offset)[0]==0x7ff7831e0000+target
calls={i.address:i.operands[0].imm for i in fire if i.mnemonic=='call' and i.operands[0].type==X86_OP_IMM}
assert calls[0x343fdae]==0x345c390 and calls[0x343fe5f]==0x3442600
with (ROOT/'logs/range-properties.tsv').open(encoding='utf-8') as stream:
    pawn_props={int(r[3]):r[1] for r in csv.reader(stream,delimiter='\t') if len(r)>=5 and r[0]=='SpectrePlayerPawn'}
assert pawn_props[0x520]=='ViewState'
assert data[0x343fd56:0x343fd5d].hex()=='488b9a20050000'
assert data[0x343fc26:0x343fc2d].hex()=='c6873c15000001'
report['firingCandidate']={
    'version':'v49', 'gameplayVerified':False,
    'virtualSlots':{'start':'0x9f0','stop':'0x9f8'},
    'startRva':hex(fire_start),'soundRva':'0x3442600','stopRva':'0x3440030',
    'viewEvent':{'call':'0x343fdae','callee':'0x345c390','owner':'pawn.ViewState at +0x520',
        'authorityBranch':'0x343fd42','predictedStateBranchPreserved':'0x343fd48',
        'limit':'Original view impulse; does not establish restored ballistic recoil or camera rendering.'},
    'sound':{'dispatchCalls':['0x3426bc0','0x3428780'],'updateCall':'0x3429150','stopCall':'0x3429970',
        'activeSoundId':'weapon+0x163c','originalEventAndParametersPreserved':True,
        'branches':['0x3442a09','0x3442d76','0x3442ee2','0x3440162'],
        'limit':'Original local delivery is still gated by its RPC/component/assets; audibility is unverified.'},
    'effectsDirtyFlag':'Original firing event sets weapon+0x153c at 0x343fc26; candidate never forces that flag.',
    'requiredLiveChecks':['Verify all copied-function unwind ranges before enabling input.',
        'Tap/burst/automatic fire: hear start, sustained sound and clean stop exactly once.',
        'Release, reload, weapon switch, body switch, death and menu return stop any active loop.',
        'Compare original view kick, aim/recoil pattern, ADS modes and cosmetic firing upgrade.',
        'No result here establishes elimination of movement/loading blackouts.']
}
output = ROOT / 'runtime/offline-restoration/weapon-effects-candidate.json'
output.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(json.dumps({'report': str(output), 'originalCallsVerified': len(sites),
                  'niagaraComponentsCorrelated': len(evidence), 'liveVerified': False}))
