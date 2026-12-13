/* comms.js: WhatsApp digests, exports, PDFs, import */
const lineShort = l => { const o = O(l.oid), st = lineState(l), res = resOf(l).length, need = needOf(l);
  const when = o.date < 0 ? `LATE by ${-o.date} d` : o.date === 0 ? "due today" : `due ${fmtD(o.date)} (${o.date} d)`;
  const stock = st === "Ready to ship" ? `all ${need} ready` : st === "In transit" ? "on the way" : st.startsWith("Part ready") ? `${res} of ${need} ready` : st === "Other colour available" ? "none ready in this colour" : "none ready";
  const alt = altOptions(l); return `${Rt(o.rid).name} – ${M(l.mid).name} ${l.colour} ×${need}, ${when}. ${stock}${alt.length && st !== "Ready to ship" ? `; other colour free: ${alt.map(a => a.c + " " + a.n).join(", ")}` : ""}.`; };
function digestFor(rec){
  const u = S.users.find(x => x.id === rec.userId); if (!u) return "";
  const first = u.name.split(" ")[0], open = linesOf((o, l) => live(o) && needOf(l) > 0);
  if (u.role === "sales" || u.role === "saleshead"){
    const mine = u.role === "sales" ? open.filter(l => Rt(O(l.oid).rid).sales === u.id) : open;
    const late = mine.filter(l => O(l.oid).date < 0).sort((a, b) => O(a.oid).date - O(b.oid).date);
    const issue = mine.filter(l => O(l.oid).date >= 0 && !["Ready to ship","In transit"].includes(lineState(l))).sort((a, b) => O(a.oid).date - O(b.oid).date);
    const ok = mine.filter(l => O(l.oid).date >= 0 && ["Ready to ship","In transit"].includes(lineState(l))).sort((a, b) => O(a.oid).date - O(b.oid).date);
    let t = `Good morning ${first}. ${u.role === "saleshead" ? "Team deliveries" : "Your deliveries"}, ${fmtD(0)}:`;
    if (late.length) t += `\n\n🔴 Late (${late.length})\n` + late.map(l => "• " + lineShort(l)).join("\n");
    if (issue.length) t += `\n\n⚠ Needs you (${issue.length})\n` + issue.map(l => "• " + lineShort(l)).join("\n");
    if (ok.length) t += `\n\n✅ On track (${ok.length})\n` + ok.map(l => "• " + lineShort(l)).join("\n");
    if (u.role === "saleshead"){ const p = S.orders.filter(o => o.approval === "Pending"); if (p.length) t += `\n\n📝 Waiting for your approval: ${p.map(o => o.no).join(", ")}`; }
    if (!mine.length) t += "\nNo open deliveries.";
    return t;
  }
  if (u.role === "logistics"){
    const ready = S.orders.filter(o => live(o) && o.lines.some(l => resOf(l).length)).sort((a, b) => a.date - b.date);
    const transit = S.deliveries.filter(d => d.status === "dispatched");
    let t = `Good morning ${first}. Dispatch plan, ${fmtD(0)}:`;
    if (ready.length) t += "\n\n📦 Ready to dispatch\n" + ready.map(o => `• ${o.date < 0 ? "LATE " + -o.date + " d" : fmtD(o.date)} · ${Rt(o.rid).city} · ${Rt(o.rid).name}: ${o.lines.filter(l => resOf(l).length).map(l => `${resOf(l).length} × ${M(l.mid).name} ${l.colour}`).join(", ")}`).join("\n");
    if (transit.length) t += "\n\n🚚 Waiting for handover\n" + transit.map(d => `• ${d.no} · ${Rt(d.rid).name} · ${d.uids.length} cycles (${d.transport.mode})`).join("\n");
    return t;
  }
  return "";
}
function agingFor(rec){   // weekly store-performance report (consignment): what isn't selling, and sold cycles not yet paid
  const u = S.users.find(x => x.id === rec.userId); if (!u || !["sales","saleshead"].includes(u.role)) return "";
  const amber = S.settings.aging.amber, rids = S.retailers.filter(r => r.active && (u.role === "saleshead" || r.sales === u.id)).map(r => r.id);
  return rids.map(rid => { const held = heldAt(rid), slow = held.filter(x => aging(x) >= amber), over = held.filter(overHold), late = S.units.filter(x => retOfUnit(x) === rid && lateDays(x) > 0);
    if (!slow.length && !late.length) return "";
    const byModel = {}; slow.forEach(x => { const k = M(x.mid).name + " " + x.colour; byModel[k] = (byModel[k] || 0) + 1; });
    return `${Rt(rid).name}: ${plural(held.length, "cycle")} in the store` +
      (slow.length ? `\n• Unsold ${amber}+ days: ${slow.length} (${Object.entries(byModel).map(([k, n]) => k + " " + n).join(", ")})` : "") +
      (over.length ? `\n• Past the ${holdOf(rid)}-day holding period: ${over.length}` : "") +
      (late.length ? `\n• Sold, payment late: ${plural(late.length, "cycle")}, ${lakh(sum(late, unpaidOf))} (oldest ${Math.max(...late.map(lateDays))} d late)` : "") +
      `\nNext step: ${late.length ? "chase the payment" : "plan a store visit"} with ${Rt(rid).owner}.`; }).filter(Boolean).join("\n\n");
}
function runDigest(kind, time){
  const st = S.settings.wa; st.lastDigest = st.lastDigest || {}; const hr = parseInt(time, 10), quiet = hr >= st.quietFrom || hr < st.quietTo, x0 = 0; let sent = 0, skipped = 0, failed = 0;
  st.recipients.filter(r => r.active).forEach(rec => {
    const text = kind === "aging" ? agingFor(rec) : digestFor(rec); if (!text){ return; }
    const key = rec.id + kind;
    if (quiet){ S.wa.push({day:0, seq:seq(), time, kind, to:rec.name, wa:rec.wa, text, status:"Held: quiet hours"}); skipped++; return; }
    if (kind === "countdown" && time === st.countdown[1] && st.eveningOnlyIfChanged && st.lastDigest[key] === text){ skipped++; return; }
    st.lastDigest[key] = text;
    if (!rec.optIn){ S.wa.push({day:0, seq:seq(), time, kind, to:rec.name, wa:rec.wa, text, status: st.emailFallback ? "Not sent on WhatsApp (no opt-in) · emailed instead" : "Failed: no opt-in"}); failed++; return; }
    S.wa.push({day:0, seq:seq(), time, kind, to:rec.name, wa:rec.wa, text, status:"Delivered"}); sent++;
  });
  return {sent, skipped, failed};
}
function waCostEstimate(){ const st = S.settings.wa, rec = st.recipients.filter(r => r.active && r.optIn);
  const alerts = [0, 1, 2, 3, 4, 5, 6].reduce((a, k) => a + alertMessages(k).out.filter(m => m.optIn).length, 0) / 7;
  const daily = Math.round((rec.filter(r => digestFor(r)).length * (st.eveningOnlyIfChanged ? 1.5 : 2) + rec.filter(r => agingFor(r)).length + alerts) * 10) / 10;
  return {perDay:daily, perMonth:Math.round(daily * 30), cost:Math.round(daily * 30 * 0.115)}; }

