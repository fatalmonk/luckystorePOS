"""Check local skill references and PNG chunk integrity without network access."""
import hashlib
import json
from pathlib import Path
import re
import struct
import zlib

def validate_png(data, key):
    if len(data) < 8 or data[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError(f"Invalid PNG signature for {key}")
    pos, compressed, ended = 8, bytearray(), False
    dimensions = None
    saw_idat = False
    idat_closed = False
    known_critical = {b"IHDR", b"PLTE", b"IDAT", b"IEND"}
    while pos < len(data):
        if pos + 12 > len(data):
            raise RuntimeError(f"Malformed PNG chunk table: {key}")
        length = struct.unpack_from(">I", data, pos)[0]
        kind = data[pos + 4:pos + 8]
        if pos + 12 + length > len(data):
            raise RuntimeError(f"PNG chunk length exceeds file size: {key}")
        body = data[pos + 8:pos + 8 + length]
        crc = struct.unpack_from(">I", data, pos + 8 + length)[0]
        if zlib.crc32(kind + body) & 0xffffffff != crc:
            raise RuntimeError(f"PNG chunk CRC mismatch for {key}")
        if len(kind) != 4 or any(byte < 65 or (byte > 90 and byte < 97) or byte > 122 for byte in kind):
            raise RuntimeError(f"Invalid PNG chunk type for {key}")
        if 65 <= kind[0] <= 90 and kind not in known_critical:
            raise RuntimeError(f"Unknown critical PNG chunk for {key}: {kind.decode('ascii')}")
        if kind == b"IHDR":
            if dimensions is not None or pos != 8 or length != 13:
                raise RuntimeError(f"Invalid PNG IHDR order or length for {key}")
            dimensions = struct.unpack(">IIBBBBB", body)
            if dimensions != (1600, 2000, 8, 2, 0, 0, 0):
                raise RuntimeError(f"Unsupported PNG IHDR for {key}")
        elif kind == b"IDAT":
            if dimensions is None:
                raise RuntimeError(f"PNG IDAT before IHDR for {key}")
            if idat_closed:
                raise RuntimeError(f"Non-consecutive PNG IDAT chunks for {key}")
            saw_idat = True
            compressed.extend(body)
        elif saw_idat:
            idat_closed = True
        pos += length + 12
        if kind == b"IEND":
            if length != 0:
                raise RuntimeError(f"Invalid PNG IEND for {key}")
            ended = True
            break
    if dimensions is None or not compressed or not ended or pos != len(data):
        raise RuntimeError(f"Malformed PNG structure (missing IHDR, IDAT or IEND) for {key}")
    try:
        decoder = zlib.decompressobj()
        expected_size = (1600 * 3 + 1) * 2000
        pixels = decoder.decompress(compressed, expected_size + 1)
        if decoder.unconsumed_tail:
            raise RuntimeError("PNG decompressed data exceeds declared dimensions")
        pixels += decoder.flush()
        if not decoder.eof or decoder.unused_data:
            raise RuntimeError("Incomplete or trailing compressed stream")
    except zlib.error as error:
        raise RuntimeError(f"PNG decompression failed for {key}: {error}") from error
    stride = 1600 * 3 + 1  # RGB, 8 bits/channel, non-interlaced
    if len(pixels) != stride * 2000 or any(pixels[i] > 4 for i in range(0, len(pixels), stride)):
        raise RuntimeError(f"PNG scanlines do not match declared dimensions for {key}")

def check_assets():
    root = Path(__file__).resolve().parents[1] / "skills"
    manifest_path = root.parent / "SHA256.json"
    manifest = json.loads(manifest_path.read_text())
    
    # 1. Compare exact file inventory to reject extra files or missing files
    disk_files = set()
    for p in root.rglob("*"):
        if p.is_symlink():
            raise RuntimeError(f"Symlinked file rejected: {p}")
        if p.is_file():
            rel = p.relative_to(root).as_posix()
            disk_files.add(rel)
            
    manifest_files = set(manifest.keys())
    if disk_files != manifest_files:
        extra = disk_files - manifest_files
        missing = manifest_files - disk_files
        raise RuntimeError(f"Manifest inventory mismatch. Extra: {extra}, Missing: {missing}")

    for name, digest in manifest.items():
        target_path = root / name
        if target_path.is_symlink():
            raise RuntimeError(f"Symlinked asset rejected: {target_path}")
        computed = hashlib.sha256(target_path.read_bytes()).hexdigest()
        if computed != digest:
            raise RuntimeError(f"Hash mismatch for {name}: expected {digest}, got {computed}")

    for skill in root.glob("*/SKILL.md"):
        refs = set(re.findall(r"(?<![\w./-])((?:\.\./)*(?:references|templates)/[\w./-]+)", skill.read_text()))
        for ref in refs:
            # 2. Reject path traversal/escaping attempts
            ref_path = (skill.parent / ref.rstrip(".")).resolve()
            skill_parent_resolved = skill.parent.resolve()
            try:
                ref_path.relative_to(skill_parent_resolved)
            except ValueError:
                raise RuntimeError(f"Escaping path reference rejected: {ref} in {skill}")
            if not ref_path.is_file() or ref_path.is_symlink():
                raise RuntimeError(f"Invalid reference file: {ref} in {skill}")
        print("PASS references", skill.parent.name, len(refs))

    flyer = root / "artifact-template-lucky-store-monthly-flyer"
    artifact = json.loads((flyer / "artifact-template.json").read_text())
    if artifact.get("schemaVersion") != 1:
        raise RuntimeError("Invalid artifact schema version")
        
    for key in ("reference", "preview"):
        artifact_file = artifact[key]
        if ".." in artifact_file or artifact_file.startswith("/"):
            raise RuntimeError(f"Escaping artifact path rejected: {artifact_file}")
        path = (flyer / artifact_file).resolve()
        try:
            path.relative_to(flyer.resolve())
        except ValueError:
            raise RuntimeError(f"Escaping artifact path resolved outside flyer dir: {artifact_file}")
            
        validate_png(path.read_bytes(), key)
        print("PASS PNG", key, "1600x2000")
    print("PASS manifest and references")

if __name__ == "__main__":
    check_assets()
