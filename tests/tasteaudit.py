"""Taste-skill checks that apply to an internal app (references/system.md, motion.md, copy.md)."""
import asyncio, json, sys, harness
from playwright.async_api import async_playwright
SCREENS=["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog","admin","profile"]
ROLES=["u1","u2","u3","u6","u7","u8","u9"]
SCAN = r"""() => {
 const vis = e => { const r=e.getBoundingClientRect(), cs=getComputedStyle(e); return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&e.closest('[hidden]')===null; };
 const out = {small:[], caps:[], excl:[], labels:[], vague:[], nest:[], heads:[], violet:[], tabidx:[], unnamed:[], prim:0};
 const root = document.querySelector('.app');
 const leaves = [...root.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType===3 && n.textContent.trim()));
 for (const e of leaves){ const cs=getComputedStyle(e), fs=parseFloat(cs.fontSize), t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ');
   if (fs < 13 && !e.closest('svg')) out.small.push(fs+'px '+(e.className||e.tagName)+': '+t.slice(0,30));
   if (cs.textTransform==='uppercase' || parseFloat(cs.letterSpacing)>0.5) out.caps.push(t.slice(0,30));
   if (/!(\s|$)/.test(t)) out.excl.push(t.slice(0,60)); }
 for (const b of root.querySelectorAll('button, a.btn, [role=button]')) if (vis(b)) { const l=(b.getAttribute('aria-label')||b.textContent).trim().replace(/\s+/g,' '); out.labels.push(l);
   if (/^(learn more|read more|more|discover|explore|click here|details|go|ok|view)$/i.test(l)) out.vague.push(l);
   if (!l && !b.querySelector('svg[aria-label],img[alt]')) out.unnamed.push(b.outerHTML.slice(0,80)); }
 for (const c of root.querySelectorAll('input,select,textarea')) if (vis(c) && !(c.labels&&c.labels.length) && !c.getAttribute('aria-label')) out.unnamed.push('field '+(c.id||c.name));
 out.prim = [...root.querySelectorAll('#view .btn.primary')].filter(vis).length;
 // nesting: boxes with their own ground or border inside boxes inside boxes
 const boxy = e => { const cs=getComputedStyle(e); const bg=cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&cs.backgroundColor!=='transparent'; const bd=parseFloat(cs.borderTopWidth)>0&&parseFloat(cs.borderLeftWidth)>0&&parseFloat(cs.borderRightWidth)>0; return (bg||bd) && e.getBoundingClientRect().width>120 && !/^(BUTTON|INPUT|SELECT|TEXTAREA|A|TD|TH|TR|TABLE|THEAD|TBODY|SPAN|B|LABEL|OPTION|SUMMARY)$/.test(e.tagName) && !e.classList.contains('pill') && !e.classList.contains('btn'); };
 for (const e of document.querySelectorAll('#view *')) if (vis(e) && boxy(e)) { let d=0, p=e; while ((p=p.parentElement) && p.id!=='view') if (boxy(p)) d++; if (d>=2) out.nest.push(e.tagName+'.'+[...e.classList].join('.')+' in '+d); }
 const hs=[...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).map(h=>+h.tagName[1]); for (let i=1;i<hs.length;i++) if (hs[i]>hs[i-1]+1) out.heads.push(hs.slice(0,i+1).join('>'));
 const firstH=[...document.querySelectorAll('h1,h2,h3')][0]; out.firstHeading=firstH?firstH.tagName+' '+firstH.textContent.trim().slice(0,30):'';
 out.tabidx=[...document.querySelectorAll('[tabindex]')].filter(e=>+e.getAttribute('tabindex')>0).length;
 // violet: any computed colour with hue 270-330 and real saturation
 const hue = c => { const m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/); if(!m) return null; let [r,g,b]=m.slice(1,4).map(x=>x/255); const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn; if (d<.12) return null; let h = mx===r?((g-b)/d)%6 : mx===g?(b-r)/d+2 : (r-g)/d+4; h*=60; if(h<0)h+=360; return h; };
 for (const e of document.querySelectorAll('.app *')) if (vis(e)) { const cs=getComputedStyle(e); for (const p of ['color','backgroundColor','borderTopColor']) { const h=hue(cs[p]); if (h!==null && h>=270 && h<=330) { out.violet.push(p+' '+cs[p]+' '+e.tagName+'.'+e.className); break; } } }
 out.violet=[...new Set(out.violet)].slice(0,8); out.nest=[...new Set(out.nest)]; out.small=[...new Set(out.small)]; out.caps=[...new Set(out.caps)];
 return out; }"""
