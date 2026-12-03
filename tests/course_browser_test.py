"""Exercise every released investigation at desktop and narrow phone widths.
Actual WASM and worker execution, edited inputs, feedback, native import and
offline navigation are verified. This is automated functional evidence only.
"""
import functools
import http.server
import json
import os
import pathlib
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

BASE=pathlib.Path(__file__).resolve().parents[1]
OUT=BASE/"test-results"
OUT.mkdir(exist_ok=True)
PART_END={7,15,24,33,42,51,58,65,73,82,90}
SCREENSHOTS={7,15,24,27,33,42,51,58,61,65,73,82,90}
MANIFEST=json.loads((BASE/"site/manifest.json").read_text())
CASES=json.loads(subprocess.check_output(["node","--input-type=module","-e", """
import {investigations} from './site/assets/investigations/index.mjs';
import {runModel} from './site/assets/investigations/common.mjs';
console.log(JSON.stringify(investigations.map(s=>{const a=s.input.initial,b=a===s.input.max?s.input.min:s.input.max;
  return {id:s.id,a,b,rows:runModel(s,a),edited:runModel(s,b),prediction:s.prediction,correct:s.transfer.options[0].feedback,wrong:s.transfer.options[1].feedback,native:s.native?.kind??null}
})));
"""],cwd=BASE,text=True))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def check(browser,url,width,height):
    context=browser.new_context(viewport={"width":width,"height":height},reduced_motion="reduce",accept_downloads=True)
    page=context.new_page();errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url+"#/contents")
    expect(page.locator(".chapter-list li")).to_have_count(90)
    for case in CASES:
        id=case["id"]
        page.goto(url+f"#/chapter/{id}")
        expect(page.locator("#model-run")).to_be_visible()
        expect(page.locator("#model-input")).to_have_value(str(case["a"]))
        if id in PART_END or id>=83:
            page.locator("#incident-hypotheses").fill("Automated test: compare changed demand versus reduced stage capacity.")
        if id==90:
            expect(page.locator("#model-run")).to_be_disabled()
            page.locator('input[name="capstoneProbe"][value="total"]').check()
            page.locator("#capstone-probe").click()
            expect(page.locator("#capstone-feedback")).to_contain_text("does not localize")
            page.locator('input[name="capstoneProbe"][value="stage"]').check()
            page.locator("#capstone-probe").click()
            expect(page.locator("#model-run")).to_be_enabled()
        r,c=case["prediction"]["row"],case["prediction"]["col"]
        page.locator("#model-predict").fill(str(case["rows"][r][c]))
        page.locator("#model-run").click()
        expect(page.locator("#model-output")).to_be_visible()
        expect(page.locator("#model-table-rows tr")).to_have_count(len(case["rows"]))
        expect(page.locator("#model-insight")).to_contain_text(str(case["rows"][r][c]))
        page.locator("#check-prediction-model").click()
        expect(page.locator("#prediction-model-feedback")).to_contain_text("Correct")
        if len(case["rows"])>1:
            page.locator("#model-next").click()
            expect(page.locator("#model-row-status")).to_contain_text("Row 2/")
            page.locator("#model-prev").click()
        page.locator("#model-input").fill(str(case["b"]))
        page.locator("#model-run").click()
        expect(page.locator("#model-output")).to_be_visible()
        expected=case["edited"][r][c]
        expect(page.locator("#model-insight")).to_contain_text(str(expected))
        if id in SCREENSHOTS:
            page.locator("#experiment").screenshot(path=OUT/f"chapter-{id}-{width}.png")
        page.locator('input[name="model-transfer"][value="1"]').check()
        page.locator("#model-check-transfer").click()
        expect(page.locator("#model-transfer-feedback")).to_have_text(case["wrong"])
        page.locator('input[name="model-transfer"][value="0"]').check()
        page.locator("#model-check-transfer").click()
        expect(page.locator("#model-transfer-feedback")).to_have_text(case["correct"])
        if id in PART_END or id>=83:
            page.locator("#incident-notes").fill("Automated test only: compare the two hypotheses against the selected evidence and verify the controlled intervention.")
        if id!=90:
            page.locator("#model-complete").click()
            expect(page.locator("#model-completion-feedback")).to_contain_text("Chapter complete")
        if case["native"]:
            page.locator("#probe-load").click()
            expect(page.locator("#probe-view")).to_be_visible()
            expect(page.locator("#probe-kind")).to_contain_text("Archived Linux")
            page.locator("#probe-repetition").select_option("2")
            if id==59:
                page.locator(".extension-panel > summary").click()
                page.locator("#extension-load").click()
                expect(page.locator("#extension-view")).to_be_visible()
                expect(page.locator("#extension-results")).to_contain_text("vmstat")
            if id==90:
                expect(page.locator("#probe-requests")).to_be_visible()
                for file,target,rep in [("pipeline.json",2,2),("pipeline-1ms.json",1,1)]:
                    page.locator("#probe-archive-choice").select_option("captures/probes/"+file)
                    page.locator("#probe-load").click()
                    expect(page.locator("#probe-view")).to_be_visible()
                    expect(page.locator("#probe-meta")).to_contain_text(f"{target} output service ms")
                    page.locator("#probe-repetition").select_option(str(rep))
                    raw=json.loads((BASE/"site/captures/probes"/file).read_text())["raw_samples"][rep-1]["metrics"]
                    stage="worker" if raw["max_worker_wait_ns"]>raw["max_output_wait_ns"] else "output" if raw["max_worker_wait_ns"]<raw["max_output_wait_ns"] else "equal"
                    page.locator("#capstone-max-wait").fill(str(raw["max_output_wait_ns"]))
                    page.locator(f'input[name="capstone-stage"][value="{stage}"]').check()
                    page.locator("#capstone-native-check").click()
                    expect(page.locator("#capstone-native-feedback")).to_contain_text("Correct")
                page.locator("#model-complete").click()
                expect(page.locator("#model-completion-feedback")).to_contain_text("Chapter complete")
            if id in (17,31,43,52,59,74,90):
                page.locator("#native").screenshot(path=OUT/f"native-chapter-{id}-{width}.png")
        assert page.evaluate("document.documentElement.scrollWidth===innerWidth"),f"Chapter {id} overflowing at width {width}"
        if id%10==0: print(f"{width}: chapters through {id}",flush=True)
    page.goto(url+"#/contents")
    expect(page.locator(".chapter-list li").filter(has_text="Complete")).to_have_count(89)
    # Resume edited value and recorded native repetition after navigation.
    page.goto(url+"#/chapter/17")
    expect(page.locator("#model-input")).to_have_value(str(CASES[15]["b"]))
    expect(page.locator("#probe-view")).to_be_visible()
    expect(page.locator("#probe-repetition")).to_have_value("2")
    wrong=(BASE/"site/captures/probes/storage.json").read_bytes()
    page.locator("#probe-import").set_input_files({"name":"wrong.json","mimeType":"application/json","buffer":wrong})
    expect(page.locator("#probe-status")).to_contain_text("wrong probe")
    local=json.loads((BASE/"site/captures/probes/cpu.json").read_text());local["kind"]="local-native"
    page.locator("#probe-import").set_input_files({"name":"local.json","mimeType":"application/json","buffer":json.dumps(local).encode()})
    expect(page.locator("#probe-kind")).to_contain_text("Local import")
    page.goto(url+"#/chapter/90")
    page.locator("#model-run").click()
    expect(page.locator("#model-output")).to_be_visible()
    with page.expect_download() as download:
        page.locator("#download-model").click()
    assert download.value.suggested_filename=="model-chapter-90.json"
    page.locator("#offline").click()
    expect(page.locator("#offline-status")).to_contain_text("Offline download complete",timeout=40000)
    context.set_offline(True);page.reload()
    expect(page.locator("#model-run")).to_be_enabled()
    page.locator("#model-run").click()
    expect(page.locator("#model-output")).to_be_visible()
    page.goto(url+"#/chapter/31")
    page.locator("#model-run").click()
    expect(page.locator("#model-output")).to_be_visible()
    expect(page.locator("#probe-view")).to_be_visible()
    page.locator("#model-reset").click()
    expect(page.locator("#model-input")).to_have_value(str(CASES[29]["a"]))
    page.goto(url+"#/contents")
    expect(page.locator(".chapter-list li").filter(has_text="Complete")).to_have_count(88)
    assert not errors,errors
    context.close()
    print(f"{width}x{height}: all 89 additional lessons run, edited and assessed; native archives, state, offline, reset passed",flush=True)

def main():
    with tempfile.TemporaryDirectory(prefix="spl-course-browser-") as root:
        pathlib.Path(root,"systems-performance-lab").symlink_to(BASE/"site",target_is_directory=True)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=root))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                executable=os.getenv("CHROMIUM_BINARY")
                b=p.chromium.launch(**({"executable_path":executable} if executable else {}))
                for width,height in [(1440,1000),(390,844)]:check(b,f"http://127.0.0.1:{server.server_port}/systems-performance-lab/",width,height)
                b.close()
        finally:server.shutdown()
if __name__=="__main__":main()
