"""Build the unsigned Popcorn.wgt Samsung widget; its manifest stays at archive root."""
import argparse
import os
from pathlib import Path
from urllib.parse import urlsplit
import json
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
WEB_ONLY = {"robots.txt", "link.html", "ani-callback.html", "add.html", "adframe.html", "vastrelay.html", "player.html", "sponsor.js", "sponsor.json"}
SERVER_PLACEHOLDER = 'const POPCORN_API_URL = "";'


def with_server(source, server):
    if not server:
        return source
    url = urlsplit(server)
    if (url.scheme != "https" or not url.hostname or url.username or url.password or
            url.query or url.fragment or any(ch.isspace() for ch in server)):
        raise ValueError("Use an HTTPS Popcorn server URL with no credentials, query or fragment")
    text = source.decode("utf-8")
    if text.count(SERVER_PLACEHOLDER) != 1:
        raise ValueError("Popcorn server placeholder was not found exactly once")
    return text.replace(SERVER_PLACEHOLDER, "const POPCORN_API_URL = " + json.dumps(server.rstrip("/")) + ";", 1).encode("utf-8")


def build(output, server=""):
    assets = [(ROOT / name, name) for name in ("LICENSE", "NOTICE.md")]
    for directory, dirs, files in os.walk(PUBLIC):
        dirs[:] = sorted(d for d in dirs if not d.startswith("."))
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
                data = path.read_bytes()
                widget.writestr(entry, with_server(data, server) if name == "main.js" else data,
                                compress_type=zipfile.ZIP_DEFLATED)
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"{output} ({len(assets)} files)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "Popcorn.wgt")
    parser.add_argument("--server-file", type=Path, help="Local UTF-8 file containing the approved HTTPS server base")
    args = parser.parse_args()
    base = args.server_file.read_text(encoding="utf-8").strip() if args.server_file else ""
    if args.server_file and not base:
        parser.error("The server URL file is empty")
    build(args.output.resolve(), base)
