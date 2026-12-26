"""Verify production static and versioned photo routes using Chromium's decoder."""
import json, os, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

index = json.loads(Path("data/grid-photos/index.json").read_text())
urls = [f"/grid-photo/{i}/{v['sha'][:16]}" for i,v in index.items()]
urls.extend("/portraits/"+p.name for p in Path("public/portraits").glob("*.jpg"))
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    server = subprocess.Popen(["node","server.js"], stdout=subprocess.PIPE,
                              env=dict(os.environ,PORT="3790",DATA_DIR=tmp))
    try:
        assert b"listening" in server.stdout.readline()
        browser = pw.chromium.launch(executable_path=os.getenv("GRID_CHROME"))
        page = browser.new_page()
        page.goto("http://127.0.0.1:3790")
        assert page.request.get("http://127.0.0.1:3790"+urls[0]+"bad").status == 404
        for i in range(0,len(urls),16):
            assert page.evaluate("""async urls=>(await Promise.all(urls.map(async url=>{
              const im=new Image(); im.src=url; await im.decode()
              return im.naturalWidth>0 && im.naturalWidth<=300 && im.naturalHeight<=600
            }))).every(Boolean)""",urls[i:i+16])
        print("Chromium decoded",len(urls),"local images")
        browser.close()
    finally:
        server.terminate()
        server.wait()
