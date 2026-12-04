/* account.js (v4.5): sign-in page, profile page, access by Gmail.
   Ashok, 29 Nov: a separate sign-in page; no sign-up page (Admin adds each person's Gmail);
   people stay signed in on their device; every person has a profile page.
   Production: Supabase Auth with Google. Only Gmail addresses on the users list may sign in
   (checked in the database, not only on screen); sessions refresh on their own. */
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
const weekday = d => new Date(BASE + d * 864e5).toLocaleDateString("en-IN", {timeZone:"UTC", weekday:"long"});
const GMAIL = /^[a-z0-9](?:[a-z0-9.+_-]{0,62}[a-z0-9])?@gmail\.com$/i;
const nowStamp = () => `${fmtD(0)} 2026, ${new Date().toTimeString().slice(0, 5)}`;

function loginView(){
  return `<div class="lcard">
    <div class="lmark" aria-hidden="true">${ICON.delivery || ""}</div>
    <h1 id="lt">E-Cycle Distribution Desk</h1>
    <p class="lsub">eSthira Mobility · internal</p>
    <button type="button" class="btn primary lbtn" data-action="signInStart">Sign in with Google</button>
    <p class="lhint">Use the Gmail address your Admin added for you. There is no sign-up: if you can't get in, ask your Admin for access.</p>
    <p class="lhint">You stay signed in on this device until you sign out.</p>
    ${S.loginError ? `<div class="note bad lerr" role="alert">${esc(S.loginError)}</div>` : ""}
    <p class="lproto">Prototype v4.8 · sample data · WhatsApp sending is simulated</p></div>`;
}

Object.assign(OPS, {
  /* the only way in: a Google account whose Gmail is on the users list and active */
  signIn(email){
    const e = String(email || "").trim().toLowerCase();
    if (!GMAIL.test(e)) return "Sign in with a Gmail account.";
    const u = S.users.find(x => (x.email || "").toLowerCase() === e);
    if (!u) return `${e} isn't on the team list. Ask your Admin to add this Gmail address.`;
    if (!u.active) return `Access for ${e} has been turned off. Ask your Admin if this is a mistake.`;
    S.me = u.id; S.signedIn = true; S.signedInAt = nowStamp(); S.scopeAll = false; S.loginError = "";
    log(`${u.name} signed in`); return null; },
  signOut(all){ if (!S.signedIn) return null; log(`${me().name} signed out${all ? " on all devices" : ""}`); S.signedIn = false; S.loginError = ""; return null; },
  /* each person keeps their own WhatsApp number and opt-in (Admin still manages the list on Alerts) */
  saveMyWhatsApp(w, optIn){
    const list = S.settings.wa.recipients, mine = list.find(r => r.userId === S.me);
    if (!w){ if (mine){ mine.active = false; log(`${who()} removed their WhatsApp number`); } return null; }
    if (!/^\+?[0-9 ]{10,16}$/.test(w)) return "Enter a valid number, e.g. +91 98450 12345.";
    const norm = w.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]/.test(norm)) return "An Indian mobile number starts with 6, 7, 8 or 9.";
    if (list.some(r => r !== mine && r.active && r.wa.replace(/\D/g, "").slice(-10) === norm)) return "That number belongs to someone else on the list.";
    if (mine) Object.assign(mine, {wa:w.trim(), optIn:!!optIn, active:true});
    else list.push({id:"w" + seq(), name:me().name, userId:S.me, wa:w.trim(), optIn:!!optIn, active:true});
    log(`${who()} updated their WhatsApp (${optIn ? "opted in" : "not opted in"})`); return null; }
});

/* Admin adds people by Gmail (no sign-up page) */
const saveUserV44 = OPS.saveUser;
OPS.saveUser = u => {
  const e = String(u.email || "").trim().toLowerCase();
  if (!GMAIL.test(e)) return "Gmail address: enter the person's Gmail, e.g. name@gmail.com.";
  if (S.users.some(x => x.id !== u.id && (x.email || "").toLowerCase() === e)) return "That Gmail address is already on the team list.";
  return saveUserV44({...u, email:e});
};
MOD.user = id => { const u = id ? S.users.find(x => x.id === id) : {name:"", role:"", email:""}; ctx.id = id || null;
  openModal(`<h2>${id ? "Edit" : "Add"} user</h2><div class="form">
    <div class="row"><div><label for="us-n">Name</label><input id="us-n" value="${esc(u.name)}" autocomplete="off"></div><div><label for="us-r">Role</label><select id="us-r">${opt(Object.entries(ROLES), u.role, "Choose")}</select></div></div>
    <div><label for="us-e">Gmail address (used to sign in)</label><input id="us-e" type="email" value="${esc(u.email || "")}" placeholder="name@gmail.com" autocomplete="off" spellcheck="false"></div>
    <div class="note small">${id ? "Changing the Gmail address signs them out; they sign in again with the new one." : "They can sign in with Google straight away. There is no invitation email and no sign-up page: tell them the app's address."}</div></div>${foot("Save user","doUser")}`); };

