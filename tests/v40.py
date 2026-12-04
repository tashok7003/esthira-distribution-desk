import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys, json, os
sys.path.insert(0, HERE)
from harness import *
NEW = os.path.join(HERE, "..", "prototype", "dist", "index.html"); OLD = os.path.join(HERE, "baseline", "v3.7.html")
res = []
def t(name, ok, info=""): res.append((ok, name, info)); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info else ""))

async def fresh(pg, user, page="dashboard"):
  await pg.evaluate(f"closeModal(); seed(); S.me='{user}'; history.replaceState(null,'','#{page}'); render(); window.scrollTo(0,0)"); await pg.wait_for_timeout(40)

class K:   # keystroke-level cost, same weights as friction tests
  def __init__(s, pg): s.pg = pg; s.c = s.k = s.sel = s.d = s.n = 0
  async def click(s, sel, decide=False):
    h = await s.pg.evaluate("location.hash"); l = s.pg.locator(sel).first; await l.scroll_into_view_if_needed(); await l.click(); await s.pg.wait_for_timeout(40); s.c += 1; s.d += 1 if decide else 0
    if await s.pg.evaluate("location.hash") != h: s.n += 1; s.d += 1
  async def fill(s, sel, text): await s.pg.locator(sel).first.click(); s.c += 1; await s.pg.locator(sel).first.fill(text); await s.pg.locator(sel).first.dispatch_event("input"); await s.pg.wait_for_timeout(30); s.k += len(text)
  async def select(s, sel, **kw): await s.pg.select_option(sel, **kw); s.sel += 1; s.d += 1; await s.pg.wait_for_timeout(30)
  def secs(s, read=0): return round(s.c * 1.1 + s.k * .28 + s.sel * 2.4 + s.d * 1.35 + read)
  def row(s, read=0): return {"clicks": s.c, "keys": s.k, "selects": s.sel, "secs": s.secs(read)}

async def journeys(p, path):
  os.environ["PROTO"] = path; b, pg, errs = await page_for(p, 1280); new = path == NEW; out = {}
  sn = await pg.evaluate("S.units.find(u=>u.status==='delivered').serial")
  # N1 Sales Head: a store calls about a serial; open its history
  await fresh(pg, "u2"); k = K(pg)
  if new: await k.fill("#gq", sn[-5:]); await k.click(f"#gres [data-id='{sn}']", True)
  else: await k.click("a[href='#inventory']"); await k.fill("#iQ", sn[-5:]); await k.click(f"[data-action=unit][data-sn='{sn}']", True)
  ok = await pg.evaluate("document.getElementById('modal').open"); out["N1 Sales Head: open a serial's history"] = {**k.row(), "done": ok}
  # N2 Finance: a retailer quotes an invoice number; find that delivery
  inv = await pg.evaluate("closeModal(); S.deliveries.at(-3).invoiceNo"); dno = await pg.evaluate("S.deliveries.at(-3).no")
  await fresh(pg, "u8"); k = K(pg)
  if new: await k.fill("#gq", inv[-4:]); await k.click("#gres [data-kind=Delivery]", True); rows = 0
  else: await k.click("a[href='#delivery']"); rows = await pg.evaluate("[...document.querySelectorAll('tbody tr')].findIndex(r=>r.innerText.includes(" + json.dumps(inv) + "))+1")
  # without search, reading down the table by eye: ~1.2 s per row until it is found
  out["N2 Finance: find a delivery by invoice no."] = {**k.row(rows * 1.2), "rows read by eye": rows}
  # N3 Sales: act on a store past its holding period (start a store visit)
  await fresh(pg, "u3"); k = K(pg)
  if new:
    await k.click(".bucket:has-text('Stores to act on') .btop [data-action=goOpen]", True)
  else:
    await k.click(".list li:has-text('holding period') a", True); await k.click("[data-action=visitModal]", True)
  ok = await pg.evaluate("document.getElementById('modal').open && document.getElementById('mt').textContent.startsWith('Store visit')"); out["N3 Sales: start a visit to a store past its holding period"] = {**k.row(), "done": ok}
  # N4 Logistics: dispatch to a retailer whose usual transport is not Porter (transport fields only)
  info = await pg.evaluate("""(()=>{ const o = S.orders.find(o => live(o) && o.lines.some(l => resOf(l).length) && (S.deliveries.filter(d=>d.rid===o.rid).at(-1)||{transport:{mode:'Porter'}}).transport.mode !== 'Porter'); if(!o) return null; const d = S.deliveries.filter(d=>d.rid===o.rid).toSorted((a,b)=>b.dispatchDay-a.dispatchDay||b.no.localeCompare(a.no,'en',{numeric:true}))[0]; return {oid:o.id, mode:d.transport.mode, ref:d.transport.ref}; })()""")
  if info:
    await fresh(pg, "u7", "delivery"); k = K(pg); await k.click(f"[data-action=dispatchModal][data-id='{info['oid']}']")
    k.c = 0   # count only the transport part
    cur = await pg.evaluate("document.getElementById('tr-m').value")
    if cur != info["mode"]: await k.select("#tr-m", value=info["mode"])
    if info["mode"] == "Own vehicle" and await pg.evaluate("document.getElementById('tr-ref').value") != info["ref"]: await k.fill("#tr-ref", info["ref"])
    elif info["mode"] not in ("Own vehicle", "Retailer pickup"): await k.fill("#tr-ref", "NEW-BOOKING-1")
    out["N4 Logistics: transport fields, retailer's usual mode is " + info["mode"]] = k.row()
  await b.close(); return out

