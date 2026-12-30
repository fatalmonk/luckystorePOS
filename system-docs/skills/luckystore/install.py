"""Verify or install the pinned Lucky Store skills into empty destinations."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil

NAMES = ("lucky-store-deploy-pipeline", "lucky-store-design-system",
         "artifact-template-lucky-store-monthly-flyer", "luckystore-branch-cleanup")
HERE = Path(__file__).resolve().parent


def hashes(root):
    result = {}
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise SystemExit(f"Unexpected symlink: {path}")
        if path.is_file():
            result[path.relative_to(root).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result


def _open_child_dir(parent_fd, name):
    try:
        os.mkdir(name, mode=0o755, dir_fd=parent_fd)
    except FileExistsError:
        pass
    return os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent_fd)


def _copy_tree_at(source, destination_fd):
    for entry in sorted(source.iterdir()):
        if entry.is_symlink():
            raise SystemExit(f"Unexpected symlink: {entry}")
        if entry.is_dir():
            os.mkdir(entry.name, mode=0o755, dir_fd=destination_fd)
            child_fd = os.open(entry.name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW,
                               dir_fd=destination_fd)
            try:
                _copy_tree_at(entry, child_fd)
            finally:
                os.close(child_fd)
            continue
        if entry.is_file():
            source_fd = os.open(entry, os.O_RDONLY)
            target_fd = os.open(entry.name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644,
                                dir_fd=destination_fd)
            try:
                with os.fdopen(source_fd, "rb") as source_file, os.fdopen(target_fd, "wb") as target_file:
                    shutil.copyfileobj(source_file, target_file)
            except BaseException:
                for fd in (source_fd, target_fd):
                    try:
                        os.close(fd)
                    except OSError:
                        pass
                raise


def _install_atomic(source, base, container, name):
    base_fd = os.open(base, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        container_fd = _open_child_dir(base_fd, container)
        try:
            skills_fd = _open_child_dir(container_fd, "skills")
            try:
                staging_name = f".{name}.tmp-{os.getpid()}"
                suffix = 0
                while True:
                    try:
                        os.mkdir(staging_name, mode=0o755, dir_fd=skills_fd)
                        break
                    except FileExistsError:
                        suffix += 1
                        staging_name = f".{name}.tmp-{os.getpid()}-{suffix}"
                staging_fd = os.open(staging_name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW,
                                     dir_fd=skills_fd)
                try:
                    _copy_tree_at(source, staging_fd)
                finally:
                    os.close(staging_fd)
                os.replace(staging_name, name, src_dir_fd=skills_fd, dst_dir_fd=skills_fd)
            finally:
                os.close(skills_fd)
        finally:
            os.close(container_fd)
    finally:
        os.close(base_fd)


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
    if args.action == "install":
        resolved_base.mkdir(parents=True, exist_ok=True)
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
            container = ".codex" if name == NAMES[2] else ".agents"
            _install_atomic(HERE / "skills" / name, resolved_base, container, name)
        wanted = {k.removeprefix(name + "/"): v for k, v in expected.items()
                  if k.startswith(name + "/")}
        if hashes(resolved_target) != wanted:
            raise SystemExit(f"Verification failed: {resolved_target}")
        print(f"PASS {name}: {len(wanted)} files")


if __name__ == "__main__":
    main()
