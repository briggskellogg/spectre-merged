"""Read one of the engine's own crash dumps: the exception, the faulting thread's registers, what its stack holds,
and on request the modules, the threads and a piece of memory.

Every time the game ends by itself the engine writes a folder
  %LOCALAPPDATA%/Spectre/Saved/Crashes/UE4CC-Windows-<id>_0001/   (UE4Minidump.dmp, CrashContext.runtime-xml)
Read it before anything is concluded about how a run ended (FIRST-PRINCIPLES.md, the correction of November 28,
23:40: two builds were misread because only the flight recorder's last lines were looked at).

Usage: read-crash-dump.py <UE4Minidump.dmp | its folder | latest | list> [--stack N] [--modules] [--threads]
                          [--mem ADDR LEN] [--find ADDR]
  list     the crash folders with their times, newest last
  latest   the newest folder's dump
Only reads. Addresses are printed as module+offset where a module covers them. A value on the stack that falls
inside a module is not always a return address: stale values are listed too."""
import struct, sys, io, os, time

def crash_root():
    return os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Spectre', 'Saved', 'Crashes')

def crash_folders():
    root = crash_root()
    found = []
    if os.path.isdir(root):
        for name in os.listdir(root):
            dump = os.path.join(root, name, 'UE4Minidump.dmp')
            if os.path.isfile(dump):
                found.append((os.path.getmtime(dump), name, dump))
    return sorted(found)

