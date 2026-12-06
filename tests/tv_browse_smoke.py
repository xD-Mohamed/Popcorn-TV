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
    if u.hostname == 'popcorn-test.example' and q.get('action') == ['egypt_catalogue']:
        tv = q.get('type') == ['series']
        n = int(q.get('page', ['0'])[0])
        kind = 'tv' if tv else 'movie'
        card = dict(id=f'tt301{int(tv)}{n:02d}', kind=kind, titleAr=f'عنوان مصري {n}', title=f'عنوان مصري {n}',
                    titleEn=f'Egyptian title {n}', cover=PIXEL, originCountry='EG', originalLanguage='ar')
        cards = [card,dict(card, id='tt8943225', originCountry='SA', title='عمل غير مصري', titleAr='عمل غير مصري')]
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
    page.locator('#arabic-movie .card').nth(1).wait_for()
    page.locator('#arabic-tv .card').nth(1).wait_for()
    page.locator('#arabic-movie .card').nth(3).wait_for()
    page.locator('#arabic-tv .card').nth(3).wait_for()
    assert page.locator('#arabic-movie .card').count() == 4
    assert page.locator('#arabic-tv .card').count() == 4
    page.get_by_role('button', name='عرض أفلام أكتر').click()
    page.locator('#arabic-movie .card').nth(4).wait_for()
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
    page.keyboard.press('Escape')
    arabic.wait_for()
    assert 'focused' in arabic.get_attribute('class')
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
    assert not errors, errors
    print('Browse: four collections; paged Egyptian films and series; Arabic-only left-aligned titles; Back restores focus; no page errors')
    browser.close()
