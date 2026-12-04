import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p,1280)
    R=[]
    await pg.evaluate("S.me='u1'; location.hash='#demand'; render()"); await pg.wait_for_timeout(60)
    rows=lambda: pg.evaluate("document.querySelectorAll('table.orders tbody tr').length")
    n0=await rows(); R.append(("default rows", n0))
    await pg.locator("#dQ").type("pedal", delay=20); await pg.wait_for_timeout(50)
    R.append(("search 'pedal' rows", await rows())); R.append(("search keeps focus", await pg.evaluate("document.activeElement.id")=="dQ"))
    await pg.click("[data-action=dClear]"); await pg.wait_for_timeout(40)
    await pg.select_option("#dMid", label="E-City"); await pg.wait_for_timeout(40)
    R.append(("model E-City rows", await rows())); R.append(("colour filter appears", await pg.locator("#dCol").count()))
    await pg.select_option("#dCol", "Blue"); await pg.wait_for_timeout(40); R.append(("E-City Blue rows", await rows()))
    await pg.click("[data-action=dClear]"); await pg.wait_for_timeout(40)
    for k in ["late","waiting","ready","short","alt"]:
      chip=pg.locator(f"[data-action=dQuick][data-k={k}]"); cnt=await chip.inner_text()
      if await chip.is_disabled(): R.append((f"quick {k}", "disabled (0)")); continue
      await chip.click(); await pg.wait_for_timeout(40); R.append((f"quick {k} chip says {cnt.split()[-1]}", await rows()))
    await pg.click("[data-action=dQuick][data-k='']"); await pg.select_option("#dDue","week"); await pg.wait_for_timeout(40); R.append(("due next 7 days", await rows()))
    await pg.select_option("#dRid", label="Balaji Cycle Store"); await pg.wait_for_timeout(40); R.append(("+ retailer Balaji", await rows()))
    await pg.select_option("#dRid", label="Speedway Cycles"); await pg.select_option("#dDue","late"); await pg.wait_for_timeout(40)
    R.append(("empty state text", (await pg.locator("table.orders tbody").inner_text())[:60]))
    await pg.click("table.orders [data-action=dClear]"); await pg.wait_for_timeout(40); R.append(("cleared rows", await rows()))
    await pg.select_option("#fD","all"); await pg.wait_for_timeout(40); R.append(("status all rows", await rows()))
    await pg.select_option("#fD","open"); await pg.wait_for_timeout(40)
    await pg.evaluate("S.me='u3'; render()"); await pg.wait_for_timeout(40); R.append(("Ravi (own) rows", await rows()))
    await pg.screenshot(path="/tmp/filt.png", clip={"x":0,"y":0,"width":1280,"height":760})
    await pg.evaluate("S.me='u1'; dF.quick='short'; render()"); await pg.wait_for_timeout(40)
    await pg.locator(".dfilters").screenshot(path="/tmp/filtbar.png")
    for r in R: print(r)
    print("errors", errs); await b.close()
    b,pg,errs=await page_for(p,390); await pg.evaluate("S.me='u1'; location.hash='#demand'; render()"); await pg.wait_for_timeout(60)
    print("390 overflow:", await pg.evaluate("document.documentElement.scrollWidth>innerWidth+1")); await pg.locator(".dfilters").screenshot(path="/tmp/filtm.png"); await b.close()
asyncio.run(main())
