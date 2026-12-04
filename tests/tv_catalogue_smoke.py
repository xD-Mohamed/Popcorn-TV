"""Offline deep-shelf / TV remote regression. Run with Python Playwright and Chromium."""
from pathlib import Path
import json
import re
import zlib
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='


def record(kind, group, i):
    n = zlib.crc32(group.encode()) * 100 + i
    return dict(id=n if kind == 'anime' else 'tt' + str(n), kind=kind, title=group + ' ' + str(i),
                cover=PIXEL, banner=PIXEL, genres=['Adventure'], format='TV', episodes=12)


def route_catalogue(route):
    url = urlsplit(route.request.url)
    if url.scheme in ('file', 'data', 'blob'):
        return route.continue_()
    query = parse_qs(url.query)
    data = {}
    if url.path == '/api' and query.get('action', [''])[0] in ('home', 'movies_home'):
        kind = 'anime' if query['action'][0] == 'home' else 'tv' if 'type' in query else 'movie'
        data = {'rows': [{'title': name, 'items': [record(kind, kind + name, i) for i in range(27 if kind in ('movie','tv') else 12)]}
                         for name in ['Trending', 'New releases', 'Top rated', 'Comedy', 'Drama', 'Thriller']]}
    elif url.hostname == 'graphql.anilist.co':
        graphql = json.loads(route.request.post_data or '{}').get('query', '')
        data = {'data': {'Page': {'media': []}}}
        for n, args in re.findall(r's(\d+):Page\([^)]*\)\{media\(([^)]*)\)', graphql):
            items = []
            for i in range(18):
                a = record('anime', args, i)
                items.append(dict(id=a['id'], title={'english':a['title'],'romaji':a['title']},
                                  coverImage={'large':PIXEL}, bannerImage=PIXEL, genres=a['genres'], format='TV'))
            data['data']['s' + n] = {'media': items}
    elif '/catalog/' in url.path:
        data = {'metas': [dict(id=a['id'],name=a['title'],poster=PIXEL,background=PIXEL,
                               genres=['Adventure']) for a in [record('movie', url.path, i) for i in range(18)]]}
    route.fulfill(json=data, headers={'Access-Control-Allow-Origin':'*'})


def check(page, tab):
    if tab != 'discover':
        page.evaluate("t=>EA.showTab(t,true)",tab)
    page.wait_for_selector('.deep-shelf .card')
    if tab in ('movies', 'tv'):
        expected = 'movie' if tab == 'movies' else 'tv'
        assert page.evaluate("kind=>[...document.querySelectorAll('#rows .card')].every(c=>c.__anime.kind===kind)",expected)
        assert page.evaluate("kind=>[...document.querySelectorAll('#rows .card')].some(c=>c.__anime.title===kind+'Trending 26')",expected)
    page.evaluate("EA.setFocus(document.querySelector('.deep-shelf .card'))")
    page.wait_for_function("document.querySelectorAll('.deep-shelf').length>=2")
    budget = page.evaluate("""() => {
      const first=document.querySelector('.deep-shelf .track'), card=first.children[Math.min(8,first.children.length-1)];
      EA.setFocus(card);
      const nearby=first.closest('.catalogue-slot').nextElementSibling.querySelectorAll('.card');
      const center=e=>{const r=e.getBoundingClientRect();return r.left+r.width/2};
      const x=center(card), best=Array.from(nearby).reduce((a,b)=>Math.abs(center(a)-x)<=Math.abs(center(b)-x)?a:b);
      let nodes=0, reads=0;
      const create=Document.prototype.createElement, get=Storage.prototype.getItem;
      Document.prototype.createElement=function(...args){nodes++;return create.apply(this,args)};
      Storage.prototype.getItem=function(...args){reads++;return get.apply(this,args)};
      try {document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:40,bubbles:true,cancelable:true}));}
      finally {Document.prototype.createElement=create;Storage.prototype.getItem=get;}
      return {nodes,reads,nearest:EA.state.focusEl===best};
    }""")
    assert budget == {'nodes':0,'reads':0,'nearest':True}, (tab,budget)
    visited = set()
    for _ in range(110):
        page.keyboard.press('ArrowDown')
        page.wait_for_timeout(45)
        title, mounted, cards = page.evaluate("""() => [
          EA.state.focusEl.closest('.deep-shelf')?.querySelector('h3').textContent,
          document.querySelectorAll('.deep-shelf').length, document.querySelectorAll('.deep-shelf .card').length]""")
        if title:
            visited.add(title)
        assert mounted <= 7 and cards <= 7*24, (tab, mounted, cards)
        if tab in ('movies','tv'):
            assert page.locator('#rows .card').count() <= 24 + 6*24
            assert page.evaluate("kind=>[...document.querySelectorAll('.deep-shelf .card')].every(c=>c.__anime.kind===kind)",expected)
        if len(visited) >= 19:
            break
    assert len(visited) >= 19, (tab, visited)
    at = page.evaluate("EA.keyOf(EA.state.focusEl.__anime)")
    page.keyboard.press('Enter')
    page.wait_for_function("EA.state.view==='detail'")
    page.keyboard.press('Escape')
    page.wait_for_function("EA.state.view===EA.state.tab")
    assert page.evaluate("EA.keyOf(EA.state.focusEl.__anime)") == at
    page.keyboard.press('ArrowUp')
    assert page.evaluate("!!EA.state.focusEl.closest('.deep-shelf')")
    print(tab, len(visited), 'distinct deep shelves; Details and Up restored')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width':1600,'height':900}, user_agent='SMART-TV Tizen Chrome/130.0')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("localStorage.setItem('ea_notice_off','true')")
        page.route('**/*', route_catalogue)
        page.goto((PUBLIC / 'index.html').as_uri(), wait_until='domcontentloaded')
        for tab in ['discover','home','movies','tv']:
            check(page, tab)
        assert not errors, errors
        browser.close()
