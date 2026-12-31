"""Three independent browsers in one room. Run against disposable server on PORT."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,os,csv,json
out=Path('/tmp/auction-onboarding')
out.mkdir(exist_ok=True)
base='http://127.0.0.1:'+os.getenv('PORT','3444')
def until(p,expr):
 for i in range(200):
  if p.evaluate(expr):return
  p.wait_for_timeout(50)
 raise AssertionError(expr)
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ['chromium','firefox','webkit']:
  b=getattr(pw,engine).launch(**(dict(executable_path=os.environ['CHROME'],args=['--disable-gpu']) if engine=='chromium' and 'CHROME' in os.environ else {}))
  errors=[]
  def make():
   p=b.new_page(viewport={'width':1440,'height':900},has_touch=True)
   p.set_default_timeout(20000)
   p.on('pageerror',lambda e:errors.append(str(e)))
   return p
  h,x,y=[make() for _ in range(3)]
  def snap(p,s):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),s
   p.screenshot(path=out/(engine+'-'+s+'.jpg'),quality=76)
  h.goto(base)
  # Exercise every initials fallback and decode the real local files over HTTP.
  root=Path(__file__).resolve().parents[1]
  photos=json.loads((root/'data/auctionPhotos.json').read_text(encoding='utf8'))
  with (root/'audit/v13/register.csv').open(encoding='utf8') as f:
   profiles=list(csv.DictReader(f))
  local=[dict(name=r['name'],photo=photos[r['id']]) for r in profiles if r['portrait']=='local']
  routes=json.loads((root/'data/portrait-routes.json').read_text(encoding='utf8'))['keys']['auction']
  local.extend(dict(name=r['name'],id=r['id']) for r in profiles if r['id'] in routes)
  # Resolve the expansion through the runtime provider so photo routes cannot drift.
  import subprocess
  additions=json.loads(subprocess.check_output(['node','-e',"""console.log(JSON.stringify(require('./games/auctionData').poolsByEra.Current.filter(p=>p.id.startsWith('tm-'))))"""],cwd=root))
  assert len(additions)==210
  profiles.extend(additions)
  local.extend(p for p in additions if p.get('photo'))
  assert h.evaluate("""async ([names,local])=>{
    const el=document.createElement('div')
    el.innerHTML=names.map(name=>face({name})).join('')
    if(![...el.children].every(c=>c.textContent.trim()))return false
    el.innerHTML=local.map(p=>face(p)).join('')
    const images=[...el.querySelectorAll('img')]
    await Promise.all(images.map(img=>img.decode()))
    return images.length===local.length && images.every(img=>img.naturalWidth>0)
  }""",[[r['name'] for r in profiles],local])
  print(engine,len(profiles),'fallbacks and',len(local),'local profiles passed',flush=True)
  # Hold a failed load so we can inspect both pending and final fallback.
  pending=[]
  h.route('**/missing-test.jpg',lambda route:pending.append(route))
  h.evaluate("""() => {
    const el=document.createElement('div')
    el.id='portrait-test'
    el.innerHTML=face({name:'Ángel Di María',photo:{url:'/missing-test.jpg'}})
    document.body.append(el)
  }""")
  for _ in range(100):
   if pending:break
   h.wait_for_timeout(20)
  assert pending and h.locator('#portrait-test img').is_hidden()
  assert h.locator('#portrait-test').inner_text()=='ÁD'
  pending[0].abort()
  h.wait_for_selector('#portrait-test img',state='detached')
  assert h.locator('#portrait-test').inner_text()=='ÁD'
  h.evaluate("document.querySelector('#portrait-test').remove()")
  h.fill('#hostName','North')
  h.locator('.entry button').first.click()
  h.locator('.mode').filter(has_text='Reverse').click()
  chosen='.ra-presets [aria-pressed=true]'
  h.wait_for_selector(chosen)
  assert h.locator(chosen).count()==1
  h.locator('.ra-presets button').nth(1).press('Enter')
  until(h,"room.options.style==='Casual'")
  h.locator('.ra-config').filter(has_text='Casual').wait_for()
  h.locator('label').filter(has_text='Drop speed').locator('select').select_option('Normal')
  h.locator('.ra-config').filter(has_text='Custom settings').wait_for()
  assert h.locator(chosen).count()==0
  h.locator('.ra-presets button').last.tap()
  until(h,"room.options.pace==='Rapid'")
  h.reload()
  h.locator('.ra-config').filter(has_text='Rapid selected').wait_for()
  for w in [360,375,768,1440]:
   h.set_viewport_size({'width':w,'height':667 if w==375 else 900})
   h.locator('.ra-presets').scroll_into_view_if_needed()
   assert h.evaluate("Array.from(document.querySelectorAll('.ra-presets button')).every(b=>b.scrollWidth<=b.clientWidth+1)")
   snap(h,'presets'+str(w))
  h.locator('label').filter(has_text='Drop speed').locator('select').select_option('Relaxed')
  until(h,"room.options.pace==='Relaxed'")
  for p,name in [(x,'East'),(y,'West')]:
   p.goto(h.url);p.fill('#joinName',name);p.get_by_text('Join room →').click()
   p.wait_for_selector('.manager-list')
  until(h,'room.players.length===3')
  assert 'How to Play' in h.inner_text('.start-v2')
  assert 'host opens' in x.inner_text('#tutorial-help')
  assert not x.locator('.start-v2').count()
  for page,width in [(x,320),(x,768),(x,844),(h,1440)]:
   page.set_viewport_size({'width':width,'height':390 if width==844 else 800})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert page.locator('#tutorial-help').bounding_box()['y']<390
   page.screenshot(path=out/(engine+'-setup'+str(width)+'.jpg'),quality=78,full_page=True)
  x.set_viewport_size({'width':390,'height':844})
  x.evaluate('socket.disconnect()')
  until(h,'!room.players[1].online')
  assert h.locator('.start-v2').is_disabled()
  assert 'block' in h.inner_text('#tutorial-help')
  x.reload()
  h.wait_for_selector('.start-v2:enabled')
  h.click('.start-v2')
  for p in (h,x,y):p.wait_for_selector('.ra-dialog')
  snap(h,'rules')
  assert x.locator('#ra-progress .ra-row').count()==3
  assert h.locator('[role=progressbar]').get_attribute('aria-valuenow')=='1'
  assert x.evaluate("document.activeElement.closest('.ra-dialog')!==null")
  assert not h.evaluate('room.game||room.deadline')
  for p,w,height in [(h,360,667),(x,390,844),(y,430,932)]:
   p.set_viewport_size({'width':w,'height':height})
   for page in range(1,6):
    p.wait_for_selector('[data-step="'+str(page)+'"]')
    if page==4:snap(p,'rules'+str(w))
    p.tap('#ra-next')
   p.wait_for_selector('#ra-ready')
   if p==h:assert p.locator('#ra-launch').is_disabled()
   p.check('#ra-ready')
   until(p,"room.brief.ready.includes(room.me)")
  y.reload();y.wait_for_selector('#ra-ready:checked')
  h.wait_for_selector('#ra-launch:enabled')
  snap(h,'ready')
  h.tap('#ra-launch')
  h.wait_for_selector('.ra-count')
  snap(h,'countdown')
  h.wait_for_selector('#ra-claim:enabled')
  h.click('.ra-tools summary')
  h.get_by_text('Pause Auction',exact=True).click()
  until(h,"!!room.pause")
  until(x,"!!room.pause")
  until(y,"!!room.pause")
  assert len({p.evaluate('[room.game.player.id,room.game.nonce,room.game.open,room.game.deadline].join()') for p in (h,x,y)})==1
  assert x.locator('#ra-claim').is_disabled()
  if engine=='chromium':
   watcher=make()
   watcher.goto(base+'/?watch='+h.evaluate('room.code'))
   watcher.wait_for_selector('#ra-claim')
   assert watcher.locator('#ra-claim').is_disabled()
   assert watcher.evaluate("room.me==='spectator' && !room.game.replay")
   assert not watcher.evaluate("""async()=> (await socket.emitWithAck('claim',{code:room.code,nonce:room.game.nonce,player:room.game.player.id})).ok""")
   watcher.click('.help-trigger')
   assert watcher.text_content('.book-copy p')==watcher.evaluate('playbook.auction[0]')
   watcher.keyboard.press('Escape')
   watcher.wait_for_selector('.playbook',state='detached')
   assert watcher.locator('#ra-claim').is_disabled()
   snap(watcher,'spectator')
   watcher.close()
  h.fill('[name=seconds]','4.5')
  # A room snapshot can arrive between editing the duration and pressing Apply.
  h.evaluate("renderAuction()")
  assert h.input_value('[name=seconds]')=='4.5'
  h.get_by_text('Apply',exact=True).click()
  until(h,'room.game.nextSpeed===4500')
  snap(h,'controls')
  for p in (h,x,y):
   if p==h:p.click('.ra-tools summary')
   snap(p,'live'+str(p.viewport_size['width']))
   box=p.locator('#ra-claim').bounding_box()
   assert box['y']+box['height']<=p.viewport_size['height'],box
  if engine=='chromium':
   for w,height in [(320,640),(360,800),(375,667),(430,932),(768,1024),(1440,900)]:
    x.set_viewport_size(dict(width=w,height=height))
    x.evaluate("scrollTo(0,0)")
    snap(x,'live'+str(w))
    assert x.evaluate('''()=>{
     const face=document.querySelector('.ra-art .ra-face').getBoundingClientRect()
     const tier=document.querySelector('.ra-stage .ra-tier').getBoundingClientRect()
     return face.bottom<=tier.top && face.height>40
    }'''),(w,height)
    box=x.locator('#ra-claim').bounding_box()
    assert box['y']>=0 and box['y']+box['height']<=height,box
   x.set_viewport_size(dict(width=390,height=844))
  h.click('.ra-tools summary');h.get_by_text('Resume Auction',exact=True).click()
  until(h,"!room.pause");h.click('.ra-tools summary')
  h.tap('#ra-claim')
  until(x,"room.game.round===2 && room.game.phase==='play'")
  assert x.evaluate('room.game.fall')==4500
  x.tap('#ra-claim')
  for p in (h,x,y):
   p.wait_for_selector('#ra-awards .Penalty')
   assert 'West' in p.locator('#ra-awards .Penalty').inner_text()
   assert p.locator('#ra-awards .Penalty').count()==1
  snap(y,'penalty')
  h.set_viewport_size({'width':1440,'height':900})
  for p in (h,x,y):
   p.evaluate("window.auto=setInterval(()=>document.querySelector('#ra-claim:enabled')?.click(),250)")
  h.wait_for_selector('.ra-history',timeout=130000)
  assert h.evaluate('room.game.board.every(b=>b.picks.length===5)')
  from result_qa import verify
  verify(h,engine)
  snap(h,'results')
  snap(x,'results390')
  h.reload();h.wait_for_selector('.ra-history')
  h.get_by_text('Play Again').click()
  h.wait_for_selector('#ra-ready')
  assert h.evaluate("room.brief.ready.length===0 && !room.game")
  snap(h,'rematch')
  h.click('#ra-back');h.wait_for_selector('[data-step="1"]')
  assert not errors,errors
  print(engine,b.version,'passed',flush=True)
  b.close()
