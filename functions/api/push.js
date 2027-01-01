// Forwards push messages that the admin dashboard has already encrypted and signed.
// It holds no keys. Only an admin (checked with Supabase) can use it, and only towards known push services.
const SUPABASE_URL = "https://bgasxzeylrardvttdtzb.supabase.co";
const SUPABASE_KEY = "sb_publishable_i7nTJtYlQsYFICn-e2Dn7Q_5mSt0-_o";
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

function unb64u(s) {
  s = String(s).replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost({ request }) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!/^[A-Za-z0-9._-]{20,4000}$/.test(token)) return json({ error: "not_allowed" }, 401);
  const check = await fetch(SUPABASE_URL + "/rest/v1/rpc/is_admin", {
    method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: "{}"
  });
  if (!check.ok || (await check.json()) !== true) return json({ error: "not_allowed" }, 403);

  let items;
  try { items = (await request.json()).items; } catch (e) { return json({ error: "bad_request" }, 400); }
  if (!Array.isArray(items) || !items.length || items.length > 100) return json({ error: "bad_request" }, 400);

  const results = await Promise.all(items.map(async (it) => {
    try {
      const url = new URL(it.endpoint);
      if (url.protocol !== "https:" || !PUSH_HOSTS.test(url.hostname)) return { id: it.id, status: 0, error: "host" };
      if (typeof it.authorization !== "string" || !/^vapid t=[A-Za-z0-9._-]+, k=[A-Za-z0-9_-]+$/.test(it.authorization)) return { id: it.id, status: 0, error: "auth" };
      const body = unb64u(it.body);
      if (body.length > 4096) return { id: it.id, status: 0, error: "size" };
      const r = await fetch(url.toString(), {
        method: "POST",
        headers: { Authorization: it.authorization, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal" },
        body
      });
      return { id: it.id, status: r.status };
    } catch (e) { return { id: it.id, status: 0, error: "network" }; }
  }));
  return json({ results });
}

export function onRequest() { return new Response(null, { status: 405 }); }
