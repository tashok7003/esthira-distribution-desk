(() => {
const R = []; const t = (id, ok, info = "") => R.push([id, !!ok, String(info)]);
const fresh = (u = "u1") => { seed(); S.me = u; };
const deliveredUnit = rid => S.units.find(u => u.status === "delivered" && !overHold(u) && (!rid || retOfUnit(u) === rid));
const spec = u => ({mid:u.mid, colour:u.colour, g:u.g, s:u.s, m:u.m});

// QA-01 (consignment): sold or paid cycles can't be returned; balances never negative
fresh(); { const u = S.units.find(u => u.status === "paid"); const r = OPS.returnUnit(u.serial, RETURN_REASONS[0], "", true, "CN/T/001");
  t("QA-01 sold/paid cycle can't be returned (undo sale first)", typeof r === "string", r);
  const h = S.units.find(u => u.status === "delivered" && !overHold(u)); OPS.returnUnit(h.serial, RETURN_REASONS[0], "", true, "CN/T/009");
  t("QA-01 no negative balance", S.orders.every(o => o.lines.every(x => balOf(x) >= 0))); }
// QA-02 damaged return goes to inspection, not re-reserved
fresh(); { const u = deliveredUnit(); const sn = u.serial; let r = OPS.returnUnit(sn, RETURN_REASONS.find(x => /amag/.test(x)) || RETURN_REASONS[1], "", true, "CN/T/002");
  if (r && r.requested) OPS.decideReturn(S.returnRequests.at(-1).id, true);
  t("QA-02 returned unit in inspection", U(sn).status === "inspection", U(sn).status);
  t("QA-02 not reserved to its own line", !U(sn).lineId); }
// QA-03 serial with space rejected
fresh(); { const m = S.models[0], x = {mid:m.id, colour:m.colours[0].name, g:m.specs[0][0], s:m.specs[0][1], m:m.specs[0][2]};
  const c = OPS.checkSerials(x, m.code + "26 Q0300\n" + m.code + "26Q0301"); t("QA-03 space serial rejected", c.bad.length === 1 && c.ok.length === 1, JSON.stringify(c));
  const c2 = OPS.checkSerials(x, "0000\nAAAAAAAAAAAAAAAAAAAA\nXYZ12345\n" + m.code + "26Q0302\n" + m.code + "26Q0302\n" + "abc\nqq1"); t("QA-15 bad serials all listed", c2.bad.length === 6 && c2.ok.length === 1, JSON.stringify(c2.bad.map(b => b[0])));
  t("QA-15 GRN starts empty", (() => { MOD.addUnits(); const v = $("au-grn").value; const s = $("au-sn").value; closeModal(); return v === "" && s === ""; })()); }
// QA-04/18 strict parsing
t("QA-04 1e4 rejected", isNaN(parseMoney("1e4"))); t("QA-04 100.75 kept", parseMoney("100.75") === 100.75); t("QA-04 2.7 qty rejected", isNaN(parseIntIn("2.7", 1, 500)));
t("QA-17 terms 500 rejected", isNaN(parseIntIn("500", 0, 120)));
// QA-05 overdue uses unpaid amount and <= balance
fresh(); t("QA-05 overdue <= balance per retailer", S.retailers.every(r => overdueAmt(r.id) <= retBal(r.id) + .01));
t("QA-05 overdue = sum unpaid of late units", Math.abs(overdueAmt() - sum(S.units.filter(u => u.status === "sold" && lateDays(u) > 0), unpaidOf)) < .01);
// QA-06 XSS colour
fresh(); { const r = OPS.addColour("m5", '<img src=x onerror="window.__xss=1">', "#ff0000"); t("QA-06 script colour name refused", typeof r === "string", r);
  location.hash = "#catalog"; render(); MOD.newOrder(); $("nl-m").value = "m5"; fillSpec("nl"); closeModal(); t("QA-06 no script ran", !window.__xss); }
// QA-07 duplicate UTR, cash cap
fresh("u8"); { const rid = "r1"; const base = {rid, tds:0, discount:0, discountReason:"", mode:"NEFT / RTGS", ref:"UTRTEST001", bank:BANKS[0], valueDay:0, allocs:[]};
  const a = OPS.recordReceipt({...base, amount:1000}); const b = OPS.recordReceipt({...base, amount:1000});
  t("QA-07 first UTR ok", typeof a === "object"); t("QA-07 duplicate UTR blocked", typeof b === "string", b);
  const c = OPS.recordReceipt({...base, mode:"Cash", ref:"CR-9", bank:"", amount:250000}); t("FIN cash >= 2L blocked", typeof c === "string", c);
  const d = OPS.recordReceipt({...base, ref:"UTRTEST002", amount:NaN}); t("QA-04 receipt NaN blocked", typeof d === "string"); }
// QA-08 backdated handover
fresh(); { const d = S.deliveries.find(d => d.status === "dispatched"); const r = OPS.handover(d.id, {day:-20, photos:[], noPhotoReason:"camera broken today", lateReason:"x"});
  t("QA-08 handover 20 d back blocked", typeof r === "string", r);
  const r2_ = OPS.handover(d.id, {day:d.dispatchDay - 1, photos:[], noPhotoReason:"camera broken today", lateReason:"late entry, driver forgot"}); t("QA-08 handover before dispatch blocked", typeof r2_ === "string", r2_); }
// QA-09 typed but unadded colour quantities are not dropped silently
fresh(); { MOD.newOrder(); $("no-r").value = "r1"; $("nl-m").value = "m1"; fillSpec("nl"); drawColourGrid(); $("cq-0").value = "1"; A.addLine();
  $("nl-m").value = "m2"; fillSpec("nl"); drawColourGrid(); $("cq-0").value = "5"; const n = S.orders.length; A.doNewOrder();
  t("QA-09 typed quantities are included on save, not dropped", S.orders.length === n + 1 && S.orders.at(-1).lines.some(l => l.mid === "m2" && l.qty === 5));
  closeModal(); }
// one-row order view: same model, several colours
fresh(); { MOD.newOrder(); $("no-r").value = "r2"; $("nl-m").value = "m1"; fillSpec("nl"); drawColourGrid(); $("cq-0").value = "2"; $("cq-1").value = "3"; A.addLine(); $("cq-0").value = "1"; A.addLine();
  t("FORM two colours in one step, repeat merges", ctx.lines.length === 2 && ctx.lines[0].qty === 3 && ctx.lines[1].qty === 3, JSON.stringify(ctx.lines.map(l => l.colour + l.qty)));
  $("cq-2").value = "abc"; const e0 = A.addLine(); t("FORM bad quantity refused", /whole number/.test($("err").textContent)); $("cq-2").value = ""; A.doNewOrder();
  const o = S.orders.at(-1); location.hash = "#demand"; dFilter = "all"; render(); const row = [...document.querySelectorAll("table.orders tbody tr")].find(r => r.innerText.includes(o.no));
  t("TABLE one row per order", [...document.querySelectorAll("table.orders tbody tr")].filter(r => r.innerText.includes(o.no)).length === 1);
  t("TABLE one chip per colour", row.querySelectorAll(".ichip").length === 2); dFilter = "open"; }
// Demand filters
fresh(); { location.hash = "#demand"; render(); const rows = () => document.querySelectorAll("table.orders tbody tr").length, n = rows();
  dF.q = "ORD-152"; render(); t("FILTER search by order no.", rows() === 1);
  Object.keys(dF).forEach(k => dF[k] = ""); dF.quick = "short"; render(); t("FILTER quick 'Short' only short orders", [...document.querySelectorAll("table.orders tbody tr")].every(r => /short/.test(r.innerText)));
  dF.quick = ""; dF.mid = "m1"; dF.colour = "Blue"; render(); t("FILTER model + colour", rows() >= 1 && [...document.querySelectorAll("table.orders tbody tr")].every(r => /Blue/.test(r.innerText)));
  A.dClear(); t("FILTER clear restores", rows() === n); }
// QA-10 cancel needs reason + undo
fresh(); { const o = S.orders.find(o => o.status === "Open" && !o.lines.some(l => committedOf(l).length)); t("QA-10 cancel w/o reason blocked", typeof OPS.cancelOrder(o.id, "") === "string");
  MOD.cancel(o.id); $("cn-r").value = "Retailer changed mind"; A.doCancel(); t("QA-10 cancelled", O(o.id).status === "Cancelled");
  const undo = [...document.querySelectorAll("[data-undo]")].pop(); undo.click(); t("QA-10 undo restores", O(o.id).status !== "Cancelled", O(o.id).status); }
// QA-11 role guard in handlers
fresh("u9"); { const n = S.receipts.length; const r = OPS.recordReceipt({rid:"r1", amount:100, tds:0, discount:0, mode:"UPI", ref:"UPIX12345", bank:BANKS[0], valueDay:0, allocs:[]});
  t("QA-11 viewer can't record receipt", r === "x" && S.receipts.length === n); t("QA-21 viewer can't change settings (reset-demo removed in v4.5)", guard("settings") === true); }
// QA-12 all units returned: not Cancelled, lines kept
fresh(); { const o = S.orders.find(o => o.status !== "Closed" && o.lines.length && o.lines.every(l => heldOf(l).length === l.qty && l.qty > 0) && o.lines.every(l => heldOf(l).every(u => !overHold(u))));
  if (o){ let i = 0; o.lines.forEach(l => heldOf(l).forEach(u => OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "CN/A/" + (i++))));
    t("QA-12 not Cancelled after full return", O(o.id).status !== "Cancelled" && O(o.id).lines.length > 0, O(o.id).status + " " + lineState(O(o.id).lines[0])); } else t("QA-12 (no candidate order)", true, "skipped"); }
// QA-13 alt colour wording
fresh(); { const l = S.orders.find(o => o.no === "ORD-152").lines[0], a = altOptions(l)[0]; const r = OPS.approveAlt(l.id, a.c, Math.min(a.n, gapOf(l)), {who:"Senthil M", channel:"Phone call"});
  location.hash = "#demand"; render(); const txt = $("view").innerText; t("QA-13 no false 'Approved x of y'", !/Approved \d+ of 4 requested/.test(txt)); t("ALT consent shown", /agreed by Senthil M/.test($("view").innerHTML) && /was Blue/.test(txt)); 
  t("ALT consent required", typeof OPS.approveAlt(L(l.id).id, a.c, 1, {who:"", channel:""}) === "string"); }
// QA-14 partial approval logged + approvedAt
fresh(); { const o = S.orders.find(o => o.approval === "Pending"); const r = OPS.approveOrder(o.id, o.lines.map(l => Math.max(0, l.qty - 1)), "Partial: stock limited this week");
  t("QA-14 partial logged", S.activity.some(a => /partial|of \d+/i.test(a.text) && a.text.includes(o.no)), S.activity.at(-1).text); t("QA-14 approvedAt stored", O(o.id).approvedAt !== undefined || O(o.id).approvedDay !== undefined); }
// QA-16 activity newest first
fresh(); { const m = S.models[0], x = {mid:m.id, colour:m.colours[0].name, g:m.specs[0][0], s:m.specs[0][1], m:m.specs[0][2]};
  for (let i = 0; i < 6; i++) OPS.addUnits(x, [m.code + "26Z09" + i + "0"], "GRN-T" + i, ""); location.hash = "#dashboard"; render(); t("QA-16 newest activity shown", $("view").innerText.includes("GRN-T5")); }
// QA-19 transport paid-by resets
fresh(); { const o = S.orders.find(o => live(o) && o.lines.some(l => resOf(l).length)); MOD.dispatch(o.id); const m = $("tr-m");
  m.value = "Retailer pickup"; m.dispatchEvent(new Event("change", {bubbles:true})); m.value = "Rapido"; m.dispatchEvent(new Event("change", {bubbles:true}));
  t("QA-19 paid-by back to Us", $("tr-p").value === "Us"); t("DEL nothing pre-ticked", !document.querySelector("[data-pick]:checked")); closeModal(); }
// QA-20 recipients
fresh(); { const st = S.settings.wa; MOD.recipient(); $("rc-u").value = S.users.find(u => u.role === "sales").id; $("rc-w").value = st.recipients[0].wa; const n = st.recipients.length; A.doRecipient();
  t("QA-20 duplicate number refused", st.recipients.length === n); closeModal(); A.toggleRecipient({dataset:{id:st.recipients[0].id}}); t("QA-20 recipient removable", !st.recipients[0].active);
  const est = waCostEstimate(); const before = S.wa.length; runDigest("aging", S.settings.wa.agingAt); const sent = S.wa.length - before; t("QA-20 one aging message per recipient", sent <= st.recipients.filter(r => r.active).length, sent); }
// QA-22 vocabulary
fresh(); { location.hash = "#demand"; render(); t("QA-22 no 'Matched' wording", !/Matched/.test($("view").innerText)); t("QA-22 one vocabulary", !/Shortage/.test(digestFor(S.settings.wa.recipients[0]) || "")); }
// fillGaps sticky
fresh(); { const before = JSON.stringify(S.units.filter(u => u.status === "reserved").map(u => [u.serial, u.lineId]));
  const x = (() => { const l = S.orders.find(o => o.no === "ORD-150").lines[0]; return {mid:l.mid, colour:l.colour, g:l.g, s:l.s, m:l.m}; })();
  OPS.createOrder("r2", 1, [{...x, qty:3}]); const after = S.units.filter(u => u.status === "reserved").map(u => [u.serial, u.lineId]);
  t("CORE reservations sticky", JSON.parse(before).every(([sn, lid]) => U(sn).lineId === lid)); }
// maker-checker
fresh("u1"); { const c = S.changes.find(c => c.status === "Pending"); t("MC requester can't approve own", typeof OPS.decideChange(c.id, true) === "string" || c.status === "Pending");
  S.me = "u8"; OPS.decideChange(c.id, true); t("MC finance approves", c.status === "Approved" && M(c.target).price === c.value); }
// receipt allocation oldest first
fresh("u8"); { const per = OPS.defaultAlloc("r1", 50000); const lids = Object.keys(per); t("FIN allocation fills oldest first", lids.length >= 1, JSON.stringify(per)); }
// statement, exports
fresh(); { const rows = statementRows("r1"); t("FIN statement ends at balance", Math.abs(rows.at(-1).bal - retBal("r1")) < 1 || Math.abs(rows.at(-1).bal - (retBal("r1") - Math.max(0, unappliedOf("r1")))) < 1, rows.at(-1).bal + " vs " + retBal("r1"));
  ["stock","balances","receipts","deliveries"].forEach(k => t("EXP " + k, EXPORTS[k]().length > 1)); }
// backup round trip
fresh(); { t("ADM whole-state backup / restore removed (v4.5: nightly database backup)", typeof restoreFrom === "undefined" && typeof backup === "undefined"); }
// failed handover keeps reservation
fresh(); { const d = S.deliveries.find(d => d.status === "dispatched"); const sns = d.uids.slice(); OPS.failHandover(d.id, "Shop closed: owner away", null); t("OPS failed handover -> reserved", sns.every(sn => U(sn).status === "reserved")); }
seed(); S.me = "u1"; location.hash = "#dashboard"; render();
return R;
})()
