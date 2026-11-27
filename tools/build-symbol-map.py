"""Recover a name -> code map from the live object dumps saved on November 3.

File-only. The client's reflected names are encrypted in the image, so a
function such as GetScreenSpaceOpticOffsets cannot be found by searching for its
name. The earlier live sessions, however, saved the raw bytes of many reflection
objects (runtime/*-native*.json, object-details.json). A function object holds a
pointer to its native entry point. This reads those dumps, works out each
session's image base, and writes every function it can resolve, with its owner
class, flags and entry point as an image-relative address, to
runtime/offline-restoration/symbol-map.json.

Anchor: interface-functions.json records one function's entry bytes; finding
them in the saved image fixes that session's base, and the constant location of
the function-object virtual table then fixes the base of every other dump.
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / 'runtime'
image = (RUNTIME / 'client-image.bin').read_bytes()
IMAGE_SIZE = 0x96ae000
TEXT = (0x1000, 0x704d000)
FUNC_NET, FUNC_SERVER, FUNC_CLIENT, FUNC_MULTICAST, FUNC_NATIVE = 0x40, 0x200000, 0x1000000, 0x4000, 0x400


def load(name):
    try:
        return json.loads((RUNTIME / name).read_text(encoding='utf-8-sig'))
    except (OSError, ValueError):
        return None


anchor = load('interface-functions.json')[0]
code = bytes.fromhex(anchor['code'])[:48]
at = image.find(code, TEXT[0], TEXT[1])
assert at > 0 and image.find(code, at + 1, TEXT[1]) < 0, 'anchor code not unique in the image'
anchor_base = int(anchor['native'], 16) - at
print(f"anchor {anchor['name']} entry at image+{at:#x}; that session's base {anchor_base:#x}")

dumps = {}
for path in sorted(RUNTIME.glob('*.json')):
    d = load(path.name)
    if isinstance(d, dict) and d and all(isinstance(v, dict) and 'data' in v and 'address' in v for v in list(d.values())[:5]):
        dumps[path.name] = d
print('object dumps:', {k: len(v) for k, v in dumps.items()})

# Layout of a function object in build 173322 (0x110 bytes), read from the dumps:
# +0x00 virtual table, +0x20 outer, +0xe8 function flags, +0xec parameter size,
# +0x108 native entry point XORed with a build constant.
FUNCTION_SIZE, NATIVE_OFFSET = 0x110, 0x108


def objects(dump):
    for key, value in dump.items():
        yield key.rsplit('@', 1)[0], int(value['address'], 16), bytes.fromhex(value['data'])


# Fix the two constants from the anchor: the function-object virtual table's
# location in the image and the XOR key of the stored entry point.
function_vtable_rva = native_key = None
for name, dump in dumps.items():
    for obj_name, address, data in objects(dump):
        if obj_name == anchor['name'] and len(data) >= FUNCTION_SIZE:
            function_vtable_rva = struct.unpack_from('<Q', data, 0)[0] - anchor_base
            native_key = struct.unpack_from('<Q', data, NATIVE_OFFSET)[0] ^ int(anchor['native'], 16)
            print(f'{name}: function vtable at image+{function_vtable_rva:#x}; entry-point key {native_key:#x}')
            break
    if native_key:
        break
assert native_key, 'anchor function object not found in any dump'

symbols = {}
for name, dump in dumps.items():
    items = list(objects(dump))
    by_address = {address: obj_name for obj_name, address, _ in items}
    bases = [struct.unpack_from('<Q', data, 0)[0] - function_vtable_rva for _, _, data in items if len(data) >= FUNCTION_SIZE]
    # The session base is the candidate shared by the function objects.
    base = max(set(b for b in bases if b & 0xffff == 0), key=bases.count, default=None)
    if base is None:
        continue
    found = 0
    for obj_name, address, data in items:
        if len(data) < FUNCTION_SIZE or struct.unpack_from('<Q', data, 0)[0] - function_vtable_rva != base:
            continue
        native = struct.unpack_from('<Q', data, NATIVE_OFFSET)[0] ^ native_key
        outer = by_address.get(struct.unpack_from('<Q', data, 0x20)[0], '')
        flags = struct.unpack_from('<I', data, 0xe8)[0]
        parms = struct.unpack_from('<H', data, 0xec)[0]
        rva = native - base if base <= native < base + IMAGE_SIZE else None
        key = f'{outer}.{obj_name}' if outer else obj_name
        entry = {'owner': outer, 'name': obj_name, 'flags': flags, 'parmsSize': parms, 'native': hex(rva) if rva is not None else None,
                 'net': bool(flags & FUNC_NET), 'server': bool(flags & FUNC_SERVER), 'client': bool(flags & FUNC_CLIENT),
                 'multicast': bool(flags & FUNC_MULTICAST), 'source': name}
        if key not in symbols or (rva is not None and symbols[key]['native'] is None):
            symbols[key] = entry
            found += 1
    print(f'{name}: base {base:#x}, {found} functions')

out = ROOT / 'runtime/offline-restoration/symbol-map.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(symbols, indent=1), encoding='utf-8')
resolved = [s for s in symbols.values() if s['native']]
print(f'{len(symbols)} functions, {len(resolved)} with an entry point inside the image -> {out.relative_to(ROOT).as_posix()}')
owners = {}
for s in symbols.values():
    owners[s['owner']] = owners.get(s['owner'], 0) + 1
print('by owner:', dict(sorted(owners.items(), key=lambda kv: -kv[1])[:14]))
if len(sys.argv) > 1:
    wanted = [w.lower() for w in sys.argv[1:]]
    for key, s in sorted(symbols.items()):
        if any(w in key.lower() for w in wanted):
            kind = 'server' if s['server'] else 'client' if s['client'] else 'multicast' if s['multicast'] else ''
            print(f"  {key:70s} {s['native'] or '-':>10s} flags={s['flags']:#010x} parms={s['parmsSize']:#x} {kind}")
