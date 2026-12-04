"""Offline Chromium spotlight test with controlled metadata, artwork and time."""
import asyncio
import base64
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.async_api import async_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
PIXEL = base64.b64decode('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=')


async def run():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={'width':1600,'height':900}, user_agent='SMART-TV Tizen Chrome/130')
        errors, requested = [], []
        delayed = asyncio.Event()
        anime_gate = None
        cold_test = False
        page.on('pageerror', lambda e: errors.append(str(e)))

        async def serve(route):
            url = urlsplit(route.request.url)
            if url.scheme in ['file','data','blob']:
                return await route.continue_()
            if url.hostname == 'spot.test':
                requested.append(url.path)
                return await route.fulfill(content_type='image/gif', body=PIXEL)
            params = parse_qs(url.query)
            action = params.get('action',[''])[0]
            if action in ['home','movies_home']:
                kind = 'anime' if action == 'home' else 'tv' if 'type' in params else 'movie'
                if kind == 'anime' and anime_gate is not None:
                    await anime_gate.wait()
                elif kind != 'anime':
                    await delayed.wait()
                items = [dict(id=i+1 if kind=='anime' else 'tt'+str(8000+i), kind=kind, title=kind+' '+str(i),
                              cover='https://spot.test/poster/'+kind+str(i), banner='https://spot.test/backdrop/'+kind+str(i),
                              format='TV', episodes=10, genres=['Action']) for i in range(12)]
                if kind == 'anime': items[0]['title'] = 'One Piece'
                rows = [{'title':'Trending','items':items}]
                if cold_test:
                    rows = [{'title':'Trending','items':items[:2]}, {'title':'Popular This Week','items':items[2:7]},
                            {'title':'Top Rated','items':items[7:]}]
                return await route.fulfill(json={'rows':rows})
            return await route.fulfill(json={})

        await page.route('**/*',serve)
        await page.add_init_script("""localStorage.setItem('ea_notice_off','true'); localStorage.setItem('ea_intro','false');
          window.heldSpot=[];const NativeImage=Image, src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
          window.Image=function(){ const im=new NativeImage(); Object.defineProperty(im,'src',{set(v){
            if(window.holdSpot && String(v).includes('spot.test/backdrop')) {heldSpot.push(im.onload);return;}
            src.set.call(im,v); },get(){return src.get.call(im);}});return im; };""")
        await page.clock.install()
        await page.goto((PUBLIC/'index.html').as_uri()+'?nointro=1',wait_until='domcontentloaded')
        await page.wait_for_function("window.EA && EA.state.hero.length>=2 && document.querySelector('#hero [data-on]')")
        first = await page.locator('#heroTitle').inner_text()
        assert first == 'One Piece' and len({p for p in requested if '/backdrop/anime' in p}) >= 2, (first, requested)
        assert await page.locator('#heroArrows, #hero [data-hd]').count() == 0
        await page.mouse.move(0,0)
        await page.evaluate("EA.setFocus(document.querySelector('#heroInfo'))")
        delayed.set()
        await page.wait_for_function("EA.state.hero.some(a=>a.kind==='movie')")
        assert await page.locator('#heroTitle').inner_text() == first
        await page.clock.fast_forward(9500)
        await page.wait_for_function("document.getElementById('heroTitle').textContent!=="+repr(first))
        selected = await page.locator('#heroTitle').inner_text()
        assert await page.evaluate("EA.state.focusEl.id") == 'heroInfo'
        assert await page.locator('#hero .spot-layer[data-on]').count() == 1
        shown = {first, selected}
        for _ in range(await page.evaluate("EA.state.hero.length") - 2):
            await page.clock.fast_forward(9500)
            await page.wait_for_function("document.getElementById('heroTitle').textContent!=="+repr(selected))
            selected = await page.locator('#heroTitle').inner_text()
            assert selected not in shown
            shown.add(selected)
        await page.clock.fast_forward(9500)
        await page.wait_for_function("title=>document.getElementById('heroTitle').textContent!==title",arg=selected)
        selected=await page.locator('#heroTitle').inner_text()
        assert selected not in shown, 'A finished active cycle must sample a fresh unseen title'
        await page.evaluate("document.querySelector('#viewHome').scrollTop=1700")
        await page.clock.run_for(100)
        await page.clock.fast_forward(19000)
        assert await page.locator('#heroTitle').inner_text() == selected
        await page.evaluate("document.querySelector('#viewHome').scrollTop=0")
        await page.clock.run_for(100)
        await page.keyboard.press('Enter')
        await page.wait_for_function("EA.state.view==='detail'")
        await page.clock.fast_forward(19000)
        assert await page.locator('#heroTitle').inner_text() == selected
        await page.keyboard.press('Escape')
        await page.wait_for_function("EA.state.view==='discover'")
        await page.evaluate("""()=>{const input=document.createElement('input');input.id='testIME';
          document.querySelector('#hero').appendChild(input); input.focus();}""")
        await page.clock.fast_forward(19000)
        assert await page.locator('#heroTitle').inner_text() == selected
        await page.evaluate("document.getElementById('testIME').remove(); Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
        await page.clock.fast_forward(19000)
        assert await page.locator('#heroTitle').inner_text() == selected
        await page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange')); EA.setFocus(document.getElementById('heroPlay'))")
        await page.keyboard.press('Enter')
        await page.wait_for_function("EA.state.view==='player'")
        await page.clock.fast_forward(19000)
        assert await page.locator('#heroTitle').inner_text() == selected
        await page.keyboard.press('Escape')
        await page.wait_for_function("EA.state.view!=='player'")
        await page.evaluate("EA.showTab('browse',true); window.holdSpot=true; EA.showTab('discover',true)")
        await page.wait_for_function("heldSpot.length>0")
        prior_opening = await page.locator('#heroTitle').inner_text()
        await page.evaluate("EA.showTab('browse',true); window.holdSpot=false; EA.showTab('discover',true)")
        await page.wait_for_function("document.querySelector('#hero .spot-layer[data-on]')")
        assert await page.locator('#heroTitle').inner_text() != prior_opening
        await page.evaluate("window.currentTitle=EA.state.hero[EA.state.heroIdx].title;window.art=document.querySelector('#hero .spot-layer[data-on]').style.backgroundImage; heldSpot.forEach(fn=>fn && fn())")
        assert await page.evaluate("document.querySelector('#hero .spot-layer[data-on]').style.backgroundImage===art && document.getElementById('heroTitle').textContent===currentTitle")
        await page.emulate_media(reduced_motion='reduce')
        assert await page.locator('#heroBg').evaluate("e=>getComputedStyle(e).transitionDuration") == '0s'
        assert not errors, errors
        print('First source, varied openings, unique rotation cycle, preload, focus, pause during scroll/Details/playback/IME/hidden, stale-image cancellation and reduced motion passed.')
        await page.close()
        for arrive_in_time in (True,False):
            anime_gate = asyncio.Event()
            late = await browser.new_page(viewport={'width':1600,'height':900}, user_agent='SMART-TV Tizen Chrome/130')
            late.on('pageerror', lambda e: errors.append(str(e)))
            await late.route('**/*',serve)
            await late.add_init_script("localStorage.setItem('ea_notice_off','true')")
            await late.clock.install()
            await late.goto((PUBLIC/'index.html').as_uri()+'?nointro=1',wait_until='domcontentloaded')
            await late.wait_for_function("document.querySelectorAll('#rows .catalog-row').length===2")
            if not arrive_in_time:
                await late.clock.run_for(450)
                await late.wait_for_function("EA.state.hero.length>0")
                assert (await late.locator('#heroTitle').inner_text()).startswith(('movie ','tv '))
            anime_gate.set()
            await late.wait_for_function("new Set(EA.state.hero.map(a=>a.kind)).size===2 && document.querySelector('#hero .spot-layer[data-on]')")
            if arrive_in_time: assert await late.locator('#heroTitle').inner_text() == 'One Piece'
            assert await late.evaluate("new Set(EA.state.hero.slice(0,2).map(a=>a.kind)).size===2 && EA.state.hero.every(a=>a.kind==='movie' || a.kind==='anime')")
            assert await late.evaluate("EA.state.hero.some(a=>a.title==='One Piece')")
            if arrive_in_time:
                await late.evaluate("""()=>{EA.showTab('browse',true);EA.previewHero=(a,h)=>{window.previewHooks=h;return true;};
                  EA.stopPreview=(reason,scope)=>{window.stoppedScope=scope;window.stops=(window.stops||0)+1;};EA.showTab('discover',true);EA.setFocus(document.getElementById('heroPlay'));}""")
                await late.wait_for_function('window.previewHooks && previewHooks.current()')
                name=await late.locator('#heroTitle').inner_text()
                await late.evaluate('previewHooks.onPlaying()')
                await late.clock.fast_forward(30000)
                assert await late.locator('#heroTitle').inner_text()==name
                await late.evaluate('previewHooks.onDone(true)')
                await late.wait_for_function("document.getElementById('heroTitle').textContent!=="+repr(name))
                await late.evaluate("previewHooks.onPlaying(); window.stalePreview=previewHooks")
                await late.keyboard.press('ArrowLeft')
                assert await late.evaluate("TVDrawer.isOpen() && !stalePreview.current() && stoppedScope==='home'")
                await late.keyboard.press('ArrowRight')
                await late.evaluate("""()=>{previewHooks.onPlaying();window.beforeStops=stops;window.profileHooks=previewHooks;
                  const overlay=document.createElement('div');overlay.id='start';document.body.appendChild(overlay);}""")
                await late.clock.run_for(80)
                assert await late.evaluate("stops>beforeStops && !profileHooks.current()")
                await late.evaluate("document.getElementById('start').remove()")
                await late.clock.run_for(80)
                assert await late.evaluate("previewHooks!==profileHooks && previewHooks.current()")
            await late.close()
        assert not errors,errors
        print('Late anime within/beyond grace period, anime/film interleaving, known popular anime and confirmed-preview rotation lock passed.')
        await browser.close()
        cold_test = True
        openings, kinds = [], []
        with tempfile.TemporaryDirectory() as profile:
            for i in range(6):
                cold = await pw.chromium.launch_persistent_context(profile, viewport={'width':1600,'height':900}, user_agent='SMART-TV Tizen Chrome/130')
                p = cold.pages[0]
                await p.route('**/*',serve)
                await p.add_init_script("localStorage.setItem('ea_notice_off','true')")
                await p.goto((PUBLIC/'index.html').as_uri()+'?nointro=1',wait_until='domcontentloaded')
                await p.wait_for_function("window.EA && EA.state.hero.some(a=>a.kind==='anime') && EA.state.hero.some(a=>a.kind==='movie')")
                title,kind,recent=await p.evaluate("""()=>[EA.state.hero[0].title, EA.state.hero[0].kind,JSON.parse(localStorage.getItem('ea_spotlight_recent'))]""")
                assert len(recent)==i+1 and title not in openings,(openings,title,recent)
                openings.append(title);kinds.append(kind)
                await cold.close()
        assert kinds==['anime','movie']*3,kinds
        assert any(n not in ['One Piece','anime 1','movie 0','movie 1'] for n in openings)
        print('Six cold Chromium launches using one disk profile chose six distinct openings and alternated anime and films:',openings)


if __name__ == '__main__':
    asyncio.run(run())
