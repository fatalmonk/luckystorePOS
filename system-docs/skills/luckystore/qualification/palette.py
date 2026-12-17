"""Run the browser-effective admin palette contract; no static-only fallback."""
import argparse
from pathlib import Path
import os
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("--repo", type=Path, required=True)
parser.add_argument("--revision", help="Optional frozen Git revision; default is checkout CSS")
args = parser.parse_args()
command = [os.environ.get("NODE_BINARY", "node"), str(Path(__file__).with_suffix(".cjs")), str(args.repo)]
if args.revision:
    command.append(args.revision)
raise SystemExit(subprocess.call(command))
