/* ===================================================================
   E-Cycle Distribution Desk - prototype v3.9 (PRD v2.5)
   core.js: helpers, data, business rules
   =================================================================== */
const BASE = Date.UTC(2026, 10, 24); // today = day 0
const fmtD = d => new Date(BASE + d * 864e5).toLocaleDateString("en-IN", {timeZone:"UTC", day:"2-digit", month:"short"});
const isoD = d => new Date(BASE + d * 864e5).toISOString().slice(0, 10);
const dayOfIso = s => Math.round((Date.parse(s + "T00:00:00Z") - BASE) / 864e5);
const r2 = n => Math.round(n * 100) / 100;
const rs = n => "₹" + Number(n).toLocaleString("en-IN", {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2});
const lakh = n => Math.abs(n) >= 100000 ? "₹" + (n / 100000).toFixed(2) + " L" : rs(n);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const $ = id => document.getElementById(id);
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
let SEQ = 0; const seq = () => ++SEQ;
// Strict input parsing (fixes QA-04/QA-18: no silent truncation, no exponent)
const parseMoney = v => { v = String(v == null ? "" : v).trim().replace(/,/g, ""); return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? r2(parseFloat(v)) : NaN; };
const parseIntIn = (v, min, max) => { v = String(v == null ? "" : v).trim(); if (!/^\d{1,9}$/.test(v)) return NaN; /* 9 digits: a ₹10 L+ credit limit has 7 */ const n = parseInt(v, 10); return n < min || n > max ? NaN : n; };

const ROLES = {admin:"Admin", saleshead:"Sales Head", sales:"Sales", assembly:"Assembly", logistics:"Logistics", finance:"Finance", viewer:"Management (view only)"};
const PERMS = {
  addUnits:["admin","assembly"], correctUnit:["admin","assembly"], holdUnit:["admin","assembly"], writeOff:["admin"], inspect:["admin","assembly","logistics"],
  order:["admin","saleshead","sales"], approveOrder:["admin","saleshead"], approveAlt:["admin","saleshead","sales"], cancelOrder:["admin","saleshead","sales"],
  shortClose:["admin","saleshead"], editOrder:["admin","saleshead","sales"], reopen:["admin"], reprioritise:["admin"],
  deliver:["admin","logistics"], handover:["admin","logistics"], voidDelivery:["admin"], swapSerial:["admin"], ret:["admin","logistics"], approveReturn:["admin","saleshead"],
  pay:["admin","finance"], reverse:["admin","finance"], writeoffMoney:["admin","finance"], exportMoney:["admin","finance","saleshead","viewer"],
  catalog:["admin"], requestChange:["admin"], approveChange:["admin","finance"], retailers:["admin","saleshead"], sale:["admin","saleshead","sales"], undoSale:["admin","saleshead"], visit:["admin","saleshead","sales"],
  alerts:["admin"], users:["admin"], importData:["admin"], settings:["admin"]
};
let S;
const me = () => S.users.find(u => u.id === S.me);
const role = () => me().role;
const can = p => PERMS[p].includes(role());
const who = () => `${me().name} (${ROLES[role()]})`;
const userName = id => { const u = S.users.find(x => x.id === id); return u ? u.name : "-"; };
// which screens each role needs (role audit, v3.2)
const NAV = {admin:null, saleshead:["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog"],
  sales:["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog"],
  assembly:["dashboard","demand","inventory","delivery","alerts","catalog"],
  logistics:["dashboard","demand","inventory","delivery","aging","alerts","retailers"],
  finance:["dashboard","demand","delivery","payments","aging","alerts","retailers","catalog"],
  viewer:["dashboard","demand","inventory","delivery","payments","aging","alerts","retailers","catalog"]};
const canSee = page => !NAV[role()] || NAV[role()].includes(page);
// a salesperson works on their own retailers; Sales Head and Admin on all
const owns = rid => role() !== "sales" || Rt(rid).sales === S.me;
const ownerMsg = rid => owns(rid) ? null : `${Rt(rid).name} belongs to ${userName(Rt(rid).sales)}. Ask them or the Sales Head to change it.`;
const inScope = rid => role() !== "sales" || S.scopeAll || Rt(rid).sales === S.me;
// every save re-checks the role (fixes QA-11)
function guard(p){ if (can(p)) return false; toast("Not allowed", `${me().name} (${ROLES[role()]}) can't do this. Ask ${PERMS[p].filter(r => r !== "admin").map(r => ROLES[r]).concat("Admin").join(" or ")}.`, "bad"); closeModal(); return true; }

