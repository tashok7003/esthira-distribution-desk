/* modals.js: dialogs, actions, events, accessibility */
let dirty = false, ctx = {};
/* Native modal <dialog> (modern-web-guidance: dialog). showModal() gives the inert page, focus containment,
   top layer, ::backdrop, Esc / back-gesture and focus return, so there is no hand-written focus trap or Esc handler. */
const DLG = () => $("modal");
function openModal(html, wide){ const m = DLG();
  // one level-1 heading per modal: it is the first heading in scope
  m.innerHTML = html.replace("<h2", '<h1 id="mt"').replace("</h2>", "</h1>"); m.classList.toggle("wide", !!wide); dirty = false;
  if (!m.open){ m.showModal(); const tb = $("toasts"); if (tb.matches(":popover-open")) tb.hidePopover(); }   // no toasts over a modal: they wait until it closes
  /* v4.2: tables in dialogs scroll in their own named region, never the dialog sideways */
  m.querySelectorAll("table").forEach(t => { if (!t.closest(".tablewrap")){ const w = document.createElement("div"); w.className = "tablewrap"; t.before(w); w.append(t); } });
  nameTables(m);
  const f = m.querySelector("[autofocus],input:not([type=checkbox]):not([type=file]):not([disabled]),select:not([disabled]),textarea") || m.querySelector("button"); if (f) f.focus(); }
function closeModal(){ const m = DLG(); if (m.open) m.close(); }
function nameTables(root){ root.querySelectorAll(".tablewrap").forEach((w, i) => { const h = w.closest(".card, dialog")?.querySelector("h1, h2, h3");
    w.setAttribute("role", "region"); w.setAttribute("tabindex", "0"); w.setAttribute("aria-label", (h ? h.textContent.trim() : "Table " + (i + 1)) + " (table)"); }); }
/* the close event is queued: if another dialog was opened in the meantime (close, then open at once), leave it alone */
function afterClose(){ const m = DLG(); if (m.open) return;
  /* v4.1: keep the content while the exit animation plays, then clear it (unless a new dialog opened meanwhile) */
  setTimeout(() => { if (!m.open) m.replaceChildren(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200); dirty = false; const tb = $("toasts"); if (tb.children.length && !tb.matches(":popover-open")) tb.showPopover();
  // the browser returns focus to the invoker; if a re-render removed it, land on the page heading instead of <body>
  if (!document.activeElement || document.activeElement === document.body){ const h = $("pageTitle"); h.setAttribute("tabindex", "-1"); h.focus(); } }
function askDiscard(){ if ($("discardbar")) { $("discardbar").querySelector("button").focus(); return; }
  // appended after the footer so no existing button moves under the pointer; the message is read with the focused button
  const b = document.createElement("div"); b.id = "discardbar"; b.className = "note warn";
  b.innerHTML = `<span id="discard-msg">You have unsaved changes.</span> <button type="button" class="btn danger" data-action="forceClose" aria-describedby="discard-msg">Discard</button> <button type="button" class="btn" data-action="keepEditing">Keep editing</button>`;
  DLG().appendChild(b); b.querySelector("button").focus(); }
function tryClose(){ if (!dirty) return closeModal(); askDiscard(); }
DLG().addEventListener("cancel", e => { if (dirty){ e.preventDefault(); askDiscard(); } });   // Esc, back gesture and click-outside all arrive here
DLG().addEventListener("close", afterClose);
DLG().addEventListener("input", () => { dirty = true; });
if (!("closedBy" in HTMLDialogElement.prototype)){   // Safari: add click-outside; test the pointer position, press and release both outside
  const outside = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  let pressedOutside = false; DLG().addEventListener("pointerdown", e => { pressedOutside = outside(e, DLG()); });
  DLG().addEventListener("pointerup", e => { if (pressedOutside && outside(e, DLG())) tryClose(); }); }

/* Toasts (modern-web-guidance: persistent-toast-notifications): one named region in the top layer (popover="manual"),
   announced once via ariaNotify() or a pre-existing live region, a real Close button, and no auto-dismiss while focus is inside. */
function announce(text){ if (typeof document.ariaNotify === "function") document.ariaNotify(text); else { const r = $("announce"); r.textContent = ""; setTimeout(() => { r.textContent = text; }, 50); } }
function toast(t, m, kind, action){ const box = $("toasts"), el = document.createElement("div"); el.className = "toast " + (kind || "");
  el.innerHTML = `<div><b>${esc(t)}</b> ${esc(m)}</div><div class="tact">${action ? `<button type="button" class="btn small" data-undo="1">${esc(action.label)}</button>` : ""}<button type="button" class="tclose" aria-label="Close notification">×</button></div>`;
  box.appendChild(el); if (!box.matches(":popover-open") && !DLG().open) box.showPopover();
  announce(`${t}. ${m}${action ? " Actions available." : ""}`);
  let timer = null; const kill = () => { const wasFocused = el.contains(document.activeElement);
      /* v4.1: fade out before removal (skipped with Reduce Motion) */
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && el.animate && el.isConnected){ el.style.pointerEvents = "none";
        el.animate([{opacity:1}, {opacity:0, transform:"translateY(8px) scale(.98)"}], {duration:180, easing:"ease-in", fill:"forwards"}).finished.then(() => { el.remove(); if (!box.children.length && box.matches(":popover-open")) box.hidePopover(); }, () => el.remove());
        if (wasFocused){ const next = [...box.querySelectorAll(".tclose")].find(b => !el.contains(b)); if (next) next.focus(); else { const h = $("pageTitle"); h.setAttribute("tabindex", "-1"); h.focus(); } }
        return; }
      el.remove();
      if (!box.children.length) box.hidePopover();
      if (wasFocused){ const next = box.querySelector(".tclose"); if (next) next.focus(); else { const h = $("pageTitle"); h.setAttribute("tabindex", "-1"); h.focus(); } } },
    arm = () => { clearTimeout(timer); timer = setTimeout(() => { if (!el.contains(document.activeElement)) kill(); }, action ? 15000 : 8000); };
  el.querySelector(".tclose").onclick = kill; el.addEventListener("focusin", () => clearTimeout(timer)); el.addEventListener("focusout", arm);
  if (action) el.querySelector("[data-undo]").onclick = () => { action.run(); kill(); }; arm(); }
const foot = (label, action, cls = "btn primary") => `<div class="err" id="err" role="alert" aria-live="assertive"></div><div class="foot"><button type="button" class="btn" data-action="close">${label ? "Cancel" : "Close"}</button>${label ? `<button type="button" class="${cls}" data-action="${action}">${label}</button>` : ""}</div>`;
/* v4.6 taste: one filled button marks the main action of a view (the first one); errors sit under the field they name */
const oneFilled = root => [...root.querySelectorAll(".btn.primary")].slice(1).forEach(b => b.classList.remove("primary"));
const clearFieldErrors = () => { document.querySelectorAll(".ferr").forEach(x => x.remove()); document.querySelectorAll('[aria-invalid="true"]').forEach(x => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); }); };
const fieldFor = m => { const d = DLG(); if (!d || !d.open) return null; const msg = m.toLowerCase(), head = msg.split(":")[0];
  for (const l of d.querySelectorAll("label[for]")){ const f = $(l.htmlFor); if (!f || f.type === "checkbox" || f.type === "hidden" || f.disabled) continue;
    const t = l.textContent.replace(/\(.*?\)/g, "").trim().toLowerCase(); if (t.length < 4) continue;
    if (msg.startsWith(t) || head === t || (t.length >= 6 && msg.includes(t))) return f; } return null; };
const fail = m => { if (m === "x") return; clearFieldErrors(); const e = $("err"), f = fieldFor(m);
  if (f){ const id = "ferr-" + f.id, p = document.createElement("p"); p.className = "ferr"; p.id = id; p.textContent = m; (f.closest(".chips,.chipwrap") || f).after(p);
    f.setAttribute("aria-invalid", "true"); f.setAttribute("aria-describedby", id); f.focus({preventScroll:true}); f.scrollIntoView({block:"nearest"});
    if (e) e.textContent = "1 field to fix."; }
  else if (e){ e.textContent = m; e.scrollIntoView({block:"nearest"}); } };
document.addEventListener("input", ev => { if (ev.target.getAttribute && ev.target.getAttribute("aria-invalid") === "true"){ ev.target.removeAttribute("aria-invalid"); const p = $("ferr-" + ev.target.id); if (p) p.remove(); } });
/* the production app's actions return a Promise (one database call); the prototype's return at once. Same handling either way. */
const ok = (res, after) => { if (res && typeof res.then === "function"){ const btns = [...document.querySelectorAll("#modal .foot .btn")]; btns.forEach(b => b.disabled = true);
    return res.then(r => ok(r, after), e => { fail("Couldn't save: " + (e && e.message || "no connection") + ". Try again."); return false; }).finally(() => btns.forEach(b => b.disabled = false)); }
  if (typeof res === "string"){ fail(res); return false; } closeModal(); if (after) after(res); render(); return true; };
const val = id => ($(id) ? $(id).value : "").trim();
const opt = (arr, sel, blank) => (blank ? `<option value="">${esc(blank)}</option>` : "") + arr.map(v => Array.isArray(v) ? `<option value="${esc(v[0])}" ${v[0] === sel ? "selected" : ""}>${esc(v[1])}</option>` : `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(v)}</option>`).join("");
const TR_LAB = {"Porter":"Porter booking ID","Rapido":"Rapido booking ID","Own vehicle":"Vehicle number","Transporter / courier":"LR / AWB number","Retailer pickup":"Vehicle (optional)"};
const dayOpts = (from, to, sel) => { const a = []; for (let d = from; d >= to; d--) a.push([String(d), `${d === 0 ? "Today" : d === -1 ? "Yesterday" : -d + " days ago"} (${fmtD(d)})`]); return opt(a, String(sel)); };

/* ---------- spec picker (starts empty: no pre-filled spec) ---------- */
function specPicker(p, mid){ const models = S.models.filter(m => m.active);
  return `<div class="row"><div><label for="${p}-m">Model</label><select id="${p}-m" data-spec="${p}">${opt(models.map(m => [m.id, m.name]), mid || "", "Choose model")}</select></div><div><label for="${p}-c">Colour</label><select id="${p}-c" data-spec="${p}"></select></div></div>
  <div class="row3"><div><label for="${p}-g">Gear</label><select id="${p}-g" data-spec="${p}"></select></div><div><label for="${p}-s">Gear speed</label><select id="${p}-s" data-spec="${p}"></select></div><div><label for="${p}-mo">Motor</label><select id="${p}-mo" data-spec="${p}"></select></div></div>`; }
function fillSpec(p, changed){
  const mid = $(p + "-m").value, c = $(p + "-c"), g = $(p + "-g"), s = $(p + "-s"), mo = $(p + "-mo");
  if (!mid){ [c, g, s, mo].forEach(x => { x.innerHTML = '<option value="">-</option>'; x.disabled = true; }); if ($(p + "-info")) $(p + "-info").replaceChildren(); return; }
  const m = M(mid); [c, g, s, mo].forEach(x => x.disabled = false);
  if (!changed || changed === "m"){ c.innerHTML = opt(m.colours.filter(k => k.active).map(k => k.name), c.value, "Choose colour"); g.innerHTML = opt([...new Set(m.specs.map(x => x[0]))]); }
  if (!changed || changed === "m" || changed === "g"){ const sp = [...new Set(m.specs.filter(x => x[0] === g.value).map(x => x[1]))]; s.innerHTML = opt(sp); s.disabled = sp.length === 1 && sp[0] === "N/A"; }
  if (changed !== "mo") mo.innerHTML = opt([...new Set(m.specs.filter(x => x[0] === g.value && x[1] === s.value).map(x => x[2]))]);
  if ($(p + "-info")) specInfo(p); }
const readSpec = p => ({mid:$(p + "-m").value, colour:$(p + "-c").value, g:$(p + "-g").value, s:$(p + "-s").value, m:$(p + "-mo").value});
const specReady = x => x.mid && x.colour && x.g && x.s && x.m;
function specInfo(p){ const x = readSpec(p); if (!specReady(x)){ $(p + "-info").replaceChildren(); return; }
  const free = freeOf(x).length, alts = M(x.mid).colours.filter(c => c.active && c.name !== x.colour).map(c => ({c:c.name, n:freeOf({...x, colour:c.name}).length})).filter(a => a.n);
  $(p + "-info").innerHTML = `<div class="note ${free ? "good" : "warn"}">Ready and free for this exact spec: <b>${free}</b>.${!free && alts.length ? ` Other colours free: ${alts.map(a => esc(a.c) + " " + a.n).join(", ")}.` : ""}</div>`; }

/* ---------- photos: compress first, then check (fixes ops: >5 MB rejected) ---------- */
let draftPhotos = [];
async function compress(file){ const bmp = await createImageBitmap(file), scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  let q = .8, url = c.toDataURL("image/jpeg", q); while (url.length * .75 > 320 * 1024 && q > .4){ q -= .1; url = c.toDataURL("image/jpeg", q); }
  return {name:file.name, src:url, kb:Math.round(url.length * .75 / 1024), origKb:Math.round(file.size / 1024)}; }
const photoField = () => `<div><label for="ph-in">Handover photos (1-5; taken on the phone are fine: they are shrunk to about 300 KB)</label><input id="ph-in" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple>
  <div class="thumbs big" id="ph-th"></div><div class="small muted" id="ph-info">No photos yet.</div><div id="ph-why" style="margin-top:6px"><label for="ph-r">No photo? Say why</label><input id="ph-r" maxlength="120" placeholder="e.g. Phone camera broken; retailer signed dispatch note"></div></div>`;
