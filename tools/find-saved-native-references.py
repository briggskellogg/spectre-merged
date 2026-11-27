"""Find candidate references in the saved image; no process access.

Byte matches are leads, not proven instruction boundaries or callable ABIs.
"""
import argparse,json,re,struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('rva',type=lambda v:int(v,0));args=p.parse_args()
d=(root/'runtime/client-image.bin').read_bytes()
if not 0<=args.rva<len(d):raise SystemExit('RVA outside saved image')
pe=struct.unpack_from('<I',d,0x3c)[0]
sections=struct.unpack_from('<H',d,pe+6)[0]
opt_size=struct.unpack_from('<H',d,pe+20)[0]
base=0x7ff7831e0000  # Saved capture identity, not a live process address.
matches=[]
for n in range(sections):
 off=pe+24+opt_size+n*40
 name=d[off:off+8].rstrip(b'\0').decode('ascii','replace')
 size,rva=struct.unpack_from('<II',d,off+8)
 flags=struct.unpack_from('<I',d,off+36)[0]
 if not flags&0x20000000:continue
 for m in re.finditer(b'[\xe8\xe9]',d[rva:rva+size]):
  at=rva+m.start()
  if at+5<=len(d) and at+5+struct.unpack_from('<i',d,at+1)[0]==args.rva:
   matches.append({'at':hex(at),'section':name,'kind':'call' if d[at]==0xe8 else 'jump'})
ptr=struct.pack('<Q',base+args.rva)
references=[hex(m.start()) for m in re.finditer(re.escape(ptr),d)]
print(json.dumps({'target':hex(args.rva),'instructionCandidates':matches,'pointerCandidates':references,
 'warning':'Validate every candidate in a correctly bounded disassembly before use.'}))
