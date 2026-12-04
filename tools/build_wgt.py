"""Build the unsigned Popcorn.wgt Samsung widget; its manifest stays at archive root."""
import argparse
import os
from pathlib import Path
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
WEB_ONLY = {"robots.txt", "link.html", "add.html", "adframe.html", "vastrelay.html", "player.html", "sponsor.js"}
WEB_ONLY_DIRS = {"omnirift", "classicube"}


def build(output):
    assets = [(ROOT / name, name) for name in ("LICENSE", "NOTICE.md")]
    for directory, dirs, files in os.walk(PUBLIC):
        dirs[:] = sorted(d for d in dirs if d not in WEB_ONLY_DIRS and not d.startswith("."))
        for filename in sorted(files):
            path = Path(directory) / filename
            rel = path.relative_to(PUBLIC).as_posix()
            if rel not in WEB_ONLY and not filename.startswith((".", "_t.")):
                assets.append((path, rel))

    with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".popcorn-", suffix=".part", delete=False) as tmp:
        temporary = Path(tmp.name)
    try:
        with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED) as widget:
            for path, name in assets:
                entry = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                widget.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"{output} ({len(assets)} files)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "Popcorn.wgt")
    build(parser.parse_args().output.resolve())
