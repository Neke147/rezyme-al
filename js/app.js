/* Rezyme.al: connection to Supabase (accounts and saved CVs), shared by every page.
   Needs the supabase-js script loaded before this file. */
(function () {
  var SUPABASE_URL = "https://bgasxzeylrardvttdtzb.supabase.co";
  var SUPABASE_KEY = "sb_publishable_i7nTJtYlQsYFICn-e2Dn7Q_5mSt0-_o"; // public key: safe in the browser, the database is protected by Row Level Security

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    }
  } catch (e) { sb = null; }

  function lang() { return (document.documentElement.lang || "sq").slice(0, 2) === "en" ? "en" : "sq"; }
  function t(sq, en) { return lang() === "en" ? en : sq; }

  /* Show or hide header buttons for signed-in and signed-out visitors. */
  function paintHeader(user) {
    document.querySelectorAll("[data-auth]").forEach(function (el) {
      var want = el.getAttribute("data-auth");
      el.hidden = want === "in" ? !user : !!user;
    });
  }

  var userPromise = sb ? sb.auth.getSession().then(function (r) { return r.data && r.data.session ? r.data.session.user : null; }).catch(function () { return null; }) : Promise.resolve(null);
  userPromise.then(paintHeader);
  if (sb) sb.auth.onAuthStateChange(function (_e, session) { paintHeader(session ? session.user : null); });

  /* Friendly messages for the errors people actually hit. */
  function errorText(err) {
    var m = String((err && (err.message || err.error_description)) || err || "");
    if (/invalid login credentials/i.test(m)) return t("Email-i ose fjalëkalimi nuk është i saktë.", "The email or password is not correct.");
    if (/email not confirmed/i.test(m)) return t("Konfirmo email-in tënd fillimisht. Kontrollo kutinë postare (edhe Spam).", "Please confirm your email first. Check your inbox (and Spam).");
    if (/already registered|already been registered|user already exists/i.test(m)) return t("Ky email ka tashmë një llogari. Provo të hysh.", "This email already has an account. Try logging in.");
    if (/password should be at least|weak password/i.test(m)) return t("Fjalëkalimi duhet të ketë të paktën 8 shkronja.", "The password must have at least 8 characters.");
    if (/rate limit|too many/i.test(m)) return t("Shumë përpjekje. Provo sërish pas pak minutash.", "Too many tries. Please try again in a few minutes.");
    if (/failed to fetch|network/i.test(m)) return t("Nuk u lidhëm dot. Kontrollo internetin dhe provo sërish.", "We couldn't connect. Check your internet and try again.");
    return m || t("Diçka nuk shkoi mirë. Provo sërish.", "Something went wrong. Please try again.");
  }

  function uid() {
    var a = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(36)).slice(-2); }).join("").slice(0, 10);
  }

  /* Small activity counter (PDF downloads, shared-CV views). Never blocks the page. */
  function track(type) {
    if (!sb) return;
    try { sb.from("events").insert({ type: type }).then(function () {}, function () {}); } catch (e) {}
  }

  /* Template settings chosen in the admin dashboard: which are on, their order and "New" badges. */
  var tplPromise = null;
  function templateSettings() {
    if (!tplPromise) {
      tplPromise = sb ? sb.from("templates").select("id,is_active,sort,badge").order("sort").then(function (r) { return r.error ? null : r.data; }, function () { return null; }) : Promise.resolve(null);
    }
    return tplPromise;
  }

  /* Announcement banner from the admin dashboard. */
  function banner() {
    if (!sb || /admin/.test(location.pathname)) return;
    sb.from("announcements").select("id,text_sq,text_en,link").eq("active", true).order("created_at", { ascending: false }).limit(1).then(function (r) {
      var a = r.data && r.data[0]; if (!a) return;
      try { if (localStorage.getItem("rz-ann-" + a.id)) return; } catch (e) {}
      var bar = document.createElement("div"); bar.id = "rz-ann"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Njoftim");
      var txt = document.createElement(a.link ? "a" : "span"); txt.className = "t";
      if (a.link) txt.href = a.link;
      function paint() { txt.textContent = lang() === "en" && a.text_en ? a.text_en : a.text_sq; }
      paint(); document.addEventListener("rz:lang", paint);
      var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Mbyll / Close"); x.innerHTML = "&times;";
      x.onclick = function () { bar.remove(); try { localStorage.setItem("rz-ann-" + a.id, "1"); } catch (e) {} };
      bar.appendChild(txt); bar.appendChild(x); document.body.appendChild(bar);
    }, function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner); else banner();

  /* Suggestion lists (professions, schools, companies), kept in the browser for a day. */
  var listsPromise = null;
  function lists() {
    if (listsPromise) return listsPromise;
    var KEY = "rz-lists-v1";
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || "null");
      if (c && Date.now() - c.at < 864e5) { listsPromise = Promise.resolve(c.data); return listsPromise; }
    } catch (e) {}
    if (!sb) return Promise.resolve(null);
    listsPromise = Promise.all([
      sb.from("professions").select("name_sq,name_en,category").order("name_sq").limit(5000),
      sb.from("schools").select("name,short,kind,city").order("name").limit(5000),
      sb.from("companies").select("name,sector,city").order("name").limit(5000)
    ]).then(function (r) {
      if (r[0].error || r[1].error || r[2].error) return null;
      var data = { professions: r[0].data, schools: r[1].data, companies: r[2].data };
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) {}
      return data;
    }, function () { return null; });
    return listsPromise;
  }

  /* My plan today, and my team (my_account in the database). Cached for this page. */
  var accPromise = null;
  function account(fresh) {
    if (accPromise && !fresh) return accPromise;
    accPromise = !sb ? Promise.resolve(null) : window.RZ.user().then(function (u) {
      if (!u) return null;
      return sb.rpc("my_account").then(function (r) { return r.error ? null : r.data; }, function () { return null; });
    });
    return accPromise;
  }
  var RANK = { falas: 0, student: 1, pro: 2, biznes: 3 };
  function has(acc, level) { return RANK[(acc && acc.plan) || "falas"] >= RANK[level]; }
  var PLAN_NAMES = { falas: ["Falas", "Free"], student: ["Student", "Student"], pro: ["Pro", "Pro"], biznes: ["Biznes", "Business"] };
  function planName(id) { var n = PLAN_NAMES[id] || PLAN_NAMES.falas; return lang() === "en" ? n[1] : n[0]; }

  /* ---------- Push notifications (browser) ---------- */
  var UA = navigator.userAgent || "";
  var push = {
    supported: "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    ios: /iPhone|iPad|iPod/.test(UA),
    standalone: (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true
  };
  var swReady = null;
  function sw() {
    if (!("serviceWorker" in navigator)) return Promise.resolve(null);
    if (!swReady) swReady = navigator.serviceWorker.register("/sw.js").then(function () { return navigator.serviceWorker.ready; }, function () { return null; });
    return swReady;
  }
  function b64uToBytes(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var b = atob(s), o = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }
  function bytesToB64u(buf) { var s = "", b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  push.state = function () {
    if (!push.supported) return Promise.resolve(push.ios && !push.standalone ? "ios-install" : "unsupported");
    if (Notification.permission === "denied") return Promise.resolve("denied");
    return sw().then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) { return sub ? "on" : "off"; }, function () { return "off"; });
  };
  push.on = function () {
    if (!push.supported || !sb) return Promise.reject(new Error("unsupported"));
    return Notification.requestPermission().then(function (perm) {
      if (perm !== "granted") throw new Error("denied");
      return Promise.all([sw(), sb.rpc("push_public_key")]);
    }).then(function (r) {
      var reg = r[0], key = r[1] && r[1].data;
      if (!reg || !key) throw new Error("nokey");
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key) });
    }).then(function (sub) {
      var j = sub.toJSON();
      return sb.rpc("push_subscribe", { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, lang: lang() }).then(function (r) { if (r.error) throw r.error; return "on"; });
    });
  };
  push.off = function () {
    return sw().then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).then(function (sub) {
      if (!sub) return "off";
      var ep = sub.endpoint;
      return sub.unsubscribe().then(function () { return sb ? sb.rpc("push_unsubscribe", { endpoint: ep }) : null; }).then(function () { return "off"; });
    });
  };
  // the app manifest (lets iPhone users add the site to the Home Screen, which Apple needs for notifications)
  (function () {
    if (!document.querySelector('link[rel="manifest"]')) { var l = document.createElement("link"); l.rel = "manifest"; l.href = "/manifest.webmanifest"; document.head.appendChild(l); }
    if (!document.querySelector('meta[name="theme-color"]')) { var m = document.createElement("meta"); m.name = "theme-color"; m.content = "#1C2033"; document.head.appendChild(m); }
    if (push.supported && Notification.permission === "granted") sw();
  })();

  window.RZ = {
    push: push,
    account: account,
    has: has,
    planName: planName,
    lists: lists,
    track: track,
    templateSettings: templateSettings,
    sb: sb,
    ready: !!sb,
    lang: lang,
    t: t,
    user: function () { return userPromise.then(function () { return sb ? sb.auth.getUser().then(function (r) { return r.data ? r.data.user : null; }).catch(function () { return null; }) : null; }); },
    errorText: errorText,
    shareId: uid,
    siteUrl: function (path) { return location.origin + "/" + (path || ""); },
    requireLogin: function (back) {
      return window.RZ.user().then(function (u) {
        if (!u) location.href = "hyr.html?pas=" + encodeURIComponent(back || (location.pathname.split("/").pop() + location.search));
        return u;
      });
    },
    signOut: function () { return sb ? sb.auth.signOut().then(function () { location.href = "index.html"; }) : Promise.resolve(); },
    toast: function (msg, bad) {
      var el = document.getElementById("rz-toast");
      if (!el) { el = document.createElement("div"); el.id = "rz-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
      el.textContent = msg; el.className = bad ? "bad on" : "on";
      clearTimeout(el._t); el._t = setTimeout(function () { el.className = ""; }, 3200);
    }
  };

  /* ---------- Visitor statistics (no cookies, no IP): a random id for this tab, the page, where the visitor came from ---------- */
  (function visits() {
    var path = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
    if (/^\/(admin|afishe)/.test(path) || navigator.webdriver || location.protocol === "file:") return;
    function rnd() { var a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (x) { return (x % 36).toString(36); }).join(""); }
    var sid; try { sid = sessionStorage.getItem("rz-sid"); if (!sid) { sid = rnd(); sessionStorage.setItem("rz-sid", sid); } } catch (e) { sid = rnd(); }
    var q = new URLSearchParams(location.search), source = q.get("a") || q.get("utm_source") || null, ref = null;
    try { if (document.referrer) { var h = new URL(document.referrer).hostname; if (h && h !== location.hostname) ref = h.replace(/^www\./, ""); } } catch (e) {}
    var ua = navigator.userAgent || "", device = /iPad|Tablet|Tab(?!le)/i.test(ua) || (/Android/i.test(ua) && !/Mobi/i.test(ua)) ? "tablet" : /Mobi|iPhone|Android/i.test(ua) ? "telefon" : "kompjuter";
    function send(view) {
      var token = null;
      var go = function () {
        try {
          fetch("/api/hit", { method: "POST", keepalive: true, headers: Object.assign({ "Content-Type": "application/json" }, token ? { "x-rz-auth": token } : {}),
            body: JSON.stringify({ sid: sid, path: path, ref: view ? ref : null, source: view ? source : null, device: device, view: view }) }).catch(function () {});
        } catch (e) {}
      };
      if (sb && view) sb.auth.getSession().then(function (r) { token = r && r.data && r.data.session ? r.data.session.access_token : null; go(); }, go); else go();
    }
    send(true);
    setInterval(function () { if (document.visibilityState === "visible") send(false); }, 30000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") send(false); });
  })();
})();