async function onPhotos(input){ const files = [...input.files]; input.value = "";
  if (draftPhotos.length + files.length > 5) return fail(`Up to 5 photos per delivery; you have ${draftPhotos.length}.`);
  for (const f of files){ if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return fail(`${f.name}: only JPG, PNG or WebP.`); if (f.size > 25 * 1024 * 1024) return fail(`${f.name} is over 25 MB.`); }
  $("err").textContent = ""; $("ph-info").textContent = "Shrinking…";
  for (const f of files){ try { draftPhotos.push(await compress(f)); } catch(e){ return fail(`Couldn't read ${f.name}.`); } } drawThumbs(); }
function drawThumbs(){ $("ph-th").innerHTML = draftPhotos.map((p, i) => `<figure><img src="${p.src}" alt="Photo ${i + 1}"><figcaption>${p.origKb ? p.origKb + " → " : ""}${p.kb} KB <button type="button" class="linkbtn" data-action="rmPhoto" data-i="${i}">remove</button></figcaption></figure>`).join("");
  $("ph-info").textContent = `${draftPhotos.length} of 5 photos.`; $("ph-why").style.display = draftPhotos.length ? "none" : ""; }
const readHandover = () => ({day:parseInt(val("ho-d"), 10), photos:draftPhotos.slice(), noPhotoReason:val("ph-r"), lateReason:val("ho-lr")});
const handoverFields = () => `<div class="row"><div><label for="ho-d">Handed over on</label><select id="ho-d">${dayOpts(0, -7, 0)}</select></div><div><label for="ho-lr">Reason if more than 3 days ago</label><input id="ho-lr" maxlength="120"></div></div>${photoField()}`;

function orderMenuItems(o){ const oid = o.id, anySent = o.lines.some(l => committedOf(l).length);
  return [[live(o) || o.approval === "Pending", "editOrderModal", "Edit quantities", "editOrder"], [live(o) || o.approval === "Pending", "dateModal", "Change delivery date", "editOrder"], [live(o) && anySent && o.lines.some(l => needOf(l)), "shortModal", "Short-close the rest", "shortClose"],
      [!anySent && ["Open","Waiting for approval"].includes(o.status), "cancelModal", "Cancel order", "cancelOrder"], [live(o) && o.lines.some(l => resOf(l).length), "moveModal", "Move reserved cycles to another order", "reprioritise"],
      [o.status === "Closed", "reopenModal", "Reopen (dispute or correction)", "reopen"], [o.manualOpen, "closeAgain", "Close again", "reopen"]].filter(x => x[0] && can(x[3]) && (owns(o.rid) || !["editOrder","cancelOrder"].includes(x[3]))); }
