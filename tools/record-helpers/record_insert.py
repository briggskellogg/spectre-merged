"""Insert the text of a file into FIRST-PRINCIPLES.md directly before "## Open decisions".
Usage: record_insert.py <project root> <text file>   (the text file is UTF-8 with LF line ends)"""
import io, os, sys
root, src = sys.argv[1], sys.argv[2]
p = os.path.join(root, 'FIRST-PRINCIPLES.md')
s = io.open(p, encoding='utf-8', newline='').read()
add = io.open(src, encoding='utf-8', newline='').read().replace('\r\n', '\n')
if not add.endswith('\n\n'):
    add = add.rstrip('\n') + '\n\n'
anchor = "## Open decisions"
assert s.count(anchor) == 1
first = add.strip().split('\n')[0][:60]
assert first not in s, 'this text is already in the record: ' + first
nl = '\r\n' if '\r\n' in s else '\n'
s = s.replace(anchor, add.replace('\n', nl) + anchor)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('recorded: ' + first)
