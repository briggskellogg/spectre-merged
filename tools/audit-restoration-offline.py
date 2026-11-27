"""Index shipped local evidence. Never launch or attach to any process.

PAK listings show named entries, not decoded package validity or runtime loading.
Method classification is conservative and limited to emitted, line-formatted JS.
"""
from pathlib import Path
from collections import Counter
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / 'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js'
OUT = ROOT / 'runtime/offline-restoration'

def shipped_methods(lines):
    module = owner = ''
    methods = []
    modules = []
    for index, line in enumerate(lines):
        header = re.match(r'^/\*\*\*/ "([^"]+)":', line)
        if header:
            module = header[1]
            owner = ''
            modules.append({'module': module, 'line': index + 1})
        cls = re.match(r'^(?:let \w+ = (?:\w+ = )?class|class) (\w+)', line)
        if cls:
            owner = cls[1]
        method = re.match(r'^    (?:static )?(\w+)\((.*)\) \{$', line)
        if not method or not owner:
            continue
        end = index + 1
        while end < len(lines) and lines[end] != '    }':
            end += 1
        if end == len(lines):
            raise ValueError(f'Unterminated emitted method at {index+1}')
        body = '\n'.join(lines[index + 1:end]).strip()
        kind = 'body-present-not-behavior-tested'
        if not body:
            kind = 'empty-method-not-proof-of-missing-override'
        elif re.fullmatch(r"\{\s*throw new Error\('Cannot access [^']+ on Client'\);\s*\}", body):
            kind = 'explicit-client-rejection'
        elif re.fullmatch(r'\{\s*\(0, Assert_1.assert\)\(false\);\s*\}\s*return null;', body):
            kind = 'unconditional-null-assertion'
        elif re.fullmatch(r'\{\s*\}', body):
            kind = 'empty-emitted-block'
        methods.append({'module': module, 'owner': owner, 'method': method[1], 'parameters': method[2],
                        'line': index + 1, 'endLine': end + 1, 'kind': kind})
    return modules, methods

def listed_paths(path):
    result = set()
    for line in path.read_text(encoding='utf-8', errors='replace').splitlines():
        match = re.match(r'^  [0-9a-fA-F]+\s+\d+\s+(.+)$', line)
        if match:
            result.add(match[1].replace('\\', '/'))
    return sorted(result)

def main():
    OUT.mkdir(exist_ok=True)
    source = BUNDLE.read_text(encoding='utf-8')
    modules, methods = shipped_methods(source.splitlines())
    assets = sorted(set(listed_paths(ROOT/'logs/pak-file-list.txt')) | set(listed_paths(ROOT/'logs/map-file-list.txt')))
    maps = {}
    for path in assets:
        match = re.match(r'Spectre/Content/Maps/Production/([^/]+)/([^/]+)\.umap$', path)
        if match:
            maps.setdefault(match[1], []).append(path)
    map_rows = []
    for name, paths in maps.items():
        found = {}
        for layer in ('P', 'Gameplay', 'Collision', 'Audio', 'ASpawn', 'DSpawn', 'MatchIntro', 'Navmesh'):
            found[layer] = [p for p in paths if Path(p).stem.casefold() == (name + '_' + layer).casefold()]
        map_rows.append({'codename': name, 'listedMaps': len(paths), 'layers': found,
                         'requiredLayerScore': sum(bool(found[k]) for k in ('P','Gameplay','Collision','Audio','ASpawn','DSpawn','MatchIntro')),
                         'paths': paths, 'validity': 'listing-only; package imports and live streaming unverified'})
    map_rows.sort(key=lambda x: (-x['requiredLayerScore'], x['codename']))
    audio = [p for p in assets if '/WwiseAudio/' in p]
    banks = [p for p in audio if p.endswith('.bnk')]
    firing = [p for p in banks if re.search(r'_Fire_(?:1P|3P|3p)', p)]
    cosmetics = [p for p in assets if re.search(r'/(?:Cosmetics|CosmeticItems|WeaponSkins|Skins|Customization)/', p, re.I)]
    config = (ROOT/'runtime/inspected-assets/Spectre/Config/DefaultGame.ini').read_text(encoding='utf-8-sig')
    level_config = [{'line': i+1, 'text': line} for i,line in enumerate(config.splitlines()) if 'LevelDescriptions=' in line]
    relevant = [m for m in methods if any(s in m['module'] for s in ('/GameModes/','/GameStates/','/Defusal/','/Sounds/','/Weapons/','/CharacterCustomization/'))]
    classes = ['JS_MatchGameMode','JS_DefusalGameMode','JS_MatchGameState','JS_DefusalGameState','JS_DefusalObjectiveManager','JS_SpectreWeapon','JS_GameplaySounds','JS_GameplaySoundsDefusal']
    summary = {
        'gameLaunched': False, 'processAttached': False,
        'bundleSha256': hashlib.sha256(source.encode()).hexdigest(),
        'limitation': 'Existing local listings only; not an archive-wide integrity or gameplay certification. Empty JS overrides may intentionally defer to native code.',
        'counts': {'modules':len(modules),'methods':len(methods),'listedAssets':len(assets),'productionMapFolders':len(maps),'audioBanks':len(banks),'firingBanks':len(firing),'cosmeticNamedAssets':len(cosmetics)},
        'methodKinds':dict(Counter(m['kind'] for m in methods)),
        'keyClasses':{cls:[m for m in methods if m['owner']==cls] for cls in classes},
        'maps':map_rows,'levelDescriptionConfig':level_config,
        'audio':{'initBankListed':any(p.endswith('/Init.bnk') for p in banks),'firingBanks':firing},
        'relevantMissingCandidates':[m for m in relevant if m['kind']!='body-present-not-behavior-tested']
    }
    for filename,data in [('audit.json',summary),('source-index.json',{'modules':modules,'methods':methods}),('asset-index.json',assets),('cosmetic-assets.json',cosmetics)]:
        (OUT/filename).write_text(json.dumps(data,indent=2),encoding='utf-8')
    print(json.dumps({'counts':summary['counts'],'maps':[{'name':r['codename'],'layers':r['requiredLayerScore'],'listedMaps':r['listedMaps']} for r in map_rows], 'gameLaunched':False}))

if __name__ == '__main__':
    main()
