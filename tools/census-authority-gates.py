"""Census of actor-role comparisons in the saved client image.

File-only: reads runtime/client-image.bin, never a process. Every presentation
branch restored so far (weapon effects, firing view impulse and sound, optic
zoom, hit and trail cues) was skipped by the same idiom: a compare of the actor
role byte at +0x114 against 3 (authority). This lists every such compare, groups
nearby ones, and marks those inside a function that already has a verified
local copy.

Limits, stated so the numbers are not over-read:
- A hit is a place the code distinguishes authority from client. Whether it
  guards presentation (unlock) or simulation (keep) is NOT decided here.
- Only the direct form `cmp byte ptr [reg+0x114], imm8` is matched. Code that
  loads the role into a register first is counted separately, not located.
- Other structures with a byte at +0x114 can produce false positives.
- The saved image's unwind table is blank and functions are not padded apart,
  so hits are grouped into clusters of nearby compares, not exact functions.
"""
import json
import re
import struct
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMAGE = ROOT / 'runtime/client-image.bin'
OUT = ROOT / 'runtime/offline-restoration/authority-gate-census.json'
ROLE_OFFSET = 0x114

data = IMAGE.read_bytes()
pe = struct.unpack_from('<I', data, 0x3c)[0]
assert data[pe:pe + 4] == b'PE\0\0'
sections = struct.unpack_from('<H', data, pe + 6)[0]
table = pe + 24 + struct.unpack_from('<H', data, pe + 20)[0]
text = None
for i in range(sections):
    name, vsize, rva = struct.unpack_from('<8sII', data, table + i * 40)
    if name.rstrip(b'\0') == b'.text':
        text = (rva, rva + vsize)
assert text


copied = {}
for m in re.finditer(r"\('(\w+)',(0x[0-9a-f]+),(0x[0-9a-f]+)", (ROOT / 'tools/prepare-native-copies.py').read_text()):
    copied[m.group(1)] = (int(m.group(2), 16), int(m.group(3), 16))


def copy_name(rva):
    for name, (begin, end) in copied.items():
        if begin <= rva < end:
            return name
    return None


# cmp byte ptr [reg+0x114], imm8  ->  [REX.B] 80 /7 disp32 imm8, register base (no SIB).
pattern = re.compile(rb'\x80[\xb8-\xbb\xbd-\xbf]' + struct.pack('<I', ROLE_OFFSET) + rb'[\x00-\x03]', re.S)
hits = []
for m in pattern.finditer(data, text[0], text[1]):
    hits.append({'rva': m.start(), 'role': data[m.end() - 1]})
loads = len(re.findall(rb'\x0f\xb6[\x80-\x83\x85-\x8b\x8d-\x93\x95-\x9b\x9d-\xa3\xa5-\xab\xad-\xb3\xb5-\xbb\xbd-\xbf]'
                       + struct.pack('<I', ROLE_OFFSET), data[text[0]:text[1]], re.S))

# Functions in this build are not separated by padding and the unwind table is
# blank, so hits are grouped into clusters of nearby compares instead.
CLUSTER_GAP = 0x300
GAMEPLAY = (0x2200000, 0x3700000)  # span holding every function restored so far
clusters = []
for hit in hits:
    if hit['role'] != 3:
        continue
    if clusters and hit['rva'] - clusters[-1][-1] < CLUSTER_GAP:
        clusters[-1].append(hit['rva'])
    else:
        clusters.append([hit['rva']])
rows = [{'first': hex(c[0]), 'compares': [hex(r) for r in c],
         'localCopies': sorted({copy_name(r) for r in c if copy_name(r)}),
         'gameplayCode': GAMEPLAY[0] <= c[0] < GAMEPLAY[1]} for c in clusters]
authority = [r for c in clusters for r in c]
gameplay = [r for r in authority if GAMEPLAY[0] <= r < GAMEPLAY[1]]
summary = {
    'image': IMAGE.relative_to(ROOT).as_posix(), 'roleOffset': hex(ROLE_OFFSET),
    'directRoleCompares': len(hits), 'byRole': {str(k): v for k, v in sorted(Counter(h['role'] for h in hits).items())},
    'authorityCompares': len(authority), 'clusters': len(clusters),
    'authorityComparesInGameplayCode': len(gameplay),
    'clustersInGameplayCode': sum(r['gameplayCode'] for r in rows),
    'alreadyInsideLocalCopies': sum(bool(copy_name(r)) for r in authority),
    'localCopiesContainingThisIdiom': sorted({copy_name(r) for r in authority if copy_name(r)}),
    'gameplayComparesNotYetExamined': sum(not copy_name(r) for r in gameplay),
    'indirectRoleLoadsNotLocated': loads,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({'summary': summary, 'clusters': rows}, indent=1), encoding='utf-8')
print(json.dumps(summary, indent=1))
region = Counter(r >> 20 for r in authority)
print('authority compares per 1 MiB of code (rva>>20: count):')
print(' ', ', '.join(f'{k:#x}: {v}' for k, v in sorted(region.items())))
if '--list' in sys.argv:
    for r in rows:
        if r['gameplayCode']:
            print(r['first'], len(r['compares']), ','.join(r['localCopies']) or '-')
