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
                    "-f","lavfi","-i","sine=frequency=330:sample_rate=24000","-af","volume=0.10","-c:a","aac","-b:a","32k",
                    "-t", "70", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "34", "-g", "10",
                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)], check=True)
    return target.read_bytes()


def audible_policy(browser, media):
    # Start from page script: Playwright evaluation can itself grant transient activation.
    page = browser.new_page()
    controller = (Path(__file__).resolve().parents[1] / "public" / "tv-preview.js").read_text(encoding="utf-8")
    html = """<button id="stay">Stay on this title</button><div id="host"></div><script src="/preview.js"></script>
    <script>
    var host=document.getElementById('host'), calls=0, savedPlay=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){calls++;return savedPlay.call(this);};
    new MutationObserver(function(){
      if (host.dataset.previewState==='gesture') {
        window.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true}));
        console.log('blocked:'+calls);
      }
      if (host.dataset.previewState==='playing') console.log('playing:'+calls);
    }).observe(host,{attributes:true});
    PopcornPreview.start({host:host,scope:'detail',title:{kind:'movie',id:'tt0000011'},current:function(){return true;},
      animeCount:function(){return 0;},trailer:function(){return {url:'https://preview-policy.test/sample.mp4'};}});
    </script>"""
    def serve(r):
        path = urlsplit(r.request.url).path
        if path == "/preview.js":
            r.fulfill(content_type="text/javascript", body=controller)
        elif path == "/sample.mp4":
            r.fulfill(content_type="video/mp4", body=media)
        else:
            r.fulfill(content_type="text/html", body=html)
    page.route("**/*", serve)
    try:
        with page.expect_console_message(predicate=lambda m:m.text.startswith(("playing:", "blocked:")), timeout=12000) as initial:
            page.goto("https://preview-policy.test/")
        assert initial.value.text == "blocked:1", initial.value.text
        with page.expect_console_message(predicate=lambda m:m.text=="playing:2", timeout=10000):
            page.locator("#stay").click()
        page.wait_for_function("document.querySelector('video').webkitAudioDecodedByteCount>0")
        print("Chromium blocked unactivated audible playback, ignored a synthetic key and decoded audio after one real click")
    finally:
        page.close()