/* ---------- modals ---------- */
const MOD = {
  unit(sn){ const u = U(sn), l = u.lineId ? L(u.lineId) : null;
    openModal(`<h2 class="uid">${esc(u.serial)}</h2><p>${esc(specTxt(u))} · ${unitPill(u)} ${aging(u) !== null ? agePill(aging(u), retOfUnit(u)) : ""}</p>
    <p class="small muted">${l ? `Order ${O(l.oid).no} · ${esc(Rt(O(l.oid).rid).name)}` : "Not linked to an order"}${u.price ? ` · price locked ${rs(u.price)}` : ""}${u.soldDay != null && ["sold","paid"].includes(u.status) ? ` · sold ${fmtD(u.soldDay)} (${esc((u.saleHow || "").toLowerCase())})` : ""}${u.status === "sold" ? ` · due ${fmtD(u.due)}${lateDays(u) ? ` (${lateDays(u)} d late)` : ""} · unpaid ${rs(unpaidOf(u))}` : ""} · ${esc(u.grn || "-")}${u.bay ? " · bay " + esc(u.bay) : ""}</p>
    <ul class="timeline">${u.events.toSorted((a, b) => a.day - b.day || a.seq - b.seq).map(e => `<li><span class="d">${fmtD(e.day)} · ${esc(e.by || "")}</span>${esc(e.text)}</li>`).join("")}</ul>
    <div class="actions">${["ready","reserved"].includes(u.status) ? btn("correctUnit","correctModal","Correct spec / serial",`data-sn="${esc(sn)}"`) : ""}${["ready","reserved","hold","damaged"].includes(u.status) ? btn("holdUnit","holdModal","Change status",`data-sn="${esc(sn)}"`) : ""}${u.status === "sold" && !(u.allocated > 0) ? btn("undoSale","undoSaleModal","Undo sale (customer returned it)",`data-sn="${esc(sn)}"`) : ""}</div>${foot(null)}`); },
  correct(sn){ const u = U(sn); ctx.sn = sn; openModal(`<h2>Correct ${esc(sn)}</h2><div class="form">${specPicker("cu", u.mid)}<div><label for="cu-sn">Serial</label><input id="cu-sn" autocapitalize="characters" autocomplete="off" value="${esc(sn)}"></div><div><label for="cu-r">Reason (required)</label><input id="cu-r" maxlength="120" placeholder="e.g. Logged as Grey, frame is Red"></div><div class="note small">Only Ready or Reserved cycles can be corrected. If the spec changes, a reservation is released and re-matched.</div></div>${foot("Save correction","doCorrect")}`);
    fillSpec("cu"); $("cu-c").value = u.colour; $("cu-g").value = u.g; fillSpec("cu", "g"); $("cu-s").value = u.s; fillSpec("cu", "s"); $("cu-mo").value = u.m; },
  hold(sn){ const u = U(sn); ctx.sn = sn; const opts = [["ready","Back to Ready"],["hold","On hold (e.g. missing part)"],["damaged","Damaged"]].concat(can("writeOff") ? [["lost","Lost (write off)"],["scrapped","Scrapped (write off)"]] : []).filter(o => o[0] !== u.status);
    openModal(`<h2>Change status: ${esc(sn)}</h2><div class="form"><div><label for="hd-t">New status</label><select id="hd-t">${opt(opts, "", "Choose")}</select></div><div><label for="hd-r">Reason (required)</label><input id="hd-r" maxlength="120"></div><div class="note small">On hold and damaged cycles are never matched to orders. Lost and scrapped are write-offs (Admin only).</div></div>${foot("Save","doHold")}`); },
  inspect(sn){ const u = U(sn), rt = S.returns.findLast(r => r.sn === sn); ctx.sn = sn;
    openModal(`<h2>Inspect ${esc(sn)}</h2><p class="small">${esc(specTxt(u))}${rt ? ` · returned by ${esc(Rt(rt.rid).name)}: ${esc(rt.reason)}${rt.note ? " (" + esc(rt.note) + ")" : ""}` : ""}</p><div class="form"><div><label for="in-n">Inspection note (required if damaged)</label><input id="in-n" maxlength="140" placeholder="e.g. Rear fender scratched; motor OK"></div></div>
    <div class="err" id="err" role="alert"></div><div class="foot"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" class="btn danger" data-action="doInspect" data-pass="0">Mark damaged</button><button type="button" class="btn primary" data-action="doInspect" data-pass="1">Passed: back to Ready</button></div>`); },
  addUnits(){ ctx.check = null; openModal(`<h2>Add ready cycles</h2><div class="form">${specPicker("au")}<div id="au-info"></div>
    <div class="row"><div><label for="au-grn">GRN / receipt no. (required)</label><input id="au-grn" maxlength="20" placeholder="e.g. GRN-1042"></div><div><label for="au-bay">Bay / rack (optional)</label><input id="au-bay" maxlength="8" placeholder="e.g. B-04"></div></div>
    <div><label for="au-sn">Serials: scan or type, one per line</label><textarea id="au-sn" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="EVK26H0201"></textarea><div class="small muted" id="au-cnt">0 serials</div></div><div id="au-res"></div></div>
    <div class="err" id="err" role="alert"></div><div class="foot"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" class="btn primary" data-action="checkUnits" id="au-go">Check</button></div>`); fillSpec("au"); },
  newOrder(){ ctx.lines = []; ctx.autoAdded = null; const rets = S.retailers.filter(r => r.active);
    openModal(`<h2>New order</h2><div class="form"><div class="row"><div><label for="no-r">Retailer</label><select id="no-r">${opt(rets.map(r => [r.id, r.name + " · " + r.city]), "", "Choose retailer")}</select></div>
    <div><label for="no-d">Aligned delivery date</label><input id="no-d" type="date" min="${isoD(0)}" max="${isoD(90)}" value="${isoD(7)}"></div></div><div id="no-ctx"></div>
    <fieldset class="addbox"><legend>Add cycles</legend>${specPicker("nl")}
    <div id="nl-grid" class="cgrid" aria-live="polite"><p class="muted small">Choose a model to enter quantities for each colour.</p></div>
    <div class="actions"><button type="button" class="btn" data-action="addLine" id="nl-add" disabled>${ICON.plus}Add to order</button><span class="small muted" id="nl-sum"></span></div></fieldset>
    <h3 style="margin:12px 0 4px">In this order</h3><div id="no-lines"></div></div>${foot("Save order","doNewOrder")}`, true); fillSpec("nl"); $("nl-c").closest("div").hidden = true; drawDraft(); },
  approve(oid){ const o = O(oid), c = OPS.approvalContext(o); ctx.id = oid;
    openModal(`<h2>Approve ${o.no}: ${esc(c.r.name)}</h2>
    <div class="explain"><div class="box"><div class="muted small">Class</div><div>${clsBadge(c.r)}</div><div class="small muted">${esc(c.cls.pay)}</div></div><div class="box"><div class="muted small">Overdue now</div><div class="big ${c.overdue ? "down" : ""}">${lakh(c.overdue)}</div><div class="small muted">worst ${c.worst} d late</div></div>
      <div class="box"><div class="muted small">Unsold in store 15+ d</div><div class="big">${c.aging15}</div><div class="small muted">${heldAt(c.r.id).length} in store · ${heldAt(c.r.id).filter(overHold).length} past period</div></div><div class="box"><div class="muted small">Credit used after this</div><div class="big ${c.overLimit ? "down" : ""}">${Math.round(c.exp / c.r.limit * 100)}%</div><div class="small muted">${lakh(c.exp)} of ${lakh(c.r.limit)}</div></div></div>
    <p class="small">Delivery ${fmtD(o.date)} · created by ${esc(o.createdBy)} · this order ≈ ${lakh(c.val)}</p>
    <table><thead><tr><th>Line</th><th class="n">Requested</th><th class="n">Free now</th><th class="n">Approve</th></tr></thead><tbody>${o.lines.map((l, i) => `<tr><td>${specCell(l)}</td><td class="n">${l.qty}</td><td class="n">${freeOf(l).length}</td><td class="n"><label class="sr" for="ap-${i}">Approve qty line ${i + 1}</label><input id="ap-${i}" data-appr="${i}" inputmode="numeric" class="qty" value="${l.qty}"></td></tr>`).join("")}</tbody></table>
    ${c.worst > S.settings.auto.maxLate || c.overLimit ? `<div class="note warn" style="margin-top:10px"><b>A note is needed to approve:</b> ${[c.worst > S.settings.auto.maxLate ? `a payment is ${c.worst} days late` : "", c.overLimit ? "this order takes the retailer over its credit limit" : ""].filter(Boolean).join(" and ")}.</div>` : ""}
    <div class="form" style="margin-top:10px"><div><label for="ap-n">Approval note ${c.worst > S.settings.auto.maxLate || c.overLimit ? "<b>(required)</b>" : "(optional)"}</label><input id="ap-n" maxlength="140" placeholder="${c.worst > S.settings.auto.maxLate || c.overLimit ? "e.g. Owner promised to clear ₹1 L by Friday" : ""}"></div>
    <div><label for="ap-rj">Or reject: reason Sales can pass on</label><input id="ap-rj" maxlength="140" placeholder="e.g. Clear ₹2 L overdue first; we'll ship once paid"></div></div>
    <div class="err" id="err" role="alert"></div><div class="foot"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" class="btn danger" data-action="doReject">Reject</button><button type="button" class="btn primary" data-action="doApprove">Approve</button></div>`, true); },
  alt(lid){ const l = L(lid), o = O(l.oid), alts = altOptions(l); ctx.id = lid;
    openModal(`<h2>Other colour: ${o.no}</h2><div class="form"><div class="note warn">${esc(Rt(o.rid).name)} ordered <b>${l.qty} × ${esc(M(l.mid).name)} ${esc(l.colour)}</b>; ${gapOf(l)} missing. Ask the retailer first.</div>
    <div class="row"><div><label for="al-c">Colour they agreed to</label><select id="al-c">${opt(alts.map(a => [a.c, `${a.c} · ${a.n} free`]), "", "Choose (not pre-selected)")}</select></div><div><label for="al-q">How many</label><input id="al-q" inputmode="numeric"></div></div>
    <div class="row"><div><label for="al-w">Who at the retailer agreed</label><input id="al-w" maxlength="60" placeholder="e.g. Senthil M (owner)"></div><div><label for="al-ch">How</label><select id="al-ch">${opt(["Phone call","WhatsApp","In person","Email"], "", "Choose")}</select></div></div></div>${foot("Save switch","doAlt")}`); },
  orderMenu(oid){ const o = O(oid); ctx.id = oid; const items = orderMenuItems(o);
    
    openModal(`<h2>${o.no} · ${esc(Rt(o.rid).name)}</h2>${o.dateHistory.length ? `<p class="small muted">Date changes: ${o.dateHistory.map(h => `${fmtD(h.from)} → ${fmtD(h.to)} (${esc(h.reason)}, ${esc(h.by)})`).join("; ")}</p>` : ""}${o.approvedBy ? `<p class="small muted">Approved by ${esc(o.approvedBy)}${o.approvalNote ? ": " + esc(o.approvalNote) : ""}</p>` : ""}
    <div class="menu">${items.map(x => `<button type="button" class="btn ${x[1] === "cancelModal" ? "danger" : ""}" data-action="${x[1]}" data-id="${oid}">${x[2]}</button>`).join("") || '<p class="muted">No actions available for your role.</p>'}</div>${foot(null)}`); },
  editOrder(oid){ const o = O(oid); ctx.id = oid; openModal(`<h2>Edit quantities: ${o.no}</h2><table><thead><tr><th>Line</th><th class="n">Now</th><th class="n">New</th></tr></thead><tbody>${o.lines.map((l, i) => `<tr><td>${specCell(l)}</td><td class="n">${l.qty}</td><td class="n"><label class="sr" for="eq-${i}">New qty</label><input id="eq-${i}" class="qty" inputmode="numeric" value="${l.qty}"></td></tr>`).join("")}</tbody></table>
    <div class="form"><div><label for="eq-r">Reason (required)</label><input id="eq-r" maxlength="120"></div><div class="note small">Raising a quantity sends the order back for approval. Lowering it releases reserved cycles.</div></div>${foot("Save","doEditQty")}`); },
  date(oid){ const o = O(oid); ctx.id = oid; openModal(`<h2>Delivery date: ${o.no}</h2><div class="form"><div><label for="dt-d">New date</label><input id="dt-d" type="date" min="${isoD(0)}" max="${isoD(90)}" value="${isoD(Math.max(0, o.date))}"></div><div><label for="dt-r">Reason (required; Sales will see it)</label><input id="dt-r" maxlength="120"></div></div>${foot("Save date","doDate")}`); },
  short(oid){ ctx.id = oid; openModal(`<h2>Short-close ${O(oid).no}</h2><p class="small">The cycles not yet sent are dropped; reserved ones go back to Ready. The order closes once everything sent is paid.</p><div class="form"><div><label for="sc-r">Reason (required)</label><input id="sc-r" maxlength="120" placeholder="e.g. Retailer doesn't want the remaining 2"></div></div>${foot("Short-close","doShort","btn danger")}`); },
  cancel(oid){ ctx.id = oid; openModal(`<h2>Cancel ${O(oid).no}?</h2><p class="small">Reserved cycles go back to Ready and may be matched to other orders. You can undo for 10 seconds.</p><div class="form"><div><label for="cn-r">Reason (required)</label><input id="cn-r" maxlength="120" placeholder="e.g. Retailer changed their mind"></div></div>${foot("Cancel order","doCancel","btn danger")}`); },
  reopen(oid){ ctx.id = oid; openModal(`<h2>Reopen ${O(oid).no}</h2><div class="form"><div><label for="ro-r">Reason (required)</label><input id="ro-r" maxlength="120" placeholder="e.g. Retailer disputes invoice INV/26-27/2118"></div></div>${foot("Reopen","doReopen")}`); },
  move(oid){ const o = O(oid); ctx.id = oid; const from = o.lines.filter(l => resOf(l).length); const opts = [];
    from.forEach(a => linesOf((x, l) => live(x) && l.id !== a.id && sameSpec(l, a) && gapOf(l) > 0).forEach(b => opts.push([a.id + ">" + b.id, `${M(a.mid).name} ${a.colour}: to ${O(b.oid).no} ${Rt(O(b.oid).rid).name} (due ${fmtD(O(b.oid).date)}, missing ${gapOf(b)})`])));
    openModal(`<h2>Move reserved cycles from ${o.no}</h2>${opts.length ? `<div class="form"><div><label for="mv-t">Move to</label><select id="mv-t">${opt(opts, "", "Choose order")}</select></div><div class="row"><div><label for="mv-n">How many</label><input id="mv-n" inputmode="numeric"></div><div><label for="mv-r">Reason (required; ${esc(userName(Rt(o.rid).sales))} is notified)</label><input id="mv-r" maxlength="120"></div></div></div>${foot("Move","doMove")}` : `<p class="muted">No other order is missing this spec.</p>${foot(null)}`}`); },
  dispatch(oid){ const o = O(oid); ctx.id = oid; ctx.scanned = new Set(); draftPhotos = []; const lt = lastTransport(o.rid), mode = lt ? lt.mode : "Porter";
    const pool = o.lines.flatMap(l => resOf(l).map(u => ({u, l})));
    openModal(`<h2>Dispatch ${o.no} → ${esc(Rt(o.rid).name)}</h2><div class="form">
    <div class="row"><div><label for="dp-inv">Invoice / challan no. (required)</label><input id="dp-inv" maxlength="20" placeholder="e.g. INV/26-27/2140"></div><div><label for="dp-scan">Scan each serial as it is loaded</label><input id="dp-scan" placeholder="scan here" autocomplete="off" autocapitalize="characters" enterkeyhint="next" spellcheck="false"></div></div>
    <div><div class="toolbar"><b id="dp-cnt">0 of ${pool.length} scanned</b><button type="button" class="linkbtn" data-action="tickAll">Tick all without scanning…</button></div>
    <div class="picklist">${pool.map(x => `<label><input type="checkbox" data-pick="${esc(x.u.serial)}"><span><span class="uid">${esc(x.u.serial)}</span> · ${esc(M(x.u.mid).name)} ${esc(x.u.colour)}</span><span class="muted small">bay ${esc(x.u.bay || "-")}</span></label>`).join("")}</div>
    <div id="dp-why" style="display:none;margin-top:6px"><label for="dp-wr">Why weren't they scanned? (required)</label><input id="dp-wr" maxlength="120" placeholder="e.g. Scanner battery dead; checked by hand"></div>
    <div class="small muted" style="margin-top:4px">Scanning a Ready cycle of the same spec swaps it in for one of the reserved ones.</div></div>
    ${lt ? `<div class="note small">Transport pre-filled from the last delivery to ${esc(Rt(o.rid).name)} (${esc(lt.mode)}${lt.mode === "Own vehicle" && lt.ref ? " " + esc(lt.ref) : ""}, paid by ${lt.paidBy === "Us" ? "us" : "the retailer"}). Change anything that is different this time.</div>` : ""}
    <div class="row"><div><label for="tr-m">Transport</label><select id="tr-m">${opt(MODES, mode)}</select></div><div><label for="tr-ref" id="tr-refl">${TR_LAB[mode] || "Booking ID / vehicle no."}</label><input id="tr-ref" maxlength="30" value="${lt && mode === "Own vehicle" ? esc(lt.ref || "") : ""}"></div></div>
    <div class="row"><div><label for="tr-c">Transport cost, ₹ (actual fare; 0 if free)</label><input id="tr-c" inputmode="decimal" value="${mode === "Retailer pickup" ? "0" : ""}" placeholder="${lt && mode !== "Retailer pickup" ? "last time " + rs(lt.cost) : ""}"></div><div><label for="tr-p">Paid by</label><select id="tr-p"><option value="Us">Us (usual)</option><option value="Retailer" ${lt && lt.paidBy === "Retailer" ? "selected" : ""}>Retailer (exception)</option></select></div></div>
    <div class="row"><div><label for="tr-n">Note (required if the retailer paid)</label><input id="tr-n" maxlength="120" value="${lt && lt.paidBy === "Retailer" ? esc(lt.note || "") : ""}"></div><div style="align-self:end"><label class="check"><input type="checkbox" id="tr-sh"> Shared trip: one vehicle for several drops (enter only this drop's share)</label></div></div>
    <label class="check"><input type="checkbox" id="dp-ho"> Already handed over (driver delivered with you)</label><div id="dp-hof" style="display:none">${handoverFields()}</div>
    </div>${foot("Dispatch","doDispatch")}`, true); },
  handover(did){ ctx.id = did; draftPhotos = []; const d = D(did); openModal(`<h2>Confirm handover: ${d.no} → ${esc(Rt(d.rid).name)}</h2><p class="small">${d.uids.length} cycles · invoice ${esc(d.invoiceNo)} · sent ${fmtD(d.dispatchDay)}. From the handover date the cycles sit in the store on consignment (holding period ${holdOf(d.rid)} days). Nothing is owed until a cycle sells.</p><div class="form">${handoverFields()}</div>${foot("Confirm handover","doHandover")}`); },
  failH(did){ ctx.id = did; const d = D(did); openModal(`<h2>Handover failed: ${d.no}</h2><div class="form"><div class="row"><div><label for="fh-rs">What happened? (required)</label><select id="fh-rs">${opt(["Retailer not available","Shop closed","Retailer refused delivery","Vehicle problem","Wrong address","Other"], "", "Choose")}</select></div><div><label for="fh-r">Details (optional)</label><input id="fh-r" maxlength="120" placeholder="e.g. Owner away until 4 pm"></div></div>
    <div><label for="fh-d">Re-attempt on (optional, updates the delivery date)</label><input id="fh-d" type="date" min="${isoD(0)}" max="${isoD(90)}"></div><div class="note small">The cycles come back to the warehouse, still reserved for ${O(d.oid).no}. Sales is notified.</div></div>${foot("Mark failed","doFail","btn danger")}`); },
  swap(did){ const d = D(did); ctx.id = did; openModal(`<h2>Swap a serial on ${d.no}</h2><p class="small">Use when a different cycle was actually handed over than the one recorded.</p><div class="form"><div class="row"><div><label for="sw-o">Recorded serial</label><select id="sw-o">${opt(d.uids.filter(sn => U(sn).deliveryId === d.id), "", "Choose")}</select></div><div><label for="sw-n">Serial actually delivered</label><input id="sw-n" maxlength="20" autocapitalize="characters" autocomplete="off"></div></div><div><label for="sw-r">Reason (required)</label><input id="sw-r" maxlength="120"></div></div>${foot("Swap","doSwap")}`); },
  voidD(did){ ctx.id = did; openModal(`<h2>Void ${D(did).no}?</h2><p class="small">Only for a delivery saved by mistake. Its cycles go back to Reserved. Not allowed once any of them is recorded as sold.</p><div class="form"><div><label for="vd-r">Reason (required)</label><input id="vd-r" maxlength="120"></div></div>${foot("Void delivery","doVoid","btn danger")}`); },
  ret(sn, preset){ const u = U(sn), l = L(u.lineId), o = O(l.oid); ctx.sn = sn; ctx.preset = preset || null; const days = aging(u), limit = holdOf(o.rid);
    openModal(`<h2>Return ${esc(sn)}</h2><div class="form"><div class="note">${esc(specTxt(u))} · unsold at ${esc(Rt(o.rid).name)} for ${days} days (holding period ${limit} d) · ${o.no} · value ${rs(u.price)}</div>
    ${days > limit && !can("approveReturn") ? `<div class="note warn small">Past the holding period: this will be sent to Admin / Sales Head for approval.</div>` : ""}
    ${preset ? `<div class="note small">Moving to <b>${esc(preset.to)}</b> for ${esc(preset.ono)}: after a quick inspection it goes back to stock and is matched to the order first in line for this model, which is ${esc(preset.ono)}.</div>` : ""}
    <div class="row"><div><label for="rt-r">Reason</label><select id="rt-r">${opt(RETURN_REASONS, preset ? "Moving to another retailer" : "", "Choose")}</select></div><div><label for="rt-cn">Return challan / credit note no. (required)</label><input id="rt-cn" maxlength="20" placeholder="e.g. RC/26-27/042"></div></div>
    <div><label for="rt-n">Note (optional)</label><input id="rt-n" maxlength="140" placeholder="e.g. Picked up by Porter PTR-CRN551203" value="${preset ? esc(`For ${preset.ono} (${preset.to})`) : ""}"></div>
    <label class="check"><input type="checkbox" id="rt-rep"> Retailer still wants a replacement (keep the order quantity)</label>
    <div class="note small">The cycle goes to <b>Inspection</b>, never straight back on sale.</div></div>${foot("Take back","doReturn")}`); },
  receipt(rid){ const r = Rt(rid); ctx.rid = rid;
    const lines = retLines(rid).filter(l => balOf(l) > 0).sort((a, b) => Math.min(...delivOf(a).filter(u => unpaidOf(u) > 0).map(u => u.due)) - Math.min(...delivOf(b).filter(u => unpaidOf(u) > 0).map(u => u.due)));
    openModal(`<h2>Record receipt: ${esc(r.name)}</h2><p class="small">Owed ${rs(retBal(rid))} · overdue ${rs(overdueAmt(rid))} · existing credit ${rs(Math.max(0, unappliedOf(rid)))}</p><div class="form">
    <div class="row3"><div><label for="rc-a">Amount received (₹)</label><input id="rc-a" inputmode="decimal" placeholder="e.g. 125000.00"></div><div><label for="rc-m">Mode</label><select id="rc-m">${opt(["NEFT / RTGS","UPI","Cheque","Cash"], "NEFT / RTGS")}</select></div><div><label for="rc-vd">Value date</label><input id="rc-vd" type="date" max="${isoD(0)}" min="${isoD(-60)}" value="${isoD(0)}"></div></div>
    <div class="row3"><div><label for="rc-r" id="rc-rl">Reference (UTR / UPI / cheque no. / cash receipt no.)</label><input id="rc-r" maxlength="30"></div><div><label for="rc-b">Into bank</label><select id="rc-b">${opt(BANKS, (S.receipts.filter(x => x.rid === rid && x.bank).sort((a, b) => b.valueDay - a.valueDay)[0] || {bank:BANKS[0]}).bank)}</select></div><div></div></div>
    <div class="row3"><div><label for="rc-t">TDS deducted (₹)</label><input id="rc-t" inputmode="decimal" value="0"></div><div><label for="rc-d">Discount / scheme (₹)</label><input id="rc-d" inputmode="decimal" value="0"></div><div><label for="rc-dr">Discount reason</label><input id="rc-dr" maxlength="80"></div></div>
    <div><div class="toolbar"><b>Split across orders (oldest due first)</b><button type="button" class="linkbtn" data-action="autoSplit">Re-split automatically</button></div>
    <table><thead><tr><th>Order line</th><th class="n">Owed</th><th class="n">Apply</th></tr></thead><tbody>${lines.map(l => `<tr><td class="small">${O(l.oid).no} · ${esc(M(l.mid).name)} ${esc(l.colour)}<div class="muted">${PAYP(payBadge(l))}</div></td><td class="n">${rs(balOf(l))}</td><td class="n"><label class="sr" for="al-${l.id}">Apply</label><input id="al-${l.id}" class="qty wide" data-alloc="${l.id}" inputmode="decimal" value="0"></td></tr>`).join("") || '<tr><td colspan="3" class="muted">Nothing owed: the whole amount becomes advance credit.</td></tr>'}</tbody></table>
    <div class="small" id="rc-sum" aria-live="polite"></div></div></div>${foot("Save receipt","doReceipt")}`, true); },
  statement(rid){ const r = Rt(rid), rows = statementRows(rid);
    openModal(`<h2>Statement: ${esc(r.name)}</h2><p class="small muted">${esc(r.city)} · GSTIN ${esc(r.gstin)} · terms ${r.terms} days</p>${tbl(["Date","Document","Details","#Debit","#Credit","#Balance"], rows.map(x => `<tr><td>${fmtD(x.day)}</td><td class="small">${esc(x.doc)}</td><td class="small">${esc(x.what)}</td><td class="n">${x.debit ? rs(x.debit) : ""}</td><td class="n">${x.credit ? rs(x.credit) : ""}</td><td class="n">${rs(x.bal)}</td></tr>`).join(""), "No entries.")}
    <p class="small">Balance due ${rs(retBal(rid))} · overdue ${rs(overdueAmt(rid))} · unapplied credit ${rs(Math.max(0, unappliedOf(rid)))}</p>
    <div class="actions"><button type="button" class="btn primary" data-action="statementPdf" data-rid="${rid}">Download PDF</button><button type="button" class="btn" data-action="statementCsv" data-rid="${rid}">Download CSV</button></div>${foot(null)}`, true); },
  retailer(id){ const r = id ? Rt(id) : {name:"", city:"", owner:"", wa:"", gstin:"", sales:"", terms:S.settings.defaultTerms || 3, limit:300000, holdDays:S.settings.defaultHold, optIn:false}; ctx.id = id || null;
    openModal(`<h2>${id ? "Edit" : "Add"} retailer</h2><div class="form"><div class="row"><div><label for="rt-nm">Name</label><input id="rt-nm" value="${esc(r.name)}"></div><div><label for="rt-ct">City</label><input id="rt-ct" value="${esc(r.city)}"></div></div>
    <div class="row"><div><label for="rt-ow">Owner / contact</label><input id="rt-ow" value="${esc(r.owner)}"></div><div><label for="rt-gs">GSTIN</label><input id="rt-gs" value="${esc(r.gstin)}" maxlength="15"></div></div>
    <div class="row"><div><label for="rt-wa">WhatsApp</label><input id="rt-wa" value="${esc(r.wa)}"></div><div><label for="rt-so">Sales owner</label><select id="rt-so">${opt(S.users.filter(u => ["sales","saleshead"].includes(u.role) && u.active).map(u => [u.id, u.name]), r.sales, "Choose")}</select></div></div>
    <div class="row"><div><label for="rt-hd">Holding period: days a store may keep an unsold cycle${id ? " · change needs Finance approval" : ""}</label><input id="rt-hd" inputmode="numeric" value="${r.holdDays || S.settings.defaultHold}"></div><div></div></div>
    <div class="row"><div><label for="rt-tm">Payment terms: days to pay after a sale${id ? " · change needs Finance approval" : ""}</label><input id="rt-tm" inputmode="numeric" value="${r.terms}"></div><div><label for="rt-lm">Credit limit (₹) · ${id ? "change needs Finance approval" : "above ₹3 L needs Finance approval"}</label><input id="rt-lm" inputmode="numeric" value="${r.limit}"></div></div>
    <label class="check"><input type="checkbox" id="rt-oi" ${r.optIn ? "checked" : ""}> Retailer has opted in to WhatsApp messages</label></div>${foot("Save retailer","doRetailer")}`, true); },
  user(id){ const u = id ? S.users.find(x => x.id === id) : {name:"", role:""}; ctx.id = id || null;
    openModal(`<h2>${id ? "Edit" : "Add"} user</h2><div class="form"><div><label for="us-n">Name</label><input id="us-n" value="${esc(u.name)}"></div><div><label for="us-r">Role</label><select id="us-r">${opt(Object.entries(ROLES), u.role, "Choose")}</select></div><div class="note small">In the real app each person signs in with their own login; roles are enforced by the database.</div></div>${foot("Save user","doUser")}`); },
  price(mid){ const m = M(mid); ctx.id = mid; openModal(`<h2>Request price change: ${esc(m.name)}</h2><div class="form"><div class="row"><div><label for="pr-p">New unit price (₹), all colours</label><input id="pr-p" inputmode="numeric" placeholder="${m.price}"></div><div><label for="pr-r">Reason (required)</label><input id="pr-r" maxlength="100"></div></div><div class="note small">Current ${rs(m.price)}. Finance must approve before it applies (maker-checker). Cycles already dispatched keep their locked price.</div></div>${foot("Send for approval","doPrice")}`); },
  colour(mid){ ctx.id = mid; openModal(`<h2>Add colour: ${esc(M(mid).name)}</h2><div class="form"><div class="row"><div><label for="cl-n">Colour name</label><input id="cl-n" maxlength="25" placeholder="e.g. Orange"></div><div><label for="cl-h">Swatch</label><input id="cl-h" type="color" value="#e8822e"></div></div></div>${foot("Add colour","doColour")}`); },
  spec(mid){ const m = M(mid); ctx.id = mid; openModal(`<h2>Allowed specs: ${esc(m.name)}</h2><p class="small">Only ticked combinations can be ordered or logged.</p><div class="specgrid">${COMBOS.map(([g, s]) => MOTORS.map(mo => `<label class="check"><input type="checkbox" data-spec-combo="${esc(g)}|${esc(s)}|${esc(mo)}" ${m.specs.some(x => x[0] === g && x[1] === s && x[2] === mo) ? "checked" : ""}> ${g} · ${s} · ${mo}</label>`).join("")).join("")}</div>${foot("Save specs","doSpecs")}`); },
  model(){ openModal(`<h2>Add model</h2><div class="form"><div class="row3"><div><label for="md-n">Name</label><input id="md-n" maxlength="20" placeholder="e.g. E-Mountain"></div><div><label for="md-c">Serial prefix (3 letters)</label><input id="md-c" maxlength="3" placeholder="EVM"></div><div><label for="md-p">Unit price (₹)</label><input id="md-p" inputmode="numeric"></div></div>
    <div class="row"><div><label for="md-cl">First colour</label><input id="md-cl" maxlength="25"></div><div><label for="md-h">Swatch</label><input id="md-h" type="color" value="#2f6fd0"></div></div><div class="specgrid">${COMBOS.map(([g, s]) => MOTORS.map(mo => `<label class="check"><input type="checkbox" data-spec-combo="${esc(g)}|${esc(s)}|${esc(mo)}"> ${g} · ${s} · ${mo}</label>`).join("")).join("")}</div></div>${foot("Add model","doModel")}`, true); },
  recipient(){ openModal(`<h2>Add WhatsApp recipient</h2><div class="form"><div class="row"><div><label for="rc-u">Person</label><select id="rc-u">${opt(S.users.filter(u => u.active && ["sales","saleshead","logistics","admin"].includes(u.role)).map(u => [u.id, u.name + " · " + ROLES[u.role]]), "", "Choose")}</select></div><div><label for="rc-w">WhatsApp number</label><input id="rc-w" placeholder="+91 9xxxx xxxxx"></div></div><label class="check"><input type="checkbox" id="rc-o"> They have opted in to business messages</label></div>${foot("Add","doRecipient")}`); },
  sale(rid){ const r = Rt(rid), held = heldAt(rid).sort((a, b) => a.deliveredDay - b.deliveredDay); ctx.rid = rid;
    openModal(`<h2>Record sale: ${esc(r.name)}</h2><p class="small">Tick the cycles the store says it sold. Payment is due ${r.terms} days after the sale date.</p><div class="form">
    <div class="row3"><div><label for="sl-d">Sale date</label><select id="sl-d">${dayOpts(0, -30, 0)}</select></div><div><label for="sl-h">How we know</label><select id="sl-h">${opt(["Retailer informed","Store visit"], "Retailer informed")}</select></div><div><label for="sl-n">Note (optional)</label><input id="sl-n" maxlength="100" placeholder="e.g. Owner called; customer paid in full"></div></div>
    <div><label for="sl-scan">Scan or type a serial to tick it</label><input id="sl-scan" autocomplete="off" autocapitalize="characters" placeholder="scan here"></div>
    <div class="picklist">${held.map(u => `<label><input type="checkbox" data-sold="${esc(u.serial)}"><span><span class="uid">${esc(u.serial)}</span> · ${esc(M(u.mid).name)} ${esc(u.colour)}</span><span class="muted small">${aging(u)} d</span></label>`).join("")}</div>
    <div class="small" id="sl-cnt" aria-live="polite">0 ticked</div><div class="small muted">These cycles move from unsold to sold; the retailer owes us from the sale date.</div></div>${foot("Record sale","doSale")}`, true); },
  visit(rid){ const r = Rt(rid); ctx.rid = rid; ctx.visit = null;
    openModal(`<h2>Store visit: ${esc(r.name)}</h2><p class="small">Scan every one of our cycles you can see in the store. The system expects ${plural(heldAt(rid).length, "cycle")}.</p><div class="form">
    <div class="row"><div><label for="vs-d">Visit date</label><select id="vs-d">${dayOpts(0, -7, 0)}</select></div><div><label for="vs-n">Note (optional)</label><input id="vs-n" maxlength="120" placeholder="e.g. Owner says festive demand next week"></div></div>
    <div><label for="vs-t">Serials seen on the floor (one per line)</label><textarea id="vs-t" autocapitalize="characters" autocomplete="off" spellcheck="false" style="width:100%;min-height:120px;font-family:var(--mono)"></textarea></div>
    <div id="vs-res"></div></div><div class="err" id="err" role="alert"></div><div class="foot"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" class="btn primary" data-action="compareVisit" id="vs-go">Compare</button></div>`, true); },
  mapping(oid){ const o = O(oid), r = Rt(o.rid);
    const rows = o.lines.map((l, i) => {
      const queue = linesOf((x, y) => live(x) && sameSpec(y, l) && needOf(y) > 0).sort((a, b) => O(a.oid).date - O(b.oid).date || O(a.oid).created - O(b.oid).created || a.id.localeCompare(b.id));
      const pos = queue.findIndex(q => q.id === l.id), ahead = queue.slice(0, Math.max(0, pos)), free = freeOf(l).length, res = resOf(l), sent = committedOf(l);
      const why = o.approval === "Pending" ? "Not matched yet: the order is waiting for approval." : !live(o) ? `The order is ${o.status}.` : !needOf(l) ? "Nothing left to match: everything on this line has been sent." :
        gapOf(l) === 0 ? "Fully matched: every cycle still to send is reserved." : res.length ? `Part matched: ${res.length} reserved, ${gapOf(l)} short. No free ${esc(M(l.mid).name)} ${esc(l.colour)} in this exact spec.` : `Not matched: no free stock of this exact spec${ahead.length ? `; ${plural(ahead.length, "earlier order")} for the same spec ${ahead.length === 1 ? "is" : "are"} ahead in the queue` : ""}.`;
      return `<div class="card" style="margin-top:10px"><div class="toolbar"><div><b>Line ${i + 1}:</b> ${specCell(l)}</div>${statePill(lineState(l))}</div>
        <div class="grid kpis" style="margin:6px 0"><div class="kpi"><div class="label">Ordered</div><div class="value">${l.qty}</div>${l.altFrom ? `<div class="foot">switched from ${esc(l.altFrom)}</div>` : ""}</div><div class="kpi"><div class="label">Sent</div><div class="value">${sent.length}</div></div><div class="kpi"><div class="label">Reserved now</div><div class="value">${res.length}</div></div><div class="kpi ${gapOf(l) ? "alert" : ""}"><div class="label">Short</div><div class="value">${gapOf(l)}</div></div></div>
        <p class="small">${why}</p>${[l.altFrom ? `Switched from ${esc(l.altFrom)}: agreed by ${esc(l.consent.who)} via ${esc(l.consent.channel)}.` : "", l.movedOut ? `${l.movedOut} moved to another colour with the retailer's consent.` : "", l.droppedAtApproval ? `Dropped at approval (requested ${l.requested}).` : l.requested && l.requested > l.qty + (l.movedOut || 0) + l.returned + l.shortClosed ? `Approved ${l.qty + l.returned + l.shortClosed} of ${l.requested} requested.` : "", l.returned ? `${l.returned} returned.` : "", l.shortClosed ? `${l.shortClosed} short-closed.` : ""].filter(Boolean).map(t => `<p class="small muted" style="margin:2px 0">${t}</p>`).join("")}
        ${res.length ? `<p class="small"><b>Reserved cycles:</b> ${res.map(u => `${serialLink(u.serial)} <span class="muted">(bay ${esc(u.bay || "-")})</span>`).join(", ")}</p>` : ""}
        ${needOf(l) && live(o) ? `<p class="small"><b>Queue for this exact spec</b> (earliest delivery date first): ${queue.map((q, k) => `${q.id === l.id ? "<b>" : ""}${k + 1}. ${O(q.oid).no} ${esc(Rt(O(q.oid).rid).name)} due ${fmtD(O(q.oid).date)}, needs ${gapOf(q)} more${q.id === l.id ? " (this order)</b>" : ""}`).join(" · ")}. Free in the warehouse: <b>${free}</b>.</p>` : ""}
        ${gapOf(l) && altOptions(l).length ? `<p class="small" style="color:var(--alt)">Other colours free for the same spec: ${altOptions(l).map(a => esc(a.c) + " " + a.n).join(", ")}. Switching needs the retailer's consent.</p>` : ""}</div>`; }).join("");
    openModal(`<h2>How ${o.no} is matched: ${esc(r.name)}</h2>${lastBy(o.no)}<p class="small">Each line is one exact spec: model + colour + gear + speed + motor. A line is filled only from Ready cycles of that exact spec, in order of delivery date across all orders. Once reserved, a cycle stays with its order.</p>${rows}${foot(null)}`, true); },
  reason(title, label, action, data){ ctx.data = data; openModal(`<h2>${esc(title)}</h2><div class="form"><div><label for="rs-x">${esc(label)}</label><input id="rs-x" maxlength="140"></div></div>${foot("Confirm",action,"btn danger")}`); },
};
function drawDraft(){   // the draft order, grouped like the Demand table
  if (!ctx.lines.length){ $("no-lines").innerHTML = '<p class="muted small">Nothing added yet.</p>'; return; }
  const groups = Object.groupBy(ctx.lines.map((l, i) => [l, i]), ([l]) => [l.mid, l.g, l.s, l.m].join("|"));
  $("no-lines").innerHTML = Object.values(groups).map(ls => { const l0 = ls[0][0]; return `<div class="igrp"><div class="ihead"><b>${esc(M(l0.mid).name)}</b> <span class="muted small">${l0.g === "With Gear" ? esc(l0.s) + " gear" : "No gear"} · ${esc(l0.m)} motor</span></div><div class="ichips">${ls.map(([l, i]) =>
    `<span class="ichip edit"><span class="dot" style="background:${esc(colourHex(l.mid, l.colour))}" aria-hidden="true"></span><span class="cn">${esc(l.colour)}</span><button type="button" class="stp" data-action="editDraftQty" data-i="${i}" data-d="-1" aria-label="One less ${esc(l.colour)}">−</button><b class="cq">${l.qty}</b><button type="button" class="stp" data-action="editDraftQty" data-i="${i}" data-d="1" aria-label="One more ${esc(l.colour)}">+</button><button type="button" class="stp x" data-action="rmLine" data-i="${i}" aria-label="Remove ${esc(l.colour)}">×</button></span>`).join("")}</div></div>`; }).join("") +
    `<p class="small" style="margin-top:6px"><b>${plural(sum(ctx.lines, l => l.qty), "cycle")}</b> in ${plural(ctx.lines.length, "colour line")}</p>`; }
function drawColourGrid(){ const x = readSpec("nl"), g = $("nl-grid"); if (!g) return;
  if (!x.mid || !x.g || !x.s || !x.m){ g.innerHTML = '<p class="muted small">Choose a model to enter quantities for each colour.</p>'; $("nl-add").disabled = true; return; }
  const m = M(x.mid), cols = m.colours.filter(c => c.active);
  g.innerHTML = `<div class="small muted" style="grid-column:1/-1">How many of each colour? Leave blank for none. Free = ready in the warehouse now.</div>` + cols.map((c, i) => { const free = freeOf({...x, colour:c.name}).length, id = "cq-" + i;
    return `<div class="crow"><label for="${id}"><span class="dot" style="background:${esc(c.hex)}" aria-hidden="true"></span>${esc(c.name)} <span class="small ${free ? "muted" : "down"}">${free} free</span></label>
      <div class="stepper"><button type="button" class="stp" data-action="stepQty" data-for="${id}" data-d="-1" aria-label="One less ${esc(c.name)}">−</button><input id="${id}" data-cq="${esc(c.name)}" inputmode="numeric" autocomplete="off" placeholder="0"><button type="button" class="stp" data-action="stepQty" data-for="${id}" data-d="1" aria-label="One more ${esc(c.name)}">+</button></div></div>`; }).join("");
  $("nl-add").disabled = false; gridSum(); }
function gridSum(){ const ins = [...document.querySelectorAll("[data-cq]")], t = sum(ins, i => parseIntIn(i.value.trim() || "0", 0, 500) || 0);
  ins.forEach(i => { const free = freeOf({...readSpec("nl"), colour:i.dataset.cq}).length, q = parseIntIn(i.value.trim() || "0", 0, 500) || 0; i.closest(".crow").classList.toggle("over", q > free); });
  if ($("nl-sum")) $("nl-sum").textContent = t ? `${plural(t, "cycle")} ready to add${ins.some(i => i.closest(".crow").classList.contains("over")) ? " · some colours exceed free stock (they'll wait for stock)" : ""}` : ""; }

function orderCtx(){ const rid = val("no-r"); if (!rid){ $("no-ctx").replaceChildren(); return; } const r = Rt(rid), od = overdueAmt(rid);
  $("no-ctx").innerHTML = `<div class="note ${od ? "warn" : "good"} small">${esc(r.name)}: ${od ? `<b>${lakh(od)} overdue</b>` : "nothing overdue"} · owes ${lakh(retBal(rid))} · credit used ${Math.round(OPS.exposure(rid) / r.limit * 100)}% of ${lakh(r.limit)}</div>`; }
function splitReceipt(){ const pool = r2((parseMoney(val("rc-a")) || 0) + (parseMoney(val("rc-t")) || 0) + (parseMoney(val("rc-d")) || 0)), per = OPS.defaultAlloc(ctx.rid, pool);
  document.querySelectorAll("[data-alloc]").forEach(i => { i.value = (per[i.dataset.alloc] || 0).toFixed(2).replace(/\.00$/, ""); }); sumReceipt(); }
function sumReceipt(){ const pool = r2((parseMoney(val("rc-a")) || 0) + (parseMoney(val("rc-t")) || 0) + (parseMoney(val("rc-d")) || 0)), al = r2(sum([...document.querySelectorAll("[data-alloc]")], i => parseMoney(i.value) || 0));
  $("rc-sum").innerHTML = `To apply ${rs(pool)} · applied ${rs(al)} · ${al > pool ? `<b class="down">over by ${rs(al - pool)}</b>` : `kept as credit ${rs(r2(pool - al))}`}`; }
function countScan(){ const n = document.querySelectorAll("[data-pick]:checked").length, t = document.querySelectorAll("[data-pick]").length; $("dp-cnt").textContent = `${n} of ${t} ${ctx.manual ? "ticked" : "scanned"}`; }

/* ---------- actions ---------- */
const A = {
  close: () => tryClose(), forceClose: () => closeModal(), keepEditing: () => { const b = $("discardbar"); if (b) b.remove(); },
  unit: e => MOD.unit(e.dataset.sn), correctModal: e => MOD.correct(e.dataset.sn), holdModal: e => MOD.hold(e.dataset.sn), inspectModal: e => MOD.inspect(e.dataset.sn),
  addUnits: () => MOD.addUnits(), newOrder: () => MOD.newOrder(), approveModal: e => MOD.approve(e.dataset.id), altModal: e => MOD.alt(e.dataset.id), orderMenu: e => MOD.orderMenu(e.dataset.id),
  editOrderModal: e => MOD.editOrder(e.dataset.id), dateModal: e => MOD.date(e.dataset.id), shortModal: e => MOD.short(e.dataset.id), cancelModal: e => MOD.cancel(e.dataset.id), reopenModal: e => MOD.reopen(e.dataset.id), moveModal: e => MOD.move(e.dataset.id),
  dispatchModal: e => MOD.dispatch(e.dataset.id), handoverModal: e => MOD.handover(e.dataset.id), failModal: e => MOD.failH(e.dataset.id), swapModal: e => MOD.swap(e.dataset.id), voidModal: e => MOD.voidD(e.dataset.id),
  returnModal: e => MOD.ret(e.dataset.sn), receiptModal: e => MOD.receipt(e.dataset.rid), statement: e => MOD.statement(e.dataset.rid), retailerModal: e => MOD.retailer(e.dataset.id), userModal: e => MOD.user(e.dataset.id),
  priceModal: e => MOD.price(e.dataset.mid), colourModal: e => MOD.colour(e.dataset.mid), specModal: e => MOD.spec(e.dataset.mid), modelModal: () => MOD.model(), recipientModal: () => MOD.recipient(),
  more(){ iFilter.n += 50; render(); },
  mapping: e => MOD.mapping(e.dataset.id),
  gGo(e){ const {kind, id} = e.dataset, go = (page, fid) => { S.flash = fid; history.pushState(null, "", "#" + page); render(); const f = document.querySelector(".flash"); if (f) f.scrollIntoView({block:"center"}); };
    gHide(); $("gq").value = "";
    if (kind === "Order") MOD.mapping(id); else if (kind === "Cycle") MOD.unit(id); else if (kind === "Retailer"){ if (role() === "sales" && Rt(id).sales !== S.me) S.scopeAll = true; go("retailers", id); }
    else if (kind === "Delivery") go("delivery", id); else if (kind === "Receipt") go("payments", id); },
  goOpen(e){ const [what, arg] = e.dataset.open.split(":"); if (route() !== e.dataset.page){ location.hash = "#" + e.dataset.page; render(); }
    ({approve:MOD.approve, inspect:MOD.inspect, handover:MOD.handover, dispatch:MOD.dispatch, visit:MOD.visit})[what](arg); },
  retPick(e){ const rid = e.dataset.rid; ctx.rid = rid; openModal(`<h2>Take back a cycle: ${esc(Rt(rid).name)}</h2><div class="form"><div><label for="rp-s">Scan or type the serial</label><input id="rp-s" autocomplete="off" autocapitalize="characters" placeholder="scan here"></div>
    <div class="picklist">${heldAt(rid).sort((a, b) => a.deliveredDay - b.deliveredDay).map(u => `<button type="button" class="pickrow" data-action="retGo" data-sn="${esc(u.serial)}"><span><span class="uid">${esc(u.serial)}</span> · ${esc(M(u.mid).name)} ${esc(u.colour)}</span><span class="muted small">${aging(u)} d</span></button>`).join("")}</div></div>${foot(null)}`); },
  retGo(e){ MOD.ret(e.dataset.sn); },
  moveBack(e){ MOD.ret(e.dataset.sn, {ono:e.dataset.ono, to:e.dataset.to}); },
  saveAlertRules(){ const r = OPS.saveAlertRules(val("al-m"), parseIntIn(val("al-mv"), 1, 365), parseIntIn(val("al-p"), 1, 30), $("al-o").checked, parseIntIn(val("al-t"), 1, 90), val("al-at"), parseIntIn(val("al-op"), 1, 30));
    if (r === "x") return; if (r) return toast("Check the alert rules", r, "bad"); render(); toast("Alert rules saved", "They apply from the next daily run. New retailers start with the new default payment terms.", "good"); },
  runAlerts(){ if (guard("alerts")) return; const r = runAlerts(alertRules().at); render();
    toast(r.events ? `Alerts sent: ${r.sent} messages` : "Nothing new to send", r.events ? `${plural(r.events, "event")} today${r.failed ? `; ${r.failed} not sent (not opted in to WhatsApp)` : ""}${r.held ? `; ${r.held} held for quiet hours` : ""}. Each alert is sent once.` : "Today's alerts have already gone out.", r.events ? "good" : ""); },
  dQuick(e){ dF.quick = e.dataset.k; render(); const b = document.querySelector(`[data-action="dQuick"][data-k="${e.dataset.k}"]`); if (b) b.focus(); },
  dClear(){ Object.keys(dF).forEach(k => dF[k] = ""); dFilter = "open"; S.scopeAll = false; render(); const f = $("dQ"); if (f) f.focus(); },
  saleModal: e => MOD.sale(e.dataset.rid), visitModal: e => MOD.visit(e.dataset.rid),
  undoSaleModal: e => MOD.reason("Undo sale of " + e.dataset.sn, "Reason (required, e.g. customer returned it to the store)", "doUndoSale", e.dataset.sn),
  doUndoSale(){ ok(OPS.undoSale(ctx.data, val("rs-x")), () => toast("Sale undone", "The cycle is back to unsold at the store.", "good")); },
  doSale(){ const sns = [...document.querySelectorAll("[data-sold]:checked")].map(i => i.dataset.sold); if (!sns.length) return fail("Tick at least one cycle.");
    ok(OPS.recordSale(sns, parseInt(val("sl-d"), 10), val("sl-h"), val("sl-n")), r => toast(plural(r.n, "sale") + " recorded", `${rs(r.value)} due by ${fmtD(r.due)}.`, "good")); },
  compareVisit(){ const res = OPS.compareVisit(ctx.rid, $("vs-t").value); ctx.visit = res; $("err").textContent = "";
    $("vs-res").innerHTML = `<div class="note ${res.missing.length || res.extra.length ? "warn" : "good"}"><b>${res.present.length} of ${res.held}</b> seen in the store.${res.extra.length ? `<br><b>${res.extra.length} unexpected:</b> ${res.extra.map(x => `${esc(x.sn)} (${esc(x.why)})`).join(", ")}` : ""}</div>
    ${res.missing.length ? `<p class="small" style="margin:8px 0 4px"><b>Not seen (${res.missing.length}).</b> Tick the ones the owner confirms are sold; the rest are reported to Admin as unexplained.</p><div class="picklist">${res.missing.map(sn => `<label><input type="checkbox" data-vsold="${esc(sn)}" checked><span><span class="uid">${esc(sn)}</span> · ${esc(M(U(sn).mid).name)} ${esc(U(sn).colour)}</span><span class="muted small">${aging(U(sn))} d</span></label>`).join("")}</div>` : ""}`;
    const g = $("vs-go"); g.textContent = "Save visit"; g.dataset.action = "doVisit"; },
  doVisit(){ if (!ctx.visit) return; const sold = [...document.querySelectorAll("[data-vsold]:checked")].map(i => i.dataset.vsold);
    ok(OPS.postVisit(ctx.rid, ctx.visit, sold, parseInt(val("vs-d"), 10), val("vs-n")), r => toast("Visit saved", `${plural(r.sold, "sale")} recorded.`, "good")); },
  photo(e){ const d = D(e.dataset.d), p = d.photos[+e.dataset.i]; openModal(`<h2>${d.no} · photo ${+e.dataset.i + 1} of ${d.photos.length}</h2><img src="${p.src}" alt="Delivery photo" style="width:100%;border-radius:8px"><p class="small muted">${esc(p.name)} · ${p.kb} KB</p>${foot(null)}`); },
  rmPhoto(e){ draftPhotos.splice(+e.dataset.i, 1); drawThumbs(); },
  export(e){ const k = e.dataset.what; saveFile(`${k}_${isoD(0)}.csv`, toCsv(EXPORTS[k]()), `${k} (CSV)`); },
  statementPdf: e => statementPdf(e.dataset.rid), statementCsv(e){ const r = Rt(e.dataset.rid); saveFile(`Statement_${r.name.replace(/\W+/g, "_")}.csv`, toCsv([["Date","Document","Details","Debit","Credit","Balance"], ...statementRows(r.id).map(x => [isoD(x.day), x.doc, x.what, x.debit, x.credit, x.bal])]), "Statement (CSV)"); },
  note: e => dispatchNotePdf(e.dataset.id), pickList: () => pickListPdf(),
  agingPreview(e){ const rec = S.settings.wa.recipients.find(r => r.userId === Rt(e.dataset.rid).sales) || {userId:Rt(e.dataset.rid).sales}; const t = agingFor(rec).split("\n\n").find(b => b.startsWith(Rt(e.dataset.rid).name)) || "";
    openModal(`<h2>WhatsApp preview</h2><div class="wa"><div class="wa-h">To ${esc(userName(Rt(e.dataset.rid).sales))} · ${S.settings.wa.agingAt}</div><div class="wa-b">${esc(t).replace(/\n/g, "<br>")}</div></div>${foot(null)}`); },
  readAll(){ myInbox().forEach(n => n.read = true); render(); },
  runDigest(e){ if (guard("alerts")) return; const r = runDigest(e.dataset.kind, e.dataset.time); render(); toast(`${e.dataset.kind === "aging" ? "Store report" : "Digest"} at ${e.dataset.time} (simulated)`, `${r.sent} sent on WhatsApp, ${r.failed} emailed / not opted in, ${r.skipped} held or skipped (quiet hours or nothing changed).`); },
  toggleRecipient(e){ if (guard("alerts")) return; const r = S.settings.wa.recipients.find(x => x.id === e.dataset.id); r.active = !r.active; render(); },
  doRecipient(){ if (guard("alerts")) return; const uid = val("rc-u"), w = val("rc-w"); if (!uid) return fail("Choose a person."); if (!/^\+?[0-9 ]{10,16}$/.test(w)) return fail("Enter a valid number, e.g. +91 98450 12345.");
    const norm = w.replace(/\D/g, "").slice(-10); if (S.settings.wa.recipients.some(r => r.active && r.wa.replace(/\D/g, "").slice(-10) === norm)) return fail("That number is already a recipient.");
    S.settings.wa.recipients.push({id:"w" + seq(), name:userName(uid), userId:uid, wa:w, optIn:$("rc-o").checked, active:true}); ok(null); },
  /* inventory */
  checkUnits(){ const x = readSpec("au"); if (!specReady(x)) return fail("Choose model, colour, gear, speed and motor."); const grn = val("au-grn").toUpperCase(); if (!/^[A-Z0-9-]{3,20}$/.test(grn)) return fail("Enter the GRN / receipt number (letters, digits, hyphens).");
    const bayC = val("au-bay").toUpperCase(); if (bayC && !/^[A-Z0-9-]{1,8}$/.test(bayC)) return fail("Bay: letters, digits and hyphens only.");
    const c = OPS.checkSerials(x, $("au-sn").value); if (!c.ok.length && !c.bad.length) return fail("Scan or type at least one serial."); $("err").textContent = "";
    ctx.check = {x, grn, bayC, ok:c.ok};
    $("au-res").innerHTML = `<div class="note ${c.bad.length ? "warn" : "good"}"><b>${c.ok.length} ready to save</b> as ${esc(specTxt(x))} on ${esc(grn)}${bayC ? ", bay " + esc(bayC) : ""}.${c.bad.length ? `<br><b>${c.bad.length} need fixing</b> (kept in the box):<ul>${c.bad.map(b => `<li><span class="uid">${esc(b[0])}</span>: ${esc(b[1])}</li>`).join("")}</ul>` : ""}</div>`;
    $("au-sn").value = c.bad.map(b => b[0]).join("\n"); const g = $("au-go"); g.textContent = c.ok.length ? `Save ${c.ok.length} valid` : "Check"; g.dataset.action = c.ok.length ? "doAddUnits" : "checkUnits"; },
  doAddUnits(){ const k = ctx.check; if (!k) return; const r = OPS.addUnits(k.x, k.ok, k.grn, k.bayC); if (r === "x") return;
    S.flash = k.ok.concat(specKey(k.x)); const left = $("au-sn").value.trim(); closeModal(); render(); toast("Ready stock added", `${k.ok.length} × ${specTxt(k.x)}.${r.reserved ? ` ${r.reserved} reserved for open orders.` : ""}${r.cleared ? " A shortage cleared." : ""}${left ? " Fix the listed serials and add them again." : ""}`, "good"); },
  doCorrect(){ const x = readSpec("cu"); if (!specReady(x)) return fail("Choose the full spec."); ok(OPS.correctUnit(ctx.sn, x, val("cu-sn"), val("cu-r")), () => toast("Corrected", "Logged in the cycle's history.", "good")); },
  doHold(){ const t = val("hd-t"); if (!t) return fail("Choose the new status."); ok(OPS.setHold(ctx.sn, t, val("hd-r")), () => toast("Status changed", `${ctx.sn} → ${t}.`, "good")); },
  doInspect(e){ const pass = e.dataset.pass === "1"; ok(OPS.inspect(ctx.sn, pass, val("in-n")), () => toast(pass ? "Back to Ready" : "Marked damaged", pass ? "Matched to open orders if needed." : "Kept out of matching.", pass ? "good" : "")); },
  /* orders */
  addLine(){ const x = readSpec("nl"); if (!x.mid || !x.g || !x.s || !x.m) return fail("Choose the model, gear, speed and motor.");
    const ins = [...document.querySelectorAll("[data-cq]")].filter(i => i.value.trim() !== ""); if (!ins.length) return fail("Enter a quantity for at least one colour.");
    for (const i of ins){ const q = parseIntIn(i.value.trim(), 1, 500); if (isNaN(q)){ i.focus(); return fail(`${i.dataset.cq}: a whole number from 1 to 500.`); } }
    ins.forEach(i => { const y = {...x, colour:i.dataset.cq}, q = parseIntIn(i.value.trim(), 1, 500), same = ctx.lines.find(l => sameSpec(l, y)); if (same) same.qty += q; else ctx.lines.push({...y, qty:q}); i.value = ""; });
    $("err").textContent = ""; gridSum(); drawDraft(); },
  rmLine(e){ ctx.lines.splice(+e.dataset.i, 1); drawDraft(); },
  stepQty(e){ const i = $(e.dataset.for), v = parseInt(i.value || "0", 10) || 0, n = Math.max(0, Math.min(500, v + (+e.dataset.d))); i.value = n ? String(n) : ""; dirty = true; gridSum(); },
  editDraftQty(e){ const l = ctx.lines[+e.dataset.i], n = l.qty + (+e.dataset.d); if (n < 1) ctx.lines.splice(+e.dataset.i, 1); else l.qty = Math.min(500, n); drawDraft(); },
  doNewOrder(){ const pend = [...document.querySelectorAll("[data-cq]")].filter(i => i.value.trim() !== ""), added = pend.map(i => i.dataset.cq + " ×" + i.value.trim());
    if (pend.length){ const n = ctx.lines.length; A.addLine(); if ($("err").textContent) return; ctx.autoAdded = added; }   // typed quantities are included, not lost or refused   // fixes QA-09
    const rid = val("no-r"); if (!rid) return fail("Choose the retailer."); const d = val("no-d"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return fail("Choose a delivery date.");
    const r = OPS.createOrder(rid, dayOfIso(d), ctx.lines); if (typeof r === "string") return fail(r);
    S.flash = r.o.lines.map(l => l.id); closeModal(); dFilter = "open"; Object.keys(dF).forEach(k => dF[k] = ""); if (route() !== "demand") location.hash = "#demand"; else render();
    toast(r.o.no + " saved", (ctx.autoAdded ? `Included ${ctx.autoAdded.join(", ")} you typed. ` : "") + (r.auto.ok ? "Auto-approved: stock reserved now." : `Sent for approval (${r.auto.reasons.join("; ")}).`), r.auto.ok ? "good" : ""); },
  doApprove(){ const o = O(ctx.id), q = o.lines.map((l, i) => parseIntIn(val("ap-" + i), 0, l.qty)); if (q.some(isNaN)) return fail("Each line: a whole number from 0 to the requested quantity.");
    ok(OPS.approveOrder(ctx.id, q, val("ap-n")), () => toast(o.no + " approved", o.lines.filter(l => l.qty).map(l => `${M(l.mid).name} ${l.colour} ${l.qty}: ${lineMain(lineState(l)).toLowerCase()}${lineDetail(lineState(l)) ? " (other colour in stock)" : ""}`).join(" · ") + (o.lines.some(l => resOf(l).length) ? ". Logistics now sees it in Ready to ship." : ". It ships as soon as stock is logged."), "good")); },
  doReject(){ const o = O(ctx.id); ok(OPS.rejectOrder(ctx.id, val("ap-rj")), () => toast(o.no + " rejected", "Sales has been told the reason.")); },
  doAlt(){ const q = parseIntIn(val("al-q"), 1, 500); ok(OPS.approveAlt(ctx.id, val("al-c"), q, {who:val("al-w"), channel:val("al-ch")}), r => { S.flash = r.nl.id; toast("Colour switched", `Consent recorded: ${val("al-w") || ""}`.trim(), "good"); }); },
  doEditQty(){ const o = O(ctx.id), reason = val("eq-r"); for (let i = 0; i < o.lines.length; i++){ const q = parseIntIn(val("eq-" + i), 0, 500); if (isNaN(q)) return fail("Quantities: whole numbers 0-500."); if (q !== o.lines[i].qty){ const e = OPS.editLineQty(o.lines[i].id, q, reason); if (e) return fail(e); } } closeModal(); render(); toast("Order updated", o.approval === "Pending" ? "Raised quantity: back to approval." : "Saved.", "good"); },
  doDate(){ const d = val("dt-d"); if (!d) return fail("Choose a date."); ok(OPS.editDate(ctx.id, dayOfIso(d), val("dt-r")), () => toast("Date changed", "Recorded with your reason.", "good")); },
  doShort(){ ok(OPS.shortClose(ctx.id, val("sc-r")), () => toast("Short-closed", "Remaining quantity dropped.", "good")); },
  doCancel(){ const snap = JSON.stringify(S), o = O(ctx.id); ok(OPS.cancelOrder(ctx.id, val("cn-r")), () => { S.lastUndo = {oid:o.id, no:o.no, snap, at:Date.now()}; render(); toast(o.no + " cancelled", "Reserved cycles were released. Undo is also on the order row for 10 minutes.", "", {label:"Undo", run:() => A.undoCancel()}); }); },
  undoCancel(){ const u = S.lastUndo; if (!u || Date.now() - u.at > 600000) return toast("Can't undo", "The 10-minute undo window has passed.", "bad"); const keep = S.me; S = JSON.parse(u.snap); S.me = keep; S.lastUndo = null; render(); document.querySelectorAll("#toasts .toast").forEach(t => { if (t.querySelector("[data-undo]")) t.querySelector(".tclose").click(); }); toast("Undone", u.no + " restored.", "good"); },
  doReopen(){ ok(OPS.reopen(ctx.id, val("ro-r")), () => toast("Reopened", "It stays open until you close it again.", "good")); },
  closeAgain(e){ ok(OPS.closeAgain(e.dataset.id)); },
  doMove(){ const t = val("mv-t"); if (!t) return fail("Choose where to move them."); const [a, b] = t.split(">"); ok(OPS.moveReservation(a, b, parseIntIn(val("mv-n"), 1, 500), val("mv-r")), () => toast("Reservation moved", "The other salesperson was notified.", "good")); },
  /* delivery */
  tickAll(){ ctx.manual = true; document.querySelectorAll("[data-pick]").forEach(b => b.checked = true); $("dp-why").style.display = ""; countScan(); },
  scan(){ const v = val("dp-scan").toUpperCase(); if (!v) return; $("dp-scan").value = "";
    const box = document.querySelector(`[data-pick="${CSS.escape(v)}"]`); if (box){ box.checked = true; ctx.scanned.add(v); countScan(); $("err").textContent = ""; return; }
    const u = U(v), o = O(ctx.id); if (!u) return fail(`${v} isn't in the system.`);
    const line = o.lines.find(l => sameSpec(l, u) && resOf(l).length); if (u.status === "ready" && line){ const out = resOf(line).find(x => !document.querySelector(`[data-pick="${CSS.escape(x.serial)}"]`).checked);
      if (!out) return fail("Every reserved cycle of that spec is already scanned."); out.status = "ready"; out.lineId = null; u.status = "reserved"; u.lineId = line.id; unitEvent(u, `Swapped in at dispatch for ${out.serial} (scanned instead)`); unitEvent(out, `Released at dispatch: ${u.serial} scanned instead`);
      const lab = document.querySelector(`[data-pick="${CSS.escape(out.serial)}"]`).closest("label"); lab.innerHTML = `<input type="checkbox" data-pick="${esc(u.serial)}" checked><span><span class="uid">${esc(u.serial)}</span> · ${esc(M(u.mid).name)} ${esc(u.colour)} <span class="pill info">swapped in</span></span><span class="muted small">bay ${esc(u.bay || "-")}</span>`; ctx.scanned.add(u.serial); countScan(); $("err").textContent = ""; return; }
    fail(`${v} is ${u.status}${u.lineId ? " for " + O(L(u.lineId).oid).no : ""}: not part of this dispatch.`); },
  doDispatch(){ const picked = [...document.querySelectorAll("[data-pick]:checked")].map(i => U(i.dataset.pick));
    if (ctx.manual && val("dp-wr").length < 5) return fail("You ticked cycles without scanning: say why.");
    const costRaw = val("tr-c"), t = {mode:val("tr-m"), ref:val("tr-ref"), cost:costRaw === "" ? NaN : parseMoney(costRaw), paidBy:val("tr-p"), note:val("tr-n"), shared:$("tr-sh").checked};
    const h = $("dp-ho").checked ? readHandover() : null;
    ok(OPS.dispatch(ctx.id, picked, val("dp-inv"), t, h), r => { S.flash = r.d.id; toast(r.d.no + (h ? " delivered" : " dispatched"), `${picked.length} cycles to ${Rt(r.d.rid).name}${h ? `; handed over ${fmtD(h.day)}, payment due ${fmtD(h.day + Rt(r.d.rid).terms)}` : "; confirm the handover when it happens"}.`, "good"); }); },
  doHandover(){ ok(OPS.handover(ctx.id, readHandover()), () => { S.flash = ctx.id; toast("Handover confirmed", "Aging and payment due date start now.", "good"); }); },
  doFail(){ const r = [val("fh-rs"), val("fh-r")].filter(Boolean).join(": "), d = val("fh-d"); ok(OPS.failHandover(ctx.id, r, d ? dayOfIso(d) : null), () => toast("Marked failed", "Cycles are back in the warehouse, still reserved. Sales was notified.")); },
  doSwap(){ ok(OPS.swapSerial(ctx.id, val("sw-o"), val("sw-n"), val("sw-r")), () => toast("Serial swapped", "Both cycles' histories record the swap.", "good")); },
  doVoid(){ ok(OPS.voidDelivery(ctx.id, val("vd-r")), () => toast("Delivery voided", "Cycles are back to Reserved.")); },
  doReturn(){ const r = OPS.returnUnit(ctx.sn, val("rt-r"), val("rt-n"), $("rt-rep").checked, val("rt-cn")); if (typeof r === "string") return fail(r); closeModal(); render();
    const pv = ctx.preset, tgt = pv && S.orders.find(o => o.no === pv.ono);
    if (pv && tgt && !r.requested){ notify(Rt(tgt.rid).sales, `${ctx.sn} (${specTxt(U(ctx.sn))}) is coming back from another store for ${pv.ono} (${pv.to}); it is reserved after inspection.`, "info"); notify("logistics", `Inspect ${ctx.sn} first: it is moving to ${pv.to} for ${pv.ono}.`, "warn"); }
    toast(r.requested ? "Return sent for approval" : "Cycle taken back", r.requested ? "Admin or the Sales Head will decide." : `${ctx.sn} is in Inspection. Nothing was owed for it (unsold on consignment)${r.paidPart ? `; ${rs(r.paidPart)} already paid becomes credit` : ""}.${pv && tgt ? ` Once it passes, it is reserved for ${pv.ono} (${pv.to}), first in line for this model.` : ""}`, "good"); },
  decideReturn(e){ if (e.dataset.ok === "1") return ok(OPS.decideReturn(e.dataset.id, true), () => toast("Return approved", "Cycle is in Inspection.", "good")); MOD.reason("Refuse return", "Reason (required)", "doRefuseReturn", e.dataset.id); },
  doRefuseReturn(){ ok(OPS.decideReturn(ctx.data, false, val("rs-x"))); },
  /* money */
  autoSplit: () => splitReceipt(),
  doReceipt(){ const allocs = [...document.querySelectorAll("[data-alloc]")].map(i => ({lineId:i.dataset.alloc, amount:parseMoney(i.value || "0")}));
    const mode = val("rc-m"); if (!mode) return fail("Choose how the money came in."); const vd = val("rc-vd"); if (!vd) return fail("Choose the value date.");
    const r = OPS.recordReceipt({rid:ctx.rid, amount:parseMoney(val("rc-a")), tds:parseMoney(val("rc-t") || "0"), discount:parseMoney(val("rc-d") || "0"), discountReason:val("rc-dr"), mode, ref:val("rc-r"), bank: mode === "Cash" ? "" : val("rc-b"), valueDay:dayOfIso(vd), allocs});
    ok(r, x => { S.flash = x.r.id; toast(`${x.r.no} saved`, `${rs(x.r.amount)} from ${Rt(x.r.rid).name}.${x.unapplied > 0 ? ` ${rs(x.unapplied)} kept as credit.` : ""}${x.closed.length ? ` Closed: ${x.closed.join(", ")}.` : ""} ${retBal(x.r.rid) > 0 ? `Still owed: ${rs(retBal(x.r.rid))}${overdueAmt(x.r.rid) > 0 ? `, ${rs(overdueAmt(x.r.rid))} of it overdue` : ""}.` : "Nothing more owed."}`, "good"); }); },
  reverseModal: e => MOD.reason("Reverse receipt", "Reason (required, e.g. cheque bounced, wrong retailer)", "doReverse", e.dataset.id),
  doReverse(){ ok(OPS.reverseReceipt(ctx.data, val("rs-x")), () => toast("Receipt reversed", "Balances and order statuses recalculated; Admin notified.")); },
  applyCredit(e){ const r = OPS.applyCredit(e.dataset.rid); if (typeof r === "string") return toast("Can't apply", r, "bad"); render(); toast("Credit applied", `${rs(r.total)} applied oldest due first.`, "good"); },
  writeoffModal(e){ ctx.data = e.dataset.id; openModal(`<h2>Write off a small balance</h2><p class="small">${O(L(e.dataset.id).oid).no} · owed ${rs(balOf(L(e.dataset.id)))}. Up to ₹5,000 (e.g. rounding, bank charges).</p><div class="form"><div class="row"><div><label for="wo-a">Amount (₹)</label><input id="wo-a" inputmode="decimal"></div><div><label for="wo-r">Reason (required)</label><input id="wo-r" maxlength="120"></div></div></div>${foot("Write off","doWriteoff","btn danger")}`); },
  doWriteoff(){ ok(OPS.writeOff(ctx.data, parseMoney(val("wo-a")), val("wo-r")), () => toast("Written off", "Recorded with your name and reason.", "good")); },
  /* catalog, retailers, users, admin */
  doPrice(){ const v = parseIntIn(val("pr-p"), 1, 9999999); ok(OPS.requestChange("price", ctx.id, v, val("pr-r")), r => toast("Sent to Finance", `${r.c.id}: applies once someone else approves.`, "good")); },
  decideChange(e){ if (e.dataset.ok === "1") return ok(OPS.decideChange(e.dataset.id, true), () => toast("Approved", "The change applies from now.", "good")); MOD.reason("Reject change", "Reason (required)", "doRejectChange", e.dataset.id); },
  doRejectChange(){ ok(OPS.decideChange(ctx.data, false, val("rs-x"))); },
  doColour(){ ok(OPS.addColour(ctx.id, val("cl-n"), $("cl-h").value), () => toast("Colour added", "Now in every picker.", "good")); },
  toggleColour(e){ const r = OPS.toggleColour(e.dataset.mid, e.dataset.c); if (r === "x") return; render(); toast(r === "removed" ? "Colour removed" : "Colour updated", r === "removed" ? "It was never used, so it was deleted." : "Used colours are retired, not deleted, to keep history."); },
  doSpecs(){ const specs = [...document.querySelectorAll("[data-spec-combo]:checked")].map(i => i.dataset.specCombo.split("|")); ok(OPS.saveSpecs(ctx.id, specs), () => toast("Specs saved", "Pickers updated.", "good")); },
  doModel(){ const specs = [...document.querySelectorAll("[data-spec-combo]:checked")].map(i => i.dataset.specCombo.split("|")); ok(OPS.addModel(val("md-n"), val("md-c"), parseIntIn(val("md-p"), 1, 9999999), val("md-cl"), $("md-h").value, specs), () => toast("Model added", "Log stock with its serial prefix.", "good")); },
  toggleModel(e){ const r = OPS.toggleModel(e.dataset.mid); if (r !== "x") render(); },
  doRetailer(){ const r = {id:ctx.id, name:val("rt-nm"), city:val("rt-ct"), owner:val("rt-ow"), gstin:val("rt-gs").toUpperCase(), wa:val("rt-wa"), sales:val("rt-so"), terms:parseIntIn(val("rt-tm"), 0, 120), holdDays:parseIntIn(val("rt-hd"), 7, 180), limit:parseIntIn(val("rt-lm"), 0, 99999999), optIn:$("rt-oi").checked};
    ok(OPS.saveRetailer(r), x => toast("Retailer saved", x && x.termsPending ? "The payment terms / credit limit change is waiting for Finance approval." : "", "good")); },
  toggleRetailer(e){ const r = OPS.toggleRetailer(e.dataset.id); if (typeof r === "string" && r !== "x") return toast("Can't deactivate", r, "bad"); render(); },
  doUser(){ ok(OPS.saveUser({id:ctx.id || undefined, name:val("us-n"), role:val("us-r")}), () => toast("User saved", "Their screens and permissions apply from their next action.", "good")); },
  toggleUser(e){ const r = OPS.toggleUser(e.dataset.id); if (typeof r === "string" && r !== "x") return toast("Can't do that", r, "bad"); render(); },
  saveSettings(){ if (guard("settings")) return; const ml = parseIntIn(val("st-ml"), 0, 120), am = parseIntIn(val("st-am"), 1, 120), rd = parseIntIn(val("st-rd"), 7, 180), cc = parseIntIn(val("st-cc"), 1000, 199999), sd = parseIntIn(val("st-sd"), 1, 60);
    if ([ml, am, rd, cc, sd].some(isNaN)) return toast("Check the rules", "Whole numbers only; cash limit must stay below ₹2,00,000.", "bad"); if (rd <= am) return toast("Check the rules", "The default holding period must be longer than the slow-selling flag.", "bad");
    Object.assign(S.settings, {cashCap:cc, staleDays:sd}); S.settings.auto = {on:val("st-auto") === "1", maxLate:ml}; S.settings.aging = {amber:am}; S.settings.defaultHold = rd; log(`${who()} updated rules`); render(); toast("Rules saved", "New limits apply to every save from now; past records are unchanged.", "good"); },
  checkImport(){ if (guard("importData")) return; const k = val("im-k"), imp = IMPORTS[k], rows = parseCsv($("im-t").value); if (!rows.length) return toast("Nothing to check", "Paste CSV or choose a file.", "bad");
    const body = rows[0].join(",").toLowerCase().startsWith(imp.head.split(",")[0]) ? rows.slice(1) : rows, seen = new Set();
    const res = body.map(c => { let e = imp.check(c); if (!e && k !== "retailers"){ const sn = c[0].toUpperCase(); if (seen.has(sn)) e = "serial repeated in this file"; seen.add(sn); } if (!e && k === "retailers"){ if (seen.has(c[0].toLowerCase())) e = "repeated in this file"; seen.add(c[0].toLowerCase()); } return {c, e}; });
    ctx.imp = {k, rows:res.filter(x => !x.e).map(x => x.c)};
    $("im-r").innerHTML = `<div class="note ${res.some(x => x.e) ? "warn" : "good"}" style="margin-top:10px"><b>${ctx.imp.rows.length} valid</b>, ${res.filter(x => x.e).length} with problems.${res.filter(x => x.e).length ? `<ul>${res.filter(x => x.e).slice(0, 10).map(x => `<li>${esc(x.c.join(", ").slice(0, 60))}: ${esc(x.e)}</li>`).join("")}</ul>` : ""}</div>${ctx.imp.rows.length ? `<button type="button" class="btn primary" data-action="doImport">Import ${ctx.imp.rows.length} rows</button>` : ""}`; },
  doImport(){ if (guard("importData")) return; const im = ctx.imp, store = {}; im.rows.forEach(c => IMPORTS[im.k].add(c, store)); Object.values(store).forEach(o => { o.delivery.amount = sum(o.delivery.uids.map(U), u => u.price); });
    recomputeMoney(); fillGaps(); log(`${who()} imported ${im.rows.length} ${IMPORTS[im.k].label.toLowerCase()} rows`); ctx.imp = null; render(); toast("Imported", `${im.rows.length} rows added.`, "good"); },
};
document.addEventListener("click", e => { const a = e.target.closest("[data-action]"); if (a && !a.disabled){ e.preventDefault(); const f = A[a.dataset.action]; if (f) f(a); } });
document.addEventListener("change", e => { const t = e.target;
  if (t.id === "fD"){ dFilter = t.value; render(); }
  const DFM = {dRid:"rid", dSales:"sales", dMid:"mid", dCol:"colour", dDue:"due"}; if (DFM[t.id]){ dF[DFM[t.id]] = t.value; if (t.id === "dMid") dF.colour = ""; render(); const f = $(t.id); if (f) f.focus(); }
  if (t.id === "scope"){ S.scopeAll = t.value === "all"; render(); } if (t.id === "iS"){ iFilter.st = t.value; iFilter.n = 50; render(); }
  if (t.dataset.spec){ const p = t.dataset.spec, k = t.id.slice(p.length + 1); fillSpec(p, k); if (p === "nl") drawColourGrid(); }
  if (t.id === "no-r") orderCtx();
  if (t.id === "ph-in") onPhotos(t);
  if (t.id === "dp-ho") $("dp-hof").style.display = t.checked ? "" : "none";
  if (t.dataset.pick !== undefined) countScan();
  if (t.dataset.sold !== undefined || t.id === "sl-d") slCount();
  if (t.id === "tr-m"){ const lab = TR_LAB[t.value] || "Booking ID / vehicle no.";
    $("tr-refl").textContent = lab; if (t.value === "Retailer pickup"){ $("tr-p").value = "Retailer"; $("tr-c").value = "0"; if (!$("tr-n").value) $("tr-n").value = "Retailer collected from warehouse"; } else { $("tr-p").value = "Us"; if ($("tr-n").value === "Retailer collected from warehouse") $("tr-n").value = ""; } }   // fixes QA-19
  if (t.id === "rc-m"){ const cash = t.value === "Cash"; $("rc-b").disabled = cash; $("rc-rl").textContent = cash ? "Cash receipt no." : t.value === "Cheque" ? "Cheque number" : t.value === "UPI" ? "UPI reference" : "UTR number"; }
  if (t.id === "im-k"){ const imp = IMPORTS[t.value]; $("im-h").innerHTML = `Columns: ${esc(imp.head)}<br>Example: ${esc(imp.sample)}`; $("im-t").placeholder = imp.head; $("im-r").replaceChildren(); }
  if (t.id === "im-f" && t.files[0]){ t.files[0].text().then(x => { $("im-t").value = x; }); }
  if (["wa-t1","wa-t2","wa-ag","wa-ev","wa-em"].includes(t.id)){ if (guard("alerts")) return; const st = S.settings.wa; st.countdown = [val("wa-t1"), val("wa-t2")]; st.agingAt = val("wa-ag"); st.eveningOnlyIfChanged = $("wa-ev").checked; st.emailFallback = $("wa-em").checked; log(`${who()} changed the WhatsApp schedule`); }
});
document.addEventListener("input", e => { const t = e.target;
  if (t.id === "gq") searchBox(t.value);
  if (t.id === "vs-t" && $("vs-go")){ const g = $("vs-go"); g.textContent = "Compare"; g.dataset.action = "compareVisit"; ctx.visit = null; }
  if (t.dataset.cq !== undefined) gridSum();
  if (t.id === "dQ"){ dF.q = t.value; const p = t.selectionStart; render(); const f = $("dQ"); f.focus(); f.setSelectionRange(p, p); }
  if (t.id === "iQ"){ iFilter.q = t.value; iFilter.n = 50; const p = t.selectionStart; render(); const f = $("iQ"); f.focus(); f.setSelectionRange(p, p); }
  if (t.id === "au-sn"){ const n = t.value.split(/[\n,;]+/).filter(x => x.trim()).length; $("au-cnt").textContent = plural(n, "serial"); const g = $("au-go"); g.textContent = "Check"; g.dataset.action = "checkUnits"; ctx.check = null; }
  if (["au-grn","au-bay"].includes(t.id) || t.dataset.spec === "au"){ const g = $("au-go"); if (g){ g.textContent = "Check"; g.dataset.action = "checkUnits"; ctx.check = null; } }
  if (["rc-a","rc-t","rc-d"].includes(t.id)) splitReceipt(); if (t.dataset.alloc !== undefined) sumReceipt();
});
/* v3.9: global search keys: Ctrl+K / Cmd+K focuses it (a modifier key, so no clash with typing or speech input, WCAG 2.1.4);
   arrows move through results, Esc closes (the popover also closes itself on Esc and outside clicks) */
document.addEventListener("keydown", e => { const t = e.target;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k" && !DLG().open){ e.preventDefault(); $("gq").focus(); $("gq").select(); return; }
  if (t.id === "gq" || (t.closest && t.closest("#gres"))){ const items = [...document.querySelectorAll("#gres .gitem")], i = items.indexOf(t);
    if (e.key === "Escape"){ gHide(); $("gq").focus(); e.preventDefault(); }
    else if (e.key === "ArrowDown" && items.length){ e.preventDefault(); items[Math.min(i + 1, items.length - 1)].focus(); }
    else if (e.key === "ArrowUp" && items.length){ e.preventDefault(); if (i <= 0) $("gq").focus(); else items[i - 1].focus(); }
    else if (e.key === "Enter" && t.id === "gq" && !e.isComposing && e.keyCode !== 229 && items.length){ e.preventDefault(); items[0].click(); } } });
/* clicking back into the box re-opens its results (the popover's light dismiss closed them on pointerdown) */
document.addEventListener("click", e => { if (e.target.id === "gq") searchBox(e.target.value); });
/* v3.9: copy buttons use Invoker Commands (command="--copy" commandfor=<text id>) + the Async Clipboard API,
   with the confirmation in the button's own role=status bubble (Modern Web Guidance: copy-button) */
const copyTimers = new WeakMap(); let lastCopyMsg = "";
function legacyCopy(text){ const prev = document.activeElement, f = Object.assign(document.createElement("textarea"), {value:text}); f.setAttribute("readonly", ""); f.style.cssText = "position:fixed;inset-block-start:0;opacity:0"; document.body.append(f); f.select();
  try { return document.execCommand("copy"); } finally { f.remove(); prev?.focus({preventScroll:true}); } }
async function copyText(button, target){ const text = target.innerText.trim() || target.textContent.trim(); if (!text) return; let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = legacyCopy(text); }
  const tip = button.nextElementSibling; clearTimeout(copyTimers.get(button)); button.removeAttribute("data-copied"); button.removeAttribute("data-failed");
  let msg = ok ? "Copied" : "Copy failed: open “See the message” and copy it by hand"; if (msg === lastCopyMsg) msg += "\u00A0"; lastCopyMsg = msg;
  tip.textContent = ""; void button.offsetWidth; button.setAttribute(ok ? "data-copied" : "data-failed", ""); requestAnimationFrame(() => (tip.textContent = msg));
  if (!ok){ const d = target.closest("details"); if (d) d.open = true; }
  copyTimers.set(button, setTimeout(() => { button.removeAttribute("data-copied"); button.removeAttribute("data-failed"); tip.textContent = ""; }, ok ? 2500 : 8000)); }
if (/Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.platform) && $("gqk")) $("gqk").textContent = "⌘ K";
if ("CommandEvent" in window) document.addEventListener("command", e => { if (e.command === "--copy") copyText(e.source, e.target); }, true);
else document.addEventListener("click", e => { if (e.defaultPrevented) return; const b = e.target.closest('button[command="--copy"]'); if (!b) return; const t = document.getElementById(b.getAttribute("commandfor")); if (t) copyText(b, t); });
/* v3.8: offline banner (the live app queues nothing; it says so plainly) */
function netState(first){ const off = !navigator.onLine, b = $("offline"); if (b) b.hidden = !off; if (!first) toast(off ? "You're offline" : "Back online", off ? "Hold dispatches, handovers and money entries until you're back online." : "You can carry on.", off ? "bad" : "good"); }
window.addEventListener("online", () => netState()); window.addEventListener("offline", () => netState());
document.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && e.target.id === "dp-scan"){ e.preventDefault(); A.scan(); }
  if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && e.target.id === "rp-s"){ e.preventDefault(); const v = val("rp-s").toUpperCase(), u = U(v); if (u && u.status === "delivered" && retOfUnit(u) === ctx.rid) MOD.ret(v); else fail(`${v} isn't unsold at this store.`); }
  if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && e.target.id === "sl-scan"){ e.preventDefault(); const v = val("sl-scan").toUpperCase(); $("sl-scan").value = ""; const b = document.querySelector(`[data-sold="${CSS.escape(v)}"]`);
    if (b){ b.checked = true; $("err").textContent = ""; slCount(); } else fail(`${v} isn't unsold at this store.`); } });
