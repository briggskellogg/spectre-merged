"""Per-stage frame pacing for an unattended session. File-only.

usage: summarize-session.py <tag>

The runner copies the bridge's flight recorder at every stage boundary
(logs/blackbox-<tag>-NN-<label>.bin). The recorder's counters only ever grow,
so the difference between two copies is what happened in between: how many
simulation frames, how long they took, and how they fell in the histogram.
Hitches (frames of 25 ms or more) are taken from the last copy and placed in the
stage whose time span contains them. Pacing is measured in an off-screen,
unfocused window, so it shows irregularity, not what a full-screen session runs at.
"""
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
tag = sys.argv[1]
files = sorted((ROOT / 'logs').glob(f'blackbox-{tag}-[0-9][0-9]-*.bin'))
if not files:
    sys.exit(f'no stage copies for {tag}')
NAMES = ['<6', '<9', '<13', '<17.5', '<25', '<34', '<50', '>=50']


def read(path):
    d = path.read_bytes()
    if d[:7] != b'SMBBOX1':
        return None
    (version, pid, base, start_tick, start_ft, heartbeat, frame_tick, exit_path, exit_code, exit_tick, exit_address,
     frames, frame_sum, frame_max, _r) = struct.unpack_from('<IIQQQQQIIQQQdfI', d, 8)
    buckets = struct.unpack_from('<8Q', d, 104)
    exception_next, marker_next, hitch_next, scripts, exception_total, last_script = struct.unpack_from('<IIIIQQ', d, 168)
    hitches = [struct.unpack_from('<Qff', d, 200 + 128 * 40 + 96 * 64 + i * 16) for i in range(min(hitch_next, 256))]
    return dict(pid=pid, start=start_tick, heartbeat=heartbeat, frame_tick=frame_tick, frames=frames, sum=frame_sum, max=frame_max,
                buckets=buckets, hitch_next=hitch_next, hitches=hitches, exceptions=exception_total, scripts=scripts)


copies = [(f.name.split('-', 3)[3][:-4], read(f)) for f in files]
copies = [(label, c) for label, c in copies if c]
last = copies[-1][1]
print(f'{len(copies)} recorder copies for {tag}; process {last["pid"]}; {last["frames"]} simulation frames in total; '
      f'{last["hitch_next"]} hitches >=25 ms; {last["exceptions"]} exceptions reached structured handling')
print(f'{"stage":14s} {"seconds":>7s} {"frames":>7s} {"mean ms":>8s} {"per s":>6s} {">=17.5":>7s} {">=25":>6s} {">=50":>6s}  hitches in stage (ms)')
for (label, a), (_next, b) in zip(copies, copies[1:]):
    if a['pid'] != b['pid']:
        print(f'{label:14s} (the process changed)')
        continue
    frames = b['frames'] - a['frames']
    total = b['sum'] - a['sum']
    span = (b['heartbeat'] - a['heartbeat']) / 1000
    buckets = [y - x for x, y in zip(a['buckets'], b['buckets'])]
    inside = sorted(round(ms) for tick, ms, _g in last['hitches'] if a['heartbeat'] < tick <= b['heartbeat'])
    if frames <= 0:
        print(f'{label:14s} {span:7.1f} {"-":>7s}  (no simulation frames: menu or loading)')
        continue
    pct = lambda n: f'{n * 100 / frames:5.1f}%'
    print(f'{label:14s} {span:7.1f} {frames:7d} {total / frames:8.2f} {frames / span if span > 0 else 0:6.0f} '
          f'{pct(sum(buckets[4:])):>7s} {pct(sum(buckets[5:])):>6s} {pct(buckets[7]):>6s}  {inside[-14:] if inside else ""}')
print('histogram of the whole session (ms):', '  '.join(f'{n}: {c}' for n, c in zip(NAMES, last['buckets'])))
