"""End-to-end checks under a real project subpath, using Chromium via Playwright.
Set CHROMIUM_BINARY to use a system Chromium; otherwise use Playwright's binary.
"""
import functools
import http.server
import json
import os
import pathlib
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

BASE = pathlib.Path(__file__).resolve().parents[1]
OUT = BASE / "test-results"
OUT.mkdir(exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def check(browser, url, width, height):
    context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    expect(page.get_by_role("heading", name="Find where the time goes.")).to_be_visible()
    expect(page.get_by_role("link", name="All labs and courses")).to_have_attribute("href", "https://snowch.github.io/labs/")
    page.screenshot(path=OUT / f"home-{width}.png", full_page=True)
    page.locator("#theme").select_option("dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(page.locator("body")).to_have_css("background-color", "rgb(16, 36, 33)")
    page.reload()
    expect(page.locator("#theme")).to_have_value("dark")
    expect(page.get_by_role("heading", name="Find where the time goes.")).to_be_visible()
    page.screenshot(path=OUT / f"home-dark-{width}.png", full_page=True)
    # Explicit light overrides a dark system preference; System follows it.
    page.emulate_media(color_scheme="dark", reduced_motion="reduce")
    page.locator("#theme").select_option("light")
    expect(page.locator("body")).to_have_css("background-color", "rgb(245, 250, 248)")
    page.locator("#theme").select_option("system")
    expect(page.locator("body")).to_have_css("background-color", "rgb(16, 36, 33)")
    page.emulate_media(color_scheme="light", reduced_motion="reduce")
    expect(page.locator("body")).to_have_css("background-color", "rgb(245, 250, 248)")
    assert page.evaluate("async () => { await document.fonts.load('17px IBM Plex Sans'); return [...document.fonts].some(f => f.family.includes('IBM Plex Sans') && f.status === 'loaded'); }")
    page.get_by_role("link", name="View contents").click()
    expect(page.locator(".chapter-list li")).to_have_count(90)
    expect(page.get_by_role("link", name="Capstone incident")).to_be_visible()
    page.get_by_role("link", name="Capstone incident").click()
    expect(page.get_by_role("heading", name="Can you defend a fix for a hidden change?")).to_be_visible()
    expect(page.locator("#model-run")).to_be_disabled()
    page.goto(url + "#/chapter/1/predict")
    expect(page.get_by_role("heading", name="Three arrivals. One worker.")).to_be_visible()
    # Skip link navigation does not reset the hash route.
    page.locator(".skip").focus()
    page.keyboard.press("Enter")
    assert page.evaluate("document.activeElement.id") == "main"
    page.locator("#prediction").fill("4")
    page.locator("#check-prediction").click()
    expect(page.locator("#prediction-feedback")).to_contain_text("Try tracking")
    page.locator("#prediction").fill("6")
    page.locator("#check-prediction").click()
    expect(page.locator("#prediction-feedback")).to_contain_text("Correct")
    context.route("**/queue.wasm", lambda route: route.fulfill(status=200, content_type="application/wasm", body=b"not wasm"))
    page.locator("#run").click()
    expect(page.locator("#run-status")).to_have_class("error")
    context.unroute("**/queue.wasm")
    page.locator("#run").click()
    expect(page.locator("#model-reason")).to_contain_text("R3: 6 − 2 = 2 waiting")
    expect(page.locator("#line-arrival")).to_have_class("code-line active")
    page.locator("#next").click()
    expect(page.locator("#event-status")).to_contain_text("R1 starts")
    expect(page.locator("#line-start")).to_have_class("code-line active")
    page.locator("#prev").click()
    expect(page.locator("#event-status")).to_contain_text("R1 arrives")
    page.locator("#service").fill("0")
    page.locator("#run").click()
    expect(page.locator("#run-status")).to_contain_text("whole service time")
    page.locator("#service").fill("1")
    page.locator("#run").click()
    expect(page.locator("#model-reason")).to_contain_text("R3: 3 − 2 = 0 waiting")
    page.locator("#experiment").screenshot(path=OUT / f"experiment-{width}.png")
    page.locator("#theme").select_option("dark")
    expect(page.locator("#model-reason")).to_contain_text("R3: 3 − 2 = 0 waiting")
    page.locator("#experiment").screenshot(path=OUT / f"experiment-dark-{width}.png")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Dark theme overflow"
    page.locator("#theme").select_option("system")
    for route in ("#/start", "#/chapter/1/experiment"):
        page.goto(url + route)
    expect(page.locator("#service")).to_have_value("1")
    page.locator("#run").click()
    expect(page.locator("#model-reason")).to_contain_text("R3: 3")
    # Assessment evidence remains hidden until the learner asks for boundaries.
    page.locator('input[name="observe"][value="finish"]').check()
    page.locator("#reveal").click()
    expect(page.locator("#transfer-evidence")).to_be_hidden()
    page.locator('input[name="observe"][value="all"]').check()
    page.locator("#reveal").click()
    expect(page.locator("#transfer-evidence")).to_be_visible()
    page.locator('input[name="diagnosis"][value="b"]').check()
    page.locator('input[name="nextMeasurement"][value="finish"]').check()
    page.locator("#check-transfer").click()
    expect(page.locator("#transfer-feedback")).to_contain_text("Recalculate")
    page.locator('input[name="diagnosis"][value="a"]').check()
    page.locator('input[name="nextMeasurement"][value="cpu"]').check()
    page.locator("#check-transfer").click()
    expect(page.locator("#transfer-feedback")).to_contain_text("Correct")
    page.locator("#import").set_input_files({"name": "bad.json", "mimeType": "application/json", "buffer": b'{"schema_version":99}'})
    expect(page.locator("#capture-status")).to_contain_text("unsupported schema version")
    page.locator("#load-archive").click()
    expect(page.locator("#capture-kind")).to_contain_text("Archived native capture")
    expect(page.locator("#native-table")).to_contain_text("Raw integer timestamps (ns)")
    page.locator("#archive-choice").select_option("captures/queue-linux-1ms.json")
    page.locator("#load-archive").click()
    expect(page.locator("#capture-meta")).to_contain_text("1 ms requested service")
    local = json.loads((BASE / "site/captures/queue-linux.json").read_text())
    local["kind"] = "local-native"
    page.locator("#import").set_input_files({"name":"local.json", "mimeType":"application/json", "buffer":json.dumps(local).encode()})
    expect(page.locator("#capture-kind")).to_contain_text("Imported native capture")
    page.locator("#repetition").select_option("2")
    row = local["raw_samples"][1]["rows"][2]
    page.locator("#native-answer").fill(str(row["start"]-row["arrival"]))
    dominant = "wait" if row["start"]-row["arrival"] > row["finish"]-row["start"] else "service" if row["start"]-row["arrival"] < row["finish"]-row["start"] else "equal"
    page.locator(f'input[name="nativeDominant"][value="{dominant}"]').check()
    page.locator('input[name="nativeObservation"][value="thread"]').check()
    page.locator("#native-reason").fill(f"Start {row['start']} minus arrival {row['arrival']} ns. Compare thread CPU time and elapsed execution.")
    page.locator("#check-native").click()
    expect(page.locator("#native-feedback")).to_contain_text("Correct:")
    page.locator("#mark-complete").click()
    expect(page.locator("#completion-feedback")).to_contain_text("Chapter 1 complete")
    page.locator("#native").screenshot(path=OUT / f"native-{width}.png")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Page has horizontal overflow"
    page.goto(url+"#/contents")
    expect(page.locator(".chapter-list li").first).to_contain_text("Complete")
    page.goto(url+"#/chapter/1/native")
    expect(page.locator("#capture-kind")).to_contain_text("Imported native capture")
    expect(page.locator("#repetition")).to_have_value("2")
    expect(page.locator("#native-feedback")).to_contain_text("Previously passed")
    # Explicit download and then full offline reload of the deep link.
    page.locator("#theme").select_option("dark")
    page.locator("#offline").click()
    expect(page.locator("#offline-status")).to_contain_text("Offline download complete", timeout=35000)
    context.set_offline(True)
    page.reload()
    expect(page.locator("#service")).to_have_value("1")
    expect(page.locator("#theme")).to_have_value("dark")
    expect(page.locator("body")).to_have_css("background-color", "rgb(16, 36, 33)")
    assert page.evaluate("async () => { await document.fonts.load('17px IBM Plex Sans'); await document.fonts.load('14px IBM Plex Mono'); return ['IBM Plex Sans', 'IBM Plex Mono'].every(name => [...document.fonts].some(f => f.family.includes(name) && f.status === 'loaded')); }"), "Fonts unavailable offline"

    page.locator("#run").click()
    expect(page.locator("#model-reason")).to_contain_text("R3: 3")
    page.locator("#load-archive").click()
    expect(page.locator("#capture-kind")).to_contain_text("Archived native capture")
    page.locator("#reset-lesson").click()
    expect(page.locator("#service")).to_have_value("2")
    expect(page.locator("#capture-view")).to_be_hidden()
    expect(page.locator("#theme")).to_have_value("dark")
    assert not errors, errors
    context.close()
    print(f"{width}x{height}: navigation, themes, self-hosted fonts, keyboard, edit/run/step, feedback, import, local state, offline, reset passed")

def check_upgrade(browser, url, site):
    context = browser.new_context()
    page = context.new_page()
    page.goto(url + "#/chapter/1")
    status = page.locator("#offline-status")
    page.locator("#offline").click()
    expect(status).to_contain_text("Offline download complete")

    # Reproduce the opening release's cache layout, which had no pointer.
    page.evaluate("caches.delete('systems-performance-lab-saved-release')")
    sw = site / "sw.js"
    version = json.loads((site / "asset-manifest.json").read_text())["version"]
    sw.write_text(sw.read_text().replace(version, "test-release-B"))
    entry = site / "index.html"
    entry.write_text(entry.read_text().replace("</head>", '<meta name="release-test" content="B"></head>'))
    page.evaluate("""async () => {
      const r = await navigator.serviceWorker.ready;
      const changed = new Promise(resolve => navigator.serviceWorker.addEventListener(
        'controllerchange', resolve, {once: true}));
      await r.update();
      await changed;
    }""")
    def check_saved(is_new):
        context.set_offline(True)
        page.reload()
        expect(page.locator("#service")).to_be_visible()
        assert bool(page.locator('meta[name="release-test"]').count()) == is_new
        page.locator("#run").click()
        expect(page.locator("#model-reason")).to_contain_text("R3:")
        context.set_offline(False)

    check_saved(False)
    asset = site / "NOTICE.md"
    backup = asset.read_bytes()
    asset.unlink()
    page.locator("#offline").click()
    expect(status).to_contain_text("failed", ignore_case=True)
    check_saved(False)
    asset.write_bytes(backup)
    page.locator("#offline").click()
    expect(status).to_contain_text("Offline download complete")
    check_saved(True)
    context.close()
    print("Two-version offline upgrade: prior lesson retained, failed refresh recovered, new release saved")


def main():
    with tempfile.TemporaryDirectory(prefix="spl-browser-") as root:
        site = pathlib.Path(root, "systems-performance-lab")
        shutil.copytree(BASE / "site", site)
        handler = functools.partial(QuietHandler, directory=root)
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as p:
                executable = os.getenv("CHROMIUM_BINARY")
                browser = p.chromium.launch(**({"executable_path": executable} if executable else {}))
                url = f"http://127.0.0.1:{server.server_port}/systems-performance-lab/"
                for width,height in ((1440,1000),(390,844)):
                    check(browser,url,width,height)
                check_upgrade(browser, url, site)
                browser.close()
        finally:
            server.shutdown()

if __name__ == "__main__":
    main()
