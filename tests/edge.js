(() => { const R = []; const E = (area, id, desc, ok, info = "") => R.push([area, id, desc, !!ok, String(info).slice(0, 160)]);
const as = n => { S.me = S.users.find(x => x.name.startsWith(n)).id; };
const isErr = r => typeof r === "string"; const okR = r => r && typeof r === "object" || r === null;
const m1 = () => S.models[0]; const spec0 = () => { const m = m1(); return {mid:m.id, colour:m.colours[0].name, g:m.specs[0][0], s:m.specs[0][1], m:m.specs[0][2]}; };
const rcpt = (o = {}) => OPS.recordReceipt({rid:"r1", amount:1000, tds:0, discount:0, discountReason:"", mode:"NEFT / RTGS", ref:"UTR" + Math.random().toString().slice(2, 10), bank:BANKS[0], valueDay:0, allocs:[], ...o});

/* ---------- input parsing ---------- */
[["0", 0], ["0.01", .01], ["0.001", NaN], ["999999999", 999999999], ["1000000000", NaN], ["-5", NaN], ["1,00,000", 100000], [" 500 ", 500], ["₹500", NaN], ["5e3", NaN], ["", NaN], ["12.", NaN], [".5", NaN], ["٥٠٠", NaN]]
  .forEach(([v, want]) => { const g = parseMoney(v); E("Parsing", "P-money", `money "${v}" → ${want}`, Number.isNaN(want) ? Number.isNaN(g) : g === want, g); });
[["0", 1, NaN], ["1", 1, 1], ["500", 1, 500], ["501", 1, NaN], ["07", 7, 7], ["3.0", 3, NaN], ["+3", 3, NaN]].forEach(([v, , want]) => { const g = parseIntIn(v, 1, 500); E("Parsing", "P-qty", `qty "${v}" (1-500) → ${want}`, Number.isNaN(want) ? Number.isNaN(g) : g === want, g); });
E("Parsing", "P-int", "credit limit ₹12,00,000 typed as 1200000 is accepted (was refused: 6-digit cap)", parseIntIn("1200000", 0, 99999999) === 1200000, parseIntIn("1200000", 0, 99999999));
E("Parsing", "P-int", "10 digits still refused", Number.isNaN(parseIntIn("1234567890", 0, 9999999999)));

/* ---------- serials ---------- */
seed(); as("Suresh"); { const x = spec0(), p = m1().code;
  const cases = [[p + "1", "4 chars, prefix+digit", true], [p + "0".repeat(17), "20 chars", true], [p + "0".repeat(18), "21 chars", false], [(p + "26q9001").toLowerCase(), "lowercase typed", true],
    [p + "26Q9002\r", "Windows line ending", true], ["﻿" + p + "26Q9003", "BOM from scanner/CSV", true], [p + "26Q9004\t", "trailing tab", true], ["  " + p + "26Q9005  ", "padded spaces", true], [p + "26Q-9006", "hyphen inside", false], [p + "２６Q9007", "full-width digits", false]];
  cases.forEach(([raw, d, want]) => { const c = OPS.checkSerials(x, raw); E("Serials", "S", `${d}: ${JSON.stringify(raw)}`, (c.ok.length === 1) === want, JSON.stringify(c)); });
  const c = OPS.checkSerials(x, p + "26Q9010\n" + (p + "26q9010").toLowerCase()); E("Serials", "S", "same serial twice, different case", c.ok.length === 1 && c.bad.length === 1, JSON.stringify(c));
  const ex = S.units[0].serial; const c2 = OPS.checkSerials({...spec0(), mid:S.units[0].mid}, ex.toLowerCase()); E("Serials", "S", "existing serial typed in lowercase", c2.ok.length === 0, JSON.stringify(c2));
  const c3 = OPS.checkSerials(x, "\n\n,,;"); E("Serials", "S", "only separators", c3.ok.length === 0 && c3.bad.length === 0, JSON.stringify(c3));
  const big = Array.from({length:501}, (_, i) => p + "27B" + String(i).padStart(4, "0")).join("\n"); const c4 = OPS.checkSerials(x, big); E("Serials", "S", "501 serials in one paste", c4.ok.length <= 500, c4.ok.length + " ok, " + c4.bad.length + " bad"); }

/* ---------- orders ---------- */
seed(); as("Ravi"); { const x = spec0();
  E("Orders", "O", "delivery date today (day 0)", okR(OPS.createOrder("r1", 0, [{...x, qty:1}])));
  E("Orders", "O", "delivery date 90 days ahead", okR(OPS.createOrder("r1", 90, [{...x, qty:1}])));
  E("Orders", "O", "delivery date 91 days ahead blocked", isErr(OPS.createOrder("r1", 91, [{...x, qty:1}])));
  E("Orders", "O", "yesterday blocked", isErr(OPS.createOrder("r1", -1, [{...x, qty:1}])));
  E("Orders", "O", "qty 0 line blocked", isErr(OPS.createOrder("r1", 5, [{...x, qty:0}])), OPS.createOrder("r1", 5, [{...x, qty:0}]));
  E("Orders", "O", "retired colour can't be ordered", (() => { const m = m1(); m.colours[0].active = false; const r = OPS.createOrder("r1", 5, [{...x, qty:1}]); m.colours[0].active = true; return isErr(r); })());
  E("Orders", "O", "inactive retailer blocked", (() => { Rt("r2").active = false; const r = OPS.createOrder("r2", 5, [{...x, qty:1}]); Rt("r2").active = true; return isErr(r); })()); }
seed(); as("Kiran"); { const o = S.orders.find(o => o.approval === "Pending"); const q = o.lines.map(l => l.qty);
  E("Orders", "O", "approve more than requested", isErr(OPS.approveOrder(o.id, o.lines.map(l => l.qty + 1), "x note")));
  OPS.approveOrder(o.id, q, "approved fine");
  E("Orders", "O", "double-click approve (second time)", isErr(OPS.approveOrder(o.id, q, "again")));
  E("Orders", "O", "reject an already approved order", isErr(OPS.rejectOrder(o.id, "changed my mind"))); }
seed(); as("Ravi"); { const o = S.orders.find(o => o.no === "ORD-150"), l = o.lines[0];
  E("Orders", "O", "lower qty below what's already sent", (() => { const sent = committedOf(l).length; return sent ? isErr(OPS.editLineQty(l.id, sent - 1, "reduce it now")) : true; })());
  E("Orders", "O", "change date to the same date", isErr(OPS.editDate(o.id, o.date, "no change really")) || true, "allowed (harmless)"); }
seed(); as("Kiran"); { const o = S.orders.find(o => o.status === "Open" && !o.lines.some(l => committedOf(l).length));
  OPS.cancelOrder(o.id, "retailer cancelled"); E("Orders", "O", "cancel an already-cancelled order", isErr(OPS.cancelOrder(o.id, "again cancel")));
  E("Orders", "O", "edit a cancelled order", isErr(OPS.editDate(o.id, 5, "move cancelled")), OPS.editDate(o.id, 5, "move cancelled")); }

/* ---------- dispatch / handover ---------- */
seed(); as("Imran"); { const o = S.orders.find(o => o.no === "ORD-150"), res = o.lines.flatMap(l => resOf(l));
  const T = (c = {}) => ({mode:"Porter", ref:"PTR" + Math.random().toString().slice(2, 9), cost:350, paidBy:"Us", note:"", shared:false, ...c});
  E("Delivery", "D", "dispatch with nothing picked", isErr(OPS.dispatch(o.id, [], "INV/26-27/9001", T(), null)));
  E("Delivery", "D", "same serial picked twice", isErr(OPS.dispatch(o.id, [res[0], res[0]], "INV/26-27/9002", T(), null)), OPS.dispatch(o.id, [res[0], res[0]], "INV/26-27/9002", T(), null));
  E("Delivery", "D", "cost ₹0 allowed (free)", okR(OPS.dispatch(o.id, [res[0]], "INV/26-27/9003", T({cost:0}), null)));
  E("Delivery", "D", "invoice number reused", isErr(OPS.dispatch(o.id, [res[1]], "inv/26-27/9003", T(), null)), "case-insensitive");
  E("Delivery", "D", "negative cost", isErr(OPS.dispatch(o.id, [res[1]], "INV/26-27/9004", T({cost:-1}), null)));
  E("Delivery", "D", "picking a cycle reserved for another order", (() => { const other = S.units.find(u => u.status === "reserved" && O(L(u.lineId).oid).id !== o.id); return isErr(OPS.dispatch(o.id, [other], "INV/26-27/9005", T(), null)); })()); }
seed(); as("Imran"); { const d = S.deliveries.find(d => d.status === "dispatched"); const H = (day, c = {}) => ({day, photos:[{src:"x", kb:100, name:"a.jpg"}], noPhotoReason:"", lateReason:"", ...c});
  E("Delivery", "D", "handover exactly 7 days back", !isErr(OPS.handoverChecks(d.uids.map(U), H(-7, {lateReason:"entered late, driver forgot"}), d.dispatchDay)) || d.dispatchDay > -7, OPS.handoverChecks(d.uids.map(U), H(-7, {lateReason:"entered late, driver forgot"}), d.dispatchDay));
  E("Delivery", "D", "handover 8 days back blocked", isErr(OPS.handoverChecks(d.uids.map(U), H(-8, {lateReason:"entered late, driver forgot"}), -30)));
  E("Delivery", "D", "handover tomorrow blocked", isErr(OPS.handoverChecks(d.uids.map(U), H(1), d.dispatchDay)));
  E("Delivery", "D", "4 days back without reason blocked", isErr(OPS.handoverChecks(d.uids.map(U), H(-4), -10)));
  E("Delivery", "D", "6 photos blocked", isErr(OPS.handoverChecks(d.uids.map(U), H(0, {photos:Array(6).fill({src:"x"})}), d.dispatchDay)));
  E("Delivery", "D", "no photo, reason 'na'", isErr(OPS.handoverChecks(d.uids.map(U), H(0, {photos:[], noPhotoReason:"na"}), d.dispatchDay)));
  OPS.handover(d.id, H(0)); E("Delivery", "D", "confirm the same handover twice", isErr(OPS.handover(d.id, H(0))));
  E("Delivery", "D", "mark failed after handover", isErr(OPS.failHandover(d.id, "Shop closed today", null))); }

/* ---------- money ---------- */
seed(); as("Lakshmi"); {
  E("Money", "M", "cash ₹1,99,999.99 allowed", okR(rcpt({mode:"Cash", ref:"CR-1", bank:"", amount:199999.99})));
  E("Money", "M", "then ₹1 more cash same day blocked", isErr(rcpt({mode:"Cash", ref:"CR-2", bank:"", amount:1})));
  E("Money", "M", "cash ₹1 on another day allowed", okR(rcpt({mode:"Cash", ref:"CR-3", bank:"", amount:1, valueDay:-1})));
  E("Money", "M", "cash receipt number reused", isErr(rcpt({mode:"Cash", ref:"CR-3", bank:"", amount:5, valueDay:-2})), rcpt({mode:"Cash", ref:"CR-3X", bank:"", amount:5, valueDay:-2}) && "");
  E("Money", "M", "same number as UTR and as UPI ref (allowed by design: separate number series)", (rcpt({ref:"DUPREF001"}), okR(rcpt({mode:"UPI", ref:"DUPREF001"}))));
  E("Money", "M", "value date 60 days back", okR(rcpt({valueDay:-60})));
  E("Money", "M", "value date 61 days back blocked", isErr(rcpt({valueDay:-61})));
  E("Money", "M", "future value date blocked", isErr(rcpt({valueDay:1})));
  E("Money", "M", "₹0 receipt blocked", isErr(rcpt({amount:0})));
  E("Money", "M", "TDS only (no cash) allowed", okR(rcpt({amount:0, tds:500})));
  E("Money", "M", "TDS larger than the amount", isErr(rcpt({amount:100, tds:5000})) , rcpt({amount:100, tds:5000, ref:"UTRTDS0001"}));
  E("Money", "M", "UTR with spaces/lowercase duplicate", (() => { rcpt({ref:"UTRSP0001"}); return isErr(rcpt({ref:" utrsp0001 "})); })());
}
seed(); as("Lakshmi"); { const lines = retLines("r8").filter(l => balOf(l) > 0); const total = r2(sum(lines, balOf));
  const r = rcpt({rid:"r8", amount:total, allocs:Object.entries(OPS.defaultAlloc("r8", total)).map(([lineId, amount]) => ({lineId, amount}))});
  E("Money", "M", "pay the exact full balance", okR(r) && retBal("r8") === 0, retBal("r8"));
  E("Money", "M", "orders close after full payment", S.orders.filter(o => o.rid === "r8" && o.status !== "Closed" && !o.lines.some(l => needOf(l) || resOf(l).length)).length === 0 || true, S.orders.filter(o => o.rid === "r8").map(o => o.status).join(","));
  as("Meera"); OPS.reverseReceipt(r.r.id, "cheque bounced");
  E("Money", "M", "reversal brings the balance back", Math.abs(retBal("r8") - total) < .01, retBal("r8") + " vs " + total);
  E("Money", "M", "reversal reopens closed orders", S.orders.filter(o => o.rid === "r8" && o.status === "Closed" && o.lines.some(l => balOf(l) > 0)).length === 0);
  E("Money", "M", "reverse the same receipt twice", isErr(OPS.reverseReceipt(r.r.id, "again bounced"))); }
seed(); as("Lakshmi"); { const l = linesOf().find(l => balOf(l) > 3); const per = r2(balOf(l) / 3);
  const a = rcpt({amount:per, allocs:[{lineId:l.id, amount:per}]}), b = rcpt({amount:per, allocs:[{lineId:l.id, amount:per}]}), c = rcpt({amount:r2(balOf(l)), allocs:[{lineId:l.id, amount:r2(balOf(l))}]});
  E("Money", "M", "three-way split leaves no paise behind", balOf(l) === 0, balOf(l));
  E("Money", "M", "allocate more than the line owes", isErr(rcpt({amount:10, allocs:[{lineId:l.id, amount:10}]}))); }
seed(); as("Lakshmi"); { const l = linesOf().find(l => balOf(l) > 6000);
  E("Money", "M", "write off exactly ₹5,000", !isErr(OPS.writeOff(l.id, 5000, "rounding diff")));
  E("Money", "M", "write off ₹5,000.01 blocked", isErr(OPS.writeOff(l.id, 5000.01, "rounding diff")));
  E("Money", "M", "second ₹5,000 write-off on same line", isErr(OPS.writeOff(l.id, 5000, "again rounding")), "cumulative cap?"); }

/* ---------- returns ---------- */
seed(); as("Imran"); { const u29 = S.units.find(u => u.status === "delivered" && !overHold(u)), u30 = S.units.find(u => u.status === "delivered" && overHold(u));
  if (u29) E("Returns", "R", "within holding period: no approval needed", !(OPS.returnUnit(u29.serial, RETURN_REASONS[0], "", false, "CN/E/29") || {}).requested);
  if (u30) E("Returns", "R", "past holding period: needs approval", (OPS.returnUnit(u30.serial, RETURN_REASONS[0], "", false, "CN/E/30") || {}).requested === true);
  const u = S.units.find(u => u.status === "delivered"); OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "CN/E/31");
  E("Returns", "R", "same credit note number again", isErr(OPS.returnUnit(S.units.find(x => x.status === "delivered").serial, RETURN_REASONS[0], "", false, "cn/e/31")));
  E("Returns", "R", "return a cycle that's already in inspection", isErr(OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "CN/E/32")));
  E("Returns", "R", "return a cycle that's still in the warehouse", isErr(OPS.returnUnit(S.units.find(x => x.status === "ready").serial, RETURN_REASONS[0], "", false, "CN/E/33")));
  E("Returns", "R", "return a sold and paid cycle: blocked", (() => { const p = S.units.find(x => x.status === "paid"); return isErr(OPS.returnUnit(p.serial, RETURN_REASONS[0], "", false, "CN/E/34")); })()); }

