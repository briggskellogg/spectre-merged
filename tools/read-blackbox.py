"""Decode the bridge's flight recorder (logs/blackbox.bin). File-only.

usage: read-blackbox.py [path]

Reports how long the process lived, how it ended when that was observable, what
the bridge was last doing, the most recent exceptions, and simulation frame
pacing. A process that was killed (by itself or from outside) leaves exit path 0:
the last heartbeat then gives the time of death to within one timer tick.
"""
import datetime
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'logs/blackbox.bin'
d = path.read_bytes()
if d[:7] != b'SMBBOX1':
    sys.exit('not a recorder file')
(version, pid, base, start_tick, start_ft, heartbeat, frame_tick, exit_path, exit_code, exit_tick, exit_address,
 frames, frame_sum, frame_max, quiet_traps) = struct.unpack_from('<IIQQQQQIIQQQdfI', d, 8)
buckets = struct.unpack_from('<8Q', d, 104)
exception_next, marker_next, hitch_next, scripts, exception_total, last_script = struct.unpack_from('<IIIIQQ', d, 168)
started = datetime.datetime(1601, 1, 1) + datetime.timedelta(microseconds=start_ft // 10)
IMAGE = 0x96ae000
CODES = {0xC0000005: 'access violation', 0xC00000FD: 'stack overflow', 0xC0000409: 'fail fast', 0xE06D7363: 'C++ exception',
         0xC000001D: 'illegal instruction', 0xC0000094: 'integer divide by zero', 0x80000003: 'breakpoint',
         0xC0000374: 'heap corruption', 0xC0000096: 'privileged instruction', 0x80000001: 'guard page', 0xC0000006: 'in-page error'}


def rel(tick):
    return f'+{(tick - start_tick) / 1000:8.1f}s' if tick else '        -'


def where(address):
    return f'game+{address - base:#x}' if base <= address < base + IMAGE else f'{address:#x}'


print(f'recorder v{version} pid {pid} started {started:%Y-%m-%d %H:%M:%S} UTC  image base {base:#x}')
print(f'last timer heartbeat {rel(heartbeat)}   last simulation frame {rel(frame_tick)}   scripts run {scripts} (last {rel(last_script)})')
ends = {0: 'NOT OBSERVED: the process was killed or terminated itself without unloading', 1: 'ExitProcess (orderly exit)',
        2: 'unhandled exception'}
print('exit path:', ends.get(exit_path, exit_path), rel(exit_tick) if exit_path else '',
      f'code {exit_code:#x} ({CODES.get(exit_code, "?")}) at {where(exit_address)}' if exit_path == 2 else '')
if frames:
    names = ['<6', '<9', '<13', '<17.5', '<25', '<34', '<50', '>=50']
    print(f'simulation frames {frames}  mean {frame_sum / frames:.2f} ms  max {frame_max:.1f} ms')
    print('  frame time histogram (ms):', '  '.join(f'{n}: {c} ({c * 100 / frames:.2f}%)' for n, c in zip(names, buckets)))
hitches = []
for i in range(min(hitch_next, 256)):
    tick, ms, game = struct.unpack_from('<Qff', d, 200 + 128 * 40 + 96 * 64 + i * 16)
    hitches.append((tick, ms, game))
hitches.sort()
if hitches:
    print(f'hitches >=25 ms: {hitch_next} recorded' + (' (ring shows the last 256)' if hitch_next > 256 else ''))
    worst = sorted(hitches, key=lambda h: -h[1])[:12]
    print('  worst:', ', '.join(f'{ms:.0f} ms at {rel(t).strip()}' for t, ms, _ in worst))
markers = []
for i in range(min(marker_next, 96)):
    tick, text = struct.unpack_from('<Q56s', d, 200 + 128 * 40 + i * 64)
    markers.append((tick, text.split(b'\0')[0].decode('utf-8', 'replace')))
markers.sort()
print(f'markers ({marker_next} written, last {len(markers[-40:])} shown):')
for tick, text in markers[-40:]:
    print(f'  {rel(tick)}  {text}')
exceptions = []
for i in range(min(exception_next, 128)):
    tick, thread, code, address, info0, info1 = struct.unpack_from('<QIIQQQ', d, 200 + i * 40)
    exceptions.append((tick, thread, code, address, info0, info1))
exceptions.sort()
print(f'exceptions reaching structured handling: {exception_total} recorded in total (plus {quiet_traps} routine traps from system libraries, not recorded); last {len(exceptions[-25:])}:')
for tick, thread, code, address, info0, info1 in exceptions[-25:]:
    detail = ''
    if code == 0xC0000005:
        detail = f' {("read", "write", "?", "?", "?", "?", "?", "?", "execute")[info0] if info0 < 9 else info0} of {where(info1)}'
    print(f'  {rel(tick)}  thread {thread}  {code:#010x} {CODES.get(code, "")} at {where(address)}{detail}')