/* ---------- files ---------- */
let DL = null;
try { if (window.claude && typeof window.claude.use === "function") window.claude.use("downloads").then(x => { DL = x; render(); }).catch(() => {}); } catch(e){}
const csvCell = c => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c);
const toCsv = rows => rows.map(r => r.map(csvCell).join(",")).join("\n");
async function saveFile(name, data, label){
  if (!DL){ showText(label || name, typeof data === "string" ? data : "This file type needs the published page (open it in claude.ai)."); return; }
  try { await DL.save({filename:name, data}); toast("Download ready", name, "good"); }
  catch(e){ if (e && e.code === "declined") return; toast("Download didn't go through", (e && e.message) || "Try again.", "bad"); }
}
function showText(title, text){ openModal(`<h2 id="mt">${esc(title)}</h2><p class="small muted">Downloads work when this page is opened in claude.ai. Copy the text below instead.</p><textarea style="width:100%;height:240px;font-family:var(--mono);font-size:12px" aria-label="Export text">${esc(text)}</textarea>${foot(null)}`); }
const EXPORTS = {
  stock: () => [["Serial","Model","Colour","Gear","Speed","Motor","Status","Bay","GRN","Order","Retailer"], ...S.units.map(u => { const l = u.lineId ? L(u.lineId) : null; return [u.serial, M(u.mid).name, u.colour, u.g, u.s, u.m, u.status, u.bay || "", u.grn || "", l ? O(l.oid).no : "", l ? Rt(O(l.oid).rid).name : ""]; })],
  balances: () => [["Order","Retailer","Model","Colour","Sold","Due","Applied","Balance","Status"], ...linesOf().filter(l => dueOf(l) > 0).map(l => [O(l.oid).no, Rt(O(l.oid).rid).name, M(l.mid).name, l.colour, delivOf(l).length, dueOf(l), appliedOf(l), balOf(l), payBadge(l)])],
  receipts: () => [["Receipt","Retailer","Value date","Amount","TDS","Discount","Mode","Reference","Bank","Allocated","Recorded by","Reversed"], ...S.receipts.map(r => [r.no, Rt(r.rid).name, isoD(r.valueDay), r.amount, r.tds, r.discount, r.mode, r.ref, r.bank || "", sum(r.allocs, a => a.amount), r.by, r.reversed ? `${r.reversed.by}: ${r.reversed.reason}` : ""])],
  stores: () => [["Retailer","Serial","Model","Colour","Gear / speed","Motor","Handed over","Days held","Holding period","Past limit","Value"], ...S.units.filter(u => u.status === "delivered").map(u => [Rt(retOfUnit(u)).name, u.serial, M(u.mid).name, u.colour, u.g === "With Gear" ? u.s : "No gear", u.m, isoD(u.deliveredDay), aging(u), holdOf(retOfUnit(u)), overHold(u) ? "Yes" : "No", u.price])],
  deliveries: () => [["Delivery","Invoice","Order","Retailer","Status","Dispatched","Handed over","Cycles","Serials","Mode","Booking/vehicle","Cost","Paid by","Shared","Photos"], ...S.deliveries.map(d => [d.no, d.invoiceNo, O(d.oid).no, Rt(d.rid).name, d.status, isoD(d.dispatchDay), d.handoverDay === null ? "" : isoD(d.handoverDay), d.uids.length, d.uids.join(" "), d.transport.mode, d.transport.ref, d.transport.cost, d.transport.paidBy, d.transport.shared ? "yes" : "", d.photos.length])],
};
function statementRows(rid){   // consignment: the retailer owes only for cycles it has sold
  const rows = [];
  S.deliveries.filter(d => d.rid === rid && d.status === "handed").forEach(d => { const n = d.uids.map(U).filter(u => u && u.deliveryId === d.id).length;
    rows.push({day:d.handoverDay, doc:d.invoiceNo, what:`Delivered on consignment · ${d.no} · ${n} cycles (not owed until sold)`, debit:0, credit:0}); });
  const sales = Object.groupBy(S.units.filter(u => ["sold","paid"].includes(u.status) && retOfUnit(u) === rid), u => u.soldDay + "|" + (D(u.deliveryId) ? D(u.deliveryId).invoiceNo : "-"));
  Object.entries(sales).forEach(([k, us]) => { const [day, inv] = k.split("|"); rows.push({day:+day, doc:inv, what:`Sold · ${us.length} × ${[...new Set(us.map(u => M(u.mid).name))].join(", ")} (${us.map(u => u.serial).join(", ")})`, debit:r2(sum(us, u => u.price)), credit:0}); });
  S.returns.filter(r => r.rid === rid).forEach(r => rows.push({day:r.day, doc:r.creditNote, what:`Returned unsold · ${r.sn} (${r.reason})`, debit:0, credit:0}));
  S.receipts.filter(r => r.rid === rid).forEach(r => { rows.push({day:r.valueDay, doc:r.no, what:`Receipt · ${r.mode} ${r.ref}${r.tds ? " · TDS " + rs(r.tds) : ""}${r.discount ? " · discount " + rs(r.discount) : ""}`, debit:0, credit:r2(r.amount + r.tds + r.discount)});
    if (r.reversed) rows.push({day:r.reversed.day, doc:r.no + "-REV", what:`Reversal of ${r.no}: ${r.reversed.reason}`, debit:r2(r.amount + r.tds + r.discount), credit:0}); });
  S.adjust.filter(a => a.rid === rid && ["writeoff","opening"].includes(a.type) && !a.reversed).forEach(a => rows.push({day:a.day, doc:a.id.toUpperCase(), what:a.type === "opening" ? "Paid before go-live" : `Write-off: ${a.reason}`, debit:0, credit:a.amount}));
  rows.sort((a, b) => a.day - b.day || b.debit - a.debit); let bal = 0; rows.forEach(x => { bal = r2(bal + x.debit - x.credit); x.bal = bal; });
  return rows;
}
async function pdfDoc(title, sub, sections, filename){
  if (!window.jspdf){ toast("PDF library didn't load", "Check your connection and reload.", "bad"); return; }
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit:"mm", format:"a4"}), T = s => String(s).replace(/₹/g, "Rs ").replace(/[^\x00-\xFF]/g, "");
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(T(title), 14, 16); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(90); doc.text(T(sub), 14, 22); doc.setTextColor(20);
  let y = 28; sections.forEach(sec => { if (sec.text){ const lines = doc.splitTextToSize(T(sec.text), 182); doc.text(lines, 14, y); y += lines.length * 4.6 + 3; }
    if (sec.head){ doc.autoTable({startY:y, head:[sec.head.map(T)], body:sec.body.map(r => r.map(T)), theme:"grid", styles:{fontSize:8, cellPadding:1.6}, headStyles:{fillColor:[14,110,126]}, margin:{left:14, right:14}}); y = doc.lastAutoTable.finalY + 8; } });
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++){ doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(`E-Cycle Distribution Desk · ${T(title)}`, 14, 289); doc.text(`Page ${i} of ${n}`, 196, 289, {align:"right"}); }
  await saveFile(filename, doc.output("arraybuffer"));
}
function statementPdf(rid){ const r = Rt(rid), rows = statementRows(rid);
  return pdfDoc(`Statement of account · ${r.name}`, `${r.city} · GSTIN ${r.gstin} · terms ${r.terms} days · as of ${fmtD(0)} 2026`, [
    {head:["Date","Document","Details","Debit","Credit","Balance"], body:rows.map(x => [fmtD(x.day), x.doc, x.what, x.debit ? rs(x.debit) : "", x.credit ? rs(x.credit) : "", rs(x.bal)])},
    {text:`Balance due: ${rs(retBal(rid))} · Overdue: ${rs(overdueAmt(rid))} · Unapplied credit: ${rs(unappliedOf(rid))}`}], `Statement_${r.name.replace(/\W+/g, "_")}_${isoD(0)}.pdf`); }
