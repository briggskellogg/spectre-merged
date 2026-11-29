"""Print the stack ring that bridge v62 adds to the flight recorder. File-only.

usage: read-blackbox-stacks.py [path]     (default logs/blackbox.bin)

From v62 (tools/LocalBlackBox.h, SPECTRE_PRESENTATION_BUILD>=62) an access
violation whose address is inside the game image also leaves up to 12 return
addresses of the faulting thread, walked from the fault's own context. They are
printed as game+offset when inside the image. Everything tools/read-blackbox.py
reads is at the same offsets as before; this reads only what follows the hitches.
A recorder written by v61 or earlier has no ring and is reported as such.
"""
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'logs/blackbox.bin'
d = path.read_bytes()
if d[:7] != b'SMBBOX1':
    sys.exit('not a recorder file')
IMAGE = 0x96ae000
base, start_tick = struct.unpack_from('<QQ', d, 16)
RING = 200 + 128 * 40 + 96 * 64 + 256 * 16          # end of the hitches: 15560
if len(d) < RING + 16 + 16 * 120 or d[RING:RING + 6] != b'SMSTK1':
    sys.exit('no stack ring: this recorder was not written by bridge v62 or later')
stack_next, skipped = struct.unpack_from('<II', d, RING + 8)


def where(address):
    return f'game+{address - base:#x}' if base <= address < base + IMAGE else f'{address:#x}'


entries = []
for i in range(min(stack_next, 16)):
    tick, thread, frames, address = struct.unpack_from('<QIIQ', d, RING + 16 + i * 120)
    returns = struct.unpack_from('<12Q', d, RING + 16 + i * 120 + 24)
    entries.append((tick, thread, min(frames, 12), address, returns))
entries.sort()
print(f'image base {base:#x}; in-image access violations walked: {stack_next} '
      f'(ring shows the last {len(entries)}); skipped while another walk ran: {skipped}')
for tick, thread, frames, address, returns in entries:
    print(f'  +{(tick - start_tick) / 1000:8.1f}s  thread {thread}  fault at {where(address)}  {frames} return addresses:')
    print('      ' + ' <- '.join(where(r) for r in returns[:frames]) if frames else '      (none: the walk stopped at the first frame)')
