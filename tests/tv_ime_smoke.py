"""Simulate the physical U8000F UA, native IME events, and keyboard-sized viewport."""
import os
import threading
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC


SAMSUNG_UA = ("Mozilla/5.0 (SMART-TV; LINUX; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) "
              "130.0.6723.116/10.0 TV Safari/537.36")


def run(page, server):
    page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1"
               else route.abort())
    page.add_init_script("""localStorage.setItem('ea_notice_off','true'); localStorage.setItem('ea_tour_done','true');""")
    page.goto("http://127.0.0.1:%d/index.html?nointro=1" % server.server_port, wait_until="domcontentloaded")
    page.wait_for_function("window.EA && EA.state.focusEl")
    page.locator('#drawerToggle').click()
    page.keyboard.press('ArrowDown')
    page.keyboard.press("Enter")
    field = page.locator("#searchInput")

    def focused():
        return field.evaluate("e => document.activeElement === e && EA.state.focusEl === e")

    def geometry():
        return field.evaluate("""e => { const r=e.getBoundingClientRect();
            return [getComputedStyle(document.documentElement).fontSize, r.left, r.top, r.width, r.height]; }""")

    def resize(width, height):
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")

    assert focused(), "A single remote OK must give the text box native focus"
    field.fill("Signal")
    initial = geometry()
    assert initial[0] == "20px"
    resize(1920, 650)
    assert focused() and geometry() == initial and initial[2] + initial[4] < 650
    page.keyboard.press("ArrowDown")
    assert focused() and field.input_value() == "Signal"
    page.evaluate("EA_key(65385)")
    assert not focused() and page.evaluate("EA.state.tab") == "search"
    assert geometry() == initial and field.input_value() == "Signal"
    page.evaluate("""var back = new Event('tizenhwkey'); back.keyName='back'; document.dispatchEvent(back)""")
    assert page.evaluate("EA.state.tab") == "search"
    resize(1920, 1080)
    page.locator('#drawerToggle').click()
    page.locator('.tab[data-tab="list"]').click()
    page.locator('#drawerToggle').click()
    page.locator('.tab[data-tab="search"]').click()
    assert focused() and field.input_value() == "Signal", "One pointer activation must reopen the IME"
    resize(1920, 650)
    page.evaluate("EA_key(65376)")
    page.wait_for_function("EA.state.focusEl && EA.state.focusEl.__anime")
    assert not focused() and page.evaluate("EA.state.tab") == "search"
    assert field.input_value() == "Signal"
    resize(1920, 1080)
    page.locator('#drawerToggle').click()
    page.locator('.tab[data-tab="search"]').click()
    assert focused()
    resize(1280, 720)
    new_scale = float(geometry()[0].removesuffix("px"))
    assert 13.3 <= new_scale <= 13.4 and focused()
    resize(1280, 460)
    assert float(geometry()[0].removesuffix("px")) == new_scale
    page.evaluate("""var back = new Event('tizenhwkey'); back.keyName='back'; EA.state.lastBack=0;
        document.dispatchEvent(back)""")
    assert not focused() and page.evaluate("EA.state.tab") == "search"
    print("Single OK/click, stable 1920×1080 → 1920×650 control geometry, text, Done/Back and actual width resize passed")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Catalog, directory=str(PUBLIC)))
    server.counts = Counter()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080}, user_agent=SAMSUNG_UA)
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            run(page, server)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
