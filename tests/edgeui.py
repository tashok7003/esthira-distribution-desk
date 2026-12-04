import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
PAGES=["dashboard","demand","inventory","count","delivery","payments","aging","alerts","retailers","catalog","admin"]
async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p,320)
    await pg.evaluate("""S.retailers[0].name='Sri Venkateshwara Cycle and Electric Mobility Distributors Pvt Ltd Hosur Road Branch'; S.retailers[0].owner='A'.repeat(60);""")
    over=[]
    for r in PAGES:
      await pg.evaluate(f"location.hash='#{r}'; render()"); await pg.wait_for_timeout(40)
      if await pg.evaluate("document.documentElement.scrollWidth>window.innerWidth+1"): over.append(r)
    print("320px + long names, page sideways scroll on:", over or "none")
    await pg.evaluate("location.hash='#demand'"); await pg.wait_for_timeout(60); await pg.screenshot(path="/tmp/e320.png")
    # empty data
    await pg.evaluate("seed(); S.me='u1'; S.orders=[]; S.units=[]; S.deliveries=[]; S.receipts=[]; S.returns=[]; S.adjust=[]; S.activity=[]; recomputeMoney();")
    for r in PAGES:
      await pg.evaluate(f"location.hash='#{r}'; render()"); await pg.wait_for_timeout(30)
    print("empty data, all screens: errors", errs or "none")
    # double-click on Save receipt
    await pg.evaluate("seed(); S.me='u8'; location.hash='#payments'; render()"); await pg.wait_for_timeout(60)
    await pg.click("[data-action=receiptModal] >> nth=0"); await pg.fill("#rc-a","1000"); await pg.select_option("#rc-m","UPI"); await pg.fill("#rc-r","UPIDBL1234"); await pg.select_option("#rc-b",index=1)
    n=await pg.evaluate("S.receipts.length"); await pg.dblclick("[data-action=doReceipt]"); await pg.wait_for_timeout(100)
    print("double-click Save receipt -> receipts added:", await pg.evaluate("S.receipts.length")-n)
    # 6th photo in UI
    await pg.evaluate("seed(); S.me='u7'; location.hash='#delivery'; render()"); await pg.wait_for_timeout(60)
    await pg.click("[data-action=handoverModal]"); 
    import base64
    png=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
    files=[{"name":f"p{i}.png","mimeType":"image/png","buffer":png} for i in range(6)]
    await pg.set_input_files("#ph-in", files); await pg.wait_for_timeout(300)
    print("6 photos at once ->", await pg.inner_text("#err"), "| kept:", await pg.evaluate("draftPhotos.length"))
    await b.close()
asyncio.run(main())
