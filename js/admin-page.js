/* Rezyme.al admin dashboard. All numbers come from admin-only database functions; CV contents are never loaded here. */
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
  var stats = null, users = [], messages = [];
  var PLANS = { falas: ["Falas", "Free"], student: ["Student", "Student"], pro: ["Pro", "Pro"], biznes: ["Biznes", "Business"] };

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
      sb.rpc("admin_users", { search: $("pnl-search").value.trim(), lim: 500 }),
      sb.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(300)
    ]).then(function (r) {
      if (r[0].error) return R.toast(R.errorText(r[0].error), true);
      stats = r[0].data; users = r[1].data || []; messages = r[2].data || [];
      paintOverview(); paintUsers(); paintMessages();
    });
  }

  /* ---------- overview ---------- */
  function paintOverview() {
    var s = stats;
    var kpis = [
      [T("Llogari", "Accounts"), s.accounts, "+" + n(s.accounts_7d) + T(" këtë javë", " this week")],
      [T("Studentë", "Students"), s.students, s.accounts ? Math.round(s.students / s.accounts * 100) + "% " + T("e llogarive", "of accounts") : ""],
      [T("CV të krijuara", "CVs created"), s.cvs, "+" + n(s.cvs_7d) + T(" këtë javë", " this week")],
      [T("CV të ndara me lidhje", "CVs shared by link"), s.shared, ""],
      [T("Letra motivimi", "Cover letters"), s.letters, ""],
      [T("Email të konfirmuar", "Confirmed emails"), s.confirmed, s.accounts ? n(s.accounts - s.confirmed) + T(" pa konfirmuar", " not confirmed") : ""],
      [T("Mesazhe të hapura", "Open messages"), s.messages_open, s.messages_open ? T("shiko te Mesazhet", "see Messages") : T("asnjë në pritje", "none waiting")]
    ];
    $("pnl-kpis").innerHTML = kpis.map(function (k, i) {
      return '<div class="pnl-kpi' + (i === 6 && k[1] ? " hot" : "") + '"><small>' + esc(k[0]) + "</small><b>" + n(k[1]) + "</b><span>" + esc(k[2]) + "</span></div>";
    }).join("");
    var c = $("pnl-msg-count"); c.hidden = !s.messages_open; c.textContent = s.messages_open;

    var days = s.signups_by_day || [], max = Math.max(1, Math.max.apply(null, days.map(function (d) { return d.n; })));
    $("pnl-days").innerHTML = days.map(function (d) {
      return '<div class="pnl-day" title="' + esc(date(d.day) + ": " + d.n) + '"><i style="height:' + (d.n ? Math.max(4, d.n / max * 100) : 0) + '%"></i>' + (d.n ? "<em>" + d.n + "</em>" : "") + "</div>";
    }).join("");
    $("pnl-days-axis").innerHTML = days.length ? "<span>" + esc(date(days[0].day)) + "</span><span>" + esc(date(days[days.length - 1].day)) + "</span>" : "";

    function bars(el, rows, label) {
      var m = Math.max(1, Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([0])));
      $(el).innerHTML = rows.length ? rows.map(function (x) {
        return '<div class="pnl-bar"><span>' + esc(label(x)) + '</span><div><i style="width:' + (x.n / m * 100) + '%"></i></div><b>' + n(x.n) + "</b></div>";
      }).join("") : '<p class="rz-help">' + T("Ende pa të dhëna.", "No data yet.") + "</p>";
    }
    bars("pnl-templates", s.templates || [], function (x) { return x.name; });
    bars("pnl-unis", s.universities || [], function (x) { return x.domain; });
    var langs = s.languages || {};
    bars("pnl-langs", Object.keys(langs).map(function (k) { return { n: langs[k], k: k }; }), function (x) { return x.k === "en" ? T("Anglisht", "English") : T("Shqip", "Albanian"); });
  }

  /* ---------- accounts ---------- */
  function paintUsers() {
    $("pnl-user-count").textContent = n(users.length) + T(" llogari", " accounts");
    $("pnl-users").innerHTML = users.length ? users.map(function (u) {
      var plan = PLANS[u.plan] ? PLANS[u.plan][R.lang() === "en" ? 1 : 0] : u.plan;
      return '<tr data-id="' + esc(u.id) + '"><td><b>' + esc(u.full_name || "–") + "</b>" + (u.university ? "<br><small>" + esc(u.university) + "</small>" : "") + "</td>" +
        "<td>" + esc(u.email) + (u.confirmed ? "" : '<br><small class="pnl-warn">' + T("pa konfirmuar", "not confirmed") + "</small>") + "</td>" +
        '<td><span class="rz-badge">' + esc(plan) + "</span></td><td>" + n(u.cv_count) + "</td><td>" + n(u.letter_count) + "</td>" +
        "<td>" + esc(date(u.created_at)) + "</td><td>" + esc(date(u.last_sign_in, true)) + "</td>" +
        '<td><label class="sr-only" for="pl-' + esc(u.id) + '">' + T("Ndrysho paketën", "Change plan") + '</label><select class="rz-in pnl-plan" id="pl-' + esc(u.id) + '">' +
        Object.keys(PLANS).map(function (p) { return '<option value="' + p + '"' + (p === u.plan ? " selected" : "") + ">" + PLANS[p][R.lang() === "en" ? 1 : 0] + "</option>"; }).join("") + "</select></td></tr>";
    }).join("") : '<tr><td colspan="8" class="rz-help">' + T("Asnjë llogari.", "No accounts.") + "</td></tr>";
  }
  var searchT;
  $("pnl-search").addEventListener("input", function () {
    clearTimeout(searchT);
    searchT = setTimeout(function () {
      sb.rpc("admin_users", { search: $("pnl-search").value.trim(), lim: 500 }).then(function (r) { if (!r.error) { users = r.data || []; paintUsers(); } });
    }, 300);
  });
  $("pnl-users").addEventListener("change", function (e) {
    var sel = e.target.closest(".pnl-plan"); if (!sel) return;
    var id = sel.closest("tr").getAttribute("data-id"), u = users.filter(function (x) { return x.id === id; })[0];
    if (!confirm(T("Ta ndryshoj paketën e " + (u.email || "") + " në «" + sel.options[sel.selectedIndex].text + "»?", "Change the plan of " + (u.email || "") + " to “" + sel.options[sel.selectedIndex].text + "”?"))) { sel.value = u.plan; return; }
    sb.rpc("admin_set_plan", { target: id, new_plan: sel.value }).then(function (r) {
      if (r.error) { sel.value = u.plan; return R.toast(R.errorText(r.error), true); }
      u.plan = sel.value; R.toast(T("Paketa u ndryshua.", "Plan changed.")); paintUsers();
    });
  });

  /* ---------- messages ---------- */
  function paintMessages() {
    var all = $("pnl-show-done").checked;
    var list = messages.filter(function (m) { return all || !m.handled; });
    $("pnl-messages").innerHTML = list.length ? list.map(function (m) {
      var reply = "mailto:" + encodeURIComponent(m.email) + "?subject=" + encodeURIComponent("Re: " + (m.subject || "Rezyme.al"));
      return '<article class="rz-card pnl-msg' + (m.handled ? " done" : "") + '" data-id="' + esc(m.id) + '"><div class="pnl-msg-top"><div><b>' + esc(m.name) + "</b> · " + esc(m.email) + "<br><small>" + esc(date(m.created_at, true)) + (m.subject ? " · " + esc(m.subject) : "") + "</small></div>" +
        '<div class="row-a"><a class="rz-btn sm" href="' + esc(reply) + '">' + T("Përgjigju", "Reply") + "</a>" +
        '<button class="rz-btn sm ghost" data-done="' + (m.handled ? "0" : "1") + '" type="button">' + (m.handled ? T("Rihape", "Reopen") : T("Shëno si të trajtuar", "Mark as handled")) + "</button></div></div>" +
        '<p class="pnl-msg-body"></p></article>';
    }).join("") : '<div class="rz-card"><p style="margin:0">' + T("Nuk ka mesazhe në pritje.", "No messages waiting.") + "</p></div>";
    // message text is set as plain text, never as HTML
    $("pnl-messages").querySelectorAll(".pnl-msg").forEach(function (el) {
      var m = messages.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
      el.querySelector(".pnl-msg-body").textContent = m.message;
    });
  }
  $("pnl-show-done").addEventListener("change", paintMessages);
  $("pnl-messages").addEventListener("click", function (e) {
    var b = e.target.closest("[data-done]"); if (!b) return;
    var id = b.closest(".pnl-msg").getAttribute("data-id"), done = b.getAttribute("data-done") === "1";
    sb.from("contact_messages").update({ handled: done }).eq("id", id).then(function (r) {
      if (r.error) return R.toast(R.errorText(r.error), true);
      messages.forEach(function (m) { if (m.id === id) m.handled = done; });
      stats.messages_open = Math.max(0, stats.messages_open + (done ? -1 : 1));
      paintMessages(); paintOverview();
    });
  });

  /* ---------- tabs, refresh, language ---------- */
  document.querySelector(".pnl-tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]"); if (!b) return;
    document.querySelectorAll(".pnl-tabs button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
    document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== b.getAttribute("data-tab"); });
  });
  $("pnl-refresh").addEventListener("click", function () { if (stats) loadAll(); });
  document.addEventListener("rz:lang", function () { if (stats) { paintOverview(); paintUsers(); paintMessages(); } });
})();
