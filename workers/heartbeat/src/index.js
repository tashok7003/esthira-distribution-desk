// Cloudflare Worker, run by a daily cron. Writes one heartbeat row in each Supabase project so the free
// projects never pause (they pause after about 7 days without activity). PRD v2.7 §25, REQ-ARC.
// Secrets (set with `wrangler secret put`, never in the repo): SUPABASE_URL_STAGING, SUPABASE_SERVICE_KEY_STAGING,
// SUPABASE_URL_PROD, SUPABASE_SERVICE_KEY_PROD. Later phases add the morning checks (backup ran, alerts ran).

async function ping(url, key, label) {
  if (!url || !key) return `${label}: not configured`;
  const r = await fetch(`${url}/rest/v1/rpc/heartbeat_ping`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_source: "cf-worker" }),
  });
  return `${label}: ${r.ok ? "ok" : "failed " + r.status}`;
}

async function run(env) {
  const out = await Promise.all([
    ping(env.SUPABASE_URL_STAGING, env.SUPABASE_SERVICE_KEY_STAGING, "staging"),
    ping(env.SUPABASE_URL_PROD, env.SUPABASE_SERVICE_KEY_PROD, "production"),
  ]);
  console.log(out.join(" · "));
  if (out.some(x => x.includes("failed"))) throw new Error(out.join(" · ")); // shows as a failed run in the dashboard
  return out;
}

export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(run(env)); },
  // no public page: any visit gets 404, so the service keys can't be used from outside
  async fetch() { return new Response("Not found", { status: 404 }); },
};
