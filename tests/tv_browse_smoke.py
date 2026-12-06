"""Browse shelves and D-pad back navigation, using offline bilingual catalogue fixtures."""
import json, os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright
from tv_catalogue_smoke import PUBLIC, PIXEL, route_catalogue

ROOT = Path(__file__).resolve().parents[1]

def route_fixture(route):
    u = urlsplit(route.request.url)
    q = parse_qs(u.query)
    if u.hostname == 'popcorn-test.example' and q.get('action') == ['movies_home']:
        tv = q.get('type') == ['series']
        item = dict(id='tt39676651' if tv else 'tt3461252', title='فخر الدلتا' if tv else 'الفيل الأزرق',
                    titleAr='فخر الدلتا' if tv else 'الفيل الأزرق', titleEn='Pride of the Delta' if tv else 'The Blue Elephant',
                    kind='tv' if tv else 'movie', cover=PIXEL, banner=PIXEL, tmdb=297621 if tv else 289510,
                    format='Series' if tv else 'Movie', genres=['Drama'])
        route.fulfill(json={'rows': [{'title':'Egyptian TV Shows' if tv else 'Egyptian Movies','items':[item]}]}, headers={'Access-Control-Allow-Origin':'*'})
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
    page.evaluate("EA.showTab('browse',true)")
    box = page.locator('#browseSections')
    arabic = box.get_by_role('button', name='عربي', exact=True)
    arabic.wait_for()
    assert box.locator('.collection-tile').count() == 4
    assert not box.locator('#browseGenres').is_visible() and not box.locator('#browseMore').is_visible()
    assert box.get_by_role('button',name='History',exact=True).is_visible()
    assert box.get_by_role('button',name='Genres',exact=True).is_visible()
    assert box.get_by_role('button',name='Search',exact=True).is_visible()
    if os.environ.get('POPCORN_BROWSE_SCREEN'):
        page.locator('.in-load').wait_for(state='hidden')
        page.screenshot(path=os.environ['POPCORN_BROWSE_SCREEN'])
    arabic.click()
    page.locator('#arabic-movie .card').wait_for()
    page.locator('#arabic-tv .card').wait_for()
    assert 'فخر الدلتا' in page.locator('#arabic-tv').inner_text()
    assert 'Pride of the Delta' in page.locator('#arabic-tv').inner_text()
    assert page.locator('#arabic-tv .ct').first.get_attribute('dir') == 'auto'
    page.keyboard.press('Escape')
    arabic.wait_for()
    assert 'focused' in arabic.get_attribute('class')
    box.get_by_role('button',name='Genres',exact=True).click()
    assert box.locator('#browseGenres').is_visible()
    assert not errors, errors
    print('Browse: four collections; genre controls collapsed; bilingual Arabic film and series shelves; Back restores focus; no page errors')
    browser.close()