const GEARS = ["With Gear", "Without Gear"], MOTORS = ["Single-Speed", "Multi-Speed"];
const COMBOS = [["With Gear","7-Speed"],["With Gear","21-Speed"],["Without Gear","N/A"]];
const MODES = ["Porter","Rapido","Own vehicle","Transporter / courier","Retailer pickup"];
const BANKS = ["HDFC Bank","ICICI Bank","SBI","Axis Bank","Canara Bank","Other"];
const SERIAL_RE = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{4,20}$/;
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const UNIT_WORD = {ready:"in the warehouse", reserved:"reserved", intransit:"in transit", delivered:"unsold at the store", sold:"sold, payment due", paid:"sold and paid", inspection:"in inspection", hold:"on hold", damaged:"damaged", lost:"lost", scrapped:"scrapped"};
const RETURN_REASONS = ["Unsold / slow-moving","Moving to another retailer","Damaged in transit","Wrong spec or colour sent","Retailer cancelled"];

/* ======================= lookups ======================= */
const M = id => S.models.find(m => m.id === id);
const Rt = id => S.retailers.find(r => r.id === id);
const O = id => S.orders.find(o => o.id === id);
const L = id => { for (const o of S.orders) for (const l of o.lines) if (l.id === id) return l; return null; };
const U = sn => S.units.find(u => u.serial === sn);
const D = id => S.deliveries.find(d => d.id === id);
const colourHex = (mid, c) => { const x = M(mid).colours.find(k => k.name === c); return x ? x.hex : "#999"; };
const sw = (mid, c) => `<span class="dot" style="background:${esc(colourHex(mid, c))}" aria-hidden="true"></span>`;
const sameSpec = (a, b) => a.mid === b.mid && a.colour === b.colour && a.g === b.g && a.s === b.s && a.m === b.m;
const specKey = x => [x.mid, x.colour, x.g, x.s, x.m].join("|");
// All user-entered text goes through esc() (fixes QA-06)
const specTxt = x => `${M(x.mid).name} · ${x.colour} · ${x.g === "With Gear" ? x.s : "No gear"} · ${x.m} motor`;
const specCell = x => `<div class="spec"><b>${esc(M(x.mid).name)}</b> <span class="muted small">${sw(x.mid, x.colour)} ${esc(x.colour)}</span><div class="muted small">${x.g === "With Gear" ? "Gear " + esc(x.s) : "Without gear"} · ${esc(x.m)} motor</div></div>`;
const priceAt = (mid, day) => { const h = M(mid).priceHistory.filter(p => p.day <= day); return h.length ? h[h.length - 1].price : M(mid).price; };

/* ======================= notifications + activity ======================= */
function log(text, day = 0, by){ S.activity.push({day, seq:seq(), text, by: by || (S.me ? me().name : "System")}); }
function notify(to, text, kind = "info"){ // to: role key or user id
  S.inbox.push({id:"n" + seq(), day:0, seq:seq(), to, text, kind, read:false}); }
const myInbox = () => S.inbox.filter(n => n.to === S.me || n.to === role() || (n.to === "all")).sort((a, b) => b.seq - a.seq);
function unitEvent(u, text, day = 0){ u.events.push({day, seq:seq(), text, by: S.me ? me().name : "System"}); }

/* ======================= order / line state ======================= */
const live = o => o.approval === "Approved" && !["Closed","Cancelled","Rejected"].includes(o.status);
const linesOf = f => { const r = []; S.orders.forEach(o => o.lines.forEach(l => { if (!f || f(o, l)) r.push(l); })); return r; };
const COMMITTED = ["intransit","delivered","sold","paid"];   // delivered = at the store, unsold (consignment)
const committedOf = l => S.units.filter(u => u.lineId === l.id && COMMITTED.includes(u.status));
// Consignment (v2.4): the store holds cycles until it sells them; only SOLD cycles are owed.
const delivOf = l => S.units.filter(u => u.lineId === l.id && (u.status === "sold" || u.status === "paid"));   // billable
const heldOf = l => S.units.filter(u => u.lineId === l.id && u.status === "delivered");                          // at the store, unsold
const resOf = l => S.units.filter(u => u.lineId === l.id && u.status === "reserved");
const needOf = l => Math.max(0, l.qty - l.shortClosed - committedOf(l).length);   // still to send
const gapOf = l => Math.max(0, needOf(l) - resOf(l).length);                       // still to find
const freeOf = x => S.units.filter(u => u.status === "ready" && sameSpec(u, x));

