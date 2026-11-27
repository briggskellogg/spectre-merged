"""Read only the recorded test client's executable image for offline analysis."""
import ctypes as c
from ctypes import wintypes as w
import json, sys, struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
record = json.loads((root / 'runtime/client-process.json').read_text(encoding='utf-8-sig'))
expected = root / 'runtime/client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'
k = c.WinDLL('kernel32', use_last_error=True)
p = c.WinDLL('psapi', use_last_error=True)
k.OpenProcess.argtypes = [w.DWORD,w.BOOL,w.DWORD]; k.OpenProcess.restype = w.HANDLE
k.QueryFullProcessImageNameW.argtypes = [w.HANDLE,w.DWORD,w.LPWSTR,c.POINTER(w.DWORD)]
k.ReadProcessMemory.argtypes = [w.HANDLE,c.c_void_p,c.c_void_p,c.c_size_t,c.POINTER(c.c_size_t)]
k.CloseHandle.argtypes = [w.HANDLE]
p.EnumProcessModulesEx.argtypes = [w.HANDLE,c.POINTER(w.HMODULE),w.DWORD,c.POINTER(w.DWORD),w.DWORD]
class ModuleInfo(c.Structure):
    _fields_ = [('base',c.c_void_p),('size',w.DWORD),('entry',c.c_void_p)]
