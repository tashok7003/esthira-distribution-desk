import os
HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys, json, base64
sys.path.insert(0,HERE)
from harness import *
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
class T:
  def __init__(s, pg, name, user): s.pg, s.name, s.user = pg, name, user; s.clicks=s.keys=s.selects=s.scans=s.navs=s.modals=s.errors=s.decisions=0; s.notes=[]
  async def start(s):
    await s.pg.evaluate(f"closeModal(); seed(); S.me='{s.user}'; location.hash='#dashboard'; render(); window.scrollTo(0,0)"); await s.pg.wait_for_timeout(650)   # v4.1+: let the screen transition finish
  async def click(s, sel, decide=False):
    h0=await s.pg.evaluate("location.hash"); m0=await s.pg.evaluate("document.getElementById('modal').open")
    loc=s.pg.locator(sel).first; await loc.scroll_into_view_if_needed(); await loc.click(); await s.pg.wait_for_timeout(40); s.clicks+=1; s.decisions+= 1 if decide else 0
    if await s.pg.evaluate("location.hash")!=h0: s.navs+=1; s.decisions+=1; await s.pg.wait_for_timeout(600)   # screen transition
    if not m0 and await s.pg.evaluate("document.getElementById('modal').open"): s.modals+=1
    await s.err()
  async def fill(s, sel, text, scan=False):
    await s.pg.locator(sel).first.click(); s.clicks+=1
    await s.pg.locator(sel).first.fill(text); await s.pg.locator(sel).first.dispatch_event("input")
    if scan: s.scans+=text.count("\n")+1
    else: s.keys+=len(text)
  async def press(s, sel, key): await s.pg.press(sel, key); s.keys+=1; await s.pg.wait_for_timeout(30); await s.err()
  async def select(s, sel, **kw): await s.pg.select_option(sel, **kw); s.selects+=1; s.decisions+=1; await s.pg.wait_for_timeout(30)
  async def err(s):
    e=await s.pg.evaluate("(document.getElementById('err')||{}).textContent||''")
    if e.strip(): s.errors+=1; s.notes.append("ERROR: "+e.strip()[:110]); await s.pg.evaluate("document.getElementById('err').textContent=''")
  def secs(s):  # keystroke-level model: click 1.1 s, key 0.28 s, select 2.4 s, scan 1.5 s, decision 1.35 s, error recovery 8 s
    return round(s.clicks*1.1 + s.keys*.28 + s.selects*2.4 + s.scans*1.5 + s.decisions*1.35 + s.errors*8)
  async def done(s):
    if await s.pg.evaluate("document.getElementById('modal').open"): s.notes.append("NOT COMPLETED: dialog still open")
  def row(s): return [s.name, s.clicks, s.keys, s.selects, s.scans, s.navs, s.errors, s.secs(), "; ".join(s.notes)]

