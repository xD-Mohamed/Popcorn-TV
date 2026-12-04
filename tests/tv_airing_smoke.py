"""One Piece cold-open, delayed schedule, released-count cache and remote row regression."""
import json
import os
import threading
import time
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC, open_app


ONE_PIECE = {"id": 21, "mal": 21, "title": "One Piece", "kind": "anime", "format": "TV",
             "year": 1999, "status": "RELEASING", "episodes": None, "next": None}


class Airing(Catalog):
    def do_GET(self):
        url = urlsplit(self.path)
        action = parse_qs(url.query).get("action", [""])[0]
        if url.path == "/api" and action in ("home", "search", "trending"):
            data = {"rows": [{"title": "Trending", "items": [ONE_PIECE]}]} if action == "home" else {"results": [ONE_PIECE]}
            body = json.dumps(data).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()


def script(page):
    page.add_init_script("""const nativeFetch=window.fetch;
    window.fetch=function(url,opts){
      if (String(url).indexOf('graphql.anilist.co')<0) return nativeFetch.apply(this,arguments);
      const input=JSON.parse(opts.body);
      if (input.query.includes('PopcornEpisodeGuide')) return new Promise(resolve=>{
        window.finishEpisodeGuide=data=>resolve(new Response(JSON.stringify({data}),{status:200}));
      });
      return Promise.resolve(new Response(JSON.stringify({data:{Page:{media:[]},Media:null}}),{status:200}));
    };""")


def evidence(identifier=21):
    return {"Media": {"id": identifier, "episodes": None, "status": "RELEASING", "nextAiringEpisode": None},
            "Page": {"airingSchedules": [{"mediaId": identifier, "episode": 1180, "airingAt": int(time.time()) - 86400}]}}


def open_from_home(page, server):
    open_app(page, server)
    page.evaluate("EA.showTab('home', true)")
    page.locator("#rows .card").filter(has_text="One Piece").first.click()
    page.wait_for_function("typeof finishEpisodeGuide==='function'")
    assert page.evaluate("EA.state.view==='detail' && EA.state.anime.id===21")


def smoke(browser, server):
    for mode in ("next", "past", "stale"):
        context = browser.new_context(viewport={"width": 1920, "height": 1080})
        page = context.new_page()
        page.set_default_timeout(6500)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        script(page)
        open_from_home(page, server)
        assert not page.locator("#dEpisodes").is_visible()
        assert page.locator("#dHeroStage").bounding_box()["height"] == page.viewport_size["height"]
        page.locator("#dBrowseEpisodes").click()
        assert page.locator("#dGuideTitle").inner_text() == "One Piece"
        assert "Loading" in page.locator("#dEps").inner_text()
        if mode == "next":
            page.evaluate("""EA.state.anime.next={ep:1181,at:Math.floor(Date.now()/1000)+86400};
                             EA.refreshDetailTags(EA.state.anime)""")
            assert page.locator("#dEps .ep").count() == 50
            page.evaluate("finishEpisodeGuide", evidence())
        elif mode == "stale":
            page.keyboard.press("Escape")
            page.evaluate("""EA.openDetail({id:777777,kind:'anime',title:'A separate work',format:'TV',status:'FINISHED',episodes:4})""")
            page.evaluate("data=>finishEpisodeGuide(data)", evidence())
            page.locator("#dBrowseEpisodes").click()
            page.wait_for_timeout(120)
            assert page.locator("#dEps .ep").count() == 4
            assert page.evaluate("EA.state.anime.id") == 777777
            context.close()
            continue
        else:
            page.evaluate("data=>finishEpisodeGuide(data)", evidence())
        page.wait_for_function("document.querySelector('#dRangeToggle').innerText.includes('1,180 aired')")
        assert page.evaluate("EA.state.view") == "detail"
        assert page.locator("#dEps .ep").count() == 50
        page.evaluate("EA.setFocus(document.querySelectorAll('#dEps .ep')[3])")
        page.keyboard.press("ArrowDown")
        assert page.evaluate("EA.state.focusEl.__ep") == 8
        page.keyboard.press("ArrowUp")
        assert page.evaluate("EA.state.focusEl.__ep") == 4
        page.keyboard.press("ArrowUp")
        assert page.evaluate("EA.state.focusEl.id") == "dRangeToggle"
        page.keyboard.press("ArrowDown")
        assert page.evaluate("EA.state.focusEl.__ep") == 4
        page.locator("#dEps .ep").first.click()
        assert page.locator('#phud [data-act="next"]').evaluate("b=>!b.classList.contains('hidden')")
        page.keyboard.press("Escape")
        page.locator("#dRangeToggle").click()
        page.locator("#dRanges").get_by_text("Episodes 1151–1180", exact=True).click()
        page.locator("#dEps .ep").last.click()
        assert page.evaluate("EA.state.ep") == 1180
        assert page.locator('#phud [data-act="next"]').evaluate("b=>b.classList.contains('hidden')")
        page.keyboard.press("Escape")
        page.keyboard.press("Escape")
        assert page.evaluate("EA.state.focusEl.id") == "dBrowseEpisodes"
        page.keyboard.press("Enter")
        assert page.evaluate("EA.state.focusEl.__ep") == 1180
        page.keyboard.press("Escape")
        page.keyboard.press("Escape")
        page.evaluate("EA.openDetail(" + json.dumps(ONE_PIECE) + ")")
        page.locator("#dBrowseEpisodes").click()
        assert page.locator("#dEps .ep").count() > 0
        assert "1,180 aired" in page.locator("#dRangeToggle").inner_text()
        assert not errors, errors
        context.close()


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Airing, directory=str(PUBLIC)))
    srv.counts = Counter()
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            smoke(browser, srv)
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
    print("Cold-first-open guide, past-only metadata, retained 1,180 aired, stale isolation, Next bounds and vertical remote rows passed")
