"""Run from repo root with Python Playwright and installed browsers."""
import json, subprocess, tempfile, os, sys
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 server=subprocess.Popen(['node','server.js'],stdout=subprocess.PIPE,env=dict(os.environ,PORT='3789',DATA_DIR=tmp))
 try:
  assert b'listening' in server.stdout.readline()
  data=json.load(open('data/tictactoe.json'))
  labels={v['label']:k for k,v in data['criteria'].items()}
  for engine in sys.argv[1:] or ['chromium','firefox','webkit']:
   browser=getattr(pw,engine).launch(executable_path=os.getenv('GRID_CHROME') if engine=='chromium' else None)
   pages=[browser.new_page(viewport=dict(width=w,height=h),has_touch=True,reduced_motion='reduce') for w,h in [(390,844),(360,740)]]
   a,b=pages
   errors=[]
   for p in pages:
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(15000)
    p.goto('http://127.0.0.1:3789')
   a.fill('#hostName','Axe')
   a.click('text=Create private room')
   a.click('button.mode:has-text("Tic")')
   b.fill('#joinName','Bee')
   b.fill('#joinCode',a.url.split('=')[-1])
   b.click('text=Join room')
   b.click('.ready')
   a.click('.start-v2')
   a.wait_for_selector('.matrix')
   for w,h in [(360,740),(390,844),(768,1024),(1440,900)]:
    a.set_viewport_size(dict(width=w,height=h))
    assert a.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".criterion")].every(e=>e.scrollWidth<=e.clientWidth)'),w
   a.set_viewport_size(dict(width=390,height=844))
   a.click('text=Pause ·')
   a.get_by_role('button',name='Resume',exact=True).click()
   a.wait_for_function('!room.pause')
   used=set()
   for i in [0,3,1,4,2]:
    a.wait_for_function('n=>room.game.board.filter(Boolean).length===n',arg=len(used))
    g=a.evaluate('room.game')
    p=next(x for x in pages if x.evaluate('room.me')==g['order'][g['turn']])
    p.locator('.matrix button').nth(i).tap()
    row,col=labels[g['rows'][i//3]],labels[g['cols'][i%3]]
    pl=next(x for x in data['players'] if row in x[3] and col in x[3] and x[0] not in used)
    used.add(pl[0])
    p.fill('dialog input',pl[1])
    p.wait_for_selector('dialog section button')
    p.keyboard.press('ArrowDown')
    p.keyboard.press('Enter')
    if p.input_value('dialog input')!=pl[1]+' · '+(pl[2] or '#'+pl[0]):
     p.fill('dialog input',pl[1])
     p.get_by_text(pl[1]+' · '+(pl[2] or '#'+pl[0]),exact=True).first.click()
    p.click('dialog .action')
    if i==0:
     p.wait_for_selector('.matrix strong')
     p.reload()
     p.wait_for_selector('.matrix strong')
   a.wait_for_selector('.won')
   assert a.locator('.won').count()==3 and not errors,errors
   a.click('text=Return to hub')
   b.wait_for_selector('.ready')
   print(engine,'PASS',flush=True)
   browser.close()
 finally:
  server.terminate()
  server.wait()
