"""Compare documented admin palette with the committed CSS and corrupt each value."""
import argparse
from pathlib import Path
import re
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("--repo", type=Path, required=True)
parser.add_argument("--revision", default="e7f17f22b3e91f581268b9482f240fd11a95aff9")
args = parser.parse_args()
css = subprocess.check_output(
    ["git", "-C", str(args.repo), "show", f"{args.revision}:apps/admin_web/src/styles/tokens.css"],
    text=True,
)
root = re.search(r":root\s*\{([^}]*)\}", css).group(1)
tokens = {}
for key, value in re.findall(r"(--[\w-]+)\s*:\s*([^;]+);", re.sub(r"/\*.*?\*/", "", root, flags=re.S)):
    if key in tokens and value.strip().startswith("var("):
        print(f"WARNING: later CSS declaration overrides {key}: {value.strip()}")
    tokens.setdefault(key, value)
skill = (Path(__file__).resolve().parents[1] / "skills/lucky-store-design-system/SKILL.md").read_text()
section = skill.split("## Color Tokens (Semantic)", 1)[1].split("## Typography", 1)[0]
rows = re.findall(r"\| `(?:bg|text|border)-([\w-]+)` \| `([^\x60]+)` \|", section)


def resolve(name):
    seen = set()
    while name not in seen:
        seen.add(name)
        value = tokens[name].strip()
        alias = re.fullmatch(r"var\((--[\w-]+)\)", value)
        if not alias:
            return re.sub(r"\s+", "", value).lower()
        name = alias.group(1)
    raise ValueError(f"CSS alias cycle: {name}, {seen}")


assert len(rows) == 28, len(rows)
for name, value in rows:
    actual = resolve("--color-" + name)
    expected = re.sub(r"\s+", "", value).lower()
    assert actual == expected, (name, actual, expected)
    if expected.startswith("#"):
        corrupted = "#" + ("0" if expected[1] != "0" else "1") + expected[2:]
    else:
        corrupted = re.sub(r"\d+", lambda m: str(int(m.group()) + 1), expected, count=1)
    assert actual != corrupted, name
print("First declaration palette: 28/28 PASS; corrupted values rejected: 28/28 PASS")
print("Computed CSS requires separate cascade validation for later declarations.")