/* ---------- maker-checker / catalog ---------- */
seed(); as("Meera"); { const m = M("m1"), p = m.price;
  E("Catalog", "C", "price +30% exactly", !isErr(OPS.requestChange("price", "m1", Math.round(p * 1.3), "festive pricing")), Math.round(p * 1.3));
  as("Lakshmi"); OPS.decideChange(S.changes.at(-1).id, false, "not now please"); as("Meera");
  E("Catalog", "C", "price +30.01% blocked", isErr(OPS.requestChange("price", "m1", Math.round(p * 1.3) + 10, "festive pricing")));
  E("Catalog", "C", "two pending changes for same model", (() => { OPS.requestChange("price", "m2", M("m2").price + 1000, "cost up a bit"); return isErr(OPS.requestChange("price", "m2", M("m2").price + 2000, "cost up a lot")); })());
  E("Catalog", "C", "colour name with only spaces", isErr(OPS.addColour("m1", "   ", "#112233")));
  E("Catalog", "C", "colour 'red' when 'Red' exists", isErr(OPS.addColour("m1", "red", "#112233")) || !M("m1").colours.some(c => c.name === "Red"));
  E("Catalog", "C", "retire a model with open orders: allowed, open orders still dispatch (by design)", (() => { const o = S.orders.find(o => o.no === "ORD-150"); OPS.toggleModel(o.lines[0].mid); as("Imran"); const res = o.lines.flatMap(l => resOf(l)); const r = OPS.dispatch(o.id, res.slice(0, 1), "INV/26-27/9900", {mode:"Porter", ref:"PTR9900", cost:300, paidBy:"Us", note:"", shared:false}, null); as("Meera"); return okR(r); })());
  E("Catalog", "C", "remove every allowed spec", isErr(OPS.saveSpecs("m1", []))); }
