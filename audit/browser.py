import json,os,pathlib,tempfile,subprocess,time
from playwright.sync_api import sync_playwright
errors=[]
mobile=os.getenv('MOBILE')=='1'
engine=os.getenv('ENGINE','chromium')
port=str({'chromium':3256,'firefox':3260,'webkit':3264}[engine]+int(mobile))
sizes=[(360,740),(768,1024),(390,844)] if mobile else [(390,844),(1440,900),(1280,800)]
with tempfile.TemporaryDirectory() as store,sync_playwright() as w:
 proc=subprocess.Popen(['node','server.js'],env=dict(os.environ,PORT=port,DATA_DIR=store),stderr=subprocess.PIPE,stdout=subprocess.PIPE)
 assert b'listening' in proc.stdout.readline()
 try:
  b=getattr(w,engine).launch(**({'executable_path':os.environ.get('CHROME','/tmp/chromium'),'args':['--no-sandbox']} if engine=='chromium' else {}))
  pages=[b.new_page(has_touch=mobile,viewport={'width':width,'height':height}) for width,height in sizes]
  a,c,d=pages
  def start():
   for guest in [c,d]:
    guest.click('.ready')
   a.click('.start-v2')
  for p in pages:
   p.set_default_timeout(30000)
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
   p.on('requestfailed',lambda r:errors.append((r.url.split('?')[0],r.failure)))
   p.on('response',lambda r:errors.append((r.url.split('?')[0],r.status)) if r.status>=400 else None)
  def check(label):
   for p in pages:
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),label
   if os.getenv('CAPTURE') and label in ['Lobby','Live','Full time','Higher lock','Quiz reveal 1']: a.screenshot(path=os.environ['CAPTURE']+label.split()[0]+'.png')
   print(label,flush=True)
  a.goto('http://127.0.0.1:'+port);a.wait_for_selector('#hostName');assert a.evaluate('document.documentElement.scrollWidth<=innerWidth');a.fill('#hostName','Host');a.click('.entry button');a.wait_for_selector('.invite-code')
  for i,p in enumerate([c,d]):
   p.goto(a.url);p.fill('#joinName','Guest'+str(i));p.locator('.entry button').last.click()
  a.wait_for_function('room.players.length===3');assert a.locator('.start-v2').is_disabled();check('Lobby')
  start();a.wait_for_selector('.stat-card');a.click('#matchbar button');a.wait_for_selector('#autoResume');a.reload();a.wait_for_selector('#autoResume');check('Paused refresh');a.click('#matchbar button');a.wait_for_selector('#autoResume',state='detached');check('Draft refresh')
  for i in range(11):
   for j in range(3):
    a.wait_for_function(f'room.index==={i}&&room.round.picks.length==={j}')
    pid=a.evaluate('room.round.order[room.round.picks.length]')
    next(p for p in pages if p.evaluate('room.me')==pid).locator('.stat-card:enabled').first.click()
   a.click('.next-btn')
  a.wait_for_selector('.final-team');assert a.locator('.final-team .filled').count()==33;check('XI 33 picks')
  assert not c.locator('#simulate').count()
  if mobile: a.tap('#simulate')
  else: a.click('#simulate')
  for p in pages:p.wait_for_selector('.scoreline')
  check('Live')
  a.reload();a.wait_for_selector('#speed-fast');a.click('#speed-fast')
  a.wait_for_function("room.cup.speed==='fast'")
  a.click('#speed-instant')
  for p in pages:p.wait_for_selector('.trophy')
  assert len({p.evaluate("JSON.stringify(room.cup.results)") for p in pages})==1
  a.click('#squads summary');assert a.locator('.person').count()==22
  check('Full time')
  a.click('#report0');a.wait_for_selector('.return-cast')
  a.locator('.feed').focus();a.keyboard.press('End')
  assert a.locator('.event').count()>100
  a.click('text=View Draft Results');a.wait_for_selector('.final-team')
  a.click('text=Back to hub')
  a.locator('.mode').nth(1).click();a.wait_for_selector('.chosen-mode:has-text("Higher")');a.locator('.host-settings select').first.select_option('20');a.wait_for_function('room.options.seconds===20');start();a.wait_for_selector('.versus');a.keyboard.press('1');a.wait_for_selector('.versus:disabled');a.reload();a.wait_for_selector('.versus:disabled');check('Higher lock')
  original=d.locator(".versus").last.element_handle()
  choice=c.locator('.versus').last
  if mobile: choice.tap()
  else: choice.click()
  d.wait_for_function('room.game.board.filter(x=>x.locked).length===2');assert original.evaluate('x=>x.isConnected');d.locator('.versus').last.click()
  a.wait_for_selector('progress');a.reload();a.wait_for_selector('progress');check('Reveal refresh')
  if a.evaluate('room.game.board.filter(x=>x.lives).length')==2:
   c.wait_for_selector('.versus:enabled');d.wait_for_selector('.versus:enabled');c.keyboard.press('1');d.keyboard.press('2')
  a.click('text=Back to hub');a.locator('.mode').last.click();a.wait_for_selector('.chosen-mode:has-text("Who")');a.locator('.host-settings select').first.select_option('5');a.wait_for_function('room.options.rounds===5');start()
  for i in range(5):
   a.wait_for_selector('#guess');answer=next(iter(json.loads(pathlib.Path(store,'rooms.json').read_text()).values()))['game']['player']['name']
   for p in pages:
    p.fill('#guess',answer)
    if p==a:
     p.press('#guess','ArrowDown');p.press('#guess','Enter')
    else: p.locator('#suggest').get_by_text(answer,exact=True).first.click()
    if p==a and i==0:
     a.wait_for_selector('text=✓ Solved');a.reload();a.wait_for_selector('text=✓ Solved');check('Quiz solved refresh')
   a.wait_for_selector('.numbers');check('Quiz reveal '+str(i+1))
  a.wait_for_selector('text=Final rankings');check('Quiz final');a.click('text=Back to hub');a.wait_for_selector('.mode');check('Hub restored')
 finally:
  print('errors',errors);proc.terminate();print('server stderr',proc.communicate()[1]);assert not errors
