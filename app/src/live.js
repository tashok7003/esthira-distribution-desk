/* ===================================================================
   E-Cycle Distribution Desk · production data layer (Phase 1)
   The screens are the prototype's (views.js, modals.js, account.js), unchanged.
   This file replaces the prototype's sample data (seed) and its in-page actions (OPS) with Supabase:
   - load(): reads the tables row-level security lets this person see, into the same S shape the screens expect
   - OPS.*: one database function call each (supabase/migrations), then a fresh load()
   - sign-in: Google through Supabase Auth; the Gmail must be on the team list (public.link_me)
   Parts not connected yet refuse with a clear sentence instead of changing only this browser's copy.
   =================================================================== */
const LIVE = {
  envs: {
    staging:    {url: "https://pkluzbafskzkkbefapyg.supabase.co", key: "sb_publishable_9Wfle8IhYPfUVQTJ4cQ1bg_dj6-e7L3"},
    production: {url: "https://bsjjvmqhvkwhuvzmxbjd.supabase.co", key: "sb_publishable_It_fQhcCLcqD5h7whVp6Vw_UyQgJUYO"}
  },
  // the production address is set when Cloudflare Pages exists; every other address (previews, branches) uses staging
  prodHosts: ["esthira-distribution-desk.ashokdevamani7003.workers.dev"],
  sb: null, busy: false, uuid: {}
};
const NOT_YET = "This part isn't connected to the database yet. It arrives in a later build phase; nothing was saved.";

