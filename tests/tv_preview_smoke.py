"""Exercise the packaged file:// entry point with local API fixtures and a genuine MP4.

Requires Python Playwright and either ffmpeg (PATH or TV_TEST_FFMPEG) or imageio-ffmpeg.
Set TV_TEST_BROWSER to a system Chromium executable when needed.
"""
import json
import os
import base64
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright


def sample(folder):
    ffmpeg = os.environ.get("TV_TEST_FFMPEG") or shutil.which("ffmpeg")
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    target = Path(folder, "sample.mp4")
    subprocess.run([ffmpeg, "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=10",
                    "-t", "70", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "34", "-g", "10",
                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)], check=True)
    return target.read_bytes()


def run(page, media):
    requests, errors = [], []
    with_home = False
    page.on("pageerror", lambda e: errors.append(str(e)))
    headers = {"Access-Control-Allow-Origin": "*"}
    def route(request):
        u = urlsplit(request.request.url)
        if u.scheme == "file":
            request.continue_()
            return
        if u.hostname == "art.example":
            request.fulfill(content_type="image/gif", body=base64.b64decode("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="))
            return
        if u.hostname == "preview.example":
            ranges = re.fullmatch(r"bytes=(\d+)-(\d*)", request.request.headers.get("range", ""))
            lo = int(ranges[1]) if ranges else 0
            hi = min(len(media) - 1, int(ranges[2])) if ranges and ranges[2] else len(media) - 1
            head = dict(headers, **{"Accept-Ranges":"bytes", "Content-Type":"video/mp4", "Content-Length":str(hi-lo+1)})
            if ranges:
                head["Content-Range"] = f"bytes {lo}-{hi}/{len(media)}"
            request.fulfill(status=206 if ranges else 200, headers=head, body=media[lo:hi+1])
            return
        data = {}
        if u.path == "/api":
            q = parse_qs(u.query)
            if with_home and q.get("action") == ["movies_home"] and 'type' not in q:
                data = {"rows":[{"title":"Featured","items":[{"kind":"movie","id":f"tt910000{i}","title":f"Featured {i}",
                    "genres":["Action"],"cover":f"https://art.example/poster{i}","banner":f"https://art.example/backdrop{i}"} for i in range(3)]}]}
            elif q.get("action") == ["movie_sources"]:
                movie = q["id"][0]
                requests.append(movie)
                data = ({"mode":"embed", "embeds":[{"url":"https://never-open.example/player"}]} if movie == "tt9000003"
                        else {"mode":"direct", "url":"https://preview.example/program.mp4", "type":"mp4"})
        elif u.hostname == "v3-cinemeta.strem.io" and "/meta/" in u.path:
            movie = Path(u.path).stem
            data = {"meta":{"id":movie, "trailerStreams":[{"url":"https://preview.example/trailer.mp4"}] if movie=="tt9000001" else []}}
        elif u.hostname == "never-open.example":
            raise AssertionError("a browsing preview opened a provider iframe")
        request.fulfill(status=200, headers=headers, content_type="application/json", body=json.dumps(data))
    page.route("**/*", route)
    page.goto((Path(__file__).resolve().parents[1]/"public"/"index.html").as_uri())
    page.wait_for_function("window.EA && EA.state.focusEl")
    def detail(movie):
        page.evaluate("id => EA.openDetail({kind:'movie', id:id, title:'Fixture '+id, year:2020, genres:[], cast:[]})", movie)
    def wait_video():
        page.wait_for_function("document.querySelector('#dPreview[data-preview-state=playing] video')", timeout=10000)
        return page.locator("#dPreview video")
    detail("tt9000001")
    v = wait_video()
    assert v.evaluate("v => v.src.endsWith('trailer.mp4') && v.videoWidth===320 && v.muted && v.volume===0")
    assert not requests
    page.keyboard.press("ArrowDown")
    assert page.locator(".tv-preview video").count() == 0
    page.evaluate("""EA.store.set('ea_progress', {'m:tt9000002':{ep:1,time:22,dur:70,ts:1}})""")
    baseline = page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])")
    detail("tt9000002")
    v = wait_video()
    assert v.evaluate("v => v.src.endsWith('program.mp4') && v.currentTime >= 22 && v.currentTime < 25")
    assert requests == ["tt9000002"] and page.evaluate("EA.video.paused && EA.state.view==='detail'")
    page.wait_for_function("!document.querySelector('#dPreview video')", timeout=33000)
    assert page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])") == baseline
    detail("tt9000003")
    page.wait_for_function("document.querySelector('#dPreview').getAttribute('data-preview-state') === null", timeout=10000)
    assert requests == ["tt9000002","tt9000003"] and not page.locator("#embedFrame[src]").count()
    detail("tt9000002")
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    assert not page.locator(".tv-preview video").count()
    assert requests == ["tt9000002","tt9000003"] and not errors, (requests, errors)
    print("file:// native trailer, saved timestamp, 30-second limit, artwork fallback, navigation cancellation and unchanged history passed")
    with_home = True
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.EA && EA.state.hero.length >= 2")
    page.evaluate("EA.setFocus(document.getElementById('heroPlay'))")
    page.wait_for_function("document.querySelector('#heroPreview[data-preview-state=playing] video')", timeout=15000)
    title = page.locator("#heroTitle").inner_text()
    page.wait_for_timeout(9200)
    assert page.locator("#heroTitle").inner_text() == title
    assert page.locator(".tv-preview video").count() == 1 and page.evaluate("EA.video.paused")
    page.locator("#heroPreview video").evaluate("v=>v.currentTime=45")
    page.wait_for_function("t => document.getElementById('heroTitle').textContent !== t", arg=title, timeout=8000)
    page.keyboard.press("ArrowDown")
    assert not page.locator(".tv-preview video").count()
    assert page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])") == baseline and not errors
    print("Home uses real native preview frames, holds its title past nine seconds and advances after its sample")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as playwright:
        media = sample(folder)
        browser = playwright.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
        try:
            run(browser.new_page(viewport={"width":1920,"height":1080}), media)
        finally:
            browser.close()
