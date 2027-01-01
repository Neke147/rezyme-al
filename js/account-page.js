/* My account: saved CVs, cover letters and profile details. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var list = document.getElementById("rz-cv-list");
  var letters = document.getElementById("rz-letter-area");
  var me = null, profile = null, acc = null, cvs = [], lts = [];
  var q = new URLSearchParams(location.search);
  function T(sq, en) { return R.t(sq, en); }
  function esc(s) { return RZT.esc(s); }
  function when(d) { try { return new Date(d).toLocaleDateString(R.lang() === "en" ? "en-GB" : "sq-AL", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }
  function isStudent() { return R.has(acc, "student"); }
  function teamMember() { return acc && acc.team && acc.team.role === "member"; }

  if (!sb) { list.innerHTML = "<p>" + T("Nuk u lidhëm dot me serverin.", "We couldn't reach the server.") + "</p>"; return; }

  R.requireLogin("llogaria.html" + location.search).then(function (u) {
    if (!u) return;
    me = u;
    return Promise.all([
      sb.from("profiles").select("*").eq("id", u.id).maybeSingle(),
      sb.from("cvs").select("id,title,template_id,accent,language,data,is_public,share_slug,org_shared,updated_at").order("updated_at", { ascending: false }),
      sb.from("cover_letters").select("id,title,company,updated_at").order("updated_at", { ascending: false }),
      R.account()
    ]).then(function (r) {
      profile = r[0].data || {}; acc = r[3] || { plan: "falas" };
      cvs = r[1].data || [];
      lts = r[2].data || [];
      if (r[1].error) R.toast(R.errorText(r[1].error), true);
      paint();
      var k = q.get("kod"); if (k && /^EKIP-[A-Z0-9]{6}$/i.test(k)) { document.getElementById("pf-code").value = k.toUpperCase(); document.getElementById("pf-code").focus(); R.toast(T("Kliko «Apliko» për t’u bashkuar me ekipin.", "Click “Apply” to join the team.")); }
    });
  });

  function paintPlan() {
    var plan = acc.plan || "falas", until = acc.plan_until && (plan === "pro" || plan === "biznes") && acc.base_plan === plan ? acc.plan_until : null;
    var html = T("Paketa: ", "Plan: ") + '<span class="rz-badge' + (plan === "pro" || plan === "biznes" ? " gold" : "") + '">' + R.planName(plan) + "</span>";
    if (until) html += ' <small class="rz-help">' + T("deri më ", "until ") + when(until) + "</small>";
    if (plan === "pro" && acc.base_plan !== "pro" && acc.team) html += ' <small class="rz-help">' + T("nga ekipi ", "from the team ") + esc(acc.team.name) + "</small>";
    if (acc.expired) html += '<br><small class="rz-help" style="color:var(--red-deep)">' + T("Paketa jote ", "Your ") + R.planName(acc.base_plan) + T(" ka mbaruar.", " plan has ended.") + ' <a href="porosit.html?p=' + acc.base_plan + '">' + T("Rinovo", "Renew") + "</a></small>";
    else if (plan === "falas") html += '<br><small class="rz-help">' + T("Me email universiteti (.edu.al) merr falas letrat e motivimit dhe lidhjen për ta ndarë CV-në. ", "With a university email (.edu.al) you get cover letters and a share link for free. ") + '<a href="pricing.html">' + T("Shiko Pro", "See Pro") + "</a></small>";
    else if (plan === "student") html += '<br><small class="rz-help"><a href="pricing.html#pro">' + T("Kalo në Pro", "Upgrade to Pro") + "</a>" + T(" për stilet dhe kontrollin e CV-së.", " for styles and the CV check.") + "</small>";
    document.getElementById("rz-plan").innerHTML = "<p>" + html + "</p>";
    var t = acc.team, box = document.getElementById("rz-team");
    if (t && t.role === "owner") box.innerHTML = '<div class="rz-teambox"><b>' + esc(t.name) + '</b><small class="rz-help">' + T("Ti je pronari i ekipit · ", "You own this team · ") + (t.members || 0) + T(" anëtarë", " members") + '</small><a class="rz-btn sm" href="ekipi.html">' + T("Menaxho ekipin", "Manage the team") + "</a></div>";
    else if (t) box.innerHTML = '<div class="rz-teambox">' + (t.logo_url ? '<img alt="" src="' + esc(t.logo_url) + '">' : "") + "<b>" + esc(t.name) + '</b><small class="rz-help">' + (t.active === false ? T("Paketa e ekipit ka mbaruar.", "The team's plan has ended.") : T("Je anëtar i këtij ekipi. Mund të ndash CV-të me ta nga kartat e CV-ve.", "You're a member of this team. You can share CVs with them from the CV cards.")) + '</small><button class="rz-btn sm ghost" id="rz-leave" type="button">' + T("Largohu nga ekipi", "Leave the team") + "</button></div>";
    else if (plan === "biznes") box.innerHTML = '<div class="rz-teambox"><b>' + T("Krijo ekipin tënd", "Create your team") + '</b><small class="rz-help">' + T("Shto logon dhe fto studentët ose kandidatët me një kod.", "Add your logo and invite students or candidates with a code.") + '</small><a class="rz-btn sm" href="ekipi.html">' + T("Krijo ekipin", "Create the team") + "</a></div>";
    else box.innerHTML = "";
    var lv = document.getElementById("rz-leave");
    if (lv) lv.addEventListener("click", function () {
      if (!confirm(T("Të largohesh nga ekipi? CV-të nuk do ndahen më me ta.", "Leave the team? Your CVs will no longer be shared with them."))) return;
      sb.rpc("leave_team").then(function (r) { if (r.error) return R.toast(R.errorText(r.error), true); acc = r.data; cvs.forEach(function (c) { c.org_shared = false; }); paint(); R.toast(T("U largove nga ekipi.", "You left the team.")); });
    });
  }

  function paint() {
    var name = profile.full_name || (me.user_metadata && me.user_metadata.full_name) || "";
    document.getElementById("rz-acc-hello").textContent = (name ? T("Përshëndetje, ", "Hello, ") + name + " · " : "") + me.email;
    paintPlan();
    document.getElementById("pf-name").value = profile.full_name || "";
    document.getElementById("pf-phone").value = profile.phone || "";
    document.getElementById("pf-city").value = profile.city || "";
    document.getElementById("pf-uni").value = profile.university || "";
    paintCvs(); paintLetters();
  }

  function paintCvs() {
    var l = R.lang();
    list.innerHTML = '<a class="rz-new" href="editor.html?ri=1"><span class="plus" aria-hidden="true">+</span>' + T("Krijo një CV të re", "Create a new CV") + "</a>" +
      cvs.map(function (c) {
        var t = RZT.list.filter(function (x) { return x.id === c.template_id; })[0];
        var share = c.is_public && c.share_slug ? R.siteUrl("cv?s=" + c.share_slug) : "";
        return '<article class="rz-cvcard" data-id="' + c.id + '"><a class="thumb" href="editor.html?id=' + c.id + '" aria-label="' + esc(T("Ndrysho ", "Edit ") + c.title) + '">' + RZT.render(c.template_id, c.data, c.language, c.accent) + "</a>" +
          '<div class="meta"><b>' + esc(c.title) + "</b><small>" + esc((t ? t[l] : c.template_id) + " · " + T("ndryshuar ", "edited ") + when(c.updated_at)) + "</small>" +
          '<div class="row-a"><a class="rz-btn sm" href="editor.html?id=' + c.id + '">' + T("Ndrysho", "Edit") + "</a>" +
          '<button class="rz-btn sm ghost" data-act="copy" type="button">' + T("Kopjo", "Duplicate") + "</button>" +
          '<button class="rz-btn sm ghost" data-act="del" type="button">' + T("Fshi", "Delete") + "</button></div>" +
          (isStudent() ? '<div class="row-a">' + (share ? '<button class="rz-btn sm ghost" data-act="link" data-url="' + esc(share) + '" type="button">' + T("Kopjo lidhjen", "Copy link") + '</button><button class="rz-btn sm ghost" data-act="unshare" type="button">' + T("Mos e ndaj", "Stop sharing") + "</button>" : '<button class="rz-btn sm ghost" data-act="share" type="button">' + T("Ndaje me lidhje", "Share with a link") + "</button>") + "</div>" : "") +
          (teamMember() && acc.team.active !== false ? '<div class="row-a"><label class="rz-check sm"><input data-act="team" type="checkbox"' + (c.org_shared ? " checked" : "") + "> " + T("Ndaje me ", "Share with ") + esc(acc.team.name) + "</label></div>" : "") +
          "</div></article>";
      }).join("");
    list.querySelectorAll(".rz-cvcard .thumb").forEach(function (box) { var cv = box.firstElementChild; if (cv) cv.style.transform = "scale(" + box.clientWidth / 794 + ")"; });
  }

  function paintLetters() {
    if (!isStudent()) {
      letters.innerHTML = '<div class="rz-card"><p style="margin:0">' + T("Letrat e motivimit janë falas për studentët (me email .edu.al) dhe pjesë e paketës Pro. ", "Cover letters are free for students (with a .edu.al email) and part of the Pro plan. ") + '<a href="pricing.html">' + T("Shiko paketat", "See the plans") + "</a></p></div>";
      return;
    }
    letters.innerHTML = '<div class="rz-card"><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:' + (lts.length ? 14 : 0) + 'px"><p style="margin:0">' + T("Një letër e shkurtër që shoqëron CV-në.", "A short letter to send with your CV.") + '</p><a class="rz-btn sm" href="editor.html?letra=e-re">' + T("Letër e re", "New letter") + "</a></div>" +
      lts.map(function (x) { return '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;border-top:1px solid var(--line);padding:10px 0"><div><b>' + esc(x.title) + "</b><br><small class='rz-help'>" + esc((x.company ? x.company + " · " : "") + when(x.updated_at)) + '</small></div><a class="rz-btn sm ghost" href="editor.html?letra=' + x.id + '">' + T("Hap", "Open") + "</a></div>"; }).join("") + "</div>";
  }

  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var card = b.closest(".rz-cvcard"), id = card.getAttribute("data-id");
    var cv = cvs.filter(function (c) { return c.id === id; })[0]; if (!cv) return;
    var act = b.getAttribute("data-act");
    if (act === "team") {
      var on2 = b.checked;
      sb.from("cvs").update({ org_shared: on2 }).eq("id", id).select("org_shared").single().then(function (r) {
        if (r.error) { b.checked = !on2; return R.toast(R.errorText(r.error), true); }
        cv.org_shared = r.data.org_shared;
        R.toast(on2 ? T("Ekipi tani mund ta shohë këtë CV.", "The team can now see this CV.") : T("Ekipi nuk e sheh më këtë CV.", "The team can no longer see this CV."));
      });
      return;
    }
    if (act === "del") {
      if (!confirm(T("Ta fshij këtë CV? Kjo nuk kthehet mbrapsht.", "Delete this CV? This can't be undone."))) return;
      sb.from("cvs").delete().eq("id", id).then(function (r) {
        if (r.error) return R.toast(R.errorText(r.error), true);
        cvs = cvs.filter(function (c) { return c.id !== id; }); paintCvs(); R.toast(T("CV-ja u fshi.", "CV deleted."));
      });
    } else if (act === "copy") {
      sb.from("cvs").insert({ title: cv.title + T(" (kopje)", " (copy)"), template_id: cv.template_id, accent: cv.accent, language: cv.language, data: cv.data }).select("id,title,template_id,accent,language,data,is_public,share_slug,updated_at").single().then(function (r) {
        if (r.error) return R.toast(R.errorText(r.error), true);
        cvs.unshift(r.data); paintCvs(); R.toast(T("U bë një kopje.", "Copy made."));
      });
    } else if (act === "share" || act === "unshare") {
      var on = act === "share";
      sb.from("cvs").update({ is_public: on, share_slug: on ? (cv.share_slug || R.shareId()) : cv.share_slug }).eq("id", id).select("is_public,share_slug").single().then(function (r) {
        if (r.error) return R.toast(R.errorText(r.error), true);
        cv.is_public = r.data.is_public; cv.share_slug = r.data.share_slug; paintCvs();
        R.toast(on ? T("Lidhja është gati. Kliko «Kopjo lidhjen».", "The link is ready. Click “Copy link”.") : T("CV-ja nuk ndahet më.", "The CV is no longer shared."));
      });
    } else if (act === "link") {
      var url = b.getAttribute("data-url");
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { R.toast(T("Lidhja u kopjua.", "Link copied.")); }, function () { prompt(T("Kopjo lidhjen:", "Copy the link:"), url); });
    }
  });

  document.getElementById("rz-profile").addEventListener("submit", function (e) {
    e.preventDefault();
    var upd = { full_name: document.getElementById("pf-name").value.trim(), phone: document.getElementById("pf-phone").value.trim(), city: document.getElementById("pf-city").value.trim(), university: document.getElementById("pf-uni").value.trim() };
    sb.from("profiles").update(upd).eq("id", me.id).then(function (r) {
      if (r.error) return R.toast(R.errorText(r.error), true);
      Object.keys(upd).forEach(function (k) { profile[k] = upd[k]; }); R.toast(T("Të dhënat u ruajtën.", "Details saved."));
    });
  });
  document.getElementById("rz-code").addEventListener("submit", function (e) {
    e.preventDefault();
    var code = document.getElementById("pf-code").value.trim().toUpperCase();
    if (!code) return;
    if (/^EKIP-/.test(code)) {
      sb.rpc("join_team", { code: code }).then(function (r) {
        if (r.error) {
          var m2 = r.error.message || "";
          return R.toast(/already_in_team/.test(m2) ? T("Je tashmë në një ekip. Largohu prej tij fillimisht.", "You're already in a team. Leave it first.") : /team_full/.test(m2) ? T("Ekipi është plot. Njofto shkollën ose agjencinë.", "The team is full. Let the school or agency know.") : /expired/.test(m2) ? T("Paketa e këtij ekipi ka mbaruar.", "This team's plan has ended.") : /invalid/.test(m2) ? T("Ky kod ekipi nuk ekziston.", "This team code doesn't exist.") : R.errorText(r.error), true);
        }
        acc = r.data; document.getElementById("pf-code").value = "";
        R.toast(T("U bashkove me ekipin ", "You joined the team ") + (acc.team ? acc.team.name : "") + T(". Tani ke Pro.", ". You now have Pro."));
        paint();
      });
      return;
    }
    sb.rpc("redeem_code", { input: code }).then(function (r) {
      if (r.error) {
        var m = r.error.message || "";
        return R.toast(/expired/.test(m) ? T("Ky kod ka skaduar.", "This code has expired.") : /used_up/.test(m) ? T("Ky kod është përdorur tashmë nga të gjithë.", "This code has no uses left.") : /invalid/.test(m) ? T("Ky kod nuk ekziston ose nuk është aktiv.", "This code doesn't exist or isn't active.") : R.errorText(r.error), true);
      }
      document.getElementById("pf-code").value = "";
      R.account(true).then(function (a) { acc = a || acc; R.toast(T("Kodi u aplikua. Paketa jote tani: ", "Code applied. Your plan is now: ") + R.planName(acc.plan)); paint(); });
      var k = q.get("kod"); if (k && /^EKIP-[A-Z0-9]{6}$/i.test(k)) { document.getElementById("pf-code").value = k.toUpperCase(); document.getElementById("pf-code").focus(); R.toast(T("Kliko «Apliko» për t’u bashkuar me ekipin.", "Click “Apply” to join the team.")); }
    });
  });

  function paintPlan() {
    var plan = acc.plan || "falas", until = acc.plan_until && (plan === "pro" || plan === "biznes") && acc.base_plan === plan ? acc.plan_until : null;
    var html = T("Paketa: ", "Plan: ") + '<span class="rz-badge' + (plan === "pro" || plan === "biznes" ? " gold" : "") + '">' + R.planName(plan) + "</span>";
    if (until) html += ' <small class="rz-help">' + T("deri më ", "until ") + when(until) + "</small>";
    if (plan === "pro" && acc.base_plan !== "pro" && acc.team) html += ' <small class="rz-help">' + T("nga ekipi ", "from the team ") + esc(acc.team.name) + "</small>";
    if (acc.expired) html += '<br><small class="rz-help" style="color:var(--red-deep)">' + T("Paketa jote ", "Your ") + R.planName(acc.base_plan) + T(" ka mbaruar.", " plan has ended.") + ' <a href="porosit.html?p=' + acc.base_plan + '">' + T("Rinovo", "Renew") + "</a></small>";
    else if (plan === "falas") html += '<br><small class="rz-help">' + T("Me email universiteti (.edu.al) merr falas letrat e motivimit dhe lidhjen për ta ndarë CV-në. ", "With a university email (.edu.al) you get cover letters and a share link for free. ") + '<a href="pricing.html">' + T("Shiko Pro", "See Pro") + "</a></small>";
    else if (plan === "student") html += '<br><small class="rz-help"><a href="pricing.html#pro">' + T("Kalo në Pro", "Upgrade to Pro") + "</a>" + T(" për stilet dhe kontrollin e CV-së.", " for styles and the CV check.") + "</small>";
    document.getElementById("rz-plan").innerHTML = "<p>" + html + "</p>";
    var t = acc.team, box = document.getElementById("rz-team");
    if (t && t.role === "owner") box.innerHTML = '<div class="rz-teambox"><b>' + esc(t.name) + '</b><small class="rz-help">' + T("Ti je pronari i ekipit · ", "You own this team · ") + (t.members || 0) + T(" anëtarë", " members") + '</small><a class="rz-btn sm" href="ekipi.html">' + T("Menaxho ekipin", "Manage the team") + "</a></div>";
    else if (t) box.innerHTML = '<div class="rz-teambox">' + (t.logo_url ? '<img alt="" src="' + esc(t.logo_url) + '">' : "") + "<b>" + esc(t.name) + '</b><small class="rz-help">' + (t.active === false ? T("Paketa e ekipit ka mbaruar.", "The team's plan has ended.") : T("Je anëtar i këtij ekipi. Mund të ndash CV-të me ta nga kartat e CV-ve.", "You're a member of this team. You can share CVs with them from the CV cards.")) + '</small><button class="rz-btn sm ghost" id="rz-leave" type="button">' + T("Largohu nga ekipi", "Leave the team") + "</button></div>";
    else if (plan === "biznes") box.innerHTML = '<div class="rz-teambox"><b>' + T("Krijo ekipin tënd", "Create your team") + '</b><small class="rz-help">' + T("Shto logon dhe fto studentët ose kandidatët me një kod.", "Add your logo and invite students or candidates with a code.") + '</small><a class="rz-btn sm" href="ekipi.html">' + T("Krijo ekipin", "Create the team") + "</a></div>";
    else box.innerHTML = "";
    var lv = document.getElementById("rz-leave");
    if (lv) lv.addEventListener("click", function () {
      if (!confirm(T("Të largohesh nga ekipi? CV-të nuk do ndahen më me ta.", "Leave the team? Your CVs will no longer be shared with them."))) return;
      sb.rpc("leave_team").then(function (r) { if (r.error) return R.toast(R.errorText(r.error), true); acc = r.data; cvs.forEach(function (c) { c.org_shared = false; }); paint(); R.toast(T("U largove nga ekipi.", "You left the team.")); });
    });
  }
  document.getElementById("rz-logout").addEventListener("click", function () { R.signOut(); });
  document.addEventListener("rz:lang", function () { if (me) paint(); });
})();
