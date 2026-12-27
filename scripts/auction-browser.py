from playwright.sync_api import sync_playwright
import sys,os,json,time
from pathlib import Path
out=Path("audit/auction-v12-ui")
out.mkdir(exist_ok=True)
base="http://127.0.0.1:"+os.getenv("PORT","3444")
def approve(*people,rematch=False):
 for p in people:
  if not rematch:
   for page in range(1,6):
    p.click(f'[data-step="{page}"] #ra-next')
  p.check('#ra-ready')
 people[0].click('#ra-launch')
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ["chromium","firefox","webkit"]:
  browser=getattr(pw,engine).launch(**(dict(executable_path=os.environ['CHROME'],args=['--disable-gpu']) if engine=='chromium' and 'CHROME' in os.environ else {}))
  errors=[]
  def page():
   p=browser.new_page(viewport={"width":1440,"height":900})
   p.set_default_timeout(12000)
   p.on('pageerror',lambda e:errors.append(str(e)))
   return p
  a,b=page(),page()
  def snap(name,p=a,full=False):
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
   p.screenshot(path=out/(engine+'-'+name+'.jpg'),quality=78,full_page=full,timeout=5000)
  a.goto(base);a.fill('#hostName','Ashwin');snap('hub')
  a.locator('.entry button').first.click()
  a.locator('.mode').filter(has_text='Reverse').click()
  a.wait_for_selector("select");snap("presets",full=True)
  for label,v in [('Player era','All-Time'),('Drop speed','Rapid')]:
   a.locator('label').filter(has_text=label).locator('select').select_option(v)
   a.wait_for_timeout(400)
  snap('settings',full=True)
  b.goto(a.url);b.fill('#joinName','Rivals');b.get_by_text('Join room →').click()
  b.wait_for_selector('.manager-list');a.wait_for_selector('.start-v2:enabled')
  a.click('.start-v2');b.wait_for_selector('.ra-dialog');snap('ready',b,True);approve(a,b);snap('intro')
  a.wait_for_selector('#ra-claim:enabled');snap('live')
  a.focus('#ra-claim');a.keyboard.press('Enter');a.wait_for_selector('.ra-sold')
  assert b.locator('.ra-sold').text_content().endswith('Ashwin')
  snap('claim');snap('penalty',b)
  a.wait_for_selector('#ra-claim');nonce=a.evaluate('room.game.nonce');a.reload();a.wait_for_selector('#ra-claim')
  assert a.evaluate('room.game.nonce')==nonce
  snap('reconnect')
  if engine=='chromium':
   for w,h in [(360,740),(390,844),(430,932),(768,1024)]:
    a.set_viewport_size(dict(width=w,height=h));a.wait_for_selector('#ra-claim')
    box=a.locator('#ra-claim').bounding_box();assert box['y']+box['height']<=h
    snap('live'+str(w))
   a.set_viewport_size(dict(width=390,height=844))
   # Actual claims until the XI is complete. Fixtures below only exercise display branches.
   a.evaluate("""window.auto=setInterval(()=>{let el=document.querySelector('#ra-claim:enabled');if(el&&Number(document.querySelector('#ra-time').innerText.slice(0,-1))<2.6)el.click()},100)""")
   b.evaluate("""window.auto=setInterval(()=>{document.querySelector('#ra-claim:enabled')?.click()},3500)""")
   a.wait_for_selector('.ra-win',timeout=110000);snap('mobile-results',full=True)
   snap('ranking',b,True)
   assert a.evaluate('room.game.board.every(b=>b.picks.length===11)')
   a.locator('.ra-squad').scroll_into_view_if_needed();snap('mobile-pitch')
   a.evaluate('clearInterval(auto)');b.evaluate('clearInterval(auto)')
   a.on('dialog',lambda d:d.accept());a.get_by_text('Play Again').click();approve(a,b,rematch=True);a.wait_for_selector('#ra-claim')
   a.evaluate("""room.game.board.find(x=>x.id===room.me).cash=room.game.hold+room.game.floor;renderAuction()""")
   snap('budget-fixture')
   a.evaluate("""room.game.player={tier:"Generational",name:'Lionel Messi',rating:99,club:'Barcelona',nation:'ARG',pos:'RW',period:'2009-15',secondary:['AM','ST'],photo:{url:'/portraits/3936.jpg',author:'www.realvalladolid.es',license:'CC BY-SA 4.0'}};renderAuction()""")
   a.wait_for_timeout(150);snap('portrait-fixture')
   b.evaluate("warn('Lot closed or already sold')");snap('lost-fixture',b)
  print(engine,browser.version,errors,flush=True)
  assert not errors
  browser.close()
