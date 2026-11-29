"""v63 notes, section 4. Every reference in a DLL's .text to the import slots of the
write-capable APIs (and of VirtualAlloc and GetModuleHandleW), with the enclosing function
(from .pdata), direct calls to the import thunks, and the exported names of the functions
holding a site. File-only.
usage: write-sites.py <dll> [context-instructions]"""
import sys, struct, re
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'runtime/python-libs'))
import capstone

WANT = ('VirtualProtect', 'VirtualProtectEx', 'WriteProcessMemory', 'FlushInstructionCache',
        'NtProtectVirtualMemory', 'NtWriteVirtualMemory', 'ZwProtectVirtualMemory', 'ZwWriteVirtualMemory',
        'VirtualAlloc', 'VirtualAllocEx', 'GetProcAddress', 'LoadLibraryA', 'LoadLibraryW', 'GetModuleHandleW', 'GetModuleHandleA')

def load(p):
    d = open(p, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3c)[0]
    nsec = struct.unpack_from('<H', d, pe + 6)[0]
    optsz = struct.unpack_from('<H', d, pe + 20)[0]
    opt = pe + 24
    secs = []
    for i in range(nsec):
        o = opt + optsz + i * 40
        vs, va, rs, raw = struct.unpack_from('<IIII', d, o + 8)
        secs.append((d[o:o + 8].rstrip(b'\0').decode(), va, vs, raw, rs))
    def r2f(r):
        for n, va, vs, raw, rs in secs:
            if va <= r < va + max(vs, rs): return raw + r - va
    imp_rva = struct.unpack_from('<I', d, opt + 112 + 8)[0]
    slots = {}
    o = r2f(imp_rva)
    while True:
        ilt, _, _, name, iat = struct.unpack_from('<IIIII', d, o)
        if not iat: break
        dll = d[r2f(name):d.find(b'\0', r2f(name))].decode()
        k = 0
        while True:
            e = struct.unpack_from('<Q', d, r2f(ilt or iat) + 8 * k)[0]
            if not e: break
            if not e >> 63:
                nf = r2f(e & 0x7fffffff) + 2
                slots[iat + 8 * k] = dll + '!' + d[nf:d.find(b'\0', nf)].decode()
            k += 1
        o += 20
    exc = struct.unpack_from('<II', d, opt + 112 + 3 * 8)
    funcs = []
    fo = r2f(exc[0])
    for i in range(exc[1] // 12):
        b, e, u = struct.unpack_from('<III', d, fo + 12 * i)
        funcs.append((b, e))
    return d, secs, r2f, slots, funcs

p = sys.argv[1]
ctx = int(sys.argv[2]) if len(sys.argv) > 2 else 14
d, secs, r2f, slots, funcs = load(p)
want = {a: n for a, n in slots.items() if n.split('!')[1] in WANT}
print('imports considered:', ', '.join(sorted(set(want.values()))))
print('not imported:', ', '.join(w for w in WANT if not any(v.endswith('!' + w) for v in want.values())))
md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
text = [s for s in secs if s[0] == '.text'][0]
_, tva, tvs, traw, trs = text
code = d[traw:traw + trs]
hits = []
# every rip-relative operand that resolves to a slot: decode the whole .text by function (pdata) and also linearly
seen = set()
def scan(start, end):
    for ins in md.disasm(code[start - tva:end - tva], start):
        if ins.address in seen: continue
        seen.add(ins.address)
        m = re.search(r'\[rip ([+-]) 0x([0-9a-f]+)\]', ins.op_str)
        if not m: continue
        disp = int(m.group(2), 16) * (1 if m.group(1) == '+' else -1)
        tgt = ins.address + ins.size + disp
        if tgt in want: hits.append((ins.address, ins.mnemonic, ins.op_str, want[tgt]))
for b, e in funcs:
    if tva <= b < tva + tvs: scan(b, e)
# code outside pdata functions (leaf functions, thunks)
covered = sorted(funcs)
cursor = tva
gaps = []
for b, e in covered:
    if b > cursor: gaps.append((cursor, b))
    cursor = max(cursor, e)
gaps.append((cursor, tva + tvs))
for b, e in gaps: scan(b, e)
# byte scan as a cross-check (FF 15 / FF 25 / 48|4C 8B rip)
raw_hits = set()
for m in re.finditer(rb'\xff[\x15\x25]', code):
    i = m.start(); tgt = tva + i + 6 + struct.unpack_from('<i', code, i + 2)[0]
    if tgt in want: raw_hits.add(tva + i)
for m in re.finditer(rb'[\x48\x4c]\x8b[\x05\x0d\x15\x1d\x25\x2d\x35\x3d]', code):
    i = m.start(); tgt = tva + i + 7 + struct.unpack_from('<i', code, i + 3)[0]
    if tgt in want: raw_hits.add(tva + i)
print(f'{len(hits)} references by disassembly, {len(raw_hits)} by byte scan')
def func_of(a):
    for b, e in funcs:
        if b <= a < e: return b, e
    return None
for a, mn, op, name in sorted(hits):
    f = func_of(a)
    print(f'\n=== {a:#x} {mn} {op}  -> {name}   function {f[0]:#x}..{f[1]:#x}' if f else f'\n=== {a:#x} {mn} {op} -> {name}  (no pdata function)')
    if ctx and f:
        ins = list(md.disasm(code[f[0] - tva:f[1] - tva], f[0]))
        idx = [i for i, x in enumerate(ins) if x.address == a]
        if idx:
            for x in ins[max(0, idx[0] - ctx):idx[0] + 1]:
                print(f'   {x.address:#x} {x.mnemonic} {x.op_str}')

# ---- direct rel32 calls/jumps to the import thunks (jmp [IAT]) found above
thunks = {a: name for a, mn, op, name in hits if mn == 'jmp' and not func_of(a)}
pe = struct.unpack_from('<I', d, 0x3c)[0]; opt = pe + 24
exp_rva, exp_size = struct.unpack_from('<II', d, opt + 112)
names = {}
if exp_rva:
    eo = r2f(exp_rva)
    nfun, nnames, afun, aname, aord = struct.unpack_from('<IIIII', d, eo + 20)
    for i in range(nnames):
        nr = struct.unpack_from('<I', d, r2f(aname) + 4 * i)[0]
        od = struct.unpack_from('<H', d, r2f(aord) + 2 * i)[0]
        fr = struct.unpack_from('<I', d, r2f(afun) + 4 * od)[0]
        names.setdefault(fr, []).append(d[r2f(nr):d.find(b'\0', r2f(nr))].decode())
direct = []
for m in re.finditer(rb'[\xe8\xe9]', code):
    i = m.start()
    if i + 5 > len(code): continue
    tgt = tva + i + 5 + struct.unpack_from('<i', code, i + 1)[0]
    if tgt in thunks:
        # keep only real instructions: the byte must start an instruction of its function
        f = func_of(tva + i)
        if not f: continue
        if any(x.address == tva + i for x in md.disasm(code[f[0] - tva:f[1] - tva], f[0])):
            direct.append((tva + i, thunks[tgt], f))
print(f'\n{len(direct)} direct calls/jumps to the import thunks')
for a, name, f in direct: print(f'  {a:#x} -> {name} in function {f[0]:#x}..{f[1]:#x}')
print('\nfunctions holding a site, with their exported names where the DLL exports them:')
fs = sorted({func_of(a) for a, mn, op, name in hits if func_of(a)} | {f for a, n, f in direct})
for f in fs: print(f'  {f[0]:#x}..{f[1]:#x} {", ".join(names.get(f[0], ["(not exported)"]))}')
