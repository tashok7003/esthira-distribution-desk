import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""v4.8: premium pass (Impeccable Operate: precision inside the Apple world)."""
import asyncio, sys
sys.path.insert(0, HERE)
from harness import *
res=[]
def t(n, ok, info=""): res.append(ok); print(("PASS " if ok else "FAIL ")+n+(f"  [{info}]" if info!="" else ""))
async def main():
  async with async_playwright() as p:
    for w in (1280, 1440, 1920):
      b,pg,e = await page_for(p, w); await pg.set_viewport_size({"width":w,"height":900})
      r = await pg.evaluate("(()=>{const g=document.querySelector('#view .grid.two'); return [getComputedStyle(g).gridTemplateColumns.split(' ').length, g.children.length, !!g.querySelector('.lifecycle,h2.sect')]})()")
      t(f"Today at {w}px: two work areas side by side, and nothing else falls into that grid", r == [2, 2, False], r)
      await b.close()
    b,pg,e = await page_for(p, 1440); await pg.set_viewport_size({"width":1440,"height":900})
    E = lambda js: pg.evaluate(js)
    t("lifecycle tiles: no label spills out of its tile", await E("[...document.querySelectorAll('.lifecycle .step')].every(s=>[...s.querySelectorAll('.pill')].every(p=>p.getBoundingClientRect().right<=s.getBoundingClientRect().right+0.5))"))
    t("cards sit on a hairline rim plus a soft two-layer shadow", await E("getComputedStyle(document.querySelector('#view .card')).boxShadow.split('rgba').length>=4"))
    t("the current screen in the sidebar is tinted with the accent, not grey", await E("(()=>{const s=getComputedStyle(document.querySelector('nav.side a.on')).backgroundColor; let c=s.match(/[\\d.]+/g).map(Number); if (s.startsWith('color(')) c=c.map(x=>x*255); return c[2]>c[0]+8})()"))
    t("big figures use tabular numerals", await E("getComputedStyle(document.querySelector('.lifecycle b')).fontVariantNumeric.includes('tabular')"))
    await E("window.scrollTo(0,600)"); await pg.wait_for_timeout(400)
    h = await E("(()=>{const d=document.querySelector('.edgebar > div').getBoundingClientRect(); return Math.round(d.bottom)})()")
    t("collapsed title bar is a full 52px bar", 48 <= h <= 56, h)
    await E("window.scrollTo(0,0); history.replaceState(null,'','#payments'); S.me='u8'; render()"); await pg.wait_for_timeout(300)
    await pg.hover("#view tbody tr"); await pg.wait_for_timeout(200)
    t("table rows answer the pointer with a quiet tint", await E("getComputedStyle(document.querySelector('#view tbody tr:hover > td')).backgroundColor") != "rgba(0, 0, 0, 0)")
    t("no page errors", not e, e[:2]); await b.close()
    b,pg,e = await page_for(p, 390, is_mobile=True, has_touch=True)
    t("phone: cards keep 16px insides", await pg.evaluate("getComputedStyle(document.querySelector('#view .card')).paddingLeft") == "16px")
    await b.close()
  print(f"\n{sum(res)}/{len(res)} passed")
asyncio.run(main())
