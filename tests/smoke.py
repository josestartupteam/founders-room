"""Smoke test: loads the real app with Firebase replaced by in-memory stubs and clicks through it.

Usage (needs Python Playwright and Chrome):  python3 tests/smoke.py [path-to-chrome]
Exits non-zero on any page error, CSP violation, or failed check.
"""
import asyncio
import http.server
import pathlib
import sys
import threading
from functools import partial

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUBS = ROOT / "tests" / "stubs"
CHROME = sys.argv[1] if len(sys.argv) > 1 else "/usr/bin/google-chrome"
ROUTES = ["home", "ideas", "problem-p1", "problem-p3", "talks", "meetings", "tasks", "log",
          "lessons", "map", "glossary", "library", "news", "lesson-l0", "lesson-l3", "lesson-l5", "lesson-l45", "lesson-l6", "lesson-l7", "lesson-l8", "lesson-b1", "lesson-b2", "lesson-b3", "problems", "research"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = partial(QuietHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


async def main():
    srv = serve()
    base = f"http://127.0.0.1:{srv.server_port}/index.html"
    failures, errors = [], []

    def check(ok, msg):
        if not ok:
            failures.append(msg)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME)
        for vp in ({"width": 1280, "height": 900}, {"width": 390, "height": 844}):
            page = await browser.new_page(viewport=vp, accept_downloads=True)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" else None)
            page.on("dialog", lambda d: errors.append(f"dialog opened: {d.message}"))

            async def stub(route):
                name = route.request.url.rsplit("/", 1)[-1].split("?")[0]
                await route.fulfill(path=str(STUBS / name), content_type="text/javascript")
            await page.route("https://www.gstatic.com/**", stub)
            await page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(body="", content_type="text/css"))
            await page.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(path=str(STUBS / r.request.url.rsplit("/", 1)[-1].split("?")[0]), content_type="application/json"))

            for h in ROUTES:
                await page.goto(f"{base}#{h}")
                await page.wait_for_timeout(250)
                title = await page.evaluate("document.querySelector('#view h1') && document.querySelector('#view h1').textContent")
                check(bool(title), f"{vp['width']} #{h}: no heading")
                nav = await page.evaluate("document.querySelectorAll('#btabs a').length")
                check(nav == 5, f"#{h}: expected 5 nav items, got {nav}")

            # news: digest and feed render, untrusted text stays text, javascript: links never become links
            await page.goto(f"{base}#news"); await page.wait_for_timeout(400)
            n_rows = await page.evaluate("document.querySelectorAll('.feed-row').length")
            check(n_rows == 2, f"news: expected 2 feed rows, got {n_rows}")
            check(await page.evaluate("document.querySelectorAll('.news-item').length") == 1, "news: digest item missing")
            check(await page.evaluate("!document.querySelector('#view img')"), "news: <img> from feed was rendered as HTML")
            check(await page.evaluate("![...document.querySelectorAll('#view a')].some(a => a.href.startsWith('javascript'))"), "news: javascript: URL rendered as link")
            await page.click('[data-filter="news"][data-v="il"]'); await page.wait_for_timeout(150)
            check(await page.evaluate("document.querySelectorAll('.feed-row').length") == 1, "news: Israel filter wrong")

            # XSS fixture must render as text, unsafe URL must not become a link
            await page.goto(f"{base}#problem-p3"); await page.wait_for_timeout(200)
            check(await page.evaluate("!document.querySelector('#view img')"), "XSS: <img> from data was rendered as HTML")
            await page.goto(f"{base}#problem-p1"); await page.wait_for_timeout(200)
            check(await page.evaluate("![...document.querySelectorAll('#view a')].some(a => a.href.startsWith('javascript'))"), "javascript: URL rendered as link")

            # research form opened from a problem page is pre-linked to that problem
            await page.click('[data-add="research"]'); await page.wait_for_timeout(150)
            check(await page.evaluate("document.getElementById('f-problemId').value") == "p1", "research form not prefilled")
            await page.click('[data-close]')

            # status move writes to the store
            await page.click('[data-status="p1"][data-v="short"]'); await page.wait_for_timeout(150)
            writes = await page.evaluate("window.__writes.filter(w => w.col === 'problems' && w.id === 'p1')")
            check(writes and writes[-1]["data"]["status"] == "short" and "id" not in writes[-1]["data"], "status move not saved correctly")

            # sealed rating: p1 rated by everyone, so partners' and Claude's scores are shown, Claude's apart
            await page.goto(f"{base}#problem-p1"); await page.wait_for_timeout(250)
            check(await page.evaluate("!!document.querySelector('.claude-score')"), "p1: Claude's score not shown after all three rated")
            # the average is the founders' only (with Claude's 1s it would be 2.9)
            check(await page.evaluate("document.querySelector('#view .score-badge .big').textContent") == "3.6", "p1: average includes Claude or is wrong")
            check(await page.evaluate("document.querySelector('.crit').textContent.includes('✎')"), "p1: edited rating not marked")
            check(await page.evaluate("window.__writes.some(w => w.op === 'set' && w.col === 'rated' && w.id === 'p1__Jose')"), "legacy rating: missing marker not written")
            # p2: only Matan rated. Jose sees that he rated, but not his score, and does not even ask for it
            await page.goto(f"{base}#problem-p2"); await page.wait_for_timeout(250)
            check(await page.evaluate("!document.querySelector('#view .crit') && document.querySelector('#view').textContent.includes('Matan כבר דירג')"), "p2: sealed state wrong")
            check(await page.evaluate("!(window.__docWatches || []).includes('scores/p2__Matan')"), "p2: partner's sealed score was requested")
            # rate p2: score and marker go in one batch, createdAt is set, then partners' scores open
            await page.click('[data-score="p2"]'); await page.wait_for_timeout(150)
            for k in range(7):
                await page.click(f'#m-form .scale >> nth={k} >> button[data-v="4"]')
            await page.click('#m-form button[type=submit]'); await page.wait_for_timeout(300)
            sw = await page.evaluate("window.__writes.filter(w => w.op === 'set' && w.id === 'p2__Jose')")
            check(sorted(w["col"] for w in sw) == ["rated", "scores"], "p2: score and marker not both written")
            check(any(w["col"] == "scores" and w["data"].get("createdAt") and w["data"]["pain"] == 4 for w in sw), "p2: score saved wrong")
            check(await page.evaluate("(window.__docWatches || []).includes('scores/p2__Matan')"), "p2: partner's score not opened after rating")
            check(await page.evaluate("!!document.querySelector('#view .crit')"), "p2: scores table not shown after rating")
            check(await page.evaluate("!document.querySelector('.claude-score') && document.querySelector('#view').textContent.includes('Claude עוד לא דירג')"), "p2: Claude state wrong")

            # two-step delete removes the problem and every rating of it in one batch
            await page.goto(f"{base}#problem-p1"); await page.wait_for_timeout(200)
            await page.click('[data-del="problems"][data-id="p1"]'); await page.click('[data-del="problems"][data-id="p1"]')
            await page.wait_for_timeout(200)
            check(await page.evaluate("window.__writes.some(w => w.op === 'delete' && w.id === 'p1')"), "delete did not run")
            check(await page.evaluate("['scores', 'rated'].every(c => window.__writes.some(w => w.op === 'delete' && w.col === c && w.id === 'p1__Claude'))"), "delete left ratings behind")

            # quiz answer + in-chapter check
            await page.goto(f"{base}#lesson-l3"); await page.wait_for_timeout(250)
            await page.click("[data-ck]"); await page.click("[data-qa]"); await page.wait_for_timeout(150)
            explained = await page.evaluate("document.querySelectorAll('.explain').length")
            check(explained >= 2, f"check/quiz answers not revealed (explanations shown: {explained})")

            # identity comes from the account, not from a picker
            await page.goto(f"{base}#home"); await page.wait_for_timeout(250)
            check(await page.evaluate("document.querySelector('[data-who]').textContent.includes('Jose')"), "signed-in name not shown")
            check(await page.evaluate("!document.querySelector('[data-me]')"), "manual who-am-I picker still present")

            # backup download
            await page.goto(f"{base}#home"); await page.wait_for_timeout(250)
            async with page.expect_download() as dl:
                await page.click('[data-act="backup"]')
            d = await dl.value
            check(d.suggested_filename.startswith("founders-room-backup-"), "backup filename wrong")
            await page.close()

            # the Claude account: ideas only, can add problems and rate them, no status moves or deletes
            page = await browser.new_page(viewport=vp)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" else None)
            await page.route("https://www.gstatic.com/**", stub)
            await page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(body="", content_type="text/css"))
            await page.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(path=str(STUBS / r.request.url.rsplit("/", 1)[-1].split("?")[0]), content_type="application/json"))
            await page.add_init_script("window.__uid = 'claude-user'")
            await page.goto(f"{base}#tasks"); await page.wait_for_timeout(300)
            check(await page.evaluate("location.hash === '#tasks' && document.querySelector('#view h1').textContent === 'רעיונות'"), "claude: not limited to ideas")
            check(await page.evaluate("document.querySelectorAll('#btabs a').length") == 1, "claude: expected 1 nav item")
            await page.goto(f"{base}#problem-p1"); await page.wait_for_timeout(250)
            check(await page.evaluate("!document.querySelector('[data-status],[data-del],[data-add]')"), "claude: founder actions shown on problem page")
            check(await page.evaluate("!!document.querySelector('.crit')"), "claude: own rating not shown")
            check(await page.evaluate("!(window.__docWatches || []).some(w => w.startsWith('scores/'))"), "claude: asked for other raters' scores")
            await page.goto(f"{base}#problem-p3"); await page.wait_for_timeout(250)
            await page.click('[data-score="p3"]'); await page.wait_for_timeout(150)
            for k in range(7):
                await page.click(f'#m-form .scale >> nth={k} >> button[data-v="2"]')
            await page.click('#m-form button[type=submit]'); await page.wait_for_timeout(300)
            cw = await page.evaluate("window.__writes.filter(w => w.op === 'set' && w.id === 'p3__Claude')")
            check(sorted(w["col"] for w in cw) == ["rated", "scores"], "claude: rating not saved with its marker")
            await page.goto(f"{base}#ideas"); await page.wait_for_timeout(250)
            # the header button is hidden on phones, where the floating + button adds a problem
            await page.click('[data-add="problems"]:visible, #fab:visible'); await page.fill('#f-title', 'בעיה ממחקר'); await page.click('#m-form button[type=submit]')
            await page.wait_for_timeout(200)
            w = await page.evaluate("window.__writes.filter(w => w.col === 'problems' && w.op === 'set').pop()")
            check(w and w["data"]["createdBy"] == "Claude" and w["data"]["status"] == "inbox", "claude: new problem not marked as Claude's")
            await page.close()

            # an account that is not a member (or has an unknown role) gets no data
            for uid in ("stranger", "bad-role"):
                page = await browser.new_page(viewport=vp)
                page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
                await page.route("https://www.gstatic.com/**", stub)
                await page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(body="", content_type="text/css"))
                await page.route("https://raw.githubusercontent.com/**", lambda r: r.fulfill(path=str(STUBS / r.request.url.rsplit("/", 1)[-1].split("?")[0]), content_type="application/json"))
                await page.add_init_script(f"window.__uid = '{uid}'")
                await page.goto(f"{base}#ideas"); await page.wait_for_timeout(300)
                check(await page.evaluate("document.querySelector('#view h1').textContent === 'אין גישה עם החשבון הזה'"), f"{uid}: not shown the no-access screen")
                await page.close()
        await browser.close()
    srv.shutdown()
    for e in errors:
        print("ERROR", e)
    for f in failures:
        print("FAIL", f)
    print("OK" if not errors and not failures else f"{len(errors)} errors, {len(failures)} failures")
    sys.exit(1 if errors or failures else 0)


asyncio.run(main())
