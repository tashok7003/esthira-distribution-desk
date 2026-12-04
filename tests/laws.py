import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""10 UX laws: measurements over every screen x every user, key forms, and timings.
Usage: PROTO=<path to index.html> python3 laws.py [out.json]"""
import asyncio, sys, json, os, statistics as st
sys.path.insert(0, HERE)
from harness import *
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "laws_out.json")

SCAN = r"""
(() => {
  const view = document.getElementById('view'), vh = innerHeight;
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('details:not([open]) > :not(summary)') && !e.closest('[hidden]'); };
  const INT = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex="0"]';
  const all = [...view.querySelectorAll(INT)].filter(vis);
  const above = all.filter(e => e.getBoundingClientRect().top < vh);
  // inline text links inside running text are exempt from target size (WCAG 2.5.8)
  const inlineLink = e => e.tagName === 'A' && !e.classList.contains('btn') && e.closest('p, li, td, .hint, .small, .muted') && (e.parentElement.textContent.trim().length > e.textContent.trim().length + 3);
  const small = all.filter(e => { const r = e.getBoundingClientRect(); return !inlineLink(e) && e.tagName !== 'TD' && (r.width < 24 || r.height < 24); })
    .map(e => (e.tagName + '.' + (e.className || '') + ' "' + (e.textContent || e.value || e.ariaLabel || '').trim().slice(0, 18) + '" ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)));
  const small44 = all.filter(e => { const r = e.getBoundingClientRect(); return !inlineLink(e) && (r.height < 44); }).length;
  const prim = [...view.querySelectorAll('.btn.primary')].filter(vis);
  const tables = [...view.querySelectorAll('table')].filter(vis).map(t => t.querySelectorAll('thead th').length);
  // red: text or background in the "bad" family
  const rgb = v => v.replace(/\s/g, '');
  const BAD = [rgb(getComputedStyle(document.documentElement).getPropertyValue('--bad').trim())];
  const els = [...view.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim() && vis(e));
  const tmp = document.createElement('i'); document.body.append(tmp); tmp.style.color = 'var(--bad)'; const badC = getComputedStyle(tmp).color; tmp.style.color = 'var(--warn)'; const warnC = getComputedStyle(tmp).color; tmp.remove();
  const red = els.filter(e => getComputedStyle(e).color === badC).length, amber = els.filter(e => getComputedStyle(e).color === warnC).length;
  const pills = [...view.querySelectorAll('.pill')].filter(vis), pillTones = {}; pills.forEach(p => { const k = [...p.classList].find(c => c !== 'pill') || 'none'; pillTones[k] = (pillTones[k] || 0) + 1; });
  // contrast of every visible text leaf against its effective background
  const parse = c => { const n = (c.match(/[\d.]+/g) || []).map(Number); return c.startsWith('color(srgb') ? [n[0]*255, n[1]*255, n[2]*255].concat(n.length > 3 ? [n[3]] : []) : n; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const bgOf = e => { for (let x = e; x; x = x.parentElement){ const c = parse(getComputedStyle(x).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > .5)) return c; } return [255, 255, 255]; };
  const fails = [];
  els.forEach(e => { const cs = getComputedStyle(e); const fg = parse(cs.color); if (fg.length === 4 && fg[3] < .5) return; const a = lum(fg), b = lum(bgOf(e)); const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = size >= 24 || (bold && size >= 18.66);
    if (ratio < (large ? 3 : 4.5)) fails.push(e.tagName + '.' + e.className + ' "' + e.textContent.trim().slice(0, 20) + '" ' + ratio.toFixed(2)); });
  const sizes = new Set(els.map(e => getComputedStyle(e).fontSize)), colors = new Set(els.map(e => getComputedStyle(e).color));
  const radii = new Set([...view.querySelectorAll('.btn, .card, .pill, input, select, .kpi, .bucket')].filter(vis).map(e => getComputedStyle(e).borderTopLeftRadius));
  // longest flat list / table without grouping
  const lists = [...view.querySelectorAll('ul, ol, tbody')].filter(vis).map(l => [...l.children].filter(vis).length);
  return {n: all.length, above: above.length, small, small44, prim: prim.length, primAbove: prim.filter(e => e.getBoundingClientRect().top < vh).length,
    tables, red, amber, leaves: els.length, pills: pills.length, pillTones, fails, fonts: [...sizes], colors: colors.size, radii: [...radii], longest: Math.max(0, ...lists),
    h: document.documentElement.scrollHeight};
})()
"""

FORMS = r"""
(() => {
  const d = document.getElementById('modal'); if (!d.open) return null;
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const f = [...d.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')].filter(vis);
  const pre = f.filter(e => e.tagName === 'SELECT' ? true : e.value.trim() !== '').length;
  const gaps = [], wrong = [];
  f.forEach(e => { const l = e.id && d.querySelector(`label[for="${e.id}"]`); if (!l) return; const a = l.getBoundingClientRect(), b = e.getBoundingClientRect();
    const gap = Math.round(b.top - a.bottom); if (a.bottom <= b.top + 2) gaps.push(gap);
    // proximity: is the label closer to its own field than to any other field?
    const dist = x => { const r = x.getBoundingClientRect(); return Math.hypot(Math.max(0, r.left - a.right, a.left - r.right), Math.max(0, r.top - a.bottom, a.top - r.bottom)); };
    const own = dist(e), other = Math.min(...f.filter(x => x !== e).map(dist), 1e9); if (own > other) wrong.push(l.textContent.trim().slice(0, 30)); });
  const unl = f.filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')).map(e => e.id);
  const btns = [...d.querySelectorAll('button')].filter(vis).length, prim = [...d.querySelectorAll('.btn.primary')].filter(vis).length;
  return {title: document.getElementById('mt').textContent, fields: f.length, prefilled: pre, empty: f.length - pre, maxGap: Math.max(0, ...gaps), wrong, unlabelled: unl, buttons: btns, primary: prim, checkboxes: [...d.querySelectorAll('input[type=checkbox]')].filter(vis).length};
})()
"""

async def main():
  path = os.environ.get("PROTO", os.path.join(HERE, "..", "prototype", "dist", "index.html"))
  async with async_playwright() as p:
    b, pg, errs = await page_for(p, 1280); out = {"screens": {}, "phone": {}, "forms": {}, "timing": {}, "nav": {}, "jakob": {}}
    users = await pg.evaluate("S.users.map(u=>[u.id,u.role])")
    for uid, role in users:
      pages = await pg.evaluate(f"(S.me='{uid}', NAV[role()] || PAGES.map(p=>p[0]))")
      out["nav"][role] = len(pages)
      for page in pages:
        await pg.evaluate(f"closeModal(); S.me='{uid}'; history.replaceState(null,'','#{page}'); render(); window.scrollTo(0,0)")
        out["screens"][f"{role}/{page}"] = await pg.evaluate(SCAN)
        # render time (Doherty): median of 5
        ts = await pg.evaluate("(()=>{const t=[];for(let i=0;i<5;i++){const a=performance.now();render();t.push(performance.now()-a);}return t;})()")
        out["timing"][f"render {role}/{page}"] = round(st.median(ts), 1)
    # phone
    await pg.set_viewport_size({"width": 390, "height": 844})
    for uid, role in users:
      for page in ["dashboard", "demand", "delivery", "aging"]:
        ok = await pg.evaluate(f"(S.me='{uid}', (NAV[role()]||[]).includes('{page}'))")
        if not ok: continue
        await pg.evaluate(f"closeModal(); S.me='{uid}'; history.replaceState(null,'','#{page}'); render(); window.scrollTo(0,0)")
        r = await pg.evaluate(SCAN); out["phone"][f"{role}/{page}"] = {"n": r["n"], "under44": r["small44"], "small24": r["small"], "h": r["h"]}
    await pg.set_viewport_size({"width": 1280, "height": 800})
    # forms (Tesler, proximity, Hick inside dialogs)
    await pg.evaluate("S.me='u1'; seed(); S.me='u1'; render()")
    calls = {
      "New order": "MOD.newOrder()",
      "Dispatch": "MOD.dispatch(S.orders.find(o => live(o) && o.lines.some(l => resOf(l).length)).id)",
      "Record receipt": "MOD.receipt(S.retailers[0].id)",
      "Record sale": "MOD.sale(S.retailers.find(r=>heldAt(r.id).length).id)",
      "Store visit": "MOD.visit(S.retailers.find(r=>heldAt(r.id).length).id)",
      "Add ready cycles": "MOD.addUnits()",
      "Confirm handover": "MOD.handover(S.deliveries.find(d=>d.status==='dispatched').id)",
      "Approve order": "MOD.approve(S.orders.find(o=>o.approval==='Pending').id)",
      "Inspect return": "MOD.inspect(S.units.find(u=>u.status==='inspection').serial)",
    }
    for name, js in calls.items():
      await pg.evaluate("closeModal(); history.replaceState(null,'','#dashboard'); render()")
      try:
        t0 = await pg.evaluate(f"(()=>{{const a=performance.now(); {js}; return performance.now()-a}})()")
        out["forms"][name] = await pg.evaluate(FORMS); out["timing"]["open " + name] = round(t0, 1)
      except Exception as e: out["forms"][name] = {"error": str(e)[:120]}
    await pg.evaluate("closeModal()")
    # interaction timings: search keystroke, save with 10x stock
    await pg.evaluate("S.me='u2'; history.replaceState(null,'','#dashboard'); render()")
    ks = []
    for q in ["O", "OR", "ORD", "ORD-", "ORD-1", "ride", "speed", "0001"]:
      ks.append(await pg.evaluate(f"(()=>{{const a=performance.now(); searchBox('{q}'); return performance.now()-a}})()"))
    out["timing"]["search keystroke (max of 8)"] = round(max(ks), 1)
    # scale: 10x the cycles in stock and 10x activity, then re-render heavy screens
    n0 = await pg.evaluate("S.units.length")
    await pg.evaluate("""(()=>{ const base = S.units.filter(u=>u.status==='ready'); const extra = []; for (let k=0;k<10;k++) S.units.slice().forEach((u,i)=>{ if (extra.length > 2500) return; extra.push({...structuredClone(u), id:'X'+k+'_'+i, serial:u.serial+'X'+k, status:'ready', lid:null, events:[]}); });
      S.units.push(...extra); S.activity.push(...structuredClone(S.activity.slice(0,200)).map(a=>({...a, seq:seq()}))); })()""")
    out["timing"]["units at scale"] = await pg.evaluate("S.units.length")
    for page in ["dashboard", "demand", "inventory", "aging", "delivery"]:
      await pg.evaluate(f"S.me='u1'; history.replaceState(null,'','#{page}')")
      ts = await pg.evaluate("(()=>{const t=[];for(let i=0;i<3;i++){const a=performance.now();render();t.push(performance.now()-a);}return t;})()")
      out["timing"][f"render at scale /{page}"] = round(st.median(ts), 1)
    ks = [await pg.evaluate(f"(()=>{{const a=performance.now(); searchBox('{q}'); return performance.now()-a}})()") for q in ["X1", "0001X", "ride"]]
    out["timing"]["search keystroke at scale (max)"] = round(max(ks), 1)
    # Jakob checks
    await pg.evaluate("seed(); S.me='u1'; history.replaceState(null,'','#dashboard'); render()")
    j = {}
    j["nav on the left / brand top-left"] = await pg.evaluate("(()=>{const n=document.getElementById('nav').getBoundingClientRect(); return n.left < 20 && n.width < 260})()")
    j["search at the top"] = await pg.evaluate("document.getElementById('gq').getBoundingClientRect().top < 80")
    await pg.evaluate("MOD.receipt(S.retailers[0].id)"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(80)
    j["Esc closes a clean dialog"] = await pg.evaluate("!document.getElementById('modal').open")
    await pg.evaluate("MOD.receipt(S.retailers[0].id)"); await pg.fill("#modal input >> nth=0", "5"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(80)
    j["Esc on edited dialog asks before discarding"] = await pg.evaluate("document.getElementById('modal').open && /unsaved/i.test(document.getElementById('modal').textContent)")
    await pg.evaluate("closeModal(true)") if await pg.evaluate("typeof closeModal") == "function" else None
    await pg.evaluate("document.getElementById('modal').open && document.getElementById('modal').close()")
    await pg.click("#nav a[href='#demand']"); await pg.click("#nav a[href='#delivery']"); await pg.go_back(); await pg.wait_for_timeout(100)
    j["browser Back goes to previous screen"] = await pg.evaluate("location.hash") == "#demand"
    j["links look like links (underlined)"] = await pg.evaluate("(()=>{const a=[...document.querySelectorAll('#view a:not(.btn)')].filter(e=>e.offsetWidth); return a.length===0 || a.filter(e=>getComputedStyle(e).textDecorationLine.includes('underline')).length/a.length > .8})()")
    j["primary button = filled, secondary = outlined"] = await pg.evaluate("(()=>{const p=document.querySelector('.btn.primary'), s=document.querySelector('.btn:not(.primary)'); return !!p && !!s && getComputedStyle(p).backgroundColor !== getComputedStyle(s).backgroundColor})()")
    j["Ctrl/Cmd+K opens search"] = (await pg.keyboard.press("Control+k")) is None and await pg.evaluate("document.activeElement.id === 'gq'")
    j["Indian number format (lakh)"] = await pg.evaluate("rs(154000).includes('1,54,000') || rs(154000).includes('1.54')")
    j["dates as 24 Nov (no ambiguous 11/24)"] = await pg.evaluate("/^\\d{1,2} [A-Z][a-z]{2}/.test(fmtD(0))")
    out["jakob"] = j
    out["errors"] = errs
    json.dump(out, open(OUT, "w"), indent=1); print("saved", OUT, "errors", errs[:3])
    await b.close()
asyncio.run(main())
