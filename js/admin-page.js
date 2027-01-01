/* Rezyme.al admin dashboard. All numbers come from admin-only database functions; CV contents are never loaded here.
   Class names use "pnl-" (not "ad-") so ad blockers don't hide the dashboard. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var $ = function (id) { return document.getElementById(id); };
  function T(sq, en) { return R.t(sq, en); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n(x) { return Number(x || 0).toLocaleString(R.lang() === "en" ? "en-GB" : "sq-AL"); }
  function date(d, time) {
    if (!d) return "–";
    try { return new Date(d).toLocaleString(R.lang() === "en" ? "en-GB" : "sq-AL", time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; }
  }
  function fail(r) { if (r && r.error) { R.toast(R.errorText(r.error), true); return true; } return false; }
  var stats = null, users = [], messages = [], news = [], tpls = [], codes = [], reports = null, orders = [], plans = {};
  var PLANS = { falas: ["Falas", "Free"], student: ["Student", "Student"], pro: ["Pro", "Pro"], biznes: ["Biznes", "Business"] };
  function planName(p) { return PLANS[p] ? PLANS[p][R.lang() === "en" ? 1 : 0] : p; }

  function deny(text) { var d = $("pnl-denied"); d.hidden = false; d.textContent = text; $("pnl-app").hidden = true; }
  if (!sb) return deny("Nuk u lidhëm dot me serverin. / Couldn't reach the server.");

  R.requireLogin("admin.html").then(function (u) {
    if (!u) return;
    return sb.rpc("is_admin").then(function (r) {
      if (r.error || !r.data) return deny(T("Kjo faqe është vetëm për administratorët e Rezyme.al. Llogaria " + u.email + " nuk është administrator.", "This page is for Rezyme.al admins only. The account " + u.email + " is not an admin."));
      $("pnl-app").hidden = false;
      loadAll();
    });
  });

  function loadAll() {
    $("pnl-when").textContent = T("Përditësuar: ", "Updated: ") + date(new Date(), true);
    return Promise.all([
      sb.rpc("admin_stats"),
      sb.rpc("admin_users", { search: $("pnl-search").value.trim(), lim: 2000 }),
      sb.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(300),
      sb.from("announcements").select("*").order("created_at", { ascending: false }),
      sb.from("templates").select("id,name_sq,name_en,sort,is_active,badge").order("sort"),
      sb.from("promo_codes").select("*").order("created_at", { ascending: false }),
      sb.rpc("admin_reports"),
      sb.from("plan_requests").select("*").order("created_at", { ascending: false }).limit(500),
      sb.from("plans").select("*")
    ]).then(function (r) {
      if (fail(r[0])) return;
      stats = r[0].data; users = r[1].data || []; messages = r[2].data || []; news = r[3].data || []; tpls = r[4].data || []; codes = r[5].data || [];
      reports = r[6].error ? null : r[6].data;
      orders = r[7].data || []; plans = {}; (r[8].data || []).forEach(function (x) { plans[x.id] = x; });
      paintAll();
    });
  }
  function paintAll() { if (!trafficTimer) trafficTick(); paintOverview(); paintUsers(); paintMessages(); paintNews(); paintTpls(); paintCodes(); paintReports(); paintOrders(); }

  /* ================= Visitors ================= */
  var traffic = null, trafficTimer = null, trafficAt = null;
  var COUNTRIES = { AL: ["Shqipëri", "Albania"], XK: ["Kosovë", "Kosovo"], MK: ["Maqedoni e Veriut", "North Macedonia"], ME: ["Mal i Zi", "Montenegro"], IT: ["Itali", "Italy"], GR: ["Greqi", "Greece"], DE: ["Gjermani", "Germany"], GB: ["Britani e Madhe", "United Kingdom"], US: ["SHBA", "USA"], FR: ["Francë", "France"], CH: ["Zvicër", "Switzerland"], AT: ["Austri", "Austria"], BE: ["Belgjikë", "Belgium"], NL: ["Holandë", "Netherlands"], TR: ["Turqi", "Turkey"], RS: ["Serbi", "Serbia"], PL: ["Poloni", "Poland"], SE: ["Suedi", "Sweden"], CA: ["Kanada", "Canada"] };
  var SOURCES = { rruge: ["Afisha 1 · Rruga", "Poster 1 · Street"], uni: ["Afisha 2 · Universitete", "Poster 2 · Universities"], pune: ["Afisha 3 · Institucione", "Poster 3 · Institutions"], bileta: ["Afisha 4 · Bileta", "Poster 4 · Tickets"] };
  var DEVICES = { telefon: ["Telefon", "Phone"], tablet: ["Tablet", "Tablet"], kompjuter: ["Kompjuter", "Computer"] };
  function label(map, k, empty) { return !k ? empty : map[k] ? T(map[k][0], map[k][1]) : k; }
  function pageName(p) {
    var names = { "/": T("Kreu", "Home"), "/pricing": T("Çmimet", "Prices"), "/templates": T("Shabllonet", "Templates"), "/editor": "Editor", "/llogaria": T("Llogaria", "Account"), "/hyr": T("Hyrja", "Sign in"), "/about-us": T("Rreth nesh", "About"), "/contact-us": T("Kontakt", "Contact"), "/cv": T("CV e ndarë", "Shared CV"), "/porosit": T("Porosia", "Order"), "/ekipi": T("Ekipi", "Team") };
    return names[p] ? names[p] + " (" + p + ")" : p;
  }
  function ago(sec) { return sec < 60 ? T("tani", "now") : Math.round(sec / 60) + " min"; }
  function loadTraffic() {
    return sb.rpc("admin_traffic").then(function (r) { if (r.error) return; traffic = r.data; trafficAt = new Date(); paintTraffic(); });
  }
  function paintTraffic() {
    var t = traffic; if (!t) return;
    $("pnl-live-tab").hidden = !t.live_now;
    $("pnl-live-n").textContent = n(t.live_now);
    $("pnl-live-upd").textContent = T("Përditësuar ", "Updated ") + trafficAt.toLocaleTimeString();
    $("pnl-vis-kpis").innerHTML = [
      [T("Në faqe tani", "On the site now"), t.live_now, T("në 75 sekondat e fundit", "in the last 75 seconds")],
      [T("Vizitorë sot", "Visitors today"), t.today_visitors, n(t.today_views) + T(" faqe të hapura", " pages viewed")],
      [T("Vizitorë 7 ditë", "Visitors, 7 days"), t.visitors_7d, n(t.views_7d) + T(" faqe", " pages")],
      [T("Vizitorë 30 ditë", "Visitors, 30 days"), t.visitors_30d, n(t.views_30d) + T(" faqe · ", " pages · ") + t.signed_in_share + T("% me llogari", "% signed in")]
    ].map(function (k) { return '<div class="pnl-kpi"><small>' + esc(k[0]) + "</small><b>" + n(k[1]) + "</b><span>" + esc(k[2]) + "</span></div>"; }).join("");
    $("pnl-live-list").innerHTML = (t.live || []).length ? '<div class="pnl-tablewrap"><table class="pnl-table rz-tm-table"><thead><tr><th>' + T("Faqja", "Page") + "</th><th>" + T("Shteti", "Country") + "</th><th>" + T("Pajisja", "Device") + "</th><th>" + T("Nga", "From") + "</th><th>" + T("Në faqe", "On site") + "</th></tr></thead><tbody>" +
      t.live.map(function (v) { return '<tr><td data-l="' + T("Faqja", "Page") + '">' + esc(pageName(v.path)) + '</td><td data-l="' + T("Shteti", "Country") + '">' + esc(label(COUNTRIES, v.country, "—")) + '</td><td data-l="' + T("Pajisja", "Device") + '">' + esc(label(DEVICES, v.device, "—")) + '</td><td data-l="' + T("Nga", "From") + '">' + esc(label(SOURCES, v.source, "—")) + '</td><td data-l="' + T("Në faqe", "On site") + '">' + esc(ago(v.since)) + "</td></tr>"; }).join("") + "</tbody></table></div>"
      : '<p class="rz-help">' + T("Askush në faqe tani.", "Nobody on the site right now.") + "</p>";
    var days = t.by_day || [];
    $("pnl-vis-charts").innerHTML = dayChart(T("Vizitorë në ditë", "Visitors per day"), days.map(function (d) { return { day: d.day, n: d.visitors }; }), "#D0262E") +
      dayChart(T("Faqe të hapura në ditë", "Pages viewed per day"), days.map(function (d) { return { day: d.day, n: d.views }; }), "#1C2033") +
      hourChart(t.by_hour || []);
    bars("pnl-vis-pages", t.pages || [], function (x) { return pageName(x.name); });
    bars("pnl-vis-refs", t.referrers || [], function (x) { return x.name || T("Direkt / kod QR / aplikacion", "Direct / QR code / app"); });
    bars("pnl-vis-src", t.sources || [], function (x) { return label(SOURCES, x.name, "—"); });
    bars("pnl-vis-countries", t.countries || [], function (x) { return label(COUNTRIES, x.name, T("E panjohur", "Unknown")); });
    bars("pnl-vis-devices", t.devices || [], function (x) { return label(DEVICES, x.name, T("E panjohur", "Unknown")); });
  }
  function hourChart(hours) {
    var max = Math.max(1, Math.max.apply(null, hours.map(function (h) { return h.n; })));
    var total = hours.reduce(function (a, h) { return a + h.n; }, 0);
    return '<div class="pnl-mini"><div class="pnl-mini-head"><b>' + T("Faqe sipas orës (24 orët e fundit)", "Pages by hour (last 24 hours)") + "</b><span>" + n(total) + '</span></div><div class="pnl-days">' +
      hours.map(function (h) { return '<div class="pnl-day" title="' + h.hour + ":00 · " + h.n + '"><i style="height:' + (h.n ? Math.max(5, h.n / max * 100) : 0) + '%;background:#0F766E"></i></div>'; }).join("") +
      '</div><div class="pnl-days-axis"><span>00:00</span><span>12:00</span><span>23:00</span></div></div>';
  }
  function trafficTick() {
    var open = !document.querySelector("[data-panel=visitors]").hidden;
    if (document.visibilityState === "visible") loadTraffic();
    clearTimeout(trafficTimer); trafficTimer = setTimeout(trafficTick, open ? 15000 : 60000);
  }
  document.addEventListener("rz:lang", paintTraffic);

  /* ================= Push notifications ================= */
  var pushKeys = null, pushSubs = [], pushSends = [], pushBusy = false;
  function loadPush() {
    return Promise.all([
      sb.from("push_keys").select("public_key,private_jwk").maybeSingle(),
      sb.from("push_subs").select("id,lang,created_at,last_ok").order("created_at", { ascending: false }).limit(5000),
      sb.from("push_sends").select("*").order("sent_at", { ascending: false }).limit(50)
    ]).then(function (r) {
      if (fail(r[0]) || fail(r[1])) return;
      pushSubs = r[1].data || []; pushSends = r[2].data || [];
      if (r[0].data) { pushKeys = { publicKey: r[0].data.public_key, privateJwk: r[0].data.private_jwk }; paintPush(); return; }
      // first time: create the keys in this browser and keep them in the database (admins only)
      return RZPush.createKeys().then(function (k) {
        return sb.from("push_keys").insert({ public_key: k.publicKey, private_jwk: k.privateJwk }).then(function (ins) {
          if (ins.error && !/duplicate/i.test(ins.error.message)) return fail(ins);
          return loadPush();
        });
      });
    });
  }
  function paintPush() {
    var sq = pushSubs.filter(function (x) { return x.lang === "sq"; }).length, week = pushSubs.filter(function (x) { return new Date(x.created_at) > new Date(Date.now() - 7 * 864e5); }).length;
    $("pnl-push-kpis").innerHTML = [
      [T("Pajisje me njoftime", "Devices subscribed"), pushSubs.length, "+" + n(week) + T(" këtë javë", " this week")],
      [T("Shqip", "Albanian"), sq, ""],
      [T("Anglisht", "English"), pushSubs.length - sq, ""],
      [T("Njoftime të dërguara", "Notifications sent"), pushSends.length, pushSends[0] ? T("i fundit ", "last ") + date(pushSends[0].sent_at) : ""]
    ].map(function (k) { return '<div class="pnl-kpi"><small>' + esc(k[0]) + "</small><b>" + n(k[1]) + "</b><span>" + esc(k[2]) + "</span></div>"; }).join("");
    $("pnl-push-history").innerHTML = pushSends.length ? pushSends.map(function (x) {
      return '<div class="pnl-row"><div class="pnl-row-main"><b>' + esc(x.title) + "</b><div>" + esc(x.body) + '</div><small class="pnl-muted">' + esc(date(x.sent_at, true)) + " · " + (x.audience === "all" ? T("të gjithë", "everyone") : x.audience === "sq" ? T("shqip", "Albanian") : T("anglisht", "English")) + " · " + n(x.ok) + T(" arritën", " delivered") + (x.failed ? " · " + n(x.failed) + T(" dështuan", " failed") : "") + (x.url ? " · " + esc(x.url) : "") + "</small></div></div>";
    }).join("") : '<p class="rz-help">' + T("Ende asnjë njoftim i dërguar.", "No notifications sent yet.") + "</p>";
    prevPush();
  }
  function prevPush() {
    $("ps-prev-t").textContent = $("ps-title").value.trim() || T("Titulli", "Title");
    $("ps-prev-b").textContent = $("ps-body").value.trim() || T("Mesazhi shfaqet këtu.", "The message shows here.");
    $("ps-count").textContent = $("ps-body").value.length + " / 140";
  }
  ["ps-title", "ps-body"].forEach(function (id) { $(id).addEventListener("input", prevPush); });
  $("pnl-push-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (pushBusy || !pushKeys) return;
    var title = $("ps-title").value.trim(), body = $("ps-body").value.trim(), url = $("ps-url").value.trim() || "/", aud = $("ps-aud").value;
    if (!title || !body) return R.toast(T("Shkruaj titullin dhe mesazhin.", "Write a title and a message."), true);
    if (!/^(\/[A-Za-z0-9\/_.?=&#-]*|https:\/\/\S+)$/.test(url)) return R.toast(T("Lidhja duhet të fillojë me / ose https://", "The link must start with / or https://"), true);
    var count = aud === "all" ? pushSubs.length : pushSubs.filter(function (x) { return x.lang === aud; }).length;
    if (!count) return R.toast(T("Askush nuk ka ndezur njoftimet ende.", "Nobody has turned on notifications yet."), true);
    if (!confirm(T("Ta dërgoj këtë njoftim te ", "Send this notification to ") + count + T(" pajisje? Nuk mund të tërhiqet.", " devices? It can't be taken back."))) return;
    pushBusy = true; var btn = this.querySelector("button[type=submit]"); btn.disabled = true;
    var prog = $("ps-progress"), ok = [], gone = [], failed = 0, sendRow = null;
    prog.textContent = T("Duke dërguar…", "Sending…");
    var q = sb.from("push_subs").select("id,endpoint,p256dh,auth,lang").limit(5000); if (aud !== "all") q = q.eq("lang", aud);
    Promise.all([q, sb.auth.getSession(), sb.from("push_sends").insert({ title: title, body: body, url: url, audience: aud, total: count }).select("*").single()]).then(function (r) {
      if (fail(r[0]) || fail(r[2])) throw new Error("stop");
      sendRow = r[2].data;
      var subs = r[0].data || [], token = r[1].data.session && r[1].data.session.access_token, msg = { t: title, b: body, u: url, g: "rz-" + sendRow.id };
      var batches = []; for (var i = 0; i < subs.length; i += 50) batches.push(subs.slice(i, i + 50));
      return batches.reduce(function (chain, batch, bi) {
        return chain.then(function () {
          return Promise.all(batch.map(function (sub) { return RZPush.prepare(sub, msg, pushKeys); })).then(function (items) {
            return fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ items: items }) });
          }).then(function (res) { return res.ok ? res.json() : { results: batch.map(function (s) { return { id: s.id, status: 0 }; }) }; }).then(function (j) {
            (j.results || []).forEach(function (x) { if (x.status >= 200 && x.status < 300) ok.push(x.id); else if (x.status === 404 || x.status === 410) gone.push(x.id); else failed++; });
            prog.textContent = T("Dërguar ", "Sent ") + Math.min((bi + 1) * 50, subs.length) + " / " + subs.length;
          });
        });
      }, Promise.resolve());
    }).then(function () {
      return Promise.all([sb.rpc("admin_push_result", { ok_ids: ok, gone_ids: gone }), sb.from("push_sends").update({ ok: ok.length, failed: failed + gone.length }).eq("id", sendRow.id)]);
    }).then(function () {
      prog.textContent = T("U dërgua: ", "Sent: ") + ok.length + T(" arritën", " delivered") + (failed + gone.length ? ", " + (failed + gone.length) + T(" dështuan", " failed") + (gone.length ? " (" + gone.length + T(" pajisje nuk ekzistojnë më dhe u hoqën)", " devices no longer exist and were removed)") : "") : "") + ".";
      R.toast(T("Njoftimi u dërgua.", "Notification sent."));
      $("ps-title").value = ""; $("ps-body").value = "";
      return loadPush();
    }).catch(function (err) {
      if (!err || err.message !== "stop") R.toast(T("Dërgimi dështoi. Provo sërish.", "Sending failed. Try again."), true);
      prog.textContent = "";
    }).then(function () { pushBusy = false; btn.disabled = false; });
  });

  /* ================= Sponsors ================= */
  var sponsors = [], spPrivate = {}, spStats = {};
  var TIERS = { kryesor: ["Sponsor kryesor", "Main sponsor"], partner: ["Partner", "Partner"], mbeshtetes: ["Mbështetës", "Supporter"] };
  function loadSponsors() {
    return Promise.all([sb.from("sponsors").select("*").order("sort").order("created_at"), sb.from("sponsor_private").select("*"), sb.rpc("admin_sponsor_stats", { days: 30 })]).then(function (r) {
      if (fail(r[0])) return;
      sponsors = r[0].data || []; spPrivate = {}; (r[1].data || []).forEach(function (x) { spPrivate[x.sponsor_id] = x; });
      spStats = {}; (r[2].data || []).forEach(function (x) { spStats[x.sponsor_id] = x; });
      paintSponsors();
    });
  }
  function spLive(s) { var t = new Date().toISOString().slice(0, 10); return s.active && (!s.starts_on || s.starts_on <= t) && (!s.ends_on || s.ends_on >= t); }
  function paintSponsors() {
    $("pnl-sponsors").innerHTML = sponsors.length ? sponsors.map(function (s) {
      var st = spStats[s.id] || { views: 0, clicks: 0 }, ctr = st.views ? (st.clicks / st.views * 100).toFixed(1) + "%" : "–", pv = spPrivate[s.id] || {};
      return '<div class="pnl-row pnl-sp" data-id="' + s.id + '"><div class="pnl-sp-logo">' + (s.logo_url ? '<img alt="" src="' + esc(s.logo_url) + '">' : "<span>" + esc(s.name.slice(0, 2)) + "</span>") + '</div><div class="pnl-row-main"><b>' + esc(s.name) + '</b> <span class="rz-badge">' + esc(T(TIERS[s.tier][0], TIERS[s.tier][1])) + "</span>" + (spLive(s) ? ' <span class="rz-badge gold">' + T("në faqe", "live") + "</span>" : ' <span class="pnl-muted">' + T("nuk shfaqet", "not shown") + "</span>") +
        '<div class="pnl-muted">' + (s.starts_on || s.ends_on ? esc((s.starts_on || "…") + " → " + (s.ends_on || "…")) + " · " : "") + T("30 ditë: ", "30 days: ") + n(st.views) + T(" shikime · ", " views · ") + n(st.clicks) + T(" klikime · ", " clicks · ") + ctr + "</div>" +
        (pv.contact || pv.price_note ? '<small class="pnl-muted">' + esc([pv.contact, pv.price_note].filter(Boolean).join(" · ")) + "</small>" : "") + "</div>" +
        '<div class="pnl-acts"><button class="rz-btn sm ghost" data-sp="edit" type="button">' + T("Ndrysho", "Edit") + '</button><button class="rz-btn sm ghost" data-sp="report" type="button">' + T("Raport", "Report") + '</button><button class="rz-btn sm ghost pnl-danger" data-sp="del" type="button">' + T("Fshi", "Delete") + "</button></div></div>";
    }).join("") : '<p class="rz-help">' + T("Ende asnjë sponsor. Shto të parin me formularin.", "No sponsors yet. Add the first with the form.") + "</p>";
  }
  function spReset() {
    $("sp-id").value = ""; ["sp-name", "sp-link", "sp-tag-sq", "sp-tag-en", "sp-start", "sp-end", "sp-contact", "sp-deal"].forEach(function (id) { $(id).value = ""; });
    $("sp-sort").value = 0; $("sp-tier").value = "partner"; $("sp-active").checked = true; $("sp-logo").value = ""; $("sp-cancel").hidden = true;
    $("sp-form-title").textContent = T("Shto sponsor", "Add a sponsor");
  }
  $("sp-cancel").addEventListener("click", spReset);
  $("pnl-sponsors").addEventListener("click", function (e) {
    var b = e.target.closest("[data-sp]"); if (!b) return;
    var s = sponsors.filter(function (x) { return x.id === b.closest(".pnl-sp").getAttribute("data-id"); })[0], act = b.getAttribute("data-sp");
    if (act === "edit") {
      var pv = spPrivate[s.id] || {};
      $("sp-id").value = s.id; $("sp-name").value = s.name; $("sp-link").value = s.link || ""; $("sp-tier").value = s.tier; $("sp-sort").value = s.sort;
      $("sp-tag-sq").value = s.tagline_sq || ""; $("sp-tag-en").value = s.tagline_en || ""; $("sp-start").value = s.starts_on || ""; $("sp-end").value = s.ends_on || "";
      $("sp-contact").value = pv.contact || ""; $("sp-deal").value = pv.price_note || ""; $("sp-active").checked = s.active; $("sp-cancel").hidden = false;
      $("sp-form-title").textContent = T("Ndrysho: ", "Edit: ") + s.name; $("sp-name").focus();
    } else if (act === "del") {
      if (!confirm(T("Ta fshij sponsorin " + s.name + "? Fshihen edhe statistikat e tij.", "Delete the sponsor " + s.name + "? Its statistics are deleted too."))) return;
      sb.from("sponsors").delete().eq("id", s.id).then(function (r) { if (fail(r)) return; R.toast(T("U fshi.", "Deleted.")); loadSponsors(); });
    } else if (act === "report") {
      sb.rpc("admin_sponsor_stats", { days: 90 }).then(function (r) {
        if (fail(r)) return;
        var row = (r.data || []).filter(function (x) { return x.sponsor_id === s.id; })[0]; if (!row) return;
        function cell(v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
        var lines = [["Rezyme.al", s.name], [T("Periudha", "Period"), T("90 ditët e fundit", "last 90 days")], [T("Shikime", "Views"), row.views], [T("Klikime", "Clicks"), row.clicks], ["CTR", row.views ? (row.clicks / row.views * 100).toFixed(2) + "%" : "0%"], [], [T("Data", "Date"), T("Shikime", "Views"), T("Klikime", "Clicks")]]
          .concat((row.by_day || []).map(function (d) { return [d.day, d.views, d.clicks]; }));
        var blob = new Blob(["\ufeff" + lines.map(function (l) { return l.map(cell).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "raport-" + s.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".csv"; a.click();
      });
    }
  });
  $("pnl-sp-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var id = $("sp-id").value, link = $("sp-link").value.trim();
    var row = { name: $("sp-name").value.trim(), link: link || null, tier: $("sp-tier").value, sort: +$("sp-sort").value || 0, tagline_sq: $("sp-tag-sq").value.trim() || null, tagline_en: $("sp-tag-en").value.trim() || null, starts_on: $("sp-start").value || null, ends_on: $("sp-end").value || null, active: $("sp-active").checked };
    if (row.name.length < 2) return R.toast(T("Shkruaj emrin.", "Enter the name."), true);
    if (link && !/^https:\/\//.test(link)) return R.toast(T("Faqja duhet të fillojë me https://", "The website must start with https://"), true);
    var file = $("sp-logo").files[0];
    if (file && file.size > 1048576) return R.toast(T("Logoja duhet të jetë nën 1 MB.", "The logo must be under 1 MB."), true);
    var btn = this.querySelector("button[type=submit]"); btn.disabled = true;
    (id ? sb.from("sponsors").update(row).eq("id", id).select("*").single() : sb.from("sponsors").insert(row).select("*").single()).then(function (r) {
      if (fail(r)) throw new Error("stop");
      var s = r.data, jobs = [sb.from("sponsor_private").upsert({ sponsor_id: s.id, contact: $("sp-contact").value.trim() || null, price_note: $("sp-deal").value.trim() || null })];
      if (file) {
        var ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" }[file.type] || "png", path = s.id + "/logo-" + Date.now() + "." + ext;
        jobs.push(sb.storage.from("sponsor-logos").upload(path, file, { contentType: file.type, upsert: true }).then(function (up) {
          if (up.error) throw up.error;
          return sb.from("sponsors").update({ logo_url: sb.storage.from("sponsor-logos").getPublicUrl(path).data.publicUrl }).eq("id", s.id);
        }));
      }
      return Promise.all(jobs);
    }).then(function () { R.toast(T("Sponsori u ruajt.", "Sponsor saved.")); spReset(); return loadSponsors(); })
      .catch(function (err) { if (!err || err.message !== "stop") R.toast(R.errorText(err), true); })
      .then(function () { btn.disabled = false; });
  });
  document.addEventListener("rz:lang", function () { if (sponsors.length) paintSponsors(); if (pushKeys) paintPush(); });

  /* ================= Orders and prices ================= */
  function lek(v) { return n(v || 0) + " L"; }
  function paintOrders() {
    var pro = plans.pro || {}, biz = plans.biznes || {};
    $("pr-pro-m").value = pro.price_month == null ? "" : pro.price_month; $("pr-pro-y").value = pro.price_year == null ? "" : pro.price_year;
    $("pr-biz-m").value = biz.price_month == null ? "" : biz.price_month; $("pr-biz-y").value = biz.price_year == null ? "" : biz.price_year; $("pr-biz-s").value = biz.seats || "";
    var open = orders.filter(function (o) { return o.status === "e re"; }).length, c = $("pnl-ord-count");
    c.hidden = !open; c.textContent = open;
    var list = $("pnl-show-old-orders").checked ? orders : orders.filter(function (o) { return o.status === "e re"; });
    var ST = { "e re": ["Në pritje të pagesës", "Waiting for payment"], "aktivizuar": ["Aktivizuar", "Activated"], "anuluar": ["Anuluar", "Cancelled"] };
    $("pnl-orders").innerHTML = list.length ? list.map(function (o) {
      var pl = plans[o.plan] || {}, amount = o.period === "vit" ? pl.price_year : pl.price_month;
      var subj = encodeURIComponent("Rezyme.al – " + (o.plan === "pro" ? "Pro" : "Biznes")), body = encodeURIComponent(T("Përshëndetje " + o.name + ",\n\nFaleminderit për porosinë e paketës " + (o.plan === "pro" ? "Pro" : "Biznes") + " (" + (o.period === "vit" ? "1 vit" : "1 muaj") + "), " + lek(amount) + ".\n\nTë dhënat për pagesën:\n\n", "Hello " + o.name + ",\n\nThank you for ordering the " + (o.plan === "pro" ? "Pro" : "Business") + " plan (" + (o.period === "vit" ? "1 year" : "1 month") + "), " + lek(amount) + ".\n\nPayment details:\n\n"));
      return '<div class="pnl-row pnl-req" data-id="' + o.id + '"><div class="pnl-row-main">' +
        "<b>" + esc(o.name) + '</b> <span class="rz-badge">' + esc(planName(o.plan)) + " · " + (o.period === "vit" ? T("1 vit", "1 year") : T("1 muaj", "1 month")) + '</span> <b class="pnl-amount">' + lek(amount) + "</b>" +
        '<div class="pnl-muted">' + esc(o.email || "") + (o.phone ? ' · <a href="tel:' + esc(o.phone.replace(/[^+0-9]/g, "")) + '">' + esc(o.phone) + "</a>" : "") + " · " + esc(date(o.created_at, true)) + "</div>" +
        (o.org_name || o.nipt ? '<div class="pnl-muted">' + esc(o.org_name || "") + (o.nipt ? " · NIPT " + esc(o.nipt) : "") + "</div>" : "") +
        (o.message ? '<p class="pnl-msg-body">' + esc(o.message) + "</p>" : "") +
        '<small class="pnl-muted">' + T(ST[o.status][0], ST[o.status][1]) + (o.handled_at ? " · " + esc(date(o.handled_at, true)) : "") + "</small></div>" +
        '<div class="pnl-acts">' + (o.email ? '<a class="rz-btn sm ghost" href="mailto:' + esc(o.email) + "?subject=" + subj + "&body=" + body + '">' + T("Dërgo të dhënat e pagesës", "Send payment details") + "</a>" : "") +
        (o.status === "e re" ? '<button class="rz-btn sm" data-ord="activate" type="button">' + T("Aktivizo", "Activate") + '</button><button class="rz-btn sm ghost pnl-danger" data-ord="cancel" type="button">' + T("Anulo", "Cancel") + "</button>" : "") +
        "</div></div>";
    }).join("") : '<p class="rz-help">' + T("Asnjë porosi në pritje.", "No orders waiting.") + "</p>";
  }
  $("pnl-show-old-orders").addEventListener("change", paintOrders);
  $("pnl-orders").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ord]"); if (!b) return;
    var id = +b.closest(".pnl-req").getAttribute("data-id"), o = orders.filter(function (x) { return x.id === id; })[0];
    if (b.getAttribute("data-ord") === "activate") {
      if (!confirm(T("A erdhi pagesa nga " + o.name + "? Paketa " + planName(o.plan) + " do aktivizohet për " + (o.period === "vit" ? "1 vit" : "1 muaj") + ".", "Has the payment from " + o.name + " arrived? The " + planName(o.plan) + " plan will be switched on for " + (o.period === "vit" ? "1 year" : "1 month") + "."))) return;
      b.disabled = true;
      sb.rpc("admin_activate_order", { order_id: id }).then(function (r) {
        b.disabled = false; if (fail(r)) return;
        o.status = "aktivizuar"; o.handled_at = new Date().toISOString();
        var u = users.filter(function (x) { return x.id === o.user_id; })[0]; if (u) { u.plan = o.plan; u.plan_until = r.data; u.effective_plan = o.plan; }
        paintOrders(); paintUsers(); R.toast(T("Paketa u aktivizua deri më ", "Plan active until ") + date(r.data) + ".");
      });
    } else {
      if (!confirm(T("Ta anuloj këtë porosi?", "Cancel this order?"))) return;
      sb.from("plan_requests").update({ status: "anuluar", handled_at: new Date().toISOString() }).eq("id", id).then(function (r) { if (fail(r)) return; o.status = "anuluar"; o.handled_at = new Date().toISOString(); paintOrders(); });
    }
  });
  $("pnl-prices").addEventListener("submit", function (e) {
    e.preventDefault();
    function num(id) { var v = $(id).value.trim(); return v === "" ? null : Math.max(0, Math.round(+v)); }
    var now = new Date().toISOString();
    Promise.all([
      sb.from("plans").update({ price_month: num("pr-pro-m"), price_year: num("pr-pro-y"), updated_at: now }).eq("id", "pro").select("*").single(),
      sb.from("plans").update({ price_month: num("pr-biz-m"), price_year: num("pr-biz-y"), seats: num("pr-biz-s") || null, updated_at: now }).eq("id", "biznes").select("*").single()
    ]).then(function (r) {
      if (fail(r[0]) || fail(r[1])) return;
      plans.pro = r[0].data; plans.biznes = r[1].data; paintOrders(); R.toast(T("Çmimet u ruajtën.", "Prices saved."));
    });
  });

  /* ================= Reports ================= */
  var KIND_OF = { "pnl-rep-prof": "professions", "pnl-rep-school": "schools", "pnl-rep-comp": "companies" };
  function repBars(el, rows) {
    var kind = KIND_OF[el];
    var m = Math.max(1, Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([0])));
    $(el).innerHTML = rows.length ? rows.map(function (x) {
      var add = kind && x.listed === false ? '<button class="rz-btn sm ghost pnl-add" data-add-list="' + kind + '" data-name="' + esc(x.name) + '" type="button" title="' + T("Shto në listë", "Add to list") + '">+ ' + T("Listë", "List") + "</button>" : "";
      return '<div class="pnl-bar pnl-rep"><span title="' + esc(x.name) + '">' + esc(x.name) + (kind && x.listed === false ? ' <em class="pnl-new">' + T("jo në listë", "not listed") + "</em>" : "") + '</span><div><i style="width:' + (x.n / m * 100) + '%"></i></div><b>' + n(x.n) + "</b>" + add + "</div>";
    }).join("") : '<p class="rz-help">' + T("Ende pa të dhëna. Shfaqen kur njerëzit plotësojnë CV-të.", "No data yet. It appears as people fill in their CVs.") + "</p>";
  }
  function paintReports() {
    var r = reports;
    if (!r) { $("pnl-rep-intro").textContent = T("Raportet nuk u ngarkuan. Provo «Rifresko».", "Reports didn't load. Try Refresh."); return; }
    var ls = r.list_sizes || {};
    $("pnl-rep-intro").textContent = T("Bazuar në ", "Based on ") + n(r.people_with_cv) + T(" persona me CV. Në listat e sugjerimeve: ", " people with a CV. In the suggestion lists: ") +
      n(ls.professions) + T(" profesione, ", " professions, ") + n(ls.schools) + T(" shkolla, ", " schools, ") + n(ls.companies) + T(" kompani. Emrat «jo në listë» mund t’i shtosh me një klikim.", " companies. Names marked “not listed” can be added with one click.");
    repBars("pnl-rep-prof", r.professions || []);
    repBars("pnl-rep-school", r.schools || []);
    repBars("pnl-rep-comp", r.companies || []);
    repBars("pnl-rep-city", r.cities || []);
  }
  function addToList(kind, name) {
    name = String(name || "").trim(); if (name.length < 2) return Promise.resolve(false);
    var row = kind === "professions" ? { name_sq: name } : kind === "schools" ? { name: name, kind: /gjimnaz|shkoll[aë] e mesme/i.test(name) ? "shkollë e mesme" : /profesional/i.test(name) ? "shkollë profesionale" : "tjetër" } : { name: name };
    return sb.from(kind).insert(row).then(function (res) {
      if (res.error && /duplicate|unique/i.test(res.error.message)) { R.toast(T("Ky emër është tashmë në listë.", "This name is already in the list.")); return true; }
      if (fail(res)) return false;
      try { localStorage.removeItem("rz-lists-v1"); } catch (e) {}
      R.toast(T("U shtua në listë: ", "Added to the list: ") + name);
      return true;
    });
  }
  $("pnl-list-add").addEventListener("submit", function (e) {
    e.preventDefault();
    addToList($("la-kind").value, $("la-name").value).then(function (ok) { if (ok) { $("la-name").value = ""; sb.rpc("admin_reports").then(function (r) { if (!r.error) { reports = r.data; paintReports(); } }); } });
  });
  document.querySelector("[data-panel=reports]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-add-list]"); if (!b) return;
    b.disabled = true;
    addToList(b.getAttribute("data-add-list"), b.getAttribute("data-name")).then(function (ok) {
      if (!ok) { b.disabled = false; return; }
      sb.rpc("admin_reports").then(function (r) { if (!r.error) { reports = r.data; paintReports(); } });
    });
  });

  /* ================= Overview ================= */
  function dayChart(title, days, color) {
    var max = Math.max(1, Math.max.apply(null, (days || []).map(function (d) { return d.n; })));
    var total = (days || []).reduce(function (a, d) { return a + d.n; }, 0);
    return '<div class="pnl-mini"><div class="pnl-mini-head"><b>' + esc(title) + "</b><span>" + n(total) + "</span></div>" +
      '<div class="pnl-days">' + (days || []).map(function (d) {
        return '<div class="pnl-day" title="' + esc(date(d.day) + ": " + d.n) + '"><i style="height:' + (d.n ? Math.max(5, d.n / max * 100) : 0) + "%;background:" + color + '"></i></div>';
      }).join("") + "</div>" +
      (days && days.length ? '<div class="pnl-days-axis"><span>' + esc(date(days[0].day)) + "</span><span>" + esc(date(days[days.length - 1].day)) + "</span></div>" : "") + "</div>";
  }
  function bars(el, rows, label) {
    var m = Math.max(1, Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([0])));
    $(el).innerHTML = rows.length ? rows.map(function (x) {
      return '<div class="pnl-bar"><span>' + esc(label(x)) + '</span><div><i style="width:' + (x.n / m * 100) + '%"></i></div><b>' + n(x.n) + "</b></div>";
    }).join("") : '<p class="rz-help">' + T("Ende pa të dhëna.", "No data yet.") + "</p>";
  }
  function paintOverview() {
    var s = stats;
    var kpis = [
      [T("Llogari", "Accounts"), s.accounts, "+" + n(s.accounts_7d) + T(" këtë javë", " this week")],
      [T("Studentë", "Students"), s.students, s.accounts ? Math.round(s.students / s.accounts * 100) + "% " + T("e llogarive", "of accounts") : ""],
      [T("CV të krijuara", "CVs created"), s.cvs, "+" + n(s.cvs_7d) + T(" këtë javë", " this week")],
      [T("PDF të shkarkuara", "PDFs downloaded"), s.pdf, "+" + n(s.pdf_7d) + T(" këtë javë · ", " this week · ") + n(s.pdf_guests) + T(" pa llogari", " without account")],
      [T("CV të ndara", "Shared CVs"), s.shared, n(s.shared_views) + T(" shikime", " views")],
      [T("Letra motivimi", "Cover letters"), s.letters, ""],
      [T("Pa konfirmuar email-in", "Email not confirmed"), s.accounts - s.confirmed, s.accounts - s.confirmed ? T("dërgo sërish te Llogaritë", "resend from Accounts") : T("të gjithë e kanë konfirmuar", "everyone confirmed"), s.accounts - s.confirmed > 0],
      [T("Mesazhe të hapura", "Open messages"), s.messages_open, s.messages_late ? n(s.messages_late) + T(" presin mbi 24 orë", " waiting over 24 hours") : (s.messages_open ? T("shiko te Mesazhet", "see Messages") : T("asnjë në pritje", "none waiting")), s.messages_late > 0],
      [T("Të bllokuara", "Blocked"), s.blocked, ""]
    ];
    $("pnl-kpis").innerHTML = kpis.map(function (k) {
      return '<div class="pnl-kpi' + (k[3] ? " hot" : "") + '"><small>' + esc(k[0]) + "</small><b>" + n(k[1]) + "</b><span>" + esc(k[2]) + "</span></div>";
    }).join("");
    var c = $("pnl-msg-count"); c.hidden = !s.messages_open; c.textContent = s.messages_open;

    $("pnl-trio").innerHTML = dayChart(T("Regjistrime", "Sign-ups"), s.signups_by_day, "#D0262E") + dayChart(T("CV të reja", "New CVs"), s.cvs_by_day, "#1C2033") + dayChart(T("PDF të shkarkuara", "PDF downloads"), s.pdf_by_day, "#0F766E");

    var f = s.funnel || {}, top = Math.max(1, f.accounts || 0);
    var steps = [[T("U regjistruan", "Signed up"), f.accounts], [T("Konfirmuan email-in", "Confirmed email"), f.confirmed], [T("Krijuan një CV", "Created a CV"), f.with_cv], [T("Shkarkuan PDF", "Downloaded a PDF"), f.with_pdf]];
    $("pnl-funnel").innerHTML = steps.map(function (st, i) {
      var pct = Math.round((st[1] || 0) / top * 100), prev = i ? steps[i - 1][1] : null;
      var drop = i && prev ? Math.round((1 - (st[1] || 0) / prev) * 100) : null;
      return '<div class="pnl-step"><div class="pnl-step-label"><b>' + esc(st[0]) + "</b><span>" + n(st[1]) + " · " + pct + "%</span></div>" +
        '<div class="pnl-step-bar"><i style="width:' + Math.max(pct, st[1] ? 2 : 0) + '%"></i></div>' +
        (drop !== null && drop > 0 ? '<small class="pnl-drop">−' + drop + T("% nga hapi i mëparshëm", "% from the previous step") + "</small>" : "") + "</div>";
    }).join("");

    bars("pnl-templates", s.templates || [], function (x) { return x.name; });
    bars("pnl-unis", s.universities || [], function (x) { return x.domain; });
    var langs = s.languages || {};
    bars("pnl-langs", Object.keys(langs).map(function (k) { return { n: langs[k], k: k }; }), function (x) { return x.k === "en" ? T("Anglisht", "English") : T("Shqip", "Albanian"); });
  }

  /* ================= Accounts ================= */
  function filteredUsers() {
    var f = $("pnl-filter").value;
    return users.filter(function (u) {
      if (f === "unconfirmed") return !u.confirmed;
      if (f === "students") return u.plan === "student" || u.is_student;
      if (f === "blocked") return u.blocked;
      if (f === "nocv") return !Number(u.cv_count);
      return true;
    });
  }
  function paintKinds() {
    var k = { professions: ["Profesion", "Profession"], schools: ["Shkollë", "School"], companies: ["Kompani", "Company"] };
    [].forEach.call($("la-kind").options, function (o) { o.textContent = k[o.value][R.lang() === "en" ? 1 : 0]; });
  }
  function paintFilter() {
    paintKinds();
    var labels = { all: ["Të gjitha", "All"], unconfirmed: ["Pa konfirmuar", "Not confirmed"], students: ["Studentë", "Students"], blocked: ["Të bllokuara", "Blocked"], nocv: ["Pa asnjë CV", "No CV yet"] };
    [].forEach.call($("pnl-filter").options, function (o) { o.textContent = labels[o.value][R.lang() === "en" ? 1 : 0]; });
  }
  function paintUsers() {
    paintFilter();
    var list = filteredUsers();
    $("pnl-user-count").textContent = n(list.length) + T(" llogari", " accounts");
    $("pnl-users").innerHTML = list.length ? list.map(function (u) {
      var acts = [];
      if (!u.confirmed) acts.push('<button class="rz-btn sm ghost" data-act="resend" type="button">' + T("Dërgo konfirmimin", "Resend confirmation") + "</button>");
      if (!u.is_admin) {
        acts.push('<button class="rz-btn sm ghost" data-act="' + (u.blocked ? "unblock" : "block") + '" type="button">' + (u.blocked ? T("Zhblloko", "Unblock") : T("Blloko", "Block")) + "</button>");
        acts.push('<button class="rz-btn sm ghost pnl-danger" data-act="delete" type="button">' + T("Fshi", "Delete") + "</button>");
      }
      return '<tr data-id="' + esc(u.id) + '"><td class="pnl-td-name"><b>' + esc(u.full_name || "–") + "</b>" + (u.is_admin ? ' <span class="rz-badge">Admin</span>' : "") + (u.university ? "<br><small>" + esc(u.university) + "</small>" : "") + "</td>" +
        '<td class="pnl-td-email">' + esc(u.email) + (u.confirmed ? "" : '<br><small class="pnl-warn">' + T("pa konfirmuar", "not confirmed") + "</small>") + (u.blocked ? '<br><small class="pnl-warn">' + T("e bllokuar", "blocked") + "</small>" : "") + "</td>" +
        '<td data-l="' + T("Paketa", "Plan") + '"><label class="sr-only" for="pl-' + esc(u.id) + '">' + T("Paketa", "Plan") + '</label><select class="rz-in pnl-plan" id="pl-' + esc(u.id) + '">' +
        Object.keys(PLANS).map(function (p) { return '<option value="' + p + '"' + (p === u.plan ? " selected" : "") + ">" + planName(p) + "</option>"; }).join("") + "</select>" +
        (u.plan_until && (u.plan === "pro" || u.plan === "biznes") ? '<br><small' + (new Date(u.plan_until) < new Date() ? ' class="pnl-warn">' + T("mbaroi ", "ended ") : ">" + T("deri ", "until ")) + esc(date(u.plan_until)) + "</small>" : "") +
        (u.effective_plan === "pro" && u.plan !== "pro" && u.team ? "<br><small>" + T("Pro nga ekipi ", "Pro via team ") + esc(u.team) + "</small>" : (u.team ? "<br><small>" + T("ekipi ", "team ") + esc(u.team) + "</small>" : "")) +
        (u.code ? '<br><small>' + T("kodi ", "code ") + esc(u.code) + "</small>" : "") + "</td>" +
        '<td data-l="CV">' + n(u.cv_count) + '</td><td data-l="PDF">' + n(u.pdf_count) + '</td><td data-l="' + T("Regjistruar", "Joined") + '">' + esc(date(u.created_at)) + '</td><td data-l="' + T("Hyrja e fundit", "Last login") + '">' + esc(date(u.last_sign_in, true)) + "</td>" +
        '<td class="pnl-td-acts">' + (acts.length ? '<div class="pnl-acts">' + acts.join("") + "</div>" : "") + "</td></tr>";
    }).join("") : '<tr><td colspan="8" class="rz-help">' + T("Asnjë llogari këtu.", "No accounts here.") + "</td></tr>";
  }
  var searchT;
  $("pnl-search").addEventListener("input", function () {
    clearTimeout(searchT);
    searchT = setTimeout(function () { sb.rpc("admin_users", { search: $("pnl-search").value.trim(), lim: 2000 }).then(function (r) { if (!fail(r)) { users = r.data || []; paintUsers(); } }); }, 300);
  });
  $("pnl-filter").addEventListener("change", paintUsers);
  function userOf(el) { var id = el.closest("tr").getAttribute("data-id"); return users.filter(function (x) { return x.id === id; })[0]; }

  $("pnl-users").addEventListener("change", function (e) {
    var sel = e.target.closest(".pnl-plan"); if (!sel) return;
    var u = userOf(sel);
    var until = null, name = sel.options[sel.selectedIndex].text;
    if (sel.value === "pro" || sel.value === "biznes") {
      var d = new Date(); d.setMonth(d.getMonth() + 1);
      var ans = prompt(T("Paketa " + name + " për " + u.email + " deri më (VVVV-MM-DD). Lëre bosh për pa afat.", name + " plan for " + u.email + " until (YYYY-MM-DD). Leave empty for no end date."), d.toISOString().slice(0, 10));
      if (ans === null) { sel.value = u.plan; return; }
      ans = ans.trim();
      if (ans) { if (!/^\d{4}-\d{2}-\d{2}$/.test(ans) || isNaN(new Date(ans))) { R.toast(T("Data nuk është e saktë.", "That date isn't valid."), true); sel.value = u.plan; return; } until = new Date(ans + "T23:59:59").toISOString(); }
    } else if (!confirm(T("Ta ndryshoj paketën e " + u.email + " në «" + name + "»?", "Change the plan of " + u.email + " to “" + name + "”?"))) { sel.value = u.plan; return; }
    sb.rpc("admin_set_plan_until", { target: u.id, new_plan: sel.value, until: until }).then(function (r) {
      if (fail(r)) { sel.value = u.plan; return; }
      u.plan = sel.value; u.plan_until = until; u.effective_plan = sel.value; u.is_student = sel.value === "student" || (sel.value !== "falas" && u.is_student);
      R.toast(T("Paketa u ndryshua.", "Plan changed.")); paintUsers();
    });
  });
  $("pnl-users").addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var u = userOf(b), act = b.getAttribute("data-act");
    if (act === "resend") {
      b.disabled = true;
      sb.auth.resend({ type: "signup", email: u.email, options: { emailRedirectTo: R.siteUrl("llogaria.html") } }).then(function (r) {
        b.disabled = false;
        if (fail(r)) return;
        R.toast(T("Email-i i konfirmimit u dërgua sërish te ", "Confirmation email sent again to ") + u.email);
      });
    } else if (act === "block" || act === "unblock") {
      var block = act === "block";
      if (block && !confirm(T("Ta bllokoj " + u.email + "? Nuk do të mund të hyjë më derisa ta zhbllokosh.", "Block " + u.email + "? They won't be able to log in until you unblock them."))) return;
      sb.rpc("admin_block_user", { target: u.id, block: block }).then(function (r) {
        if (fail(r)) return;
        u.blocked = block; stats.blocked += block ? 1 : -1; paintUsers(); paintOverview();
        R.toast(block ? T("Llogaria u bllokua.", "Account blocked.") : T("Llogaria u zhbllokua.", "Account unblocked."));
      });
    } else if (act === "delete") {
      var typed = prompt(T("Kjo fshin përgjithmonë llogarinë, CV-të, letrat dhe fotot e " + u.email + ". Nuk kthehet mbrapsht.\n\nShkruaj email-in për ta konfirmuar:", "This permanently deletes the account, CVs, letters and photos of " + u.email + ". It can't be undone.\n\nType the email to confirm:"));
      if (typed === null) return;
      if (typed.trim().toLowerCase() !== String(u.email).toLowerCase()) return R.toast(T("Email-i nuk përputhet. Asgjë nuk u fshi.", "The email doesn't match. Nothing was deleted."), true);
      b.disabled = true;
      // photos first (storage keeps them otherwise), then the account and everything linked to it
      sb.storage.from("cv-photos").list(u.id, { limit: 1000 }).then(function (r) {
        var files = (r.data || []).map(function (f) { return u.id + "/" + f.name; });
        return files.length ? sb.storage.from("cv-photos").remove(files) : null;
      }).then(function () { return sb.rpc("admin_delete_user", { target: u.id }); }).then(function (r) {
        b.disabled = false;
        if (fail(r)) return;
        users = users.filter(function (x) { return x.id !== u.id; });
        R.toast(T("Llogaria u fshi.", "Account deleted.")); loadAll();
      });
    }
  });
  $("pnl-export").addEventListener("click", function () {
    var list = filteredUsers();
    var head = ["Emri", "Email", "Paketa", "Universiteti", "Qyteti", "Konfirmuar", "Bllokuar", "CV", "Letra", "PDF", "Kodi", "Regjistruar", "Hyrja e fundit"];
    function cell(v) { v = v == null ? "" : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var rows = list.map(function (u) { return [u.full_name, u.email, u.plan, u.university, u.city, u.confirmed ? "po" : "jo", u.blocked ? "po" : "jo", u.cv_count, u.letter_count, u.pdf_count, u.code, u.created_at, u.last_sign_in].map(cell).join(";"); });
    var csv = "\ufeff" + head.map(cell).join(";") + "\r\n" + rows.join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "rezyme-llogarite-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  /* ================= Messages ================= */
  function paintMessages() {
    var all = $("pnl-show-done").checked;
    var list = messages.filter(function (m) { return all || !m.handled; });
    $("pnl-messages").innerHTML = list.length ? list.map(function (m) {
      var late = !m.handled && Date.now() - new Date(m.created_at).getTime() > 864e5;
      return '<article class="rz-card pnl-msg' + (m.handled ? " done" : "") + (late ? " late" : "") + '" data-id="' + esc(m.id) + '"><div class="pnl-msg-top"><div><b>' + esc(m.name) + "</b> · " + esc(m.email) + (late ? ' <span class="rz-badge">' + T("mbi 24 orë", "over 24 hours") + "</span>" : "") + "<br><small>" + esc(date(m.created_at, true)) + (m.subject ? " · " + esc(m.subject) : "") + "</small></div>" +
        '<div class="row-a"><button class="rz-btn sm ghost" data-done="' + (m.handled ? "0" : "1") + '" type="button">' + (m.handled ? T("Rihape", "Reopen") : T("Shëno si të trajtuar", "Mark as handled")) + "</button></div></div>" +
        '<p class="pnl-msg-body"></p>' +
        (m.handled ? "" : '<div class="pnl-reply"><label class="sr-only" for="rp-' + esc(m.id) + '">' + T("Përgjigja", "Reply") + '</label><textarea class="rz-in" id="rp-' + esc(m.id) + '" rows="3" placeholder="' + T("Shkruaj përgjigjen këtu…", "Write your reply here…") + '"></textarea>' +
          '<button class="rz-btn sm" data-reply type="button">' + T("Hap në email-in tim", "Open in my email") + "</button></div>") + "</article>";
    }).join("") : '<div class="rz-card"><p style="margin:0">' + T("Nuk ka mesazhe në pritje.", "No messages waiting.") + "</p></div>";
    $("pnl-messages").querySelectorAll(".pnl-msg").forEach(function (el) {
      var m = messages.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
      el.querySelector(".pnl-msg-body").textContent = m.message; // plain text, never HTML
    });
  }
  function setHandled(id, done) {
    return sb.from("contact_messages").update({ handled: done }).eq("id", id).then(function (r) {
      if (fail(r)) return;
      messages.forEach(function (m) { if (m.id === id) m.handled = done; });
      stats.messages_open = Math.max(0, stats.messages_open + (done ? -1 : 1));
      paintMessages(); paintOverview();
    });
  }
  $("pnl-show-done").addEventListener("change", paintMessages);
  $("pnl-messages").addEventListener("click", function (e) {
    var card = e.target.closest(".pnl-msg"); if (!card) return;
    var id = card.getAttribute("data-id"), m = messages.filter(function (x) { return x.id === id; })[0];
    var d = e.target.closest("[data-done]");
    if (d) return setHandled(id, d.getAttribute("data-done") === "1");
    if (e.target.closest("[data-reply]")) {
      var text = card.querySelector("textarea").value.trim();
      if (!text) return R.toast(T("Shkruaj përgjigjen fillimisht.", "Write your reply first."), true);
      var quoted = "\n\n— " + m.name + " (" + date(m.created_at, true) + "):\n> " + String(m.message).split("\n").join("\n> ");
      location.href = "mailto:" + encodeURIComponent(m.email) + "?subject=" + encodeURIComponent("Re: " + (m.subject || "Rezyme.al")) + "&body=" + encodeURIComponent(text + quoted);
      setHandled(id, true);
    }
  });

  /* ================= Announcements ================= */
  function paintNews() {
    var newest = news.filter(function (a) { return a.active; })[0];
    $("pnl-news").innerHTML = news.length ? news.map(function (a) {
      return '<div class="pnl-row" data-id="' + esc(a.id) + '"><div class="pnl-row-main"><b></b>' + (a === newest ? ' <span class="rz-badge">' + T("në faqe tani", "live now") + "</span>" : (a.active ? "" : ' <span class="pnl-muted">' + T("fikur", "off") + "</span>")) +
        '<small class="pnl-en"></small><small>' + esc(date(a.created_at, true)) + (a.link ? " · " + esc(a.link) : "") + "</small></div>" +
        '<div class="pnl-acts"><button class="rz-btn sm ghost" data-news="toggle" type="button">' + (a.active ? T("Fike", "Turn off") : T("Ndize", "Turn on")) + '</button><button class="rz-btn sm ghost pnl-danger" data-news="del" type="button">' + T("Fshi", "Delete") + "</button></div></div>";
    }).join("") : '<p class="rz-help">' + T("Ende asnjë njoftim.", "No announcements yet.") + "</p>";
    $("pnl-news").querySelectorAll(".pnl-row").forEach(function (el) {
      var a = news.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
      el.querySelector("b").textContent = a.text_sq;
      el.querySelector(".pnl-en").textContent = a.text_en ? "EN: " + a.text_en : "";
    });
  }
  $("pnl-news-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var row = { text_sq: $("nw-sq").value.trim(), text_en: $("nw-en").value.trim() || null, link: $("nw-link").value.trim() || null, active: true };
    if (!row.text_sq) return R.toast(T("Shkruaj tekstin në shqip.", "Write the Albanian text."), true);
    if (row.link && !/^(https:\/\/|\/|[a-z0-9\-]+\.html)/.test(row.link)) return R.toast(T("Lidhja duhet të fillojë me https:// ose të jetë një faqe si templates.html.", "The link must start with https:// or be a page like templates.html."), true);
    sb.from("announcements").insert(row).select("*").single().then(function (r) {
      if (fail(r)) return;
      news.unshift(r.data); e.target.reset(); paintNews(); R.toast(T("Njoftimi u publikua.", "Announcement published."));
    });
  });
  $("pnl-news").addEventListener("click", function (e) {
    var b = e.target.closest("[data-news]"); if (!b) return;
    var id = b.closest(".pnl-row").getAttribute("data-id"), a = news.filter(function (x) { return x.id === id; })[0];
    if (b.getAttribute("data-news") === "del") {
      if (!confirm(T("Ta fshij këtë njoftim?", "Delete this announcement?"))) return;
      sb.from("announcements").delete().eq("id", id).then(function (r) { if (fail(r)) return; news = news.filter(function (x) { return x.id !== id; }); paintNews(); });
    } else {
      sb.from("announcements").update({ active: !a.active }).eq("id", id).then(function (r) { if (fail(r)) return; a.active = !a.active; paintNews(); });
    }
  });

  /* ================= Templates ================= */
  function useCount(id) { var t = (stats.templates || []).filter(function (x) { return x.id === id; })[0]; return t ? t.n : 0; }
  function paintTpls() {
    $("pnl-tpls").innerHTML = tpls.map(function (t, i) {
      return '<div class="pnl-row pnl-tpl' + (t.is_active ? "" : " off") + '" data-id="' + esc(t.id) + '"><div class="pnl-order"><button class="rz-icon" data-tpl="up" type="button" aria-label="' + T("Lart", "Up") + '"' + (i ? "" : " disabled") + '>▲</button><button class="rz-icon" data-tpl="down" type="button" aria-label="' + T("Poshtë", "Down") + '"' + (i < tpls.length - 1 ? "" : " disabled") + ">▼</button></div>" +
        '<div class="pnl-row-main"><b>' + (i + 1) + ". " + esc(R.lang() === "en" ? t.name_en : t.name_sq) + "</b><small>" + n(useCount(t.id)) + T(" CV e përdorin", " CVs use it") + "</small></div>" +
        '<label class="sr-only" for="bd-' + esc(t.id) + '">' + T("Etiketa", "Badge") + '</label><input class="rz-in pnl-badge-in" data-tpl="badge" id="bd-' + esc(t.id) + '" maxlength="20" placeholder="' + T("Etiketë, p.sh. E re", "Badge, e.g. New") + '" value="' + esc(t.badge || "") + '">' +
        '<label class="rz-check pnl-switch"><input data-tpl="active" type="checkbox"' + (t.is_active ? " checked" : "") + "> " + T("Në faqe", "On site") + "</label></div>";
    }).join("");
  }
  function saveTpl(t, patch) {
    return sb.from("templates").update(patch).eq("id", t.id).then(function (r) { if (fail(r)) return false; Object.keys(patch).forEach(function (k) { t[k] = patch[k]; }); return true; });
  }
  $("pnl-tpls").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tpl=up],[data-tpl=down]"); if (!b) return;
    var id = b.closest(".pnl-row").getAttribute("data-id"), i = tpls.findIndex(function (t) { return t.id === id; });
    var j = b.getAttribute("data-tpl") === "up" ? i - 1 : i + 1; if (j < 0 || j >= tpls.length) return;
    var a = tpls[i], c = tpls[j], sa = a.sort, sc = c.sort;
    if (sa === sc) { sa = i + 1; sc = j + 1; }
    Promise.all([saveTpl(a, { sort: sc }), saveTpl(c, { sort: sa })]).then(function () {
      tpls.sort(function (x, y) { return x.sort - y.sort; }); paintTpls();
    });
  });
  $("pnl-tpls").addEventListener("change", function (e) {
    var el = e.target, row = el.closest(".pnl-row"); if (!row) return;
    var t = tpls.filter(function (x) { return x.id === row.getAttribute("data-id"); })[0];
    if (el.getAttribute("data-tpl") === "active") {
      if (!el.checked && tpls.filter(function (x) { return x.is_active; }).length <= 1) { el.checked = true; return R.toast(T("Duhet të mbetet të paktën një shabllon.", "At least one template must stay on."), true); }
      saveTpl(t, { is_active: el.checked }).then(function (ok) { if (ok) { paintTpls(); R.toast(T("U ruajt.", "Saved.")); } });
    }
    if (el.getAttribute("data-tpl") === "badge") saveTpl(t, { badge: el.value.trim() || null }).then(function (ok) { if (ok) R.toast(T("Etiketa u ruajt.", "Badge saved.")); });
  });

  /* ================= Codes ================= */
  function paintCodes() {
    $("pnl-codes").innerHTML = codes.length ? codes.map(function (c) {
      var expired = c.expires_at && new Date(c.expires_at) < new Date(), full = c.max_uses && c.uses >= c.max_uses;
      var state = !c.active ? T("fikur", "off") : expired ? T("ka skaduar", "expired") : full ? T("u mbarua", "used up") : T("aktiv", "active");
      return '<div class="pnl-row" data-code="' + esc(c.code) + '"><div class="pnl-row-main"><b class="pnl-code">' + esc(c.code) + '</b> <span class="rz-badge">' + esc(planName(c.plan)) + '</span> <span class="pnl-muted">' + esc(state) + "</span>" +
        "<small>" + n(c.uses) + (c.max_uses ? " / " + n(c.max_uses) : "") + T(" përdorime", " uses") + (c.expires_at ? T(" · deri më ", " · until ") + esc(date(c.expires_at)) : "") + (c.note ? " · " + esc(c.note) : "") + "</small></div>" +
        '<div class="pnl-acts"><button class="rz-btn sm ghost" data-c="copy" type="button">' + T("Kopjo", "Copy") + '</button><button class="rz-btn sm ghost" data-c="toggle" type="button">' + (c.active ? T("Fike", "Turn off") : T("Ndize", "Turn on")) + '</button><button class="rz-btn sm ghost pnl-danger" data-c="del" type="button">' + T("Fshi", "Delete") + "</button></div></div>";
    }).join("") : '<p class="rz-help">' + T("Ende asnjë kod.", "No codes yet.") + "</p>";
  }
  $("cd-random").addEventListener("click", function () {
    var a = new Uint8Array(4); crypto.getRandomValues(a);
    $("cd-code").value = "RZ-" + Array.prototype.map.call(a, function (b) { return "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]; }).join("");
  });
  $("pnl-code-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var code = $("cd-code").value.trim().toUpperCase().replace(/\s+/g, "-");
    if (!/^[A-Z0-9\-]{3,30}$/.test(code)) return R.toast(T("Kodi: 3–30 shkronja, numra ose viza (-).", "Code: 3–30 letters, digits or dashes (-)."), true);
    var max = parseInt($("cd-max").value, 10), exp = $("cd-exp").value;
    var row = { code: code, plan: $("cd-plan").value, note: $("cd-note").value.trim() || null, max_uses: max > 0 ? max : null, expires_at: exp ? new Date(exp + "T23:59:59").toISOString() : null };
    sb.from("promo_codes").insert(row).select("*").single().then(function (r) {
      if (r.error && /duplicate|unique/i.test(r.error.message)) return R.toast(T("Ky kod ekziston tashmë.", "This code already exists."), true);
      if (fail(r)) return;
      codes.unshift(r.data); e.target.reset(); paintCodes(); R.toast(T("Kodi u krijua: ", "Code created: ") + code);
    });
  });
  $("pnl-codes").addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return;
    var code = b.closest(".pnl-row").getAttribute("data-code"), c = codes.filter(function (x) { return x.code === code; })[0], act = b.getAttribute("data-c");
    if (act === "copy") return (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { R.toast(T("Kodi u kopjua.", "Code copied.")); }, function () { prompt(T("Kopjo kodin:", "Copy the code:"), code); });
    if (act === "del") {
      if (!confirm(T("Ta fshij kodin " + code + "? Paketat e aktivizuara mbeten.", "Delete code " + code + "? Plans already switched on stay."))) return;
      return sb.from("promo_codes").delete().eq("code", code).then(function (r) { if (fail(r)) return; codes = codes.filter(function (x) { return x.code !== code; }); paintCodes(); });
    }
    sb.from("promo_codes").update({ active: !c.active }).eq("code", code).then(function (r) { if (fail(r)) return; c.active = !c.active; paintCodes(); });
  });

  /* ================= Tabs, refresh, language ================= */
  var TABS = { overview: "permbledhje", visitors: "vizitoret", reports: "raportet", users: "llogarite", messages: "mesazhet", orders: "porosite", news: "njoftimet", templates: "shabllonet", codes: "kodet", posters: "afishet", push: "push", sponsors: "sponsoret", offer: "oferta" };
  function showTab(id, push) {
    var b = document.querySelector('.pnl-tabs [data-tab="' + id + '"]') || document.querySelector(".pnl-tabs [data-tab]");
    id = b.getAttribute("data-tab");
    document.querySelectorAll(".pnl-tabs [data-tab]").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); x.tabIndex = x === b ? 0 : -1; });
    document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== id; });
    $("pnl-title").textContent = b.querySelector("span").textContent;
    if (push && location.hash !== "#" + TABS[id]) history.replaceState(null, "", "#" + TABS[id]);
    if (b.scrollIntoView && window.innerWidth < 1000) b.scrollIntoView({ block: "nearest", inline: "center" });
    var main = document.querySelector(".pnl-main"); if (push && main && main.getBoundingClientRect().top < 0) window.scrollTo(0, window.scrollY + main.getBoundingClientRect().top - 12);
    if (id === "visitors" && typeof loadTraffic === "function" && stats) loadTraffic();
    if (id === "push") loadPush();
    if (id === "sponsors") loadSponsors();
  }
  function fromHash() { var h = location.hash.slice(1); for (var k in TABS) if (TABS[k] === h) return k; return "overview"; }
  document.querySelector(".pnl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) showTab(b.getAttribute("data-tab"), true); });
  document.querySelector(".pnl-tabs").addEventListener("keydown", function (e) {
    if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].indexOf(e.key) < 0) return;
    var list = [].slice.call(document.querySelectorAll(".pnl-tabs [data-tab]")), i = list.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault();
    var j = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : (e.key === "ArrowDown" || e.key === "ArrowRight") ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[j].focus(); showTab(list[j].getAttribute("data-tab"), true);
  });
  window.addEventListener("hashchange", function () { showTab(fromHash(), false); });
  showTab(fromHash(), false);
  $("pnl-refresh").addEventListener("click", function () { if (stats) loadAll(); });
  document.addEventListener("rz:lang", function () { if (stats) paintAll(); var sel = document.querySelector('.pnl-tabs [aria-selected="true"] span'); if (sel) $("pnl-title").textContent = sel.textContent; });
})();
