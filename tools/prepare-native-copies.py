"""Generate relocation metadata, not game code, from the verified local image."""
from pathlib import Path
import sys, json
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'runtime/python-libs'))
from capstone import Cs, CS_ARCH_X86, CS_MODE_64, CS_GRP_BRANCH_RELATIVE, CS_GRP_JUMP
from capstone.x86 import X86_OP_MEM, X86_OP_IMM, X86_REG_RIP

data=(ROOT/'runtime/client-image.bin').read_bytes()
md=Cs(CS_ARCH_X86,CS_MODE_64);md.detail=True
specs=[('LocalTick',0x2270890,0x2272cf7,[0x2271ffe,0x2272744]),
       ('LocalInterpolate',0x3394fb0,0x339516a,[0x339502e]),
       ('LocalFireActivate',0x336e010,0x336e1be,[]),
       ('LocalFireTrace',0x336e1c0,0x336fa2d,[]),
       ('LocalProjectileInterpolate',0x30c8950,0x30c8dba,[]),
       ('LocalOverlapTick',0x30c1670,0x30c2c06,[]),
       ('LocalWeaponTick',0x3431070,0x3431228,[0x34310a4]),
       ('LocalWeaponEffects',0x34340b0,0x3434442,[]),
       ('LocalWeaponFirePresentation',0x343fb70,0x3440027,[]),
       ('LocalWeaponFireSound',0x3442600,0x3442f30,[]),
       ('LocalWeaponFireStop',0x3440030,0x3440186,[]),
       ('LocalHitCue',0x3361e30,0x336275d,[0x3361f39,0x3361fe1]),
       ('LocalTrailCue',0x33096a0,0x3309877,[0x330972e,0x33097ae,0x33097b8]),
       ('LocalPostProcessEligible',0x306d830,0x306d949,[]),
       ('LocalPostProcessCreate',0x306d4a0,0x306d76d,[]),
       ('LocalPostProcessMaterials',0x306ccf0,0x306d43f,[]),
       ('LocalPostProcessStart',0x306bfb0,0x306c1e9,[]),
       ('LocalPostProcessView',0x3502660,0x3502898,[]),
       ('LocalAimStepStart',0x3454df0,0x3454edb,[])]
out=['// Generated metadata only. No original executable bytes are embedded.', '#pragma once',
     'struct NativeRelocation { unsigned offset, width, next, target; bool internal; };',
     'struct NativeCopySpec { unsigned rva,size; uint64_t hash; const NativeRelocation* relocations; unsigned count; const unsigned* gates; unsigned gateCount; };']
