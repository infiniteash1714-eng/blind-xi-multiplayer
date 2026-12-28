"""Local repeated cold-browser measurements against an isolated server. Chromium only."""
import os,json,tempfile,subprocess,statistics
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
 s=subprocess.Popen(['node','server.js'],env=dict(os.environ,DATA_DIR=temp,PORT='3575'),stdout=subprocess.PIPE)
 try:
  assert b'listening' in s.stdout.readline()
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-gpu'])
  for w,h in [(390,844),(1440,900)]:
   samples=[]
   for trial in range(3):
    p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True)
    p.add_init_script("""window.layout=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput) layout+=e.value})).observe({type:'layout-shift',buffered:true})""")
    p.goto("http://127.0.0.1:3575")
    p.wait_for_selector('#hostName')
    p.evaluate('document.fonts.ready')
    sample=p.evaluate("""async()=>{let frames=[];let prev=await new Promise(requestAnimationFrame);for(let i=0;i<30;i++){let t=await new Promise(requestAnimationFrame);frames.push(t-prev);prev=t}
      const nav=performance.getEntriesByType("navigation")[0];
      return {loadMs:nav.loadEventEnd,cls:layout,bytes:nav.transferSize+performance.getEntriesByType("resource").reduce((sum,r)=>sum+r.transferSize,0),frameP95:frames.sort((a,b)=>a-b)[28]}}""")
    p.fill('#hostName','Bench')
    sample['createToLobbyMs']=p.evaluate("""async()=>{const t=performance.now();document.querySelector('.entry button').click();while(!document.querySelector('.mode'))await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return performance.now()-t}""")
    samples.append(sample);p.close()
   print(json.dumps(dict(width=w,median={k:round(statistics.median(x[k] for x in samples),3) for k in samples[0]},samples=samples)),flush=True)
  browser.close()
 finally:
  s.terminate();s.wait()
