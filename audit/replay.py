"""Check host replay, same-room identity, long names and mobile rotation."""
import os
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as store, sync_playwright() as w:
    server = subprocess.Popen(["node","server.js"],env=dict(os.environ,PORT="3269",DATA_DIR=store),stdout=subprocess.PIPE)
    try:
        assert b"listening" in server.stdout.readline()
        browser=w.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=["--no-sandbox"])
        a,b=[browser.new_page(viewport={"width":360,"height":740},reduced_motion="reduce") for _ in range(2)]
        errors=[]
        for page in (a,b):
            page.set_default_timeout(12000)
            page.on("pageerror",lambda e:errors.append(str(e)))
        a.goto("http://127.0.0.1:3269")
        a.fill("#hostName","LongHostNameWithoutSpacesABC")
        a.click(".entry button")
        a.wait_for_selector(".invite-code")
        b.goto(a.url)
        b.fill("#joinName","SecondLongNameWithoutSpaces")
        b.locator(".entry button").last.click()
        a.wait_for_function("room.players.length===2")
        a.locator(".mode").nth(1).click()
        b.wait_for_function("room.options.mode==='higher'")
        b.click(".ready")
        a.click(".start-v2")
        a.wait_for_selector(".versus")
        identity=a.evaluate("[room.code,room.me,room.options]")
        a.set_viewport_size({"width":740,"height":360})
        a.keyboard.press("ArrowLeft")
        b.locator(".versus").last.click()
        a.wait_for_selector("text=Play Again")
        assert not b.get_by_text("Play Again").count()
        a.once("dialog",lambda d:d.accept())
        a.click("text=Play Again")
        for page in (a,b):
            page.wait_for_selector(".versus:enabled")
            assert page.evaluate("room.game.round===1 && !room.game.locked && document.documentElement.scrollWidth<=innerWidth")
        assert identity==a.evaluate("[room.code,room.me,room.options]")
        assert not errors,errors
        print("Replay and mobile rotation passed")
    finally:
        server.terminate()
        server.wait()