// LOG-01, sticky version (fixes consensus #1): existing reservations are never moved.
function fillGaps(){
  linesOf(live).forEach(l => { const extra = resOf(l).length - needOf(l); if (extra > 0) resOf(l).slice(-extra).forEach(u => { u.status = "ready"; u.lineId = null; }); });
  linesOf(live).sort((a, b) => O(a.oid).date - O(b.oid).date || O(a.oid).created - O(b.oid).created || a.id.localeCompare(b.id)).forEach(l => {
    const g = gapOf(l); if (!g) return;
    freeOf(l).sort((a, b) => a.readyDay - b.readyDay || a.serial.localeCompare(b.serial)).slice(0, g).forEach(u => { u.status = "reserved"; u.lineId = l.id; unitEvent(u, `Reserved for ${O(l.oid).no} (${Rt(O(l.oid).rid).name})`); });
  });
}
const altOptions = l => M(l.mid).colours.filter(c => c.active && c.name !== l.colour).map(c => ({c:c.name, n:freeOf({...l, colour:c.name}).length})).filter(x => x.n > 0);
// One vocabulary for screens and WhatsApp (fixes QA-22, consensus #6)
function lineState(l){
  const o = O(l.oid);
  if (o.approval === "Pending") return "Waiting for approval";
  if (o.approval === "Rejected") return "Rejected";
  if (o.status === "Cancelled") return "Cancelled";
  const need = needOf(l);
  if (need === 0) return l.qty === 0 ? "All returned" : committedOf(l).some(u => u.status === "intransit") ? "In transit" : l.shortClosed && !committedOf(l).length ? "Short-closed" : "Delivered";
  const res = resOf(l).length, alt = altOptions(l).length > 0;
  if (res >= need) return "Ready to ship";
  if (res > 0) return alt ? "Part ready · other colour available" : "Part ready";
  return alt ? "Other colour available" : "Out of stock";
}
/* v3.8: what people see is one main state per line plus a detail line, in four tones:
   red = needs action now, amber = partly there or waiting, green = ready, grey = normal flow or closed.
   lineState() keeps the full value for the logic and the tests. */
const lineMain = st => ({"Part ready · other colour available":"Part ready","Other colour available":"Out of stock"})[st] || st;
const lineDetail = st => /other colour/i.test(st) ? "Other colour in stock" : "";
const PILL = {"Ready to ship":"good","Delivered":"mute","In transit":"neutral","Part ready":"warn","Out of stock":"bad","Waiting for approval":"warn","Rejected":"mute","Cancelled":"mute","Short-closed":"mute","All returned":"mute"};
/* v3.8: who last changed a record, read from the activity log (production: an audit table keyed by record id) */
const lastChange = token => { const re = new RegExp(`(^|[^\\w-])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`); return S.activity.filter(a => re.test(a.text)).toSorted((a, b) => b.day - a.day || b.seq - a.seq)[0] || null; };
/* v3.8: how this retailer's last delivery travelled, used to pre-fill the next dispatch */
const lastTransport = rid => (S.deliveries.filter(d => d.rid === rid && d.status !== "void" && d.transport).toSorted((a, b) => b.dispatchDay - a.dispatchDay || b.no.localeCompare(a.no, "en", {numeric:true}))[0] || {}).transport || null;
function shortages(){
  const map = {};
  linesOf(live).forEach(l => { const n = needOf(l); if (!n) return; (map[specKey(l)] = map[specKey(l)] || {x:l, demand:0, pending:0}).demand += n; });
  linesOf(o => o.approval === "Pending").forEach(l => { (map[specKey(l)] = map[specKey(l)] || {x:l, demand:0, pending:0}).pending += l.qty; });
  return Object.values(map).map(v => ({...v, stock:S.units.filter(u => (u.status === "ready" || (u.status === "reserved" && linesOf(live).some(l => l.id === u.lineId))) && sameSpec(u, v.x)).length}))
    .filter(v => v.demand > v.stock).map(v => ({...v, deficit:v.demand - v.stock}));
}