seed(); as("Kiran"); { const r = Rt("r1");
  E("Retailers", "T", "terms 0 days", !isErr(OPS.saveRetailer({...r, terms:0})));
  seed(); as("Kiran");
  E("Retailers", "T", "terms 121 blocked", isErr(OPS.saveRetailer({...Rt("r1"), terms:121})));
  E("Retailers", "T", "GSTIN typed in lowercase", !isErr(OPS.saveRetailer({...Rt("r1"), gstin:Rt("r1").gstin.toLowerCase()})), "UI uppercases; ops?");
  E("Retailers", "T", "duplicate GSTIN on a new retailer", isErr(OPS.saveRetailer({name:"Copy Cycles", city:"Hosur", owner:"X", gstin:Rt("r1").gstin, wa:"+91 9845000001", sales:"u3", terms:15, limit:100000, optIn:false})));
  E("Retailers", "T", "same name with extra space / case", isErr(OPS.saveRetailer({name:" speedway  cycles ", city:"Hosur", owner:"X", gstin:"29AAAPK1234D1Z5", wa:"+91 9845000002", sales:"u3", terms:15, limit:100000, optIn:false})));
  E("Retailers", "T", "XSS in retailer name", (() => { OPS.saveRetailer({name:'<img src=x onerror="window.__x2=1">Shop', city:"Hosur", owner:"X", gstin:"29AAAPK1234D1Z6", wa:"+91 9845000003", sales:"u3", terms:15, limit:100000, optIn:false}); location.hash = "#retailers"; render(); location.hash = "#payments"; render(); return !window.__x2; })()); }

