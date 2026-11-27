"""Summarize the game-thread samples written by the bridge's stack sampler. File-only.

usage: summarize-stack-samples.py <tag> [depth]

Each line of logs/stack-samples-<tag>.txt is one instant: where the thread was
executing, then the likely return addresses found on its stack, innermost
first (image-relative, each one pointing just past a call inside the game).
Samples are grouped by where the thread was and by the first few return
addresses, most common first, so the code that the thread spends its time
inside stands out. Addresses can be read with image-dis.py.
"""
import collections
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
tag = sys.argv[1]
depth = int(sys.argv[2]) if len(sys.argv) > 2 else 6
lines = (ROOT / f'logs/stack-samples-{tag}.txt').read_text().splitlines()
where = collections.Counter()
groups = collections.Counter()
full = {}
for line in lines:
    if '|' not in line:
        continue
    head, tail = line.split('|', 1)
    head = head.strip()
    module = head.split('+')[0]
    frames = tail.split()
    where[module if module != 'game' else head] += 1
    key = (module, tuple(frames[:depth]))
    groups[key] += 1
    full.setdefault(key, frames)
print(f'{len(lines)} samples')
print('executing in:', ', '.join(f'{name} {count}' for name, count in where.most_common(8)))
for (module, frames), count in groups.most_common(8):
    print(f'{count:4d} samples in {module}; return addresses: {" ".join(frames)}')
    print('       further out: ' + ' '.join(full[(module, frames)][depth:depth + 16]))
