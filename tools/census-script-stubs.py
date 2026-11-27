"""Census of server responsibilities stripped from the shipped client script.

File-only: reads the inspected script bundle, never a process. The client build
replaced server-only bodies with one of three shapes:

  rejected  { throw new Error('Cannot access X on Client'); }
  asserted  { assert(false); } followed by a default return
  empty     a Server* request endpoint with no body

Listing every one gives the complete set of class A gaps (see
FIRST-PRINCIPLES.md) instead of finding them one playtest at a time. A listed
function is missing in the client; whether Practice needs it is a separate
judgement, hinted here by whether a local adapter already mentions it.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / 'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js'
OUT = ROOT / 'runtime/offline-restoration/script-stub-census.json'

lines = BUNDLE.read_text(encoding='utf-8', errors='replace').splitlines()
module_re = re.compile(r'^/\*\*\*/ "([^"]+)":')
method_re = re.compile(r'^    (static |async |static async )?([A-Za-z_$][\w$]*)\(([^)]*)\) \{$')
adapters = ''.join(p.read_text(encoding='utf-8', errors='replace') for p in (ROOT / 'mod').rglob('*.js'))

module = ''
found = []
for i, line in enumerate(lines):
    m = module_re.match(line)
    if m:
        module = m.group(1).split('ScriptSource/')[-1]
        continue
    m = method_re.match(line)
    if not m or m.group(2) in ('if', 'for', 'while', 'switch', 'catch', 'function', 'constructor'):
        continue
    name = m.group(2)
    body = [l.strip() for l in lines[i + 1:i + 5]]
    kind = None
    if body and body[0] == '}' and name.startswith('Server'):
        kind = 'empty'
    elif len(body) >= 3 and body[0] == '{' and body[2] == '}':
        if body[1].startswith('throw new Error(') and 'on Client' in body[1]:
            kind = 'rejected'
        elif re.fullmatch(r'\(0, \w+\.assert\)\(false\);', body[1]):
            kind = 'asserted'
    if kind:
        found.append({'line': i + 1, 'module': module, 'function': name, 'kind': kind,
                      'adapterMentions': bool(re.search(r'\b' + re.escape(name) + r'\b', adapters))})

by_kind = Counter(f['kind'] for f in found)
by_module = Counter(f['module'] for f in found)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({'source': str(BUNDLE.relative_to(ROOT)).replace('\\', '/'), 'lines': len(lines),
                           'total': len(found), 'byKind': by_kind, 'functions': found}, indent=1), encoding='utf-8')
print(f'{len(found)} stripped functions: {dict(by_kind)}; {sum(f["adapterMentions"] for f in found)} already named by a local adapter')
print('top modules:')
for name, count in by_module.most_common(25):
    print(f'  {count:4d}  {name}')
if '--list' in sys.argv:
    for f in found:
        print(f"{f['line']:7d} {f['kind']:8s} {'*' if f['adapterMentions'] else ' '} {f['function']}  [{f['module']}]")
