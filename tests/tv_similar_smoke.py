"""Offline title recommendations and remote detail history, using the actual TV DOM."""
import os
import threading
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC, open_app


def smoke(page, server):
    open_app(page, server)
    page.wait_for_function("window.EA && EA.feed")
    page.evaluate("""() => {
        function film(id,title,extra) {return Object.assign({kind:'movie',id,format:'Movie',title,
            year:2000,genres:['Action','Sci-Fi'],cover:'/icon.png'},extra);}
        window.feature=film('tt1000001','Virtual City',{description:'A hacker explores a simulated reality.',cast:['Dana Park']});
        const top=film('tt1000002','Artificial Dreams',{description:'A hacker escapes a virtual world.',cast:['Dana Park']});
        const pool=[feature,top,top,film('tt1000003','Space Fight'),film('tt1000004','Neon Future'),film('tt1000005','Tomorrow'),
                    film('tt1000006','Different genre',{genres:['Romance']})];
        EA.state.cache.movies={rows:[{title:'Popular',items:pool}]};
        window.show={id:'tt2000001',kind:'tv',format:'TV Show',title:'Case Files',genres:['Crime','Mystery'],year:2005};
        window.pair={id:'tt2000002',kind:'tv',format:'TV Show',title:'Other Cases',genres:['Crime','Mystery'],year:2007};
        EA.state.cache.tv={rows:[{title:'Popular',items:[show,pair]}]};
        EA.state.tvMeta[show.id]={seasons:[{s:1,eps:[{e:1,name:'Pilot'}]},
          {s:2,eps:Array.from({length:62},(_,i)=>({e:i+1,name:'Episode '+(i+1)}))}]};
        EA.store.set('ea_list',[feature]);EA.showTab('list',true);
        window.requestedGenres=0;
        const fetch0=window.fetch;window.fetch=function(url,opts){
            if(String(url).includes('/catalog/')&&String(url).includes('/genre=')) requestedGenres++;
            return fetch0.apply(this,arguments);
        };
    }""")
    page.keyboard.press("Enter")
    recs = page.locator("#dMore .card")
    assert page.locator("#dMore h3").all_inner_texts() == ["More like this"], page.evaluate("({view:EA.state.view,focus:EA.state.focusEl.outerHTML.slice(0,80),a:EA.state.anime?.title,cache:EA.catalogueTitles().map(x=>x.a.title).slice(0,15)})")
    assert "Artificial Dreams" == recs.first.locator(".ct").inner_text()
    assert len(set(recs.locator(".ct").all_inner_texts())) == recs.count()
    assert "Virtual City" not in recs.locator(".ct").all_inner_texts()
    assert "Different genre" not in recs.locator(".ct").all_inner_texts()
    assert page.evaluate("requestedGenres") == 0
    next_key = recs.first.evaluate("e=>EA.keyOf(e.__anime)")
    recs.first.evaluate("e=>EA.setFocus(e)")
    page.keyboard.press("Enter")
    assert page.evaluate("EA.keyOf(EA.state.anime)") == next_key
    page.keyboard.press("Escape")
    assert page.locator("#dTitle").inner_text() == "Virtual City"
    assert page.evaluate("EA.keyOf(EA.state.focusEl.__anime)") == next_key
    # Follow a recommendation back to an ancestor and then leave the detail in one Back.
    page.keyboard.press("Enter")
    recs.filter(has=page.get_by_text("Virtual City", exact=True)).click()
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.view==='list' && EA.state.focusEl.__anime.id===feature.id")

    page.evaluate("EA.openDetail(show)")
    page.locator("#dBrowseEpisodes").click()
    page.locator("#dSeasonToggle").click()
    page.locator("#dRanges").get_by_text("Season 2 · 62 episodes", exact=True).click()
    page.locator("#dRangeToggle").click()
    page.locator("#dRanges").get_by_text("Episodes 51–62", exact=True).click()
    page.locator("#dEps .ep").last.evaluate("e=>EA.setFocus(e)")
    page.keyboard.press("ArrowDown")
    assert page.evaluate("document.getElementById('dMore').contains(EA.state.focusEl)")
    page.keyboard.press("Enter")
    assert page.locator("#dTitle").inner_text() == "Other Cases"
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.tvSeason===1 && EA.state.epRange===1 && EA.state.focusEl.__anime.id===pair.id")
    assert page.locator("#dEps .ep").first.evaluate("e=>e.__ep") == 2051
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.id") == "dBrowseEpisodes"
    page.keyboard.press("Escape")
    print("Movie and series relevance, deduplication, Next/Back, focus restoration and cycle unwinding passed")

    page.evaluate("""() => {
      const old=EA.aniQuery;
      EA.aniQuery=function(q,vars){
        if(!q.includes('recommendations(sort:RATING_DESC,perPage:20)')) return old(q,vars);
        function media(id,title,format){return {id,idMal:id,title:{english:title,romaji:title},format,episodes:1,
          coverImage:{large:'/icon.png'},genres:[],isAdult:false};}
        const picks=[media(97940,'Black Clover','TV'),media(195604,'Black Clover Season 2','TV'),
          media(454545,'Direct prequel','TV'),media(787878,'Standalone recommended film','MOVIE'),
          media(787878,'Standalone recommended film','MOVIE')];
        const data={Media:{id:vars.id,relations:{edges:[{relationType:'PREQUEL',node:{id:454545}}]},
                           recommendations:{nodes:picks.map(m=>({rating:5,mediaRecommendation:m}))}}};
        if(vars.id===777111) return new Promise(resolve=>window.finishOld=()=>resolve(data));
        return Promise.resolve(data);
      };
      EA.openDetail({id:97940,kind:'anime',format:'TV',title:'Black Clover',episodes:170});
    }""")
    page.wait_for_function("document.querySelector('#dMore .card')?.__anime.id===787878")
    assert recs.count() == 1
    recs.first.click()
    assert page.locator("#dTitle").inner_text() == "Standalone recommended film"
    assert not page.locator("#dSeasonToggle").is_visible()
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.focusEl.__anime.id===787878")
    page.keyboard.press("Escape")
    page.evaluate("EA.openDetail({id:777111,kind:'anime',format:'TV',title:'Pending',episodes:1})")
    page.wait_for_function("typeof finishOld==='function'")
    page.keyboard.press("Escape")
    page.evaluate("EA.openDetail({id:'no-rec',kind:'movie',title:'No metadata',genres:[]})")
    page.evaluate("finishOld()")
    page.wait_for_timeout(100)
    assert page.locator("#dMore h3").count() == 0 and recs.count() == 0
    print("AniList picks, verified franchise exclusions, standalone film, stale response and honest empty state passed")


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Catalog, directory=str(PUBLIC)))
    srv.counts = Counter()
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            smoke(page, srv)
            assert not errors, errors
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()
