"""Verify or install the pinned Lucky Store skills into empty destinations."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

NAMES = ("lucky-store-deploy-pipeline", "lucky-store-design-system",
         "artifact-template-lucky-store-monthly-flyer")
HERE = Path(__file__).resolve().parent


def hashes(root):
    result = {}
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {path}")
        if path.is_file():
            result[path.relative_to(root).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("verify", "install"))
    parser.add_argument("--sandbox", type=Path, help="Use isolated .agents and .codex directories here")
    args = parser.parse_args()
    base = args.sandbox or Path.home()
    resolved_base = base.absolute()
    # Reject symlinked ancestors for sandbox / base
    curr = resolved_base
    while True:
        if curr.is_symlink():
            raise SystemExit(f"Symlinked ancestor rejected: {curr}")
        parent = curr.parent
        if parent == curr:
            break
        curr = parent
    targets = [resolved_base / (".codex" if i == 2 else ".agents") / "skills" / name
               for i, name in enumerate(NAMES)]
    expected = json.loads((HERE / "SHA256.json").read_text())
    skills_dir = HERE / "skills"
    if not skills_dir.is_dir():
        raise SystemExit(f"Source skills directory not found: {skills_dir}")
    if hashes(skills_dir) != expected:
        raise SystemExit("Canonical manifest mismatch")
    for name, target in zip(NAMES, targets):
        resolved_target = target
        # Check any parent path component up to base for symlinks
        p = resolved_target
        while p != resolved_base and p.parent != p:
            if p.is_symlink():
                raise SystemExit(f"Symlinked ancestor rejected within target path: {p}")
            p = p.parent
        wanted = {k.removeprefix(name + "/"): v for k, v in expected.items()
                  if k.startswith(name + "/")}
        if not wanted or resolved_target.is_symlink():
            raise SystemExit(f"Invalid destination: {resolved_target}")
        if resolved_target.exists():
            if hashes(resolved_target) != wanted:
                raise SystemExit(f"Destination differs; preserve and review it first: {resolved_target}")
        elif args.action == "verify":
            raise SystemExit(f"Missing destination: {resolved_target}")
    for name, target in zip(NAMES, targets):
        resolved_target = target
        if args.action == "install" and not resolved_target.exists():
            resolved_target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(HERE / "skills" / name, resolved_target)
        wanted = {k.removeprefix(name + "/"): v for k, v in expected.items()
                  if k.startswith(name + "/")}
        if hashes(resolved_target) != wanted:
            raise SystemExit(f"Verification failed: {resolved_target}")
        print(f"PASS {name}: {len(wanted)} files")


if __name__ == "__main__":
    main()
