"""Local live socket journeys. Delay client delivery in one context to exercise recovery."""
from playwright.sync_api import sync_playwright
import os,sys
from pathlib import Path
out=Path('audit/auction-v12-ui')
out.mkdir(exist_ok=True)
base='http://127.0.0.1:'+os.getenv('PORT','3444')
def approve(*people,rematch=False):
 for p in people:
  if not rematch:
   for page in range(1,6):
    p.click(f'[data-step="{page}"] #ra-next')
  p.check('#ra-ready')
 people[0].click('#ra-launch')
with sync_playwright() as pw:
 b=pw.chromium.launch(**(dict(executable_path=os.environ['CHROME'],args=['--disable-gpu']) if 'CHROME' in os.environ else {}))
 errors=[]
 def manager():
  p=b.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,reduced_motion="reduce")
  p.set_default_timeout(18000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  return p
 def until(page,condition):
  for i in range(140):
   if page.evaluate(condition):return
   page.wait_for_timeout(45)
  raise AssertionError((condition,page.evaluate('indicator')))
 a=manager()
 def snap(name,p=a,full=False):
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  p.screenshot(path=out/('practice-'+name+'.jpg'),full_page=full,quality=82)
 def setup(p):
  p.goto(base);p.fill('#hostName','North');p.locator('.entry button').first.click()
  p.locator('.mode').filter(has_text='Reverse').click()
  p.wait_for_selector('.ra-presets')
  p.locator('.ra-presets button').last.click()
  until(p,"room.options.squadFormat==='Quick 5'")
 setup(a)
 snap('setup',full=True)
 if '--smoke' in sys.argv:
  a.locator('.ra-practice button').click();approve(a)
  a.wait_for_selector('#ra-claim')
  assert a.evaluate('room.game.board.length===3&&room.players.filter(x=>x.ai).length===2')
  assert not errors,errors
  b.close();sys.exit()
 a.locator("label").filter(has_text="Penalty").locator('select').select_option("Disabled")
 until(a,"room.options.penalty==='Disabled'")
 a.select_option('#ai-count','1')
 a.locator('.ra-practice button').click();approve(a)
 a.wait_for_selector('#ra-claim:enabled');snap('live')
 # Let AI and human pass opportunities. Every empty human slot must be completed at full time.
 x,y=manager(),manager()
 setup(x)
 x.locator("label").filter(has_text="Drop speed").locator('select').select_option("Relaxed")
 until(x,"room.options.pace==='Relaxed'")
 y.goto(x.url);y.fill('#joinName','South');y.get_by_text('Join room →').click()
 y.wait_for_selector('.manager-list');x.click('.start-v2');approve(x,y)
 x.wait_for_selector('#ra-claim:enabled')
 # Hold ACK and sold frame together, then release only a fresh server sync.
 x.evaluate("""() => {
 const original=socket.onevent.bind(socket), ack=socket.onack.bind(socket)
 socket.onevent=packet=>{if(packet.data[0]!=='room'||!window.hold)original(packet)}
 socket.onack=packet=>{if(!window.hold)ack(packet)}
 window.hold=true
 const emit=socket.emit.bind(socket)
 socket.emit=(event,...rest)=>{if(event==='auctionSync'){window.hold=false;setTimeout(()=>emit(event,...rest),950);return socket}return emit(event,...rest)}
 }""")
 x.tap('#ra-claim');until(x,"indicator.includes('Claim sent')");snap('pending',x)
 until(x,"indicator.includes('reconciling')");snap('timeout',x)
 until(x,"room.game.board.find(q=>q.id===room.me).picks.length===1")
 x.wait_for_selector('#ra-claim:enabled')
 # Hold the losing packet until the winner is confirmed. Keep the real sold
 # projection visible during capture even on a slow runner, then request fresh state.
 y.wait_for_selector('#ra-claim:enabled')
 y.evaluate("""() => {
 const send=socket.emit.bind(socket), receive=socket.onevent.bind(socket)
 socket.emit=(e,...r)=>{
   if(e==='claim'){window.releaseClaim=()=>send(e,...r);return socket}
   return send(e,...r)
 }
 socket.onevent=packet=>{
   if(window.freezeResult && packet.data[0]==='room')return
   receive(packet)
   if(window.releaseClaim && indicator.includes('Outbid'))window.freezeResult=true
 }
 }""")
 y.tap('#ra-claim')
 until(y,"typeof window.releaseClaim==='function'")
 x.tap('#ra-claim')
 until(y,"window.freezeResult===true && indicator.includes('Outbid')")
 y.evaluate("window.releaseClaim();void 0")
 snap('outbid',y)
 y.evaluate("window.releaseClaim=null;window.freezeResult=false;socket.emit('auctionSync',session);void 0")
 y.wait_for_selector('#ra-claim');y.locator('.ra-managers button').first.click();snap('comparison',y,True)
 x.close();y.close()
 a.wait_for_selector('.ra-history',timeout=175000)
 assert a.evaluate("room.game.board.find(x=>x.id===room.me).picks.every(p=>p.kind==='Completion')")
 snap('completion',full=True);a.locator('.ra-history summary').click();snap('timeline',full=True)
 before=a.evaluate("room.game.match")
 a.on('dialog',lambda d:d.accept());a.get_by_text('Play Again').click();approve(a,rematch=True);a.wait_for_selector('#ra-claim')
 assert a.evaluate("room.game.match")!=before and a.evaluate('room.game.board.every(b=>b.cash===1000&&!b.picks.length)')
 snap('rematch')
 assert not errors,errors
 print('Practice, claims, recovery, replay, rematch passed')
 b.close()
