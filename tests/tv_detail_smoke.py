"""Offline browser regression for title details, series identity and remote navigation."""
import json
import os
import threading
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC, open_app, select_tab


class Details(Catalog):
    def reply(self, data):
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlsplit(self.path)
        params = {k: v[0] for k, v in parse_qs(u.query).items()}
        query, action = params.get("q", "").lower(), params.get("action", "")
        if u.path == "/api" and action in ("search", "movies_search") and query == "black clover":
            base = {"id": 97940, "kind": "anime", "format": "TV", "title": "Black Clover", "episodes": 170}
            if action == "search":
                rows = [base, dict(base, id=195604, title="Black Clover Season 2", episodes=9),
                        dict(base, id=131680, title="Sword of the Wizard King", format="MOVIE", episodes=1)]
            else:
                rows = [dict(base, id="tt7441658", format="TV Show", kind="tv")] if params.get("type") == "series" else []
            return self.reply({"results": rows})
        if u.path == "/api" and action == "tv_meta" and params.get("id") == "tt9999999":
            return self.reply({"seasons": [{"s": 1, "eps": [{"e": 1, "name": "Pilot"}]},
                {"s": 2, "eps": [{"e": i, "name": "Chapter %d" % i, "runtime": 42,
                                   "aired": "2022-03-17", "thumbnail": "http://127.0.0.1:%d/icon.png" % self.server.server_port}
                                  for i in range(1, 67)]}]})
        if u.path == "/api" and action == "search" and query == "late":
            return self.reply({"results": [{"id": 810071, "kind": "anime", "format": "TV", "title": "Late"},
                                           {"id": 810072, "kind": "anime", "format": "TV", "title": "Late Season 2"}]})
        super().do_GET()


def smoke(page, server):
    open_app(page, server)
    select_tab(page, 'search')
    field = page.locator("#searchInput")
    field.fill("Black Clover")
    field.press("Enter")
    page.wait_for_function("document.querySelector('#searchMsg').textContent.indexOf('2 results') >= 0")
    cards = page.locator("#searchGrid .card")
    series = cards.filter(has=page.get_by_text("Black Clover", exact=True))
    assert cards.count() == 2 and series.count() == 1
    series.click()
    assert page.locator("#dTitle").inner_text() == "Black Clover"
    assert not page.locator("#dEpisodes").is_visible()
    page.evaluate("EA.setFocus(document.getElementById('dPlay'))")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("EA.state.focusEl.id") == "dBrowseEpisodes"
    page.keyboard.press("Enter")
    assert page.locator("#dGuideTitle").inner_text() == "Black Clover"
    assert "Season 1 · 170 episodes" in page.locator("#dSeasonToggle").inner_text()
    # Enter/Back from the actual selector must restore the remote highlight.
    page.evaluate("EA.setFocus(document.querySelector('#dSeasonToggle'))")
    page.keyboard.press("Enter")
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.id") == "dSeasonToggle", page.evaluate("({view:EA.state.view,focus:EA.state.focusEl.outerHTML.slice(0,150),picker:EA.state.epPicker})")
    page.keyboard.press("Enter")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    assert page.evaluate("EA.state.anime.id") == 195604
    assert page.locator("#dEps .ep").count() == 9
    page.locator("#dEps .ep").nth(2).click()
    assert page.evaluate("EA.state.view === 'player' && EA.state.anime.id === 195604 && EA.state.ep === 3")
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.__ep") == 3
    assert page.evaluate("EA.getHist()[0].anime.id === 195604 && EA.getHist()[0].ep === 3")
    page.evaluate("""const a=EA.state.anime; EA.store.set('ea_progress',{[EA.keyOf(a)]:{anime:a,ep:3,time:75,dur:1400,ts:Date.now()}});""")
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.id") == "dBrowseEpisodes"
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.__anime.id") == 97940
    page.keyboard.press("Enter")
    assert page.evaluate("EA.state.anime.id") == 195604
    assert "1:15" in page.locator("#dPlay").inner_text()
    page.locator("#dBrowseEpisodes").click()
    assert page.evaluate("EA.state.focusEl.__ep") == 3
    page.keyboard.press("Escape")
    page.locator("#dOptionsButton").click()
    assert page.locator("#dOptions").is_visible()
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.id") == "dOptionsButton"
    page.keyboard.press("Escape")
    page.locator("#typeChips").get_by_text("Series", exact=True).click()
    page.wait_for_function("document.querySelector('#searchGrid .card')?.__anime.kind==='tv'")
    print("Verified grouped search, real season IDs, episode playback, history, resume and remote Back")

    page.evaluate("""EA.openDetail({kind:'anime',id:987123,format:'TV',title:'Long catalog',episodes:1205})""")
    page.locator("#dBrowseEpisodes").click()
    assert page.locator("#dEps .ep").count() == 50
    assert not page.locator("#dSeasonToggle").is_visible()
    page.locator("#dRangeToggle").click()
    page.locator("#dRanges").get_by_text("Episodes 1201–1205", exact=True).click()
    assert page.locator("#dEps .ep").count() == 5
    assert page.locator("#dEps .ep").last.evaluate("n=>n.__ep") == 1205
    page.keyboard.press("Escape")
    page.evaluate("""EA.openDetail({kind:'tv',id:'tt9999999',format:'TV Show',title:'Test Series'})""")
    page.locator("#dBrowseEpisodes").click()
    page.locator("#dSeasonToggle").click()
    page.locator("#dRanges").get_by_text("Season 2 · 66 episodes", exact=True).click()
    page.locator("#dRangeToggle").click()
    page.locator("#dRanges").get_by_text("Episodes 51–66", exact=True).click()
    row = page.locator("#dEps .ep").nth(10)
    assert row.evaluate("n=>n.__ep") == 2061 and "42 min" in row.inner_text() and "Chapter 61" in row.inner_text()
    assert row.locator(".episode-art img").count() == 1
    row.click()
    assert page.evaluate("EA.state.ep") == 2061
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.__ep") == 2061
    print("Verified bounded 1,205-episode catalog and named seasonal episodes with genuine metadata fields")
    page.keyboard.press("Escape")
    page.keyboard.press("Escape")
    select_tab(page, 'search')
    page.locator("#typeChips").get_by_text("Anime", exact=True).click()
    page.evaluate("""() => { const original = EA.aniQuery; EA.aniQuery = function(query, vars) {
        if (!vars || !vars.ids || !vars.ids.includes(810072)) return original(query, vars);
        return new Promise(resolve => { window.finishRelation = () => {
            const media=(id,title)=>({id,format:'TV',type:'ANIME',title:{english:title,romaji:title}});
            const sequel=media(810072,'Late Season 2');
            sequel.relations={edges:[{relationType:'PREQUEL',node:media(810071,'Late')}]};
            resolve({Page:{media:[sequel]}});
        }; });
    }; }""")
    field.fill("late")
    field.press("Enter")
    page.wait_for_function("window.finishRelation && document.querySelectorAll('#searchGrid .card').length===2")
    field.fill("other title")
    field.press("Enter")
    page.wait_for_function("document.querySelector('#searchGrid .card')?.__anime.title==='other title'")
    page.evaluate("finishRelation()")
    page.wait_for_function("PopcornAnimeSeries.key({id:810072,kind:'anime',format:'TV'})")
    assert "Late" not in page.locator("#searchGrid").inner_text()
    print("Verified late relation metadata cannot replace a newer search")


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Details, directory=str(PUBLIC)))
    srv.counts = Counter()
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.set_default_timeout(7000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            smoke(page, srv)
            assert not errors, errors
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
