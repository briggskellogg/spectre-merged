"""Read indexed original JS methods from disk, without querying the game."""
import argparse
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('owner')
parser.add_argument('methods',nargs='*')
args=parser.parse_args()
index=json.loads((root/'runtime/offline-restoration/source-index.json').read_text())
rows=[r for r in index['methods'] if r['owner']==args.owner and (not args.methods or r['method'] in args.methods)]
if not rows: raise SystemExit('No indexed method found')
if not args.methods:
    print(json.dumps(rows,indent=2))
else:
    lines=(root/'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js').read_text(encoding='utf-8').splitlines()
    for row in rows:
        print(f"{row['owner']}.{row['method']} {row['line']}..{row['endLine']}")
        for n in range(row['line']-1,row['endLine']):
            print(f'{n+1}: {lines[n]}')