p.GetModuleInformation.argtypes = [w.HANDLE,w.HMODULE,c.POINTER(ModuleInfo),w.DWORD]
h = k.OpenProcess(0x410,False,record['id'])
if not h: raise c.WinError(c.get_last_error())
try:
    name = c.create_unicode_buffer(32768); count=w.DWORD(len(name))
    if not k.QueryFullProcessImageNameW(h,0,name,c.byref(count)): raise c.WinError(c.get_last_error())
    if Path(name.value).resolve() != expected.resolve(): raise RuntimeError('Not the project client')
    modules=(w.HMODULE*2048)(); needed=w.DWORD()
    if not p.EnumProcessModulesEx(h,modules,c.sizeof(modules),c.byref(needed),3): raise c.WinError(c.get_last_error())
    info=ModuleInfo()
    if not p.GetModuleInformation(h,modules[0],c.byref(info),c.sizeof(info)): raise c.WinError(c.get_last_error())
    if info.size != 0x96ae000: raise RuntimeError('Unexpected executable image size')
    if '--verify-original-functions' in sys.argv:
        import hashlib
        saved=(root/'runtime/client-image.bin').read_bytes(); rows=[]
        for start,end in [(0x2270890,0x2272cf7),(0x3394fb0,0x339516a),(0x336e010,0x336e1be),(0x336e1c0,0x336fa2d),(0x30c8950,0x30c8dba),(0x30c1670,0x30c2c06),(0x3431070,0x3431228),(0x3361e30,0x336275d),(0x33096a0,0x3309877),(0x306d830,0x306d949),(0x306d4a0,0x306d76d),(0x306ccf0,0x306d43f),(0x306bfb0,0x306c1e9),(0x3502660,0x3502898)]:
            buf=c.create_string_buffer(end-start);size=c.c_size_t()
            if not k.ReadProcessMemory(h,info.base+start,buf,end-start,c.byref(size)):raise c.WinError(c.get_last_error())
            rows.append({'rva':hex(start),'bytes':end-start,'unchanged':buf.raw==saved[start:end], 'sha256':hashlib.sha256(buf.raw).hexdigest()})
        print(json.dumps({'clientId':record['id'],'started':record['started'],'functions':rows},indent=2));sys.exit(0)
    if '--weapon-abilities' in sys.argv:
        def read(address,length):
            buf=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,buf,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return buf.raw
        def ptr(address):return struct.unpack('<Q',read(address,8))[0]
        names={int(f[1],16):f[4] for line in (root/'logs/range-objects.tsv').read_text().splitlines() if len(f:=line.split('\t',4))==5}
        live=json.loads((root/'runtime/range-player.json').read_text())
        current=ptr(int(live['pawn'],16)+0x5c8)
        objects={names.get(current,hex(current)):{'address':hex(current)}}
        result=[]
        for key,entry in objects.items():
            weapon=int(entry['address'],16);state=ptr(weapon+0x360);asc=ptr(weapon+0xae0)
            data=ptr(asc+0x4a8);count=struct.unpack('<i',read(asc+0x4b0,4))[0]
            if not 0<=count<100:raise RuntimeError('Unexpected ability count')
            result.append({'weapon':key,'role':read(weapon+0x114,1).hex(),'state':hex(state),'authority':read(state+0x31,2).hex(),
              'handles':{hex(off):read(ptr(state+off),4).hex() for off in (0x328,0x380,0x7f8)},'asc':hex(asc),'count':count,
              'specs':[{'data':read(data+i*0xe0,0xe0).hex(),'objects':{hex(o):names.get(ptr(data+i*0xe0+o),hex(ptr(data+i*0xe0+o))) for o in range(0,0xe0,8) if ptr(data+i*0xe0+o) in names}} for i in range(count)]})
        print(json.dumps(result,indent=2));sys.exit(0)
    if '--motion-sample' in sys.argv:
        import time
        def read(address,length):
            buf=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,buf,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return buf.raw
        def ptr(address):return struct.unpack('<Q',read(address,8))[0]
        def vec(address):return list(struct.unpack('<3f',read(address,12)))
        live=json.loads((root/'runtime/range-player.json').read_text());pawn=int(live['pawn'],16)
        movement=ptr(pawn+0x438);state=ptr(movement+0x488);presentation=ptr(state+0x38);group=ptr(pawn+0x310)
        cameras=[int(f[1],16) for line in (root/'logs/range-objects.tsv').read_text().splitlines() if len(f:=line.split('\t',4))==5 and f[4].startswith('BP_SpectreCameraManager_C_')]
        if len(cameras)!=1:raise RuntimeError('Expected exactly one original range camera manager')
        camera=cameras[0]
        duration=float(sys.argv[sys.argv.index('--duration')+1]) if '--duration' in sys.argv else 45
        if not 1<=duration<=180:raise RuntimeError('Bounded observation must be 1 to 180 seconds')
        rows=[];end=time.monotonic()+duration
        while time.monotonic()<end:
            rows.append({'time':time.monotonic(),'actor':vec(ptr(pawn+0x190)+0x1d0),'camera':vec(ptr(camera+0x190)+0x1d0),'cameraCached':vec(pawn+0x8cc),'cameraFlags':read(pawn+0x8e8,2).hex(),'presentation':vec(presentation+0x1b8),'main':vec(state+0x1b8),'group':vec(group+0x178),'groupFlags':read(group+0xb8,2).hex()})
            time.sleep(.02)
        (root/'runtime/native-motion-samples.json').write_text(json.dumps(rows))
        print(json.dumps({'samples':len(rows),'saved':'runtime/native-motion-samples.json'}));sys.exit(0)
    if '--code' in sys.argv:
        def read(address,length):
            buf=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,buf,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return buf.raw
        at=sys.argv.index('--code');address=int(sys.argv[at+1],0)
        if address<info.size:address+=info.base
        code=read(address,min(1024,4096-(address&4095)));resolved=address
        if code[:3]==b'\x48\x8b\x05' and code[7:9]==b'\xff\xa0':
            table=struct.unpack('<Q',read(address+7+struct.unpack_from('<i',code,3)[0],8))[0]
            resolved=struct.unpack('<Q',read(table+struct.unpack_from('<i',code,9)[0],8))[0]
            code=read(resolved,4096)
        sys.path.insert(0,str(root/'runtime/python-libs'))
        from capstone import Cs,CS_ARCH_X86,CS_MODE_64
        lines=[f'original={address:#x} resolved={resolved:#x}']
        for ins in Cs(CS_ARCH_X86,CS_MODE_64).disasm(code,resolved):
            lines.append(f'{ins.address:#x} {ins.mnemonic} {ins.op_str}')
            if ins.mnemonic=='ret':break
        (root/'runtime/resolved-native-code.txt').write_text('\n'.join(lines))
        print('\n'.join(lines));sys.exit(0)
    if '--interface' in sys.argv:
        def read(address,length):
            data=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,data,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return data.raw
        def ptr(data,offset=0):return struct.unpack_from('<Q',data,offset)[0]
        names={'SkipTick','ProcessSubTickInputStep','PreProcessSubTickInputStep','PrepareTick','PrepareRollback','PrepareRewind','PostAccumulate','IsSubTickInputStepProcessor','IsRelevantToRewind','Interpolate','GetPhaseFlags','FrameReset','FixedTick','FinalizeTick','FinalizeRollback','EndRewind','ClearData','CanRewind','OnRep_FloorFrame'}
        names.update({'^AAsOH7UgXQDocxIIWzdkcxf0R','^AAsHq27mBCol3bJDfi6v6Vt5b','^AAqC0oKnqkoXjCNudRpWyqyci','^AAwAMN+Hb3kQhnIXNzDMG00en'})
        if '--name' in sys.argv:names={sys.argv[sys.argv.index('--name')+1]}
        rows=[]
        for line in (root/'logs/range-objects.tsv').read_text().splitlines():
            fields=line.split('\t',4)
            if fields[4] not in names:continue
            data=read(int(fields[1],16),0x110)
            native=ptr(data,0x108)^0xb7af68eb3ba6ff9c
            if not info.base<=native<info.base+info.size:continue
            code=read(native,512);resolved=native
            if code[:3]==b'\x48\x8b\x05' and code[7:9]==b'\xff\xa0':
                table=ptr(read(native+7+struct.unpack_from('<i',code,3)[0],8))
                resolved=ptr(read(table+struct.unpack_from('<i',code,9)[0],8))
                code=read(resolved,512)
            rows.append({'name':fields[4],'outer':fields[3],'native':hex(native),'resolved':hex(resolved),'code':code.hex()})
        (root/'runtime/interface-functions.json').write_text(json.dumps(rows,indent=2))
        print(json.dumps({'functions':len(rows),'clientId':record['id']}));sys.exit(0)
    if '--simulation' in sys.argv:
        def read(address,length):
            data=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,data,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return data.raw
        def ptr(data,offset):return struct.unpack_from('<Q',data,offset)[0]
        def number(data,offset):return struct.unpack_from('<i',data,offset)[0]
        live=json.loads((root/'runtime/range-player.json').read_text())
        pc=read(int(live['pc'],16),0x9a0)
        fi_address=ptr(pc,0x888);co_address=ptr(pc,0x898)
        fi=read(fi_address,0x420);co=read(co_address,0x200)
        manager_address=ptr(fi,0x230);manager=read(manager_address,0xbc0)
        pool=read(ptr(fi,0x248),0x80)
        group_address=ptr(fi,0x240);group=read(group_address,0x200)
        result={'input':hex(fi_address),'coordinator':hex(co_address),'group':hex(group_address),'manager':hex(manager_address),'localInput':fi[0xf8],'frame':number(manager,0x1e0),'coordinatorFlags':hex(number(co,0x190)),'coordinatorInput':hex(ptr(co,0x130)),'coordinatorGroup':hex(ptr(co,0x128)),'inputFrame':number(fi,0xfc),'bufferEnabled':fi[0x1a8],'inputPool':hex(ptr(fi,0x248)),'poolFrames':number(pool,0x20),'poolPending':number(pool,0x30),'poolActions':number(pool,0x40),'groupInput':hex(ptr(group,0x130)),'coordinatorCount':number(manager,0xb00)}
        frames=[]
        for offset in [0x18,0x28]:
            count=number(pool,offset+8)
            if 0<count<10000:
                frames.append({'array':hex(offset),'count':count,'last':read(ptr(pool,offset)+(count-1)*0xf0,0xf0).hex()})
        result['frames']=frames
        names={int(row.split('\t')[1],16):row.split('\t')[4] for row in (root/'logs/range-objects.tsv').read_text().splitlines()}
        count=number(manager,0xb00)
        rows=[]
        if 0<count<5000:
            pointers=read(ptr(manager,0xaf8),count*8)
            for i in range(count):
                address=ptr(pointers,i*8);data=read(address,0x198)
                rows.append({'address':hex(address),'name':names.get(address),'owner':names.get(ptr(data,0xa8)),'class':names.get(ptr(data,0x18)),'input':hex(ptr(data,0x130)),'group':hex(ptr(data,0x128)),'flags':hex(number(data,0x190)),'presentationLocalFlags':data[0xb8:0xba].hex()})
        result['processors']=rows
        result['clientId']=record['id']
        result['clientStarted']=record['started']
        result['stateHolders']=[]
        for row in rows:
            holder=int(row['group'],16)
            if not holder: continue
            try:
                data=read(holder,0x2220)
                frame_count=number(data,0x1e8)
                history=[]
                if 0<frame_count<500000:
                    for index in sorted({0,max(0,frame_count-2),frame_count-1}):
                        frame_address=ptr(read(ptr(data,0x1e0)+index*8,8),0)
                        frame_data=read(frame_address,32)
                        history.append({'index':index,'frame':number(frame_data,0),'bytes':number(frame_data,0x10),'data':read(ptr(frame_data,8),min(128,max(0,number(frame_data,0x10)))).hex()})
                result['stateHolders'].append({'address':hex(holder),'name':names.get(holder),'owner':row['owner'],'history':history,
                    'class':names.get(ptr(data,0x18)),'presentationFlags':data[0x2200:0x2220].hex(),
                    'stateFrameCount':number(data,0x1e8),'presentationFrame':number(data,0x1a4c)})
            except OSError: pass
        (root/'runtime/simulation-details.json').write_text(json.dumps({'result':result,'input':fi.hex(),'coordinator':co.hex(),'group':group.hex(),'manager':manager.hex(),'pool':pool.hex()},indent=2))
        print(json.dumps(result))
        sys.exit(0)
    if '--region' in sys.argv:
        at=sys.argv.index('--region');address=int(sys.argv[at+1],0);length=int(sys.argv[at+2],0)
        if not 0<length<=1024*1024:raise ValueError('Region read exceeds diagnostic limit')
        data=c.create_string_buffer(length);size=c.c_size_t()
        if not k.ReadProcessMemory(h,address,data,length,c.byref(size)):raise c.WinError(c.get_last_error())
        result={'address':hex(address),'data':data.raw.hex()}
        (root/'runtime/memory-region.json').write_text(json.dumps(result))
        print(json.dumps(result) if length<=128 else json.dumps({'address':hex(address),'bytes':length,'saved':'runtime/memory-region.json'}))
        sys.exit(0)
    if '--objects' in sys.argv:
        selected={}
        wanted={'OpenLevel','ClientTravelInternal','GetPlayerController','K2_GetPawn','IsFirstPerson','OnUpdatePawnMeshes','OnRep_CurrentViewTarget','Conv_StringToName','Default__KismetStringLibrary','Default__Object','Default__GameplayStatics'}
        live=json.loads((root/'runtime/range-player.json').read_text()) if '--range' in sys.argv else {}
        lines=(root/('logs/range-objects.tsv' if '--range' in sys.argv else 'logs/native-objects.tsv')).read_text().splitlines()
        classes={'JavascriptContext','FixedTickManagerComponent','SpectreFixedTickConnection','FixedTickConnection','ActorComponent','SpectreGameInstance','FixedTickInputComponent','SpectreFixedTickInputComponent','SpectreControllerStateHolder','SpectreMatchGameSession','ViewStateComponent','ViewState','SpectreWeaponViewState','FixedTickGroupComponent','StateReplicationComponent','SpectreMovementComponent','SpectrePlayerMovementComponent','SpectreMovementState'}
        contexts={line.split('\t')[1] for line in lines if line.split('\t')[4] in classes}
        if '--class' in sys.argv:
            classes=set(sys.argv[sys.argv.index('--class')+1].split(','))
            contexts={line.split('\t')[1] for line in lines if line.split('\t')[4] in classes}
        for line in lines:
            fields=line.split('\t',4)
            if fields[4] in wanted or fields[4] in classes or fields[1] in live.values() or fields[2] in contexts or fields[3] in contexts or fields[4].startswith(('BP_SpectrePlayerControllerForMenu_C_','FixedTickManagerComponent_','SpectreFixedTickConnection_')):
                address=int(fields[1],16); data=c.create_string_buffer(8192); size=c.c_size_t()
                if not k.ReadProcessMemory(h,address,data,8192,c.byref(size)): continue
                vt=struct.unpack_from('<Q',data.raw)[0]; table=c.create_string_buffer(8192)
                k.ReadProcessMemory(h,vt,table,8192,c.byref(size))
                props=[]
                prop=struct.unpack_from('<Q',data.raw,0x58)[0]^0xe1c92a4f461f78fe
                for _ in range(32):
                    if not 0x10000<prop<0x7fffffffffff:break
                    pb=c.create_string_buffer(128)
                    if not k.ReadProcessMemory(h,prop,pb,128,c.byref(size)):break
                    props.append({'address':hex(prop),'data':pb.raw.hex(),'offset':struct.unpack_from('<i',pb.raw,0x4c)[0],'size':struct.unpack_from('<i',pb.raw,0x3c)[0]})
                    prop=struct.unpack_from('<Q',pb.raw,0x20)[0]
                selected[fields[4]+'@'+fields[1]]={'address':hex(address),'data':data.raw.hex(),'vtable':table.raw.hex(),'vtableAddress':hex(vt),'properties':props}
        (root/'runtime/object-details.json').write_text(json.dumps(selected,indent=2))
        print(json.dumps({name:value['address'] for name,value in selected.items()}))
        sys.exit(0)
    if '--blueprint-code' in sys.argv:
        # Read-only: recover the loaded Blueprint function bytes and object
        # references. This does not interpret or modify the bytecode.
        target=sys.argv[sys.argv.index('--blueprint-code')+1]
        def read(address,length):
            buf=c.create_string_buffer(length);size=c.c_size_t()
            if not k.ReadProcessMemory(h,address,buf,length,c.byref(size)):raise c.WinError(c.get_last_error())
            return buf.raw
        rows=[line.split('\t',4) for line in (root/'logs/range-objects.tsv').read_text().splitlines()]
        names={int(row[1],16):row[4] for row in rows}
        owners={row[1] for row in rows if row[4] in target.split(',')}
        result=[]
        for row in rows:
            if row[3] not in owners or names.get(int(row[2],16))!='Function':continue
            address=int(row[1],16);data=read(address,0x110)
            script,length,capacity=struct.unpack_from('<Qii',data,0xc0)
            if not 0<length<=capacity<=1048576:continue
            code=read(script,length)
            refs=[{'offset':hex(i),'name':names[value],'address':hex(value)} for i in range(max(0,len(code)-7)) if (value:=struct.unpack_from('<Q',code,i)[0]) in names]
            result.append({'name':row[4],'owner':names[int(row[3],16)],'address':hex(address),'script':hex(script),'bytes':length,'hex':code.hex(),'references':refs})
        (root/'runtime/blueprint-code.json').write_text(json.dumps(result,indent=2))
        print(json.dumps(result,indent=2));sys.exit(0)
    failed=[]; out=root/'runtime/client-image.bin'
    buf=c.create_string_buffer(4096)
    with out.open('wb') as f:
        for off in range(0,info.size,4096):
            read=c.c_size_t()
            if k.ReadProcessMemory(h,info.base+off,buf,4096,c.byref(read)) and read.value==4096:
                f.write(buf.raw)
            else:
                f.write(bytes(4096)); failed.append(off)
    groups=[]
    for off in failed:
        if groups and groups[-1][1]==off: groups[-1][1]+=4096
        else: groups.append([off,off+4096])
    report={'base':hex(info.base),'imageSize':info.size,'unreadableRanges':[[hex(a),hex(b)] for a,b in groups]}
    (root/'logs/client-image-read.json').write_text(json.dumps(report,indent=2))
    print(json.dumps({'base':report['base'], 'imageSize':info.size, 'unreadablePages':len(failed), 'unreadableRanges':len(groups)}))
finally: k.CloseHandle(h)


