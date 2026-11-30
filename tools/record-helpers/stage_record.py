"""Stage FIRST-PRINCIPLES.md without the section that someone else appended (kept in the working file)."""
import io, os, subprocess, sys
root = sys.argv[1]
p = os.path.join(root, 'FIRST-PRINCIPLES.md')
data = io.open(p, 'rb').read()
head = b'## Direction from Briggs (2026-11-28, relayed via Dispatch)'
at = data.find(head)
if at < 0:
    print('no foreign section; staging the file as it is')
    subprocess.check_call(['git', '-C', root, 'add', 'FIRST-PRINCIPLES.md'])
    sys.exit(0)
end = data.find(b'\n## ', at + len(head))
kept = data[:at].rstrip(b'\r\n') + b'\n' + (data[end + 1:] if end >= 0 else b'')
blob = subprocess.run(['git', '-C', root, 'hash-object', '-w', '--stdin', '--path', 'FIRST-PRINCIPLES.md'], input=kept, stdout=subprocess.PIPE, check=True).stdout.decode().strip()
subprocess.check_call(['git', '-C', root, 'update-index', '--cacheinfo', '100644,%s,FIRST-PRINCIPLES.md' % blob])
print('staged without the foreign section (%d of %d bytes), blob %s' % (len(kept), len(data), blob[:10]))