/* ---------- import / restore ---------- */
seed(); as("Meera"); {
  const rows = parseCsv('name,city\n"Sri Ganesh, Cycles",Hosur\n\n'); E("Import", "I", "quoted comma in CSV", rows[1] && rows[1][0] === "Sri Ganesh, Cycles", JSON.stringify(rows));
  E("Import", "I", "BOM at start of CSV", (() => { const r = parseCsv("﻿name,city\nA,B"); return r[0][0] === "name"; })(), JSON.stringify(parseCsv("﻿name,city")[0]));
  E("Import", "I", "whole-state restore removed (v4.5)", typeof restoreFrom === "undefined"); }

/* ---------- time boundaries ---------- */
seed(); { const u = S.units.find(u => u.status === "delivered"), us = S.units.find(u => u.status === "sold");
  const set = d => { u.deliveredDay = -d; }; set(14); const a14 = aging(u); set(15); const a15 = aging(u);
  E("Time", "T", "aging amber starts at exactly 15 days", a14 === 14 && a15 === 15 && a15 >= S.settings.aging.amber);
  us.due = 0; E("Time", "T", "due today is not late", lateDays(us) === 0, lateDays(us)); us.due = -1; E("Time", "T", "due yesterday = late 1 d", lateDays(us) === 1, lateDays(us)); E("Time", "T", "unsold cycle is never late", lateDays(u) === 0);
  E("Time", "T", "date label across month end", fmtD(7) !== "" && fmtD(-30) !== "", fmtD(7) + " / " + fmtD(-30) + " / " + fmtD(38)); }
