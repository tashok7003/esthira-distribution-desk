"""Impeccable craft-floor / Operate checks that a script can make (see CLAUDE.md 10h)."""
import asyncio, json, sys, harness
from playwright.async_api import async_playwright
SCREENS=["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog","admin","profile"]
SCAN=r"""() => {
 const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'};
 const o={side:[],glyph:[],grayOnTint:[],nums:[],slow:[]};
 for (const e of document.querySelectorAll('.app *, dialog *')) { if(!vis(e)) continue; const cs=getComputedStyle(e);
   const L=parseFloat(cs.borderLeftWidth), R=parseFloat(cs.borderRightWidth), T=parseFloat(cs.borderTopWidth);
   if ((L>=2 && R===0 && T===0) || (R>=2 && L===0 && T===0)) o.side.push(e.tagName+'.'+[...e.classList].join('.'));
   for (const ps of ['::before','::after']) { const c=getComputedStyle(e,ps).content; if (c && c!=='none' && c!=='normal' && /^"[←-⯿■-◿•·⋯…×]"$/.test(c)) o.glyph.push(e.tagName+'.'+e.className+ps+' '+c); }
   const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
   if (own && /^[←-⇿•⋯…×⚠✓+]$/.test(own) && (e.closest('button,a')||e.matches('span,i'))) o.glyph.push(e.tagName+'.'+e.className+' "'+own+'" in '+((e.closest('button,a')||{}).className||''));
   if (own && /^(.)\s/.test(own) && /^[←-⇿•⚠+×]/.test(own) && e.closest('button,a')) o.glyph.push('lead "'+own.slice(0,12)+'" in '+e.closest('button,a').className);
   // grey secondary text on a tinted (coloured) callout
   if (own && cs.color.match(/\d+/g)) { const [r,g,b]=cs.color.match(/\d+/g).map(Number); const grey=Math.max(r,g,b)-Math.min(r,g,b)<12 && r>70 && r<170;
     if (grey) { let p=e; while(p && p!==document.body){ const bg=getComputedStyle(p).backgroundColor.match(/\d+(\.\d+)?/g); if(bg && (bg.length<4||+bg[3]>0.2)){ const [R2,G2,B2]=bg.map(Number); if (Math.max(R2,G2,B2)-Math.min(R2,G2,B2)>14) o.grayOnTint.push((p.className||p.tagName)+' > '+(e.className||e.tagName)); break; } p=p.parentElement; } } }
 }
 for (const td of document.querySelectorAll('td.n, th.n')) if (vis(td) && !getComputedStyle(td).fontVariantNumeric.includes('tabular')) o.nums.push(td.textContent.trim().slice(0,10));
 for (const s of document.styleSheets) for (const r of s.cssRules) { const t=r.cssText; const m=t.match(/(?:transition(?:-duration)?|animation(?:-duration)?):[^;]*?\b(0?\.[3-9]\d*|[1-9]\d*(?:\.\d+)?)s\b/); if (m && !/scroll\(|view\(|animation-timeline/.test(t)) o.slow.push(t.slice(0,90)); }
 o.selection=[...document.styleSheets].some(s=>[...s.cssRules].some(r=>r.cssText.includes('::selection')));
 o.caret=getComputedStyle(document.querySelector('#gq')).caretColor; o.scrollbar=getComputedStyle(document.documentElement).scrollbarColor;
 for (const k of ['side','glyph','grayOnTint','nums','slow']) o[k]=[...new Set(o[k])];
 return o; }"""
async def main():
  async with async_playwright() as p:
    b,pg,e = await harness.page_for(p, 1280)
    agg={}
    for u in ["u1","u3","u6","u7","u8"]:
      for s in SCREENS:
        await pg.evaluate(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{s}'); render()")
        r=await pg.evaluate(SCAN)
        for k,v in r.items():
          if isinstance(v,list): agg.setdefault(k,set()).update(v)
          else: agg[k]=v
    for d in ["newOrder","user"]:
      await pg.evaluate(f"MOD.{d}()"); r=await pg.evaluate(SCAN); [agg[k].update(v) for k,v in r.items() if isinstance(v,list)]; await pg.evaluate("closeModal()")
    out={k:(sorted(v) if isinstance(v,set) else v) for k,v in agg.items()}
    json.dump(out, open(sys.argv[1] if len(sys.argv)>1 else "/tmp/imp.json","w"), indent=1)
    for k,v in out.items(): print(k, len(v) if isinstance(v,list) else v, (v[:6] if isinstance(v,list) else ""))
    await b.close()
asyncio.run(main())