/* v3.8: shows what the sale will create before saving: amount and the payment due date */
function slCount(){ const box = $("sl-cnt"); if (!box) return; const us = [...document.querySelectorAll("[data-sold]:checked")].map(i => U(i.dataset.sold));
  if (!us.length){ box.textContent = "0 ticked"; return; } const r = Rt(ctx.rid), day = Number(val("sl-d") || 0), due = day + r.terms;
  box.innerHTML = `<b>${us.length} ticked</b> · ${rs(sum(us, u => u.price))} · payment due <b>${fmtD(due)}</b> (${r.terms} d after the sale date)${due < 0 ? ` <span class="down">already ${-due} d late: the sale date is more than ${r.terms} d ago</span>` : due === 0 ? ' <span class="down">due today</span>' : ""}`; }

/* ---------- render ---------- */
function render(){
  /* v4.5: a separate sign-in page; once signed in you stay signed in on that device until you sign out */
  if (!S.signedIn){ document.body.classList.add("out"); const lg = $("login"); lg.hidden = false; lg.innerHTML = loginView(); $("pageTitle").textContent = "Sign in"; return; }
  document.body.classList.remove("out"); $("login").hidden = true; $("login").replaceChildren();
  const r = route(), map = {dashboard:vDash, demand:vDemand, inventory:vInventory, delivery:vDelivery, payments:vPayments, aging:vAging, alerts:vAlerts, retailers:vRetailers, catalog:vCatalog, admin:vAdmin, profile:vProfile};
  if (map[r] && r !== "profile" && !canSee(r)){ location.replace("#dashboard"); toast("Not part of your work", `${PAGES.find(p => p[0] === r)[1]} isn't available for ${ROLES[role()]}.`); return; }
  const key = map[r] ? r : "dashboard", unread = myInbox().filter(n => !n.read).length, items = actionItems().length;
  const counts = {dashboard:items, demand:S.orders.filter(o => o.approval === "Pending").length, inventory:S.units.filter(u => u.status === "inspection").length, delivery:S.deliveries.filter(d => d.status === "dispatched").length, aging:S.returnRequests.filter(q => q.status === "Pending").length, alerts:unread};
  /* v4.0: sidebar with icons (desktop) = iOS tab bar with 4 role-specific tabs + More (phone) */
  const tabs = (TABS[role()] || TABS.viewer).filter(canSee), seen = PAGES.filter(([k]) => canSee(k)), cnt = k => counts[k] ? `<span class="count">${counts[k]}</span>` : "";
  const link = ([k, l], cls = "") => `<a href="#${k}" class="${[key === k ? "on" : "", cls].join(" ").trim()}" ${tabs.includes(k) ? `style="--tab:${tabs.indexOf(k)}"` : ""} ${key === k ? 'aria-current="page"' : ""}>${ICON[k] || ""}<span class="lbl">${l}</span>${cnt(k)}</a>`;
  const rest = seen.filter(([k]) => !tabs.includes(k));
  $("nav").innerHTML = `<div class="brand">E-Cycle Distribution<small>eSthira Mobility · internal</small></div>` + seen.map(p => link(p, tabs.includes(p[0]) ? "tab" : "")).join("") +
    (rest.length ? `<button type="button" class="moretab ${tabs.includes(key) || key === "profile" ? "" : "on"}" popovertarget="moreSheet" style="--tab:4">${ICON.more}<span class="lbl">More</span>${rest.some(([k]) => counts[k]) ? '<span class="count" aria-hidden="true">•</span>' : ""}</button>` : "");
  $("moreSheet").innerHTML = `<span class="grab" aria-hidden="true"></span><h2>More</h2>` + rest.map(p => link(p)).join("");
  const a = $("acctBtn"); a.innerHTML = `<span class="av" aria-hidden="true">${esc(initials(me().name))}</span><span class="an">${esc(me().name)}</span>`; a.setAttribute("aria-label", `Your profile: ${me().name}, ${ROLES[role()]}`); key === "profile" ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  $("sub").textContent = key === "profile" ? `${ROLES[role()]} · ${me().email || ""}` : `${weekday(0)}, ${fmtD(0)} 2026`;
  $("inboxBtn").innerHTML = `Inbox${unread ? ` <span class="count hot">${unread}</span>` : ""}`;
  $("pageTitle").textContent = key === "profile" ? "Profile" : PAGES.find(p => p[0] === key)[1]; if ($("edgeTitle")) $("edgeTitle").textContent = $("pageTitle").textContent; window.__navKey = key; $("view").innerHTML = map[key](); S.flash = null; nameTables($("view")); oneFilled($("view"));
}
/* v4.1: screen changes animate with a View Transition (forward / back by menu order); focus moves to the new
   title once it settles (Modern Web Guidance: same-document-transitions). No animation with Reduce Motion. */
