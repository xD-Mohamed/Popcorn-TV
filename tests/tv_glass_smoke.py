"""Offline SVG optics regression. Run with Python, Playwright and Chromium."""
import os
import threading
from collections import Counter
from functools import partial
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from tv_search_smoke import Catalog, PUBLIC


def inspect(page):
    page.wait_for_function("""['heroInfo'].every(id =>
        document.getElementById(id).hasAttribute('data-lg-refract'))""")
    surfaces = page.evaluate("""['heroInfo'].map(id => {
        const node = document.getElementById(id), value = node.style.getPropertyValue('--lg-refraction');
        const graph = document.getElementById(value.slice(5,-1));
        return [getComputedStyle(node).backdropFilter, graph.querySelectorAll('feDisplacementMap').length,
            graph.querySelector('feImage').getAttribute('href').startsWith('data:image/png')];
    })""")
    assert all("lg-refract-" in css and "blur(" in css and image for css, _, image in surfaces)
    assert [passes for _, passes, _ in surfaces] == [1]
    assert page.locator('#tabs[data-lg-refract], #nav[data-lg-refract]').count() == 0


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Catalog, directory=str(PUBLIC)))
    server.counts = Counter()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
            page = browser.new_page(viewport={"width": 1920, "height": 1080}, user_agent=(
                "Mozilla/5.0 (SMART-TV; LINUX; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) "
                "130.0.6723.116/10.0 TV Safari/537.36"))
            page.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).hostname == "127.0.0.1"
                       else route.abort())
            page.add_init_script("""localStorage.setItem('ea_notice_off','true');
                localStorage.setItem('ea_tour_done','true');""")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto("http://127.0.0.1:%d/index.html?nointro=1" % server.server_port, wait_until="domcontentloaded")
            page.wait_for_function("window.EA && EA.state.view === 'discover'")
            inspect(page)
            original = page.locator("#heroInfo").evaluate("e=>e.style.getPropertyValue('--lg-refraction')")
            page.wait_for_timeout(300)
            assert original == page.locator("#heroInfo").evaluate("e=>e.style.getPropertyValue('--lg-refraction')")
            for i in range(6):
                page.set_viewport_size({"width": 1350 + 30 * i, "height": 760 + 10 * i})
                page.wait_for_timeout(260)
            page.wait_for_timeout(500)
            inspect(page)
            assert page.locator("svg[data-liquid-glass-defs] filter").count() <= 8
            page.evaluate("document.body.classList.add('lite')")
            page.wait_for_function("document.querySelectorAll('[data-lg-refract]').length === 0")
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("Upstream PNG maps, live SVG filters, stable dimensions, bounded resize cache and fallback passed")
