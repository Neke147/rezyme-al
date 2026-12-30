/* My account: saved CVs, cover letters and profile details. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var list = document.getElementById("rz-cv-list");
  var letters = document.getElementById("rz-letter-area");
  var me = null, profile = null, cvs = [], lts = [];
  function T(sq, en) { return R.t(sq, en); }
  function esc(s) { return RZT.esc(s); }
  function when(d) { try { return new Date(d).toLocaleDateString(R.lang() === "en" ? "en-GB" : "sq-AL", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }
  function isStudent() { return profile && (profile.plan === "student" || profile.is_student); }

  if (!sb) { list.innerHTML = "<p>" + T("Nuk u lidhëm dot me serverin.", "We couldn't reach the server.") + "</p>"; return; }

  R.requireLogin("llogaria.html").then(function (u) {
    if (!u) return;
    me = u;
    return Promise.all([
      sb.from("profiles").select("*").eq("id", u.id).maybeSingle(),
      sb.from("cvs").select("id,title,template_id,accent,language,data,is_public,share_slug,updated_at").order("updated_at", { ascending: false }),
      sb.from("cover_letters").select("id,title,company,updated_at").order("updated_at", { ascending: false })
    ]).then(function (r) {
      profile = r[0].data || {};
      cvs = r[1].data || [];
      lts = r[2].data || [];
      if (r[1].error) R.toast(R.errorText(r[1].error), true);
      paint();
    });
  });

  function paint() {
    var name = profile.full_name || (me.user_metadata && me.user_metadata.full_name) || "";
    document.getElementById("rz-acc-hello").textContent = (name ? T("Përshëndetje, ", "Hello, ") + name + " · " : "") + me.email;
    document.getElementById("rz-plan").innerHTML = T("Paketa: ", "Plan: ") + '<span class="rz-badge">' + (isStudent() ? "Student" : T("Falas", "Free")) + "</span>" +
      (isStudent() ? "" : '<br><small class="rz-help">' + T("Me email universiteti (.edu.al) merr falas letrat e motivimit dhe lidhjen për ta ndarë CV-në.", "With a university email (.edu.al) you get cover letters and a share link for free.") + "</small>");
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
        var share = c.is_public && c.share_slug ? R.siteUrl("cv.html?s=" + c.share_slug) : "";
        return '<article class="rz-cvcard" data-id="' + c.id + '"><a class="thumb" href="editor.html?id=' + c.id + '" aria-label="' + esc(T("Ndrysho ", "Edit ") + c.title) + '">' + RZT.render(c.template_id, c.data, c.language, c.accent) + "</a>" +
          '<div class="meta"><b>' + esc(c.title) + "</b><small>" + esc((t ? t[l] : c.template_id) + " · " + T("ndryshuar ", "edited ") + when(c.updated_at)) + "</small>" +
          '<div class="row-a"><a class="rz-btn sm" href="editor.html?id=' + c.id + '">' + T("Ndrysho", "Edit") + "</a>" +
          '<button class="rz-btn sm ghost" data-act="copy" type="button">' + T("Kopjo", "Duplicate") + "</button>" +
          '<button class="rz-btn sm ghost" data-act="del" type="button">' + T("Fshi", "Delete") + "</button></div>" +
          (isStudent() ? '<div class="row-a">' + (share ? '<button class="rz-btn sm ghost" data-act="link" data-url="' + esc(share) + '" type="button">' + T("Kopjo lidhjen", "Copy link") + '</button><button class="rz-btn sm ghost" data-act="unshare" type="button">' + T("Mos e ndaj", "Stop sharing") + "</button>" : '<button class="rz-btn sm ghost" data-act="share" type="button">' + T("Ndaje me lidhje", "Share with a link") + "</button>") + "</div>" : "") +
          "</div></article>";
      }).join("");
    list.querySelectorAll(".rz-cvcard .thumb").forEach(function (box) { var cv = box.firstElementChild; if (cv) cv.style.transform = "scale(" + box.clientWidth / 794 + ")"; });
  }

  function paintLetters() {
    if (!isStudent()) {
      letters.innerHTML = '<div class="rz-card"><p style="margin:0">' + T("Letrat e motivimit janë falas për studentët. Regjistrohu me email-in e universitetit (.edu.al) për t’i hapur.", "Cover letters are free for students. Sign up with your university email (.edu.al) to unlock them.") + "</p></div>";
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
    sb.rpc("redeem_code", { input: code }).then(function (r) {
      if (r.error) {
        var m = r.error.message || "";
        return R.toast(/expired/.test(m) ? T("Ky kod ka skaduar.", "This code has expired.") : /used_up/.test(m) ? T("Ky kod është përdorur tashmë nga të gjithë.", "This code has no uses left.") : /invalid/.test(m) ? T("Ky kod nuk ekziston ose nuk është aktiv.", "This code doesn't exist or isn't active.") : R.errorText(r.error), true);
      }
      profile.plan = r.data; profile.is_student = r.data === "student";
      document.getElementById("pf-code").value = "";
      R.toast(T("Kodi u aplikua. Paketa jote tani: ", "Code applied. Your plan is now: ") + (r.data === "student" ? "Student" : r.data));
      paint();
    });
  });
  document.getElementById("rz-logout").addEventListener("click", function () { R.signOut(); });
  document.addEventListener("rz:lang", function () { if (me) paint(); });
})();
