// Visitor statistics: the site sends a page view (or a 30-second "still here" signal) here.
// This adds the visitor's country from Cloudflare and passes it to the database. No IP address is stored.
const SUPABASE_URL = "https://bgasxzeylrardvttdtzb.supabase.co";
const SUPABASE_KEY = "sb_publishable_i7nTJtYlQsYFICn-e2Dn7Q_5mSt0-_o";
const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|uptime/i;

export async function onRequestPost({ request }) {
  const ua = request.headers.get("user-agent") || "";
  if (BOTS.test(ua)) return new Response(null, { status: 204 });
  let b;
  try { b = await request.json(); } catch (e) { return new Response(null, { status: 400 }); }
  if (!b || typeof b.sid !== "string" || typeof b.path !== "string") return new Response(null, { status: 400 });
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : null);
  const body = {
    sid: str(b.sid, 32),
    path: str(b.path, 120),
    ref_host: str(b.ref, 120),
    source: str(b.source, 40),
    device: str(b.device, 12),
    country: (request.cf && request.cf.country) || null,
    view: b.view !== false
  };
  const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
  const auth = request.headers.get("x-rz-auth");
  headers.Authorization = "Bearer " + (auth && /^[A-Za-z0-9._-]{20,4000}$/.test(auth) ? auth : SUPABASE_KEY);
  try {
    await fetch(SUPABASE_URL + "/rest/v1/rpc/track_hit", { method: "POST", headers, body: JSON.stringify(body) });
  } catch (e) { /* statistics must never break the site */ }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export function onRequest() {
  return new Response(null, { status: 405 });
}
