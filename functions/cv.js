// Cloudflare Pages Function for /cv?s=… (a CV shared by link).
// Apps like WhatsApp, Facebook, LinkedIn and Viber read the page's preview tags without running JavaScript,
// so this adds the person's name, job title and a template picture to the page before it is sent.
// It only reads CVs the owner chose to share, through the database function public_cv().

const SUPABASE_URL = "https://bgasxzeylrardvttdtzb.supabase.co";
const SUPABASE_KEY = "sb_publishable_i7nTJtYlQsYFICn-e2Dn7Q_5mSt0-_o"; // public key, protected by Row Level Security
const TEMPLATES = ["klasik", "modern", "elegant", "kompakt", "afat", "krijues", "teknik", "ekzekutiv", "minimal", "europian", "akademik", "sezonal"];

function clip(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1).trim() + "…" : s;
}

async function findCv(slug) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_cv`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ slug })
    });
    if (!r.ok) return null;
    const c = await r.json();
    if (!c || typeof c !== "object") return null;
    const d = c.data && typeof c.data === "object" ? c.data : {};
    return { template_id: c.template_id, language: c.language, name: d.name || c.title, title: d.title || "" };
  } catch (e) {
    return null;
  }
}

export async function onRequestGet(context) {
  const { request, next } = context;
  const page = await next();
  const url = new URL(request.url);
  const slug = url.searchParams.get("s") || "";
  const ct = page.headers.get("content-type") || "";
  if (!ct.includes("text/html")) return page;

  const cv = /^[a-z0-9]{6,20}$/.test(slug) ? await findCv(slug) : null;
  const en = cv && cv.language === "en";
  const name = cv ? clip(cv.name, 60) : "";
  const job = cv ? clip(cv.title, 70) : "";
  const tpl = cv && TEMPLATES.includes(cv.template_id) ? cv.template_id : "default";

  const title = cv
    ? (name ? name + (job ? " · " + job : "") + " · CV" : (en ? "CV on Rezyme.al" : "CV në Rezyme.al"))
    : (en ? "CV on Rezyme.al" : "CV në Rezyme.al");
  const desc = cv
    ? (en ? `View ${name || "this"} CV, made with Rezyme.al. Build your own professional CV for free, in Albanian and English.`
          : `Shiko CV-në${name ? " e " + name : ""}, krijuar me Rezyme.al. Krijo edhe ti CV-në tënde profesionale falas, në shqip dhe anglisht.`)
    : "Krijo CV-në tënde profesionale falas, në shqip dhe anglisht. · Build your CV for free.";
  const image = `${url.origin}/img/share/cv-${tpl}.jpg`;
  const pageUrl = `${url.origin}/cv${slug ? "?s=" + encodeURIComponent(slug) : ""}`;

  const set = (sel, value) => ({ element(el) { el.setAttribute("content", value); } });
  const res = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title + " · Rezyme.al"); } })
    .on('meta[name="description"]', set("description", desc))
    .on('meta[property="og:title"]', set("og:title", title))
    .on('meta[property="og:description"]', set("og:description", desc))
    .on('meta[property="og:image"]', set("og:image", image))
    .on('meta[property="og:url"]', set("og:url", pageUrl))
    .on('meta[property="og:locale"]', set("og:locale", en ? "en_GB" : "sq_AL"))
    .on('meta[name="twitter:title"]', set("twitter:title", title))
    .on('meta[name="twitter:description"]', set("twitter:description", desc))
    .on('meta[name="twitter:image"]', set("twitter:image", image))
    .on("html", { element(el) { if (cv) el.setAttribute("lang", en ? "en" : "sq"); } })
    .transform(page);

  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=60");
  return new Response(res.body, { status: res.status, headers });
}