/* ======================= money ======================= */
const activeReceipts = rid => S.receipts.filter(r => !r.reversed && (!rid || r.rid === rid));
const dueOf = l => r2(sum(delivOf(l), u => u.price));
const allocTo = l => r2(sum(S.receipts.filter(r => !r.reversed), r => sum(r.allocs.filter(a => a.lineId === l.id), a => a.amount)) + sum(S.adjust.filter(a => !a.reversed && a.lineId === l.id), a => a.amount));
const appliedOf = l => Math.min(allocTo(l), dueOf(l));
const excessOf = l => r2(Math.max(0, allocTo(l) - dueOf(l)));
const balOf = l => r2(dueOf(l) - appliedOf(l));                    // never negative (fixes QA-01)
const retLines = rid => linesOf(o => o.rid === rid);
const unappliedOf = rid => r2(sum(activeReceipts(rid), r => r.amount + r.tds + r.discount - sum(r.allocs, a => a.amount)) + sum(retLines(rid), excessOf) - sum(S.adjust.filter(a => !a.reversed && a.rid === rid && a.type === "apply"), a => a.amount));
const retBal = rid => r2(sum(retLines(rid), balOf));
// Spread each line's applied money over its units, oldest due first, keeping partial amounts (fixes QA-05)
function applyLine(l){
  let budget = appliedOf(l); const lastPay = Math.min(0, Math.max(-9999, ...S.receipts.filter(r => !r.reversed && r.allocs.some(a => a.lineId === l.id)).map(r => r.valueDay), ...S.adjust.filter(a => !a.reversed && a.lineId === l.id).map(a => a.day)));
  delivOf(l).sort((a, b) => a.due - b.due || a.serial.localeCompare(b.serial)).forEach(u => {
    const take = r2(Math.min(budget, u.price)); budget = r2(budget - take); u.allocated = take;
    if (take >= u.price && u.status === "sold"){ u.status = "paid"; u.paidDay = Math.max(lastPay, u.soldDay); unitEvent(u, "Fully paid"); }
    else if (take < u.price && u.status === "paid"){ u.status = "sold"; u.paidDay = null; unitEvent(u, "Payment reversed: unpaid again"); }
  });
}
const unpaidOf = u => u.status === "sold" ? r2(u.price - (u.allocated || 0)) : 0;
const lateDays = u => u.status === "sold" && u.due !== null ? Math.max(0, -u.due) : 0;
const overdueAmt = rid => r2(sum(S.units.filter(u => lateDays(u) > 0 && (!rid || retOfUnit(u) === rid)), unpaidOf));
const retOfUnit = u => u.lineId ? O(L(u.lineId).oid).rid : null;
const aging = u => u.status === "delivered" ? -u.deliveredDay : null;              // days held unsold at the store
const holdOf = rid => (Rt(rid) && Rt(rid).holdDays) || S.settings.defaultHold;
const overHold = u => aging(u) !== null && aging(u) > holdOf(retOfUnit(u));            // past the retailer's holding period: shown, no action
const heldAt = rid => S.units.filter(u => u.status === "delivered" && retOfUnit(u) === rid);
const stockValueAt = rid => r2(sum(heldAt(rid), u => u.price));
function payBadge(l){
  const b = balOf(l); if (!dueOf(l)) return "-"; if (b <= 0) return "Paid";
  const late = Math.max(0, ...delivOf(l).filter(u => unpaidOf(u) > 0).map(lateDays));
  if (late > 0) return "Late " + late + " d";
  const soon = Math.min(...delivOf(l).filter(u => unpaidOf(u) > 0).map(u => u.due));
  return soon === 0 ? "Due today" : appliedOf(l) > 0 ? "Part paid" : "Not due";
}
function recomputeMoney(){ S.orders.forEach(o => o.lines.forEach(applyLine)); S.orders.forEach(checkClosure); }

/* ======================= order closure (one rule: fixes PRD issue #6) ======================= */
function checkClosure(o){
  if (o.approval !== "Approved" || o.status === "Cancelled") return false;
  const before = o.status, allSent = o.lines.every(l => needOf(l) === 0), anySent = o.lines.some(l => committedOf(l).length);
  const paid = o.lines.every(l => balOf(l) <= 0) && !o.lines.some(l => heldOf(l).length), inTransit = o.lines.some(l => committedOf(l).some(u => u.status === "intransit"));
  if (allSent && paid && !inTransit && !o.manualOpen){ o.status = "Closed"; if (o.closedDay === null) o.closedDay = 0; }
  else { o.status = !anySent ? "Open" : allSent && !inTransit ? "Delivered" : "Part delivered"; o.closedDay = null; }
  if (before !== "Closed" && o.status === "Closed"){ log(`${o.no} closed: every cycle sold and paid, or returned`); return true; }
  if (before === "Closed" && o.status !== "Closed"){ log(`${o.no} reopened: balance no longer zero`); notify(Rt(o.rid).sales, `${o.no} reopened because a payment was reversed or changed.`, "warn"); }
  return false;
}

