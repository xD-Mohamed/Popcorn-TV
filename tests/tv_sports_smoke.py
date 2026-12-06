"""Offline packaged Sports regression. Run: python tests/tv_sports_smoke.py.

Requires Playwright Chromium (or TV_TEST_BROWSER pointing at a Chrome executable).
All HTTPS requests are intercepted; no external channel or account is accessed.
"""
import io
import json
import os
import wave
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ENTRY = (Path(__file__).resolve().parents[1] / "public" / "index.html").as_uri() + "?nointro=1"
CHANNEL = "https://sports-fixture.example/player/1"
SLOW_CHANNEL = "https://sports-fixture.example/player/2"
TONE = "https://sports-fixture.example/tone.wav"
TOP_LINK = "https://sports-fixture.example/other-site"
MATCH = {"id": "fixture-match", "title": "North vs South", "category": "football",
         "sources": [{"source": "fixture", "id": "fixture-match"}]}


def open_match(page, requests, pending):
    audio = io.BytesIO()
    with wave.open(audio, "wb") as wav:
        wav.setparams((1, 1, 8000, 0, "NONE", "not compressed"))
        wav.writeframes((b"\x70" * 8 + b"\x90" * 8) * 2000)

    def reply(route):
        url = route.request.url
        requests.append(url)
        host, path = urlsplit(url).hostname, urlsplit(url).path
        if host == "streamcenter.st" and path.startswith("/api/matches/"):
            data = [MATCH]
        elif host == "streamcenter.st" and path.startswith("/api/stream/"):
            data = [{"streamNo": 1, "embedUrl": CHANNEL}, {"streamNo": 2, "embedUrl": SLOW_CHANNEL}]
        elif url == CHANNEL:
            route.fulfill(content_type="text/html", body="""<!doctype html>
                <style>body { margin: 150px 32px }</style>
                <audio id="tone" src="/tone.wav" muted loop></audio>
                <button onclick="tone.muted = false; tone.play().then(() => this.textContent = 'Unmuted')">Unmute</button>
                <a target="_top" href="/other-site">External link</a> <a target="_blank" href="about:blank">Popup</a>""")
            return
        elif url == SLOW_CHANNEL:
            # Intentionally pending: Back must dispose of the iframe mid-load.
            pending.append(route)
            return
        elif url == TONE:
            route.fulfill(content_type="audio/wav", body=audio.getvalue())
            return
        else:
            route.abort()
            return
        route.fulfill(content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(data))

    page.add_init_script("""
        if (location.protocol === 'file:' && window === window.top) {
            const prefs = {ea_onboard:true, ea_profile:'p1', ea_profiles:[{id:'p1', name:'Me', av:'ninja'}],
                ea_notice_off:true, ea_tour_done:true, ea_intro:false, ea_sp_src:'streamcenter'};
            Object.keys(prefs).forEach(k => localStorage.setItem(k, JSON.stringify(prefs[k])));
            const schedule = window.setTimeout, cancel = window.clearTimeout;
            const pending = window.sportsPlaybackTimers = new Set();
            window.setTimeout = function(callback, delay, ...args) {
                if (!window.EA || EA.state.view !== 'sportsplay' || !new Error().stack.includes('/sports.js:'))
                    return schedule(callback, delay, ...args);
                const timer = schedule(() => { pending.delete(timer); callback(...args); }, delay);
                pending.add(timer);
                return timer;
            };
            window.clearTimeout = function(timer) { pending.delete(timer); return cancel(timer); };
        }
    """)
    page.route("https://**/*", reply)
    page.goto(ENTRY, wait_until="domcontentloaded")
    page.wait_for_function("window.EA && EA.sports && !document.querySelector('#start:not(.out)')")
    page.evaluate("EA.showTab('sports')")
    page.locator("#spBody .sp-card").filter(has_text="North").click()
    return page.locator("#spSheet .sp-row").filter(has_text="Stream 1")


def run(page):
    requests, pending = [], []
    feed = open_match(page, requests, pending)
    with page.expect_request(lambda r: r.is_navigation_request() and r.url.startswith("https://")) as navigation:
        feed.click(no_wait_after=True)
    assert navigation.value.url == CHANNEL, f"Sports opened {navigation.value.url}, not the selected channel iframe"
    assert navigation.value.frame != page.main_frame, "Sports replaced the packaged document"
    assert page.url == ENTRY
    assert page.evaluate("EA.state.view") == "sportsplay"
    print("Packaged Sports opens the selected channel without navigating the Popcorn shell")
    iframe = page.frame_locator("#spFrame")
    assert iframe.locator("body").evaluate("() => document.featurePolicy.allowsFeature('autoplay')")
    assert "Unmute" in page.locator("#spHintBar").inner_text(), "the app explains how to turn on provider audio"
    iframe.get_by_role("button", name="Unmute", exact=True).click()
    iframe.get_by_role("button", name="Unmuted", exact=True).wait_for()
    assert iframe.locator("audio").evaluate("audio => !audio.muted && !audio.paused"), "the provider receives a real activation for audible media"
    page.keyboard.press("Escape")
    assert page.evaluate("EA.state.view") == "sportssheet", "Back must reach Popcorn after using the provider's controls"
    assert page.locator("#spFrame").count() == 0, "no provider browsing context survives Back"
    assert page.locator("#spSheet .sp-row.focused").inner_text().startswith("Stream 1")
    print("Back after a provider pointer click removes the iframe and restores the match feed")

    feed.click()
    iframe.get_by_role("link", name="External link").click()
    iframe.get_by_role("link", name="Popup").click()
    assert page.url == ENTRY and TOP_LINK not in requests, "a real provider click cannot replace the shell"
    assert len(page.context.pages) == 1, "the provider cannot open a popup"
    first_frame = page.locator("#spFrame").element_handle().content_frame()
    with page.expect_request(SLOW_CHANNEL):
        page.keyboard.press("ArrowRight")
    assert first_frame.is_detached(), "channel change tears down the old provider context"
    assert page.evaluate("sportsPlaybackTimers.size") == 2, "the pending load and toolbar timers are tracked"
    # Drive the native Return bridge installed by main.js, not just the Sports method.
    assert page.evaluate("""() => {
        EA.state.lastBack = 0;
        const event = new Event('tizenhwkey', {bubbles: true, cancelable: true});
        event.keyName = 'back';
        return !document.dispatchEvent(event);
    }""")
    page.keyboard.press("Escape")  # Some TVs echo a native key as a DOM key; it is one physical press.
    assert page.evaluate("EA.state.view === 'sportssheet' && sportsPlaybackTimers.size === 0")
    assert page.locator("#spFrame").count() == 0 and not page.locator("#spPlayer").is_visible()
    pending.pop().abort()  # Finish the intercepted request after checking its frame has gone.
    assert all(urlsplit(u).path != "/player.html" for u in requests), requests
    print("Packaged iframe blocks top navigation/popups; native Back cancels a pending channel and both timers")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("TV_TEST_BROWSER"))
        page = browser.new_page(viewport={"width": 1280, "height": 720}, user_agent="Mozilla/5.0 (SMART-TV; Linux; Tizen 8.0)")
        page.set_default_timeout(5000)
        run(page)
        browser.close()
