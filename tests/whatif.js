(() => { const R = []; const t = (id, txt, res) => R.push([id, txt, typeof res === "string" ? "BLOCKED: " + res : res === "x" ? "BLOCKED (role)" : "ALLOWED" ]);
const as = u => { S.me = S.users.find(x => x.name.startsWith(u)).id; };
seed();
const priyaOrder = S.orders.find(o => o.no === "ORD-152");
as("Ravi"); t("W1", "Ravi edits qty on Priya's order " + priyaOrder.no, OPS.editLineQty(priyaOrder.lines[0].id, Math.max(0, priyaOrder.lines[0].qty - 1), "test reason"));
seed(); as("Ravi"); const l152 = S.orders.find(o => o.no === "ORD-152").lines[0], a = altOptions(l152)[0];
t("W2", "Ravi records colour consent for Priya's retailer (ORD-152)", OPS.approveAlt(l152.id, a.c, 1, {who:"Someone", channel:"Phone call"}));
seed(); as("Ravi"); const po = S.orders.find(o => o.no === "ORD-152"); t("W3", "Ravi changes delivery date of Priya's ORD-152", OPS.editDate(po.id, 10, "moving it"));
seed(); as("Ravi"); t("W4", "Ravi creates an order for Priya's retailer Urban Spokes", (r => typeof r === "string" ? r : r)(OPS.createOrder("r6", 5, [{...(({mid,colour,g,s,m}) => ({mid,colour,g,s,m}))(S.orders[0].lines[0]), qty:1}])));
seed(); as("Kiran"); { const r = Rt("r8"); const res = OPS.saveRetailer({...r, limit:9000000}); t("W5", "Kiran raises Balaji's credit limit ₹3L → ₹90L (no 2nd approval?)", res); R.push(["W5b", "…Balaji limit after save", "₹" + Rt("r8").limit]); }
seed(); as("Meera"); t("W6", "Meera (only Admin) changes her own role to Viewer", OPS.saveUser({id:S.me, name:"Meera Iyer", role:"viewer"})); R.push(["W6b", "…admins left", S.users.filter(u => u.role === "admin" && u.active).length]);
seed(); as("Lakshmi"); { const x = OPS.recordReceipt({rid:"r1", amount:5000, tds:0, discount:0, mode:"UPI", ref:"UPIW70001", bank:BANKS[0], valueDay:0, allocs:[]}); t("W7", "Lakshmi records a receipt", x); t("W7b", "Lakshmi reverses her own receipt", OPS.reverseReceipt(x.r.id, "entered twice")); }
seed(); as("Lakshmi"); { const l = linesOf().find(l => balOf(l) > 0); t("W8", "Lakshmi writes off ₹300 bank charges", OPS.writeOff(l.id, 300, "bank charges")); }
seed(); as("Meera"); { const x = OPS.recordReceipt({rid:"r1", amount:250000, tds:0, discount:0, mode:"NEFT / RTGS", ref:"UTRW90001", bank:BANKS[0], valueDay:0, allocs:[]}); t("W9", "Meera (Admin) records ₹2.5 L receipt", x); t("W9b", "…and Meera reverses it herself", OPS.reverseReceipt(x.r.id, "wrong")); }
seed(); as("Meera"); { const o = S.orders.find(o => live(o) && o.lines.some(l => resOf(l).length)); t("W10", "Meera deactivates retailer " + Rt(o.rid).name + " with reserved stock + balance", OPS.toggleRetailer(o.rid)); }
seed(); as("Meera"); t("W11", "Meera deactivates Ravi (owns 4 retailers)", OPS.toggleUser("u3")); R.push(["W11b", "…retailers still owned by inactive Ravi", S.retailers.filter(r => r.sales === "u3").length]); R.push(["W11c", "…Ravi still a WhatsApp recipient", S.settings.wa.recipients.some(r => r.userId === "u3" && r.active)]);
seed(); as("Kiran"); { const o = S.orders.find(o => o.approval === "Pending"); o.createdById = S.me; o.createdBy = "Kiran Rao"; t("W12", "Kiran approves an order he created himself", OPS.approveOrder(o.id, o.lines.map(l => l.qty), "self")); }
seed(); as("Suresh"); { const u = S.units.find(u => u.status === "inspection"); t("W13", "Suresh (Assembly) passes a returned cycle he can't see the reason for", OPS.inspect(u.serial, true, "")); }
seed(); as("Imran"); { const u = S.units.find(u => u.status === "delivered" && aging(u) < 30); t("W14", "Imran (Logistics) takes a return without a credit note", OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "")); }
seed(); as("Ravi"); { const u = S.units.find(u => u.status === "delivered"); t("W15", "Ravi (Sales) books a return for his retailer", OPS.returnUnit(u.serial, RETURN_REASONS[0], "", false, "CN/W/15")); }
seed(); as("Ravi"); t("W16", "Ravi logs a cheque he collected in the field", OPS.recordReceipt({rid:"r1", amount:5000, tds:0, discount:0, mode:"Cheque", ref:"CHQ004512", bank:BANKS[0], valueDay:0, allocs:[]}));
seed(); as("Anand"); R.push(["W17", "Guest/Viewer can read every retailer's GSTIN, balance and WhatsApp numbers", "ALLOWED (read)"]);
seed(); as("Ravi"); { const first = S.settings.wa.recipients.find(r => r.active && r.optIn && digestFor(r)); R.push(["W18", "Alerts preview shown to Ravi is whose digest?", first.name]); }
seed(); as("Meera"); { const o = S.orders.find(o => o.approval === "Pending"); const before = O(o.id).status; t("W19", "Meera approves 0 on every line (empty approval)", OPS.approveOrder(o.id, o.lines.map(() => 0), "none")); R.push(["W19b", "…order status after", O(o.id).status]); }
seed(); as("Imran"); { const d = S.deliveries.find(d => d.status === "handed"); t("W20", "Imran voids a delivery that is already part-paid", OPS.voidDelivery ? (can("voidDelivery") ? "can" : "x") : "n/a"); }
seed(); as("Kiran"); { t("W21", "Kiran raises a NEW retailer's limit to ₹20 L at onboarding", OPS.saveRetailer({name:"Test Cycles", city:"Mysuru", owner:"T", gstin:"29ZZZPK1234D1Z5", wa:"+91 9845012345", sales:"u3", terms:15, limit:2000000, optIn:false})); R.push(["W21b","…limit actually set", lakh(S.retailers.at(-1).limit)]); }
seed(); as("Anand"); location.hash = "#admin"; render(); R.push(["W22", "Viewer opens #admin by URL", location.hash]);
seed(); as("Suresh"); R.push(["W23", "Assembly's menu", PAGES.filter(([k]) => canSee(k)).map(p => p[1]).join(", ")]);
seed(); as("Ravi"); location.hash = "#payments"; render(); R.push(["W24", "Ravi's Payments lists other salespeople's retailers?", ["Pedal Point","Urban Spokes","Ride Hub","Metro Bikes"].filter(n => $("view").innerText.includes(n)).join(", ") || "none"]);
seed(); as("Priya"); location.hash = "#alerts"; render(); R.push(["W25", "Priya sees others' WhatsApp numbers?", S.settings.wa.recipients.filter(r => r.userId !== "u4").some(r => $("view").innerText.includes(r.wa)) ? "YES" : "no"]);
return R; })()
