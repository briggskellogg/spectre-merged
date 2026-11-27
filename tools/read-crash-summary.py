"""Read exception registers and module-relative stack candidates from a minidump.
Stack candidates are not an unwound call stack. This never attaches to a process.
"""
from pathlib import Path
import json, struct, sys

data=Path(sys.argv[1]).read_bytes()
def unpack(fmt,offset):return struct.unpack_from('<'+fmt,data,offset)
if data[:4]!=b'MDMP':raise ValueError('Expected Windows minidump')
count,directory=unpack('II',8)
streams={}
for i in range(count):
    kind,size,offset=unpack('III',directory+i*12);streams[kind]=(offset,size)
modules=[]
offset=streams[4][0]
for i in range(unpack('I',offset)[0]):
    at=offset+4+i*108;base,size,_,_,name=unpack('QIIII',at)
    length=unpack('I',name)[0]
    modules.append((base,size,data[name+4:name+4+length].decode('utf-16le').replace('\\','/').split('/')[-1]))
def label(address):
    for base,size,name in modules:
        if base<=address<base+size:return f'{name}+0x{address-base:x}'
    return hex(address)
ranges=[]
if 5 in streams:
    offset=streams[5][0]
    for i in range(unpack('I',offset)[0]):
        start,size,rva=unpack('QII',offset+4+i*16);ranges.append((start,size,rva))
if 9 in streams:
    offset=streams[9][0];count,rva=unpack('QQ',offset)
    for i in range(count):
        start,size=unpack('QQ',offset+16+i*16);ranges.append((start,size,rva));rva+=size
offset=streams[6][0]
thread=unpack('I',offset)[0];code,flags,record,address,params=unpack('IIQQI',offset+8)
size,context=unpack('II',offset+160)
registers={name:unpack('Q',context+120+i*8)[0] for i,name in enumerate(['rax','rcx','rdx','rbx','rsp','rbp','rsi','rdi','r8','r9','r10','r11','r12','r13','r14','r15','rip'])}
stack=[]
for start,size,rva in ranges:
    if start<=registers['rsp']<start+size:
        at=rva+registers['rsp']-start;length=min(8192,start+size-registers['rsp'])
        for i in range(0,length-7,8):
            value=unpack('Q',at+i)[0];name=label(value)
            if '+' in name:stack.append({'stackOffset':hex(i),'value':name})
        break
print(json.dumps({'thread':thread,'exception':hex(code),'address':label(address),'parameters':[hex(x) for x in unpack('Q'*min(params,15),offset+40)],'registers':{k:label(v) for k,v in registers.items()},'stackCandidates':stack},indent=2))