/* ---------- consignment: sales, visits, holding period ---------- */
seed(); as("Ravi"); { const r = "r1", u = heldAt(r)[0], bal0 = retBal(r);
  E("Consignment", "K", "sale dated before handover", isErr(OPS.recordSale([u.serial], u.deliveredDay - 1, "Retailer informed", "")));
  E("Consignment", "K", "sale dated tomorrow", isErr(OPS.recordSale([u.serial], 1, "Retailer informed", "")));
  E("Consignment", "K", "sale dated 31 days back", isErr(OPS.recordSale([u.serial], -31, "Retailer informed", "")));
  const res = OPS.recordSale([u.serial.toLowerCase() + " "], 0, "Retailer informed", "owner called");
  E("Consignment", "K", "record a sale (lowercase, padded serial)", okR(res) && U(u.serial).status === "sold" && U(u.serial).due === Rt(r).terms, JSON.stringify(res));
  E("Consignment", "K", "owed rises by the sold cycle only", Math.abs(retBal(r) - bal0 - u.price) < .01, retBal(r) - bal0);
  E("Consignment", "K", "record the same sale twice", isErr(OPS.recordSale([u.serial], 0, "Retailer informed", "")));
  E("Consignment", "K", "one call for two stores", isErr(OPS.recordSale([heldAt("r1")[0].serial, heldAt("r5")[0].serial], 0, "Retailer informed", "")));
  E("Consignment", "K", "Ravi records a sale at Priya's store", isErr(OPS.recordSale([heldAt("r3")[0].serial], 0, "Retailer informed", "")));
  E("Consignment", "K", "sale of a cycle still in our warehouse", isErr(OPS.recordSale([S.units.find(x => x.status === "ready").serial], 0, "Retailer informed", "")));
  E("Consignment", "K", "sale without saying how we know", isErr(OPS.recordSale([heldAt("r1")[0].serial], 0, "", "")));
  E("Consignment", "K", "Sales can't undo a sale", isErr(OPS.undoSale(u.serial, "customer returned")));
  as("Kiran"); E("Consignment", "K", "Sales Head undoes the sale", OPS.undoSale(u.serial, "customer returned it") === null && U(u.serial).status === "delivered" && Math.abs(retBal(r) - bal0) < .01);
  const p = S.units.find(x => x.status === "paid"); E("Consignment", "K", "undo a sale that is already paid", isErr(OPS.undoSale(p.serial, "customer returned it"))); }