def run(page, media):
    requests, errors = [], []
    with_home = False
    slow = ""
    parked = []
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
            elif q.get("action") == ["movies_search"] and 'type' not in q:
                data = {"results":[{"kind":"movie","id":"tt33764258","title":"The Odyssey","year":2026,
                                    "cover":"https://art.example/odyssey","genres":[]}]}
            elif q.get("action") == ["movie_sources"]:
                movie = q["id"][0]
                requests.append(movie)
                if movie == slow:
                    parked.append(request)
                    return
                data = ({"mode":"embed", "embeds":[{"url":"https://never-open.example/player"}]} if movie == "tt9000003"
                        else {"mode":"direct", "url":"https://preview.example/program.mp4", "type":"mp4"})
            elif q.get("action") == ["tv_meta"]:
                data = {"seasons":[{"s":1,"eps":[{"e":ep,"name":f"Episode {ep}"} for ep in range(1,46)]}]}
        elif u.hostname == "v3-cinemeta.strem.io" and "/meta/" in u.path:
            movie = Path(u.path).stem
            data = {"meta":{"id":movie, "trailerStreams":[{"url":"https://preview.example/trailer.mp4"}] if movie in ("tt9000001","tt9000004") else [{"ytId":"abcdefghijk"}]}}
        elif u.hostname in ("never-open.example","www.youtube.com","www.youtube-nocookie.com","commons.wikimedia.org","query.wikidata.org"):
            raise AssertionError("a title clip requested an unrelated or external player")
        request.fulfill(status=200, headers=headers, content_type="application/json", body=json.dumps(data))
    page.route("**/*", route)
    page.goto((Path(__file__).resolve().parents[1]/"public"/"index.html").as_uri())
    page.wait_for_function("window.EA && EA.state.focusEl")
    def detail(movie):
        page.evaluate("id => EA.openDetail({kind:'movie', id:id, title:'Fixture '+id, year:2020, genres:[], cast:[]})", movie)
    def wait_video(host="#dPreview"):
        page.wait_for_function("""id => ['gesture','playing'].includes(document.querySelector(id).dataset.previewState)""",
                               arg=host, timeout=15000)
        if page.locator(host).get_attribute("data-preview-state") == "gesture":
            print("Browser held audible autoplay; checking a trusted same-surface interaction:", host)
            page.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Shift'}))")
            assert page.locator(host).get_attribute("data-preview-state") == "gesture"
            if host == "#dPreview":
                page.keyboard.press("ArrowRight")
            elif host == "#heroPreview":
                page.locator("#heroTitle").click()
            else:
                page.locator("#clipStart").click()
        page.wait_for_function("""id => {
          const host=document.querySelector(id),v=host.querySelector('video');
          return host.dataset.previewState==='playing' && v && !v.muted && v.volume>0 && v.webkitAudioDecodedByteCount>0;
        }""", arg=host, timeout=10000)
        return page.locator(host+" video")
    detail("tt9000001")
    assert not page.locator("#dTrailer").is_visible()
    v = wait_video()
    assert v.evaluate("v => v.src.endsWith('trailer.mp4') && v.videoWidth===320 && !v.muted && v.volume>0")
    assert not requests
    page.keyboard.press("ArrowDown")
    assert page.locator("#dPreview video").count() == 1
    assert page.locator("#dTrailer").inner_text() == "Watch trailer"
    page.locator("#dTrailer").click()
    manual = wait_video("#clipSurface")
    assert manual.evaluate("v=>v.src.endsWith('trailer.mp4')")
    assert page.locator(".tv-preview video").count() == 1 and not requests and not page.locator("#trailer iframe").count()
    page.keyboard.press("Escape")
    assert not page.locator("#trailer").is_visible()
    page.evaluate("""EA.store.set('ea_progress', {'m:tt9000002':{ep:1,time:22,dur:70,ts:1}})""")
    baseline = page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])")
    detail("tt9000002")
    v = wait_video()
    assert v.evaluate("v => v.src.endsWith('program.mp4') && v.currentTime >= 22 && v.currentTime < 25")
    assert page.locator("#dTrailer").inner_text() == "Watch clip"
    assert requests == ["tt9000002"] and page.evaluate("EA.video.paused && EA.state.view==='detail'")
    page.wait_for_function("!document.querySelector('#dPreview video')", timeout=33000)
    assert page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])") == baseline
    detail("tt9000003")
    page.wait_for_function("document.querySelector('#dPreview').getAttribute('data-preview-state') === null", timeout=10000)
    assert requests == ["tt9000002","tt9000003"] and not page.locator("#embedFrame[src]").count()
    assert not page.locator("#dTrailer").is_visible()
    detail("tt9000002")
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    assert not page.locator(".tv-preview video").count()
    assert requests[:2] == ["tt9000002","tt9000003"] and requests[2:] in ([],["tt9000002"]) and not errors, (requests, errors)
    print("file:// native trailer, saved timestamp, 30-second limit, artwork fallback, navigation cancellation and unchanged history passed")
    page.evaluate("EA.openDetail({kind:'tv',id:'tt9000004',title:'Overview fixture',year:2020,genres:[],cast:[]})")
    wait_video()
    old_video = page.locator("#dPreview video").element_handle()
    page.locator("#dBrowseEpisodes").click()
    assert page.locator("#detail").get_attribute("data-detail-pane") == "episodes"
    assert old_video.evaluate("v => v.paused && !v.isConnected")
    page.evaluate("document.getElementById('dScroll').scrollTop=500")
    page.keyboard.press("Escape")
    assert page.locator("#detail").get_attribute("data-detail-pane") == "overview"
    wait_video()
    assert page.locator(".tv-preview video").count() == 1
    page.evaluate("EA.play(EA.state.anime,1001,0)")
    assert not page.locator(".tv-preview video").count()
    baseline = page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])")  # explicit Play records the episode
    print("Episodes immediately silences preview audio, returning restores it, and full playback releases the preview")
    with_home = True
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.EA && EA.state.hero.length >= 2")
    page.evaluate("EA.setFocus(document.getElementById('heroPlay'))")
    wait_video("#heroPreview")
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
    page.evaluate("window.AniNative={exit(){throw Error('unexpected app exit')}}")
    def remote_back(hardware_first):
        page.evaluate("""first=>{
          function hardware(){const e=new Event('tizenhwkey',{bubbles:true,cancelable:true});e.keyName='back';document.dispatchEvent(e);}
          function key(type){document.dispatchEvent(new KeyboardEvent(type,{keyCode:10009,key:'BrowserBack',bubbles:true,cancelable:true}));}
          if(first) hardware();
          key('keydown');key('keyup');
          if(!first) hardware();
        }""",hardware_first)
    def open_while_slow():
        with page.expect_request(lambda r: parse_qs(urlsplit(r.url).query).get("action")==["movie_sources"] and
                                parse_qs(urlsplit(r.url).query).get("id")==[slow]):
            page.keyboard.press("Enter")
        assert page.evaluate("EA.state.view==='detail' && document.getElementById('dBack').offsetParent!==null")
        assert page.locator("#dPreview").get_attribute("data-preview-state")=="loading"
        assert not page.locator("#trailer").is_visible() and not page.locator("#dTrailer").is_visible()
    slow="tt33764258"
    page.evaluate("EA.showTab('search',true)")
    page.locator("#searchInput").fill("The Odyssey");page.keyboard.press("Enter")
    page.wait_for_function("Array.from(document.querySelectorAll('#searchGrid .card')).some(c=>c.__anime.id==='tt33764258')")
    page.evaluate("EA.setFocus(Array.from(document.querySelectorAll('#searchGrid .card')).find(c=>c.__anime.id==='tt33764258'))")
    open_while_slow();remote_back(True)
    assert page.evaluate("EA.state.view==='search' && EA.state.focusEl.__anime.id==='tt33764258' && !document.querySelector('.exitask')")
    parked.pop().fulfill(headers=headers,json={"mode":"direct","url":"https://preview.example/late.mp4"})
    assert not page.locator("#dPreview video").count()
    page.evaluate("EA.showTab('discover',true);EA.setFocus(document.getElementById('heroInfo'))")
    slow=page.evaluate("EA.state.hero[EA.state.heroIdx].id")
    open_while_slow()
    page.wait_for_function("!document.querySelector('#dPreview').dataset.previewState",timeout=16000)
    assert not page.locator("#dPreview video").count() and not page.locator("#dTrailer").is_visible()
    remote_back(False)
    assert page.evaluate("EA.state.view==='discover' && EA.state.focusEl.id==='heroInfo' && !document.querySelector('.exitask')")
    parked.pop().abort()
    assert page.evaluate("JSON.stringify([EA.getHist(), EA.getProg()])")==baseline and not errors
    print("Pending and timed-out movie previews keep artwork, cancel stale media, and return once to the originating Search/Home control")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as playwright:
        media = sample(folder)
        browser = playwright.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"),
                                             args=["--autoplay-policy=document-user-activation-required"])
        try:
            audible_policy(browser, media)
            run(browser.new_page(viewport={"width":1920,"height":1080}), media)
        finally:
            browser.close()