function dispatchNotePdf(did){ const d = D(did), r = Rt(d.rid), o = O(d.oid);
  return pdfDoc(`Dispatch note · ${d.no}`, `Invoice ${d.invoiceNo} · ${o.no} · ${r.name}, ${r.city} · ${fmtD(d.dispatchDay)} 2026`, [
    {head:["#","Serial","Model","Colour","Gear / speed","Motor"], body:d.uids.map((sn, i) => { const u = U(sn); return [i + 1, sn, M(u.mid).name, u.colour, u.g === "With Gear" ? u.s : "No gear", u.m]; })},
    {text:`Transport: ${d.transport.mode}${d.transport.ref ? " · " + d.transport.ref : ""} · cost ${rs(d.transport.cost)} paid by ${d.transport.paidBy}${d.transport.shared ? " (shared trip)" : ""}`},
    {text:"Received the above cycles in good condition.\n\n\nRetailer signature and stamp: ______________________     Name: ____________________     Date: ___________\n\nDriver signature: ______________________"}], `Dispatch_note_${d.no}.pdf`); }
function pickListPdf(){ const rows = []; S.orders.filter(o => live(o)).sort((a, b) => a.date - b.date).forEach(o => o.lines.forEach(l => resOf(l).forEach(u => rows.push([u.bay || "-", u.serial, M(u.mid).name, u.colour, o.no, Rt(o.rid).name, o.date < 0 ? "LATE" : fmtD(o.date)]))));
  rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  return pdfDoc("Pick list", `Reserved cycles sorted by bay · ${fmtD(0)} 2026 · tick each serial as you pick`, [{head:["Bay","Serial","Model","Colour","Order","Retailer","Due"], body:rows}], `Pick_list_${isoD(0)}.pdf`); }

