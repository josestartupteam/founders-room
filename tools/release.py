"""Stamp a version on every local CSS/JS reference so a deploy is never a mix of old and new files.

GitHub Pages caches files for ~10 minutes. Without a version, a browser could load the new
main.js together with an old cached helpers.js. Run before every commit:
    python3 tools/release.py
"""
import datetime
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M")
LOCAL_REF = re.compile(r'''((?:from|import)\s+"|src="|href=")(\.{0,2}/?[\w./-]+\.(?:js|css))(?:\?v=\w+)?(")''')


def stamp(path: pathlib.Path) -> None:
    text = path.read_text(encoding="utf-8")
    new = LOCAL_REF.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={VERSION}{m.group(3)}"
                        if not m.group(2).startswith(("http", "//")) else m.group(0), text)
    if new != text:
        path.write_text(new, encoding="utf-8")


for p in [ROOT / "index.html", *sorted((ROOT / "js").rglob("*.js"))]:
    stamp(p)
print("version", VERSION)
