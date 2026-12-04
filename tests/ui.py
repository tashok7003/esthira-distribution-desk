import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
sys.path.insert(0,HERE)
from harness import *
async def main():
  async with async_playwright() as p:
    R=[]
    b,pg,errs=await page_for(p)
    await pg.evaluate("location.hash='#payments'"); await pg.wait_for_timeout(100)
    btn=pg.locator("[data-action=receiptModal]").first; await btn.focus(); await btn.press("Enter"); await pg.wait_for_timeout(100)
    inside=True
    for i in range(40):
      await pg.keyboard.press("Tab")
      if not await pg.evaluate("document.getElementById('modal').contains(document.activeElement) || document.activeElement === document.body || !document.activeElement"): inside=False; break
    R.append(("QA-11 focus never reaches the page behind the dialog (page is inert)", inside))
    R.append(("dialog is a native modal <dialog>", await pg.evaluate("document.getElementById('modal').tagName==='DIALOG' && document.getElementById('modal').matches(':modal')")))
    await pg.fill("#rc-a","500"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(50)
    R.append(("UX discard prompt on dirty Esc", await pg.locator("#discardbar").count()==1))
    await pg.click("[data-action=forceClose]"); await pg.wait_for_timeout(50)
    R.append(("QA-21 focus returns to trigger", await pg.evaluate("document.activeElement && document.activeElement.dataset.action==='receiptModal'")))
    R.append(("A11y dialog labelled", await pg.evaluate("document.getElementById('modal').getAttribute('aria-labelledby')==='mt'")))
    # thumbnails keyboard reachable
    await pg.evaluate("location.hash='#delivery'"); await pg.wait_for_timeout(80)
    R.append(("QA-21 photo thumbs are buttons", await pg.evaluate("[...document.querySelectorAll('.thumb')].every(x=>x.tagName==='BUTTON')")))
    # downloads (PDF/CSV) do not throw
    for a in ["pickList"]:
      await pg.click(f"[data-action={a}]"); await pg.wait_for_timeout(300); await pg.evaluate("closeModal()")
    await pg.evaluate("location.hash='#payments'"); await pg.wait_for_timeout(50)
    await pg.click("[data-action=statement] >> nth=0"); await pg.wait_for_timeout(100); await pg.click("[data-action=statementPdf]"); await pg.wait_for_timeout(300); await pg.evaluate("closeModal()")
    R.append(("PDF exports no errors", not errs))
    # reset confirmation
    # v4.5: reset-demo removed from the app; sign out everywhere needs a confirmation instead
    await pg.evaluate("location.hash='#profile'"); await pg.wait_for_timeout(700); await pg.click("[data-action=signOutAll]"); await pg.wait_for_timeout(200)
    R.append(("Sign out on all devices asks first", await pg.evaluate("DLG().open && S.signedIn")))
    await pg.evaluate("closeModal()")
    await b.close()
    b,pg,errs=await page_for(p,390)
    over=[]
    for r in ["dashboard","demand","inventory","count","delivery","payments","aging","alerts","retailers","catalog","admin"]:
      await pg.evaluate(f"location.hash='#{r}'"); await pg.wait_for_timeout(60)
      if await pg.evaluate("document.documentElement.scrollWidth>window.innerWidth+1"): over.append(r)
    small=await pg.evaluate("[...document.querySelectorAll('#view .btn')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43).length")
    R.append(("UX 390px no page overflow "+str(over), not over)); R.append((f"UX 44px buttons ({small} small)", small==0))
    await pg.evaluate("location.hash='#demand'"); await pg.wait_for_timeout(60); await pg.screenshot(path="/tmp/mob_demand.png")
    R.append(("mobile no JS errors", not errs))
    for n,ok in R: print("PASS" if ok else "FAIL", n)
    await b.close()
asyncio.run(main())
