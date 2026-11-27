"""Apply public PatternSleuth signatures to the captured project image."""
from pathlib import Path
import re, struct, sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'runtime/python-libs'))
from capstone import Cs, CS_ARCH_X86, CS_MODE_64
b=(root/'runtime/client-image.bin').read_bytes(); text=b[:0x704d000]
md=Cs(CS_ARCH_X86,CS_MODE_64)
def scan(pat):
    toks=pat.split(); offset=toks.index('|') if '|' in toks else 0
    toks=[x for x in toks if x!='|']
    rx=b''.join(b'.' if x=='??' else re.escape(bytes.fromhex(x)) for x in toks)
    return [(m.start(),m.start()+offset) for m in re.finditer(rx,text,re.S)]
patterns=[
'8B 05 ?? ?? ?? ?? 3B 05 ?? ?? ?? ?? 75 ?? 48 8D 15 ?? ?? ?? ?? 48 8D 0D | ?? ?? ?? ?? E8 ?? ?? ?? ?? 48 8D 05',
'74 ?? 48 8D 0D | ?? ?? ?? ?? C6 05 ?? ?? ?? ?? 01 E8 ?? ?? ?? ?? C6 05 ?? ?? ?? ?? 01',
'45 84 C0 48 C7 41 10 00 00 00 00 B8 FF FF FF FF 4C 8D 1D | ?? ?? ?? ?? 89 41 08 4C 8B D1 4C 89 19 0F 45 05 ?? ?? ?? ?? FF C0 89 41 08 3B 05',
'E8 ?? ?? ?? ?? 8B 05 ?? ?? ?? ?? 8B 0D ?? ?? ?? ?? 03 0D | ?? ?? ?? ?? 29 C8 87 05']
for pat in patterns:
    matches=scan(pat)
    print('GUObject pattern',pat,'matches',[(hex(a),hex(p+4+struct.unpack_from('<i',b,p)[0])) for a,p in matches][:20])
strings=['TGPUSkinVertexFactoryUnlimited','MovementComponent0','Unable to add more objects to disregard for GC pool (Max: %d)','  DrivingBone: %s\nDrivenParamet']
for s in strings:
    addresses=set(m.start() for m in re.finditer(re.escape(s.encode('utf-16le')),b))
    print('String',repr(s),'addresses',list(map(hex,addresses)))
    refs=[]
    for m in re.finditer(rb'[\x48\x4c]\x8d[\x05\x0d\x15\x1d\x25\x2d\x35\x3d]....',text,re.S):
        pos=m.start()
        if pos+7+struct.unpack_from('<i',b,pos+3)[0] in addresses: refs.append(pos)
    for pos in refs[:8]:
        print('Ref',hex(pos))
        for ins in md.disasm(b[pos:pos+90],pos): print(hex(ins.address),ins.mnemonic,ins.op_str)