async def main():
  async with async_playwright() as p:
    b,pg,errs=await page_for(p,1280); out=[]
    # J1 Sales: new order, E-City Red 3 + Blue 2, E-Cargo Green 1
    t=T(pg,"J1 Sales: new order (2 models, 3 colours)","u3"); await t.start()
    await t.click("a[href='#demand']"); await t.click("[data-action=newOrder]")
    await t.select("#no-r", label="Speedway Cycles · Bengaluru"); await t.select("#nl-m", label="E-City")
    await t.fill("#cq-2","3"); await t.fill("#cq-3","2"); await t.click("#nl-add")
    await t.select("#nl-m", label="E-Cargo"); await t.fill("#cq-0","1"); await t.click("[data-action=doNewOrder]")
    await t.done(); out.append(t.row())
    # J2 Sales Head: approve the waiting order from the dashboard
    t=T(pg,"J2 Sales Head: approve an order","u2"); await t.start()
    await t.click(".btop:has-text('waiting for approval') [data-action=goOpen]", decide=True)
    if await pg.locator("#modal .note.warn").count(): await t.fill("#ap-n","Owner will clear overdue by Friday")
    await t.click("[data-action=doApprove]", decide=True)
    await t.done(); out.append(t.row())
    # J3 Assembly: log 5 serials
    t=T(pg,"J3 Assembly: log 5 finished cycles","u6"); await t.start()
    await t.click("a[href='#inventory']"); await t.click("[data-action=addUnits]")
    await t.select("#au-m", label="E-City"); await t.select("#au-c", label="Red")
    await t.fill("#au-grn","GRN-1050"); await t.fill("#au-bay","B-02")
    await t.fill("#au-sn","\n".join(f"EVC26T00{i}1" for i in range(5)), scan=True); await t.click("#au-go"); await t.click("#au-go")
    await t.done(); out.append(t.row())
    # J4 Logistics: dispatch ORD-150 (6 cycles)
    t=T(pg,"J4 Logistics: dispatch 6 cycles","u7"); await t.start()
    await t.click("a[href='#delivery']"); await t.click("tr:has-text('ORD-150') [data-action=dispatchModal]")
    sns=await pg.evaluate("[...document.querySelectorAll('[data-pick]')].map(i=>i.dataset.pick)")
    await t.fill("#dp-inv","INV/26-27/2201")
    for sn in sns: await t.fill("#dp-scan", sn, scan=True); await t.press("#dp-scan","Enter")
    await t.fill("#tr-ref","PTR-CRN6612"); await t.fill("#tr-c","450"); await t.click("[data-action=doDispatch]")
    await t.done(); out.append(t.row())
    # J5 Logistics: confirm handover with a photo
    t=T(pg,"J5 Logistics: confirm handover + photo","u7"); await t.start()
    await t.click(".btop:has-text('waiting for handover') [data-action=goOpen]", decide=True)
    await pg.set_input_files("#ph-in", [{"name":"a.png","mimeType":"image/png","buffer":PNG}]); t.clicks+=2; await pg.wait_for_timeout(200)
    await t.click("[data-action=doHandover]"); await t.done(); out.append(t.row())
    # J6 Sales: record 2 sales the store phoned in
    t=T(pg,"J6 Sales: record 2 sales (store called)","u3"); await t.start()
    await t.click("a[href='#aging']"); await t.click("[data-action=saleModal][data-rid=r1]", decide=True)
    held=await pg.evaluate("heldAt('r1').map(u=>u.serial)")
    for sn in held[:2]: await t.fill("#sl-scan", sn, scan=True); await t.press("#sl-scan","Enter")
    await t.click("[data-action=doSale]"); await t.done(); out.append(t.row())
    # J7 Sales: store visit
    t=T(pg,"J7 Sales: store visit (scan the floor)","u3"); await t.start()
    await t.click("a[href='#aging']"); await t.click("[data-action=visitModal][data-rid=r1]", decide=True)
    held=await pg.evaluate("heldAt('r1').map(u=>u.serial)"); await t.fill("#vs-t", "\n".join(held[1:]), scan=True)
    await t.click("#vs-go"); await t.click("#vs-go", decide=True); await t.done(); out.append(t.row())
    # J8 Finance: record a receipt
    t=T(pg,"J8 Finance: record a bank receipt","u8"); await t.start()
    await t.click("a[href='#payments']"); await t.click("tr:has-text('Balaji') [data-action=receiptModal]", decide=True)
    await t.fill("#rc-a","62000"); await t.fill("#rc-r","UTRHDFC26112601")
    await t.click("[data-action=doReceipt]"); await t.done(); out.append(t.row())
    # J9 Sales: other colour with consent
    t=T(pg,"J9 Sales: switch colour with consent","u4"); await t.start()
    await t.click("a[href='#demand']"); await t.click("tr:has-text('ORD-152') [data-action=altModal]")
    await t.select("#al-c", index=1); await t.fill("#al-q","2"); await t.fill("#al-w","Senthil M"); await t.select("#al-ch", label="Phone call"); await t.click("[data-action=doAlt]")
    await t.done(); out.append(t.row())
    # J10 Logistics: take back an unsold cycle
    t=T(pg,"J10 Logistics: return an unsold cycle","u7"); await t.start()
    await t.click("a[href='#aging']"); await t.click("[data-action=retPick]"); sn=await pg.evaluate("heldAt(ctx.rid)[0].serial"); await t.fill("#rp-s", sn, scan=True); await t.press("#rp-s","Enter")
    await t.select("#rt-r", index=1); await t.fill("#rt-cn","RC/26-27/051"); await t.click("[data-action=doReturn]")
    await t.done(); out.append(t.row())
    print(json.dumps(out)); print("js errors", errs); await b.close()
asyncio.run(main())
