"""Disassemble a region of the saved client image for reading. File-only.

usage: dis.py fn <rva>            estimated enclosing function, whole body
       dis.py at <rva> [before] [after]   window of instructions around an address
       dis.py range <start> <end>

Function starts are estimated: this build has no int3 padding and the saved
image's unwind table is blank, so a start is the nearest earlier 16-byte
boundary that looks like a prologue and follows a return or jump.
"""
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'runtime/python-libs'))
from capstone import Cs, CS_ARCH_X86, CS_MODE_64  # noqa: E402

data = (ROOT / 'runtime/client-image.bin').read_bytes()
md = Cs(CS_ARCH_X86, CS_MODE_64)
TEXT = (0x1000, 0x704d000)
PROLOGUES = (b'\x48\x89\x5c\x24', b'\x48\x89\x4c\x24', b'\x48\x89\x54\x24', b'\x4c\x89\x44\x24', b'\x4c\x89\x4c\x24',
             b'\x48\x89\x74\x24', b'\x48\x89\x6c\x24', b'\x48\x89\x7c\x24', b'\x48\x8b\xc4', b'\x4c\x8b\xdc', b'\x48\x83\xec',
             b'\x48\x81\xec', b'\x40\x53', b'\x40\x55', b'\x40\x56', b'\x40\x57', b'\x41\x54', b'\x41\x55', b'\x41\x56',
             b'\x41\x57', b'\x55', b'\x53', b'\x56', b'\x57', b'\x44\x88', b'\x44\x89', b'\x88\x54\x24', b'\x89\x54\x24',
             b'\xf3\x0f\x11', b'\x0f\x29', b'\x33\xc0', b'\x48\x8b\x01', b'\x48\x8b\x41', b'\x48\x8d\x05', b'\x0f\xb6', b'\x8b\x81',
             b'\x48\x8b\x81', b'\xe9', b'\xc3', b'\xb0', b'\x32\xc0', b'\x48\x8b\x49', b'\x45\x33', b'\x45\x85', b'\x4c\x8b')


def looks_like_start(address):
    if address & 15 or not data[address:address + 4].startswith(PROLOGUES):
        return False
    # A return, tail jump or another function's end must sit just before the gap.
    tail = data[address - 24:address]
    return b'\xc3' in tail or b'\xe9' in tail or b'\xeb' in tail or b'\xcc' in tail


def decodes_to(start, target, limit=0x8000):
    for ins in md.disasm(data[start:min(target + 16, start + limit)], start):
        if ins.address == target:
            return True
        if ins.address > target:
            return False
    return False


def function_start(rva):
    address = rva & ~15
    floor = max(TEXT[0], rva - 0x8000)
    while address >= floor:
        if looks_like_start(address) and decodes_to(address, rva):
            return address
        address -= 16
    return None


def function_end(start, limit=0x6000):
    last = start
    for ins in md.disasm(data[start:start + limit], start):
        last = ins.address + ins.size
        if ins.mnemonic in ('ret', 'jmp') and not ins.op_str.startswith('0x'):
            nxt = (last + 15) & ~15
            if looks_like_start(nxt):
                return last
    return last


def show(start, end, mark=None):
    for ins in md.disasm(data[start:end], start):
        flag = ' <<<' if mark is not None and ins.address == mark else ''
        print(f'{ins.address:x} {ins.mnemonic} {ins.op_str}{flag}')


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'range':
        show(int(sys.argv[2], 16), int(sys.argv[3], 16))
    elif mode == 'fn':
        rva = int(sys.argv[2], 16)
        start = function_start(rva)
        if start is None:
            sys.exit('no function start found')
        end = function_end(start)
        print(f'; estimated function {start:#x}..{end:#x} ({end - start} bytes)')
        show(start, end, rva)
    elif mode == 'at':
        rva = int(sys.argv[2], 16)
        before = int(sys.argv[3]) if len(sys.argv) > 3 else 40
        after = int(sys.argv[4]) if len(sys.argv) > 4 else 40
        start = function_start(rva)
        if start is None:
            sys.exit('no function start found')
        ins = list(md.disasm(data[start:rva + 0x400], start))
        index = next(i for i, x in enumerate(ins) if x.address == rva)
        print(f'; estimated function start {start:#x}')
        for x in ins[max(0, index - before):index + after]:
            flag = ' <<<' if x.address == rva else ''
            print(f'{x.address:x} {x.mnemonic} {x.op_str}{flag}')
