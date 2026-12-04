"""Exercise the closed/open TV drawer with the app's offline catalogue fixture."""
from playwright.sync_api import sync_playwright
from tv_catalogue_smoke import PUBLIC, route_catalogue


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width':1600,'height':900},user_agent='SMART-TV Tizen Chrome/130')
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('ea_notice_off','true'); localStorage.setItem('ea_intro','false')")
    page.route('**/*',route_catalogue)
    page.goto((PUBLIC/'index.html').as_uri()+'?nointro=1',wait_until='domcontentloaded')
    page.wait_for_function("window.EA && !document.querySelector('#start') && document.querySelectorAll('#rows .card').length>8")
    nav = page.locator('#nav')
    def focused():
        return page.evaluate("EA.state.focusEl?.getAttribute('aria-label') || EA.state.focusEl?.id")
    def key(value):
        page.keyboard.press(value)
    assert not nav.is_visible()
    page.evaluate("EA.setFocus(document.getElementById('heroPlay')); EA.setFocus(document.querySelector('#tabs .tab'))")
    assert focused() == 'heroPlay'
    page.evaluate("window.profileTest=document.createElement('div');profileTest.id='start';document.body.appendChild(profileTest)")
    key('ArrowLeft'); assert not nav.is_visible()
    page.evaluate("profileTest.className='out'")
    key('ArrowLeft'); assert nav.is_visible() and focused() == 'Home'
    page.evaluate("profileTest.remove()")
    assert page.evaluate("document.activeElement===EA.state.focusEl")
    assert nav.evaluate("e=>getComputedStyle(e).backgroundColor") == 'rgb(0, 0, 0)'
    assert page.locator('#drawerToggle > .wordmark').count()==1 and not page.locator('#drawerToggle svg').count()
    assert nav.evaluate("e=>getComputedStyle(e).backdropFilter") == 'none'
    assert page.locator('#tabs').evaluate("e=>getComputedStyle(e).backdropFilter") == 'none'
    key('ArrowDown'); assert focused() == 'Search'
    assert page.evaluate("getComputedStyle(EA.state.focusEl).color") == 'rgb(255, 255, 255)'
    assert page.evaluate("getComputedStyle(EA.state.focusEl).backgroundColor") == 'rgb(232, 90, 22)'
    key('ArrowRight'); assert not nav.is_visible() and focused() == 'heroPlay'
    page.evaluate("window.AniNative={exit(){throw Error('unexpected exit')}}")
    for native_first in (True,False):
        key('ArrowLeft'); assert nav.is_visible()
        cancelled = page.evaluate("""first=>{
          const seen=[];
          function hardware(){const e=new Event('tizenhwkey',{bubbles:true,cancelable:true});e.keyName='back';document.dispatchEvent(e);seen.push(e.defaultPrevented);}
          function key(type){const e=new KeyboardEvent(type,{key:'BrowserBack',keyCode:10009,bubbles:true,cancelable:true});document.dispatchEvent(e);seen.push(e.defaultPrevented);}
          if(first)hardware();key('keydown');key('keyup');if(!first)hardware();
          return seen;
        }""", native_first)
        assert all(cancelled) and not nav.is_visible() and focused()=='heroPlay'
        assert page.evaluate("EA.state.view==='discover' && !document.querySelector('.exitask')")
    page.evaluate("window.first=document.querySelector('#rows .track .card');EA.setFocus(first.nextElementSibling)")
    key('ArrowLeft'); assert page.evaluate("EA.state.focusEl===first") and not nav.is_visible()
    key('ArrowLeft'); assert nav.is_visible()
    key('Escape'); assert not nav.is_visible() and page.evaluate("EA.state.focusEl===first")
    before = page.locator('#navigationBrand').bounding_box()
    key('ArrowLeft'); assert nav.is_visible()
    page.evaluate("document.querySelector('#viewHome').scrollTop+=250")
    page.wait_for_function("document.querySelector('#viewHome').scrollTop>=250")
    assert nav.is_visible(), 'Background catalogue layout changes must preserve the open drawer'
    page.mouse.move(1150,550); page.mouse.wheel(0,500)
    page.wait_for_function("!TVDrawer.isOpen()")
    assert page.locator('#navigationBrand').bounding_box() == before
    page.locator('#drawerToggle').click(); key('ArrowDown'); key('Enter')
    assert not nav.is_visible() and page.evaluate("EA.state.tab==='search' && document.activeElement===document.querySelector('#searchInput')")
    key('ArrowLeft'); assert not nav.is_visible()
    key('Escape')
    page.locator('#drawerToggle').click()
    for _ in range(4): key('ArrowDown')
    assert page.evaluate("EA.state.focusEl.id==='navProf'")
    key('ArrowUp'); key('Enter')
    assert page.evaluate("EA.state.tab==='settings' && document.querySelector('#setEveryday').contains(EA.state.focusEl)") and not nav.is_visible()
    page.evaluate("EA.showTab('discover',true)")
    page.wait_for_selector('#rows .card'); page.evaluate("EA.setFocus(document.querySelector('#rows .card'))")
    key('Enter'); page.wait_for_function("EA.state.view==='detail'"); key('ArrowLeft')
    assert not nav.is_visible()
    assert not errors, errors
    print('Hero/row edges, inner Left, focus containment, profile, Right/Back restoration, fixed logo, scroll dismissal, solid focus, single-OK Search, IME/detail exclusion passed.')
    browser.close()
