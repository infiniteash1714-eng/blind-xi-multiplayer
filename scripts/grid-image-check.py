"""Exercise production portrait rendering with an actual Commons JPEG and delayed responses."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

async def check():
    photos = json.loads(Path('data/player-images.json').read_text(encoding='utf8'))
    blob = Path(sys.argv[1]).read_bytes()
    assert blob.startswith(b'\xff\xd8')
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv('GRID_CHROME'))
        p = await browser.new_page(viewport={'width':360,'height':740})
        await p.add_style_tag(path='public/grid.css')
        await p.add_script_tag(content='const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(\'"\',"&quot;");')
        await p.add_script_tag(path='public/portrait.js')
        await p.add_script_tag(path='public/grid.js')
        async def respond(route):
            await asyncio.sleep(0.8)
            if route.request.url == photos['3936']['url']:
                await route.fulfill(content_type='image/jpeg',body=blob)
            elif route.request.url == photos['3814']['url']:
                await route.fulfill(content_type='text/plain',body='unsupported')
            else:
                await route.abort()
        await p.route('https://thumb.wikimedia.org/**',respond)
        await p.evaluate("""photos=>{
          const group=photos.map(photo=>({photo}))
          document.body.innerHTML='<main class="gridgame">'+group.map(p=>'<div class="choice">'+portrait(p)+credit(p)+'</div>').join('')+'</main>'
          window.pulses=0;setInterval(()=>pulses++,40)
        }""",[photos['3936'],photos['3814'],photos['6071'],None,{'url':'https://invalid.example/a.jpg','author':'<img src=x>'}]+[photos['3936']]*20)
        face=p.locator('.face').first
        before=await face.bounding_box()
        await p.wait_for_function('document.querySelector(".face img")?.naturalWidth>0')
        await p.wait_for_timeout(300)
        assert before==await face.bounding_box()
        assert await p.evaluate('pulses')>=10
        assert await p.locator('.choice:nth-child(n+2):nth-child(-n+5) img').count()==0
        assert await p.locator('.credit img').count()==0
        assert photos['3936']['author'] in await p.locator('.credit').first.inner_text()
        assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print('Portrait delay, repeated rendering, credit, invalid origin and fallback PASS',before)
        await browser.close()

asyncio.run(check())