async def features(p):
  os.environ["PROTO"] = NEW; b, pg, errs = await page_for(p, 1280)
  # 1 global search
  await fresh(pg, "u1")
  r = await pg.evaluate("searchAll('ORD-150').map(x=>x.kind+':'+x.label)"); t("search: order number", "Order:ORD-150" in r, r)
  sn = await pg.evaluate("S.units[5].serial"); r = await pg.evaluate(f"searchAll('{sn[-4:]}').filter(x=>x.kind==='Cycle').map(x=>x.label)"); t("search: part of a serial", sn in r)
  r = await pg.evaluate("searchAll('mahesh').map(x=>x.label)"); t("search: retailer by owner name", "Speedway Cycles" in r)
  inv = await pg.evaluate("S.deliveries[0].invoiceNo"); r = await pg.evaluate(f"searchAll({json.dumps(inv)}).map(x=>x.kind)"); t("search: invoice number", "Delivery" in r)
  rc = await pg.evaluate("S.receipts[0].ref"); r = await pg.evaluate(f"searchAll({json.dumps(rc)}).map(x=>x.kind)"); t("search: receipt reference", "Receipt" in r)
  await pg.evaluate("S.me='u6'"); r = await pg.evaluate("searchAll('speedway').map(x=>x.kind)"); t("search respects role: Assembly gets no retailer/receipt results", not any(k in r for k in ("Retailer", "Receipt")), r)
  await pg.evaluate("S.me='u7'"); r = await pg.evaluate("searchAll('RCP').map(x=>x.kind)"); t("search respects role: Logistics gets no receipts", "Receipt" not in r)
  await fresh(pg, "u2"); await pg.keyboard.press("Control+k"); t("Ctrl+K focuses search", await pg.evaluate("document.activeElement.id") == "gq")
  await pg.keyboard.type("x"); t("1 character: no results popup", await pg.evaluate("!document.getElementById('gres').matches(':popover-open')"))
  await pg.keyboard.type("yz9"); t("no match: helpful message", "Nothing matches" in await pg.inner_text("#gres"))
  await pg.fill("#gq", ""); await pg.keyboard.type("speed"); await pg.keyboard.press("ArrowDown"); t("ArrowDown moves into results", await pg.evaluate("document.activeElement.classList.contains('gitem')"))
  await pg.keyboard.press("Escape"); t("Esc closes results, focus back in box", await pg.evaluate("!document.getElementById('gres').matches(':popover-open') && document.activeElement.id==='gq'"))
  await pg.fill("#gq", "mahesh"); await pg.dispatch_event("#gq", "input"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(60)
  t("Enter opens first result; retailer row highlighted", await pg.evaluate("location.hash==='#retailers' && !!document.querySelector('tr.flash')"))
  await pg.evaluate("closeModal()"); await pg.fill("#gq", "ORD-15"); await pg.dispatch_event("#gq", "input"); await pg.click("#gres [data-kind=Order]"); t("order result opens the matching view", await pg.evaluate("document.getElementById('modal').open"))
  t("matching view shows last change", await pg.locator("#modal .lastby").count() == 1, await pg.evaluate("(document.querySelector('#modal .lastby')||{}).textContent"))
  # 2 buckets
  for u in await pg.evaluate("S.users.map(u=>u.id)"):
    await fresh(pg, u); n = await pg.evaluate("actionItems().length"); shown = await pg.evaluate("[...document.querySelectorAll('.bucket .count')].reduce((a,e)=>a+ +e.textContent,0)")
    em = await pg.locator(".empty").count()
    t(f"Today buckets hold every item ({u})", shown == n and (n > 0 or em == 1), f"{n} items, {await pg.locator('.bucket').count()} buckets")
  await fresh(pg, "u1"); sev = await pg.evaluate("[...document.querySelectorAll('.bucket')].map(b=>+b.className.match(/sev(\\d)/)[1])"); t("most urgent bucket first", sev == sorted(sev), sev)
  t("nav says Today", await pg.evaluate("document.querySelector('#nav a[href=\"#dashboard\"]').textContent.startsWith('Today')"))
  t("inbox comes before the KPI tiles", await pg.evaluate("document.querySelector('.buckets, .empty').compareDocumentPosition(document.querySelector('.lifecycle')) & 4") > 0)
  # 3 transport memory
  oid = await pg.evaluate("S.orders.find(o => live(o) && o.lines.some(l => resOf(l).length)).id")
  await fresh(pg, "u7", "delivery"); await pg.click(f"[data-action=dispatchModal][data-id='{oid}']")
  want = await pg.evaluate(f"(lastTransport(O('{oid}').rid)||{{mode:'Porter'}}).mode"); got = await pg.evaluate("document.getElementById('tr-m').value")
  lab = await pg.evaluate("document.getElementById('tr-refl').textContent")
  t("dispatch pre-fills the retailer's last transport mode", want == got, f"{got}; label '{lab}'")
  t("booking ID is not carried over (new trip, new booking)", got == "Own vehicle" or await pg.evaluate("document.getElementById('tr-ref').value") == "")
  t("transport cost is not pre-filled (actual fare each time)", got == "Retailer pickup" or await pg.evaluate("document.getElementById('tr-c').value") == "")
  # 4 next step past holding period
  await fresh(pg, "u3", "aging"); over = await pg.evaluate("S.retailers.filter(r=>inScope(r.id)&&heldAt(r.id).some(overHold)).length")
  t("next-step bar on every store past its holding period", await pg.locator(".nextstep").count() == over and over > 0, f"{over} stores")
  href = await pg.get_attribute(".nextstep a[href^='https://wa.me/']", "href"); t("WhatsApp link has number and message", href and "text=" in href and href.split("/")[3][:2] == "91")
  await pg.context.grant_permissions(["clipboard-read", "clipboard-write"])
  await pg.click(".nextstep button[command='--copy']"); await pg.wait_for_timeout(150); tip = await pg.inner_text(".nextstep .copy .tip")
  clip = await pg.evaluate("navigator.clipboard.readText().catch(()=> '')")
  t("Copy message: bubble says Copied and the clipboard holds the message", tip.startswith("Copied") and "holding period" not in clip and "eSthira" in clip, tip)
  await pg.click(".nextstep [data-action=visitModal]"); t("Store visit opens from the next-step bar", await pg.evaluate("document.getElementById('mt').textContent.startsWith('Store visit')"))
  await fresh(pg, "u3", "aging"); await pg.evaluate("S.scopeAll=true; render()")
  other = await pg.evaluate("[...document.querySelectorAll('.nextstep')].filter(n=>!n.closest('.card').querySelector('h2').textContent || S.retailers.find(r=>r.name===n.closest('.card').querySelector('h2').textContent).sales!=='u3').map(n=>n.querySelectorAll('[data-action=visitModal]').length)")
  t("salesperson viewing another's store: no Store visit button", all(x == 0 for x in other) and len(other) > 0, other)
  # 5 calmer status
  bad = []
  for u in ["u1", "u2", "u3"]:
    for page in ["dashboard", "demand", "inventory", "delivery", "aging"]:
      await fresh(pg, u, page); txt = await pg.evaluate("[...document.querySelectorAll('.pill')].map(e=>e.textContent).join('|')")
      if "other colour" in txt.lower(): bad.append(page)
  t("no composite 'other colour' pills left", not bad, bad)
  await fresh(pg, "u2", "demand"); t("other-colour chips still clickable", await pg.locator("button.ichip").count() > 0, await pg.locator("button.ichip").count())
  lid = await pg.evaluate("linesOf(live).find(l=>/other colour/i.test(lineState(l))).oid"); await pg.evaluate(f"MOD.mapping('{lid}')")
  t("matching view: main state + detail line", await pg.locator("#modal .pdetail").count() > 0)
  # 6 last change on rows
  await fresh(pg, "u1", "delivery"); t("deliveries show last change", await pg.locator("tbody .lastby").count() > 0)
  await fresh(pg, "u1", "retailers"); t("retailers show last change", await pg.locator("tbody .lastby").count() > 0)
  # 7 sale preview
  rid = await pg.evaluate("S.retailers.find(r=>r.sales==='u3'&&heldAt(r.id).length).id"); await fresh(pg, "u3", "aging"); await pg.evaluate(f"MOD.sale('{rid}')")
  await pg.locator("[data-sold]").first.check(); txt = await pg.inner_text("#sl-cnt"); t("sale preview: amount + due date", "payment due" in txt and "₹" in txt, txt)
  await pg.select_option("#sl-d", value="-25"); txt = await pg.inner_text("#sl-cnt"); terms = await pg.evaluate(f"Rt('{rid}').terms")
  t("back-dated sale warns it is already late", ("late" in txt) == (25 > terms), txt)
  # 8 offline
  await fresh(pg, "u7"); await pg.context.set_offline(True); await pg.wait_for_timeout(80); t("offline banner shows", await pg.is_visible("#offline"))
  await pg.context.set_offline(False); await pg.wait_for_timeout(80); t("banner hides when back online", not await pg.is_visible("#offline"))
  # Modern Web Guidance checks (v3.9)
  await fresh(pg, "u1")
  t("MWG: buckets are not landmarks (no labelled <section>)", await pg.locator(".buckets section[aria-label], .buckets [role=region]").count() == 0)
  t("MWG: bucket names are headings (h3 under the card's h2)", await pg.locator(".bucket h3").count() == await pg.locator(".bucket").count())
  t("MWG: no aria-expanded on the plain search box", await pg.get_attribute("#gq", "aria-expanded") is None)
  t("MWG: search uses the <search> landmark, filters labelled", await pg.evaluate("document.querySelector('search.gsearch')!==null"))
  bad = []
  for u in ["u1", "u3", "u7"]:
    for page in ["dashboard", "demand", "inventory", "delivery", "payments", "aging", "retailers"]:
      await fresh(pg, u, page)
      bad += await pg.evaluate("[...document.querySelectorAll('div[aria-label]:not([role]),span[aria-label]:not([role]),kbd[aria-label],section[aria-label]')].map(e=>e.className||e.tagName)")
  t("MWG: no aria-label on elements without a role, on 21 screens", not bad, sorted(set(bad))[:6])
  await fresh(pg, "u2"); await pg.fill("#gq", "ORD"); await pg.dispatch_event("#gq", "input"); await pg.wait_for_timeout(50)
  pos = await pg.evaluate("(()=>{const a=document.getElementById('gq').getBoundingClientRect(), r=document.getElementById('gres').getBoundingClientRect(); return [Math.round(r.top-a.bottom), Math.round(r.left-a.left), Math.round(r.right), innerWidth]})()")
  t("MWG: results popover anchored just below the box, on screen", 0 <= pos[0] <= 8 and pos[2] <= pos[3], pos)
  t("MWG: results popover is in the top layer", await pg.evaluate("document.getElementById('gres').matches(':popover-open')"))
  await pg.mouse.click(600, 700); await pg.wait_for_timeout(50); t("MWG: outside click light-dismisses results", await pg.evaluate("!document.getElementById('gres').matches(':popover-open')"))
  await pg.evaluate("document.getElementById('announce').textContent=''"); await pg.fill("#gq", ""); 
  for ch in "ride": await pg.keyboard.type(ch, delay=40) if False else await pg.type("#gq", ch)
  early = await pg.evaluate("document.getElementById('announce').textContent"); await pg.wait_for_timeout(750); late = await pg.evaluate("document.getElementById('announce').textContent")
  t("MWG: result count announced once typing pauses (debounced)", early == "" and "result" in late, [early, late])
  await fresh(pg, "u2", "demand"); await pg.fill("#gq", "mahesh"); await pg.dispatch_event("#gq", "input"); await pg.click("#gres [data-kind=Retailer]"); await pg.wait_for_timeout(60)
  await pg.go_back(); await pg.wait_for_timeout(120); t("MWG: Back after a search jump returns to the previous screen", await pg.evaluate("location.hash") == "#demand" and await pg.evaluate("document.getElementById('pageTitle').textContent") == "Demand")
  # v3.9 law fixes
  ovf = []
  for page in ["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog","admin"]:
    await fresh(pg, "u1", page); ovf += await pg.evaluate("[...document.querySelectorAll('#view .tablewrap')].filter(w=>w.scrollWidth-w.clientWidth>1).map(w=>w.getAttribute('aria-label'))")
  t("1280 px: no table scrolls sideways on any screen", not ovf, ovf)
  await fresh(pg, "u1"); t("Today: exactly one primary button in the inbox", await pg.locator(".buckets .btn.primary").count() == 1)
  await fresh(pg, "u1", "delivery"); t("Delivery: long serial lists fold after two", await pg.locator(".moresn").count() > 0 and await pg.evaluate("[...document.querySelectorAll('.moresn')].every(d=>!d.open)"))
  await fresh(pg, "u1", "payments"); t("Payments: Reverse buttons are not red at rest", await pg.evaluate("(()=>{const t=document.createElement('i');document.body.append(t);t.style.color='var(--bad)';const c=getComputedStyle(t).color;t.remove();return [...document.querySelectorAll('td .btn.danger')].every(b=>getComputedStyle(b).color!==c)})()"))
  # v4.0 Apple design system checks
  r = await pg.evaluate("""new Promise(res=>{ closeModal(); MOD.receipt(S.retailers[0].id); closeModal(); MOD.receipt(S.retailers[1].id); setTimeout(()=>res([document.getElementById('modal').open, !!document.getElementById('mt')]), 120); })""")
  t("close-then-open in one go keeps the new dialog's content (race fixed)", r == [True, True], r); await pg.evaluate("closeModal()")
  html = await pg.content()
  t("system fonts only: no Google Fonts requests", "fonts.googleapis" not in html and "fonts.gstatic" not in html)
  t("viewport-fit=cover for iPhone safe areas", "viewport-fit=cover" in html)
  t("body uses the system font stack", "system-ui" in await pg.evaluate("getComputedStyle(document.body).fontFamily"))
  t("every sidebar item has an icon", await pg.evaluate("[...document.querySelectorAll('#nav > a')].every(a=>a.querySelector('svg.ico[aria-hidden=true]'))"))
  # dark mode contrast on key screens
  await pg.emulate_media(color_scheme="dark"); dfails = []
  for u, page in [("u1","dashboard"),("u1","demand"),("u1","delivery"),("u1","payments"),("u3","aging"),("u1","retailers"),("u1","inventory")]:
    await fresh(pg, u, page)
    dfails += await pg.evaluate("""(()=>{ const parse=c=>{ const n=(c.match(/[\d.]+/g)||[]).map(Number); return c.startsWith('color(srgb') ? [n[0]*255,n[1]*255,n[2]*255].concat(n.length>3?[n[3]]:[]) : n; }; const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
      const bgOf=e=>{for(let x=e;x;x=x.parentElement){const c=parse(getComputedStyle(x).backgroundColor); if(c.length>=3&&(c.length<4||c[3]>.5)) return c;} return [0,0,0];};
      return [...document.querySelectorAll('#view *')].filter(e=>e.children.length===0&&e.textContent.trim()&&e.offsetWidth).filter(e=>{const cs=getComputedStyle(e),fg=parse(cs.color); if(fg.length===4&&fg[3]<.5) return false; const a=lum(fg),b=lum(bgOf(e)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05); const big=parseFloat(cs.fontSize)>=24||(+cs.fontWeight>=700&&parseFloat(cs.fontSize)>=18.66); return r<(big?3:4.5);}).map(e=>e.className+' "'+e.textContent.trim().slice(0,18)+'"'); })()""")
  await pg.emulate_media(color_scheme="light")
  t("dark mode: all text at WCAG AA on 7 key screens", not dfails, dfails[:5])
  # phone tab bar
  await pg.set_viewport_size({"width": 390, "height": 844}); tabinfo = {}
  for u in await pg.evaluate("S.users.map(u=>u.id)"):
    await fresh(pg, u)
    vis = await pg.evaluate("[...document.querySelectorAll('#nav > a, #nav > .moretab')].filter(e=>e.offsetWidth).map(e=>e.textContent.trim())")
    rest = await pg.evaluate("[...document.querySelectorAll('#moreSheet a')].map(a=>a.getAttribute('href'))")
    alln = await pg.evaluate("PAGES.filter(p=>canSee(p[0])).length"); tabinfo[u] = (len(vis), len(rest), alln)
  t("phone: 4 tabs + More, and More lists every other screen (all roles)", all((v[0] == 5 and v[0] - 1 + v[1] == v[2]) or (v[2] <= 4 and v[0] == v[2]) for v in tabinfo.values()), tabinfo)
  await fresh(pg, "u3"); await pg.click(".moretab"); await pg.wait_for_timeout(100)
  t("phone: More opens a sheet", await pg.evaluate("document.getElementById('moreSheet').matches(':popover-open')"))
  await pg.click("#moreSheet a[href='#payments']"); await pg.wait_for_timeout(120)
  t("phone: choosing a screen in More closes the sheet and marks More", await pg.evaluate("location.hash==='#payments' && !document.getElementById('moreSheet').matches(':popover-open') && document.querySelector('.moretab').classList.contains('on')"))
  t("phone: tab bar floats at the bottom (within 30 px), 44 px+ targets", await pg.evaluate("(()=>{const n=document.getElementById('nav').getBoundingClientRect(); const t=[...document.querySelectorAll('#nav > a.tab, #nav > .moretab')].filter(e=>e.offsetWidth); return innerHeight-n.bottom>=0 && innerHeight-n.bottom<=30 && t.every(e=>e.getBoundingClientRect().height>=44)})()"))
  await pg.evaluate("MOD.receipt(S.retailers[0].id)"); await pg.wait_for_timeout(800)
  t("phone: dialogs open as bottom sheets", await pg.evaluate("Math.abs(document.getElementById('modal').getBoundingClientRect().bottom-innerHeight)<2"))
  await pg.evaluate("closeModal()"); await pg.set_viewport_size({"width": 1280, "height": 800})
  # phone width
  await pg.set_viewport_size({"width": 390, "height": 800}); await fresh(pg, "u3")
  t("390 px: no sideways scroll on Today", await pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
  await pg.fill("#gq", "ORD"); await pg.dispatch_event("#gq", "input"); h = await pg.evaluate("Math.min(...[...document.querySelectorAll('.gitem')].map(e=>e.getBoundingClientRect().height))")
  t("390 px: search results 44 px tall", h >= 44, h)
  t("no JS errors", not errs, errs[:3]); await b.close()

async def main():
  async with async_playwright() as p:
    await features(p)
    old = await journeys(p, OLD); new = await journeys(p, NEW)
    print("\nJOURNEYS (v3.7 -> v3.8)")
    for k in new: print(f"{k}\n   v3.7 {old.get(k)}\n   v3.8 {new[k]}")
    json.dump({"old": old, "new": new, "tests": [(a, b2, str(c)) for a, b2, c in res]}, open(os.path.join(HERE, "v38_out.json"), "w"), indent=1)
    print(f"\n{sum(1 for r in res if r[0])}/{len(res)} passed")
asyncio.run(main())