reports=[]
# Exact short branches only; no actor/state authority bits are changed.
short_gates={
 'LocalWeaponEffects':[(0x3434341,'7410')],
 'LocalWeaponFirePresentation':[(0x343fd42,'7578')],
 'LocalWeaponFireSound':[(0x3442a09,'7420'),(0x3442d76,'7430'),(0x3442ee2,'7412')],
 'LocalWeaponFireStop':[(0x3440162,'740d')],
 'LocalAimStepStart':[(0x3454e59,'754e')],
}
for name,start,end,gates in specs:
    code=data[start:end];ins=list(md.disasm(code,start))
    if name=='LocalWeaponEffects':
        # Original dirty-attachment/effects update. The two skipped callees
        # update Niagara components recorded at weapon+0x1568 and +0x14e8.
        # Keep the dirty flag, owner, mesh, attachment and view checks intact.
        assert data[0x343432d:0x3434334]==bytes.fromhex('80bb1401000003')
        assert data[0x3434341:0x3434343]==bytes.fromhex('7410')
        assert [(i.address,i.operands[0].imm) for i in ins if i.mnemonic=='call' and i.address in (0x3434346,0x343434e)]==[(0x3434346,0x3440980),(0x343434e,0x3441440)]
    if name=='LocalPostProcessEligible':
        # A standalone world has neither NetDriver nor DemoNetDriver. Continue
        # with the original avatar/view checks instead of rejecting all effects.
        assert code[0x3d:0x43]==bytes.fromhex('0f84bf000000')
        assert data[0x306d863:0x306d86d]==bytes.fromhex('488b88f00000004885c9')
    if name=='LocalProjectileInterpolate':
        # Local authoritative puck display reads its original simulated state.
        # Physics, collision and the rest of the native presentation stay intact.
        assert code[0x85:0x89]==bytes.fromhex('4c8b7038')
        selected=list(md.disasm(bytes.fromhex('4989c690'),start+0x85))
        assert [(i.mnemonic,i.op_str) for i in selected]==[('mov','r14, rax'),('nop','')]
    assert ins and ins[-1].address+ins[-1].size==end and ins[-1].mnemonic in ('ret','jmp')
    assert sum(i.size for i in ins)==len(code)
    for address,expected in short_gates.get(name,[]):
        gate=next(i for i in ins if i.address==address)
        assert gate.bytes.hex()==expected and gate.size==2
        assert start<=gate.operands[0].imm<end
    if name=='LocalWeaponFirePresentation':
        assert data[0x343fd3e:0x343fd42].hex()=='80783100'
        assert data[0x343fd44:0x343fd4a].hex()=='807832007572' # predicted-state guard stays
        assert data[0x343fe64:0x343fe6b].hex()=='80bf1401000003' # force feedback authority guard stays
    if name=='LocalWeaponFireSound':
        assert data[0x3442a06:0x3442a09].hex()==data[0x3442d73:0x3442d76].hex()=='80fb03'
        assert data[0x3442edb:0x3442ee2].hex()=='80be1401000003'
    if name=='LocalWeaponFireStop':
        assert data[0x344015b:0x3440162].hex()=='80bb1401000003'
    if name=='LocalAimStepStart':
        # View-state component, slot +0x30 of its interface table (v60). Only
        # "the holder has authority (+0x31): take the holder's own progress"
        # is removed; the local test (+0x32) before it and everything after stay.
        assert data[0x3454e4b:0x3454e5f].hex()=='488b473080783200755480783100754e488b4878'
        assert next(i for i in ins if i.address==0x3454e59).operands[0].imm==0x3454ea9
        assert [(i.address,i.operands[0].imm) for i in ins if i.mnemonic=='call']==[(0x3454e0a,0x36d0d90),(0x3454e82,0x381d610)]
        # The class the routine requires of the presentation copy (holder+0x38)
        # is cached by its getter at image+0x8e59be0; the bridge reads it there.
        assert data[0x381d61f:0x381d62f].hex()=='488b05bac563054885c00f851a0b0000' and 0x381d626+0x563c5ba==0x8e59be0
        assert data[0x381e149:0x381e152].hex()=='4881c4f00000005dc3'
        # The table. The component's constructor stores three tables one after
        # another (0x3454761..0x345477d): image+0x76b3dd0 at +0, 0x76b4210 at
        # +0x30 and 0x76b3d30 at +0xb8. A scan of the whole text section for
        # rip-relative lea (November 27, 2026) found no reference to anything
        # between 0x76b3d30 and 0x76b3dd0, so the interface table ends where
        # the class's own table begins: 20 slots.
        assert data[0x3454761:0x3454784].hex()=='488d0568f62504488903488d059efa250448894330488d05b3f52504488983b8000000'
        assert 0x3454768+0x425f668==0x76b3dd0 and 0x3454772+0x425fa9e==0x76b4210 and 0x345477d+0x425f5b3==0x76b3d30
        pe=int.from_bytes(data[0x3c:0x40],'little');image_base=int.from_bytes(data[pe+0x30:pe+0x38],'little')
        view_table=[int.from_bytes(data[0x76b3d30+8*k:0x76b3d38+8*k],'little')-image_base for k in range(20)]
        assert all(0x1000<=entry<0x704d000 for entry in view_table)
        assert view_table[0x30//8]==0x3454df0 and view_table[0x40//8]==0x34557f0
        aim_view_table_slots=(0x76b3dd0-0x76b3d30)//8
    relocs=[]
    for i in ins:
        assert not (i.group(CS_GRP_JUMP) and not i.group(CS_GRP_BRANCH_RELATIVE)), 'Indirect jump needs separate audit'
        for o in i.operands:
            if o.type==X86_OP_MEM and o.mem.base==X86_REG_RIP:
                target=i.address+i.size+o.mem.disp
                # This Capstone build reports disp_size=2 for 66-prefixed MOVDQA,
                # although x64 RIP-relative addressing always has a signed disp32.
                assert int.from_bytes(i.bytes[i.disp_offset:i.disp_offset+4],'little',signed=True)==o.mem.disp
                relocs.append((i.address-start+i.disp_offset,4,i.address-start+i.size,target,False))
        if i.group(CS_GRP_BRANCH_RELATIVE):
            target=next(o.imm for o in i.operands if o.type==X86_OP_IMM)
            internal=start<=target<end
            assert internal or i.imm_size==4, 'External short branch needs expansion'
            relocs.append((i.address-start+i.imm_offset,i.imm_size,i.address-start+i.size,target,internal))
    for gate in gates:
        i=next(i for i in ins if i.address==gate)
        expected=b'\x0f\x84' if gate in (0x34310a4,0x3361f39,0x330972e) else b'\x0f\x85'
        assert i.bytes[:2]==expected and i.size==6
        if name=='LocalWeaponTick':
            assert data[gate-7:gate]==bytes.fromhex('80bb1401000003')
            assert i.operands[0].imm==0x343113e
        if name=='LocalHitCue':
            assert i.operands[0].imm==0x3362740
            if gate==0x3361f39:assert data[gate-8:gate]==bytes.fromhex('4180be1401000003')
            else:assert data[gate-2:gate]==bytes.fromhex('84c0')
        if name=='LocalTrailCue':
            assert i.operands[0].imm==0x330985a
            if gate==0x330972e:assert data[gate-7:gate]==bytes.fromhex('80bf1401000003')
            else:assert data[gate-4:gate]==bytes.fromhex('8078'+('31' if gate==0x33097ae else '32')+'00')
    h=14695981039346656037
    for byte in code:h=((h^byte)*1099511628211)&0xffffffffffffffff
    out.append(f'static const NativeRelocation {name}Relocations[]={{')
    out.extend(f' {{{off:#x},{width},{nxt:#x},{target:#x},{str(internal).lower()}}},' for off,width,nxt,target,internal in relocs)
    out.append('};')
    out.append(f'static const unsigned {name}Gates[]={{'+','.join(hex(g-start) for g in gates)+'};')
    out.append(f'static const NativeCopySpec {name}Spec={{{start:#x},{end-start:#x},{h:#x}ull,{name}Relocations,{len(relocs)},{name}Gates,{len(gates)}}};')
    reports.append({'function':name,'size':len(code),'instructions':len(ins),'relocations':len(relocs),'hash':hex(h)})
    # Verify every relocation at several new addresses, and preserve every byte
    # outside the reviewed relative operands and selected presentation gates.
    for shift in (0x10000000,0x40000000,0x60000000):
        copied=bytearray(code)
        for off,width,nxt,target,internal in relocs:
            selected=0x306d884 if name=='LocalPostProcessEligible' and off==0x3f else target
            adjusted=selected+(shift if internal else 0)-(start+shift+nxt)
            copied[off:off+width]=adjusted.to_bytes(width,'little',signed=True)
        for gate in gates:copied[gate-start:gate-start+6]=b'\x90'*6
        if name=='LocalProjectileInterpolate':copied[0x85:0x89]=bytes.fromhex('4989c690')
        for address,_ in short_gates.get(name,[]):copied[address-start:address-start+2]=b'\x90\x90'
        by_address={i.address:i for i in md.disasm(bytes(copied),start+shift)}
        for old in ins:
            if any(gate<=old.address<gate+6 for gate in gates):continue
            if any(old.address==address for address,_ in short_gates.get(name,[])):
                assert by_address[old.address+shift].mnemonic=='nop'
                assert by_address[old.address+shift+1].mnemonic=='nop'
                continue
            if name=='LocalProjectileInterpolate' and old.address==start+0x85:
                assert by_address[old.address+shift].mnemonic=='mov'
                assert by_address[old.address+shift].op_str=='r14, rax'
                assert by_address[old.address+shift+3].mnemonic=='nop'
                continue
            new=by_address[old.address+shift]
            assert old.mnemonic==new.mnemonic and old.size==new.size
            for x,y in zip(old.operands,new.operands):
                if x.type==X86_OP_MEM and x.mem.base==X86_REG_RIP:
                    assert old.address+old.size+x.mem.disp==new.address+new.size+y.mem.disp
                elif x.type==X86_OP_IMM and old.group(CS_GRP_BRANCH_RELATIVE):
                    selected=0x306d884 if name=='LocalPostProcessEligible' and old.address==0x306d86d else x.imm
                    assert y.imm==selected+(shift if start<=selected<end else 0)
out.append(f'static const unsigned LocalAimViewTableSlots={aim_view_table_slots};')
(ROOT/'tools/NativeCopyMetadata.h').write_text('\n'.join(out)+'\n')
print(json.dumps(reports))
