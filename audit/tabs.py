import os, subprocess, tempfile
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as store, sync_playwright() as w:
    server = subprocess.Popen(['node','server.js'],env=dict(os.environ,PORT='3257',DATA_DIR=store),stdout=subprocess.PIPE)
    try:
        assert b'listening' in server.stdout.readline()
        browser=w.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
        context=browser.new_context()
        a=context.new_page()
        a.set_default_timeout(4000)
        a.goto('http://127.0.0.1:3257')
        a.fill('#hostName','First')
        a.click('.entry button')
        a.wait_for_selector('.invite-code')
        original=a.evaluate('room.me')
        duplicate=context.new_page()
        duplicate.goto(a.url)
        duplicate.wait_for_selector(".invite-code")
        assert duplicate.evaluate("room.me") == original
        duplicate.close()
        b=context.new_page()
        b.goto(a.url.split('?')[0]+'?room=AAAAAA' if 'AAAAAA' not in a.url else a.url.split('?')[0]+'?room=BBBBBB')
        b.fill('#hostName','Second')
        b.click('.entry button')
        b.wait_for_selector('.invite-code')
        a.reload()
        a.wait_for_selector('.invite-code')
        assert a.evaluate('room.me')==original
        b.reload()
        b.wait_for_selector('.invite-code')
        assert b.evaluate('room.me')!=original
        a.wait_for_function('names.length>0')
        assert a.evaluate("""() => fold('Ángel   Di María') === fold('Angel Di Maria')""")
        print('Both rooms restored')
    finally:
        server.terminate()
        server.wait()
