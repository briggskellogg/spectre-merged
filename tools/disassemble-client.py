from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'runtime/python-libs'))
from capstone import Cs,CS_ARCH_X86,CS_MODE_64
root=Path(__file__).resolve().parents[1]
data=(root/'runtime/client-image.bin').read_bytes()
a=int(sys.argv[1],0);n=int(sys.argv[2],0) if len(sys.argv)>2 else 2048
for i in Cs(CS_ARCH_X86,CS_MODE_64).disasm(data[a:a+n],a):print(f'{i.address:x} {i.mnemonic} {i.op_str}')
