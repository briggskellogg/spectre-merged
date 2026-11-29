"""v63 notes, section 1. Compare the sections .text .rdata .data .pdata .tls .reloc of two
DLLs byte for byte. usage: compare-sections.py a.dll b.dll
The export name is part of .rdata: build the comparison DLL under the build script's own
output name, LocalRangeBridge-v<N>-staging.dll."""
import struct, sys, hashlib

def sections(path):
    d = open(path, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3c)[0]
    n = struct.unpack_from('<H', d, pe + 6)[0]
    opt = struct.unpack_from('<H', d, pe + 20)[0]
    at = pe + 24 + opt
    out = {}
    for i in range(n):
        name = d[at:at + 8].rstrip(b'\0').decode()
        vsize, va, rsize, raw = struct.unpack_from('<IIII', d, at + 8)
        out[name] = (va, vsize, d[raw:raw + rsize])
        at += 40
    return out

a, b = sections(sys.argv[1]), sections(sys.argv[2])
same = True
for name in ('.text', '.rdata', '.data', '.pdata', '.tls', '.reloc'):
    if name not in a or name not in b:
        print(f'{name}: missing in {"a" if name not in a else "b"}'); same = False; continue
    ea, eb = a[name], b[name]
    ok = ea == eb
    same &= ok
    print(f'{name}: {"identical" if ok else "DIFFERENT"} va={ea[0]:#x}/{eb[0]:#x} vsize={ea[1]:#x}/{eb[1]:#x} sha256={hashlib.sha256(ea[2]).hexdigest()[:16]}/{hashlib.sha256(eb[2]).hexdigest()[:16]}')
others = sorted(set(a) | set(b))
print('all sections:', ', '.join(others))
print('RESULT:', 'identical in .text .rdata .data .pdata .tls .reloc' if same else 'DIFFERENT')
