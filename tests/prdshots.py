import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, harness
from playwright.async_api import async_playwright
O=os.path.join(HERE, "..", "docs", "screenshots") + "/"
async def nav(pg, h, me="u1"):
    await pg.evaluate(f"S.me='{me}'; location.hash='#{h}'; render()"); await pg.wait_for_timeout(700)
async def main():
  async with async_playwright() as p:
    b,pg,e = await harness.page_for(p, 1280)
    await pg.set_viewport_size({"width":1280,"height":800})
    for h,me in [("dashboard","u1"),("demand","u1"),("delivery","u1"),("aging","u2"),("payments","u1"),("alerts","u1")]:
        await nav(pg,h,me); await pg.screenshot(path=O+f"d_{h}.png")
    await nav(pg,"demand","u1")
    await pg.locator("[data-action]").filter(has_text="New order").first.click(); await pg.wait_for_timeout(700)
    await pg.screenshot(path=O+"d_dialog.png")
    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(400)
    await nav(pg,"profile","u3"); await pg.screenshot(path=O+"d_profile.png")
    await pg.evaluate("S.signedIn=false; render()"); await pg.wait_for_timeout(300); await pg.screenshot(path=O+"d_login.png")
    await pg.evaluate("S.signedIn=true; S.me='u1'; render()")
    await pg.emulate_media(color_scheme="dark"); await nav(pg,"dashboard","u1"); await pg.screenshot(path=O+"d_dark.png")
    await b.close()
    b,pg,e = await harness.page_for(p, 390, is_mobile=True, has_touch=True)
    await pg.set_viewport_size({"width":390,"height":844})
    for h,me in [("dashboard","u3"),("aging","u3")]:
        await nav(pg,h,me); await pg.screenshot(path=O+f"m_{h}.png")
    await pg.locator(".moretab").first.click(); await pg.wait_for_timeout(700); await pg.screenshot(path=O+"m_more.png")
    await b.close(); print("errs", e[:3])
asyncio.run(main())
