"""Check local skill references and PNG chunk integrity without network access."""
import hashlib
import json
from pathlib import Path
import re
import struct
import zlib

root = Path(__file__).resolve().parents[1] / "skills"
manifest = json.loads((root.parent / "SHA256.json").read_text())
for name, digest in manifest.items():
    assert hashlib.sha256((root / name).read_bytes()).hexdigest() == digest, name
for skill in root.glob("*/SKILL.md"):
    refs = set(re.findall(r"(?:references|templates)/[\w./-]+", skill.read_text()))
    for ref in refs:
        assert (skill.parent / ref.rstrip(".")).is_file(), (skill, ref)
    print("PASS references", skill.parent.name, len(refs))

flyer = root / "artifact-template-lucky-store-monthly-flyer"
artifact = json.loads((flyer / "artifact-template.json").read_text())
assert artifact["schemaVersion"] == 1
for key in ("reference", "preview"):
    data = (flyer / artifact[key]).read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    pos, compressed, ended = 8, bytearray(), False
    while pos < len(data):
        length = struct.unpack_from(">I", data, pos)[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        crc = struct.unpack_from(">I", data, pos + 8 + length)[0]
        assert zlib.crc32(kind + body) & 0xffffffff == crc, key
        if kind == b"IHDR":
            assert struct.unpack_from(">II", body) == (1600, 2000)
        if kind == b"IDAT":
            compressed.extend(body)
        pos += length + 12
        if kind == b"IEND":
            ended = True
            break
    assert ended and pos == len(data) and zlib.decompress(compressed), key
    print("PASS PNG", key, "1600x2000")
print("PASS manifest and references")
