/* ops.js: every business action, validated; returns an error string or null */
const OPS = {
  /* v4.3: stock and payment alert rules (Admin). Marks: 1-6 whole numbers, 1-365, rising. */
  saveAlertRules(marks, moveFrom, payEvery, owners, defaultTerms, at, ownerPayEvery = alertRules().ownerPayEvery || 3){
    if (guard("alerts")) return "x";
    const m = String(marks).split(/[,\s]+/).filter(Boolean).map(x => /^\d+$/.test(x) ? +x : NaN);
    if (!m.length || m.length > 6 || m.some(x => isNaN(x) || x < 1 || x > 365)) return "Holding marks: 1 to 6 whole numbers of days between 1 and 365, e.g. 15, 30, 45.";
    if (m.some((x, i) => i && x <= m[i - 1])) return "Put the holding marks in rising order without repeats, e.g. 15, 30, 45.";
    if (!Number.isInteger(moveFrom) || moveFrom < 1 || moveFrom > 365) return "Move from: a whole number of days between 1 and 365.";
    if (!Number.isInteger(payEvery) || payEvery < 1 || payEvery > 30) return "Payment reminders: every 1 to 30 days.";
    if (!Number.isInteger(ownerPayEvery) || ownerPayEvery < 1 || ownerPayEvery > 30) return "Owner payment reminders: every 1 to 30 days.";
    if (!Number.isInteger(defaultTerms) || defaultTerms < 1 || defaultTerms > 90) return "Default payment terms: 1 to 90 days.";
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(at)) return "Send time: HH:MM.";
    const h = parseInt(at, 10), wa = S.settings.wa; if (h >= wa.quietFrom || h < wa.quietTo) return `${at} is inside quiet hours (${wa.quietFrom}:00 - ${String(wa.quietTo).padStart(2, "0")}:00). Pick a daytime send time.`;
    S.settings.alerts = {holdMarks:m, moveFrom, payEvery, ownerPayEvery, owners:!!owners, at}; S.settings.defaultTerms = defaultTerms;
    log(`${who()} set stock alerts at ${m.join(", ")} days, moves from ${moveFrom} d, payment reminders every ${payEvery} d (owners every ${ownerPayEvery} d), default terms ${defaultTerms} d`); return null; },
  /* ---------- inventory ---------- */
  checkSerials(x, raw){ // split only on new lines, commas, semicolons; never on spaces (fixes QA-03)
    const items = raw.replace(/[\uFEFF\u200B]/g, "").split(/[\n,;]+/).map(v => v.trim()).filter(Boolean), m = M(x.mid), ok = [], bad = [];
    items.forEach(v => { const up = v.toUpperCase();
      if (/\s/.test(up)) bad.push([v, "contains a space"]);
      else if (!SERIAL_RE.test(up)) bad.push([v, "must be 4-20 capital letters AND digits"]);
      else if (!up.startsWith(m.code)) bad.push([v, `${m.name} serials start with ${m.code}`]);   // prefix-to-model check
      else if (ok.includes(up)) bad.push([v, "typed twice"]);
      else if (U(up)) bad.push([v, "already in the system"]);
      else if (ok.length >= 500) bad.push([v, "over 500 in one batch: save these first, then add the rest"]);
      else ok.push(up); });
    return {ok, bad};
  },
  addUnits(x, serials, grn, bayCode){
    if (guard("addUnits")) return "x";
    serials.forEach(sn => { S.units.push({serial:sn, mid:x.mid, colour:x.colour, g:x.g, s:x.s, m:x.m, status:"ready", lineId:null, deliveryId:null, readyDay:0, deliveredDay:null, paidDay:null, price:null, due:null, allocated:0, grn, bay:bayCode || "", events:[{day:0, seq:seq(), text:`Logged as ready stock (${grn}${bayCode ? ", bay " + bayCode : ""})`, by:me().name}]}); });
    const before = shortages().length; fillGaps();
    log(`${who()} logged ${plural(serials.length, "cycle")} on ${grn}: ${specTxt(x)}`);
    return {reserved: serials.filter(sn => U(sn).status === "reserved").length, cleared: shortages().length < before};
  },
  correctUnit(sn, x, newSerial, reason){
    if (guard("correctUnit")) return "x";
    const u = U(sn); if (!["ready","reserved"].includes(u.status)) return "Only Ready or Reserved cycles can be corrected. Delivered cycles need a swap or void.";
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    const ns = newSerial.trim().toUpperCase();
    if (ns !== sn){ const c = OPS.checkSerials({mid:x.mid}, ns); if (c.bad.length) return `New serial ${c.bad[0][0]}: ${c.bad[0][1]}.`; }
    const was = `${u.serial} · ${specTxt(u)}`;
    if (u.status === "reserved" && !sameSpec(u, x)){ u.status = "ready"; u.lineId = null; }
    Object.assign(u, {serial:ns, mid:x.mid, colour:x.colour, g:x.g, s:x.s, m:x.m}); unitEvent(u, `Corrected from ${was}: ${reason}`);
    S.stockLog.push({day:0, sn:ns, what:"Correction", detail:`${was} → ${ns} · ${specTxt(u)}`, reason, by:me().name}); fillGaps(); log(`${who()} corrected ${ns}: ${reason}`); return null;
  },
  setHold(sn, to, reason){ // Hold / Damaged / Lost / Scrapped / back to Ready
    const u = U(sn), admin = ["lost","scrapped"].includes(to);
    if (guard(admin ? "writeOff" : "holdUnit")) return "x";
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    if (!["ready","reserved","inspection","hold","damaged"].includes(u.status)) return "Only cycles in the warehouse can be changed here.";
    const from = u.status; u.status = to; u.lineId = to === "ready" ? null : u.lineId; if (to !== "reserved") u.lineId = null;
    unitEvent(u, `${from} → ${to}: ${reason}`); S.stockLog.push({day:0, sn, what:to === "ready" ? "Released" : "Marked " + to, detail:`${from} → ${to}`, reason, by:me().name});
    fillGaps(); log(`${who()} marked ${sn} ${to}: ${reason}`); return null;
  },
  inspect(sn, pass, note){ if (guard("inspect")) return "x"; const u = U(sn); if (u.status !== "inspection") return "Not waiting for inspection.";
    if (!pass && (!note || note.length < 5)) return "Describe the damage (5+ characters).";
    u.status = pass ? "ready" : "damaged"; u.readyDay = 0; unitEvent(u, pass ? `Inspection passed${note ? ": " + note : ""}; back to Ready` : `Inspection failed: ${note}; marked Damaged`);
    S.stockLog.push({day:0, sn, what:pass ? "Inspection passed" : "Inspection failed", detail:pass ? "→ Ready" : "→ Damaged", reason:note || "", by:me().name});
    if (pass) fillGaps(); log(`${who()} inspected ${sn}: ${pass ? "passed" : "damaged"}`); return null; },
  /* ---------- orders ---------- */
  exposure(rid, extra = 0){ return r2(retBal(rid) + stockValueAt(rid) + sum(S.units.filter(u => u.status === "intransit" && retOfUnit(u) === rid), u => u.price) + extra); },   // owed + our stock at the store
  autoApprovable(o){
    const st = S.settings.auto, r = Rt(o.rid), worst = Math.max(0, ...S.units.filter(u => retOfUnit(u) === r.id).map(lateDays));
    const val = sum(o.lines, l => l.qty * M(l.mid).price), covered = o.lines.every(l => freeOf(l).length >= l.qty);
    const reasons = []; if (!st.on) reasons.push("auto-approval is off"); if (worst > st.maxLate) reasons.push(`a payment is ${worst} days late`);
    if (OPS.exposure(r.id, val) > r.limit) reasons.push("it would go over the credit limit"); if (!covered) reasons.push("stock doesn't cover every line");
    return {ok:!reasons.length, reasons};
  },
  createOrder(rid, date, lines){
    if (guard("order")) return "x";
    if (!Rt(rid) || !Rt(rid).active) return "Choose an active retailer.";
    if (!(date >= 0 && date <= 90)) return "Delivery date must be between today and 90 days ahead.";
    if (!lines.length) return "Add at least one line.";
    lines = lines.reduce((acc, x) => { const same = acc.find(a => sameSpec(a, x)); if (same) same.qty += x.qty; else acc.push({...x}); return acc; }, []);   // one line per exact spec
    for (const x of lines){ const m = M(x.mid);
      if (!m || !m.active) return "That model is retired; choose an active model.";
      if (!m.colours.some(c => c.name === x.colour && c.active)) return `${x.colour} is not an active ${m.name} colour.`;
      if (!m.specs.some(s => s[0] === x.g && s[1] === x.s && s[2] === x.m)) return `${m.name} is not made as ${x.g} · ${x.s} · ${x.m}.`;
      if (!Number.isInteger(x.qty) || x.qty < 1 || x.qty > 500) return "Each line: a whole number from 1 to 500."; }
    const id = "o" + S.oN, o = {id, no:"ORD-" + S.oN++, rid, date, created:0, status:"Waiting for approval", closedDay:null, approval:"Pending", approvedBy:null, approvedAt:null, rejectReason:null, cancelReason:null, manualOpen:false, dateHistory:[], createdBy:me().name, createdById:S.me,
      lines:lines.map((x, i) => ({id:id + "l" + i, oid:id, mid:x.mid, colour:x.colour, g:x.g, s:x.s, m:x.m, qty:x.qty, requested:x.qty, shortClosed:0, returned:0, altFrom:null, consent:null}))};
    S.orders.push(o);
    if (!owns(rid)) notify(Rt(rid).sales, `${me().name} created ${o.no} for your retailer ${Rt(rid).name}.`, "info");
    const a = OPS.autoApprovable(o);
    if (a.ok){ o.approval = "Approved"; o.approvedBy = "Auto-rule"; o.approvedAt = 0; o.status = "Open"; fillGaps(); log(`${who()} created ${o.no}; auto-approved (stock covers it, no late payments, within credit limit)`); }
    else { ["admin","saleshead"].forEach(r => notify(r, `${o.no} (${Rt(rid).name}) needs approval: ${a.reasons.join("; ")}.`, "warn")); log(`${who()} created ${o.no}; sent for approval (${a.reasons.join("; ")})`); }
    return {o, auto:a};
  },
  approveOrder(oid, qtys, note){
    if (guard("approveOrder")) return "x";
    const o = O(oid); if (o.approval !== "Pending") return "This order is not waiting for approval.";
    if (o.createdById === S.me) return "You created this order, so someone else (Admin or Sales Head) must approve it.";
    if (qtys.some((q, i) => isNaN(q) || q < 0 || q > o.lines[i].qty)) return "Each line: 0 up to the requested quantity.";
    if (qtys.every(q => q === 0)) return "Nothing approved. Use Reject instead.";
    const ctx = OPS.approvalContext(o);
    if ((ctx.worst > S.settings.auto.maxLate || ctx.overLimit) && (!note || note.length < 5)) return "This retailer has late payments or would exceed the credit limit: add a short note explaining the approval.";
    const partial = qtys.some((q, i) => q < o.lines[i].qty), dropped = o.lines.filter((l, i) => qtys[i] === 0).map(l => `${M(l.mid).name} ${l.colour} ×${l.qty}`);
    o.lines.forEach((l, i) => { l.requested = l.qty; l.qty = qtys[i]; if (qtys[i] === 0) l.droppedAtApproval = true; });
    o.approval = "Approved"; o.approvedBy = me().name; o.approvedAt = 0; o.approvalNote = note || ""; o.status = "Open"; fillGaps(); checkClosure(o);
    log(`${who()} approved ${o.no}${partial ? " (partial" + (dropped.length ? "; dropped " + dropped.join(", ") : "") + ")" : ""}${note ? ": " + note : ""}`);
    notify(Rt(o.rid).sales, `${o.no} approved${partial ? " partly" : ""} by ${me().name}.`, "good"); return null;
  },
  approvalContext(o){ const r = Rt(o.rid), val = sum(o.lines, l => l.qty * M(l.mid).price);
    const worst = Math.max(0, ...S.units.filter(u => retOfUnit(u) === r.id).map(lateDays)), exp = OPS.exposure(r.id, val);
    return {r, val, worst, exp, overLimit:exp > r.limit, overdue:overdueAmt(r.id), aging15:S.units.filter(u => retOfUnit(u) === r.id && aging(u) >= S.settings.aging.amber).length, cls:classOf(r)}; },
  rejectOrder(oid, reason){ if (guard("approveOrder")) return "x"; if (!reason || reason.length < 5) return "Give a reason Sales can pass on (5+ characters).";
    const o = O(oid); if (o.approval !== "Pending") return "Only orders waiting for approval can be rejected. Use Cancel or Short-close instead."; o.approval = "Rejected"; o.status = "Rejected"; o.rejectReason = reason; log(`${who()} rejected ${o.no}: ${reason}`); notify(Rt(o.rid).sales, `${o.no} rejected by ${me().name}: ${reason}`, "bad"); return null; },
  cancelOrder(oid, reason){ if (guard("cancelOrder")) return "x"; const o = O(oid); if (ownerMsg(o.rid)) return ownerMsg(o.rid);
    if (!live(o) && o.approval !== "Pending") return `${o.no} is ${o.status}; nothing to cancel.`;
    if (o.lines.some(l => committedOf(l).length)) return "Part of this order has been sent. Use Short-close for the rest.";
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    o.status = "Cancelled"; o.cancelReason = reason; o.lines.forEach(l => resOf(l).forEach(u => { u.status = "ready"; u.lineId = null; unitEvent(u, `Released: ${o.no} cancelled`); }));
    fillGaps(); log(`${who()} cancelled ${o.no}: ${reason}`); return null; },
  shortClose(oid, reason){ if (guard("shortClose")) return "x"; const o = O(oid); if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    let n = 0; o.lines.forEach(l => { const need = needOf(l); if (need){ resOf(l).forEach(u => { u.status = "ready"; u.lineId = null; unitEvent(u, `Released: ${o.no} short-closed`); }); l.shortClosed += need; n += need; } });
    if (!n) return "Nothing left to send on this order.";
    fillGaps(); checkClosure(o); log(`${who()} short-closed ${o.no} (${plural(n, "cycle")} dropped): ${reason}`); return null; },
  editLineQty(lid, q, reason){ if (guard("editOrder")) return "x"; const l = L(lid), o = O(l.oid); if (ownerMsg(o.rid)) return ownerMsg(o.rid); if (!live(o) && o.approval !== "Pending") return `${o.no} is ${o.status} and cannot be edited.`;
    if (isNaN(q) || q < 0) return "Enter 0 or more."; if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    const min = l.shortClosed + committedOf(l).length; if (q < min) return `${min} already sent or closed on this line.`;
    if (q > l.qty){ o.approval = "Pending"; o.status = "Waiting for approval"; l.requested = q; l.qty = q; ["admin","saleshead"].forEach(r => notify(r, `${o.no} needs re-approval: quantity raised (${reason}).`, "warn")); log(`${who()} raised ${o.no} ${M(l.mid).name} to ${q}: back to approval`); }
    else { l.qty = q; fillGaps(); checkClosure(o); log(`${who()} reduced ${o.no} ${M(l.mid).name} to ${q}: ${reason}`); }
    return null; },
  editDate(oid, day, reason){ if (guard("editOrder")) return "x"; const o = O(oid); if (ownerMsg(o.rid)) return ownerMsg(o.rid); if (!live(o) && o.approval !== "Pending") return `${o.no} is ${o.status} and cannot be edited.`; if (!(day >= 0 && day <= 90)) return "Date must be today to 90 days ahead."; if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    o.dateHistory.push({from:o.date, to:day, reason, by:me().name, day:0}); o.date = day; log(`${who()} moved ${o.no} delivery date to ${fmtD(day)}: ${reason}`); return null; },
  reopen(oid, reason){ if (guard("reopen")) return "x"; if (!reason || reason.length < 5) return "Give a reason."; const o = O(oid); o.manualOpen = true; checkClosure(o); log(`${who()} reopened ${o.no}: ${reason}`); return null; },
  closeAgain(oid){ if (guard("reopen")) return "x"; const o = O(oid); o.manualOpen = false; checkClosure(o); log(`${who()} closed ${o.no} again`); return null; },
  moveReservation(fromLid, toLid, n, reason){ if (guard("reprioritise")) return "x"; const a = L(fromLid), b = L(toLid);
    if (!reason || reason.length < 5) return "Give a reason (5+ characters)."; if (!sameSpec(a, b)) return "Both lines must be the same spec.";
    if (!(n >= 1) || n > resOf(a).length || n > gapOf(b)) return `Move 1 to ${Math.min(resOf(a).length, gapOf(b))}.`;
    resOf(a).slice(0, n).forEach(u => { u.lineId = b.id; unitEvent(u, `Moved from ${O(a.oid).no} to ${O(b.oid).no} by ${me().name}: ${reason}`); });
    notify(Rt(O(a.oid).rid).sales, `${n} reserved ${M(a.mid).name} ${a.colour} moved from ${O(a.oid).no} to ${O(b.oid).no} by ${me().name}: ${reason}`, "warn");
    log(`${who()} moved ${n} reserved cycles ${O(a.oid).no} → ${O(b.oid).no}: ${reason}`); return null; },
  approveAlt(lid, colour, q, consent){ if (guard("approveAlt")) return "x"; if (ownerMsg(O(L(lid).oid).rid)) return ownerMsg(O(L(lid).oid).rid); const l = L(lid), o = O(l.oid), free = colour ? freeOf({...l, colour}).length : 0, gap = gapOf(l);
    if (!colour) return "Choose the colour the retailer agreed to."; if (isNaN(q) || q < 1) return "Switch at least 1 cycle.";
    if (q > gap) return `Only ${gap} are missing.`; if (q > free) return `Only ${free} ${colour} are free.`;
    if (!consent.who || consent.who.length < 2) return "Who at the retailer agreed? (name)"; if (!consent.channel) return "How did they agree?";
    l.qty -= q; const nl = {id:l.id + "a" + seq(), oid:o.id, mid:l.mid, colour, g:l.g, s:l.s, m:l.m, qty:q, requested:q, shortClosed:0, returned:0, altFrom:l.colour, movedFrom:l.id, consent:{...consent, day:0, by:me().name}};
    l.movedOut = (l.movedOut || 0) + q; o.lines.splice(o.lines.indexOf(l) + 1, 0, nl); fillGaps();
    log(`${who()} switched ${q} × ${M(l.mid).name} ${l.colour} → ${colour} on ${o.no}; ${consent.who} agreed by ${consent.channel}`); return {nl}; },
  /* ---------- delivery ---------- */
  dispatch(oid, picked, invoiceNo, t, handover){
    if (guard("deliver")) return "x"; const o = O(oid);
    if (!picked.length) return "Scan or tick at least one cycle.";
    if (new Set(picked.map(u => u.serial)).size !== picked.length) return "The same cycle is listed twice.";
    const stray = picked.find(u => u.status !== "reserved" || !u.lineId || L(u.lineId).oid !== oid); if (stray) return `${stray.serial} is not reserved for ${o.no}.`;
    if (!/^[A-Z0-9/-]{4,20}$/i.test(invoiceNo)) return "Enter the invoice / challan number (4-20 letters, digits, / or -).";
    if (S.deliveries.some(d => d.status !== "void" && d.invoiceNo.toUpperCase() === invoiceNo.toUpperCase())) return `Invoice ${invoiceNo} is already used on another delivery.`;
    if (!t.mode) return "Choose how the cycles travel.";
    if (t.mode !== "Retailer pickup" && !t.ref) return "Enter the booking ID or vehicle number so the trip can be traced.";
    if (isNaN(t.cost) || t.cost < 0 || t.cost > 100000) return "Enter the transport cost in rupees (0 to ₹1,00,000; 0 if free).";
    if (!t.shared && t.ref && S.deliveries.some(d => d.status !== "void" && d.transport.ref && d.transport.ref.toUpperCase() === t.ref.toUpperCase() && !d.transport.shared)) return `Booking ${t.ref} is already on another delivery. Tick "Shared trip" if one vehicle carries both, and enter only this drop's share of the cost.`;
    if (t.paidBy === "Retailer" && !t.note) return "Retailer paying is an exception: add a short note.";
    if (handover){ const e = OPS.handoverChecks(picked, handover); if (e) return e; }
    const d = {id:"d" + S.dN, no:"DEL-" + S.dN++, oid, rid:o.rid, status:"dispatched", dispatchDay:0, handoverDay:null, invoiceNo:invoiceNo.toUpperCase(), uids:picked.map(u => u.serial), photos:[], failNote:"", by:me().name, transport:t};
    picked.forEach(u => { u.status = "intransit"; u.deliveryId = d.id; u.price = priceAt(u.mid, 0); unitEvent(u, `Dispatched to ${Rt(o.rid).name} (${d.no}, invoice ${d.invoiceNo}, ${t.mode}${t.ref ? " " + t.ref : ""}) at ${rs(u.price)}`); });
    S.deliveries.push(d); log(`${who()} dispatched ${d.no}: ${plural(picked.length, "cycle")} to ${Rt(o.rid).name} by ${t.mode}`);
    if (handover){ const e = OPS.handover(d.id, handover); if (e) return e; } else checkClosure(o);
    return {d};
  },
  handoverChecks(units, h, sentDay = 0){ const o = O(L(units[0].lineId).oid);
    if (!(h.day <= 0 && h.day >= -7)) return "Handover date must be within the last 7 days."; if (h.photos.length > 5) return "Up to 5 photos per handover.";
    const earliest = Math.max(o.created, sentDay, ...units.map(u => u.readyDay)); if (h.day < earliest) return `Handover can't be before ${fmtD(earliest)} (when the order was created, the cycle was logged or it was dispatched).`;
    if (h.day < -3 && (!h.lateReason || h.lateReason.length < 5)) return "Entering a handover more than 3 days late needs a reason.";
    if (!h.photos.length && (!h.noPhotoReason || h.noPhotoReason.length < 5)) return "Add at least 1 photo, or say why there is none.";
    return null; },
  handover(did, h){ if (guard("handover")) return "x"; const d = D(did), units = d.uids.map(U), o = O(d.oid);
    if (d.status !== "dispatched") return "This delivery is not waiting for handover.";
    const e = OPS.handoverChecks(units, h, d.dispatchDay); if (e) return e;
    d.status = "handed"; d.handoverDay = h.day; d.photos = h.photos; d.noPhotoReason = h.noPhotoReason || ""; d.lateReason = h.lateReason || "";
    units.forEach(u => { u.status = "delivered"; u.deliveredDay = h.day; u.soldDay = null; u.due = null; u.allocated = 0; unitEvent(u, `Handed over to ${Rt(d.rid).name} on ${fmtD(h.day)} on consignment (holding period ${holdOf(d.rid)} days); payment falls due ${Rt(d.rid).terms} days after it sells`, h.day); });
    recomputeMoney(); log(`${who()} confirmed handover of ${d.no} (${fmtD(h.day)}, ${plural(h.photos.length, "photo")})`); return null; },
  failHandover(did, reason, next){ if (guard("handover")) return "x"; const d = D(did); if (d.status !== "dispatched") return "Only dispatched deliveries can fail.";
    if (!reason || reason.length < 5) return "Say what happened (5+ characters).";
    d.status = "failed"; d.failNote = reason; d.uids.map(U).forEach(u => { u.status = "reserved"; u.deliveryId = null; u.price = null; unitEvent(u, `Handover failed (${reason}); back in warehouse, still reserved for ${O(d.oid).no}`); });
    if (next){ const e = OPS.editDate(d.oid, next, "Re-attempt after failed handover: " + reason); if (e && e !== "x") return e; }
    notify(Rt(d.rid).sales, `${d.no} to ${Rt(d.rid).name} failed: ${reason}`, "bad"); checkClosure(O(d.oid)); log(`${who()} marked ${d.no} failed: ${reason}`); return null; },
  voidDelivery(did, reason){ if (guard("voidDelivery")) return "x"; const d = D(did); if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    const units = d.uids.map(U).filter(u => u.deliveryId === d.id); if (units.some(u => ["sold","paid"].includes(u.status))) return "Some of these cycles are already sold. Undo those sales first."; if (units.some(u => (u.allocated || 0) > 0)) return "Payments are applied to these cycles. Reverse the receipt first.";
    units.forEach(u => { u.status = "reserved"; u.deliveryId = null; u.deliveredDay = null; u.due = null; u.price = null; u.allocated = 0; unitEvent(u, `${d.no} voided (${reason}); back to Reserved`); });
    d.status = "void"; d.voidReason = reason; recomputeMoney(); fillGaps(); log(`${who()} voided ${d.no}: ${reason}`); return null; },
  swapSerial(did, oldSn, newSn, reason){ if (guard("swapSerial")) return "x"; const d = D(did), a = U(oldSn), b = U(newSn ? newSn.trim().toUpperCase() : "");
    if (!b) return "That serial isn't in the system."; if (!sameSpec(a, b)) return "The cycle actually delivered must be the same spec."; if (!["ready","reserved"].includes(b.status)) return `${b.serial} is ${b.status}, not in the warehouse.`;
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    const keep = {status:a.status, lineId:a.lineId, deliveryId:a.deliveryId, deliveredDay:a.deliveredDay, due:a.due, price:a.price, allocated:a.allocated, paidDay:a.paidDay};
    const bLine = b.lineId; Object.assign(b, keep); Object.assign(a, {status:"ready", lineId:null, deliveryId:null, deliveredDay:null, due:null, price:null, allocated:0, paidDay:null, readyDay:0});
    if (bLine && bLine !== keep.lineId){ /* b was reserved elsewhere: that line gets a gap filled by fillGaps */ }
    d.uids = d.uids.map(x => x === oldSn ? b.serial : x); unitEvent(b, `Swapped into ${d.no} (actually delivered instead of ${oldSn}): ${reason}`); unitEvent(a, `Swapped out of ${d.no} (was never delivered): ${reason}`);
    fillGaps(); recomputeMoney(); log(`${who()} swapped ${oldSn} → ${b.serial} on ${d.no}: ${reason}`); return null; },
  /* ---------- sales at the store (consignment, v2.4) ---------- */
  saleChecks(u, day){ if (!u) return "That serial isn't in the system."; if (u.status !== "delivered") return `${u.serial} is not unsold at a store (it is ${UNIT_WORD[u.status] || u.status}).`;
    if (ownerMsg(retOfUnit(u))) return ownerMsg(retOfUnit(u));
    if (!(day <= 0 && day >= -30)) return "Sale date must be today or within the last 30 days."; if (day < u.deliveredDay) return `${u.serial} was handed over on ${fmtD(u.deliveredDay)}; it can't be sold before that.`; return null; },
  recordSale(sns, day, how, note){ if (guard("sale")) return "x";
    const units = [...new Set(sns.map(s => String(s).trim().toUpperCase()).filter(Boolean))].map(U); if (!units.length) return "Choose at least one cycle.";
    if (!["Retailer informed","Store visit"].includes(how)) return "Say how we found out.";
    for (const u of units){ const e = OPS.saleChecks(u, day); if (e) return e; }
    if (new Set(units.map(retOfUnit)).size > 1) return "Record one store at a time.";
    const rid = retOfUnit(units[0]), r = Rt(rid);
    units.forEach(u => { u.status = "sold"; u.soldDay = day; u.due = day + r.terms; u.saleHow = how; u.saleBy = me().name; unitEvent(u, `Sold by ${r.name} on ${fmtD(day)} (${how.toLowerCase()}${note ? ": " + note : ""}); payment due ${fmtD(u.due)}`, day); });
    recomputeMoney(); log(`${who()} recorded ${plural(units.length, "sale")} at ${r.name} (${how.toLowerCase()})`);
    if (r.sales !== S.me) notify(r.sales, `${plural(units.length, "sale")} recorded at ${r.name} by ${me().name}.`, "info");
    return {n:units.length, due:day + r.terms, value:r2(sum(units, u => u.price))}; },
  undoSale(sn, reason){ if (guard("undoSale")) return "x"; const u = U(sn); if (!u || u.status !== "sold") return "Only a sold, unpaid cycle can be un-sold.";
    if ((u.allocated || 0) > 0) return "Money is already applied to this cycle. Reverse or re-split the receipt first."; if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    Object.assign(u, {status:"delivered", soldDay:null, due:null}); unitEvent(u, `Sale undone: ${reason}; back to unsold at the store`); recomputeMoney(); log(`${who()} undid the sale of ${sn}: ${reason}`); return null; },
  // Store visit: the salesperson ticks what is still on the floor. Anything missing becomes a proposed sale.
  compareVisit(rid, presentText){ const held = heldAt(rid), seen = [...new Set(presentText.replace(/[\uFEFF\u200B]/g, "").split(/[\n,;]+/).map(v => v.trim().toUpperCase()).filter(Boolean))];
    const heldSet = new Set(held.map(u => u.serial));
    return {held:held.length, present:seen.filter(s => heldSet.has(s)), missing:held.filter(u => !seen.includes(u.serial)).map(u => u.serial),
      extra:seen.filter(s => !heldSet.has(s)).map(s => ({sn:s, why:!U(s) ? "not in the system" : retOfUnit(U(s)) !== rid ? `belongs to ${Rt(retOfUnit(U(s))) ? Rt(retOfUnit(U(s))).name : "our warehouse"}` : U(s).status}))}; },
  postVisit(rid, res, soldSns, day, note){ if (guard("visit")) return "x"; if (ownerMsg(rid)) return ownerMsg(rid); if (!(day <= 0 && day >= -7)) return "Visit date: today or the last 7 days.";
    const bad = soldSns.find(s => !res.missing.includes(s)); if (bad) return `${bad} was seen in the store, so it can't be marked sold.`;
    if (soldSns.length){ const e = OPS.recordSale(soldSns, day, "Store visit", note); if (typeof e === "string") return e; }
    S.visits.push({id:"V" + seq(), rid, day, by:me().name, held:res.held, present:res.present.length, sold:soldSns.length, unexplained:res.missing.filter(s => !soldSns.includes(s)), extra:res.extra, note:note || ""});
    if (res.extra.length || res.missing.length > soldSns.length) notify("admin", `Store visit at ${Rt(rid).name}: ${res.missing.length - soldSns.length} cycles missing and not confirmed sold, ${res.extra.length} unexpected serials.`, "warn");
    log(`${who()} visited ${Rt(rid).name}: ${res.present.length} on the floor, ${soldSns.length} confirmed sold`); return {sold:soldSns.length}; },
  /* ---------- returns ---------- */
  returnUnit(sn, reason, note, replace, creditNote){
    if (guard("ret")) return "x"; const u = U(sn); if (["sold","paid"].includes(u.status)) return `${sn} is recorded as sold (${fmtD(u.soldDay)}). If the customer brought it back, undo the sale first.`; if (u.status !== "delivered") return "Only cycles at a store can be returned.";
    if (!RETURN_REASONS.includes(reason)) return "Choose a reason.";
    if (!/^[A-Z0-9/-]{4,20}$/i.test(creditNote || "")) return "Enter the credit note number (4-20 letters, digits, / or -).";
    if (S.returns.some(r => r.creditNote.toUpperCase() === creditNote.toUpperCase())) return `Credit note ${creditNote} is already used.`;
    const days = aging(u), limit = holdOf(retOfUnit(u));
    if (days > limit && !can("approveReturn")){
      S.returnRequests.push({id:"RQ" + seq(), sn, reason, note, replace, creditNote, by:me().name, day:0, status:"Pending"});
      ["admin","saleshead"].forEach(r => notify(r, `Return request: ${sn} held ${days} days at ${Rt(retOfUnit(u)).name} (${reason}) needs approval.`, "warn"));
      log(`${who()} requested return of ${sn} (held ${days} d): needs approval`); return {requested:true}; }
    return OPS.doReturn(u, reason, note, replace, creditNote);
  },
  doReturn(u, reason, note, replace, creditNote){
    const l = L(u.lineId), o = O(l.oid), rid = o.rid, price = u.price, paidPart = u.allocated || 0;
    S.returns.push({id:"RT-" + S.retN++, sn:u.serial, rid, ono:o.no, lineId:l.id, day:0, reason, note, replace, creditNote:creditNote.toUpperCase(), by:me().name, price, paidPart});
    unitEvent(u, `Returned from ${Rt(rid).name}: ${reason}${note ? " (" + note + ")" : ""}; credit note ${creditNote.toUpperCase()}; waiting for inspection`);
    Object.assign(u, {status:"inspection", lineId:null, deliveryId:null, deliveredDay:null, due:null, price:null, allocated:0, paidDay:null, readyDay:0});   // never straight to Ready (fixes QA-02)
    if (!replace){ l.qty -= 1; l.returned += 1; }
    recomputeMoney(); fillGaps(); checkClosure(o);
    log(`${who()} took back ${u.serial} from ${Rt(rid).name} (${reason}); credit note ${creditNote.toUpperCase()}`);
    return {price, paidPart, credit: unappliedOf(rid)};
  },
  decideReturn(id, ok, why){ if (guard("approveReturn")) return "x"; const q = S.returnRequests.find(x => x.id === id); if (q.status !== "Pending") return "Already decided.";
    if (!ok && (!why || why.length < 5)) return "Give a reason for refusing.";
    q.status = ok ? "Approved" : "Refused"; q.decidedBy = me().name; q.why = why || "";
    if (ok){ const u = U(q.sn); if (u.status !== "delivered") return "That cycle is no longer unsold at the store."; OPS.doReturn(u, q.reason, q.note, q.replace, q.creditNote); }
    log(`${who()} ${ok ? "approved" : "refused"} return of ${q.sn}${why ? ": " + why : ""}`); return null; },
  /* ---------- money ---------- */
  defaultAlloc(rid, total){ // oldest due date first, across all the retailer's lines (decision 4)
    const units = S.units.filter(u => u.status === "sold" && retOfUnit(u) === rid && unpaidOf(u) > 0).sort((a, b) => a.due - b.due || a.serial.localeCompare(b.serial));
    const per = {}; let left = total;
    units.forEach(u => { if (left <= 0) return; const take = r2(Math.min(left, unpaidOf(u))); per[u.lineId] = r2((per[u.lineId] || 0) + take); left = r2(left - take); });
    return per; },
  recordReceipt(rc){
    if (guard("pay")) return "x"; rc = {...rc, ref:String(rc.ref || "").trim().toUpperCase()};
    if (isNaN(rc.amount) || rc.amount < 0) return "Amount received: digits only, up to 2 decimals (e.g. 125000 or 1250.50).";
    if (isNaN(rc.tds) || isNaN(rc.discount)) return "TDS and discount: digits only, up to 2 decimals (0 if none).";
    if (rc.amount + rc.tds + rc.discount <= 0) return "Nothing to record.";
    { const gross = rc.amount + rc.tds + rc.discount; if (rc.amount > 0 && rc.tds > gross * .1) return "TDS cannot be more than 10% of the amount settled. Check the figure."; if (rc.discount > gross * .2) return "A discount over 20% of the amount settled needs a credit note, not a receipt."; }
    if (rc.discount > 0 && (!rc.discountReason || rc.discountReason.length < 5)) return "Say what the discount is for (scheme, cash discount...).";
    if (!(rc.valueDay <= 0 && rc.valueDay >= -60)) return "Value date must be within the last 60 days.";
    if (rc.mode === "Cash"){
      if (!/^[A-Z0-9/-]{3,20}$/i.test(rc.ref)) return "Enter the cash receipt number.";
      const today = sum(S.receipts.filter(r => !r.reversed && r.rid === rc.rid && r.mode === "Cash" && r.valueDay === rc.valueDay), r => r.amount);
      if (S.receipts.some(r => !r.reversed && r.mode === "Cash" && r.ref === rc.ref)) return `Cash receipt ${rc.ref} is already recorded.`;
      if (today + rc.amount >= S.settings.cashCap) return `Cash from one retailer must stay under ${rs(S.settings.cashCap)} a day (already ${rs(today)}). Ask for a bank transfer.`;
    } else {
      if (!rc.ref || rc.ref.length < 6) return `Enter the ${rc.mode === "Cheque" ? "cheque number" : rc.mode === "UPI" ? "UPI reference" : "UTR"} (6+ characters).`;
      if (!rc.bank) return "Choose the bank the money came into.";
      if (S.receipts.some(r => !r.reversed && r.mode === rc.mode && r.ref.toUpperCase() === rc.ref)) return `${rc.ref} is already recorded. The same reference can't be used twice.`;
    }
    const pool = r2(rc.amount + rc.tds + rc.discount), allocated = r2(sum(rc.allocs, a => a.amount));
    if (rc.allocs.some(a => isNaN(a.amount) || a.amount < 0)) return "Allocations: digits only, up to 2 decimals.";
    if (allocated > pool) return `You allocated ${rs(allocated)} but only ${rs(pool)} came in.`;
    for (const a of rc.allocs){ if (a.amount > balOf(L(a.lineId)) + 0.001) return `${O(L(a.lineId).oid).no} ${M(L(a.lineId).mid).name}: only ${rs(balOf(L(a.lineId)))} is owed.`; }
    const r = {...rc, id:"rc" + S.rN, no:"RCP-" + S.rN++, day:0, by:me().name, byId:S.me, reversed:null, allocs:rc.allocs.filter(a => a.amount > 0)};
    S.receipts.push(r); const closed = S.orders.filter(o => o.status !== "Closed"); recomputeMoney();
    const nowClosed = closed.filter(o => o.status === "Closed").map(o => o.no);
    log(`${who()} recorded ${r.no}: ${rs(r.amount)} ${r.mode}${r.ref ? " " + r.ref : ""} from ${Rt(r.rid).name}${r.tds ? `, TDS ${rs(r.tds)}` : ""}${r.discount ? `, discount ${rs(r.discount)}` : ""}`);
    return {r, unapplied:r2(pool - allocated), closed:nowClosed};
  },
  reverseReceipt(id, reason){ if (guard("reverse")) return "x"; const r = S.receipts.find(x => x.id === id); if (r.reversed) return "Already reversed."; if (r.byId === S.me) return "You recorded this receipt, so another Finance or Admin user must reverse it.";
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    r.reversed = {by:me().name, reason, day:0}; recomputeMoney(); log(`${who()} reversed ${r.no} (${rs(r.amount)}): ${reason}`); notify("admin", `${me().name} reversed ${r.no} (${rs(r.amount)}, ${Rt(r.rid).name}): ${reason}`, "warn"); return null; },
  applyCredit(rid){ if (guard("pay")) return "x"; const avail = unappliedOf(rid); if (avail <= 0) return "No unapplied credit.";
    const per = OPS.defaultAlloc(rid, avail), total = r2(sum(Object.values(per), v => v)); if (!total) return "Nothing is owed to apply it to.";
    Object.entries(per).forEach(([lineId, amount]) => S.adjust.push({id:"aj" + seq(), rid, lineId, type:"apply", amount, reason:"Unapplied credit applied", by:me().name, day:0, reversed:null}));
    recomputeMoney(); log(`${who()} applied ${rs(total)} of ${Rt(rid).name}'s credit`); return {total}; },
  writeOff(lid, amount, reason){ if (guard("writeoffMoney")) return "x"; const l = L(lid);
    if (isNaN(amount) || amount <= 0) return "Enter the amount to write off."; if (amount > balOf(l)) return `Only ${rs(balOf(l))} is owed.`; const done = sum(S.adjust.filter(a => a.type === "writeoff" && a.lineId === lid && !a.reversed), a => a.amount); if (done + amount > 5000) return `Write-offs on one line can total ₹5,000 at most (${rs(done)} already). Use a credit note for more.`;
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    S.adjust.push({id:"aj" + seq(), rid:O(l.oid).rid, lineId:lid, type:"writeoff", amount, reason, by:me().name, day:0, reversed:null}); recomputeMoney(); log(`${who()} wrote off ${rs(amount)} on ${O(l.oid).no}: ${reason}`); return null; },
  /* ---------- catalog and terms: maker-checker ---------- */
  requestChange(kind, target, value, reason){ if (guard(kind === "price" ? "requestChange" : "retailers")) return "x";
    if (!reason || reason.length < 5) return "Give a reason (5+ characters).";
    if (kind === "price"){ const m = M(target); if (isNaN(value)) return "Price: digits only.";
      if (value < 5000 || value > 300000) return "Unit price must be between ₹5,000 and ₹3,00,000."; if (value === m.price) return "That's the current price.";
      if (Math.abs(value - m.price) / m.price > .3) return "That's more than a 30% change. Check the number; large changes need a new model entry.";
      if (S.changes.some(c => c.status === "Pending" && c.kind === "price" && c.target === target)) return "A price change for this model is already waiting for approval."; }
    if (kind === "terms"){ if (isNaN(value) || value < 0 || value > 120) return "Payment terms: whole days from 0 to 120."; if (value === Rt(target).terms) return "Those are the current terms."; }
    if (kind === "hold"){ if (isNaN(value) || value < 7 || value > 180) return "Holding period: 7 to 180 days."; if (value === holdOf(target)) return "That's the current holding period."; }
    if (kind === "limit"){ if (isNaN(value) || value < 0 || value > 5000000) return "Credit limit: ₹0 to ₹50,00,000."; if (S.changes.some(c => c.status === "Pending" && c.kind === "limit" && c.target === target)) return "A credit limit change for this retailer is already waiting."; }
    const c = {id:"CH-" + S.chN++, kind, target, value, reason, by:me().name, byId:S.me, day:0, status:"Pending"}; S.changes.push(c);
    notify("finance", `${{price:"Price", terms:"Payment terms", limit:"Credit limit", hold:"Holding period"}[kind]} change waiting for approval: ${kind === "price" ? M(target).name + " → " + rs(value) : Rt(target).name + " → " + (kind === "limit" ? lakh(value) : value + " days")} (by ${me().name}).`, "warn");
    log(`${who()} requested ${kind} change ${c.id}: ${reason}`); return {c}; },
  decideChange(id, ok, why){ if (guard("approveChange")) return "x"; const c = S.changes.find(x => x.id === id);
    if (c.status !== "Pending") return "Already decided."; if (c.byId === S.me) return "You requested this change. Someone else must approve it.";
    if (!ok && (!why || why.length < 5)) return "Give a reason for rejecting.";
    c.status = ok ? "Approved" : "Rejected"; c.decidedBy = me().name; c.why = why || "";
    if (ok && c.kind === "price"){ const m = M(c.target); m.price = c.value; m.priceHistory.push({day:0, price:c.value, reason:c.reason, by:c.by, approvedBy:me().name}); }
    if (ok && c.kind === "terms"){ const r = Rt(c.target); (r.termsHistory = r.termsHistory || []).push({day:0, from:r.terms, to:c.value, reason:c.reason, by:c.by, approvedBy:me().name}); r.terms = c.value; }
    if (ok && c.kind === "hold"){ const r = Rt(c.target); (r.holdHistory = r.holdHistory || []).push({day:0, from:holdOf(r.id), to:c.value, reason:c.reason, by:c.by, approvedBy:me().name}); r.holdDays = c.value; }
    if (ok && c.kind === "limit"){ const r = Rt(c.target); (r.limitHistory = r.limitHistory || []).push({day:0, from:r.limit, to:c.value, reason:c.reason, by:c.by, approvedBy:me().name}); r.limit = c.value; }
    notify(c.byId, `${c.id} ${ok ? "approved" : "rejected"} by ${me().name}${why ? ": " + why : ""}.`, ok ? "good" : "bad");
    log(`${who()} ${ok ? "approved" : "rejected"} ${c.id}`); return null; },
  /* ---------- catalog ---------- */
  addColour(mid, name, hex){ if (guard("catalog")) return "x"; const m = M(mid); name = (name || "").trim().replace(/\s+/g, " ");
    if (!/^[A-Za-z][A-Za-z ]{1,24}$/.test(name)) return "Colour name: letters and spaces only (2-25 characters).";
    name = name.replace(/\b\w/g, c => c.toUpperCase()); if (m.colours.some(c => c.name.toLowerCase() === name.toLowerCase())) return `${m.name} already has ${name}.`;
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return "Pick a swatch colour."; m.colours.push({name, hex, active:true}); log(`${who()} added colour ${name} to ${m.name}`); return null; },
  toggleColour(mid, name){ if (guard("catalog")) return "x"; const m = M(mid), c = m.colours.find(x => x.name === name), used = S.units.some(u => u.mid === mid && u.colour === name) || linesOf().some(l => l.mid === mid && l.colour === name);
    if (c.active && !used){ m.colours = m.colours.filter(x => x !== c); log(`${who()} removed unused colour ${name} from ${m.name}`); return "removed"; }
    c.active = !c.active; log(`${who()} ${c.active ? "re-activated" : "retired"} colour ${name} on ${m.name}`); return null; },
  saveSpecs(mid, specs){ if (guard("catalog")) return "x"; if (!specs.length) return "A model needs at least one allowed spec."; M(mid).specs = specs; log(`${who()} updated allowed specs for ${M(mid).name}`); return null; },
  addModel(name, code, price, colourName, hex, specs){ if (guard("catalog")) return "x"; name = (name || "").trim(); code = (code || "").trim().toUpperCase();
    if (!/^[A-Za-z0-9 -]{2,20}$/.test(name)) return "Model name: 2-20 letters, digits, spaces or hyphens."; if (S.models.some(m => m.name.toLowerCase() === name.toLowerCase())) return "That model already exists.";
    if (!/^[A-Z]{3}$/.test(code)) return "Serial prefix: exactly 3 capital letters."; if (S.models.some(m => m.code === code)) return "That prefix is used by another model.";
    if (isNaN(price) || price < 5000 || price > 300000) return "Unit price: ₹5,000 to ₹3,00,000."; if (!specs.length) return "Tick at least one allowed spec.";
    const id = "m" + (S.models.length + 1) + seq(); S.models.push({id, name, code, price, active:true, colours:[], specs, priceHistory:[{day:0, price, reason:"New model", by:me().name, approvedBy:"-"}]}); S.next[id] = 1;
    const e = OPS.addColour(id, colourName, hex); if (e){ S.models.pop(); return e; } log(`${who()} added model ${name}`); return null; },
  toggleModel(mid){ if (guard("catalog")) return "x"; const m = M(mid); m.active = !m.active; log(`${who()} ${m.active ? "re-activated" : "retired"} model ${m.name}`); return null; },
  /* ---------- retailers and users ---------- */
  saveRetailer(r){ if (guard("retailers")) return "x"; r = {...r, name:String(r.name || "").trim().replace(/\s+/g, " "), gstin:String(r.gstin || "").trim().toUpperCase(), city:String(r.city || "").trim()};
    if (!r.name || r.name.length < 3) return "Retailer name: 3+ characters."; if (S.retailers.some(x => x.id !== r.id && x.name.toLowerCase() === r.name.toLowerCase())) return "A retailer with that name exists.";
    if (S.retailers.some(x => x.id !== r.id && x.gstin === r.gstin)) return `GSTIN ${r.gstin} belongs to ${S.retailers.find(x => x.gstin === r.gstin).name}.`;
    if (!GSTIN_RE.test(r.gstin)) return "GSTIN must be 15 characters, e.g. 29ABCPK1234D1Z5."; if (!/^\+?[0-9 ]{10,16}$/.test(r.wa)) return "WhatsApp number: 10-16 digits, e.g. +91 98450 12345.";
    if (!r.city) return "City is required."; if (!S.users.some(u => u.id === r.sales && ["sales","saleshead"].includes(u.role))) return "Choose the sales owner.";
    if (isNaN(r.limit) || r.limit < 0) return "Credit limit: digits only.";
    if (r.id){ const x = Rt(r.id); const termsChanged = r.terms !== x.terms, limitChanged = r.limit !== x.limit, holdChanged = r.holdDays !== undefined && r.holdDays !== holdOf(x.id);
      if (holdChanged){ const c = OPS.requestChange("hold", r.id, r.holdDays, "Changed in retailer edit"); if (typeof c === "string") return c; }
      if (termsChanged){ const c = OPS.requestChange("terms", r.id, r.terms, "Changed in retailer edit"); if (typeof c === "string") return c; }
      if (limitChanged){ const c = OPS.requestChange("limit", r.id, r.limit, "Changed in retailer edit"); if (typeof c === "string") return c; }
      Object.assign(x, {...r, terms:x.terms, limit:x.limit, holdDays:x.holdDays}); log(`${who()} updated retailer ${r.name}`);
      return termsChanged || limitChanged || holdChanged ? {termsPending:true} : null; }
    if (isNaN(r.terms) || r.terms < 0 || r.terms > 120) return "Payment terms: whole days from 0 to 120.";
    if (r.holdDays === undefined || isNaN(r.holdDays)) r.holdDays = S.settings.defaultHold; if (r.holdDays < 7 || r.holdDays > 180) return "Holding period: 7 to 180 days.";
    const id = "r" + (S.retailers.length + 1) + seq(), START = 300000, want = r.limit; S.retailers.push({...r, id, limit:Math.min(want, START), active:true, onboarded:0}); log(`${who()} added retailer ${r.name}`);
    if (want > START){ OPS.requestChange("limit", id, want, "Requested at onboarding"); return {termsPending:true}; } return null; },
  toggleRetailer(id){ if (guard("retailers")) return "x"; const r = Rt(id); if (r.active && S.orders.some(o => o.rid === id && live(o))) return "This retailer has open orders. Close or cancel them first."; r.active = !r.active; log(`${who()} ${r.active ? "re-activated" : "deactivated"} ${r.name}`); return null; },
  saveUser(u){ if (guard("users")) return "x"; if (!u.name || u.name.length < 3) return "Name: 3+ characters."; if (!ROLES[u.role]) return "Choose a role.";
    if (u.id){ const x = S.users.find(k => k.id === u.id); if (x.id === S.me && u.role !== "admin" && S.users.filter(k => k.role === "admin" && k.active).length < 2) return "You are the only Admin; you can't remove your own Admin role."; Object.assign(x, u); }
    else S.users.push({...u, id:"u" + (S.users.length + 1) + seq(), active:true}); log(`${who()} saved user ${u.name} (${ROLES[u.role]})`); return null; },
  toggleUser(id){ if (guard("users")) return "x"; const u = S.users.find(k => k.id === id); if (id === S.me) return "You can't deactivate yourself.";
    const owned = S.retailers.filter(r => r.active && r.sales === id); if (u.active && owned.length) return `${u.name} still owns ${owned.length} retailers (${owned.map(r => r.name).join(", ")}). Reassign them in Retailers → Edit first.`;
    if (u.active) S.settings.wa.recipients.filter(r => r.userId === id).forEach(r => r.active = false);
    u.active = !u.active; log(`${who()} ${u.active ? "re-activated" : "deactivated"} ${u.name}`); return null; },
};
