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
    targets = [base / (".codex" if i == 2 else ".agents") / "skills" / name
               for i, name in enumerate(NAMES)]
    expected = json.loads((HERE / "SHA256.json").read_text())
    if hashes(HERE / "skills") != expected:
        raise SystemExit("Canonical manifest mismatch")
    for name, target in zip(NAMES, targets):
        wanted = {k.removeprefix(name + "/"): v for k, v in expected.items()
                  if k.startswith(name + "/")}
        if not wanted or target.is_symlink():
            raise SystemExit(f"Invalid destination: {target}")
        if target.exists():
            if hashes(target) != wanted:
                raise SystemExit(f"Destination differs; preserve and review it first: {target}")
        elif args.action == "verify":
            raise SystemExit(f"Missing destination: {target}")
    for name, target in zip(NAMES, targets):
        if args.action == "install" and not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(HERE / "skills" / name, target)
        wanted = {k.removeprefix(name + "/"): v for k, v in expected.items()
                  if k.startswith(name + "/")}
        if hashes(target) != wanted:
            raise SystemExit(f"Verification failed: {target}")
        print(f"PASS {name}: {len(wanted)} files")


if __name__ == "__main__":
    main()
