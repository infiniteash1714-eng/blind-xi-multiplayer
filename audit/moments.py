import tempfile,json,os,subprocess,pathlib
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
    for kind in ('goal','converted'):
        with tempfile.TemporaryDirectory() as d:
            env=dict(os.environ,DATA_DIR=d,PORT="3291")
            subprocess.run(["node","audit/moments.js",kind],env=env,check=True)
            token=json.loads(pathlib.Path(d,"rooms.json").read_text())["ABCDEF"]["players"][0]["secret"]
            server=subprocess.Popen(["node","server.js"],env=env,stdout=subprocess.PIPE)
            try:
                assert b'listening' in server.stdout.readline()
                page=browser.new_page(viewport={"width":360,"height":740},has_touch=True,reduced_motion="reduce")
                page.add_init_script("localStorage.setItem('blindxi.session',JSON.stringify("+json.dumps({"code":"ABCDEF","secret":token})+"))")
                page.goto("http://127.0.0.1:3291/?room=ABCDEF")
                page.wait_for_selector(".scoreline")
                before=page.evaluate("room.cup.match.id")
                page.reload()
                page.wait_for_selector(".scoreline")
                assert before==page.evaluate("room.cup.match.id")
                assert page.evaluate("kind=>room.cup.match.log.some(e=>e.type===kind)",kind)
                assert page.evaluate("new Set(room.cup.match.log.map(e=>e.i)).size===room.cup.match.log.length")
                print(kind,"restored")
                page.close()
            finally:
                server.terminate()
                server.wait()