/* ---------- dates: the database stores real dates; the screens count days from today (core.js BASE) ---------- */
const istIso = ts => new Date(new Date(ts).getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
const dayOfTs = ts => ts ? dayOfIso(istIso(ts)) : 0;
const rupees = paise => paise == null ? null : Number(paise) / 100;
const paise = rs => rs == null || Number.isNaN(rs) ? null : Math.round(rs * 100);

/* ---------- reading ---------- */
async function q(table, opts = {}){
  let r = LIVE.sb.from(table).select(opts.select || "*");
  if (opts.order) r = r.order(opts.order, {ascending: opts.asc !== false});
  if (opts.limit) r = r.limit(opts.limit);
  const {data, error} = await r; if (error) throw new Error(`${table}: ${error.message}`); return data || [];
}
async function load(){
  const [team, users, wa, models, colours, specs, prices, rets, rhist, changes, act, inbox, settings] = await Promise.all([
    q("team"), q("app_users"), q("wa_recipients"), q("models", {order: "name"}), q("model_colours"), q("model_specs"),
    q("price_history", {order: "id"}), q("retailers", {order: "name"}), q("retailer_history", {order: "id"}),
    q("change_requests", {order: "day"}), q("activity", {order: "id", asc: false, limit: 500}), q("inbox", {order: "id", asc: false, limit: 300}),
    q("settings")]);
  const mail = Object.fromEntries(users.map(u => [u.id, u.email]));
  S.users = team.map(u => ({id: u.id, name: u.name, role: u.role, active: u.active, email: mail[u.id] || ""}));
  S.models = models.map(m => ({id: m.id, name: m.name, code: m.code, price: rupees(m.price_paise), active: m.active,
    colours: colours.filter(c => c.model_id === m.id).map(c => ({name: c.name, hex: c.hex, active: c.active})),
    specs: specs.filter(s => s.model_id === m.id).map(s => [s.gear, s.speed, s.motor]),
    priceHistory: prices.filter(p => p.model_id === m.id).map(p => ({day: dayOfIso(p.day), price: rupees(p.price_paise), reason: p.reason, by: p.by_name, approvedBy: p.approved_by_name}))}));
  const hist = (rid, kind) => rhist.filter(h => h.retailer_id === rid && h.kind === kind).map(h => ({day: dayOfIso(h.day),
    from: kind === "limit" ? rupees(h.from_value) : Number(h.from_value), to: kind === "limit" ? rupees(h.to_value) : Number(h.to_value), reason: h.reason, by: h.by_name, approvedBy: h.approved_by_name}));
  S.retailers = rets.map(r => ({id: r.id, name: r.name, city: r.city, owner: r.owner, wa: r.wa, gstin: r.gstin, sales: r.sales_id,
    terms: r.terms, holdDays: r.hold_days, limit: rupees(r.limit_paise), active: r.active, optIn: r.opt_in, onboarded: dayOfIso(r.onboarded),
    termsHistory: hist(r.id, "terms"), holdHistory: hist(r.id, "hold"), limitHistory: hist(r.id, "limit")}));
  LIVE.uuid = {};
  S.changes = changes.map(c => { LIVE.uuid[c.no] = c.id; const money = c.kind === "price" || c.kind === "limit";
    return {id: c.no, kind: c.kind, target: c.model_id || c.retailer_id, value: money ? rupees(c.value) : Number(c.value), reason: c.reason,
      by: c.by_name, byId: c.by_id, day: dayOfIso(c.day), status: c.status, decidedBy: c.decided_by_name, why: c.why}; });
  S.activity = act.toReversed().map(a => ({day: dayOfTs(a.at), seq: Number(a.id), text: a.text, by: a.by_name}));
  S.inbox = inbox.toReversed().map(n => ({id: "n" + n.id, day: dayOfTs(n.at), seq: Number(n.id), to: S.me, text: n.text, kind: n.kind, read: n.read}));
  const st = (settings[0] || {}).data || {};
  Object.assign(S.settings, st, {wa: {...S.settings.wa, ...(st.wa || {}),
    recipients: wa.map(w => ({id: w.id, name: w.name, userId: w.user_id, wa: w.wa, optIn: w.opt_in, active: w.active}))}});
}

/* ---------- writing: one database function per action ---------- */
async function act(fn, args, map){
  if (LIVE.busy) return "Still saving the last change. Wait a moment.";
  if (!navigator.onLine) return "You're offline. Nothing was saved; try again when you're back online.";
  LIVE.busy = true;
  try {
    const {data, error} = await LIVE.sb.rpc(fn, args || {});
    if (error){
      if (error.code === "42501"){ toast("Not allowed", error.message, "bad"); closeModal(); return "x"; }
      return error.message || "That didn't save. Try again.";
    }
    await load();
    return map ? map(data) : (data == null ? null : data);
  } catch (e){ return "That didn't save (" + (e.message || "no connection") + "). Try again."; }
  finally { LIVE.busy = false; }
}
const num = v => Number.isNaN(v) || v == null ? -1 : v;   // an empty or invalid number reaches the database as -1, so its range check answers

const LIVE_OPS = {
  saveUser: u => act("save_user", {p_id: u.id || null, p_name: u.name, p_role: u.role, p_email: u.email}, () => null),
  toggleUser: id => act("toggle_user", {p_id: id}),
  saveMyWhatsApp: (w, o) => act("save_my_whatsapp", {p_wa: w, p_opt_in: !!o}),
  requestChange: (kind, target, value, reason) => act("request_change", {p_kind: kind, p_target: target,
    p_value: Number.isNaN(value) ? null : (kind === "price" || kind === "limit" ? paise(value) : value), p_reason: reason}, d => ({c: {id: d.no}})),
  decideChange: (id, yes, why) => act("decide_change", {p_id: LIVE.uuid[id] || id, p_ok: !!yes, p_why: why || ""}),
  addColour: (mid, name, hex) => act("add_colour", {p_model: mid, p_name: name, p_hex: hex}),
  toggleColour: (mid, name) => act("toggle_colour", {p_model: mid, p_name: name}),
  saveSpecs: (mid, specs) => act("save_specs", {p_model: mid, p_specs: specs}),
  addModel: (name, code, price, colourName, hex, specs) => act("add_model", {p_name: name, p_code: code, p_price: Number.isNaN(price) ? null : paise(price),
    p_colour: colourName, p_hex: hex, p_specs: specs}, () => null),
  toggleModel: mid => act("toggle_model", {p_model: mid}),
  saveRetailer: r => act("save_retailer", {p: {id: r.id || null, name: r.name, city: r.city, owner: r.owner || "", wa: r.wa, gstin: r.gstin,
    sales_id: r.sales || null, terms: num(r.terms), hold_days: num(r.holdDays), limit_paise: Number.isNaN(r.limit) || r.limit == null ? -1 : paise(r.limit), opt_in: !!r.optIn}},
    d => d.termsPending ? {termsPending: true} : null),
  toggleRetailer: id => act("toggle_retailer", {p_id: id}),
  async signOut(all){ try { await LIVE.sb.rpc("log_sign_out", {all_devices: !!all}); await LIVE.sb.auth.signOut({scope: all ? "global" : "local"}); } catch {}
    S.signedIn = false; S.loginError = ""; return null; }
};
// read-only helpers the screens use stay as they are; every other action refuses until its phase connects it
const READ_ONLY = new Set(["exposure", "autoApprovable", "approvalContext", "checkSerials", "saleChecks", "compareVisit", "handoverChecks", "defaultAlloc"]);
Object.keys(OPS).forEach(k => { if (!LIVE_OPS[k] && !READ_ONLY.has(k)) OPS[k] = () => NOT_YET; });
Object.assign(OPS, LIVE_OPS);

/* ---------- screen handlers that read an action's result at once (the prototype's were synchronous) ---------- */
const after = (r, good, title, msg) => { if (r === "x") return; if (typeof r === "string" && !good(r)) return toast(title || "Not saved", r, "bad"); render(); if (msg) toast(...msg(r)); };
Object.assign(A, {
  async signInStart(){
    const {error} = await LIVE.sb.auth.signInWithOAuth({provider: "google", options: {redirectTo: location.origin + location.pathname, queryParams: {prompt: "select_account"}}});
    if (error){ S.loginError = "Google sign-in didn't start: " + error.message; render(); } },
  async signOut(){ await OPS.signOut(false); closeModal(); history.replaceState(null, "", "#dashboard"); render(); },
  async doSignOutAll(){ await OPS.signOut(true); closeModal(); history.replaceState(null, "", "#dashboard"); render(); toast("Signed out everywhere", "Every device must sign in again."); },
  async saveMyWa(){ const on = $("pf-o").checked, r = await OPS.saveMyWhatsApp(val("pf-w").trim(), on);
    after(r, () => false, "Not saved", () => ["WhatsApp saved", on ? "Your alerts and digests come to this number." : "Saved. You won't get WhatsApp messages until you opt in.", "good"]); },
  async toggleColour(e){ const r = await OPS.toggleColour(e.dataset.mid, e.dataset.c);
    after(r, x => x === "removed", "Not saved", x => [x === "removed" ? "Colour removed" : "Colour updated", x === "removed" ? "It was never used, so it was deleted." : "Used colours are retired, not deleted, to keep history."]); },
  async toggleModel(e){ after(await OPS.toggleModel(e.dataset.mid), () => false); },
  async toggleRetailer(e){ after(await OPS.toggleRetailer(e.dataset.id), () => false, "Can't deactivate"); },
  async toggleUser(e){ after(await OPS.toggleUser(e.dataset.id), () => false, "Can't do that"); },
  async readAll(){ after(await act("mark_inbox_read"), () => false); },
  // not connected yet (Phases 5-6): say so instead of changing only this browser's copy
  saveSettings: () => toast("Not connected yet", NOT_YET, "bad"), runDigest: () => toast("Not connected yet", NOT_YET, "bad"),
  runAlerts: () => toast("Not connected yet", NOT_YET, "bad"), toggleRecipient: () => toast("Not connected yet", NOT_YET, "bad"),
  doRecipient: () => fail(NOT_YET), checkImport: () => toast("Not connected yet", NOT_YET, "bad")
});

/* ---------- start ---------- */
async function boot(){
  seed();                                   // the prototype's settings shape and constants; its sample rows are cleared below
  Object.assign(S, {users: [], models: [], retailers: [], units: [], orders: [], deliveries: [], receipts: [], adjust: [], returns: [], returnRequests: [],
    changes: [], visits: [], stockLog: [], inbox: [], wa: [], activity: [], alertLog: [], me: null, signedIn: false, loginError: ""});
  S.settings.wa.recipients = [];
  const test = window.ECD_TEST, env = test ? test : LIVE.envs[LIVE.prodHosts.includes(location.hostname) ? "production" : "staging"];
  LIVE.sb = supabase.createClient(env.url, env.key, test ? {accessToken: async () => test.token} : {auth: {persistSession: true, detectSessionInUrl: true, flowType: "pkce"}});
  $("view").textContent = "Loading…";
  if (!test){
    const {data} = await LIVE.sb.auth.getSession();
    if (!data.session){ $("view").replaceChildren(); render(); return; }
    LIVE.sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT" && S.signedIn){ S.signedIn = false; render(); } });
  }
  const {data: me, error} = await LIVE.sb.rpc("link_me");
  if (error){ S.loginError = error.message; if (!test) await LIVE.sb.auth.signOut({scope: "local"}); $("view").replaceChildren(); render(); return; }
  S.me = me.id; S.signedIn = true; S.signedInAt = nowStamp();
  try { await load(); } catch (e){ $("view").textContent = "Couldn't load the data: " + e.message + ". Reload the page; if it keeps happening, tell the Admin."; return; }
  if (location.search.includes("code=")) history.replaceState(null, "", location.pathname + (location.hash || "#dashboard"));
  render(); netState(true);
}