async def main():
  async with async_playwright() as p:
    b,pg,e = await harness.page_for(p, 1440); await pg.set_viewport_size({"width":1440,"height":900})
    agg = {k:set() for k in ["small","caps","excl","vague","nest","heads","violet","unnamed"]}; labels=set(); prim=[]; first=set(); tab=0
    for u in ROLES:
      for s in SCREENS:
        await pg.evaluate(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{s}'); render()")
        r = await pg.evaluate(SCAN)
        for k in agg: agg[k] |= set(f"{s}: {x}" if k in ("nest","heads","prim") else x for x in r[k])
        labels |= set(r["labels"]); prim.append((u,s,r["prim"])); first.add(r["firstHeading"]); tab += r["tabidx"]
    # motion facts
    mot = await pg.evaluate("""(()=>{const s=getComputedStyle(document.documentElement); const b=document.querySelector('.btn'); const cs=getComputedStyle(b);
      return {spring:s.getPropertyValue('--spring').slice(0,60), lively:s.getPropertyValue('--spring-lively').slice(0,60), btnTransition:cs.transition.slice(0,160),
      infinite:[...document.getAnimations()].filter(a=>a.effect&&a.effect.getTiming().iterations===Infinity).length, desc:!!document.querySelector('meta[name=description]')}})()""")
    await b.close()
    b,pg,e2 = await harness.page_for(p, 390, is_mobile=True, has_touch=True); await pg.set_viewport_size({"width":390,"height":844})
    close=set()
    for u in ["u3","u6","u8"]:
      for s in ["dashboard","demand","delivery","aging","payments","profile"]:
        await pg.evaluate(f"closeModal(); S.me='{u}'; history.replaceState(null,'','#{s}'); render()")
        r = await pg.evaluate("""(()=>{const T=[...document.querySelectorAll('.app a[href], .app button, .app input, .app select, .app summary')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('p,li,td')||e.matches('.btn')}).map(e=>[e,e.getBoundingClientRect()]);
          const bad=[]; for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i][1],c=T[j][1]; const dx=Math.max(0,Math.max(a.left,c.left)-Math.min(a.right,c.right)), dy=Math.max(0,Math.max(a.top,c.top)-Math.min(a.bottom,c.bottom)); const g=Math.max(dx,dy); if(g<8 && Math.min(a.height,c.height)<44 && !(dx===0&&dy===0&&(T[i][0].contains(T[j][0])||T[j][0].contains(T[i][0])))) bad.push((T[i][0].innerText||T[i][0].id||T[i][0].tagName).trim().slice(0,18)+' | '+(T[j][0].innerText||T[j][0].id||T[j][0].tagName).trim().slice(0,18)+' '+g.toFixed(0)+'px')} return bad})()""")
        close |= set(f"{s}: {x}" for x in r)
    await b.close()
    rep = {k:sorted(v) for k,v in agg.items()}; rep["prim_not_1"]=[x for x in prim if x[2]!=1]; rep["first_heading"]=sorted(first); rep["tabindex>0"]=tab; rep["motion"]=mot; rep["phone_targets_under_8px_apart"]=sorted(close); rep["button_labels"]=sorted(labels)
    json.dump(rep, open(sys.argv[1] if len(sys.argv)>1 else "/tmp/taste_audit.json","w"), indent=1)
    for k,v in rep.items():
      if k=="button_labels": print(f"button labels: {len(v)} distinct"); continue
      n = len(v) if isinstance(v,list) else v; print(f"{k}: {n if not isinstance(v,dict) else v}")
asyncio.run(main())
