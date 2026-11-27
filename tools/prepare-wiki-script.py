"""Preserve the maintainer's published PAK reader and expose its embedded C for review."""
import base64
from pathlib import Path
import re
import zlib

root = Path(__file__).resolve().parent.parent
wiki = (root / 'downloads/community-wiki.md').read_text(encoding='utf-8')
script = re.search(r'```quickbms\s*\n(.*?)\n```', wiki, re.S).group(1)
(root / 'tools/spectre-latest.bms').write_text(script, encoding='utf-8')
encoded = re.search(r'set MEMORY_FILE100 compressed "([^"]+)"', script).group(1)
code = zlib.decompress(base64.b64decode(encoded)).decode('utf-8')
(root / 'tools/wiki-embedded-decrypt.c').write_text(code, encoding='utf-8')
print(f'Preserved BMS script ({len(script)} characters) and embedded C ({len(code)} characters).')