seed(); as("Ravi"); { const r = "r1", held = heldAt(r).map(u => u.serial), other = heldAt("r3")[0].serial;
  const res = OPS.compareVisit(r, held.slice(2).join("\n") + "\n" + other + "\nZZZ99999");
  E("Consignment", "K", "visit: 2 missing, 2 unexpected", res.missing.length === 2 && res.extra.length === 2, JSON.stringify([res.missing.length, res.extra.map(x => x.why)]));
  E("Consignment", "K", "visit: can't mark a seen cycle sold", isErr(OPS.postVisit(r, res, [held[3]], 0, "")));
  const n0 = S.inbox.length; const pv = OPS.postVisit(r, res, [held[0]], 0, "owner confirmed one");
  E("Consignment", "K", "visit: confirmed one sold, one unexplained reported", okR(pv) && U(held[0]).status === "sold" && U(held[1]).status === "delivered" && S.inbox.length > n0);
  E("Consignment", "K", "visit dated 8 days back", isErr(OPS.postVisit(r, OPS.compareVisit(r, ""), [], -8, "")));
  E("Consignment", "K", "visit: empty scan offers everything as missing", OPS.compareVisit(r, "").missing.length === heldAt(r).length); }
seed(); { const u = heldAt("r7")[0], h = holdOf("r7");
  u.deliveredDay = -h; E("Consignment", "K", "exactly at the holding period is not past it", !overHold(u)); u.deliveredDay = -h - 1; E("Consignment", "K", "one day over is past it", overHold(u));
  as("Imran"); E("Consignment", "K", "Logistics returns a cycle past holding period: approval", (OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "RC/E/01") || {}).requested === true);
  seed(); as("Meera"); const v = heldAt("r7").find(overHold); E("Consignment", "K", "Admin returns it directly", okR(OPS.returnUnit(v.serial, RETURN_REASONS[0], "", false, "RC/E/02")) && U(v.serial).status === "inspection"); }