const navIndex = k => PAGES.findIndex(p => p[0] === k);
window.addEventListener("hashchange", () => { const g = $("gq"); if (g){ g.value = ""; gHide(); } const ms = $("moreSheet"); if (ms && ms.matches(":popover-open")) ms.hidePopover();
  const prev = window.__navKey, cameFromNav = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest("#nav, #moreSheet"));
  const update = () => { render(); window.scrollTo(0, 0); };
  const toTitle = () => { if (cameFromNav){ const h = $("pageTitle"); h.setAttribute("tabindex", "-1"); h.focus({preventScroll:true}); } };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches || DLG().open){ update(); toTitle(); return; }
  const next = (location.hash.slice(1) || "dashboard"), dir = navIndex(next) >= navIndex(prev) ? "forward" : "back";
  let vt; try { vt = document.startViewTransition({update, types:[dir]}); } catch { vt = document.startViewTransition(update); }
  vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});   // a newer navigation skips this one: expected, not an error
  vt.finished.then(toTitle, toTitle); });
/* v4.1: the floating tab bar minimises while scrolling down and comes back on the way up (phones) */
{ let lastY = scrollY, ticking = false;
  addEventListener("scroll", () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { const y = scrollY, n = $("nav");
    if (n){ if (y > lastY + 6 && y > 120) n.classList.add("mini"); else if (y < lastY - 6 || y < 60) n.classList.remove("mini"); }
    lastY = y; ticking = false; }); }, {passive:true}); }
