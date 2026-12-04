import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p)
    await pg.evaluate("S.me='u3'; location.hash='#aging'; render()"); await pg.wait_for_timeout(80)
    sn=await pg.evaluate("heldAt('r1')[0].serial")
    await pg.click("[data-action=saleModal][data-rid=r1]"); await pg.fill("#sl-scan", sn.lower()); await pg.press("#sl-scan","Enter")
    print("scan ticks:", await pg.inner_text("#sl-cnt")); await pg.click("[data-action=doSale]"); await pg.wait_for_timeout(80)
    print("sale saved:", await pg.evaluate(f"U('{sn}').status"), "| toast:", (await pg.locator(".toast").last.inner_text())[:80].replace("\n"," "))
    held=await pg.evaluate("heldAt('r1').map(u=>u.serial)")
    await pg.click("[data-action=visitModal][data-rid=r1]"); await pg.fill("#vs-t", "\n".join(held[1:]))
    await pg.click("#vs-go"); await pg.wait_for_timeout(60)
    print("visit result:", (await pg.inner_text("#vs-res"))[:120].replace("\n"," "))
    await pg.click("#vs-go"); await pg.wait_for_timeout(80)
    print("after visit:", await pg.evaluate(f"U('{held[0]}').status"), await pg.evaluate("S.visits.length"))
    await pg.evaluate("location.hash='#inventory'"); await pg.wait_for_timeout(80)
    print("inventory matrix present:", await pg.locator("text=Units at stores").count())
    await pg.evaluate("location.hash='#retailers'"); await pg.wait_for_timeout(60)
    print("retailers 'In store' column:", await pg.locator("th:has-text('In store')").count())
    print("errors:", errs)
    await b.close()
asyncio.run(main())