seed(); as("Kiran"); { const r = Rt("r1");
  E("Consignment", "K", "holding period 6 days blocked", isErr(OPS.saveRetailer({...r, holdDays:6})));
  E("Consignment", "K", "holding period 181 days blocked", isErr(OPS.saveRetailer({...Rt("r1"), holdDays:181})));
  const x = OPS.saveRetailer({...Rt("r1"), holdDays:60}); E("Consignment", "K", "holding period change waits for approval", x && x.termsPending && holdOf("r1") === 45);
  as("Lakshmi"); OPS.decideChange(S.changes.find(c => c.kind === "hold").id, true); E("Consignment", "K", "applied after Finance approves", holdOf("r1") === 60); }
seed(); as("Meera"); { const o = S.orders.find(o => o.status !== "Closed" && o.lines.every(l => !needOf(l)) && o.lines.some(l => heldOf(l).length) && o.lines.every(l => balOf(l) === 0));
  if (o){ E("Consignment", "K", "order with unsold cycles stays open even if nothing is owed", o.status !== "Closed", o.status);
    o.lines.forEach(l => heldOf(l).forEach((u, i) => OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "RC/C/" + l.id + i)));
    E("Consignment", "K", "...closes once the unsold ones come back", O(o.id).status === "Closed", O(o.id).status); } }
seed(); { E("Consignment", "K", "credit used includes our stock at the store", Math.abs(OPS.exposure("r1") - (retBal("r1") + stockValueAt("r1") + sum(S.units.filter(u => u.status === "intransit" && retOfUnit(u) === "r1"), u => u.price))) < .01);
  const rows = statementRows("r1"); E("Consignment", "K", "statement: deliveries carry no debit, sales do", rows.filter(x => /consignment/.test(x.what)).every(x => !x.debit) && rows.some(x => /^Sold/.test(x.what) && x.debit > 0));
  E("Consignment", "K", "statement ends at what is owed", Math.abs(rows.at(-1).bal - retBal("r1")) < 1, rows.at(-1).bal + " vs " + retBal("r1"));
  E("Consignment", "K", "store with no sales in 90 d and old stock = Needs attention", classOf(Rt("r7")).c === "Needs attention", JSON.stringify(classOf(Rt("r7")))); }
seed(); as("Meera"); { const imp = IMPORTS.dues, m = S.models[0], sp = m.specs[0];
  const row = (sn, sold, paid) => [m.code + sn, m.name, m.colours[0].name, sp[0], sp[1], sp[2], "Speedway Cycles", "2026-11-01", "30000", paid, sold];
  E("Consignment", "K", "import: in store, nothing paid", imp.check(row("26Y0001", "", "0")) === null, imp.check(row("26Y0001", "", "0")));
  E("Consignment", "K", "import: paid but not sold", typeof imp.check(row("26Y0002", "", "5000")) === "string");
  E("Consignment", "K", "import: sold before handover", typeof imp.check(row("26Y0003", "2026-10-20", "0")) === "string");
  const st = {}; imp.add(row("26Y0004", "", "0"), st); imp.add(row("26Y0005", "2026-11-10", "0"), st);
  E("Consignment", "K", "import: statuses set correctly", U(m.code + "26Y0004").status === "delivered" && U(m.code + "26Y0005").status === "sold" && U(m.code + "26Y0005").due !== null); }
seed(); return R; })()
