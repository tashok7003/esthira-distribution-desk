/* seed.js: sample data (all names and numbers are fictional) */
function seed(){
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  SEQ = 0;
  const W = "With Gear", N = "Without Gear", s7 = "7-Speed", s21 = "21-Speed", NA = "N/A", Si = "Single-Speed", Mu = "Multi-Speed";
  const col = (name, hex) => ({name, hex, active:true});
  S = {
    me:"u1", signedIn:true, signedInAt:"24 Nov 2026, 09:02",
    users:[
      {id:"u1", name:"Meera Iyer", role:"admin", email:"meera.iyer.esthira@gmail.com", active:true}, {id:"u2", name:"Kiran Rao", role:"saleshead", email:"kiran.rao.esthira@gmail.com", active:true},
      {id:"u3", name:"Ravi Kumar", role:"sales", email:"ravi.kumar.esthira@gmail.com", active:true}, {id:"u4", name:"Priya S", role:"sales", email:"priya.s.esthira@gmail.com", active:true}, {id:"u5", name:"Arjun Reddy", role:"sales", email:"arjun.reddy.esthira@gmail.com", active:true},
      {id:"u6", name:"Suresh M", role:"assembly", email:"suresh.m.esthira@gmail.com", active:true}, {id:"u7", name:"Imran K", role:"logistics", email:"imran.k.esthira@gmail.com", active:true}, {id:"u8", name:"Lakshmi N", role:"finance", email:"lakshmi.n.esthira@gmail.com", active:true},
      {id:"u9", name:"Anand P", role:"viewer", email:"anand.p.esthira@gmail.com", active:true}],
    models:[
      {id:"m1", name:"E-City", code:"EVC", price:32000, active:true, colours:[col("Matte Black","#1d1f22"),col("Grey","#8a939b"),col("Red","#c8382f"),col("Blue","#2f6fd0")], specs:[[W,s7,Mu],[W,s7,Si],[N,NA,Si]]},
      {id:"m2", name:"E-Trail", code:"EVT", price:41000, active:true, colours:[col("Red","#c8382f"),col("Black","#1d1f22")], specs:[[W,s21,Mu],[W,s21,Si]]},
      {id:"m3", name:"E-Cargo", code:"EVK", price:55000, active:true, colours:[col("Green","#2f8f4e"),col("Grey","#8a939b")], specs:[[N,NA,Mu]]},
      {id:"m4", name:"E-Fold", code:"EVF", price:36000, active:true, colours:[col("White","#f4f4f4"),col("Black","#1d1f22")], specs:[[W,s7,Si],[N,NA,Si]]},
      {id:"m5", name:"E-Junior", code:"EVJ", price:22000, active:true, colours:[col("Blue","#2f6fd0"),col("Pink","#e07aa6")], specs:[[N,NA,Si]]}],
    retailers:[
      {id:"r1", name:"Speedway Cycles", city:"Bengaluru", owner:"Mahesh K", wa:"+91 98450 11201", gstin:"29ABCPK1234D1Z5", sales:"u3", terms:3, holdDays:45, limit:1200000, onboarded:-700},
      {id:"r2", name:"Green Wheels", city:"Bengaluru", owner:"Anita R", wa:"+91 99000 22302", gstin:"29AAKFG5521Q1Z2", sales:"u3", terms:3, holdDays:45, limit:900000, onboarded:-540},
      {id:"r3", name:"Pedal Point", city:"Chennai", owner:"Senthil M", wa:"+91 94440 33403", gstin:"33AAJFP8812L1Z9", sales:"u4", terms:3, holdDays:45, limit:600000, onboarded:-480},
      {id:"r4", name:"Ride Hub", city:"Hyderabad", owner:"Srinivas P", wa:"+91 90000 44504", gstin:"36AAHFR3320K1Z1", sales:"u5", terms:10, holdDays:30, limit:700000, onboarded:-420},
      {id:"r5", name:"Cycle World", city:"Bengaluru", owner:"Farhan S", wa:"+91 97400 55605", gstin:"29AAEFC7781M1Z4", sales:"u3", terms:3, holdDays:45, limit:500000, onboarded:-390},
      {id:"r6", name:"Urban Spokes", city:"Chennai", owner:"Karthik V", wa:"+91 95000 66706", gstin:"33AADFU2210P1Z6", sales:"u4", terms:3, holdDays:45, limit:400000, onboarded:-360},
      {id:"r7", name:"Metro Bikes", city:"Hyderabad", owner:"Rahul T", wa:"+91 91000 77807", gstin:"36AAGFM9087B1Z3", sales:"u5", terms:3, holdDays:60, limit:300000, onboarded:-280},
      {id:"r8", name:"Balaji Cycle Store", city:"Bengaluru", owner:"Venkatesh B", wa:"+91 98860 88908", gstin:"29AAIFB4410C1Z8", sales:"u3", terms:3, holdDays:45, limit:400000, onboarded:-240}].map(r => ({...r, active:true, optIn:true})),
    units:[], orders:[], deliveries:[], receipts:[], adjust:[], returns:[], returnRequests:[], changes:[], stockLog:[], visits:[],
    inbox:[], wa:[], activity:[], alertLog:[],
    next:{m1:401, m2:221, m3:131, m4:181, m5:151}, oN:120, dN:300, rN:500, invN:2101, cnN:41, chN:1, retN:1,
    settings:{
      aging:{amber:15}, defaultHold:45, defaultTerms:3, alerts:{holdMarks:[15, 30, 45], moveFrom:30, payEvery:1, ownerPayEvery:3, owners:true, at:"09:30"}, cashCap:200000, staleDays:7,
      auto:{on:true, maxLate:15},
      cls:{high:12, low:6, goodLate:3, poorLate:15},
      wa:{countdown:["09:30","18:00"], eveningOnlyIfChanged:true, agingAt:"09:30", weekly:"Mon", quietFrom:21, quietTo:8, emailFallback:true,
          recipients:[{id:"w1", name:"Ravi Kumar", userId:"u3", wa:"+91 98450 00011", optIn:true, active:true}, {id:"w2", name:"Priya S", userId:"u4", wa:"+91 94440 00022", optIn:true, active:true},
                      {id:"w3", name:"Arjun Reddy", userId:"u5", wa:"+91 90000 00033", optIn:true, active:true}, {id:"w4", name:"Imran K", userId:"u7", wa:"+91 98860 00044", optIn:true, active:true},
                      {id:"w5", name:"Kiran Rao", userId:"u2", wa:"+91 99000 00055", optIn:false, active:true},
                      {id:"w6", name:"Lakshmi N", userId:"u8", wa:"+91 98450 00066", optIn:true, active:true}]},
      lastDigest:{}},
    flash:null};
  S.models.forEach(m => m.priceHistory = [{day:-200, price:m.price, reason:"Launch price", by:"Meera Iyer", approvedBy:"Lakshmi N"}]);
  M("m1").priceHistory = [{day:-200, price:30000, reason:"Launch price", by:"Meera Iyer", approvedBy:"Lakshmi N"}, {day:-40, price:32000, reason:"Battery cost increase", by:"Meera Iyer", approvedBy:"Lakshmi N"}];
  const batch = d => "ABCDEFGH"[Math.min(7, Math.floor((d + 120) / 15))];
  const bay = () => "ABC"[Math.floor(rnd() * 3)] + "-" + String(1 + Math.floor(rnd() * 12)).padStart(2, "0");
  const mkUnit = (mid, colour, spec, day) => { const m = M(mid), grn = "GRN-" + (900 + Math.abs(day));
    const u = {serial:m.code + "26" + batch(day) + String(S.next[mid]++).padStart(4, "0"), mid, colour, g:spec[0], s:spec[1], m:spec[2], status:"ready", lineId:null, deliveryId:null, readyDay:day,
      deliveredDay:null, paidDay:null, price:null, due:null, allocated:0, grn, bay:bay(), events:[{day, seq:seq(), text:`Logged as ready stock (${grn})`, by:"Suresh M"}]};
    S.units.push(u); return u; };
  const mkOrder = (rid, date, created, lines, approved = true) => { const id = "o" + S.oN; const o = {id, no:"ORD-" + S.oN++, rid, date, created, status:"Open", closedDay:null,
      approval: approved ? "Approved" : "Pending", approvedBy: approved ? "Kiran Rao" : null, approvedAt: approved ? created : null, rejectReason:null, cancelReason:null, manualOpen:false, dateHistory:[], createdBy:userName(Rt(rid).sales),
      lines:lines.map(([mid, colour, spec, qty], i) => ({id:id + "l" + i, oid:id, mid, colour, g:spec[0], s:spec[1], m:spec[2], qty, requested:qty, shortClosed:0, returned:0, altFrom:null, consent:null}))};
    S.orders.push(o); return o; };
  const svgPhoto = (txt, hue) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="hsl(${hue},25%,86%)"/><circle cx="95" cy="165" r="42" fill="none" stroke="#333" stroke-width="7"/><circle cx="225" cy="165" r="42" fill="none" stroke="#333" stroke-width="7"/><path d="M95 165 L145 100 L200 100 L225 165 M145 100 L170 165 L95 165 M200 100 L205 82 L225 82" fill="none" stroke="#0E6E7E" stroke-width="7" stroke-linejoin="round"/><text x="12" y="26" font-family="sans-serif" font-size="15" fill="#333">${txt}</text></svg>`);
  const ref = mode => mode === "Porter" ? "PTR-CRN" + (100000 + Math.floor(rnd() * 899999)) : mode === "Rapido" ? "RPD-" + (100000 + Math.floor(rnd() * 899999)) : mode === "Retailer pickup" ? "" : "KA-01-AB-" + (1000 + Math.floor(rnd() * 8999));
  const deliver = (o, units, day, mode) => { const d = {id:"d" + S.dN, no:"DEL-" + S.dN++, oid:o.id, rid:o.rid, status:"handed", dispatchDay:day, handoverDay:day, invoiceNo:"INV/26-27/" + S.invN++, uids:units.map(u => u.serial), photos:[], failNote:"", by:"Imran K",
      transport:{mode, ref:ref(mode), cost: mode === "Retailer pickup" ? 0 : (mode === "Rapido" ? 250 : 450) + units.length * 60, paidBy: mode === "Retailer pickup" ? "Retailer" : "Us", note: mode === "Retailer pickup" ? "Retailer collected from warehouse" : "", shared:false}};
    const n = 1 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) d.photos.push({name:`handover-${i + 1}.jpg`, src:svgPhoto(`${d.no} · photo ${i + 1}`, 160 + i * 40), kb:180 + Math.floor(rnd() * 200)});
    units.forEach(u => { u.status = "delivered"; u.deliveryId = d.id; u.deliveredDay = day; u.price = priceAt(u.mid, day); u.due = null; u.soldDay = null; u.allocated = 0;
      u.events.push({day, seq:seq(), text:`Dispatched and handed over to ${Rt(o.rid).name} (${d.no}, invoice ${d.invoiceNo}, ${mode}) at ${rs(u.price)} on consignment`, by:"Imran K"}); });
    S.deliveries.push(d); return d; };
  const receipt = (rid, lineId, amount, day) => { const mode = rnd() < .6 ? "NEFT / RTGS" : "UPI";
    S.receipts.push({id:"rc" + S.rN, no:"RCP-" + S.rN++, rid, amount, tds:0, discount:0, discountReason:"", mode, ref:(mode === "UPI" ? "UPI" : "UTR") + (4000000 + Math.floor(rnd() * 999999)), bank:BANKS[Math.floor(rnd() * 4)], valueDay:day, day, by:"Lakshmi N", reversed:null, allocs:[{lineId, amount}]}); };
  // ---- history
  const prof = {r1:"good", r2:"good", r3:"mid", r4:"good", r5:"mid", r6:"mid", r7:"slow", r8:"poor"};
  const hist = {r1:[-68,-45,-24,-9], r2:[-60,-38,-17], r3:[-55,-33,-14], r4:[-50,-26,-8], r5:[-62,-30,-12], r6:[-48,-20], r7:[-70,-35], r8:[-58,-27]};
  Object.entries(hist).forEach(([rid, days]) => days.forEach(day => {
    const nl = rnd() < .5 ? 1 : 2, lines = [];
    for (let i = 0; i < nl; i++){ const m = S.models[Math.floor(rnd() * 5)], sp = m.specs[Math.floor(rnd() * m.specs.length)], c = m.colours[Math.floor(rnd() * m.colours.length)].name;
      if (!lines.some(x => x[0] === m.id && x[1] === c && x[2] === sp)) lines.push([m.id, c, sp, (rid === "r7" ? 1 : 2) + Math.floor(rnd() * (rid === "r1" || rid === "r2" ? 5 : 3))]); }
    const o = mkOrder(rid, day, day - 6, lines);
    const units = []; o.lines.forEach(l => { for (let k = 0; k < l.qty; k++){ const u = mkUnit(l.mid, l.colour, [l.g, l.s, l.m], day - 10 - Math.floor(rnd() * 15)); u.status = "reserved"; u.lineId = l.id; units.push(u); } });
    const x = rnd(); deliver(o, units, day, x < .55 ? "Porter" : x < .8 ? "Rapido" : x < .93 ? "Own vehicle" : "Retailer pickup");
    const SELL = {good:[4, 22], mid:[10, 40], slow:[25, 75], poor:[15, 50]}, PAY = {good:[2, 9], mid:[8, 22], slow:[12, 30], poor:[25, 60]}, p = prof[rid];
    const pick = ([lo, hi]) => lo + Math.floor(rnd() * (hi - lo + 1)), payBy = {};
    let keep = (p === "poor" || p === "slow") && day < -45 ? 2 : 0;   // a few slow sellers stay in the store past the holding period
    units.forEach(u => { const sd = day + pick(SELL[p]); if (sd > -1 || keep-- > 0) return;   // still unsold at the store
      u.status = "sold"; u.soldDay = sd; u.due = sd + Rt(rid).terms; u.saleHow = rnd() < .7 ? "Retailer informed" : "Store visit"; u.saleBy = userName(Rt(rid).sales);
      u.events.push({day:sd, seq:seq(), text:`Sold by ${Rt(rid).name} on ${fmtD(sd)} (${u.saleHow.toLowerCase()}); payment due ${fmtD(u.due)}`, by:u.saleBy});
      const pd = sd + pick(PAY[p]); if (pd <= -1 && !(p === "poor" && rnd() < .5)){ const k = u.lineId + "|" + pd; payBy[k] = (payBy[k] || 0) + u.price; } });
    Object.entries(payBy).forEach(([k, amt]) => { const [lineId, pd] = k.split("|"); receipt(rid, lineId, amt, +pd); });
  }));
  // ---- ready stock
  const W7M = [W,s7,Mu], N_S = [N,NA,Si], T21 = [W,s21,Mu], KM = [N,NA,Mu], F7 = [W,s7,Si];
  [["m1","Matte Black",W7M,9],["m1","Grey",N_S,6],["m1","Red",W7M,5],["m2","Red",T21,5],["m2","Black",T21,1],["m3","Green",KM,6],["m3","Grey",KM,2],["m4","White",F7,4],["m4","Black",N_S,3],["m5","Pink",N_S,5],["m5","Blue",N_S,6]]
    .forEach(([mid, c, sp, n]) => { for (let i = 0; i < n; i++) mkUnit(mid, c, sp, -1 - Math.floor(rnd() * 20)); });
  // ---- open orders (approved), then pending
  S.oN = 150;
  mkOrder("r1", 3, -2, [["m1","Matte Black",W7M,6]]);
  mkOrder("r2", 5, -3, [["m3","Green",KM,5],["m1","Grey",N_S,4]]);
  mkOrder("r3", 6, -1, [["m1","Blue",W7M,4]]);
  mkOrder("r6", 8, -2, [["m3","Green",KM,4]]);
  mkOrder("r4", 2, -4, [["m2","Red",T21,3]]);
  mkOrder("r5", 10, -1, [["m4","White",F7,2],["m5","Pink",N_S,3]]);
  mkOrder("r8", 12, 0, [["m5","Blue",N_S,4]]);
  mkOrder("r7", -1, -5, [["m2","Black",T21,2]]);   // already late: must stay in the countdown
  recomputeMoney(); fillGaps();
  const p1 = mkOrder("r5", 9, 0, [["m1","Red",W7M,3]], false), p2 = mkOrder("r6", 11, 0, [["m3","Green",KM,3]], false);
  [p1, p2].forEach(o => { o.status = "Waiting for approval"; });
  // ORD-154 (Ride Hub) already dispatched this morning, waiting for handover
  const o154 = S.orders.find(o => o.no === "ORD-154"), us = resOf(o154.lines[0]);
  const d = {id:"d" + S.dN, no:"DEL-" + S.dN++, oid:o154.id, rid:o154.rid, status:"dispatched", dispatchDay:0, handoverDay:null, invoiceNo:"INV/26-27/" + S.invN++, uids:us.map(u => u.serial), photos:[], failNote:"", by:"Imran K",
    transport:{mode:"Porter", ref:"PTR-CRN551203", cost:630, paidBy:"Us", note:"", shared:false}};
  us.forEach(u => { u.status = "intransit"; u.deliveryId = d.id; u.price = priceAt(u.mid, 0); unitEvent(u, `Dispatched to Ride Hub (${d.no}, invoice ${d.invoiceNo}, Porter PTR-CRN551203) at ${rs(u.price)}`); });
  S.deliveries.push(d);
  // a returned unit waiting for inspection
  const mUnit = S.units.find(u => retOfUnit(u) === "r7" && u.status === "delivered" && -u.deliveredDay > 30);
  if (mUnit){ const l = L(mUnit.lineId); S.returns.push({id:"RT-" + S.retN++, sn:mUnit.serial, rid:"r7", ono:O(l.oid).no, lineId:l.id, day:-1, reason:"Unsold / slow-moving", note:"Picked up by Porter PTR-CRN220981", replace:false, creditNote:"CN/26-27/0" + S.cnN++, by:"Imran K", price:mUnit.price});
    mUnit.status = "inspection"; mUnit.lineId = null; mUnit.deliveryId = null; mUnit.deliveredDay = null; mUnit.due = null; mUnit.price = null; mUnit.allocated = 0; mUnit.readyDay = -1;
    mUnit.events.push({day:-1, seq:seq(), text:"Returned from Metro Bikes (unsold); credit note CN/26-27/041; waiting for inspection", by:"Imran K"}); l.qty -= 1; l.returned += 1; }
  // pending price change (maker-checker)
  S.changes.push({id:"CH-" + S.chN++, kind:"price", target:"m4", value:37500, reason:"Frame supplier price rise from 1 Dec", by:"Meera Iyer", byId:"u1", day:0, status:"Pending"});
  recomputeMoney(); fillGaps();
  // inbox
  notify("saleshead", "ORD-158 (Cycle World) and ORD-159 (Urban Spokes) are waiting for approval.", "warn");
  notify("admin", "ORD-158 (Cycle World) and ORD-159 (Urban Spokes) are waiting for approval.", "warn");
  notify("finance", "Price change waiting for your approval: E-Fold ₹36,000 → ₹37,500 (requested by Meera Iyer).", "warn");
  notify("u6", "Shortage: E-Cargo Green is short for ORD-153. You own production shortages: log stock or tell Sales a new date.", "bad");
  notify("u5", "ORD-157 (Metro Bikes) is 1 day late and only part ready.", "bad");
  S.activity = [];
  /* v3.8: history for the sample records, credited to the person who did each step (feeds "Last change") */
  const ev = [];
  S.orders.forEach(o => { ev.push([o.created, `${o.createdBy} created ${o.no} for ${Rt(o.rid).name}`, o.createdBy]); if (o.approvedBy) ev.push([o.approvedAt, `${o.approvedBy} approved ${o.no}`, o.approvedBy]); });
  S.deliveries.forEach(d => { ev.push([d.dispatchDay, `${d.by} dispatched ${d.no} to ${Rt(d.rid).name} (${d.uids.length} cycles, ${d.transport.mode})`, d.by]); if (d.handoverDay != null) ev.push([d.handoverDay, `${d.by} confirmed handover of ${d.no} at ${Rt(d.rid).name}`, d.by]); });
  S.receipts.forEach(r => ev.push([r.valueDay, `${r.by} recorded ${r.no} from ${Rt(r.rid).name}: ${rs(r.amount)} by ${r.mode}`, r.by]));
  S.visits.forEach(v => ev.push([v.day, `${v.by} visited ${Rt(v.rid).name}: ${v.present} of ${v.held} cycles on the floor`, v.by]));
  ev.filter(e => e[0] < 0 || !/dispatched DEL-/.test(e[1])).sort((a, b) => a[0] - b[0]).forEach(([day, text, by]) => log(text, day, by));
  log("Imran K dispatched DEL-" + (S.dN - 1) + " to Ride Hub (3 × E-Trail Red, Porter)", 0, "Imran K");
  log("Cycle World and Urban Spokes orders: the auto-rule could not approve them, so they went to the approvers", 0, "System");
}