/* ---------- backup and import ---------- */
const IMPORTS = {
  retailers:{label:"Retailers", head:"name,city,owner,whatsapp,gstin,sales_owner,terms_days,credit_limit", sample:"Shree Cycles,Mysuru,Ramesh G,+91 98450 33311,29ABCDE1234F1Z5,Ravi Kumar,15,300000",
    check(c){ if (c.length < 8) return "needs 8 columns"; const so = S.users.find(u => u.name.toLowerCase() === c[5].toLowerCase()); const t = parseIntIn(c[6], 0, 120), lim = parseMoney(c[7]);
      if (!c[0] || c[0].length < 3) return "name too short"; if (S.retailers.some(r => r.name.toLowerCase() === c[0].toLowerCase())) return "retailer already exists"; if (!GSTIN_RE.test(c[4])) return "bad GSTIN";
      if (!/^\+?[0-9 ]{10,16}$/.test(c[3])) return "bad WhatsApp number"; if (!so) return "sales owner not found"; if (isNaN(t)) return "terms 0-120"; if (isNaN(lim)) return "bad credit limit"; return null; },
    add(c){ const so = S.users.find(u => u.name.toLowerCase() === c[5].toLowerCase()); S.retailers.push({id:"r" + (S.retailers.length + 1) + seq(), name:c[0], city:c[1], owner:c[2], wa:c[3], gstin:c[4], sales:so.id, terms:parseIntIn(c[6], 0, 120), limit:parseMoney(c[7]), active:true, optIn:false, onboarded:0}); }},
  stock:{label:"Ready stock", head:"serial,model,colour,gear,speed,motor,grn,bay", sample:"EVC26J0901,E-City,Grey,Without Gear,N/A,Single-Speed,GRN-1200,B-04",
    check(c){ if (c.length < 7) return "needs at least 7 columns"; const m = S.models.find(x => x.name.toLowerCase() === c[1].toLowerCase()); if (!m) return "unknown model";
      if (!m.colours.some(k => k.name.toLowerCase() === c[2].toLowerCase() && k.active)) return "colour not in catalog"; if (!m.specs.some(sp => sp[0] === c[3] && sp[1] === c[4] && sp[2] === c[5])) return "spec not allowed for this model";
      const ch = OPS.checkSerials({mid:m.id}, c[0]); if (ch.bad.length) return ch.bad[0][1]; if (!c[6]) return "GRN missing"; return null; },
    add(c){ const m = S.models.find(x => x.name.toLowerCase() === c[1].toLowerCase()), col = m.colours.find(k => k.name.toLowerCase() === c[2].toLowerCase()).name;
      S.units.push({serial:c[0].toUpperCase(), mid:m.id, colour:col, g:c[3], s:c[4], m:c[5], status:"ready", lineId:null, deliveryId:null, readyDay:0, deliveredDay:null, paidDay:null, price:null, due:null, allocated:0, grn:c[6], bay:c[7] || "", events:[{day:0, seq:seq(), text:`Imported as opening stock (${c[6]})`, by:me().name}]}); }},
  dues:{label:"Opening stock at stores and dues", head:"serial,model,colour,gear,speed,motor,retailer,handover_date,price,paid_so_far,sold_date", sample:"EVC26A0001,E-City,Red,With Gear,7-Speed,Multi-Speed,Speedway Cycles,2026-11-02,32000,0,2026-11-10",
    check(c){ if (c.length < 10) return "needs 10 columns"; const e = IMPORTS.stock.check([c[0], c[1], c[2], c[3], c[4], c[5], "OPENING"]); if (e) return e;
      const r = S.retailers.find(x => x.name.toLowerCase() === c[6].toLowerCase()); if (!r) return "retailer not found"; if (!/^\d{4}-\d{2}-\d{2}$/.test(c[7]) || dayOfIso(c[7]) > 0) return "handover_date must be YYYY-MM-DD, not in the future";
      const p = parseMoney(c[8]), pd = parseMoney(c[9]); if (isNaN(p) || p <= 0) return "bad price"; if (isNaN(pd) || pd > p) return "paid_so_far must be 0 to price"; if (c[10] && (!/^\d{4}-\d{2}-\d{2}$/.test(c[10]) || dayOfIso(c[10]) > 0 || dayOfIso(c[10]) < dayOfIso(c[7]))) return "sold_date must be YYYY-MM-DD, after handover, not in the future (blank = still in the store)"; if (!c[10] && pd > 0) return "paid_so_far must be 0 for a cycle still in the store"; return null; },
    add(c, ctx){ const m = S.models.find(x => x.name.toLowerCase() === c[1].toLowerCase()), r = S.retailers.find(x => x.name.toLowerCase() === c[6].toLowerCase()), day = dayOfIso(c[7]);
      const col = m.colours.find(k => k.name.toLowerCase() === c[2].toLowerCase()).name, spec = {mid:m.id, colour:col, g:c[3], s:c[4], m:c[5]};
      let o = ctx[r.id]; if (!o){ const id = "o" + S.oN; o = {id, no:"OPEN-" + S.oN++, rid:r.id, date:day, created:day, status:"Open", closedDay:null, approval:"Approved", approvedBy:"Opening import", approvedAt:0, rejectReason:null, cancelReason:null, manualOpen:false, dateHistory:[], createdBy:me().name, lines:[]}; S.orders.push(o); ctx[r.id] = o;
        o.delivery = {id:"d" + S.dN, no:"DEL-" + S.dN++, oid:id, rid:r.id, status:"handed", dispatchDay:day, handoverDay:day, invoiceNo:"OPENING-" + r.id.toUpperCase(), uids:[], photos:[], failNote:"", by:me().name, noPhotoReason:"Opening balance import", transport:{mode:"Own vehicle", ref:"-", cost:0, paidBy:"Us", note:"Opening balance", shared:false}}; S.deliveries.push(o.delivery); }
      let l = o.lines.find(x => sameSpec(x, spec)); if (!l){ l = {id:o.id + "l" + o.lines.length, oid:o.id, ...spec, qty:0, requested:0, shortClosed:0, returned:0, altFrom:null, consent:null}; o.lines.push(l); }
      l.qty++; l.requested++; const p = parseMoney(c[8]), pd = parseMoney(c[9]);
      S.units.push({serial:c[0].toUpperCase(), ...spec, status:c[10] ? "sold" : "delivered", soldDay:c[10] ? dayOfIso(c[10]) : null, lineId:l.id, deliveryId:o.delivery.id, readyDay:day, deliveredDay:day, paidDay:null, price:p, due:c[10] ? dayOfIso(c[10]) + r.terms : null, allocated:0, grn:"OPENING", bay:"", events:[{day:0, seq:seq(), text:`Imported opening due: handed over to ${r.name} on ${fmtD(day)} at ${rs(p)}`, by:me().name}]});
      o.delivery.uids.push(c[0].toUpperCase()); if (pd > 0) S.adjust.push({id:"aj" + seq(), rid:r.id, lineId:l.id, type:"opening", amount:pd, reason:"Paid before go-live", by:me().name, day:0, reversed:null}); }},
};
function parseCsv(text){ return text.split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(line => { const out = []; let cur = "", q = false; for (const ch of line){ if (ch === '"') q = !q; else if (ch === "," && !q){ out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out; }); }

/* ---------- v4.3 stock and payment alerts on WhatsApp ----------
   One message per person per day (at alerts.at, 09:30): the retailer's salesperson and the Sales Head get
   holding and payment alerts, Finance gets payment alerts (every day from the due date until paid, all pending
   payments in one message), and each opted-in store owner gets a short note about their own store
   (payments every ownerPayEvery days). Nothing is sent twice (S.alertLog keyed by kind|serial|mark), quiet hours hold
   messages. Owner messages are business-initiated, so production sends them as approved utility templates. */
const modelMix = us => Object.entries(Object.groupBy(us, u => M(u.mid).name + " " + u.colour)).map(([k, v]) => `${k} ×${v.length}`).join(", ");
function holdLines(evs){ return Object.entries(Object.groupBy(evs, e => e.rid + "|" + e.mark + "|" + e.u.mid + "|" + e.u.colour)).map(([k, es]) => { const r = Rt(es[0].rid), m = es[0].mark, mv = es.find(e => e.move);
  return `• ${r.name} is holding ${modelMix(es.map(e => e.u))} for ${m} days` + (m >= holdOf(r.id) ? ` (holding period ${holdOf(r.id)} d reached)` : "") +
    (mv ? `. Can move: ${Rt(mv.move.o.rid).name} needs ${mv.move.gap} (${mv.move.o.no}, first in line)` : m >= alertRules().moveFrom ? ". No other retailer needs this model right now" : "") + "."; }); }
function payLines(evs){ return Object.entries(Object.groupBy(evs, e => e.rid + "|" + e.mark)).map(([k, es]) => { const r = Rt(es[0].rid), m = es[0].mark, amt = sum(es, e => unpaidOf(e.u));
  return `• ${r.name}: ${rs(amt)} for ${modelMix(es.map(e => e.u))} (sold ${[...new Set(es.map(e => fmtD(e.u.soldDay)))].join(", ")}) ${m === 0 ? `is due today (${r.terms} d after sale)` : `is ${m} days overdue`}.`; }); }
/* what one internal recipient gets on day k */
function alertTextFor(rec, k = 0, evs = alertEvents(k)){ const u = S.users.find(x => x.id === rec.userId); if (!u) return "";
  const scope = e => u.role === "saleshead" || u.role === "admin" || (u.role === "sales" && Rt(e.rid).sales === u.id);
  const hold = ["sales", "saleshead", "admin"].includes(u.role) ? evs.filter(e => e.kind === "hold" && scope(e)) : [];
  const pay = ["sales", "saleshead", "admin", "finance"].includes(u.role) ? evs.filter(e => e.kind === "pay" && (u.role === "finance" || scope(e))) : [];
  if (!hold.length && !pay.length) return "";
  return `Stock and payment alerts for ${u.name.split(" ")[0]}, ${fmtD(k)}:` + (hold.length ? "\n\n🕒 Holding\n" + holdLines(hold).join("\n") : "") + (pay.length ? "\n\n💰 Payment\n" + payLines(pay).join("\n") : ""); }
/* what a store owner gets on day k (their own store only, no internal details) */
function ownerTextFor(rid, k = 0, evs = alertEvents(k)){ const r = Rt(rid), mine = evs.filter(e => e.rid === rid && (e.kind !== "pay" || ownerPayDay(e.mark))); if (!mine.length) return "";
  const sp = userName(r.sales), hold = mine.filter(e => e.kind === "hold"), pay = mine.filter(e => e.kind === "pay");
  let t = `Hello ${r.owner.split(" ")[0]}, an update from eSthira Mobility for ${r.name}:`;
  Object.entries(Object.groupBy(hold, e => e.mark)).forEach(([m, es]) => { t += `\n• ${modelMix(es.map(e => e.u))} ${es.length === 1 ? "has" : "have"} been with you for ${m} days` + (+m >= holdOf(rid) ? `, which is your ${holdOf(rid)}-day holding period. ${sp} will talk to you about selling or taking ${es.length === 1 ? "it" : "them"} back.` : `. Your holding period is ${holdOf(rid)} days.`); });
  Object.entries(Object.groupBy(pay, e => e.mark)).forEach(([m, es]) => { t += `\n• Payment of ${rs(sum(es, e => unpaidOf(e.u)))} for ${modelMix(es.map(e => e.u))} sold ${[...new Set(es.map(e => fmtD(e.u.soldDay)))].join(", ")} ${+m === 0 ? "is due today" : `is ${m} days overdue`}.`; });
  return t + `\nQuestions? Reply here or call ${sp}.`; }
/* everything that would go out on day k: [{to, wa, kind:"alert"|"owner", text, optIn, rid?}] */
function alertMessages(k = 0, evs = alertEvents(k)){ const st = S.settings.wa, out = [];
  st.recipients.filter(r => r.active).forEach(rec => { const text = alertTextFor(rec, k, evs); if (text) out.push({to:rec.name, wa:rec.wa, kind:"alert", text, optIn:rec.optIn, evs}); });
  if (alertRules().owners) [...new Set(evs.map(e => e.rid))].forEach(rid => { const r = Rt(rid), text = ownerTextFor(rid, k, evs); if (text) out.push({to:`${r.owner} (owner, ${r.name})`, wa:r.wa, kind:"owner", text, optIn:!!r.optIn, rid}); });
  return {evs, out}; }
/* the 09:30 run: send today's messages once; log every event so it never repeats */
function runAlerts(time = alertRules().at){ const st = S.settings.wa, hr = parseInt(time, 10), quiet = hr >= st.quietFrom || hr < st.quietTo;
  const fresh = alertEvents(0).filter(e => !S.alertLog.some(a => a.key === alertKey(e))); let sent = 0, held = 0, failed = 0;
  if (!fresh.length) return {sent, held, failed, events:0};
  const {out} = alertMessages(0, fresh);
  out.forEach(m => {
    if (quiet){ S.wa.push({day:0, seq:seq(), time, kind:m.kind, to:m.to, wa:m.wa, text:m.text, status:"Held: quiet hours"}); held++; return; }
    /* WhatsApp only (no email fallback for these alerts): without opt-in nothing is sent, and the log says so */
    if (!m.optIn){ S.wa.push({day:0, seq:seq(), time, kind:m.kind, to:m.to, wa:m.wa, text:m.text, status: m.kind === "owner" ? "Not sent: owner has not opted in" : "Not sent: not opted in to WhatsApp"}); failed++; return; }
    S.wa.push({day:0, seq:seq(), time, kind:m.kind, to:m.to, wa:m.wa, text:m.text, status:"Delivered" + (m.kind === "owner" ? " · utility template" : "")}); sent++; });
  if (!quiet){ fresh.forEach(e => S.alertLog.push({key:alertKey(e), day:0}));
    const pays = fresh.filter(e => e.kind === "pay"); if (pays.length) notify("finance", `Payment alerts today: ${[...new Set(pays.map(e => Rt(e.rid).name))].join(", ")}.`, "warn");
    const moves = fresh.filter(e => e.move); if (moves.length) notify("saleshead", `Cycles that can move to another retailer: ${[...new Set(moves.map(e => Rt(e.rid).name + " → " + Rt(e.move.o.rid).name))].join("; ")}.`, "info");
    log(`Stock and payment alerts sent: ${sent} WhatsApp messages for ${plural(fresh.length, "event")}`); }
  return {sent, held, failed, events:fresh.length}; }
