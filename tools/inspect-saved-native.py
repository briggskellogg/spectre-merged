"""Bounded disassembly of the saved image only; no Windows/process APIs."""
import argparse,bisect,json,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'runtime/python-libs'))
from capstone import Cs,CS_ARCH_X86,CS_MODE_64
from capstone.x86 import X86_OP_IMM,X86_OP_MEM,X86_REG_RIP

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('rva',type=lambda s:int(s,0))
    parser.add_argument('--end',type=lambda s:int(s,0))
    parser.add_argument('--summary',action='store_true')
    parser.add_argument('--field',type=lambda s:int(s,0),action='append',default=[])
    args=parser.parse_args()
    data=(ROOT/'runtime/client-image.bin').read_bytes()
    pe=struct.unpack_from('<I',data,0x3c)[0]
    assert data[pe:pe+4]==b'PE\0\0'
    optional=pe+24
    exception,size=struct.unpack_from('<II',data,optional+112+3*8)
    if not exception or not size:
        # This captured image has a stripped exception directory. Never pretend
        # that inferred padding is an authoritative function/unwind boundary.
        if args.end is None or args.end<=args.rva:raise SystemExit('Saved unwind directory absent: provide an explicit --end boundary')
        chosen=[(args.rva,args.end,0)]
    else:
        entries=[struct.unpack_from('<III',data,i) for i in range(exception,exception+size,12)]
        starts=[e[0] for e in entries]
        index=bisect.bisect_right(starts,args.rva)-1
        if index<0 or not entries[index][0]<=args.rva<entries[index][1]:raise SystemExit('No saved unwind entry for RVA')
        chosen=[entries[index]] if args.end is None else [e for e in entries[index:] if e[0]<args.end]
    if sum(e[1]-e[0] for e in chosen)>0x80000:raise SystemExit('Choose a bounded region <=512 KiB')
    md=Cs(CS_ARCH_X86,CS_MODE_64);md.detail=True
    for start,end,unwind in chosen:
        ins=list(md.disasm(data[start:end],start))
        fields=[i for i in ins if any(o.type==X86_OP_MEM and o.mem.base!=X86_REG_RIP and o.mem.disp in args.field for o in i.operands)]
        if args.field and not fields:continue
        if args.summary:
            calls=sorted(set(hex(i.operands[0].imm) for i in ins if i.mnemonic in ('call','jmp') and i.operands and i.operands[0].type==X86_OP_IMM))
            gates=[f'{i.address:x} {i.mnemonic} {i.op_str}' for i in ins if i.mnemonic in ('cmp','test') and any(o.type==X86_OP_MEM and o.mem.disp in (0x114,0x31,0x32) for o in i.operands)]
            decoded=sum(i.size for i in ins)
            print(json.dumps({'start':hex(start),'end':hex(end),'boundarySource':'saved-unwind' if unwind else 'explicit-caller-window','bytes':end-start,'decodedBytes':decoded,'completeWindowDecoded':decoded==end-start,'calls':calls,'authorityComparisons':gates,'selectedFields':[f'{i.address:x} {i.mnemonic} {i.op_str}' for i in fields]}))
        else:
            print(f'Window {start:x}..{end:x}; unwind {unwind:x}; decoded {sum(i.size for i in ins)}/{end-start} bytes')
            for i in ins:print(f'{i.address:x} {i.mnemonic} {i.op_str}')

if __name__=='__main__':main()
