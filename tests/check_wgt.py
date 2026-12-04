"""Validate the built unsigned Samsung release against its source checkout."""
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
widget = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "Popcorn.wgt"
with ZipFile(widget) as archive:
    assert archive.testzip() is None, "Corrupt widget"
    files = archive.namelist()
    assert len(files) == len(set(files)), "Duplicate widget paths"
    manifest = ET.fromstring(archive.read("config.xml"))
    assert manifest.find("{http://www.w3.org/ns/widgets}name").text == "Popcorn"
    assert manifest.find("{http://tizen.org/ns/widgets}application").get("id") == "oXabc12345.EnglishAnime"
    assert manifest.find("{http://www.w3.org/ns/widgets}content").get("src") == "index.html"
    page = archive.read("index.html").decode()
    assert {"main.js", "hls.min.js", "icon.png", "popcorn-wordmark.png"} <= set(files)
    for asset in re.findall(r'(?:src|href)="([^"?#]+\.(?:js|css|woff2|png))"', page):
        assert asset in files, asset
    notices = ["licenses/Apache-2.0.txt", "licenses/hls-js.txt", "licenses/qrcode-generator.txt",
               "licenses/liquid-glass.txt", "licenses/lucide.txt", "fonts/OFL.txt"]
    for notice in ["LICENSE", "NOTICE.md", *notices]:
        path = ROOT / notice if notice in ("LICENSE", "NOTICE.md") else ROOT / "public" / notice
        assert archive.read(notice) == path.read_bytes(), notice
    assert not any(name.startswith(("classicube/", "omnirift/", "signature", "author-signature"))
                   or name.endswith((".apk", ".wgt", ".p12", ".keystore")) for name in files)
print(f"{widget.name}: Popcorn {manifest.get('version')}, unsigned, {len(files)} verified files")
