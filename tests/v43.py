import os
HERE = os.path.dirname(os.path.abspath(__file__))
"""v4.3: stock (holding) and payment alerts on WhatsApp, moves to another retailer."""
import asyncio, sys
sys.path.insert(0, HERE)
from harness import *
res = []
def t(name, ok, info=""): res.append(ok); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info != "" else ""))

async def main():
  async with async_playwright() as p:
    b, pg, errs = await page_for(p, 1280)
    E = lambda js: pg.evaluate(js)
    await E("S.me='u1'; render()")
    # rules and maths
    t("defaults: marks 15/30/45, move from 30, payment every 7, default terms 7", await E("JSON.stringify([alertRules().holdMarks, alertRules().moveFrom, alertRules().payEvery, S.settings.defaultTerms])") == "[[15,30,45],30,7,7]")
    await E("MOD.retailer()"); t("new retailer form starts with 7-day payment terms", await E("document.getElementById('rt-tm').value") == "7"); await E("closeModal()")
    t("existing retailers keep their own terms", await E("S.retailers.map(r=>r.terms).join(',')") == "15,15,10,20,15,10,7,7")
    t("holding marks only on the exact day (15, 30, 45)", await E("""(()=>{ const u=S.units.find(x=>x.status==='delivered'); const a=aging(u); return [15,30,45].every(m=>holdMarkOn(u,m-a)===m) && holdMarkOn(u,16-a)===null && holdMarkOn(u,46-a)===null; })()"""))
    t("payment alerts on due day and every 7 days after, none before", await E("""(()=>{ const u=S.units.find(x=>x.status==='sold'&&unpaidOf(x)>0); const p0=-u.due; return payMarkOn(u,-p0)===0 && payMarkOn(u,7-p0)===7 && payMarkOn(u,21-p0)===21 && payMarkOn(u,3-p0)===null && payMarkOn(u,-p0-1)===null; })()"""))
    t("no payment alerts for paid or unsold cycles", await E("S.units.filter(u=>u.status!=='sold'||unpaidOf(u)<=0).every(u=>[0,1,2,3,4,5,6,7].every(k=>payMarkOn(u,k)===null))"))
    ev = await E("alertEvents(0).map(e=>e.kind+':'+e.mark)")
    t("today: 2 holding (30 d) and 1 payment-due event in the sample data", sorted(ev) == ["hold:30", "hold:30", "pay:0"], ev)
    # moves
    t("move target is the order first in line for that exact spec, at another retailer", await E("""S.units.filter(u=>u.status==='delivered').every(u=>{ const t=moveTarget(u); if(!t) return true;
       const first=linesOf(live).filter(x=>sameSpec(x,u)&&gapOf(x)>0).sort(fifo)[0]; return t.l.id===first.id && t.o.rid!==retOfUnit(u) && t.gap>0; })"""))
    t("moves suggested only from 30 days and never more than the order needs", await E("S.retailers.every(r=>movesFor(r.id).every(g=>g.units.length<=g.t.gap && g.units.every(u=>aging(u)>=alertRules().moveFrom)))"))
    # messages: who gets what
    msgs = await E("alertMessages(0).out.map(m=>[m.to,m.kind,m.text])")
    to = [m[0] for m in msgs]
    t("one message per person per day", len(to) == len(set(to)), to)
    t("Cycle World's salesperson, Sales Head, Finance and the owner get today's alerts; other salespeople and Logistics don't",
      "Ravi Kumar" in to and "Kiran Rao" in to and "Lakshmi N" in to and any("owner, Cycle World" in x for x in to) and "Priya S" not in to and "Imran K" not in to, to)
    fin = next(m[2] for m in msgs if m[0] == "Lakshmi N")
    t("Finance gets payment alerts only", "Payment" in fin and "Holding" not in fin)
    own = next(m[2] for m in msgs if m[1] == "owner")
    t("owner message: own store only, no internal move suggestions or other retailers", "Cycle World" in own and "Can move" not in own and "Urban Spokes" not in own and "ORD-" not in own, own[:80])
    ravi = next(m[2] for m in msgs if m[0] == "Ravi Kumar")
    t("team message names the model, the days and the move target", "E-Cargo Green ×1 for 30 days" in ravi and "Can move: Urban Spokes" in ravi and "ORD-153" in ravi)
    # sending
    await E("history.replaceState(null,'','#alerts'); render()"); r1 = await E("runAlerts('09:30')"); r2 = await E("runAlerts('09:30')")
    t("run sends once; a second run sends nothing", r1["events"] == 3 and r1["sent"] == 3 and r2["events"] == 0, [r1, r2])
    st = await E("S.wa.filter(w=>['alert','owner'].includes(w.kind)).map(w=>w.to+' | '+w.status)")
    t("WhatsApp only: a team member not opted in is skipped (no email), owner message sent as a template", any("Kiran Rao" in x and "not opted in" in x for x in st) and not any("email" in x for x in st) and any("owner" in x and "utility template" in x for x in st), st)
    t("send-only: no message promises an automatic reply", await E("S.wa.every(w=>!/Reply 1|reply with a number/i.test(w.text))") and await E("S.settings.wa.recipients.every(r=>!/Reply 1/.test(digestFor(r)))"))
    await E("seed(); S.me='u1'"); rq = await E("runAlerts('22:00')"); lg = await E("S.alertLog.length"); rq2 = await E("runAlerts('09:30')")
    t("quiet hours: held and not logged, so the 09:30 run still sends", rq["held"] > 0 and lg == 0 and rq2["sent"] == 3, [rq, lg, rq2])
    await E("seed(); S.me='u3'; history.replaceState(null,'','#dashboard'); render()")
    t("Finance and Sales Head also get in-app notices after a run", (await E("(S.me='u1', runAlerts('09:30'), S.inbox.filter(n=>/Payment alerts today|can move/i.test(n.text)).length)")) >= 2)
    # rule validation and permissions
    await E("seed(); S.me='u1'")
    bad = await E("[OPS.saveAlertRules('15, 45, 30',30,7,true,7,'09:30'), OPS.saveAlertRules('0, 30',30,7,true,7,'09:30'), OPS.saveAlertRules('15,30,45',30,0,true,7,'09:30'), OPS.saveAlertRules('15,30,45',30,7,true,7,'23:00'), OPS.saveAlertRules('15,30,45',30,7,true,120,'09:30')]")
    t("rule checks: rising marks, 1-365, payment 1-30, send time outside quiet hours, terms 1-90", all(isinstance(x, str) and x for x in bad), bad)
    ok = await E("[OPS.saveAlertRules('10, 20, 30, 40',25,5,false,10,'10:00'), JSON.stringify(alertRules()), S.settings.defaultTerms]")
    t("valid rules saved", ok[0] is None and '"holdMarks":[10,20,30,40]' in ok[1] and '"payEvery":5' in ok[1] and ok[2] == 10, ok)
    t("only Admin can change alert rules", await E("(seed(), S.me='u3', OPS.saveAlertRules('15,30,45',30,7,true,7,'09:30'))") == "x")
    # move flow (within holding period: no approval needed)
    await E("seed(); S.me='u7'"); sn = await E("movesFor(S.retailers.find(r=>r.name==='Cycle World').id)[0].units[0].serial")
    await E(f"MOD.ret('{sn}', {{ono:'ORD-153', to:'Urban Spokes'}})"); await pg.wait_for_timeout(400)
    t("Take back for…: reason and note pre-filled", await E("[document.getElementById('rt-r').value, document.getElementById('rt-n').value].join('|')") == "Moving to another retailer|For ORD-153 (Urban Spokes)")
    await pg.fill("#rt-cn", "RC/26-27/099"); await pg.click("#modal [data-action=doReturn]"); await pg.wait_for_timeout(300)
    await E(f"MOD.inspect('{sn}')"); await pg.wait_for_timeout(400); await pg.click("#modal [data-action=doInspect]:has-text('Passed')"); await pg.wait_for_timeout(300)
    t("after inspection the cycle is reserved for the order it moved for", await E(f"O(L(U('{sn}').lineId).oid).no") == "ORD-153" and await E(f"U('{sn}').status") == "reserved")
    t("receiving salesperson and Logistics were told", await E(f"S.inbox.filter(n=>n.text.includes('{sn}')).length") >= 2)
    # move past the holding period still needs approval
    await E("seed(); S.me='u7'"); g = await E("(()=>{ const r=S.retailers.find(r=>movesFor(r.id).some(g=>g.units.some(u=>aging(u)>holdOf(r.id)))); const g=movesFor(r.id).find(g=>g.units.some(u=>aging(u)>holdOf(r.id))); return [g.units.find(u=>aging(u)>holdOf(r.id)).serial, g.t.o.no, Rt(g.t.o.rid).name]; })()")
    await E(f"MOD.ret('{g[0]}', {{ono:'{g[1]}', to:'{g[2]}'}})"); await pg.wait_for_timeout(300); await pg.fill("#rt-cn", "RC/26-27/100"); await pg.click("#modal [data-action=doReturn]"); await pg.wait_for_timeout(200)
    t("a move past the holding period still goes to Admin / Sales Head for approval", await E(f"S.returnRequests.some(q=>q.sn==='{g[0]}'&&q.status==='Pending')"))
    # screens
    for u in ["u1", "u2", "u3", "u7", "u8", "u9"]:
      await E(f"seed(); S.me='{u}'; history.replaceState(null,'','#alerts'); render()")
    t("Alerts screen renders for every role", not errs, errs[:2])
    await E("seed(); S.me='u4'; history.replaceState(null,'','#alerts'); render()")
    t("a salesperson sees only their own messages in today's preview", await E("[...document.querySelectorAll('.msgprev summary')].every(s=>s.textContent.includes('Priya'))"))
    await E("seed(); S.me='u1'"); t("cost estimate includes the daily alerts", await E("waCostEstimate().perDay") > 0)
    print(f"\n{sum(res)}/{len(res)} passed; errors {errs[:3]}")
    await b.close()
asyncio.run(main())
