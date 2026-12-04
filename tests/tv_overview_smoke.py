"""Cold title metadata, season counts and late-response isolation in Chromium."""
import os
import threading
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC, open_app


def smoke(page, server):
    page.add_init_script(r"""const originalFetch=window.fetch;
    window.guideReplies={}; window.movieReplies={};
    window.fetch=function(url,opts){
      const u=String(url);
      if(u.includes('graphql.anilist.co')){
        const b=JSON.parse(opts.body);
        if(b.query.includes('PopcornEpisodeGuide')) return new Promise(resolve=>{
          guideReplies[b.variables.id]=data=>resolve(new Response(JSON.stringify({data})));
        });
        return Promise.resolve(new Response(JSON.stringify({data:{Page:{media:[]},Media:null}})));
      }
      const movie=u.match(/v3-cinemeta\.strem\.io\/meta\/movie\/(tt\d+)\.json/);
      if(movie) return new Promise(resolve=>{movieReplies[movie[1]]=meta=>resolve(new Response(JSON.stringify({meta})));});
      return originalFetch.apply(this,arguments);
    };""")
    open_app(page, server)
    page.evaluate("""() => {
      const tv={kind:'anime',format:'TV',title:'Black Clover',id:97940,year:2017,episodes:170,status:'FINISHED',description:'Original series synopsis'};
      const s2={kind:'anime',format:'TV',title:'Black Clover Season 2',id:195604,year:2026,episodes:26,status:'RELEASING',description:'<p></p>'};
      const group=PopcornAnimeSeries.collapse([s2,tv])[0];
      EA.openDetail(group);
    }""")
    meta = page.locator("#dMeta")
    assert "2 seasons" in meta.inner_text() and "170 episodes" in meta.inner_text()
    assert page.locator("#dDesc").inner_text() == "Original series synopsis"
    page.keyboard.press("Escape")
    page.evaluate("""() => {
      const season={kind:'anime',format:'TV',title:'Black Clover Season 2',id:195604,episodes:26,status:'RELEASING'};
      const group=PopcornAnimeSeries.collapse([season])[0];
      EA.store.set('ea_progress',{'a:195604':{anime:season,ep:2,time:60,dur:1400,ts:Date.now()}});
      EA.openDetail(group);
      EA.setFocus(document.getElementById('dBrowseEpisodes'));
    }""")
    assert "2 seasons" in meta.inner_text() and "Season 2" in meta.inner_text() and "26" not in meta.inner_text()
    assert not page.locator("#dDesc").is_visible()
    page.wait_for_function("typeof guideReplies[195604]==='function'")
    page.evaluate("""guideReplies[195604]({Media:{id:195604,status:'RELEASING',episodes:null,
      description:'<p>Asta &amp; his friends return.</p>',nextAiringEpisode:{episode:10,airingAt:Math.floor(Date.now()/1000)+86400}},
      Page:{airingSchedules:[]}})""")
    page.wait_for_function("document.querySelector('#dMeta').innerText.includes('9 aired')")
    assert page.locator("#dDesc").inner_text() == "Asta & his friends return."
    assert page.evaluate("EA.state.focusEl.id==='dBrowseEpisodes' && document.getElementById('dScroll').scrollTop===0")
    assert page.locator("#detail").get_attribute("data-detail-pane") == "overview"
    page.keyboard.press("Escape")
    page.evaluate("""EA.openDetail({kind:'anime',format:'TV',title:'Standalone',id:884422,episodes:12,status:'FINISHED'})""")
    page.wait_for_function("typeof guideReplies[884422]==='function'")
    page.evaluate("""guideReplies[884422]({Media:{id:884422,episodes:12,status:'FINISHED',description:'A standalone synopsis.'},Page:{airingSchedules:[]}})""")
    page.wait_for_function("document.querySelector('#dDesc').textContent==='A standalone synopsis.'")
    page.keyboard.press("Escape")
    page.evaluate("""EA.openDetail({kind:'movie',id:'tt8800001',title:'First',year:2000,description:'No description available.'})""")
    page.wait_for_function("typeof movieReplies.tt8800001==='function'")
    page.keyboard.press("Escape")
    page.evaluate("""EA.openDetail({kind:'movie',id:'tt8800002',title:'Second',year:2001})""")
    page.wait_for_function("typeof movieReplies.tt8800002==='function'")
    page.evaluate("""movieReplies.tt8800002({id:'tt8800002',type:'movie',name:'Second',year:2001,description:'<b>Second</b> &amp; correct.'})""")
    page.wait_for_function("document.querySelector('#dDesc').innerText==='Second & correct.'")
    page.evaluate("""movieReplies.tt8800001({id:'tt8800001',type:'movie',name:'First',year:2000,description:'Late first title.'})""")
    page.wait_for_timeout(100)
    assert page.locator("#dDesc").inner_text() == "Second & correct."
    page.keyboard.press("Escape")
    page.evaluate("""EA.openDetail({kind:'movie',id:'tt8800003',title:'Third'})""")
    page.wait_for_function("typeof movieReplies.tt8800003==='function'")
    page.evaluate("movieReplies.tt8800003({id:'tt8800004',name:'Not the third title',description:'Incorrect title.'})")
    page.wait_for_timeout(80)
    assert not page.locator("#dDesc").is_visible()
    print("Overview passed: base 170, airing season 9 from planned 26, independent cold anime/movie synopses, focus and stale/wrong-ID guards")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Catalog, directory=str(PUBLIC)))
    server.counts = Counter()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.set_default_timeout(6500)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            smoke(page, server)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