/* ======================= retailer class (A1, fixed rule) ======================= */
function classOf(r, shift = 0){
  const st = S.settings.cls;
  const units = S.units.filter(u => u.soldDay != null && retOfUnit(u) === r.id && u.soldDay <= -shift && u.soldDay > -90 - shift);   // sold in the last 90 days
  const lates = units.map(u => u.status === "paid" && u.paidDay !== null ? Math.max(0, u.paidDay - u.due) : Math.max(0, -shift - u.due));
  const sellDays = units.map(u => u.soldDay - u.deliveredDay), avgSell = sellDays.length ? sellDays.reduce((a, b) => a + b, 0) / sellDays.length : 0;
  const avgLate = lates.length ? lates.reduce((a, b) => a + b, 0) / lates.length : 0;   // relative to the retailer's own terms
  const vol = units.length >= st.high ? "High" : units.length < st.low ? "Low" : "Mid";
  const pay = avgLate <= st.goodLate ? "On time" : avgLate > st.poorLate ? "Late" : "Sometimes late";
  const noSales = !units.length && heldAt(r.id).some(u => aging(u) > 45 + shift), slow = noSales || avgSell > holdOf(r.id) * .66;
  const c = r.onboarded > -90 ? "New" : vol === "High" && pay === "On time" && !slow ? "Gold" : pay === "Late" || noSales || avgSell > holdOf(r.id) ? "Needs attention" : "Growing";
  return {c, units:units.length, avgLate, avgSell, vol, pay, slow, noSales};
}
const CLS = {"Gold":"good","Growing":"info","Needs attention":"warn","New":"mute"};
const clsBadge = r => { const x = classOf(r); return `<span class="pill ${CLS[x.c]}">${x.c}</span>`; };

/* ---------- v4.3 stock and payment alerts ----------
   Holding: a cycle unsold at a store reaches a mark (15 / 30 / 45 days by default).
   From moveFrom (30) days it may be moved to another retailer whose order is short of that exact spec,
   but only to the order first in line (the same order fillGaps() would serve), so the queue stays fair.
   Payment (Ashok, 13 Dec): due date = sale date + the retailer's terms (3 days for every retailer unless a
   retailer has its own terms); the team gets an alert on the due day and every payEvery (1) day after while
   unpaid; opted-in store owners only every ownerPayEvery (3) days. k = days from today (0 = today) for forecasts. */
const ALERT_DEFAULTS = {holdMarks:[15, 30, 45], moveFrom:30, payEvery:1, ownerPayEvery:3, owners:true, at:"09:30"};
const alertRules = () => S.settings.alerts || (S.settings.alerts = structuredClone(ALERT_DEFAULTS));
const holdMarkOn = (u, k = 0) => { const a = aging(u); return a !== null && alertRules().holdMarks.includes(a + k) ? a + k : null; };
const payMarkOn = (u, k = 0) => { if (u.status !== "sold" || u.due === null || unpaidOf(u) <= 0) return null; const past = Math.round(-u.due + k), ev = alertRules().payEvery;
  return past >= 0 && past % ev === 0 ? past : null; };
const ownerPayDay = m => +m % (alertRules().ownerPayEvery || 3) === 0;
const fifo = (a, b) => O(a.oid).date - O(b.oid).date || O(a.oid).created - O(b.oid).created || a.id.localeCompare(b.id);
/* the order first in line for this exact spec at another retailer, with how many it still needs */
function moveTarget(u){ const from = retOfUnit(u), l = linesOf(live).filter(x => sameSpec(x, u) && gapOf(x) > 0).sort(fifo)[0];
  return l && O(l.oid).rid !== from ? {l, o:O(l.oid), gap:gapOf(l)} : null; }
/* moves suggested for one store: units held >= moveFrom days, grouped by the target order */
function movesFor(rid){ const out = {};
  heldAt(rid).filter(u => aging(u) >= alertRules().moveFrom).sort((a, b) => aging(b) - aging(a)).forEach(u => { const t = moveTarget(u); if (!t) return;
    const g = out[t.l.id] = out[t.l.id] || {t, units:[]}; if (g.units.length < t.gap) g.units.push(u); });
  return Object.values(out); }
/* every alert event on day k: {kind:"hold"|"pay", rid, u, mark, move} */
function alertEvents(k = 0){ const ev = [];
  S.units.forEach(u => { const m = holdMarkOn(u, k); if (m !== null){ const t = m >= alertRules().moveFrom ? moveTarget(u) : null; ev.push({kind:"hold", rid:retOfUnit(u), u, mark:m, move:t}); }
    const p = payMarkOn(u, k); if (p !== null) ev.push({kind:"pay", rid:retOfUnit(u), u, mark:p}); });
  return ev.filter(e => Rt(e.rid) && Rt(e.rid).active); }
const alertKey = e => `${e.kind}|${e.u.serial}|${e.mark}`;
