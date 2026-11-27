"""Disassemble a function body copied out of the running client. File-only.

usage: read-code-dump.py <logs/code-RVA.txt> [max instructions]

The bridge's `dumpcode` diagnostic writes these files: a header line
(entry=<image offset asked for> target=<address the body really lives at>
base=<image base in that run> size=<image size> hops=<runtime jumps followed>)
and one line of hexadecimal bytes. Bodies reached through the client's runtime
jump table live outside the image, so addresses are shown as they were in that
run; any address inside the image is also given as game+<offset>, which is the
form every other tool here uses.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'runtime/python-libs'))
from capstone import Cs, CS_ARCH_X86, CS_MODE_64  # noqa: E402
from capstone.x86 import X86_OP_IMM, X86_OP_MEM, X86_REG_RIP  # noqa: E402


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    lines = Path(sys.argv[1]).read_text(encoding='ascii').splitlines()
    limit = int(sys.argv[2]) if len(sys.argv) > 2 else 400
    header = dict(part.split('=') for part in lines[0].split())
    entry, target, base, size = (int(header[k], 16) for k in ('entry', 'target', 'base', 'size'))
    code = bytes.fromhex(lines[1]) if len(lines) > 1 else b''
    inside = base <= target < base + size
    print(f'entry game+{entry:x}; body at ' + (f'game+{target - base:x}' if inside else f'{target:x} (outside the image)') +
          f'; {header["hops"]} runtime jump(s) followed; {len(code)} bytes')

    def name(address):
        return f'game+{address - base:x}' if base <= address < base + size else f'{address:x}'

    md = Cs(CS_ARCH_X86, CS_MODE_64)
    md.detail = True
    count = 0
    returned = False
    for ins in md.disasm(code, target):
        note = ''
        for op in ins.operands:
            if op.type == X86_OP_MEM and op.mem.base == X86_REG_RIP:
                note = '   ; ' + name(ins.address + ins.size + op.mem.disp)
            elif op.type == X86_OP_IMM and ins.mnemonic.startswith(('call', 'j')):
                note = '   ; ' + name(op.imm)
        text = re.sub(r'\s+', ' ', f'{ins.mnemonic} {ins.op_str}').strip()
        print(f'{ins.address - target:5x}  {text}{note}')
        count += 1
        # Stop after the padding that follows the function's last return.
        if returned and ins.mnemonic in ('int3', 'nop'):
            break
        returned = ins.mnemonic == 'ret' or (ins.mnemonic == 'jmp' and not ins.op_str.startswith('0x'))
        if count >= limit:
            print(f'... stopped after {limit} instructions')
            break


if __name__ == '__main__':
    main()
