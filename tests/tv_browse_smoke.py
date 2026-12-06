"""Browse shelves and D-pad back navigation, using offline bilingual catalogue fixtures."""
import json, os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from tv_catalogue_smoke import PUBLIC, PIXEL, route_catalogue

ROOT = Path(__file__).resolve().parents[1]
revision = ''

def route_fixture(route):
    u = urlsplit(route.request.url)
    q = parse_qs(u.query)
    if u.hostname == 'popcorn-test.example' and q.get('action') == ['tv_meta']:
        route.fulfill(json={'seasons':[{'s':1,'eps':[{'e':1,'title':'الحلقة الأولى'}]}]},
                      headers={'Access-Control-Allow-Origin':'*'})
        return
    if u.hostname == 'popcorn-test.example' and q.get('action') == ['egypt_catalogue']:
        tv = q.get('type') == ['series']
        n = int(q.get('page', ['0'])[0])
        kind = 'tv' if tv else 'movie'
        card = dict(id=f'tt301{int(tv)}{n:02d}', kind=kind, titleAr=f'عنوان مصري {n}', title=f'عنوان مصري {n}',
                    titleEn=f'Egyptian title {n}', cover=PIXEL, originCountry='EG', originalLanguage='ar')
        cards = [card,dict(card, id='tt8943225', originCountry='SA', title='عمل غير مصري', titleAr='عمل غير مصري')]
        if not tv and n == 0:
            cards.insert(0, dict(card, id='tt9000110', title='عنوان بلا مصدر', titleAr='عنوان بلا مصدر', banner=PIXEL, metadataOnly=True))
        route.fulfill(json={'items':cards, 'next':n+1 if n<2 else None},headers={'Access-Control-Allow-Origin':'*'})
        return
    if u.hostname == 'popcorn-test.example' and q.get('action') == ['movies_home']:
        tv = q.get('type') == ['series']
        title = ('فخر الدلتا' if tv else 'الفيل الأزرق') + revision
        item = dict(id='tt39676651' if tv else 'tt3461252', title=title,
                    titleAr=title, titleEn='Pride of the Delta' if tv else 'The Blue Elephant',
                    kind='tv' if tv else 'movie', cover=PIXEL, banner=PIXEL, tmdb=297621 if tv else 289510,
                    format='Series' if tv else 'Movie', genres=['Drama'], originCountry='EG', originalLanguage='ar')
        title2 = ('جعفر العمدة' if tv else 'الجزيرة') + revision
        other = dict(item, id='tt27449273' if tv else 'tt1173901', tmdb=218739 if tv else 58476,
                     title=title2, titleAr=title2, titleEn='Gaafar El Omda' if tv else 'The Island')
        gulf = dict(item, id='tt0003434', title='عمل خليجي'+revision, titleAr='عمل خليجي'+revision, originCountry='SA')
        route.fulfill(json={'rows': [{'title':'Egyptian TV Shows' if tv else 'Egyptian Movies','items':[item,other,gulf]}]}, headers={'Access-Control-Allow-Origin':'*'})
        return
    route_catalogue(route)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1600, 'height': 900},user_agent='SMART-TV Tizen Chrome/130.0')
    page.clock.install()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.route('**/*', route_fixture)
    page.add_init_script("localStorage.setItem('ea_popcorn_server', JSON.stringify('https://popcorn-test.example')); localStorage.setItem('ea_intro', 'false')")
    page.goto((PUBLIC / 'index.html').as_uri())
    page.wait_for_function('() => !!(window.EA && EA.showTab)')
    surfaces = ['html','body','#app','#hero','#detail','#viewBrowse','#viewSettings','#viewSports','#viewDream',
                '.library-wash','.settings-scene','#player','#spPlayer']
    backgrounds = page.evaluate("sels => sels.map(sel => [sel,getComputedStyle(document.querySelector(sel)).backgroundColor])", surfaces)
    assert all(bg == 'rgb(0, 0, 0)' for _, bg in backgrounds), backgrounds
    assert page.evaluate("!['#viewBrowse','#viewSettings','#viewSports','#viewDream'].some(sel=>getComputedStyle(document.querySelector(sel)).backgroundImage!=='none')")
    page.evaluate("document.body.classList.add('avp-on'); document.documentElement.classList.add('avp-on')")
    assert page.locator('#app').evaluate("el => getComputedStyle(el).backgroundColor") == 'rgba(0, 0, 0, 0)'
    page.evaluate("document.body.classList.remove('avp-on'); document.documentElement.classList.remove('avp-on')")
    home_hero = page.locator('#viewHome #hero').element_handle()
    home_size = home_hero.evaluate('e => [e.clientWidth,e.clientHeight]')
    page.evaluate("EA.showTab('browse',true)")
    box = page.locator('#browseSections')
    arabic = box.get_by_role('button', name='عربي', exact=True)
    arabic.wait_for()
    assert box.locator('.collection-tile').count() == 4
    assert not box.locator('#browseGenres').is_visible() and not box.locator('#browseMore').is_visible()
    assert box.get_by_role('button',name='History',exact=True).is_visible()
    assert box.get_by_role('button',name='Genres',exact=True).is_visible()
    assert box.get_by_role('button',name='Search',exact=True).is_visible()
    for name in ('home', 'movies', 'tv', 'arabic'):
        tile = box.locator('.collection-' + name)
        tile.locator('img.art-ready').wait_for(state='visible')
        assert tile.locator('.collection-credit').inner_text().strip()
    if os.environ.get('POPCORN_BROWSE_SCREEN'):
        page.locator('.in-load').wait_for(state='hidden')
        page.screenshot(path=os.environ['POPCORN_BROWSE_SCREEN'])
    arabic.click()
    spotlight = page.locator('#arabicSpotlight')
    spotlight.wait_for(state='visible')
    assert spotlight.evaluate('e => e.compareDocumentPosition(document.getElementById("genreGrid")) & Node.DOCUMENT_POSITION_FOLLOWING')
    assert home_hero.evaluate('e => e.parentNode.id') == 'arabicSpotlight', 'Arabic Browse must reuse the Home banner'
    assert home_hero.evaluate('e => [e.clientWidth,e.clientHeight]') == home_size
    assert spotlight.get_by_role('button').count() == 2, 'only Play and Details belong in the banner'
    assert not spotlight.locator('#heroCount').is_visible()
    label = spotlight.locator('#heroTitle')
    assert label.evaluate("e => [getComputedStyle(e).textAlign, getComputedStyle(e).direction]") == ['left', 'rtl']
    page.wait_for_function("document.querySelectorAll('#arabicSpotlight #heroDots > i').length === 6 && document.querySelector('#arabicSpotlight .spot-layer[data-on]')")
    assert 'عنوان بلا مصدر' in page.locator('#arabic-movie').inner_text()
    assert page.evaluate('EA.state.hero.every(a => !a.metadataOnly)'), 'a title with no verified playback ID was promoted'
    play = spotlight.locator('#heroPlay')
    details = spotlight.locator('#heroInfo')
    first_kind = page.evaluate('EA.state.hero[EA.state.heroIdx].kind')
    for kind in (first_kind, 'tv' if first_kind == 'movie' else 'movie'):
        selected = label.inner_text().strip()
        selected_id = page.evaluate('EA.state.hero[EA.state.heroIdx].id')
        assert play.inner_text().strip() == ('Play S1 E1' if kind == 'tv' else 'Play Movie')
        page.keyboard.press('ArrowUp')
        assert 'focused' in play.get_attribute('class')
        page.clock.fast_forward(10000)
        assert label.inner_text().strip() == selected, 'rotation moved a title under remote focus'
        def sources(req):
            q = parse_qs(urlsplit(req.url).query)
            return q.get('action') == ['movie_sources'] and q.get('id') == [selected_id]
        with page.expect_request(sources) as request:
            page.keyboard.press('Enter')
        q = parse_qs(urlsplit(request.value.url).query)
        if kind == 'tv':
            assert (q.get('type'), q.get('s'), q.get('e')) == (['series'], ['1'], ['1'])
        assert page.locator('#pTitle').inner_text().startswith(selected)
        page.keyboard.press('Escape')
        page.wait_for_function("EA.state.view === 'browse'")
        assert 'focused' in play.get_attribute('class')
        if kind == first_kind:
            page.keyboard.press('ArrowDown')
            assert 'focused' in page.locator('#genreBack').get_attribute('class')
            page.clock.fast_forward(10000)
            assert label.inner_text().strip() != selected
            assert page.evaluate('EA.state.hero[EA.state.heroIdx].kind') != first_kind
    page.keyboard.press('ArrowRight')
    assert 'focused' in details.get_attribute('class')
    selected = label.inner_text().strip()
    page.keyboard.press('Enter')
    assert page.locator('#dTitle').inner_text().strip() == selected
    page.keyboard.press('Escape')
    spotlight.wait_for(state='visible')
    assert 'focused' in details.get_attribute('class')
    page.locator('#arabic-movie .card').nth(1).wait_for()
    page.locator('#arabic-tv .card').nth(1).wait_for()
    page.locator('#arabic-movie .card').nth(3).wait_for()
    page.locator('#arabic-tv .card').nth(3).wait_for()
    assert page.locator('#arabic-movie .card').count() == 5
    assert page.locator('#arabic-tv .card').count() == 4
    page.get_by_role('button', name='عرض أفلام أكتر').click()
    page.locator('#arabic-movie .card').nth(5).wait_for()
    assert page.locator('#arabic-tv .card').count() == 4
    assert 'عمل غير مصري' not in page.locator('#genreGrid').inner_text()
    assert 'عمل خليجي' not in page.locator('#genreGrid').inner_text()
    assert 'فخر الدلتا' in page.locator('#arabic-tv').inner_text()
    assert 'Pride of the Delta' not in page.locator('#arabic-tv').inner_text()
    title = page.locator('#arabic-tv .card').filter(has_text='فخر الدلتا').first
    assert title.locator('.ct').count() == 1
    assert title.locator('.ct').get_attribute('dir') == 'auto'
    assert title.locator('.ct').evaluate("e => getComputedStyle(e).textAlign") == 'left'
    title.click()
    assert page.locator('#dTitle').text_content() == 'فخر الدلتا'
    assert page.locator('#dTitle').evaluate("e => getComputedStyle(e).textAlign") == 'left'
    assert not page.locator('#dTitleEn').count()
    page.keyboard.press('Escape')
    page.evaluate("EA.setFocus(document.querySelector('#genreBack'),true); document.querySelector('#viewBrowse').scrollTop=0")
    for _ in range(6):
        if page.evaluate('EA.state.hero[EA.state.heroIdx].kind') == 'tv':
            break
        page.clock.fast_forward(10000)
    assert page.evaluate('EA.state.hero[EA.state.heroIdx].kind') == 'tv'
    sid = page.evaluate('EA.state.hero[EA.state.heroIdx].id')
    page.evaluate('id => delete EA.state.tvMeta[id]', sid)
    held = []
    def is_tv_lookup(url):
        q = parse_qs(urlsplit(url).query)
        return q.get('action') == ['tv_meta'] and q.get('id') == [sid]
    page.route(is_tv_lookup, lambda route: held.append(route))
    with page.expect_request(lambda r: is_tv_lookup(r.url)):
        play.click()
    page.keyboard.press('Escape')
    assert not spotlight.count()
    with page.expect_response(lambda r: is_tv_lookup(r.url)):
        held[0].fulfill(json={'seasons':[{'s':1,'eps':[{'e':1}]}]}, headers={'Access-Control-Allow-Origin':'*'})
    page.wait_for_function('id => EA.state.tvMeta[id].seasons', arg=sid)
    assert page.evaluate("EA.state.view === 'browse'"), 'late episode lookup opened playback after Back'
    arabic.wait_for()
    assert 'focused' in arabic.get_attribute('class')
    assert not spotlight.count()
    assert home_hero.evaluate('e => e.parentNode.id') == 'viewHome'
    page.emulate_media(reduced_motion='reduce')
    arabic.click()
    page.wait_for_function("document.querySelectorAll('#arabicSpotlight #heroDots > i').length === 6")
    stationary = label.inner_text().strip()
    page.clock.fast_forward(14000)
    assert label.inner_text().strip() == stationary
    assert play.is_visible() and details.is_visible()
    page.evaluate("EA.showTab('home',true)")
    page.wait_for_function("document.querySelector('#viewHome #hero') && EA.state.hero.length && EA.state.hero[0].kind === 'anime'")
    assert len(page.locator('#hero').all()) == 1
    page.evaluate("EA.showTab('browse',true)")
    box.get_by_role('button',name='Genres',exact=True).click()
    assert box.locator('#browseGenres').is_visible()
    revision = ' · جديد'
    page.evaluate("EA.showTab('settings',false); EA.showTab('browse',true)")
    for name in ('movies', 'tv', 'arabic'):
        tile = box.locator('.collection-' + name)
        tile.locator('img.art-ready').wait_for(state='visible')
        assert 'جديد' in tile.locator('.collection-credit').inner_text(), name + ': stale Browse catalogue'
    page.evaluate("EA.showTab('settings',false)")
    assert 'https://popcorn-test.example' not in page.locator('#setUsing').text_content()
    page.evaluate("EA.store.set('ea_popcorn_server','')")
    page.evaluate("EA.openDetail({id:'tt0944947',kind:'tv',title:'Server setup fixture'})")
    page.wait_for_function("document.getElementById('dEps').textContent.includes('Settings → Stream server')")
    assert 'Failed to fetch' not in page.locator('#dEps').inner_text()
    page.keyboard.press('Escape')
    assert not errors, errors
    print('Browse: shared Home banner; Egyptian rotation; Play movie, Play S1 E1, and Details via D-pad; Back restores focus; no page errors')
    browser.close()
