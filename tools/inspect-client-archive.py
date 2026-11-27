import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent.parent
archive = root / 'downloads/LATEST_STOCK.zip'
assert archive.stat().st_size == 11211630346, 'Archive size differs from published Drive metadata'
with zipfile.ZipFile(archive) as zf:
    entries = [{'name': info.filename, 'bytes': info.file_size, 'compressed': info.compress_size, 'crc32': f'{info.CRC:08x}'} for info in zf.infolist()]
(root / 'downloads/client-inventory.json').write_text(json.dumps(entries, indent=2), encoding='utf-8')
print(json.dumps({'files': len(entries), 'uncompressed_bytes': sum(entry['bytes'] for entry in entries)}))
for entry in entries:
    if entry['name'].lower().endswith(('.exe', '.pak', '.ini', '.version', '.umap')):
        print(json.dumps(entry))
