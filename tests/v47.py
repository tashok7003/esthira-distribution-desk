import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""v4.7: Impeccable polish (Operate mode) checks."""
import asyncio, json, subprocess, sys
sys.path.insert(0, HERE)
from harness import *
res=[]
def t(n, ok, info=""): res.append(ok); print(("PASS " if ok else "FAIL ")+n+(f"  [{info}]" if info!="" else ""))
subprocess.run([sys.executable, os.path.join(HERE, "impaudit.py"), "/tmp/imp_v47.json"], capture_output=True, timeout=500)
r = json.load(open("/tmp/imp_v47.json"))
t("no Unicode glyph standing in for an icon (5 roles x 11 screens + 2 dialogs)", not r["glyph"], r["glyph"][:4])
t("no grey secondary text on a coloured callout", not r["grayOnTint"], r["grayOnTint"][:4])
t("no one-sided coloured bar on a box", not r["side"], r["side"][:4])
t("numbers in table columns use tabular figures", not r["nums"], r["nums"][:4])
t("text selection is themed", r["selection"])
t("caret uses the action colour", r["caret"] == "rgb(0, 113, 227)", r["caret"])
t("scrollbars are themed", r["scrollbar"] != "auto", r["scrollbar"])
async def main():
  async with async_playwright() as p:
    b,pg,e = await page_for(p, 1280)
    E = lambda js: pg.evaluate(js)
    await E("history.replaceState(null,'','#demand'); render()")
    t("'+' buttons carry a drawn plus icon", await E("[...document.querySelectorAll('#view .btn')].filter(b=>/New order/.test(b.textContent)).every(b=>b.querySelector('svg.ico') && !b.textContent.includes('+'))"))
    t("the more-actions button is a drawn icon with a name", await E("[...document.querySelectorAll('[aria-label^=\"More actions\"]')].every(b=>b.querySelector('svg.ico') && b.textContent.trim()==='')"))
    await E("history.replaceState(null,'','#retailers'); render()")
    t("class trend arrows are drawn icons, still announced", await E("[...document.querySelectorAll('#view span[role=img]')].filter(s=>/in 30 days/.test(s.getAttribute('aria-label'))).every(s=>s.querySelector('svg.ico'))"))
    t("match chips use a drawn chevron", await E("(()=>{const c=document.createElement('button'); c.className='ichip'; document.body.append(c); const cs=getComputedStyle(c,'::after'); const ok=cs.content==='\"\"' && (cs.maskImage||cs.webkitMaskImage).includes('svg'); c.remove(); return ok})()"))
    await E("MOD.user()"); await pg.wait_for_timeout(50)
    d = await E("getComputedStyle(DLG()).transitionDuration")
    t("sheets open in 250 ms or less", all(float(x.strip()[:-1]) <= 0.25 for x in d.split(",")), d)
    await E("closeModal()")
    t("search results open in 250 ms or less", await E("(()=>{const g=document.querySelector('.gres'); const s=[...document.styleSheets].flatMap(x=>[...x.cssRules]).filter(r=>r.selectorText==='.gres:popover-open').map(r=>r.style.transitionDuration); return parseFloat(s.at(-1))<=0.25})()"))
    t("page change settles in 250 ms or less", await E("[...document.styleSheets].flatMap(x=>[...x.cssRules]).flatMap(r=>r.cssRules?[...r.cssRules]:[r]).filter(r=>r.selectorText==='::view-transition-new(page)').map(r=>parseFloat(r.style.animationDuration)).filter(x=>!isNaN(x)).at(-1)<=0.25"))
    t("checkboxes and radios take the action colour", await E("getComputedStyle(document.documentElement).accentColor") == "rgb(0, 113, 227)")
    t("no page errors", not e, e[:2])
    await b.close()
  print(f"\n{sum(res)}/{len(res)} passed")
asyncio.run(main())
