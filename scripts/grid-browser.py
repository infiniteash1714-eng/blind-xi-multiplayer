"""Run from repo root with Python Playwright and installed browsers."""
import json, subprocess, tempfile, os, sys
from playwright.sync_api import sync_playwright, expect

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
   if engine=='chromium':
    a.locator('select:has(option:text-is("Best of 3"))').select_option(label='Best of 3')
   b.fill('#joinName','Bee')
   b.fill('#joinCode',a.url.split('=')[-1])
   b.click('text=Join room')
   b.click('.ready')
   a.click('.start-v2')
   a.wait_for_selector('.matrix')
   a.click('.help-trigger')
   assert a.text_content('.book-copy p')==a.evaluate('playbook.ttt[0]')
   a.keyboard.press('Escape')
   a.wait_for_selector('.playbook',state='detached')
   for w,h in [(320,640),(360,740),(360,800),(375,667),(390,844),(414,896),(430,932),(768,1024),(1440,900)]:
    a.set_viewport_size(dict(width=w,height=h))
    assert a.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".criterion")].every(e=>e.scrollWidth<=e.clientWidth)'),w
    assert a.locator('.grid-code').evaluate('''el=>{
     const range=document.createRange()
     range.selectNodeContents(el)
     return el.textContent===room.code && range.getClientRects().length===1
    }'''),w
    if os.getenv('GRID_SCREEN') and w in (320,768,1440):
     a.screenshot(path=os.getenv('GRID_SCREEN')+engine+'-live'+str(w)+'.png')
   a.set_viewport_size(dict(width=390,height=844))
   if os.getenv('GRID_SCREEN'): a.screenshot(path=os.getenv('GRID_SCREEN')+engine+'-live.png')
   a.click('text=Pause ·')
   a.get_by_role('button',name='Resume',exact=True).click()
   a.get_by_role("button",name="Resume",exact=True).wait_for(state="hidden")
   active=next(p for p in pages if p.evaluate('room.me===room.game.order[room.game.turn]'))
   active.locator('.matrix button').first.tap()
   active.fill('dialog input','Lionel Messi')
   pic=active.locator('dialog button[data-id="3936"] img')
   expect(pic).to_be_visible()
   assert pic.evaluate('async img=>{await img.decode();return img.naturalWidth}')>0
   assert '/portraits/3936.jpg' in pic.get_attribute('src')
   active.keyboard.press('Escape')
   if engine=='chromium':
    g=active.evaluate("room.game")
    row,col=labels[g["rows"][0]],labels[g["cols"][0]]
    packed=json.load(open("data/grid-photos/index.json"))
    wrong=next(x for x in data["players"] if x[0] in packed and (row not in x[3] or col not in x[3]))
    active.locator('.matrix button').first.tap()
    active.fill('dialog input',wrong[1])
    choice=active.locator('dialog button[data-id="'+wrong[0]+'"]')
    image=choice.locator('img')
    expect(image).to_be_visible()
    assert image.get_attribute('src').startswith('/grid-photo/'+wrong[0]+'/')
    assert image.evaluate('async im=>{await im.decode();return im.naturalWidth}')>0
    choice.click()
    active.click('dialog .action')
    for page in pages:
     page.get_by_text("Incorrect",exact=False).first.wait_for()
     assert page.evaluate("room.game.turn")!=g["turn"]
     assert page.locator('.matrix strong').count()==0
   used=set()
   for i in [0,3,1,4,2]:
    expect(a.locator(".matrix strong")).to_have_count(len(used))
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
     p.locator('dialog button[data-id="'+pl[0]+'"]').click()
    p.click('dialog .action')
    if i==0:
     p.wait_for_selector('.matrix strong')
     p.reload()
     p.wait_for_selector('.matrix strong')
   a.wait_for_selector('.won')
   from result_qa import verify
   verify(a,engine)
   assert "three in a row" in a.locator(".timer-pill").first.inner_text().lower()
   if os.getenv('GRID_SCREEN'): a.screenshot(path=os.getenv('GRID_SCREEN')+engine+'.png',timeout=10000)
   assert a.locator('.won').count()==3 and not errors,errors
   a.locator('.matrix button').first.click()
   a.wait_for_selector('dialog.profile')
   a.keyboard.press('Escape')
   a.locator('input[type=range]').focus()
   a.keyboard.press('Home')
   assert a.locator('.future').count()==9
   a.keyboard.press('End')
   assert a.locator('.won').count()==3
   if engine=='chromium':
    previous=a.evaluate('room.game.id')
    a.click('text=Next board')
    expect(a.locator('.matrix strong')).to_have_count(0)
    assert a.evaluate('room.game.id')!=previous
   else:
    a.click('text=Return to hub')
    b.wait_for_selector('.ready')
   print(engine,'PASS',flush=True)
   browser.close()
 finally:
  server.terminate()
  server.wait()