Object.assign(A, {
  doUser(){ const prev = ctx.id && S.users.find(x => x.id === ctx.id), oldMail = prev && prev.email;
    ok(OPS.saveUser({id:ctx.id || undefined, name:val("us-n"), role:val("us-r"), email:val("us-e")}), () => {
      const u = S.users.find(x => (x.email || "") === val("us-e").trim().toLowerCase());
      toast("User saved", ctx.id ? (oldMail !== (u && u.email) ? "New Gmail saved; they sign in with it next time." : "Their screens and permissions apply from their next action.") : `${val("us-n")} can now sign in with Google using ${val("us-e").trim().toLowerCase()}.`, "good"); }); },
  /* prototype stand-in for Google's account chooser */
  signInStart(){ openModal(`<h2>Choose an account</h2><p class="small muted">Prototype: this stands in for Google's account picker. Pick a sample person to see the app as them.</p>
    <ul class="pickacct">${S.users.map(u => `<li><button type="button" class="acctpick" data-action="signInAs" data-email="${esc(u.email || "")}"><span class="av" aria-hidden="true">${esc(initials(u.name))}</span><span><b>${esc(u.name)}</b><span class="muted small">${esc(u.email || "")} · ${ROLES[u.role]}${u.active ? "" : " · access turned off"}</span></span></button></li>`).join("")}
    <li><button type="button" class="acctpick" data-action="signInAs" data-email="someone.new@gmail.com"><span class="av" aria-hidden="true">?</span><span><b>Someone not on the team</b><span class="muted small">someone.new@gmail.com</span></span></button></li></ul>
    <div class="foot"><button type="button" class="btn" data-action="close">Cancel</button></div>`); },
  signInAs(e){ const r = OPS.signIn(e.dataset.email); closeModal(); if (r){ S.loginError = r; render(); return; }
    history.replaceState(null, "", "#dashboard"); render(); toast(`Signed in as ${me().name}`, `${ROLES[role()]}. You stay signed in on this device.`, "good"); },
  signOut(){ OPS.signOut(false); closeModal(); history.replaceState(null, "", "#dashboard"); render(); },
  signOutAll(){ MOD.confirmSignOutAll(); },
  doSignOutAll(){ OPS.signOut(true); closeModal(); history.replaceState(null, "", "#dashboard"); render(); toast("Signed out everywhere", "Every device must sign in again."); },
  saveMyWa(){ const r = OPS.saveMyWhatsApp(val("pf-w").trim(), $("pf-o").checked); if (r) return toast("Not saved", r, "bad"); render(); toast("WhatsApp saved", $("pf-o").checked ? "Your alerts and digests come to this number." : "Saved. You won't get WhatsApp messages until you opt in.", "good"); }
});
MOD.confirmSignOutAll = () => openModal(`<h2>Sign out on all devices?</h2><p>You'll be signed out here and on every other phone or computer, for example one that was lost. You can sign in again with Google.</p>${foot("Sign out everywhere","doSignOutAll")}`);

const ROLE_JOB = {admin:"Runs the setup: users, rules, prices, imports. Can do everything.", saleshead:"Approves orders and moves, watches every retailer and the team's collections.",
  sales:"Takes orders, records sales and store visits, follows up payments for your own retailers.", assembly:"Logs finished cycles by serial and inspects returns.",
  logistics:"Dispatches by scanning, confirms handovers with photos, books returns.", finance:"Records receipts, approves price and terms changes, follows up overdue payments.", viewer:"Sees the numbers; changes nothing."};

function vProfile(){
  const u = me(), own = S.settings.wa.recipients.find(r => r.userId === S.me && r.active), mine = S.activity.filter(a => a.by === u.name).toSorted((a, b) => b.seq - a.seq).slice(0, 10);
  const myRet = role() === "sales" ? S.retailers.filter(r => r.sales === S.me && r.active !== false) : [];
  const screens = PAGES.filter(([k]) => canSee(k)).map(p => p[1]);
  return `<div class="grid two">
  <div class="card"><div class="pfhead"><span class="av big" aria-hidden="true">${esc(initials(u.name))}</span><div><h2>${esc(u.name)}</h2><div class="muted">${ROLES[role()]}</div></div></div>
    <dl class="pfdl"><dt>Gmail (sign-in)</dt><dd>${esc(u.email || "-")} <span class="muted small">· set by Admin</span></dd>
      <dt>Your job here</dt><dd>${ROLE_JOB[role()] || ""}</dd>
      <dt>Your screens</dt><dd>${screens.join(", ")}</dd>
      ${myRet.length ? `<dt>Your retailers (${myRet.length})</dt><dd>${myRet.map(r => esc(r.name)).join(", ")}</dd>` : ""}</dl>
    <p class="hint">To change your name, role or Gmail, ask your Admin.</p></div>
  <div class="card"><h2>WhatsApp alerts</h2><p class="hint">Your digests and stock / payment alerts come to this number. We only send; replies are read by a person.</p>
    <div class="row"><div><label for="pf-w">Your WhatsApp number</label><input id="pf-w" inputmode="tel" value="${esc(own ? own.wa : "")}" placeholder="+91 9xxxx xxxxx"></div><div></div></div>
    <label class="check"><input type="checkbox" id="pf-o" ${own && own.optIn ? "checked" : ""}> I agree to get business messages on WhatsApp</label>
    <div class="actions" style="margin-top:10px"><button type="button" class="btn primary" data-action="saveMyWa">Save</button></div></div></div>
  <div class="grid two" style="margin-top:14px">
  <div class="card"><h2>Your recent activity</h2>${mine.length ? `<ul class="list">${mine.map(a => `<li><span>${esc(a.text)}</span><span class="muted small">${fmtD(a.day)}</span></li>`).join("")}</ul>` : '<p class="muted">Nothing yet.</p>'}</div>
  <div class="card"><h2>Signed in</h2><p>On this device since <b>${esc(S.signedInAt || "-")}</b>. You stay signed in until you sign out.</p>
    <p class="hint">Light or dark follows your device's setting.</p>
    <div class="actions"><button type="button" class="btn primary" data-action="signOut">Sign out</button><button type="button" class="btn danger" data-action="signOutAll">Sign out on all devices</button></div></div></div>`;
}
