"""Check local skill references and PNG chunk integrity without network access."""
import hashlib
import json
from pathlib import Path
import re
import struct
import zlib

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
        refs = set(re.findall(r"(?:references|templates)/[\w./-]+", skill.read_text()))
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
            
        data = path.read_bytes()
        if len(data) < 8 or data[:8] != b"\x89PNG\r\n\x1a\n":
            raise RuntimeError(f"Invalid PNG signature for {key}")
            
        pos, compressed, ended = 8, bytearray(), False
        has_ihdr = False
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
                
            if kind == b"IHDR":
                has_ihdr = True
                if length != 13 or struct.unpack_from(">II", body) != (1600, 2000):
                    raise RuntimeError(f"Invalid PNG IHDR dimensions or length for {key}")
            elif kind == b"IDAT":
                compressed.extend(body)
            pos += length + 12
            if kind == b"IEND":
                ended = True
                break
                
        if not has_ihdr or not ended or pos != len(data):
            raise RuntimeError(f"Malformed PNG structure (missing IHDR or IEND) for {key}")
        try:
            decompressed = zlib.decompress(compressed)
            if not decompressed:
                raise RuntimeError(f"Empty decompressed PNG stream for {key}")
        except Exception as e:
            raise RuntimeError(f"PNG decompression failed for {key}: {e}")
            
        print("PASS PNG", key, "1600x2000")
    print("PASS manifest and references")

if __name__ == "__main__":
    check_assets()
