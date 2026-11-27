"""Extract ZIP files into an isolated directory, validating paths and entry CRCs."""
import argparse
import json
import shutil
import stat
import time
import zipfile
from pathlib import Path, PurePosixPath

parser = argparse.ArgumentParser()
parser.add_argument("archive", type=Path)
parser.add_argument("destination", type=Path)
parser.add_argument("--prefix", action="append", default=[])
args = parser.parse_args()
root = args.destination.resolve()
root.mkdir(parents=True, exist_ok=True)
started = time.monotonic()
last_report = started
count = total = 0
with zipfile.ZipFile(args.archive) as archive:
    entries = archive.infolist()
    selected = []
    for entry in entries:
        name = entry.filename.replace("\\", "/")
        parts = PurePosixPath(name).parts
        if name.startswith("/") or ".." in parts or any(":" in p for p in parts):
            raise ValueError(f"Unsafe archive path: {name}")
        if stat.S_ISLNK(entry.external_attr >> 16):
            raise ValueError(f"Archive symlink not allowed: {name}")
        if args.prefix and not any(name.startswith(p) for p in args.prefix):
            continue
        target = (root / name).resolve()
        if not target.is_relative_to(root):
            raise ValueError(f"Path outside destination: {name}")
        selected.append((entry, target))
    expected = sum(entry.file_size for entry, _ in selected)
    print(json.dumps({"files": len(selected), "uncompressed_bytes": expected}), flush=True)
    for entry, target in selected:
        if entry.is_dir():
            target.mkdir(parents=True, exist_ok=True)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        # A separate partial file never makes an incomplete extraction look complete.
        partial = target.with_name(target.name + ".extracting")
        with archive.open(entry) as source, partial.open("wb") as output:
            shutil.copyfileobj(source, output, length=4 * 1024 * 1024)
        partial.replace(target)
        count += 1
        total += entry.file_size
        if time.monotonic() - last_report > 20:
            print(json.dumps({"extracted_files": count, "bytes": total}), flush=True)
            last_report = time.monotonic()
print(json.dumps({"complete": True, "files": count, "bytes": total,
                  "seconds": round(time.monotonic() - started, 1)}), flush=True)
