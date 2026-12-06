"""Offline TV catalog and remote regression. Run with Python, Playwright, and Chromium:

    python tests/tv_search_smoke.py
    python tests/tv_search_smoke.py --player-only

If using a system Chrome installation, set TV_TEST_BROWSER to its executable path.
"""
import argparse
import json
import io
import os
import re
import threading
import time
import wave
from collections import Counter
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright


PUBLIC = Path(__file__).resolve().parents[1] / "public"
PROVIDER = "https://tv-player.test"
PROVIDER_HTML = """<!doctype html><p>Fixture</p><button style="position:fixed;bottom:0" id="unmute" onclick="this.textContent='On'">Unmute</button><script>
parent.postMessage({type:'PLAYER_EVENT',data:{event:'playerstatus',currentTime:20,duration:100,paused:true}},'*');
</script>"""


class Catalog(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        url = urlsplit(self.path)

        if url.path == "/fixture-media.wav":
            media = self.server.media
            request_range = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
            start = int(request_range[1]) if request_range else 0
            end = min(len(media) - 1, int(request_range[2])) if request_range and request_range[2] else len(media) - 1
            self.send_response(206 if request_range else 200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Accept-Ranges", "bytes")
            if request_range:
                self.send_header("Content-Range", f"bytes {start}-{end}/{len(media)}")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            try:
                self.wfile.write(media[start:end + 1])
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass
            return
        if url.path != "/api":
            return super().do_GET()
        params = dict((k, v[0]) for k, v in parse_qs(url.query).items())
        action, query = params.get("action"), params.get("q", "")
        kind = "anime"
        if action in ("movies_home", "movies_search"):
            kind = "tv" if params.get("type") == "series" else "movie"
        calls = self.server.counts
        calls[query, kind] += 1
        title = query or "Featured"
        item = dict(kind=kind, title=title, titleRomaji=title, id=13 if kind == "anime" else "tt0000013",
                    episodes=65, genres=[], synonyms=[], format="TV", year=2024)
        status, data = 200, {}
        if action in ("movies_search", "search", "trending"):
            if query == "outage" and kind == "tv" and calls[query, kind] == 1:
                status, data = 500, {"error": "Catalog unavailable"}
            else:
                if query == "old" or (query == "slow" and kind == "anime"):
                    time.sleep(1)
                alternate = dict(item, id=14 if kind == "anime" else "tt0000014", title=title + " Returns")
                alternate["titleRomaji"] = alternate["title"]
                data = {"results": [] if query == "empty" else [alternate, item, item]}
        elif action in ("home", "movies_home"):
            data = {"rows": [{"title": "Popular", "items": [item]}]}
        elif action == "tv_meta":
            data = {"seasons": [{"s": i, "eps": [{"e": j, "name": "Episode %d" % j} for j in (1, 2)]}
                                for i in (1, 2)]}
        elif action == "movie_sources" and params.get("id") == "tt0009125":
            data = {"mode":"embed", "embeds":[{"key":"vidcore","name":"VidCore",
                    "url":PROVIDER + "/fixture-provider"}],"skip":{"ed":{"start":85,"end":97}}}
        elif action == "movie_sources" and params.get("id") == "tt0009126":
            provider = PROVIDER + "/fixture-provider"
            data = {"mode": "direct", "url": "https://elfhosted.com/assets/public-rate-limit-exceeded.mp4",
                    "embeds": [{"url": provider + "?source=first", "name": "First", "key": "first"},
                               {"url": provider + "?source=second", "name": "Second", "key": "second"}]}
        elif action in ("sources", "movie_sources") and params.get("id") in ("9123", "tt0009123", "9124", "tt0009124"):
            data = {"url": f"http://127.0.0.1:{self.server.server_port}/fixture-media.wav", "mp4": True}
            if params.get("id") in ("9124","tt0009124"):
                data["skip"] = {"ed":{"start":85,"end":97}}
            elif action == "sources" and params.get("ep") in ("1", "2"):
                data["skip"] = {"op": {"start": 10, "end": 20}, "ed": {"start": 89, "end": 84}}
        body = json.dumps(data).encode()
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # The app cancelled this search.


def open_app(page, server):
    page.add_init_script("""
        const prefs = {ea_onboard:true, ea_profile:'p1', ea_profiles:[{id:'p1', name:'Me', av:'ninja'}],
            ea_notice_off:true, ea_tour_done:true, ea_intro:false};
        Object.keys(prefs).forEach(k => localStorage.setItem(k, JSON.stringify(prefs[k])));
    """)
    page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1"
               else route.abort())
    page.route(PROVIDER + "/fixture-provider*", lambda route: route.fulfill(status=200, content_type="text/html", body=PROVIDER_HTML))
    page.goto("http://127.0.0.1:%d/index.html?nointro=1" % server.server_port, wait_until="domcontentloaded")
    page.wait_for_function("window.EA && EA.state.focusEl")


def select_tab(page, name):
    page.wait_for_function("window.TVDrawer && TVDrawer.ready() && !document.querySelector('#start:not(.out)')")
    if page.locator('#drawerToggle').get_attribute('aria-expanded') != 'true':
        page.locator('#drawerToggle').click()
    page.wait_for_function("document.querySelector('#drawerToggle').getAttribute('aria-expanded')==='true' && document.querySelector('#nav').getAttribute('aria-hidden')==='false'")
    page.locator('.tab[data-tab="%s"]' % name).click()


def run(page, server):
    nav_icons = page.locator("#tabs button").evaluate_all("""buttons => buttons.map(button => {
        const art = button.querySelector('svg[aria-hidden="true"] g');
        return [button.getAttribute('aria-label'), art && art.innerHTML, art && getComputedStyle(art).fill];
    })""")
    assert len(nav_icons) == 5 and len({n[1] for n in nav_icons}) == 5
    assert all(label and art and fill == "none" for label, art, fill in nav_icons)
    assert page.locator("#navProf svg.ic").count() == 1
    assert page.locator("#heroArrows, #hero [data-hd]").count() == 0
    assert page.locator("#hero .spot-layer").count() == 2
    assert page.locator('#phud button.pbtn[aria-label] svg.ic').count() == 4
    assert page.locator('#pTopActions [data-act="menu"], #pTopActions [data-act="next"], #pMainToggle[data-act="toggle"]').count() == 3
    box, cards = page.locator("#searchInput"), page.locator("#searchGrid .card")

    def search(text):
        box.fill(text)
        box.press("Enter")

    def status(text):
        page.wait_for_function("s => document.querySelector('#searchMsg').innerText.includes(s)", arg=text)

    def tab(name):
        select_tab(page, name)

    def key():
        return page.evaluate("EA.state.focusEl.__anime && EA.keyOf(EA.state.focusEl.__anime)")

    tab("search")
    search("Signal")
    status("6 results")
    kinds = cards.evaluate_all("ns => ns.map(n => [n.__anime.kind, n.__anime.title])")
    assert sorted(k[0] for k in kinds[:3]) == ["anime", "movie", "tv"]
    assert all(k[1] == "Signal" for k in kinds[:3])
    for index, (kind, _) in enumerate(kinds[:3]):
        item = cards.nth(index)
        item.click()
        assert page.locator("#detail").get_attribute("data-kind") == kind
        if kind == "anime":
            page.locator("#dBrowseEpisodes").click()
            page.locator("#dRangeToggle").click()
            page.locator("#dRanges").get_by_text("Episodes 51–65", exact=True).click()
            assert page.locator("#dEps .episode-body b").first.inner_text() == "EP 51"
            page.keyboard.press("Escape")
            page.locator("#dList").click()
        elif kind == "tv":
            page.locator("#dBrowseEpisodes").click()
            page.locator("#dSeasonToggle").click()
            page.locator("#dRanges").get_by_text("Season 2").click()
            assert page.locator("#dEps .ep").first.evaluate("e=>e.__ep") == 2001
            page.keyboard.press("Escape")
        else:
            assert not page.locator("#dBrowseEpisodes").is_visible()
            assert page.locator("#dEps .ep").count() == 0
        expected = item.evaluate("e => EA.keyOf(e.__anime)")
        page.keyboard.press("Escape")
        assert key() == expected, (kind, expected, key(), page.evaluate("EA.state.view + ' ' + EA.state.focusEl.outerHTML.slice(0,150)"))
    print("Mixed ranking, catalog identity, episode ranges, seasons and detail Back passed")

    page.locator("#typeChips").get_by_text("Movies", exact=True).click()
    status("2 results")
    assert cards.evaluate_all("ns=>ns.every(n=>n.__anime.kind==='movie')")
    page.locator("#typeChips").get_by_text("All", exact=True).click()
    search("outage")
    status("Unavailable: Series")
    assert cards.count() == 4
    page.locator("#retrySearch").click()
    status("6 results")
    assert [server.counts["outage", k] for k in ("anime", "movie", "tv")] == [1, 1, 2]
    search("slow")
    status("4 results")
    item = cards.first
    expected = item.evaluate("e=>EA.keyOf(e.__anime)")
    item.click()
    status("6 results")
    page.keyboard.press("Escape")
    assert key() == expected
    print("Type filters, partial failures, isolated retry and progressive results passed")

    page.evaluate("window.AbortController = undefined")
    search("old")
    box.fill("intermediate")
    box.fill("empty")
    status("No matches")
    page.wait_for_timeout(1100)
    assert cards.count() == 0 and not server.counts["intermediate", "anime"]
    box.focus()
    box.dispatch_event("compositionstart")
    box.fill("composed")
    page.wait_for_timeout(400)
    box.press("Enter")
    assert box.evaluate("e=>document.activeElement===e") and not server.counts["composed", "anime"]
    box.dispatch_event("compositionend")
    status("6 results")
    box.press("ArrowDown")
    assert page.evaluate("EA.state.focusEl !== document.getElementById('searchInput')")
    print("Debounce, legacy stale responses, empty results, IME and D-pad passed")

    tab("list")
    item = page.locator("#listGrid .card").first
    expected = item.evaluate("e => EA.keyOf(e.__anime)")
    item.click()
    page.keyboard.press("Escape")
    assert key() == expected
    page.evaluate("""const anime=EA.store.get('ea_list',[])[0], key=EA.keyOf(anime);
        EA.store.set('ea_hist',[{key,anime,ep:2},{key,anime,ep:51}]);
        EA.store.set('ea_progress',{[key]:{anime,ep:2,time:74,dur:1300,ts:Date.now()}});""")
    tab("browse")
    page.locator("#browseSections").get_by_text("History", exact=True).click()
    page.locator("#histGrid .card").last.click()
    assert "EP 51" in page.locator("#dPlay").inner_text()
    page.locator("#dBrowseEpisodes").click()
    assert page.locator("#dEps .episode-body b").first.inner_text() == "EP 51"
    page.keyboard.press("Escape")
    page.locator("#dPlay").click()
    assert page.evaluate("EA.state.view === 'player' && EA.state.ep === 51 && EA.state.embedResume === 0")
    page.keyboard.press("Escape")
    page.keyboard.press("Escape")
    assert key() == expected and page.evaluate("EA.state.focusEl.__hist.ep") == 51
    page.keyboard.press("Delete")
    assert page.evaluate("EA.state.focusEl.__hist.ep") == 2
    page.keyboard.press("Enter")
    assert "1:14" in page.locator("#dPlay").inner_text()
    page.locator("#dPlay").click()
    assert page.evaluate("EA.state.ep === 2 && EA.state.embedResume === 74")
    page.keyboard.press("Escape")
    page.keyboard.press("Escape")
    page.keyboard.press("Delete")
    assert page.evaluate("EA.state.focusEl.id") == "clearHist"
    page.keyboard.press("Delete")
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.tab") == "browse"
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.tab") == "discover"
    print("Library and episode-specific history return, removal, Browse and Home Back passed")

    page.locator('#drawerToggle').click()
    page.evaluate("""EA.setFocus(document.querySelector('.tab[data-tab="settings"]'))""")
    page.keyboard.press("Enter")
    first = page.evaluate("EA.state.focusEl.__set")
    assert first is not None and page.evaluate("document.querySelector('#setEveryday').contains(EA.state.focusEl)")
    page.keyboard.press("Enter")
    assert page.evaluate("EA.state.focusEl.__set") == first and page.evaluate("EA.state.focusEl.offsetParent !== null"), (first, page.evaluate("EA.state.focusEl.outerHTML"))
    page.keyboard.press("ArrowDown")
    assert page.evaluate("EA.state.focusEl.__set") != first
    page.locator("#setAdvanced").click()
    assert page.locator("#tvAdvanced").is_visible()
    page.keyboard.press("Escape")
    assert not page.locator("#tvAdvanced").is_visible()
    assert page.evaluate("EA.state.focusEl.id") == "setAdvanced"
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.tab") == "discover"
    print("Settings entry, changing a preference, remote focus and Back passed")


def check_player(page):
    skip_requests, delayed_skips = [], []
    def skip_metadata(route):
        url = urlsplit(route.request.url)
        params = parse_qs(url.query)
        episode = int(url.path.rsplit("/",1)[1])
        assert set(params["types"]) == {"op","ed","recap"} and float(params["episodeLength"][0]) == 100
        skip_requests.append(episode)
        if episode == 2 and not delayed_skips:
            delayed_skips.append(route)
            return
        results = [
            {"skipType":"recap", "episodeLength":80, "interval":{"startTime":0,"endTime":8}},
            {"skipType":"recap", "episodeLength":100, "interval":{"startTime":30,"endTime":38}},
            {"skipType":"op", "episodeLength":100, "interval":{"startTime":40,"endTime":50}},
            {"skipType":"ed", "episodeLength":100, "interval":{"startTime":2,"endTime":97}}
        ] if episode == 1 else []
        route.fulfill(headers={"Access-Control-Allow-Origin":"*"}, json={"found":bool(results),"results":results})
    page.route("https://api.aniskip.com/v2/skip-times/9123/**", skip_metadata)
    def wait(js):
        page.wait_for_function(js)

    def play(ep):
        page.evaluate("""ep => EA.play({id:9123, mal:9123, title:'Timed episode', episodes:3}, ep, 0)""", ep)
        wait("EA.video.readyState >= 2 && EA.video.duration > 90")
        page.evaluate("EA.video.pause()")

    def at(t):
        page.evaluate("t => { EA.video.currentTime = t; }", t)
        wait(f"!EA.video.seeking && Math.abs(EA.video.currentTime - {t}) < .2")

    def focused(action):
        control = page.locator(f'[data-act="{action}"].hf')
        control.wait_for(state="visible")
        assert control.evaluate("""el => {
          const style = getComputedStyle(el), art = el.querySelector('svg g');
          return style.color === 'rgb(255, 255, 255)' && style.backgroundColor === 'rgb(232, 90, 22)' &&
            style.outlineStyle === 'none' &&
            style.boxShadow === 'none' && art && getComputedStyle(art).stroke === style.color &&
            parseFloat(getComputedStyle(art).strokeWidth) > 2;
        }"""), action

    page.evaluate("EA.store.set('ea_autoskip', false)")
    play(1)
    wait("EA.state.skip.op && EA.state.skipFallback.recap")
    assert not page.evaluate("EA.state.skip.ed || EA.state.skipFallback.ed")
    assert page.evaluate("EA.state.skipFallback.recap.episodeLength") == 100
    at(9)
    assert not page.locator("#skipBtn").is_visible()
    at(10)
    focused("skip")
    assert "Skip Intro" in page.locator("#skipBtn").inner_text() and page.evaluate("EA.video.currentTime < 11")
    button, bar = page.locator("#skipBtn").bounding_box(), page.locator("#phud .pbottom").bounding_box()
    assert abs(button["x"]+button["width"] - bar["x"]-bar["width"]) <= 2
    assert 0 < bar["y"] - (button["y"] + button["height"]) < page.viewport_size["height"] * .05
    page.keyboard.press("ArrowDown")
    focused("toggle")
    at(12)
    focused("toggle")
    page.keyboard.press("ArrowUp")
    focused("skip")
    page.keyboard.press("ArrowUp")
    focused("menu")
    assert not page.locator("#pmenu").is_visible()
    page.keyboard.press("Enter")
    assert page.locator("#pmenu").is_visible()
    page.keyboard.press("Escape")
    page.keyboard.press("ArrowUp")
    focused("skip")
    page.keyboard.press("Enter")
    wait("EA.video.currentTime >= 20 && !EA.state.skipActive")
    focused("toggle")
    page.keyboard.press("Enter")
    wait("!EA.video.paused")
    page.keyboard.press("Enter")
    wait("EA.video.paused")
    at(11)
    focused("toggle")
    at(31)
    focused("skip")
    assert "Skip Recap" in page.locator("#skipBtn").inner_text()
    at(38)
    focused("toggle")
    assert not page.locator("#skipBtn").is_visible()
    page.keyboard.press("ArrowUp")
    focused("menu")
    assert not page.locator("#pmenu").is_visible()
    page.keyboard.press("ArrowLeft")
    focused("back")
    page.keyboard.press("ArrowRight")
    focused("menu")
    page.keyboard.press("ArrowRight")
    focused("next")
    page.keyboard.press("Enter")
    wait("EA.state.ep === 2 && EA.video.readyState >= 2")
    page.evaluate("EA.video.pause()")
    at(10)
    focused("skip")
    play(3)
    for route in delayed_skips:
        route.fulfill(headers={"Access-Control-Allow-Origin":"*"}, json={"results":[
            {"skipType":"recap","episodeLength":100,"interval":{"startTime":5,"endTime":25}}]})
    page.wait_for_timeout(850)
    assert not page.evaluate("EA.state.skip.op || EA.state.skipFallback.recap || EA.state.skipActive")
    assert skip_requests[:3] == [1,2,3]
    assert not page.locator('[data-act="next"]').is_visible()
    page.evaluate("EA.store.set('ea_autoskip', true)")
    play(1)
    page.evaluate("EA.video.currentTime = 11")
    wait("EA.video.currentTime >= 20 && !EA.state.skipActive")
    page.evaluate("EA.store.set('ea_autoskip', false)")
    page.evaluate("EA.play({id:'tt0009123', kind:'movie', title:'Film'},1,0)")
    wait("EA.video.readyState >= 2")
    page.keyboard.press("ArrowUp")
    focused("menu")
    assert not page.locator("#pmenu").is_visible()
    page.keyboard.press("Enter")
    assert page.locator("#pmenu").is_visible()
    bounds = page.locator("#pMainToggle").bounding_box()
    viewport = page.viewport_size
    assert abs(bounds["x"] + bounds["width"] / 2 - viewport["width"] / 2) < 1
    assert abs(bounds["y"] + bounds["height"] / 2 - viewport["height"] / 2) < 1
    print("Player center, gear selection, timed intro and recap focus, manual override, expiry and episode isolation passed")
    page.evaluate("EA.video.pause(); EA.state.os.off = 1.5; EA.state.os.rate = .98")
    def choose(label):
        page.locator("#mrows .mrow").filter(has=page.get_by_text(label, exact=True)).click()

    choose("Subtitle appearance")
    selected_row = page.locator("#mrows .mrow.sel")
    assert selected_row.evaluate("""row => getComputedStyle(row).backgroundColor === 'rgb(232, 90, 22)' &&
        ['.ml','.mv'].every(s => getComputedStyle(row.querySelector(s)).color === 'rgb(255, 255, 255)') &&
        getComputedStyle(row).outlineStyle === 'none' && getComputedStyle(row).boxShadow === 'none'""")
    overlay = page.locator("#embedSubs")
    assert "هكذا" in overlay.evaluate("el => getComputedStyle(el,'::before').content")
    original_size = overlay.evaluate("el => parseFloat(getComputedStyle(el).fontSize)")
    choose("Text color")
    assert overlay.evaluate("el => getComputedStyle(el).color") == "rgb(255, 228, 107)"
    choose("Text size")
    assert overlay.evaluate("el => parseFloat(getComputedStyle(el).fontSize)") > original_size
    choose("Background")
    assert overlay.evaluate("el => getComputedStyle(el).backgroundColor") == "rgba(0, 0, 0, 0.68)"
    original_bottom = overlay.evaluate("el => parseFloat(getComputedStyle(el).bottom)")
    choose("Position")
    assert overlay.evaluate("el => parseFloat(getComputedStyle(el).bottom)") != original_bottom
    assert page.evaluate("[EA.state.os.idx,EA.state.os.off,EA.state.os.rate]") == [-1,1.5,.98]
    page.evaluate("""Object.assign(EA.state.os,{idx:0,userPick:true,items:[{lang:'ar'}],cues:[{s:0,e:99,text:'ترجمة فعلية'}]})""")
    wait("document.getElementById('embedSubs').textContent === 'ترجمة فعلية'")
    choose("Text color")
    assert overlay.evaluate("el => getComputedStyle(el).color") == "rgb(165, 243, 255)"
    assert page.evaluate("[EA.state.os.idx,EA.state.os.off,EA.state.os.rate]") == [0,1.5,.98]
    choose("Subtitle timing")
    assert page.evaluate("EA.state.os.off") == 2
    page.keyboard.press("Escape")
    assert page.locator("#pmenu .mhead").inner_text() == "Playback settings"
    assert page.locator("#mrows .sel .ml").inner_text() == "Subtitle appearance"
    page.keyboard.press("Escape")
    assert not page.locator("#pmenu").is_visible()
    assert page.evaluate("EA.store.get('ea_subcolor') === 'cyan' && EA.store.get('ea_subsize') === 'l'")
    assert not page.locator("#player[data-sub-preview]").count()
    page.keyboard.press("Enter")
    wait("!EA.video.paused")
    print("Subtitle appearance previews, live cues, retained calibration, saved settings and return to playback passed")
    wait("document.querySelector('#pMainToggle[data-lg-refract]') && document.querySelector('#phud .pbottom[data-lg-refract]')")
    assert page.locator("#player [data-lg-refract]").count() == 2
    for node in ("#phud .ptop", "#phud [data-act=back]", "#pTopActions", "#phud [data-act=menu]", "#phud [data-act=next]", "#pmenu"):
        assert page.locator(node).evaluate("e => getComputedStyle(e).backdropFilter") == "none"
    assert page.locator("#phud").evaluate("e => getComputedStyle(e).backgroundColor") == "rgba(0, 0, 0, 0.27)"
    for selector in ("#phud .ptop", "#pMainToggle", "#pTopActions", "#phud .pbottom", "#phud [data-act=menu]"):
        assert page.locator(selector).evaluate("e => getComputedStyle(e).backgroundColor") == "rgba(0, 0, 0, 0)"
    assert page.locator("#pMainToggle").evaluate("e => getComputedStyle(e).backdropFilter") == "none"
    page.keyboard.press("ArrowDown")
    focused("toggle")
    assert "url(" in page.locator("#pMainToggle").evaluate("e => getComputedStyle(e).backdropFilter")
    page.keyboard.press("ArrowUp")
    focused("menu")
    assert page.locator("#pMainToggle").evaluate("e => getComputedStyle(e).backdropFilter") == "none"
    assert page.locator("#pMainToggle").evaluate("e => getComputedStyle(e).backgroundColor") == "rgba(0, 0, 0, 0)"
    wait("getComputedStyle(document.getElementById('phud')).opacity === '0'")
    assert page.locator("#video").evaluate("e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).filter === 'none'")
    page.mouse.move(50, 58)
    wait("getComputedStyle(document.getElementById('phud')).opacity === '1'")
    page.keyboard.press("Enter")
    wait("EA.video.paused")
    page.wait_for_timeout(3800)
    assert page.locator("#phud").evaluate("e => getComputedStyle(e).opacity") == "1"
    page.keyboard.press("ArrowUp")
    focused("menu")
    assert not page.locator("#pmenu").is_visible()
    print("Solid orange selection, white glyphs and labels, restricted glass, idle fade and pointer reveal passed")


def check_provider_fallback(page):
    attempted = []
    def record(request):
        if "public-rate-limit-exceeded" in request.url:
            attempted.append(request.url)
    page.on("request", record)
    try:
        page.evaluate("""() => {
            const a = {id:'tt0009126',kind:'movie',title:'Provider fallback fixture'};
            EA.openDetail(a); EA.play(a,1,0);
        }""")
        page.wait_for_function("""EA.state.embed && EA.state.cin.live &&
            document.getElementById('embedFrame').src.endsWith('source=first')""")
        frame = page.locator("#embedFrame")
        assert frame.get_attribute("sandbox") == "allow-scripts allow-same-origin allow-presentation"
        assert page.locator('#phud').evaluate("e => getComputedStyle(e,'::before').content") == 'none'
        assert page.locator('#phud .pbottom').is_visible()
        page.locator('#phud [data-act="menu"]').click()
        page.locator('#mrows .mrow').filter(has_text="Advanced").click()
        page.locator('#mrows .mrow').filter(has_text="Provider controls").filter(has_text="Open").click()
        assert page.locator('#phud').evaluate("e => getComputedStyle(e,'::before').content") == 'none'
        unmute = page.frame_locator('#embedFrame').locator('#unmute')
        unmute.click(); assert unmute.inner_text() == 'On'
        page.evaluate("EA_key(10009)")
        assert page.locator('#phud').evaluate("e => getComputedStyle(e,'::before').content") == 'none'
        assert page.locator('#phud .pbottom').is_visible()
        def failure(origin):
            page.evaluate("""origin => window.dispatchEvent(new MessageEvent('message',{
                source:document.getElementById('embedFrame').contentWindow, origin,
                data:{type:'PLAYER_EVENT',data:{event:'error'}}
            }))""", origin)
        failure("https://unregistered.test")
        assert frame.get_attribute("src").endswith("source=first")
        failure(PROVIDER)
        page.wait_for_function("""EA.state.embed && EA.state.cin.live &&
            document.getElementById('embedFrame').src.endsWith('source=second')""")
        assert not attempted
        def progress(t):
            page.evaluate("""([origin, t]) => window.dispatchEvent(new MessageEvent('message',{
                source:document.getElementById('embedFrame').contentWindow, origin,
                data:{type:'timeupdate',data:{currentTime:t,duration:5400}}
            }))""", [PROVIDER, t])
        progress(3); page.wait_for_timeout(1200); progress(6); page.wait_for_timeout(1200); progress(9)
        page.wait_for_function("(EA.store.get('ea_title_srv', {})['m:tt0009126'] || {}).k === 'second'")
        page.evaluate("EA_key(413)")
        page.wait_for_function("EA.state.view !== 'player'")
        page.evaluate("""() => EA.play({id:'tt0009126',kind:'movie',title:'Provider fallback fixture'},1,0)""")
        page.wait_for_function("""EA.state.embed && EA.state.embeds[0].key === 'second' && EA.state.embedIdx === 0 &&
            document.getElementById('embedFrame').src.endsWith('source=second')""")
        page.evaluate("EA_key(413)")
    finally:
        page.remove_listener("request", record)
    print("No hosted bottom cover; provider controls and sandbox preserved; hosted error advances and the working server is reused")


def check_credits(page):
    def play(kind, ep):
        item = {"id":9124 if kind=="anime" else "tt0009124", "kind":kind, "title":"Credits fixture",
                "episodes":3, "status":"FINISHED", "format":"TV"}
        page.evaluate("x=>{EA.openDetail(x[0]);EA.play(x[0],x[1],0)}",[item,ep])
        page.wait_for_function("EA.video.readyState>=2 && EA.state.skip.ed")
    def at(s):
        page.evaluate("t=>{EA.video.pause();EA.video.currentTime=t}",s)
        page.wait_for_function("t=>!EA.video.seeking && Math.abs(EA.video.currentTime-t)<.2",arg=s)
    def end():
        page.evaluate("EA.video.currentTime=99.6; EA.video.play()")
    page.evaluate("EA.store.set('ea_autoskip',true); EA.store.set('ea_autonext',false)")
    play("anime",1); at(84)
    assert not page.locator("#skipBtn").is_visible()
    at(86); page.wait_for_selector("#skipBtn.hf")
    assert page.locator("#skipBtn").inner_text().strip() == "Next episode" and page.evaluate("EA.state.ep") == 1
    page.keyboard.press("Enter")
    page.wait_for_function("EA.state.ep===2 && EA.video.readyState>=2")
    page.evaluate("EA.video.dispatchEvent(new Event('ended'))")
    assert page.evaluate("EA.state.ep===2 && EA.progOf(EA.state.anime).ep===2")
    end()
    page.wait_for_function("EA.state.view==='detail'")
    assert page.evaluate("EA.getProg()['a:9124'].ep") == 3
    page.evaluate("EA.store.set('ea_autonext',true)")
    play("anime",2); end()
    page.wait_for_function("EA.state.ep===3 && EA.video.readyState>=2 && EA.state.view==='player'")
    at(86)
    assert not page.locator("#skipBtn").is_visible()
    end(); page.wait_for_function("EA.state.view==='detail'")
    play("tv",1002); page.wait_for_function("EA.state.tvMeta['tt0009124'].seasons")
    at(86); page.wait_for_selector("#skipBtn.hf"); page.keyboard.press("Enter")
    page.wait_for_function("EA.state.ep===2001 && EA.video.readyState>=2")
    page.evaluate("EA_key(413)")
    play("movie",1); at(86); assert not page.locator("#skipBtn").is_visible()
    page.evaluate("EA_key(413)")
    page.evaluate("""()=>{const a={id:'tt0009125',kind:'tv',title:'Hosted credits fixture'};EA.openDetail(a);EA.play(a,1002,0)}""")
    page.wait_for_function("EA.state.embed && EA.state.cin.live && EA.state.cin.d===100")
    def provider_event(kind, old=False):
        page.evaluate("""([kind,old]) => {
          const source=old?window._previousFixtureFrame:document.getElementById('embedFrame').contentWindow;
          const data=kind==='credits'?{type:'PLAYER_EVENT',data:{event:'playerstatus',currentTime:86,duration:100,paused:true}}:{type:'ended'};
          window.dispatchEvent(new MessageEvent('message',{source,data,origin:new URL(document.getElementById('embedFrame').src).origin}));
        }""", [kind,old])
    page.evaluate("window._previousFixtureFrame=document.getElementById('embedFrame').contentWindow")
    provider_event("credits"); page.wait_for_selector("#skipBtn.hf")
    provider_event("ended")
    page.wait_for_function("EA.state.ep===2001 && EA.state.embed && EA.state.cin.live")
    provider_event("ended", old=True)
    assert page.evaluate("EA.state.view==='player' && EA.state.ep===2001")
    page.evaluate("EA_key(413)")
    print("Verified credits CTA, optional advance, true ended autoplay, final episodes, films, cross-season and duplicate-event handling")


def check_samsung_return(page):
    def send(*signals):
        prevented = page.evaluate("""signals => signals.map(s => {
          let event;
          if (s === 'hardware') {
            event = new Event('tizenhwkey', {bubbles:true,cancelable:true});
            Object.defineProperty(event,'keyName',{value:'back'});
          } else {
            event = new KeyboardEvent(s === 'release' ? 'keyup' : 'keydown',
              {key:'BrowserBack',keyCode:10009,repeat:s === 'hold',bubbles:true,cancelable:true});
          }
          document.dispatchEvent(event); return event.defaultPrevented;
        })""", list(signals))
        assert all(prevented), (signals, prevented)

    def open_menu():
        page.evaluate("""() => {
          const a={id:9123,mal:9123,title:'Timed episode',episodes:3};
          EA.openDetail(a); EA.play(a,2,0);
        }""")
        page.wait_for_function("EA.video.readyState >= 2 && EA.video.duration > 90")
        page.evaluate("EA.video.pause(); EA.video.currentTime=50")
        page.wait_for_function("!EA.video.seeking && EA.video.currentTime===50")
        page.keyboard.press("ArrowUp")
        page.keyboard.press("Enter")
        assert page.locator("#pmenu").is_visible()

    def still_playing():
        assert page.evaluate("EA.state.view==='player' && EA.state.ep===2 && EA.video.paused && EA.video.currentTime===50")
        assert not page.locator("#pmenu").is_visible()

    page.evaluate("EA_key(413)")  # leave the preceding playback regression
    open_menu()
    page.locator("#mrows .mrow").filter(has_text="Subtitle appearance").click()
    send("hardware","press","release")
    assert page.locator("#pmenu .mhead").inner_text() == "Playback settings"
    send("press","hardware","release")
    still_playing()
    send("press","release","hardware")
    assert page.evaluate("EA.state.view==='detail'")
    open_menu()
    send("press","hold","hardware","hold","release")
    still_playing()
    send("press","hardware","release")
    assert page.evaluate("EA.state.view==='detail'")
    open_menu()
    send("hardware")
    still_playing()
    send("hardware")
    assert page.evaluate("EA.state.view==='detail'")
    open_menu()
    send("press","release")
    still_playing()
    send("press","release")
    assert page.evaluate("EA.state.view==='detail'")
    print("Samsung Return closes one level for either event order, native-only, key-only, holds and rapid deliberate presses")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--player-only", action="store_true")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Catalog, directory=str(PUBLIC)))
    server.counts = Counter()
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as writer:
        writer.setparams((1, 1, 8000, 0, "NONE", "not compressed"))
        writer.writeframes(b"\x80" * 8000 * 100)
    server.media = buffer.getvalue()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.set_default_timeout(7000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            open_app(page, server)
            if not args.player_only:
                run(page, server)
            check_player(page)
            check_samsung_return(page)
            check_credits(page)
            check_provider_fallback(page)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