def main():
    if len(sys.argv) < 2:
        print(__doc__); return
    path = sys.argv[1]
    if path == 'list':
        for when, name, dump in crash_folders():
            print(time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(when)), name)
        return
    if path == 'latest':
        found = crash_folders()
        if not found:
            print('no crash folder under', crash_root()); return
        path = found[-1][2]
    elif os.path.isdir(path):
        path = os.path.join(path, 'UE4Minidump.dmp')
    data = io.open(path, 'rb').read()
    sig, ver, nstreams, dir_rva, checksum, tds, flags = struct.unpack_from('<IIIIIIQ', data, 0)
    assert sig == 0x504d444d, 'not a minidump'
    streams = {}
    for i in range(nstreams):
        stype, size, rva = struct.unpack_from('<III', data, dir_rva + 12 * i)
        streams[stype] = (rva, size)
    print('minidump', path.replace(chr(92), '/').split('/')[-2] if '/' in path.replace(chr(92), '/') else path, 'size', len(data), 'flags 0x%x' % flags, 'streams', sorted(streams))

    def mdstring(rva):
        n, = struct.unpack_from('<I', data, rva)
        return data[rva + 4: rva + 4 + n].decode('utf-16-le', 'replace')

    modules = []
    if 4 in streams:
        rva, size = streams[4]
        n, = struct.unpack_from('<I', data, rva)
        for i in range(n):
            off = rva + 4 + 108 * i
            base, msize, chk, tstamp, name_rva = struct.unpack_from('<QIIII', data, off)
            name = mdstring(name_rva)
            modules.append((base, msize, name, tstamp))
    modules.sort()

    def where(a):
        for base, msize, name, _ in modules:
            if base <= a < base + msize:
                short = name.replace(chr(92), '/').split('/')[-1]
                return '%s+0x%x' % (short, a - base)
        return None

    # memory: Memory64ListStream (9) or MemoryListStream (5)
    regions = []
    if 9 in streams:
        rva, size = streams[9]
        n, base_rva = struct.unpack_from('<QQ', data, rva)
        cur = base_rva
        for i in range(n):
            start, dsize = struct.unpack_from('<QQ', data, rva + 16 + 16 * i)
            regions.append((start, dsize, cur)); cur += dsize
    if 5 in streams:
        rva, size = streams[5]
        n, = struct.unpack_from('<I', data, rva)
        for i in range(n):
            start, dsize, drva = struct.unpack_from('<QII', data, rva + 4 + 16 * i)
            regions.append((start, dsize, drva))

    def read(a, n):
        for start, dsize, drva in regions:
            if start <= a < start + dsize:
                k = min(n, start + dsize - a)
                return data[drva + (a - start): drva + (a - start) + k]
        return None

    threads = {}
    if 3 in streams:
        rva, size = streams[3]
        n, = struct.unpack_from('<I', data, rva)
        for i in range(n):
            off = rva + 4 + 48 * i
            tid, susp, pclass, prio, teb, stack_start, stack_size, stack_rva, ctx_size, ctx_rva = struct.unpack_from('<IIIIQQIIII', data, off)
            threads[tid] = dict(teb=teb, stack_start=stack_start, stack_size=stack_size, stack_rva=stack_rva, ctx_size=ctx_size, ctx_rva=ctx_rva)
            regions.append((stack_start, stack_size, stack_rva))

    def context(ctx_rva):
        # CONTEXT (AMD64): Rax at 0x78, ... Rip at 0xf8
        names = ['rax', 'rcx', 'rdx', 'rbx', 'rsp', 'rbp', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15', 'rip']
        vals = struct.unpack_from('<17Q', data, ctx_rva + 0x78)
        return dict(zip(names, vals))

    exc_tid = None
    if 6 in streams:
        rva, size = streams[6]
        exc_tid, align, code, eflags, erecord, eaddr, nparams, align2 = struct.unpack_from('<IIIIQQII', data, rva)
        params = struct.unpack_from('<15Q', data, rva + 8 + 32)
        ctx_size, ctx_rva = struct.unpack_from('<II', data, rva + 8 + 152)
        print('exception: thread %d code 0x%08x at 0x%x (%s) params %s' % (exc_tid, code, eaddr, where(eaddr), ['0x%x' % p for p in params[:nparams]]))
        if code == 0xc0000005 and nparams >= 2:
            kind = {0: 'read', 1: 'write', 8: 'execute'}.get(params[0], '?')
            print('  access violation: %s of 0x%x (%s)' % (kind, params[1], where(params[1])))
        c = context(ctx_rva)
        print('  registers at the fault:')
        for k in ['rip', 'rsp', 'rbp', 'rax', 'rcx', 'rdx', 'rbx', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15']:
            print('    %-3s 0x%016x  %s' % (k, c[k], where(c[k]) or ''))
        depth = 64
        if '--stack' in sys.argv:
            depth = int(sys.argv[sys.argv.index('--stack') + 1])
        t = threads.get(exc_tid)
        if t:
            print('  thread stack region 0x%x..0x%x' % (t['stack_start'], t['stack_start'] + t['stack_size']))
        raw = read(c['rsp'], 8 * depth)
        if raw:
            print('  stack from rsp (values that fall inside a module are named):')
            for i in range(0, len(raw) - 7, 8):
                v, = struct.unpack_from('<Q', raw, i)
                w = where(v)
                if w or i < 8 * 8:
                    print('    [rsp+0x%03x] 0x%016x  %s' % (i, v, w or ''))
        else:
            print('  stack memory at rsp not in the dump')
        code_bytes = read(c['rip'], 16)
        print('  bytes at rip:', code_bytes.hex(' ') if code_bytes else 'not in the dump')

    if '--modules' in sys.argv:
        print('modules (%d):' % len(modules))
        for base, msize, name, tstamp in modules:
            print('  0x%016x  size 0x%08x  %s' % (base, msize, name.replace(chr(92), '/').split('/')[-1]))
    if '--threads' in sys.argv:
        print('threads (%d):' % len(threads))
        for tid, t in sorted(threads.items()):
            c = context(t['ctx_rva'])
            print('  %6d rip 0x%x %s  rsp 0x%x%s' % (tid, c['rip'], where(c['rip']) or '', c['rsp'], '  <- faulting' if tid == exc_tid else ''))
    if '--mem' in sys.argv:
        k = sys.argv.index('--mem'); a = int(sys.argv[k + 1], 16); n = int(sys.argv[k + 2], 0)
        raw = read(a, n)
        print('memory 0x%x (%s):' % (a, where(a)), raw.hex(' ') if raw else 'not in the dump')
    if '--find' in sys.argv:
        a = int(sys.argv[sys.argv.index('--find') + 1], 16)
        print('0x%x is %s' % (a, where(a)))
        for start, dsize, drva in regions:
            if start <= a < start + dsize:
                print('  in dumped memory region 0x%x size 0x%x' % (start, dsize))

main()
