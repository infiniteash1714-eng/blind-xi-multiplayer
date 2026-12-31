"""Deterministic visual fixtures built from public draft pools. No production sockets."""

import json, os, sys, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

baseline = "--before" in sys.argv
stage = "before" if baseline else "after"
root = os.environ.get("FR_ROOT", ".")
out = Path("audit/phase5-1/screens")
out.mkdir(parents=True, exist_ok=True)
picks = json.loads(
    subprocess.check_output(
        [
            "node",
            "-e",
            """
const pools=require('./players'),roles='GK RB CB CB LB DM CM AM RW LW ST'.split(' ')
const names=['Pickford','Timber','van Dijk','Magalhães','Dimarco','Çalhanoğlu','Guimarães','Ødegaard','Yamal','Vinícius','Mbappé']
console.log(JSON.stringify([10,0,2,8,5,4,1,3,6,7,9].map(slot=>{
 const pos=roles[slot],player=pools[pos].find(x=>x.name.includes(names[slot]))||pools[pos][0]
 return {slot,pos,player}
})))
""",
        ],
        cwd=root,
    )
)
widths = [320, 360, 390, 430, 768, 844, 1024, 1440]
modes = ["xi", "higher", "who", "ttt", "auction"]


def size(w):
    p.set_viewport_size(dict(width=w, height=390 if w == 844 else 860))


def capture(label, selector=None):
    if engine != "chromium":
        return
    p.wait_for_timeout(180)
    path = out / f"{stage}-{label}.jpg"
    if selector:
        p.locator(selector).screenshot(path=path, quality=88)
    else:
        p.screenshot(path=path, quality=88)


# QA
def check_pitch(p, w, n):
    result = p.evaluate("""() => {
      const pitch=document.querySelector('.xi-pitch')
      const slots=[...pitch.querySelectorAll('[data-slot]')]
      const r=slots.map(x=>x.getBoundingClientRect())
      return {width:pitch.scrollWidth-pitch.clientWidth,count:slots.length,filled:pitch.querySelectorAll('button').length,
        tiny:r.some(x=>x.width<44||x.height<44),overlap:r.some((a,i)=>r.some((b,j)=>i!==j&&a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom)),
        labels:[...pitch.querySelectorAll('.xi-name')].filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1||parseFloat(getComputedStyle(x).fontSize)<13).map(x=>x.textContent)}
    }""")
    assert result == dict(
        width=0, count=11, filled=n, tiny=False, overlap=False, labels=[]
    ), (w, n, result)


def check_interaction(p, w):
    t = p.locator('[data-manager="0"]')
    t.focus()
    t.press("End")
    assert p.evaluate(
        "activeTab==='5' && document.activeElement.matches('[aria-pressed=true]')"
    )
    p.wait_for_timeout(50)
    assert p.evaluate(
        """()=>{const t=document.activeElement,r=t.getBoundingClientRect(),s=t.parentNode.getBoundingClientRect();return r.left>=s.left-1&&r.right<=s.right+1}"""
    ), w
    p.keyboard.press("ArrowLeft")
    assert p.evaluate("activeTab==='4'")
    p.keyboard.press("Home")
    p.tap(".xi-next")
    assert p.evaluate("activeTab==='1'")
    p.tap(".xi-prev")
    tile = p.locator('button[data-slot="10"]')
    tile.focus()
    tile.press("Enter")
    p.wait_for_selector(".xi-detail")
    assert "Mbappé" in p.text_content(".xi-detail")
    assert p.evaluate(
        "document.querySelector('.xi-detail').scrollWidth<=document.querySelector('.xi-detail').clientWidth"
    )
    if w in (390, 1440):
        capture(f"detail-{w}")
    p.keyboard.press("Escape")
    p.wait_for_selector(".xi-detail", state="detached")
    assert tile.evaluate("x=>document.activeElement===x")
    p.tap('button[data-slot="0"]')
    p.click(".xi-detail button")
    p.evaluate(
        """()=>{room.teams[0].picks[0]={slot:10,pos:'ST',player:{name:'Jean-Pierre Verylonghyphenated-Example'}};render()}"""
    )
    check_pitch(p, w, 11)
    assert tile.locator(".hub-face").inner_text() == "JV"
    assert not tile.locator("img").count()
    p.click(".help-trigger")
    p.evaluate("render()")
    assert p.locator("dialog.playbook[open]").count() == 1
    p.click(".book-head button")
    p.wait_for_selector("dialog.playbook", state="detached")
    assert p.evaluate("document.activeElement.matches('.help-trigger')")


def draft(n):
    p.evaluate(
        """n=>{
      const players=['Shadow','North London','Six Yard Box','A very long manager nickname','East','West'].map((name,i)=>({name,id:String(i),online:true}))
      room={options:{mode:'xi',pickSeconds:120},code:'DEMO51',generation:'example',me:'0',hostId:'0',players,status:'draft',index:Math.min(n,10),
        round:{order:players.map(x=>x.id),pos:'CM',title:'Central Midfielder',picks:[],cards:Array.from({length:6},()=>({MIN:1200,M:20}))},
        teams:players.map(t=>({id:t.id,picks:window.demo.slice(0,n)}))}
      activeTab='0'; render()
    }""",
        n,
    )


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    server = subprocess.Popen(
        ["node", "server.js"],
        cwd=root,
        stdout=subprocess.PIPE,
        env=dict(os.environ, PORT="0", DATA_DIR=folder),
    )
    try:
        port = int(server.stdout.readline().split()[-1])
        for engine in (
            ["chromium"]
            if baseline
            else sys.argv[1:] or ["chromium", "firefox", "webkit"]
        ):
            b = getattr(pw, engine).launch(
                executable_path=os.getenv("CHROME") if engine == "chromium" else None
            )
            p = b.new_page(has_touch=True, reduced_motion="reduce")
            p.set_default_timeout(6000)
            errors = []
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.goto(f"http://127.0.0.1:{port}")
            p.wait_for_selector(".fixtures")
            p.evaluate(
                'picks=>{window.demo=picks;socket.disconnect();document.querySelector("#error").classList.remove("show")}',
                picks,
            )
            for w in widths:
                size(w)
                for mode in modes:
                    p.evaluate("()=>{room=null;render();scrollTo(0,0)}")
                    trigger = p.locator(f'.fixtures button[data-mode="{mode}"]')
                    trigger.focus()
                    trigger.press("Enter")
                    p.wait_for_selector("dialog.playbook")
                    if w in (390, 1440):
                        capture(f"{mode}-help-{w}")
                    if not baseline:
                        assert p.locator(".playbook").evaluate(
                            "d=>d.scrollWidth<=d.clientWidth && d.contains(document.activeElement)"
                        )
                        for i in range(6):
                            assert p.locator(".playbook [aria-valuenow]").get_attribute(
                                "aria-valuenow"
                            ) == str(i + 1)
                            if i < 5:
                                p.click("#guide-next")
                        assert p.locator(".playbook").count() == 1
                    p.keyboard.press("Escape")
                    p.wait_for_selector("dialog.playbook", state="detached")
                    assert trigger.evaluate("t=>document.activeElement===t")
                for n in range(12):
                    draft(n)
                    if w == 390 and n in [2, 6, 11]:
                        capture(f"pitch-{n}", ".team-panel")
                    if w == 1440 and n == 11:
                        capture("desktop", ".team-panel")
                    if not baseline:
                        check_pitch(p, w, n)
                if not baseline:
                    check_interaction(p, w)
            assert not errors, errors
            print(stage, engine, "PASS", flush=True)
            b.close()
    finally:
        server.terminate()
        server.wait()
