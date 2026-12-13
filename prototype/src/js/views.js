/* views.js: the 11 screens */
const PAGES = [["dashboard","Today"],["demand","Demand"],["inventory","Inventory"],["delivery","Delivery"],["payments","Payments"],["aging","Stock at stores"],["alerts","Alerts"],["retailers","Retailers"],["catalog","Catalog"],["admin","Admin"]];
const route = () => (location.hash || "#dashboard").slice(1);
const btn = (perm, action, label, extra = "", cls = "btn") => can(perm) ? `<button type="button" class="${cls}" data-action="${action}" ${extra}>${label}</button>` : "";
const lock = perm => can(perm) ? "" : `<span class="small muted lockmsg">${PERMS[perm].map(r => ROLES[r]).join(" / ")} only</span>`;
const guide = () => "";   /* v4.5: "What this screen does" removed from the app (Ashok, 29 Nov) */
const fl = id => S.flash && (S.flash === id || (Array.isArray(S.flash) && S.flash.includes(id))) ? " flash" : "";
const statePill = st => { const m = lineMain(st), d = lineDetail(st); return `<span class="pill ${PILL[m] || "mute"}">${esc(m)}</span>${d ? `<span class="pdetail">${esc(d)}</span>` : ""}`; };
const ORDP = {"Open":"neutral","Part delivered":"neutral","Delivered":"neutral","Closed":"good","Cancelled":"mute","Rejected":"mute","Waiting for approval":"warn"};
const orderPill = o => `<span class="pill ${ORDP[o.status] || "neutral"}">${esc(o.status)}${o.manualOpen ? " · reopened" : ""}</span>`;
const PAYP = b => b === "-" ? '<span class="muted">-</span>' : `<span class="pill ${b === "Paid" ? "good" : b.startsWith("Late") ? "bad" : b === "Due today" ? "warn" : "neutral"}">${esc(b)}</span>`;
const UNITP = {ready:["Ready","good"], reserved:["Reserved","neutral"], intransit:["In transit","neutral"], delivered:["At store, unsold","neutral"], sold:["Sold, payment due","neutral"], paid:["Sold and paid","mute"], inspection:["Inspection","warn"], hold:["On hold","warn"], damaged:["Damaged","bad"], lost:["Lost","bad"], scrapped:["Scrapped","mute"]};
const unitPill = u => `<span class="pill ${UNITP[u.status][1]}">${UNITP[u.status][0]}</span>`;
const agePill = (d, rid) => d === null ? "" : rid && d > holdOf(rid) ? `<span class="pill bad">${d} d unsold · past ${holdOf(rid)} d</span>` : d >= S.settings.aging.amber ? `<span class="pill warn">${d} d unsold</span>` : `<span class="calm">${d} d unsold</span>`;
/* v3.8: "Last change: who, when, what" on a record; whole line shown on hover */
const lastBy = token => { const a = lastChange(token); return a ? `<div class="lastby" title="${esc(a.text)}">Last change: <b>${esc(a.by)}</b>, ${fmtD(a.day)} · ${esc(a.text.length > 70 ? a.text.slice(0, 68) + "…" : a.text)}</div>` : ""; };
/* v4.0: tab / sidebar icons. Original 24-px line drawings (SF Symbols are licensed for Apple platforms only). */
const svgI = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ICON = {
  dashboard: svgI('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/>'),
  demand: svgI('<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 3.5h6v3H9zM8.5 11h7M8.5 15h5"/>'),
  inventory: svgI('<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>'),
  delivery: svgI('<path d="M2.5 6.5h11v9.5h-11zM13.5 9.5h4l3 3.2V16h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  payments: svgI('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'),
  aging: svgI('<path d="M4.5 10.5V20h15v-9.5"/><path d="M3 9.5 4.5 4h15L21 9.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>'),
  alerts: svgI('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  retailers: svgI('<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21 19"/>'),
  catalog: svgI('<path d="M3.5 12V4.5H11l9.5 9.5-7.5 7.5z"/><circle cx="7.5" cy="8.5" r="1.4"/>'),
  admin: svgI('<path d="M4 6.5h16M4 12h16M4 17.5h16"/><circle cx="9" cy="6.5" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/><circle cx="8" cy="17.5" r="2" fill="var(--surface)"/>'),
  more: svgI('<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>'),
};
/* v4.7 Impeccable polish: drawn icons replace the Unicode glyphs that stood in for icons (+, ⋯, ↑ → ↓) */
Object.assign(ICON, {
  plus: svgI('<path d="M12 5v14M5 12h14"/>'),
  more: svgI('<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  up: svgI('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: svgI('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  flat: svgI('<path d="M5 12h14M13 6l6 6-6 6"/>')
});
/* the four phone tabs per role (their daily screens); everything else is under More */
const TABS = {admin:["dashboard","demand","delivery","payments"], saleshead:["dashboard","demand","aging","payments"], sales:["dashboard","demand","aging","retailers"],
  assembly:["dashboard","inventory","demand","alerts"], logistics:["dashboard","delivery","inventory","aging"], finance:["dashboard","payments","aging","retailers"], viewer:["dashboard","demand","aging","payments"]};
const serialLink = sn => `<button type="button" class="linkbtn uid" data-action="unit" data-sn="${esc(sn)}">${esc(sn)}</button>`;
/* v3.9 (Hick / Miller): long serial lists show the first two; the rest fold into "+N more" (still findable with Ctrl+F) */
const serialsCell = sns => sns.length <= 3 ? sns.map(serialLink).join(" ") : `${sns.slice(0, 2).map(serialLink).join(" ")}<details class="moresn"><summary>+${sns.length - 2} more</summary>${sns.slice(2).map(serialLink).join(" ")}</details>`;
const countdown = o => !(live(o) && o.lines.some(l => needOf(l) > 0)) ? "" : o.date < 0 ? `<span class="pill bad">late ${-o.date} d</span>` : (o.date <= 2 ? `<span class="pill warn">${o.date === 0 ? "due today" : o.date + " d left"}</span>` : `<span class="calm">${o.date} d left</span>`);
const scopeBox = () => role() === "sales" ? `<label class="sr" for="scope">Whose retailers</label><select id="scope"><option value="mine" ${S.scopeAll ? "" : "selected"}>My retailers</option><option value="all" ${S.scopeAll ? "selected" : ""}>All retailers (view only)</option></select>` : "";
const moneyExport = what => can("exportMoney") ? `<button type="button" class="btn" data-action="export" data-what="${what}">Export ${what}</button>` : "";
const tbl = (head, rows, empty, cls = "") => `<div class="tablewrap"><table class="${cls}"><thead><tr>${head.map(h => `<th${h.startsWith("#") ? ' class="n"' : h === "" ? ' class="act"' : ""}>${h.replace(/^#/, "")}</th>`).join("")}</tr></thead><tbody>${rows || `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;

const inTransitNo = () => (S.deliveries.find(d => d.status === "dispatched") || {no:"the in-transit delivery"}).no;
/* ----- what needs this user's attention (one ranked list, replaces competing banners) ----- */
function actionItems(){
  const r = role(), items = [];
  if (["admin","saleshead"].includes(r)) S.orders.filter(o => o.approval === "Pending" && o.createdById !== S.me).forEach(o => items.push(["warn", `${o.no} · ${esc(Rt(o.rid).name)} waiting for approval`, "demand", "Review", "approve:" + o.id]));
  if (["admin","saleshead"].includes(r)) S.returnRequests.filter(q => q.status === "Pending").forEach(q => items.push(["warn", `Return request ${esc(q.sn)} (${esc(q.reason)})`, "aging", "Decide"]));
  if (["admin","finance"].includes(r)) S.changes.filter(c => c.status === "Pending" && c.byId !== S.me).forEach(c => items.push(["warn", `${c.id}: ${c.kind === "price" ? esc(M(c.target).name) + " price → " + rs(c.value) : c.kind === "limit" ? esc(Rt(c.target).name) + " credit limit → " + lakh(c.value) : c.kind === "hold" ? esc(Rt(c.target).name) + " holding period → " + c.value + " d" : esc(Rt(c.target).name) + " terms → " + c.value + " d"} needs your approval`, c.kind === "price" ? "catalog" : "retailers", "Decide"]));
  if (["admin","assembly","logistics"].includes(r)) { const n = S.units.filter(u => u.status === "inspection").length; if (n) items.push(["warn", `${plural(n, "returned cycle")} waiting for inspection`, "inventory", "Inspect", "inspect:" + S.units.find(u => u.status === "inspection").serial]); }
  if (["admin","assembly","saleshead"].includes(r)) shortages().forEach(x => items.push(["bad", `Short ${x.deficit}: ${esc(specTxt(x.x))}`, "inventory", "Log stock"]));
  if (["admin","logistics"].includes(r)) { S.deliveries.filter(d => d.status === "dispatched").forEach(d => items.push(["info", `${d.no} to ${esc(Rt(d.rid).name)} waiting for handover`, "delivery", "Confirm", "handover:" + d.id]));
    S.orders.filter(o => live(o) && o.date < 0 && o.lines.some(l => resOf(l).length)).forEach(o => items.push(["bad", `${o.no} · ${esc(Rt(o.rid).name)} is ${-o.date} d late and ready to dispatch`, "delivery", "Dispatch", "dispatch:" + o.id]));
    S.orders.filter(o => live(o) && o.date >= 0 && o.date <= 2 && o.lines.some(l => resOf(l).length)).forEach(o => items.push(["info", `${o.no} · ${esc(Rt(o.rid).name)} due ${o.date === 0 ? "today" : fmtD(o.date)}: ${sum(o.lines, l => resOf(l).length)} cycles ready to dispatch`, "delivery", "Dispatch", "dispatch:" + o.id])); }
  if (["sales","saleshead"].includes(r)) linesOf((o, l) => live(o) && needOf(l) && (r === "saleshead" || Rt(o.rid).sales === S.me) && (o.date < 0 || !["Ready to ship","In transit"].includes(lineState(l))))
    .forEach(l => items.push([O(l.oid).date < 0 ? "bad" : "warn", `${O(l.oid).no} · ${esc(Rt(O(l.oid).rid).name)} · ${esc(M(l.mid).name)} ${esc(l.colour)}${esc(lineMain(lineState(l)) === "Out of stock" ? ": out of stock" : ": " + lineMain(lineState(l)).toLowerCase())}${lineDetail(lineState(l)) ? " (other colour in stock)" : ""}${O(l.oid).date < 0 ? `, late ${-O(l.oid).date} d` : ""}`, "demand", "Open"]));
  if (["finance","admin"].includes(r)) S.retailers.filter(x => overdueAmt(x.id) > 0).sort((a, b) => overdueAmt(b.id) - overdueAmt(a.id)).slice(0, 4).forEach(x => items.push(["bad", `${esc(x.name)}: ${lakh(overdueAmt(x.id))} overdue`, "payments", "Chase"]));
  if (r === "saleshead") S.retailers.filter(x => overdueAmt(x.id) > 0).sort((a, b) => overdueAmt(b.id) - overdueAmt(a.id)).slice(0, 4).forEach(x => items.push(["bad", `${esc(x.name)} (${esc(userName(x.sales))}): ${lakh(overdueAmt(x.id))} overdue`, "aging", "Review"]));
  if (["sales","saleshead"].includes(r)) S.retailers.filter(x => x.active && (r === "saleshead" || x.sales === S.me)).forEach(x => { const over = heldAt(x.id).filter(overHold).length, last = S.visits.filter(v => v.rid === x.id).reduce((m, v) => Math.max(m, v.day), -999), n = heldAt(x.id).length;
    if (over) items.push(["warn", `${esc(x.name)}: ${plural(over, "cycle")} unsold past the ${holdOf(x.id)}-day holding period`, "aging", can("visit") && owns(x.id) ? "Plan visit" : "View", can("visit") && owns(x.id) ? "visit:" + x.id : undefined]);
    { const mv = movesFor(x.id); if (mv.length) items.push(["info", `${esc(x.name)}: ${plural(sum(mv, g => g.units.length), "cycle")} held ${alertRules().moveFrom}+ days can move to ${mv.map(g => esc(Rt(g.t.o.rid).name) + " (" + g.t.o.no + ")").join(", ")}`, "aging", "Review"]); }
    if (r === "sales" && n && last < -14) items.push(["info", `${esc(x.name)}: ${plural(n, "cycle")} in the store, ${last === -999 ? "no visit recorded" : "last visit " + -last + " d ago"}`, "aging", "Visit", "visit:" + x.id]); });
  if (r === "sales") S.retailers.filter(x => x.sales === S.me && overdueAmt(x.id) > 0).forEach(x => items.push(["bad", `${esc(x.name)}: ${lakh(overdueAmt(x.id))} overdue`, "aging", "Call"]));
  const stale = S.orders.filter(o => live(o) && o.date <= -S.settings.staleDays && o.lines.some(l => resOf(l).length)); if (["admin","saleshead"].includes(r)) stale.forEach(o => items.push(["bad", `${o.no}: stock reserved ${-o.date} d past the delivery date`, "demand", "Review"]));
  const order = {bad:0, warn:1, info:2}; return items.sort((a, b) => order[a[0]] - order[b[0]]);
}
/* v3.8: the inbox grouped into work buckets; each shows its most urgent item with the action, the rest fold away */
const BUCKETS = {approve:"Needs approval", ship:"Ready to ship", handover:"Waiting for handover", money:"Overdue payments", stores:"Stores to act on", inspect:"Returns to inspect", short:"Short of stock", orders:"Orders at risk"};
function bucketOf([k, t, page, verb, open]){ open = open || "";
  if (open.startsWith("approve:") || verb === "Decide") return "approve"; if (open.startsWith("dispatch:")) return "ship"; if (open.startsWith("handover:")) return "handover";
  if (verb === "Inspect") return "inspect"; if (verb === "Log stock") return "short"; if (/ overdue$/.test(t)) return "money"; if (page === "aging") return "stores"; return "orders"; }
function bucketed(items){ const sev = {bad:0, warn:1, info:2};
  return Object.entries(Object.groupBy(items, bucketOf)).map(([b, list]) => ({b, list, worst:Math.min(...list.map(x => sev[x[0]]))})).sort((x, y) => x.worst - y.worst || y.list.length - x.list.length); }
const actBtn = ([k, t, page, verb, open], cls = "btn small primary") => open ? `<button type="button" class="${cls}" data-action="goOpen" data-page="${page}" data-open="${esc(open)}">${verb}</button>` : `<a class="${cls}" href="#${page}">${verb}</a>`;
const EMPTY_TODAY = {admin:"Nothing needs you right now. Check Stock at stores for slow sellers, or review the pipeline below.", saleshead:"Nothing needs you right now. Good moment to look at Stock at stores and plan visits with the team.", sales:"Nothing needs you right now. Plan your next store visit in Stock at stores, or take a new order in Demand.", logistics:"Nothing to ship or confirm right now. New work appears here as soon as an order has reserved stock.", assembly:"No shortages and nothing to inspect. Log new ready cycles in Inventory when a batch is assembled.", finance:"Nothing overdue or waiting for you. Record today's receipts in Payments as they come in.", viewer:"Nothing to show for a viewer. Switch user to see each team's work."};
function inboxCard(items){ const groups = bucketed(items);
  return `<div class="card"><h2>Needs your action (${items.length})</h2><p class="hint">Grouped by job, most urgent first. Start with the highlighted button.</p>
    ${groups.length ? `<div class="buckets">${groups.map(({b, list, worst}, gi) => `<div class="bucket sev${worst}"><div class="bhead"><span class="dotk ${list[0][0]}" aria-hidden="true"></span><h3>${BUCKETS[b]} <span class="count">${list.length}</span></h3></div>
      <div class="btop"><span>${list[0][1]}</span>${actBtn(list[0], gi === 0 ? "btn small primary" : "btn small")}</div>
      ${list.length > 1 ? `<details class="bmore"><summary>${list.length - 1} more</summary><ul class="list">${list.slice(1, 15).map(it => `<li><span><span class="dotk ${it[0]}" aria-hidden="true"></span>${it[1]}</span>${actBtn(it, "btn small")}</li>`).join("")}${list.length > 15 ? `<li class="muted small">and ${list.length - 15} more on the screen itself</li>` : ""}</ul></details>` : ""}</div>`).join("")}</div>`
      : `<div class="empty"><b>All clear.</b> ${EMPTY_TODAY[role()] || ""}</div>`}</div>`; }

function pipelineCard(){   // order-to-cash funnel: where cycles are now, and how long each step takes
  const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; }, n = st => S.units.filter(u => st.includes(u.status)).length;
  const short = sum(linesOf(live), gapOf), wait = sum(S.orders.filter(o => o.approval === "Pending"), o => sum(o.lines, l => l.qty));
  const steps = [["Waiting for approval", wait, "demand", null], ["Approved, short of stock", short, "inventory", null], ["Reserved in warehouse", n(["reserved"]), "delivery", null],
    ["In transit", n(["intransit"]), "delivery", med(S.deliveries.filter(d => d.handoverDay != null && d.handoverDay > -60).map(d => d.handoverDay - d.dispatchDay))],
    ["In stores, unsold", n(["delivered"]), "aging", med(S.units.filter(u => u.soldDay != null && u.soldDay > -60).map(u => u.soldDay - u.deliveredDay))],
    ["Sold, awaiting payment", n(["sold"]), "payments", med(S.units.filter(u => u.status === "paid" && u.paidDay != null && u.paidDay > -60).map(u => u.paidDay - u.soldDay))]];
  const max = Math.max(1, ...steps.map(x => x[1])), paid30 = S.units.filter(u => u.status === "paid" && u.paidDay > -30).length;
  return `<div class="card" style="margin-top:14px"><h2>Pipeline: where our cycles are now</h2><p class="hint">Each bar is a stage between order and cash; the typical days spent there (last 60 days) is on the right. The longest bar is the bottleneck.</p>
    ${steps.map(([t, v, page, d]) => `<a class="barrow funnel" href="#${page}"><span>${t}</span><div class="bar"><span class="${v === max ? "seg-short" : "seg-wh"}" style="width:${v / max * 100}%"></span></div><span class="v">${v}</span><span class="muted small">${d != null ? "~" + d + " d" : ""}</span></a>`).join("")}
    <p class="small" style="margin-top:8px">Paid in the last 30 days: <b>${paid30}</b> cycles · unsold past holding period: <b class="${S.units.filter(overHold).length ? "down" : ""}">${S.units.filter(overHold).length}</b> · sold and late: <b class="${S.units.filter(u => lateDays(u) > 0).length ? "down" : ""}">${S.units.filter(u => lateDays(u) > 0).length}</b></p></div>`; }
function vDash(){
  const cnt = st => S.units.filter(u => u.status === st).length, a15 = S.units.filter(u => aging(u) >= S.settings.aging.amber), items = actionItems();
  const upcomingO = S.orders.filter(o => live(o) && o.approval === "Approved" && o.lines.some(l => needOf(l) > 0)).sort((a, b) => a.date - b.date).slice(0, 7);
  const act = S.activity.toSorted((a, b) => b.day - a.day || b.seq - a.seq).slice(0, 8);   // newest first (fixes QA-16)
  return guide(`Signed in as <b>${esc(me().name)}</b> (${ROLES[role()]}). The groups on the left are what need <i>you</i> today; switch user at the top right to see each team's view.`,
    ["Kiran (Sales Head) or Meera (Admin): approve ORD-158 in Demand. The approval screen shows the retailer's overdue and credit limit.", `Imran (Logistics): confirm the handover of ${inTransitNo()} in Delivery, then dispatch ORD-150 by scanning serials.`, "Lakshmi (Finance): approve Meera's E-Fold price change in Catalog, then record a receipt for Balaji in Payments and see it spread across orders."]) + `
  <div class="grid two">
    ${inboxCard(items)}
    <div class="card"><h2>Delivery countdown</h2><p class="hint">Late orders stay at the top until delivered.</p>
      ${tbl(["Order","Retailer","What","Due"], upcomingO.map(o => { const sm = orderSummary(o); return `<tr><td><button type="button" class="linkbtn" data-action="mapping" data-id="${o.id}">${o.no}</button></td><td>${esc(Rt(o.rid).name)}</td><td class="small">${o.lines.filter(l => needOf(l)).map(l => `${sw(l.mid, l.colour)} ${esc(M(l.mid).name)} ${esc(l.colour)} ×${needOf(l)}`).join("<br>")}<div class="${sm.short ? "down" : "muted"}">${sm.res} ready${sm.short ? ` · ${sm.short} short` : ""}</div></td><td>${fmtD(o.date)} ${countdown(o)}</td></tr>`; }).join(""), "Nothing open.")}
  </div></div>
  <h2 class="sect">Where our cycles are</h2>
  <div class="lifecycle">
    <div class="step"><span class="pill good">Ready</span><b>${cnt("ready")}</b><small>free to allocate</small></div>
    <div class="step"><span class="pill neutral">Reserved</span><b>${cnt("reserved")}</b><small>held for open orders</small></div>
    <div class="step"><span class="pill neutral">In transit</span><b>${cnt("intransit")}</b><small>waiting for handover</small></div>
    <div class="step"><span class="pill neutral">At stores, unsold</span><b>${cnt("delivered")}</b><small>${a15.length} unsold ${S.settings.aging.amber}+ d · ${S.units.filter(overHold).length} past holding period</small></div>
    <div class="step"><span class="pill neutral">Sold, awaiting payment</span><b>${cnt("sold")}</b><small>${lakh(sum(S.retailers, r => retBal(r.id)))} owed</small></div>
    <div class="step"><span class="pill bad">Overdue</span><b>${lakh(overdueAmt())}</b><small>sold cycles past their payment date</small></div>

  </div>
  ${["admin","saleshead","finance","viewer"].includes(role()) ? pipelineCard() : ""}
  <div class="card" style="margin-top:14px"><h2>Recent activity</h2><ul class="list">${act.map(a => `<li><span class="small">${esc(a.text)}</span><span class="muted small">${fmtD(a.day)}</span></li>`).join("")}</ul></div>`;
}

/* one row per order: lines grouped by model + spec, one chip per colour */
const CHIP = st => ({"Ready to ship":"ok","In transit":"ok","Delivered":"done","Part ready":"part","Part ready · other colour available":"part","Other colour available":"short","Out of stock":"short","Waiting for approval":"wait","Rejected":"off","Cancelled":"off","Short-closed":"off","All returned":"off"})[st] || "wait";
function chipNote(l){ const st = lineState(l), need = needOf(l), res = resOf(l).length, sent = committedOf(l).length;
  if (st === "Waiting for approval") return `${freeOf(l).length} free`;
  if (["Delivered","In transit","All returned","Short-closed","Rejected","Cancelled"].includes(st)) return st === "Delivered" ? "sent" : st.toLowerCase();
  return need ? `${res}/${need} ready` : "sent"; }
function orderItems(o){ const groups = Object.groupBy(o.lines, l => [l.mid, l.g, l.s, l.m].join("|"));
  return Object.values(groups).map(ls => { const l0 = ls[0], m = M(l0.mid), spec = l0.g === "With Gear" ? `${l0.s} gear` : "No gear";
    return `<div class="igrp"><div class="ihead"><b>${esc(m.name)}</b> <span class="muted small">${esc(spec)} · ${esc(l0.m.replace("-Speed", "-speed"))} motor</span></div><div class="ichips">${ls.map(l => { const st = lineState(l), cls = CHIP(st), click = cls === "short" || cls === "part" ? (live(o) && owns(o.rid) && can("approveAlt") && altOptions(l).length && gapOf(l) ? "altModal" : "") : "";
      const inner = `<span class="dot" style="background:${esc(colourHex(l.mid, l.colour))}" aria-hidden="true"></span><span class="cn">${esc(l.colour)}</span><b class="cq">×${l.qty}</b><span class="cs">${esc(chipNote(l))}</span>${click ? '<span class="cs alt">other colour</span>' : ""}${l.altFrom ? `<span class="cs" title="Switched from ${esc(l.altFrom)}; agreed by ${esc(l.consent.who)} (${esc(l.consent.channel)})">↺ was ${esc(l.altFrom)}</span>` : ""}`;
      return click ? `<button type="button" class="ichip ${cls}" data-action="${click}" data-id="${l.id}" title="${esc(lineMain(st))}: another colour is in stock. Press to offer it.">${inner}</button>` : `<span class="ichip ${cls}" title="${esc(lineMain(st))}">${inner}</span>`; }).join("")}</div></div>`; }).join(""); }
function orderSummary(o){ const L = o.lines.filter(l => l.qty > 0), qty = sum(L, l => l.qty), sent = sum(L, l => committedOf(l).length), res = sum(L, l => resOf(l).length), short = sum(L, l => gapOf(l));
  return {qty, sent, res, short}; }
function progressCell(o, sm){ if (o.approval === "Pending") return `<span class="muted small">${plural(sm.qty, "cycle")} · waiting</span>`; if (!sm.qty) return '<span class="muted small">-</span>';
  const pc = n => (n / sm.qty * 100).toFixed(1) + "%";
  return `<div class="pbar" role="img" aria-label="${sm.sent} sent, ${sm.res} ready, ${sm.short} short of ${sm.qty}"><span class="ps" style="width:${pc(sm.sent)}"></span><span class="pr" style="width:${pc(sm.res)}"></span><span class="px" style="width:${pc(sm.short)}"></span></div>
    <div class="small">${sm.res ? `<b>${sm.res}</b> ready` : ""}${sm.res && (sm.sent || sm.short) ? " · " : ""}${sm.sent ? `${sm.sent} sent` : ""}${sm.sent && sm.short ? " · " : ""}${sm.short ? `<span class="down">${sm.short} short</span>` : ""} <span class="muted">of ${sm.qty}</span></div>`; }
let dFilter = "open";
/* Demand filters: search, quick chips with live counts, and drop-downs */
const dF = {q:"", rid:"", sales:"", mid:"", colour:"", due:"", quick:""};
const needs = o => live(o) && o.lines.some(l => needOf(l) > 0);
const QUICK = {
  late:["Late", o => needs(o) && o.date < 0],
  waiting:["Waiting for approval", o => o.approval === "Pending"],
  ready:["Ready to ship", o => live(o) && o.lines.some(l => resOf(l).length) && !o.lines.some(l => gapOf(l))],
  short:["Short", o => live(o) && o.lines.some(l => gapOf(l))],
  alt:["Other colour possible", o => live(o) && o.lines.some(l => gapOf(l) && altOptions(l).length)],
  transit:["In transit", o => o.lines.some(l => committedOf(l).some(u => u.status === "intransit"))]};
function demandMatch(o){ const r = Rt(o.rid), q = dF.q.trim().toLowerCase();
  if (q && ![o.no, r.name, r.city, ...o.lines.map(l => M(l.mid).name + " " + l.colour)].some(x => x.toLowerCase().includes(q))) return false;
  if (dF.rid && o.rid !== dF.rid) return false; if (dF.sales && r.sales !== dF.sales) return false;
  if (dF.mid && !o.lines.some(l => l.mid === dF.mid && (!dF.colour || l.colour === dF.colour))) return false;
  if (dF.due === "late" && !(o.date < 0)) return false; if (dF.due === "today" && o.date !== 0) return false;
  if (dF.due === "week" && !(o.date >= 0 && o.date <= 7)) return false; if (dF.due === "later" && !(o.date > 7)) return false;
  return true; }
function demandFilters(base, list){ const active = ["q","rid","sales","mid","colour","due","quick"].filter(k => dF[k]).length + (dFilter !== "open" ? 1 : 0);
  const rets = S.retailers.filter(r => inScope(r.id) && S.orders.some(o => o.rid === r.id)), sales = S.users.filter(u => ["sales","saleshead"].includes(u.role) && S.retailers.some(r => r.sales === u.id));
  const m = dF.mid ? M(dF.mid) : null, sel = (id, label, v, opts) => `<div class="fsel"><label for="${id}">${label}</label><select id="${id}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
  return `<div class="dfilters" role="search" aria-label="Filter orders">
    <div class="frow"><div class="fsearch"><label class="sr" for="dQ">Search orders</label><input id="dQ" type="search" placeholder="Search order, retailer, model" value="${esc(dF.q)}" autocomplete="off"></div>
      ${sel("fD", "Status", dFilter, [["open","To deliver"],["Waiting for approval","Waiting for approval"],["Delivered","Delivered"],["Closed","Closed"],["Rejected","Rejected"],["Cancelled","Cancelled"],["all","All statuses"]])}
      ${sel("dRid", "Retailer", dF.rid, [["","All retailers"]].concat(rets.map(r => [r.id, r.name])))}
      ${role() !== "sales" ? sel("dSales", "Salesperson", dF.sales, [["","Everyone"]].concat(sales.map(u => [u.id, u.name]))) : `<div class="fsel"><label for="scope">Whose</label>${scopeBox().replace(/<label[^>]*>[^<]*<\/label>/, "")}</div>`}
      ${sel("dMid", "Model", dF.mid, [["","All models"]].concat(S.models.map(x => [x.id, x.name])))}
      ${m ? sel("dCol", "Colour", dF.colour, [["","All colours"]].concat(m.colours.map(c => [c.name, c.name]))) : ""}
      ${sel("dDue", "Delivery date", dF.due, [["","Any date"],["late","Past due"],["today","Today"],["week","Next 7 days"],["later","Later than 7 days"]])}</div>
    <div class="frow quick" role="group" aria-label="Quick filters"><button type="button" class="qchip ${dF.quick ? "" : "on"}" data-action="dQuick" data-k="" aria-pressed="${!dF.quick}">All <b>${base.length}</b></button>${Object.entries(QUICK).map(([k, [t, f]]) => { const n = base.filter(f).length;
      return `<button type="button" class="qchip q-${k} ${dF.quick === k ? "on" : ""}" data-action="dQuick" data-k="${k}" aria-pressed="${dF.quick === k}" ${n || dF.quick === k ? "" : "disabled"}>${t} <b>${n}</b></button>`; }).join("")}
      <span class="fcount" aria-live="polite">Showing <b>${list.length}</b> of ${S.orders.filter(o => inScope(o.rid) && (dFilter === "all" || (dFilter === "open" ? ["Open","Part delivered","Waiting for approval"].includes(o.status) : o.status === dFilter))).length} ${dFilter === "open" ? "orders to deliver" : dFilter === "all" ? "orders" : esc(dFilter.toLowerCase()) + " orders"}${active ? ` · <button type="button" class="linkbtn" data-action="dClear">Clear filters</button>` : ""}</span></div></div>`; }
function vDemand(){
  const base = S.orders.filter(o => inScope(o.rid)).filter(o => dFilter === "all" || (dFilter === "open" ? ["Open","Part delivered","Waiting for approval"].includes(o.status) : o.status === dFilter)).filter(o => demandMatch(o, true));
  const list = base.filter(o => !dF.quick || QUICK[dF.quick][1](o)).sort((a, b) => (a.approval === "Pending" ? -1 : 0) - (b.approval === "Pending" ? -1 : 0) || a.date - b.date);
  const sh = shortages();
  return guide("Sales records orders by spec (no serials). New orders are approved automatically when stock covers them, no payment is more than 15 days late and the credit limit allows; otherwise Admin or the Sales Head approves. Once a cycle is reserved for an order it stays reserved: newer orders never take it.",
    ["Approve ORD-158 or reject it with a reason. Partial approval: enter fewer than requested.", "ORD-152 wants E-City Blue: none in stock. Press <b>Other colour</b> and record which person at Pedal Point agreed.", "Press <b>See matching</b> to see how each colour was matched, or the <b>more actions</b> button to edit quantity or date, short-close the rest, or cancel (with reason and undo)."]) +
  (sh.length ? `<div class="note bad" style="margin-bottom:12px"><b>Short:</b> ${sh.map(x => `${esc(specTxt(x.x))}: approved ${x.demand}, stock ${x.stock}, <b>short ${x.deficit}</b>${x.pending ? ` (+${x.pending} waiting for approval)` : ""}`).join(" · ")}. Owner: production (Suresh M).</div>` : "") + `
  <div class="card"><div class="toolbar"><h2 style="margin:0">Orders</h2>${btn("order","newOrder",ICON.plus + "New order","","btn primary")}</div>
  ${demandFilters(base, list)}
  ${tbl(["Order","Retailer","What they ordered","Ready / sent","Delivery date",""], list.map(o => { const sm = orderSummary(o), altL = o.lines.find(l => live(o) && owns(o.rid) && can("approveAlt") && gapOf(l) && altOptions(l).length);
    return `<tr class="${o.lines.some(l => fl(l.id)) ? "flash" : ""}">
      <td><button type="button" class="linkbtn" data-action="mapping" data-id="${o.id}" aria-label="How ${o.no} is matched"><b>${o.no}</b></button><div>${orderPill(o)}</div></td>
      <td>${esc(Rt(o.rid).name)}<div class="muted small">${esc(Rt(o.rid).city)}</div></td>
      <td class="items">${orderItems(o)}</td>
      <td class="prog">${progressCell(o, sm)}</td>
      <td>${fmtD(o.date)}<div>${countdown(o)}</div>${o.dateHistory.length ? `<div class="small muted">moved ${o.dateHistory.length}×</div>` : ""}</td>
      <td class="act">${o.approval === "Pending" ? btn("approveOrder","approveModal","Approve / reject",`data-id="${o.id}"`,"btn primary") : ""}${altL ? btn("approveAlt","altModal","Other colour",`data-id="${altL.id}"`) : ""}<button type="button" class="btn" data-action="mapping" data-id="${o.id}" aria-label="See how ${o.no} is matched">See matching</button>${o.approval !== "Rejected" && o.status !== "Cancelled" && orderMenuItems(o).length ? `<button type="button" class="btn" data-action="orderMenu" data-id="${o.id}" aria-label="More actions for ${o.no}">${ICON.more}</button>` : ""}${o.status === "Rejected" ? `<div class="small muted">${esc(o.rejectReason)}</div>` : ""}${o.status === "Cancelled" ? `<div class="small muted">${esc(o.cancelReason || "")}</div>${S.lastUndo && S.lastUndo.oid === o.id && Date.now() - S.lastUndo.at < 600000 ? '<button type="button" class="btn small" data-action="undoCancel">Undo cancel</button>' : ""}` : ""}</td></tr>`; }).join(""), `No orders match these filters. ${["q","rid","sales","mid","colour","due","quick"].some(k => dF[k]) || dFilter !== "open" ? '<button type="button" class="linkbtn" data-action="dClear">Clear filters</button>' : ""}`, "orders")}</div>`;
}

let iFilter = {q:"", st:"all", n:50};
function vInventory(){
  const specs = {}; S.units.forEach(u => { const k = specKey(u); const v = specs[k] = specs[k] || {x:u, ready:0, reserved:0, transit:0, delivered:0, other:0}; if (u.status === "ready") v.ready++; else if (u.status === "reserved") v.reserved++; else if (u.status === "intransit") v.transit++; else if (u.status === "delivered") v.delivered++; else if (["inspection","hold","damaged"].includes(u.status)) v.other++; });
  linesOf(live).forEach(l => { const k = specKey(l); (specs[k] = specs[k] || {x:l, ready:0, reserved:0, transit:0, delivered:0, other:0}).demand = (specs[k].demand || 0) + needOf(l); });
  const rows = Object.entries(specs).filter(([, v]) => v.ready || v.reserved || v.demand || v.other).sort((a, b) => a[0].localeCompare(b[0]));
  const q = iFilter.q.trim().toUpperCase(), list = S.units.filter(u => (!q || u.serial.includes(q)) && (iFilter.st === "all" || u.status === iFilter.st)).sort((a, b) => a.status.localeCompare(b.status) || b.readyDay - a.readyDay);
  const insp = S.units.filter(u => u.status === "inspection"), held = S.units.filter(u => ["hold","damaged"].includes(u.status));
  return guide("Assembly logs each finished cycle with its serial, spec, GRN and bay. Returned cycles wait in Inspection and never go straight back on sale. Damaged, on-hold and lost cycles are kept out of matching.",
    ["Press <b>${ICON.plus}Add ready cycles</b>: pick the spec, scan serials (one per line) and enter the GRN. Press <b>Check</b> to see what will be saved; bad serials are listed and kept for correcting.", "Inspect the returned cycle below: pass it back to Ready, or mark it Damaged."]) +
  (insp.length || held.length ? `<div class="card" style="margin-bottom:14px"><h2>Inspection and holds</h2>${tbl(["Serial","Spec","Status","Why",""], insp.concat(held).map(u => { const rt = S.returns.findLast(r => r.sn === u.serial);
    return `<tr class="${fl(u.serial)}"><td>${serialLink(u.serial)}</td><td>${specCell(u)}</td><td>${unitPill(u)}</td><td class="small">${rt && u.status === "inspection" ? `Returned by ${esc(Rt(rt.rid).name)}: ${esc(rt.reason)}` : esc((u.events[u.events.length - 1] || {}).text || "")}</td>
    <td class="act">${u.status === "inspection" ? btn("inspect","inspectModal","Inspect",`data-sn="${esc(u.serial)}"`,"btn primary") : btn("holdUnit","holdModal","Change status",`data-sn="${esc(u.serial)}"`)}</td></tr>`; }).join(""), "")}</div>` : "") + `
  <div class="card"><div class="toolbar"><h2>Stock by spec</h2><div class="actions">${btn("addUnits","addUnits",ICON.plus + "Add ready cycles","","btn primary")}<button type="button" class="btn" data-action="export" data-what="stock">Export CSV</button></div></div>
  ${tbl(["Spec","#Ready (free)","#Reserved","#In transit","#Open demand","Status","#Held / insp."], rows.map(([k, v]) => { const d = v.demand || 0, st = v.ready + v.reserved; return `<tr class="${fl(k)}"><td>${specCell(v.x)}</td><td class="n"><b>${v.ready}</b></td><td class="n">${v.reserved || "-"}</td><td class="n">${v.transit || "-"}</td><td class="n">${d || "-"}</td><td>${d > st ? `<span class="pill bad">Short ${d - st}</span>` : d ? '<span class="pill good">Covered</span>' : '<span class="pill neutral">No demand</span>'}</td><td class="n">${v.other || "-"}</td></tr>`; }).join(""), "")}</div>
  ${storesMatrix()}
  <div class="card" style="margin-top:14px"><div class="toolbar"><div class="filters"><label class="sr" for="iQ">Search serial</label><input id="iQ" placeholder="Search serial" value="${esc(iFilter.q)}">
    <label class="sr" for="iS">Status</label><select id="iS">${[["all","All statuses"]].concat(Object.entries(UNITP).map(([k, v]) => [k, v[0]])).map(([v, t]) => `<option value="${v}" ${iFilter.st === v ? "selected" : ""}>${t}</option>`).join("")}</select></div><span class="muted small">Showing ${Math.min(iFilter.n, list.length)} of ${list.length}</span></div>
  ${tbl(["Serial","Spec","Status","Bay","For / at","Logged (GRN)"], list.slice(0, iFilter.n).map(u => { const l = u.lineId ? L(u.lineId) : null, o = l ? O(l.oid) : null; return `<tr class="${fl(u.serial)}"><td>${serialLink(u.serial)}</td><td>${specCell(u)}</td><td>${unitPill(u)}</td><td class="small">${esc(u.bay || "-")}</td><td class="small">${o ? `${o.no} · ${esc(Rt(o.rid).name)}` : "-"}</td><td class="small">${fmtD(u.readyDay)}<div class="muted">${esc(u.grn || "-")}</div></td></tr>`; }).join(""), "No cycle matches. Check the serial or clear the filters.")}
  ${list.length > iFilter.n ? `<div style="margin-top:10px"><button type="button" class="btn" data-action="more">Show 50 more</button></div>` : ""}</div>`;
}

function storesMatrix(){   // our cycles sitting unsold in stores: retailer x model
  const held = S.units.filter(u => u.status === "delivered" && inScope(retOfUnit(u))); if (!held.length) return "";
  const models = S.models.filter(m => held.some(u => u.mid === m.id)), rids = [...new Set(held.map(retOfUnit))].sort((a, b) => heldAt(b).length - heldAt(a).length);
  const cell = (rid, mid) => { const us = held.filter(u => retOfUnit(u) === rid && u.mid === mid), o = us.filter(overHold).length; return us.length ? `<b>${us.length}</b>${o ? `<div class="small down">${o} past</div>` : ""}` : '<span class="muted">-</span>'; };
  return `<div class="card" style="margin-top:14px"><div class="toolbar"><h2>Units at stores (unsold, on consignment)</h2><a class="btn" href="#aging">Open Stock at stores</a></div>
  ${tbl(["Retailer"].concat(models.map(m => "#" + m.name), ["#Total"]), rids.map(rid => `<tr><td>${esc(Rt(rid).name)}<div class="small muted">hold ${holdOf(rid)} d</div></td>${models.map(m => `<td class="n">${cell(rid, m.id)}</td>`).join("")}<td class="n"><b>${heldAt(rid).filter(u => inScope(retOfUnit(u))).length}</b></td></tr>`).join("") +
    `<tr><td><b>Total</b></td>${models.map(m => `<td class="n"><b>${held.filter(u => u.mid === m.id).length}</b></td>`).join("")}<td class="n"><b>${held.length}</b></td></tr>`, "")}</div>`; }

function vDelivery(){
  const ready = S.orders.filter(o => live(o) && o.lines.some(l => resOf(l).length)).sort((a, b) => a.date - b.date);
  const list = S.deliveries.toSorted((a, b) => ({dispatched:0, failed:1}[a.status] ?? 2) - ({dispatched:0, failed:1}[b.status] ?? 2) || b.dispatchDay - a.dispatchDay || b.no.localeCompare(a.no)).slice(0, 20);
  const DP = {dispatched:["In transit","warn"], handed:["Handed over","mute"], failed:["Failed","bad"], void:["Voided","mute"]};
  return guide("Dispatch: scan each serial as it goes onto the vehicle (nothing is pre-ticked), with the invoice / challan number and transport. Handover: confirm on the day with photos; the cycles then sit in the store on consignment and the unsold-days count starts. Failed handovers go back to the warehouse, still reserved.",
    ["Download the <b>Pick list</b> (sorted by bay), then press <b>Dispatch</b> on ORD-150 and scan its serials.", `Press <b>Confirm handover</b> on ${inTransitNo()} and add a photo, or mark it <b>Failed</b>.`]) + `
  <div class="card"><div class="toolbar"><h2>Ready to dispatch</h2><button type="button" class="btn" data-action="pickList">Pick list (PDF)</button></div>
  ${tbl(["Order","Retailer","Reserved cycles","Due",""], ready.map(o => `<tr><td><b>${o.no}</b></td><td>${esc(Rt(o.rid).name)}<div class="muted small">${esc(Rt(o.rid).city)}</div></td><td class="small">${o.lines.filter(l => resOf(l).length).map(l => `${resOf(l).length} × ${esc(M(l.mid).name)} ${esc(l.colour)}`).join("<br>")}</td><td>${fmtD(o.date)} ${countdown(o)}${o.date <= -S.settings.staleDays ? '<div class="small down">reserved too long: review</div>' : ""}</td><td class="act">${btn("deliver","dispatchModal","Dispatch",`data-id="${o.id}"`,"btn primary")}</td></tr>`).join(""), "Nothing reserved yet.")}</div>
  <div class="card" style="margin-top:14px"><div class="toolbar"><h2>Deliveries</h2><button type="button" class="btn" data-action="export" data-what="deliveries">Export CSV</button></div>
  ${tbl(["Delivery","Retailer","Status","Serials","Photos","Transport",""], list.map(d => `<tr class="${fl(d.id)}"><td><b>${d.no}</b><div class="muted small">${esc(d.invoiceNo)} · ${O(d.oid).no}</div><div class="muted small">sent ${fmtD(d.dispatchDay)}${d.handoverDay !== null ? " · handed " + fmtD(d.handoverDay) : ""}</div>${lastBy(d.no)}</td><td>${esc(Rt(d.rid).name)}</td>
    <td><span class="pill ${DP[d.status][1]}">${DP[d.status][0]}</span>${d.failNote ? `<div class="small muted">${esc(d.failNote)}</div>` : ""}${d.voidReason ? `<div class="small muted">${esc(d.voidReason)}</div>` : ""}</td>
    <td class="small">${serialsCell(d.uids)}</td><td><div class="thumbs">${d.photos.map((p, i) => `<button type="button" class="thumb" data-action="photo" data-d="${d.id}" data-i="${i}" aria-label="Open photo ${i + 1} of ${d.no}"><img src="${p.src}" alt=""></button>`).join("") || `<span class="muted small">${esc(d.noPhotoReason || "none")}</span>`}</div></td>
    <td class="small">${esc(d.transport.mode)}${d.transport.ref ? `<div class="muted">${esc(d.transport.ref)}</div>` : ""}<div class="muted">${rs(d.transport.cost)} · ${d.transport.paidBy === "Us" ? "paid by us" : "paid by retailer"}${d.transport.shared ? " · shared trip" : ""}</div>${d.transport.note ? `<div class="muted">${esc(d.transport.note)}</div>` : ""}</td>
    <td class="act">${d.status === "dispatched" ? btn("handover","handoverModal","Confirm handover",`data-id="${d.id}"`,"btn primary") + btn("handover","failModal","Failed",`data-id="${d.id}"`,"btn danger") : ""}${["dispatched","handed"].includes(d.status) ? `<button type="button" class="btn" data-action="note" data-id="${d.id}">Dispatch note</button>` : ""}${d.status === "handed" ? btn("swapSerial","swapModal","Swap serial",`data-id="${d.id}"`) + btn("voidDelivery","voidModal","Void",`data-id="${d.id}"`,"btn danger") : ""}</td></tr>`).join(""), "No deliveries.")}</div>
  ${S.returns.length ? `<div class="card" style="margin-top:14px"><h2>Returns</h2>${tbl(["Date","Serial","From","Order","Reason","Credit note","Replacement"], S.returns.toReversed().map(x => `<tr class="${fl("ret" + x.sn)}"><td>${fmtD(x.day)}</td><td>${serialLink(x.sn)}</td><td>${esc(Rt(x.rid).name)}</td><td>${x.ono}</td><td class="small">${esc(x.reason)}${x.note ? `<div class="muted">${esc(x.note)}</div>` : ""}</td><td class="small">${esc(x.creditNote)}<div class="muted">${rs(x.price || 0)}</div></td><td>${x.replace ? '<span class="pill info">Yes</span>' : '<span class="pill neutral">No, qty reduced</span>'}</td></tr>`).join(""), "")}</div>` : ""}`;
}

function vPayments(){
  const rows = S.retailers.filter(r => inScope(r.id)).map(r => ({r, bal:retBal(r.id), od:overdueAmt(r.id), cr:unappliedOf(r.id)})).filter(x => x.bal > 0 || x.cr > 0 || x.od > 0).sort((a, b) => b.od - a.od || b.bal - a.bal);
  const units = S.units.filter(u => u.status === "sold" && unpaidOf(u) > 0);
  const buckets = [["Not due yet", u => !lateDays(u)], ["1-30 days late", u => lateDays(u) >= 1 && lateDays(u) <= 30], ["31-60 days late", u => lateDays(u) >= 31 && lateDays(u) <= 60], ["61+ days late", u => lateDays(u) >= 61]].map(([t, f]) => [t, r2(sum(units.filter(f), unpaidOf))]);
  const maxB = Math.max(1, ...buckets.map(b => b[1])), check = S.retailers.every(r => overdueAmt(r.id) <= retBal(r.id) + 0.01);
  const hist = S.receipts.filter(r => inScope(r.rid)).sort((a, b) => b.day - a.day || b.no.localeCompare(a.no)).slice(0, 15);
  return guide("Stores hold our cycles on consignment and owe us only for what they sell: the payment date is the sale date plus that retailer's terms. Finance records one receipt per bank credit (or cheque, UPI or cash) at retailer level. It is spread across that retailer's orders, oldest due date first, and you can change the split. Anything left over is kept as credit. Wrong entries are reversed, never edited or deleted.",
    ["Press <b>Record receipt</b> for Balaji Cycle Store: enter the amount and UTR; the split fills itself.", "Try the same UTR twice, or ₹2,50,000 in cash: both are blocked.", "Open a <b>Statement</b> and download it as PDF."]) + `
  <div class="grid kpis"><div class="card kpi"><div class="label">Total owed</div><div class="value">${lakh(sum(S.retailers, r => retBal(r.id)))}</div></div>
    <div class="card kpi alert"><div class="label">Overdue (unpaid amount past due)</div><div class="value">${lakh(overdueAmt())}</div><div class="foot">${check ? "✓ overdue ≤ balance for every retailer" : "⚠ overdue exceeds a balance: check"}</div></div>
    <div class="card kpi"><div class="label">Unapplied credit</div><div class="value">${lakh(sum(S.retailers, r => Math.max(0, unappliedOf(r.id))))}</div></div>
    <div class="card kpi"><div class="label">Received, last 30 days</div><div class="value">${lakh(sum(S.receipts.filter(r => !r.reversed && r.valueDay > -30), r => r.amount))}</div></div></div>
  <div class="card" style="margin-top:14px"><div class="toolbar"><h2>By retailer</h2><div class="actions">${scopeBox()}${moneyExport("balances")}${moneyExport("receipts")}</div></div>
  ${tbl(["Retailer","Terms","#Owed","#Overdue","#Credit",""], rows.map(x => `<tr><td><b>${esc(x.r.name)}</b><div class="muted small">${esc(x.r.city)} · sales ${esc(userName(x.r.sales))}</div></td><td>${x.r.terms} d</td><td class="n">${lakh(x.bal)}</td><td class="n ${x.od ? "down" : ""}">${x.od ? lakh(x.od) : "-"}</td><td class="n">${x.cr > 0 ? lakh(x.cr) : "-"}</td>
    <td class="act">${btn("pay","receiptModal","Record receipt",`data-rid="${x.r.id}"`,"btn primary")}${x.cr > 0 && x.bal > 0 ? btn("pay","applyCredit","Apply credit",`data-rid="${x.r.id}"`) : ""}${owns(x.r.id) ? `<button type="button" class="btn" data-action="statement" data-rid="${x.r.id}">Statement</button>` : ""}</td></tr>`).join(""), "Nobody owes anything.")}</div>
  <div class="grid two" style="margin-top:14px"><div class="card"><h2>Overdue by age</h2><p class="hint">Unpaid amount of sold cycles (after part-payments) by days past the due date (sale date + the retailer's terms).</p>
    ${buckets.map(([t, v]) => `<div class="barrow"><span>${t}</span><div class="bar"><span class="${t.startsWith("Not") ? "seg-wh" : "seg-short"}" style="width:${v / maxB * 100}%"></span></div><span class="v">${v ? lakh(v) : "-"}</span></div>`).join("")}</div>
  <div class="card span2"><h2>Open balances by order line</h2>${tbl(["Order","Line","#Due","#Paid","#Balance","Status",""], linesOf().filter(l => balOf(l) > 0 && inScope(O(l.oid).rid)).sort((a, b) => Math.min(...delivOf(a).map(u => u.due)) - Math.min(...delivOf(b).map(u => u.due))).slice(0, 14).map(l => `<tr class="${fl(l.id)}"><td>${O(l.oid).no}<div class="muted small">${esc(Rt(O(l.oid).rid).name)}</div></td><td class="small">${esc(M(l.mid).name)} ${esc(l.colour)}<div class="muted">${delivOf(l).length} × ${[...new Set(delivOf(l).map(u => u.price))].map(rs).join(" / ")} (locked)</div></td><td class="n">${rs(dueOf(l))}</td><td class="n">${rs(appliedOf(l))}</td><td class="n"><b>${rs(balOf(l))}</b></td><td>${PAYP(payBadge(l))}</td><td class="act">${btn("writeoffMoney","writeoffModal","Write off",`data-id="${l.id}"`)}</td></tr>`).join(""), "")}</div></div>
  <div class="card" style="margin-top:14px"><h2>Receipts</h2>${tbl(["Receipt","Retailer","Value date","#Amount","Mode / reference","Split","By",""], hist.map(r => `<tr class="${fl(r.id)}${r.reversed ? " rev" : ""}"><td>${r.no}${r.reversed ? '<div><span class="pill mute">Reversed</span></div>' : ""}</td><td>${esc(Rt(r.rid).name)}</td><td>${fmtD(r.valueDay)}</td><td class="n">${rs(r.amount)}${r.tds ? `<div class="small muted">+ TDS ${rs(r.tds)}</div>` : ""}${r.discount ? `<div class="small muted">+ disc. ${rs(r.discount)}</div>` : ""}</td>
    <td class="small">${esc(r.mode)}<div class="uid">${esc(r.ref)}</div>${r.bank ? `<div class="muted">${esc(r.bank)}</div>` : ""}</td><td class="small">${r.allocs.map(a => `${O(L(a.lineId).oid).no} ${rs(a.amount)}`).join("<br>") || "credit"}</td><td class="small">${esc(r.by)}${r.reversed ? `<div class="muted">reversed by ${esc(r.reversed.by)}: ${esc(r.reversed.reason)}</div>` : ""}</td><td class="act">${!r.reversed ? btn("reverse","reverseModal","Reverse",`data-id="${r.id}"`,"btn danger") : ""}</td></tr>`).join(""), "No receipts.")}</div>`;
}

/* v3.8: past the holding period is still "just show it", but the highlight now comes with ways to act */
function overMsg(r, over){ const mix = Object.entries(Object.groupBy(over, u => M(u.mid).name + " " + u.colour)).map(([k, v]) => `${k} ×${v.length}`).join(", ");
  return `Hi ${r.owner.split(" ")[0]}, this is ${me().name} from eSthira. ${plural(over.length, "of our cycles")} at ${r.name} ${over.length === 1 ? "has" : "have"} been with you more than ${holdOf(r.id)} days: ${mix}. Can we talk about moving ${over.length === 1 ? "it" : "them"}: a better display spot, a push with customers, or taking some back? When suits you this week?`; }
function nextStep(r, over){ const oldest = Math.max(...over.map(aging)), msg = overMsg(r, over), digits = r.wa.replace(/\D/g, "");
  return `<div class="nextstep"><div><b>${plural(over.length, "cycle")} past the ${holdOf(r.id)}-day holding period</b> <span class="muted small">(oldest ${oldest} d unsold). Nothing happens automatically. Pick a next step:</span></div>
    <div class="actions">${owns(r.id) ? btn("visit","visitModal","Store visit",`data-rid="${r.id}"`,"btn small primary") : ""}<a class="btn small" href="tel:${esc(r.wa.replace(/\s/g, ""))}">Call ${esc(r.owner)}</a><a class="btn small" href="https://wa.me/${digits}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp ${esc(r.owner.split(" ")[0])}</a><span class="copy"><button type="button" class="btn small" command="--copy" commandfor="msg-${r.id}">Copy message</button><span class="tip" role="status"></span></span></div>
    <details class="msgprev"><summary>See the message</summary><p id="msg-${r.id}" class="msgtext">${esc(msg)}</p></details>${can("ret") ? '<div class="small muted">Taking cycles back: use <b>Take back a cycle</b> above.</div>' : ""}</div>`; }
function vAging(){   // "Stock at stores" (consignment)
  const amber = S.settings.aging.amber, req = S.returnRequests.filter(q => q.status === "Pending");
  const rets = S.retailers.filter(r => (r.active || heldAt(r.id).length) && inScope(r.id) && (heldAt(r.id).length || S.units.some(u => u.status === "sold" && retOfUnit(u) === r.id)))
    .sort((a, b) => heldAt(b.id).filter(overHold).length - heldAt(a.id).filter(overHold).length || Math.max(0, ...heldAt(b.id).map(aging)) - Math.max(0, ...heldAt(a.id).map(aging)));
  return guide(`Our cycles stay in each store until they sell. Unsold days count from handover: amber at ${amber}+ days (slow to sell), red past that retailer's holding period. Past the holding period is only highlighted; nothing happens automatically. Once a cycle is sold, payment is due within the retailer's terms.`,
    ["When a store tells you it sold a cycle, press <b>Record sale</b>, tick the serials and enter the sale date.", "On a store visit, press <b>Store visit</b> and scan what is still on the floor. Anything missing is offered as sold for you to confirm.", "<b>Return</b> takes an unsold cycle back to Inspection."]) +
  `<div class="toolbar" style="margin-bottom:10px"><div class="filters">${scopeBox()}</div>${can("exportMoney") || role() === "sales" ? '<button type="button" class="btn" data-action="export" data-what="stores">Export stock at stores</button>' : ""}</div>` +
  (req.length ? `<div class="card" style="margin-bottom:14px"><h2>Return requests</h2>${tbl(["Serial","Requested by","Reason","Return / credit note",""], req.map(q => `<tr><td>${serialLink(q.sn)}</td><td>${esc(q.by)}</td><td class="small">${esc(q.reason)}${q.note ? `<div class="muted">${esc(q.note)}</div>` : ""}</td><td>${esc(q.creditNote)}</td><td class="act">${btn("approveReturn","decideReturn","Approve",`data-id="${q.id}" data-ok="1"`,"btn primary")}${btn("approveReturn","decideReturn","Refuse",`data-id="${q.id}" data-ok="0"`,"btn danger")}</td></tr>`).join(""), "")}</div>` : "") +
  (rets.map(r => { const held = heldAt(r.id).sort((a, b) => a.deliveredDay - b.deliveredDay), over = held.filter(overHold).length, slow = held.filter(u => aging(u) >= amber).length;
    const sold = S.units.filter(u => u.status === "sold" && retOfUnit(u) === r.id), lastV = S.visits.filter(v => v.rid === r.id).sort((a, b) => b.day - a.day)[0];
    const by = {}; held.forEach(u => { const k = u.mid + "|" + u.colour; const v = by[k] = by[k] || {u, n:0, slow:0, over:0, value:0}; v.n++; if (aging(u) >= amber) v.slow++; if (overHold(u)) v.over++; v.value += u.price; });
    const sold90 = S.units.filter(u => u.soldDay != null && u.soldDay > -90 && retOfUnit(u) === r.id), avgSell = sold90.length ? Math.round(sum(sold90, u => u.soldDay - u.deliveredDay) / sold90.length) : null;
    return `<div class="card" style="margin-bottom:14px"><div class="toolbar"><div><h2>${esc(r.name)}</h2><div class="muted small">${esc(r.city)} · ${esc(userName(r.sales))} · holding period ${holdOf(r.id)} d · pays ${r.terms} d after sale · ${avgSell !== null ? `sells in ${avgSell} d on average` : "no sales in 90 d"} · ${lastV ? `last visit ${fmtD(lastV.day)} (${esc(lastV.by)})` : "no visit recorded"}</div></div>
      <div class="actions">${owns(r.id) && held.length ? btn("sale","saleModal","Record sale",`data-rid="${r.id}"`,"btn primary") + btn("visit","visitModal","Store visit",`data-rid="${r.id}"`) : ""}${held.length ? btn("ret","retPick","Take back a cycle",`data-rid="${r.id}"`) : ""}${slow ? `<button type="button" class="btn" data-action="agingPreview" data-rid="${r.id}">Preview report</button>` : ""}</div></div>
    ${over ? nextStep(r, held.filter(overHold)) : ""}${moveBox(r.id)}
    <div class="grid kpis" style="margin:8px 0"><div class="kpi"><div class="label">In the store</div><div class="value">${held.length}</div><div class="foot">${lakh(sum(held, u => u.price))} of our stock</div></div>
      <div class="kpi"><div class="label">Unsold ${amber}+ days</div><div class="value">${slow}</div></div><div class="kpi ${over ? "alert" : ""}"><div class="label">Past ${holdOf(r.id)}-day period</div><div class="value">${over}</div></div>
      <div class="kpi"><div class="label">Sold, awaiting payment</div><div class="value">${sold.length}</div><div class="foot">${lakh(retBal(r.id))} owed${overdueAmt(r.id) ? ` · ${lakh(overdueAmt(r.id))} late` : ""}</div></div></div>
    ${held.length ? `<h3 style="margin:6px 0">By model</h3>${tbl(["Model and colour","#In store","#Unsold " + amber + "+ d","#Past period","#Value"], Object.values(by).sort((a, b) => b.n - a.n).map(v => `<tr><td>${sw(v.u.mid, v.u.colour)} <b>${esc(M(v.u.mid).name)}</b> ${esc(v.u.colour)}</td><td class="n"><b>${v.n}</b></td><td class="n">${v.slow || "-"}</td><td class="n ${v.over ? "down" : ""}">${v.over || "-"}</td><td class="n">${lakh(v.value)}</td></tr>`).join(""), "")}
    <details style="margin-top:8px"><summary class="small"><b>Every cycle in the store (${held.length})</b></summary>${tbl(["Serial","Spec","Handed over","Unsold for",""], held.map(u => `<tr><td>${serialLink(u.serial)}</td><td>${specCell(u)}</td><td>${fmtD(u.deliveredDay)}</td><td>${agePill(aging(u), r.id)}</td><td class="act">${btn("ret","returnModal","Return",`data-sn="${esc(u.serial)}"`)}</td></tr>`).join(""), "")}</details>` : '<p class="muted small">Nothing unsold in the store.</p>'}</div>`; }).join("") || '<div class="card muted">No stock at stores.</div>');
}
function vAlerts(){
  const st = S.settings.wa, est = waCostEstimate(), mine = myInbox(), own = st.recipients.find(r => r.active && r.userId === S.me), first = own || (can("alerts") ? st.recipients.find(r => r.active && r.optIn && digestFor(r)) : null), logRows = S.wa.filter(n => can("alerts") || n.to === me().name);
  return guide("In-app alerts go to the right person immediately. WhatsApp sends one personal digest per person: a salesperson sees only their own retailers, late first; Logistics gets the dispatch plan. Nothing is sent in quiet hours, and the evening digest is skipped if nothing changed. Sending is simulated in this prototype.", null) + `
  <div class="grid two"><div class="card"><h2>Your inbox (${mine.filter(n => !n.read).length} unread)</h2><ul class="list">${mine.slice(0, 12).map(n => `<li class="${n.read ? "" : "unread"}"><span><span class="dotk ${n.kind === "bad" ? "bad" : n.kind === "warn" ? "warn" : "info"}" aria-hidden="true"></span>${esc(n.text)}</span><span class="muted small">${fmtD(n.day)}</span></li>`).join("") || '<li class="muted">Nothing for you.</li>'}</ul>
    ${mine.some(n => !n.read) ? '<button type="button" class="btn" data-action="readAll">Mark all read</button>' : ""}</div>
  <div class="card"><h2>WhatsApp schedule</h2>
    <div class="settings"><div><label for="wa-t1">Morning digest</label><input id="wa-t1" type="time" value="${st.countdown[0]}" ${can("alerts") ? "" : "disabled"}></div><div><label for="wa-t2">Evening digest</label><input id="wa-t2" type="time" value="${st.countdown[1]}" ${can("alerts") ? "" : "disabled"}></div>
    <div><label for="wa-ag">Weekly store report at</label><input id="wa-ag" type="time" value="${st.agingAt}" ${can("alerts") ? "" : "disabled"}></div><div><label for="wa-q">Quiet hours</label><input id="wa-q" value="${st.quietFrom}:00 - ${String(st.quietTo).padStart(2, "0")}:00" disabled></div></div>
    <label class="check"><input type="checkbox" id="wa-ev" ${st.eveningOnlyIfChanged ? "checked" : ""} ${can("alerts") ? "" : "disabled"}> Send the evening digest only if something changed</label>
    <label class="check"><input type="checkbox" id="wa-em" ${st.emailFallback ? "checked" : ""} ${can("alerts") ? "" : "disabled"}> Email anyone who hasn't opted in to WhatsApp</label>
    <div class="actions" style="margin-top:10px">${can("alerts") ? `<span class="hint">These go out by themselves at the times above. If a run failed, send it again:</span><button type="button" class="btn" data-action="runDigest" data-kind="countdown" data-time="${st.countdown[0]}">Send morning digest now</button><button type="button" class="btn" data-action="runDigest" data-kind="countdown" data-time="${st.countdown[1]}">Send evening digest now</button><button type="button" class="btn" data-action="runDigest" data-kind="aging" data-time="${st.agingAt}">Send store report now</button>` : lock("alerts")}</div>
    <div class="note" style="margin-top:10px"><b>Cost estimate:</b> about ${est.perDay} messages a day, ${est.perMonth} a month, ≈ <b>${rs(est.cost)}/month</b> at ₹0.115 per utility message.</div></div></div>
  <div class="grid two" style="margin-top:14px">${can("alerts") ? `<div class="card"><div class="toolbar"><h2>Recipients</h2>${btn("alerts","recipientModal",ICON.plus + "Recipient")}</div>
    ${tbl(["Name","WhatsApp","Opt-in",""], st.recipients.map(r => `<tr class="${r.active ? "" : "rev"}"><td>${esc(r.name)}<div class="muted small">${ROLES[(S.users.find(u => u.id === r.userId) || {}).role] || ""}</div></td><td class="small">${esc(r.wa)}</td><td>${r.optIn ? '<span class="pill good">Yes</span>' : '<span class="pill warn">No: email</span>'}</td><td class="act">${btn("alerts","toggleRecipient",r.active ? "Remove" : "Restore",`data-id="${r.id}"`)}</td></tr>`).join(""), "")}</div>
  ` : `<div class="card"><h2>Your WhatsApp</h2>${own ? `<p>${esc(own.wa)} · ${own.optIn ? "opted in" : "not opted in: no WhatsApp messages"}</p>` : '<p class="muted">You are not on the WhatsApp list yet.</p>'}<a class="btn" href="#profile">Change in your profile</a></div>`}<div class="card"><h2>${own ? "Your next digest" : "Preview: " + (first ? esc(first.name) : "-")}</h2>${first ? `<div class="wa"><div class="wa-h">WhatsApp · ${st.countdown[0]}</div><div class="wa-b">${esc(digestFor(first)).replace(/\n/g, "<br>")}</div></div>` : ""}</div></div>
  ${alertsCard()}
  <div class="card" style="margin-top:14px"><h2>${can("alerts") ? "Message log" : "Messages sent to you"}</h2>${tbl(["When","Type","To","Message","Status"], logRows.toReversed().slice(0, 14).map(n => `<tr><td class="small">${fmtD(n.day)} ${n.time}</td><td>${{aging:"Store report", alert:"Stock / payment alert", owner:"Owner alert"}[n.kind] || "Digest"}</td><td class="small">${esc(n.to)}<div class="muted">${esc(n.wa)}</div></td><td class="small">${esc(n.text.slice(0, 120))}${n.text.length > 120 ? "…" : ""}</td><td><span class="pill ${n.status.startsWith("Delivered") ? "good" : n.status.startsWith("Held") ? "neutral" : "warn"}">${esc(n.status)}</span></td></tr>`).join(""), "Nothing sent yet. Run a digest above.")}</div>`;
}

function vRetailers(){
  return guide("The retailer master. Payment terms changes need a second person (Finance) to approve. Classes are internal coaching labels: Gold, Growing, Needs attention. They are graded on volume and on how late each retailer pays <i>against its own terms</i>, and are never used to block stock.", null) + `
  ${S.changes.filter(c => ["terms","limit","hold"].includes(c.kind) && c.status === "Pending").length ? `<div class="card" style="margin-bottom:14px"><h2>Terms, holding period and credit limit changes waiting for approval</h2>${changeRows(["terms","limit","hold"])}</div>` : ""}
  <div class="card"><div class="toolbar"><h2>Retailers</h2><div class="actions">${scopeBox()}${btn("retailers","retailerModal",ICON.plus + "Add retailer","","btn primary")}</div></div>
  <p class="hint">Owed includes the overdue part (in red). Returns count the last 90 days.</p>
  ${tbl(["Class","Retailer","Holding / pay terms","#In store","#Limit used","#Owed","#Returns",""], S.retailers.filter(r => inScope(r.id)).map(r => { const c = classOf(r), prev = classOf(r, 30), rank = {"Needs attention":0, "Growing":1, "Gold":2, "New":1}, tr = rank[c.c] > rank[prev.c] ? "↑" : rank[c.c] < rank[prev.c] ? "↓" : "→", exp = OPS.exposure(r.id);
    const tip = c.c === "Gold" ? `High volume; sells in ${Math.round(c.avgSell)} d; pays on time` : c.c === "Needs attention" ? (c.noSales ? "No sales recorded in 90 days. Plan a store visit" : c.pay === "Late" ? `Pays ${c.avgLate.toFixed(0)} d after terms on average. To improve: clear overdue, then 2 on-time months` : `Takes ${Math.round(c.avgSell)} d to sell (holding period ${holdOf(r.id)} d). Review the model mix`) : c.c === "New" ? "Under 90 days" : `${c.vol} volume; ${c.units ? "sells in " + Math.round(c.avgSell) + " d; " : ""}${c.pay.toLowerCase()}`;
    return `<tr class="${r.active ? "" : "rev"}${fl(r.id)}"><td>${clsBadge(r)} <span role="img" aria-label="${tr === "↑" ? "improved" : tr === "↓" ? "slipped" : "unchanged"} in 30 days">${tr === "↑" ? ICON.up : tr === "↓" ? ICON.down : ICON.flat}</span><div class="small muted">${esc(tip)}</div></td><td><b>${esc(r.name)}</b>${r.active ? "" : ' <span class="pill mute">inactive</span>'}<div class="muted small">${esc(r.city)} · ${esc(r.owner)} · ${esc(userName(r.sales))}</div><div class="muted small">GSTIN ${esc(r.gstin)}</div>${lastBy(r.name)}</td><td>hold ${holdOf(r.id)} d<div class="small muted">pay ${r.terms} d after sale</div></td><td class="n"><b>${heldAt(r.id).length}</b>${heldAt(r.id).filter(overHold).length ? `<div class="small down">${heldAt(r.id).filter(overHold).length} past period</div>` : ""}</td>
      <td class="n">${Math.round(exp / r.limit * 100)}%<div class="small muted">of ${lakh(r.limit)}</div></td><td class="n">${lakh(retBal(r.id))}${overdueAmt(r.id) ? `<div class="small down">${lakh(overdueAmt(r.id))} overdue</div>` : ""}</td><td class="n">${S.returns.filter(x => x.rid === r.id && x.day > -90).length || "-"}</td>
      <td class="act">${btn("retailers","retailerModal","Edit",`data-id="${r.id}"`)}${owns(r.id) ? `<button type="button" class="btn" data-action="statement" data-rid="${r.id}">Statement</button>` : ""}${btn("retailers","toggleRetailer",r.active ? "Deactivate" : "Activate",`data-id="${r.id}"`)}</td></tr>`; }).join(""), "")}</div>`;
}
const changeRows = kinds => tbl(["Change","What","Requested by","Reason",""], S.changes.filter(c => [].concat(kinds).includes(c.kind) && c.status === "Pending").map(c => `<tr><td>${c.id}</td><td>${c.kind === "price" ? `${esc(M(c.target).name)}: ${rs(M(c.target).price)} → <b>${rs(c.value)}</b>` : c.kind === "limit" ? `${esc(Rt(c.target).name)} credit limit: ${lakh(Rt(c.target).limit)} → <b>${lakh(c.value)}</b>` : c.kind === "hold" ? `${esc(Rt(c.target).name)} holding period: ${holdOf(c.target)} → <b>${c.value} days</b>` : `${esc(Rt(c.target).name)}: ${Rt(c.target).terms} → <b>${c.value} days</b>`}</td><td>${esc(c.by)}</td><td class="small">${esc(c.reason)}</td>
  <td class="act">${can("approveChange") && c.byId !== S.me ? btn("approveChange","decideChange","Approve",`data-id="${c.id}" data-ok="1"`,"btn primary") + btn("approveChange","decideChange","Reject",`data-id="${c.id}" data-ok="0"`,"btn danger") : `<span class="small muted">${c.byId === S.me ? "Waiting for someone else" : "Admin / Finance approve"}</span>`}</td></tr>`).join(""), "");

function vCatalog(){
  const h = []; S.models.forEach(m => m.priceHistory.forEach(p => h.push({m, ...p}))); h.sort((a, b) => b.day - a.day);
  return guide("One catalog drives every dropdown. A price change is requested by Admin and approved by Finance (two different people); each cycle keeps the price locked on its dispatch date. Retired models and colours disappear from new entries but keep their history.", null) +
  (S.changes.some(c => c.kind === "price" && c.status === "Pending") ? `<div class="card" style="margin-bottom:14px"><h2>Price changes waiting for approval</h2>${changeRows("price")}</div>` : "") + `
  <div class="card"><div class="toolbar"><h2>Models</h2>${btn("catalog","modelModal",ICON.plus + "Add model","","btn primary")}</div>
  ${tbl(["Model","Prefix","#Unit price","Colours","Allowed specs",""], S.models.map(m => `<tr class="${fl(m.id)}${m.active ? "" : " rev"}"><td><b>${esc(m.name)}</b>${m.active ? "" : ' <span class="pill mute">retired</span>'}</td><td class="uid">${esc(m.code)}</td><td class="n">${rs(m.price)}</td>
    <td>${m.colours.map(c => `<button type="button" class="chip ${c.active ? "" : "off"}" ${can("catalog") ? `data-action="toggleColour" data-mid="${m.id}" data-c="${esc(c.name)}"` : "disabled"} title="${c.active ? "Retire" : "Re-activate"} ${esc(c.name)}"><span class="dot" style="background:${esc(c.hex)}"></span>${esc(c.name)}</button>`).join("")}</td>
    <td class="small">${m.specs.map(s => `${esc(s[0])} · ${esc(s[1])} · ${esc(s[2])}`).join("<br>")}</td>
    <td class="act">${btn("requestChange","priceModal","Change price",`data-mid="${m.id}"`)}${btn("catalog","colourModal","Add colour",`data-mid="${m.id}"`)}${btn("catalog","specModal","Specs",`data-mid="${m.id}"`)}${btn("catalog","toggleModel",m.active ? "Retire" : "Re-activate",`data-mid="${m.id}"`)}</td></tr>`).join(""), "")}
  <p class="small muted" style="margin:8px 0 0">Tap a colour chip to retire it (or delete it, if it was never used).</p></div>
  <div class="card" style="margin-top:14px"><h2>Price history</h2>${tbl(["From","Model","#Unit price","Reason","Requested / approved"], h.map(p => `<tr><td>${fmtD(p.day)}</td><td>${esc(p.m.name)}</td><td class="n">${rs(p.price)}</td><td class="small">${esc(p.reason)}</td><td class="small">${esc(p.by)} / ${esc(p.approvedBy)}</td></tr>`).join(""), "")}</div>`;
}

function vAdmin(){
  const st = S.settings;
  return `
  <div class="grid two"><div class="card"><div class="toolbar"><h2>Users</h2>${btn("users","userModal",ICON.plus + "Add user","","btn primary")}</div>
    <p class="hint">People sign in with Google using the Gmail address added here. There is no sign-up page; deactivating someone ends their access.</p>
    ${tbl(["Name","Role",""], S.users.map(u => `<tr class="${u.active ? "" : "rev"}"><td>${esc(u.name)}${u.id === S.me ? ' <span class="pill info">you</span>' : ""}<div class="muted small">${esc(u.email || "no Gmail yet")}</div></td><td>${ROLES[u.role]}${u.active ? "" : ' <span class="pill mute">inactive</span>'}</td><td class="act">${btn("users","userModal","Edit",`data-id="${u.id}"`)}${u.id !== S.me ? btn("users","toggleUser",u.active ? "Deactivate" : "Activate",`data-id="${u.id}"`) : ""}</td></tr>`).join(""), "")}</div>
  <div class="card"><h2>Rules</h2><div class="settings">
    <div><label for="st-auto">Auto-approve orders</label><select id="st-auto" ${can("settings") ? "" : "disabled"}><option value="1" ${st.auto.on ? "selected" : ""}>On</option><option value="0" ${st.auto.on ? "" : "selected"}>Off</option></select></div>
    <div><label for="st-ml">…unless a payment is late more than (days)</label><input id="st-ml" inputmode="numeric" value="${st.auto.maxLate}" ${can("settings") ? "" : "disabled"}></div>
    <div><label for="st-am">Slow-selling flag at (days unsold)</label><input id="st-am" inputmode="numeric" value="${st.aging.amber}" ${can("settings") ? "" : "disabled"}></div>
    <div><label for="st-rd">Default holding period for new retailers (days)</label><input id="st-rd" inputmode="numeric" value="${st.defaultHold}" ${can("settings") ? "" : "disabled"}></div>
    <div><label for="st-cc">Cash limit per retailer per day (₹)</label><input id="st-cc" inputmode="numeric" value="${st.cashCap}" ${can("settings") ? "" : "disabled"}></div>
    <div><label for="st-sd">Flag reservations late by (days)</label><input id="st-sd" inputmode="numeric" value="${st.staleDays}" ${can("settings") ? "" : "disabled"}></div></div>
    <div class="actions" style="margin-top:10px">${btn("settings","saveSettings","Save rules","","btn primary") || lock("settings")}</div></div></div>
  <div class="grid two" style="margin-top:14px"><div class="card"><h2>Import opening data</h2><p class="hint">Paste CSV (first line may be the header). Rows are checked first; only valid rows are imported.</p>
    <div class="row"><div><label for="im-k">What to import</label><select id="im-k">${Object.entries(IMPORTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></div><div><label for="im-f">Or choose a .csv file</label><input id="im-f" type="file" accept=".csv,text/csv"></div></div>
    <label for="im-t">CSV</label><textarea id="im-t" class="mono" rows="6" placeholder="${esc(IMPORTS.retailers.head)}"></textarea>
    <p class="small muted" id="im-h">Columns: ${esc(IMPORTS.retailers.head)}<br>Example: ${esc(IMPORTS.retailers.sample)}</p>
    <div class="actions">${btn("importData","checkImport","Check rows","","btn primary") || lock("importData")}</div><div id="im-r"></div></div>
  <div class="card"><h2>Backups and exports</h2><p class="hint">The database is copied every night at 01:00, encrypted and kept for 30 days (plus one copy a month for a year). Admin is told if a night is missed.</p>
    <div class="kv"><span class="muted">Last backup</span> <b>${fmtD(0)} 2026, 01:00</b> <span class="pill good">OK</span></div>
    <h3 style="margin:14px 0 6px">CSV exports</h3><div class="actions">${["stock","balances","receipts","deliveries"].map(k => `<button type="button" class="btn" data-action="export" data-what="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}</div></div></div>`;
}

/* v3.8: one search box for the whole app: orders, serials, retailers, deliveries / invoices, receipts.
   Results respect what the signed-in role can open. */
function searchAll(raw){ const q = raw.trim().toLowerCase(), qd = q.replace(/\s/g, ""); if (q.length < 2) return [];
  const hit = (...xs) => xs.some(x => x != null && String(x).toLowerCase().includes(q)), out = [];
  if (canSee("demand")) S.orders.filter(o => hit(o.no, Rt(o.rid).name)).toSorted((a, b) => b.created - a.created).slice(0, 6)
    .forEach(o => out.push({kind:"Order", id:o.id, label:o.no, sub:`${Rt(o.rid).name} · ${o.status}${live(o) && o.lines.some(l => needOf(l)) ? " · due " + fmtD(o.date) : ""}`}));
  if (qd.length >= 3) S.units.filter(u => u.serial.toLowerCase().includes(qd)).slice(0, 6)
    .forEach(u => out.push({kind:"Cycle", id:u.serial, label:u.serial, sub:`${M(u.mid).name} ${u.colour} · ${UNITP[u.status][0]}${retOfUnit(u) && !["ready","reserved"].includes(u.status) ? " · " + Rt(retOfUnit(u)).name : ""}`}));
  if (canSee("retailers")) S.retailers.filter(r => hit(r.name, r.owner, r.city, r.gstin) || (qd.length >= 4 && r.wa.replace(/\s/g, "").includes(qd))).slice(0, 5)
    .forEach(r => out.push({kind:"Retailer", id:r.id, label:r.name, sub:`${r.city} · ${r.owner} · ${userName(r.sales)}${r.active ? "" : " · inactive"}`}));
  if (canSee("delivery")) S.deliveries.filter(d => hit(d.no, d.invoiceNo, d.transport && d.transport.ref)).toSorted((a, b) => b.dispatchDay - a.dispatchDay).slice(0, 5)
    .forEach(d => out.push({kind:"Delivery", id:d.id, label:d.no, sub:`${Rt(d.rid).name} · invoice ${d.invoiceNo} · ${{dispatched:"in transit", handed:"handed over", failed:"failed", void:"voided"}[d.status]}`}));
  if (canSee("payments")) S.receipts.filter(r => hit(r.no, r.ref)).slice(0, 5)
    .forEach(r => out.push({kind:"Receipt", id:r.id, label:r.no, sub:`${Rt(r.rid).name} · ${rs(r.amount)} · ${r.mode} ${r.ref}${r.reversed ? " · reversed" : ""}`}));
  return out; }
/* results live in a popover="auto" (top layer, light dismiss, Esc) anchored to the box; count announced once typing pauses */
let gAnnounce;
function gHide(){ const box = $("gres"); if (box && box.matches(":popover-open")) box.hidePopover(); }
function searchBox(q){ const res = searchAll(q), box = $("gres"); if (!box) return;
  if (q.trim().length < 2){ gHide(); return; }
  box.innerHTML = res.length ? res.map((x, i) => `<button type="button" class="gitem" data-action="gGo" data-kind="${x.kind}" data-id="${esc(x.id)}" data-i="${i}"><span class="gk">${x.kind}</span><span><b>${esc(x.label)}</b><span class="muted small"> ${esc(x.sub)}</span></span></button>`).join("")
    : `<div class="gnone small">Nothing matches "${esc(q.trim())}". Try an order no. (ORD-150), part of a serial (3+ characters), a retailer, an invoice or a receipt no.</div>`;
  if (!box.matches(":popover-open")) box.showPopover();
  clearTimeout(gAnnounce); gAnnounce = setTimeout(() => { $("announce").textContent = plural(res.length, "result"); }, 600); }

/* v4.3: stock and payment alerts card on the Alerts screen */
function alertsCard(){ const ar = alertRules(), ed = can("alerts"), dis = ed ? "" : "disabled", own = S.settings.wa.recipients.find(r => r.active && r.userId === S.me);
  const today = alertMessages(0), fresh = today.evs.filter(e => !S.alertLog.some(a => a.key === alertKey(e))), sentToday = today.evs.length && !fresh.length;
  const shown = ed ? today.out : today.out.filter(m => own && m.to === own.name);
  const who = e => { const r = Rt(e.rid), sh = S.settings.wa.recipients.filter(x => x.active && (S.users.find(u => u.id === x.userId) || {}).role === "saleshead").map(x => x.name);
    return [userName(r.sales), ...sh, ...(e.kind === "pay" ? S.users.filter(u => u.role === "finance" && u.active).map(u => u.name) : []), ...(ar.owners && r.optIn ? [r.owner + " (owner)"] : [])].filter((x, i, a) => x !== "-" && a.indexOf(x) === i).join(", "); };
  const fc = [1, 2, 3, 4, 5, 6, 7].flatMap(k => Object.values(Object.groupBy(alertEvents(k).filter(e => ed || Rt(e.rid).sales === S.me || role() !== "sales"), e => e.kind + e.rid)).map(es => ({k, es, marks:[...new Set(es.map(x => x.mark))].sort((a, b) => a - b)})));
  return `<div class="card" style="margin-top:14px"><h2>Stock and payment alerts</h2>
  <p class="hint">One WhatsApp per person per day at ${esc(ar.at)}. <b>Holding:</b> when a cycle has been unsold at a store for ${ar.holdMarks.join(", ")} days; from ${ar.moveFrom} days it can be moved to another retailer whose order needs that exact model (the order first in line). <b>Payment:</b> from the due date (sale date + the retailer's terms, ${S.settings.defaultTerms || 3} days unless a retailer has its own) ${ar.payEvery === 1 ? "every day" : `every ${ar.payEvery} days`} until paid, with all of a person's pending payments in one message. The retailer's salesperson and the Sales Head get both, Finance gets payment alerts${ar.owners ? `, and store owners who opted in get a note about their own store (payments every ${ar.ownerPayEvery || 3} days; sent as an approved WhatsApp utility template)` : ""}. Each alert is sent once. <b>Send-only:</b> the app does not read replies; replies come to the business WhatsApp and are answered by hand. No email fallback for these alerts: anyone not opted in is skipped (see the log).</p>
  <div class="row3"><div><label for="al-m">Holding alerts at (days unsold)</label><input id="al-m" value="${ar.holdMarks.join(", ")}" ${dis}></div>
    <div><label for="al-mv">Can move to another retailer from (days)</label><input id="al-mv" inputmode="numeric" value="${ar.moveFrom}" ${dis}></div>
    <div><label for="al-p">Team payment reminder every (days)</label><input id="al-p" inputmode="numeric" value="${ar.payEvery}" ${dis}></div>
    <div><label for="al-t">Payment terms after sale (days, default)</label><input id="al-t" inputmode="numeric" value="${S.settings.defaultTerms || 3}" ${dis}></div>
    <div><label for="al-op">Owner payment reminder every (days)</label><input id="al-op" inputmode="numeric" value="${ar.ownerPayEvery || 3}" ${dis}></div>
    <div><label for="al-at">Send at</label><input id="al-at" type="time" value="${esc(ar.at)}" ${dis}></div></div>
  <label class="check" style="margin-top:12px"><input type="checkbox" id="al-o" ${ar.owners ? "checked" : ""} ${dis}> Also message store owners who have opted in</label>
  ${ed ? `<div class="actions" style="margin-top:12px"><button type="button" class="btn" data-action="saveAlertRules">Save alert rules</button><button type="button" class="btn" data-action="runAlerts" ${fresh.length ? "" : "disabled"} title="They go out by themselves at ${esc(ar.at)}; use this only if that run failed">Send today's alerts now</button></div>` : ""}
  <h3 style="margin:18px 0 6px">Today, ${fmtD(0)}: ${plural(today.evs.length, "event")}${sentToday ? " · already sent" : ""}</h3>
  ${shown.length ? shown.map(m => `<details class="msgprev"><summary>${m.kind === "owner" ? "Owner" : "Team"} · ${esc(m.to)}${m.optIn ? "" : " · not opted in"}</summary><p class="msgtext">${esc(m.text)}</p></details>`).join("") : `<p class="muted small">${today.evs.length ? "Nothing for you today." : "No cycle reaches a holding mark and no payment is due or overdue on a reminder day today."}</p>`}
  <h3 style="margin:18px 0 6px">Next 7 days</h3>
  ${fc.length ? tbl(["Day","Retailer","What","Alert","Goes to"], fc.map(({k, es, marks}) => { const e = es[0], r = Rt(e.rid), top = marks.at(-1), mv = es.find(x => x.move);
      return `<tr><td>${fmtD(k)}</td><td>${esc(r.name)}</td><td>${esc(modelMix(es.map(x => x.u)))}${e.kind === "pay" ? `<div class="muted small">${rs(sum(es, x => unpaidOf(x.u)))}</div>` : ""}</td>
        <td>${e.kind === "hold" ? `<span class="pill ${top >= holdOf(r.id) ? "bad" : top >= ar.moveFrom ? "warn" : "neutral"}">${marks.join(" / ")} d unsold</span>${mv ? `<div class="small">can move to ${esc(Rt(mv.move.o.rid).name)}</div>` : ""}` : `<span class="pill ${top ? "bad" : "warn"}">${marks.map(m => m ? m + " d overdue" : "due").join(" / ")}</span>`}</td>
        <td class="small">${esc(who(e))}</td></tr>`; }).join(""), "") : '<p class="muted small">No alerts in the next 7 days.</p>'}
  </div>`; }
/* v4.3: store card box: cycles held long enough to move, with the order first in line that needs them */
function moveBox(rid){ const mv = movesFor(rid); if (!mv.length) return "";
  return `<div class="note"><b>Can move to another retailer</b> <span class="muted small">(held ${alertRules().moveFrom}+ days; only to the order first in line for that model)</span>
    ${mv.map(({t, units}) => `<div class="mvrow"><span>${esc(modelMix(units))} → <b>${esc(Rt(t.o.rid).name)}</b> needs ${t.gap} (${t.o.no}, due ${fmtD(t.o.date)})</span>${btn("ret","moveBack",`Take back for ${Rt(t.o.rid).name}`,`data-sn="${units[0].serial}" data-ono="${t.o.no}" data-to="${esc(Rt(t.o.rid).name)}"`,"btn small")}</div>`).join("")}</div>`; }
