"""Three shared-room journeys. Only the disposable quiz fixture supplies answers."""
import json,os,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get("CAPTURES","/tmp/hub"))
out.mkdir(parents=True,exist_ok=True)
def wait(p,condition):
 for i in range(500):
  if p.evaluate(condition):return
  p.wait_for_timeout(60)
 raise AssertionError(condition)
def snap(p,name,widths=(1440,390)):
 for w in widths:
  p.set_viewport_size(dict(width=w,height={320:640,360:800,375:667,390:844,430:932,768:1024,844:390}.get(w,900)))
  p.evaluate("scrollTo(0,0)")
  p.wait_for_timeout(200)
  if name=='higher':
   assert p.evaluate("""()=>{
    const row=document.querySelector('.arena .duel')
    const [a,b]=Array.from(row.children,el=>el.getBoundingClientRect())
    return Math.abs(a.width-b.width)<1 && b.left>=a.right &&
     (getComputedStyle(row,'::after').content==='none' || b.left-a.right>=46)
   }"""),w
  p.screenshot(path=out/f"{name}-{w}.jpg",quality=82)
  if p.evaluate('document.documentElement.scrollWidth>innerWidth'):
   print('overflow',name,w,p.evaluate('document.documentElement.scrollWidth'),flush=True)
   assert not os.getenv('STRICT')
with tempfile.TemporaryDirectory() as data,sync_playwright() as pw:
 server=subprocess.Popen(['node','server.js'],stdout=subprocess.PIPE,env=dict(os.environ,DATA_DIR=data,PORT='3515'))
 try:
  assert b'listening' in server.stdout.readline()
  b=getattr(pw,os.getenv('HUB_ENGINE','chromium')).launch(executable_path=os.getenv('CHROME'),args=[] if os.getenv('HUB_ENGINE') else ['--disable-gpu'])
  errors=[]
  a,c=[b.new_page(viewport=dict(width=1440,height=900),has_touch=True,reduced_motion='reduce') for _ in range(2)]
  for p in [a,c]:
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.set_default_timeout(18000)
   p.add_init_script("""window.shiftSum=0;new PerformanceObserver(l=>l.getEntries().forEach(x=>{if(!x.hadRecentInput)shiftSum+=x.value})).observe({type:'layout-shift',buffered:true})""")
   p.on("dialog",lambda d:d.accept())
  c.add_init_script("for(const k of ['localStorage','sessionStorage']) Object.defineProperty(window,k,{get(){throw Error('unavailable')}})")
  a.goto('http://127.0.0.1:3515');a.wait_for_selector('#hostName')
  sizes=[320,360,375,430,768,844,1440,390]
  snap(a,'home',sizes)
  print(a.evaluate("""async()=>{const ds=[];let t=performance.now();for(let i=0;i<21;i++){await new Promise(requestAnimationFrame);ds.push(performance.now()-t);t=performance.now()}return {load:performance.getEntriesByType('navigation')[0].loadEventEnd,shift:shiftSum,bytes:performance.getEntriesByType('resource').reduce((s,r)=>s+r.transferSize,0),medianFrame:ds.sort((a,b)=>a-b)[10]}}"""),flush=True)
  previews=a.locator('.fixtures button')
  assert previews.count()==5
  for i in range(5):
   item=previews.nth(i)
   item.press('Enter');a.wait_for_selector('dialog.playbook')
   assert a.evaluate("document.activeElement.closest('dialog')!==null")
   if i==2:snap(a,'guide',(320,390))
   a.keyboard.press('Escape')
   a.wait_for_selector('dialog.playbook',state='detached')
   assert item.evaluate("btn=>document.activeElement===btn")
  a.locator('.entry button').first.click();a.wait_for_selector('#error.show');snap(a,'error',(390,))
  a.fill('#hostName','Shadow');a.locator('.entry button').first.click();a.wait_for_selector('.mode')
  assert not a.locator('#error.show').count()
  snap(a,'create')
  c.goto(a.url);c.fill('#joinName','arka');c.get_by_text('Join room →').click()
  c.wait_for_selector('.ready')
  wait(a,'room.players.length===2')
  snap(a,'lobby',sizes)
  a.reload();a.wait_for_selector('.mode')
  a.evaluate('socket.disconnect()');snap(a,'offline',(390,))
  a.evaluate('socket.connect()');wait(a,'socket.connected&&room.players.every(p=>p.online)')
  assert not a.locator("#error.show").count()
  for i,key in enumerate(['xi','higher','who']):
   a.locator('.mode').nth(i).click()
   for p in (a,c):wait(p,f"room.options.mode==='{key}'")
   if i==2:
    a.locator('select:has(option[value="5"])').first.select_option('5')
    wait(c,"room.options.rounds===5")
   a.click(".help-trigger")
   assert a.text_content(".book-copy p")==a.evaluate("playbook[room.options.mode][0]")
   a.keyboard.press("Escape")
   a.wait_for_selector(".playbook",state="detached")
   c.click('.ready');a.click('.start-v2')
   for p in (a,c):wait(p,"room.status!=='lobby'")
   a.get_by_text('Pause ·',exact=False).first.click()
   wait(a,'!!room.pause')
   assert not a.locator('.stat-card:enabled,.versus:enabled,#guess:enabled').count()
   a.get_by_role('button',name='Resume',exact=True).click()
   wait(a,'!room.pause')
   state="[room.status,room.index,room.game?.round,room.game?.deadline,room.round?.picks,room.game?.locked]"
   before=a.evaluate(state)
   a.click(".help-trigger")
   a.keyboard.press("1")
   a.keyboard.press("Escape")
   a.wait_for_selector(".playbook",state="detached")
   assert a.evaluate(state)==before
   snap(a,key,sizes)
   if i==0:
    for n in range(11):
     for j in range(2):
      wait(a,f"room.index==={n}&&room.round.picks.length==={j}")
      p=a if a.evaluate(f'room.round.order[{j}]===room.me') else c
      p.locator('.stat-card:enabled').first.click()
     a.click('.next-btn')
   elif i==1:
    a.locator('.versus').first.click();c.locator('.versus').last.click()
   else:
    for n in range(1,6):
     wait(a,f"room.game.round==={n}&&room.game.phase==='play'")
     name=json.loads(Path(data,'rooms.json').read_text())[a.evaluate('room.code')]['game']['player']['name']
     for p in [a,c]:
      p.fill('#guess',name);p.press('#guess','Enter')
   wait(a,"room.status==='finished'")
   if i==0:
    a.click("#fr-compare summary")
    a.locator(".xi-player").first.click()
    assert "Position fit" in a.text_content(".xi-detail")
    a.keyboard.press("Escape")
    a.click("#fr-compare summary")
   from result_qa import verify
   verify(a,os.getenv("HUB_ENGINE","chromium"))
   snap(a,key+'-result',sizes)
   a.get_by_text('Back to hub',exact=False).first.click()
   for p in (a,c):p.wait_for_selector('.mode')
   print(key,'passed',flush=True)
  assert not errors,errors
  b.close()
 finally:
  server.terminate();server.wait()
