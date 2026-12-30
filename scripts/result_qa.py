"""Run optional result checks in the existing disposable multiplayer journeys."""
import os
from pathlib import Path


def verify(page, engine):
    root = os.getenv("RESULT_CAPTURES")
    if not root:
        return
    page.wait_for_selector(".fr-final")
    mode = page.evaluate("room.result.mode")
    prefix = Path(root) / (engine + "-" + mode)
    prefix.parent.mkdir(parents=True, exist_ok=True)
    old = page.viewport_size
    assert page.evaluate("room.finals.at(-1).mode === room.result.mode")
    for w in (320, 360, 390, 430, 768, 844, 1440):
        page.set_viewport_size(dict(width=w, height=390 if w == 844 else 840))
        page.evaluate("scrollTo(0,0)")
        page.wait_for_timeout(100)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (mode, w)
        if w in (390,1440):
            page.screenshot(path=f"{prefix}-{w}.jpg",quality=80)
    page.set_viewport_size(dict(width=390, height=844))
    page.click("#fr-compare summary")
    page.locator("#fr-compare").screenshot(path=f"{prefix}-analysis.jpg")
    page.click(".fr-history summary")
    page.locator(".fr-history").screenshot(path=f"{prefix}-history.jpg")
    page.click("#fr-share")
    page.locator(".fr-card").screenshot(path=f"{prefix}-share.jpg")
    with page.expect_download() as dl:
        page.click(".fr-card a")
    assert dl.value.path().read_bytes().startswith(b"\x89PNG")
    page.keyboard.press("Escape")
    if mode == "ttt":
        page.click(".recap .fr-actions button:first-child")
        assert page.locator(".future").count() == 9
        page.click(".recap .fr-actions button:nth-child(3)")
        page.wait_for_timeout(1300)
        page.click(".recap .fr-actions button:nth-child(3)")
        page.click(".recap .fr-actions button:last-child")
    page.set_viewport_size(old)
    page.evaluate("scrollTo(0,0)")
    print(engine, mode, "results verified",flush=True)
