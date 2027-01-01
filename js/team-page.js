/* Team page for Biznes customers: create the team, logo, join code, members and the CVs they share. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var root = document.getElementById("tm-root");
  var acc = null, members = [];
  function T(sq, en) { return R.t(sq, en); }
  function esc(s) { return RZT.esc(s); }
  function $(id) { return document.getElementById(id); }
  function when(d) { try { return d ? new Date(d).toLocaleDateString(R.lang() === "en" ? "en-GB" : "sq-AL", { day: "numeric", month: "short", year: "numeric" }) : "—"; } catch (e) { return ""; } }
  function fail(r) { if (r.error) { R.toast(R.errorText(r.error), true); return true; } return false; }
  function joinLink() { return R.siteUrl("llogaria.html?kod=" + acc.team.join_code); }

  if (!sb) return;
  R.requireLogin("ekipi.html").then(function (u) { if (!u) return; load(); });
  function load() {
    R.account(true).then(function (a) {
      acc = a || {};
      if (acc.team && acc.team.role === "owner") return sb.rpc("team_members").then(function (r) { members = r.data || []; paint(); });
      paint();
    });
  }

  function paint() {
    var t = acc.team;
    $("tm-sub").textContent = t ? t.name : "";
    if (t && t.role === "member") { root.innerHTML = '<div class="rz-card"><p>' + T("Je anëtar i ekipit ", "You're a member of the team ") + "<b>" + esc(t.name) + "</b>. " + T("Vetëm pronari i ekipit e menaxhon këtë faqe.", "Only the team owner manages this page.") + "</p></div>"; return; }
    if (!t) {
      if (acc.plan !== "biznes") {
        root.innerHTML = '<div class="rz-card"><h2>' + T("Ekipet janë pjesë e paketës Biznes", "Teams are part of the Business plan") + "</h2><p>" + T("Për shkolla, universitete dhe agjenci: një kod për studentët ose kandidatët, logoja juaj në CV dhe lista e anëtarëve.", "For schools, universities and agencies: one code for students or candidates, your logo on CVs and a member list.") + '</p><a class="rz-btn" href="porosit.html?p=biznes">' + T("Kërko ofertë", "Request an offer") + "</a></div>";
        return;
      }
      root.innerHTML = '<form class="rz-card rz-narrowcard" id="tm-create" novalidate><h2>' + T("Krijo ekipin", "Create your team") + '</h2><div class="rz-field"><label for="tm-name">' + T("Emri i shkollës, universitetit ose agjencisë", "Name of the school, university or agency") + '</label><input class="rz-in" id="tm-name" maxlength="120" type="text"></div><button class="rz-btn" type="submit">' + T("Krijo", "Create") + "</button></form>";
      $("tm-create").addEventListener("submit", function (e) {
        e.preventDefault();
        sb.rpc("create_team", { team_name: $("tm-name").value }).then(function (r) { if (fail(r)) return; R.toast(T("Ekipi u krijua.", "Team created.")); load(); });
      });
      return;
    }
    var seats = t.seats ? " / " + t.seats : "";
    root.innerHTML =
      (t.active === false ? '<div class="rz-upsell"><p><b>' + T("Paketa Biznes ka mbaruar.", "The Business plan has ended.") + "</b> " + T("Anëtarët nuk kanë më Pro dhe kodi nuk pranon anëtarë të rinj.", "Members no longer have Pro and the code doesn't accept new members.") + '</p><a class="rz-btn sm" href="porosit.html?p=biznes">' + T("Rinovo", "Renew") + "</a></div>" : "") +
      '<div class="rz-team-grid">' +
      '<div class="rz-card"><h2>' + T("Fto anëtarët", "Invite members") + "</h2><p>" + T("Jepu studentëve ose kandidatëve këtë kod, ose dërgoju lidhjen. Kur bashkohen marrin Pro falas.", "Give students or candidates this code, or send them the link. When they join they get Pro for free.") + '</p><div class="rz-code-big">' + esc(t.join_code) + '</div><div class="row-a"><button class="rz-btn sm" data-copy="code" type="button">' + T("Kopjo kodin", "Copy code") + '</button><button class="rz-btn sm ghost" data-copy="link" type="button">' + T("Kopjo lidhjen", "Copy link") + '</button><button class="rz-btn sm ghost" id="tm-newcode" type="button">' + T("Kod i ri", "New code") + "</button></div>" +
      '<p class="rz-help">' + T("Anëtarë: ", "Members: ") + "<b>" + members.length + seats + "</b>" + T(". Një kod i ri e çaktivizon të vjetrin; anëtarët ekzistues mbeten.", ". A new code turns off the old one; current members stay.") + "</p></div>" +
      '<div class="rz-card"><h2>' + T("Emri dhe logoja", "Name and logo") + '</h2><div class="rz-field"><label for="tm-rename">' + T("Emri i ekipit", "Team name") + '</label><div style="display:flex;gap:8px"><input class="rz-in" id="tm-rename" maxlength="120" type="text" value="' + esc(t.name) + '"><button class="rz-btn sm ghost" id="tm-save-name" type="button">' + T("Ruaj", "Save") + "</button></div></div>" +
      '<div class="rz-logo-row"><div class="rz-logo-prev">' + (t.logo_url ? '<img alt="" src="' + esc(t.logo_url) + '">' : "<span>" + T("Pa logo", "No logo") + "</span>") + '</div><div><label class="rz-btn sm" for="tm-logo">' + T("Ngarko logon", "Upload logo") + '</label><input accept="image/png,image/jpeg,image/webp" class="sr-only" id="tm-logo" type="file">' + (t.logo_url ? ' <button class="rz-btn sm ghost" id="tm-logo-del" type="button">' + T("Hiqe", "Remove") + "</button>" : "") + '<p class="rz-help">' + T("PNG me sfond transparent duket më mirë. Anëtarët zgjedhin vetë nëse e shfaqin në CV (te «Stili»).", "A PNG with a transparent background looks best. Members choose whether to show it on their CV (under “Style”).") + "</p></div></div></div>" +
      "</div>" +
      '<div class="rz-card" style="margin-top:20px"><div class="rz-tm-head"><h2>' + T("Anëtarët", "Members") + '</h2><button class="rz-btn sm ghost" id="tm-csv" type="button"' + (members.length ? "" : " disabled") + ">" + T("Shkarko CSV", "Download CSV") + "</button></div>" +
      (members.length ? '<div class="pnl-tablewrap"><table class="pnl-table rz-tm-table"><thead><tr><th>' + T("Emri", "Name") + "</th><th>Email</th><th>" + T("U bashkua", "Joined") + "</th><th>" + T("CV", "CVs") + "</th><th>" + T("Ndarë me ju", "Shared with you") + "</th><th>" + T("Ndryshuar", "Edited") + "</th><th></th></tr></thead><tbody>" +
        members.map(function (m) { return '<tr data-id="' + m.user_id + '"><td data-l="' + T("Emri", "Name") + '">' + esc(m.full_name || "—") + '</td><td data-l="Email">' + esc(m.email) + '</td><td data-l="' + T("U bashkua", "Joined") + '">' + when(m.joined_at) + '</td><td data-l="CV">' + m.cv_count + '</td><td data-l="' + T("Ndarë", "Shared") + '">' + m.shared_count + '</td><td data-l="' + T("Ndryshuar", "Edited") + '">' + when(m.last_update) + '</td><td class="act">' + (m.shared_count ? '<button class="rz-btn sm" data-view type="button">' + T("Shiko CV-të", "View CVs") + "</button>" : "") + '<button class="rz-btn sm ghost" data-remove type="button">' + T("Hiq", "Remove") + "</button></td></tr>"; }).join("") + "</tbody></table></div>"
        : '<p class="rz-help">' + T("Ende asnjë anëtar. Ndaje kodin më sipër.", "No members yet. Share the code above.") + "</p>") +
      '<p class="rz-help" style="margin-top:12px">' + T("Shihni vetëm CV-të që anëtarët zgjedhin t’i ndajnë me ju. Të tjerat mbeten private.", "You only see the CVs members choose to share with you. The rest stay private.") + "</p></div>";
    wire();
  }

  function wire() {
    root.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-copy") === "code" ? acc.team.join_code : joinLink();
        (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { R.toast(T("U kopjua.", "Copied.")); }, function () { prompt(T("Kopjo:", "Copy:"), v); });
      });
    });
    $("tm-newcode").addEventListener("click", function () {
      if (!confirm(T("Të bëj një kod të ri? I vjetri nuk do funksionojë më.", "Make a new code? The old one will stop working."))) return;
      sb.rpc("update_team", { new_code: true }).then(function (r) { if (fail(r)) return; acc = r.data; paint(); R.toast(T("Kodi u ndryshua.", "Code changed.")); });
    });
    $("tm-save-name").addEventListener("click", function () {
      sb.rpc("update_team", { team_name: $("tm-rename").value }).then(function (r) { if (fail(r)) return; acc = r.data; paint(); R.toast(T("Emri u ruajt.", "Name saved.")); });
    });
    $("tm-logo").addEventListener("change", function () {
      var f = this.files[0]; if (!f) return;
      if (f.size > 1048576) { R.toast(T("Logoja duhet të jetë nën 1 MB.", "The logo must be under 1 MB."), true); return; }
      var ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg", path = acc.team.id + "/logo." + ext;
      sb.storage.from("org-logos").upload(path, f, { upsert: true, contentType: f.type }).then(function (up) {
        if (fail(up)) return;
        var url = sb.storage.from("org-logos").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
        sb.rpc("update_team", { logo: url }).then(function (r) { if (fail(r)) return; acc = r.data; paint(); R.toast(T("Logoja u ngarkua.", "Logo uploaded.")); });
      });
    });
    var del = $("tm-logo-del");
    if (del) del.addEventListener("click", function () { sb.rpc("update_team", { clear_logo: true }).then(function (r) { if (fail(r)) return; acc = r.data; paint(); }); });
    var csv = $("tm-csv");
    if (csv) csv.addEventListener("click", function () {
      function cell(v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
      var rows = [[T("Emri", "Name"), "Email", T("Universiteti", "University"), T("U bashkua", "Joined"), "CV", T("Ndarë", "Shared"), T("Ndryshuar", "Edited")]].concat(members.map(function (m) { return [m.full_name, m.email, m.university, when(m.joined_at), m.cv_count, m.shared_count, when(m.last_update)]; }));
      var blob = new Blob(["\ufeff" + rows.map(function (r) { return r.map(cell).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "anetaret-" + acc.team.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".csv"; a.click();
    });
    root.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.closest("tr").getAttribute("data-id"), m = members.filter(function (x) { return x.user_id === id; })[0];
        if (!confirm(T("Ta heq ", "Remove ") + (m.full_name || m.email) + T(" nga ekipi? Humbet Pro-në e ekipit.", " from the team? They lose the team's Pro."))) return;
        sb.rpc("team_remove", { member: id }).then(function (r) { if (fail(r)) return; members = members.filter(function (x) { return x.user_id !== id; }); paint(); R.toast(T("Anëtari u hoq.", "Member removed.")); });
      });
    });
    root.querySelectorAll("[data-view]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.closest("tr").getAttribute("data-id"), m = members.filter(function (x) { return x.user_id === id; })[0];
        sb.from("cvs").select("id,title,template_id,accent,language,data,updated_at").eq("user_id", id).eq("org_shared", true).order("updated_at", { ascending: false }).then(function (r) {
          if (fail(r)) return;
          var list = r.data || []; if (!list.length) return R.toast(T("Nuk ka CV të ndara.", "No shared CVs."), true);
          showCv(m, list, 0);
        });
      });
    });
  }

  var dlg = $("tm-cv-dialog"), current = null;
  function showCv(m, list, i) {
    var c = list[i]; current = c;
    $("tm-cv-title").innerHTML = esc((m.full_name || m.email) + " · " + c.title) + (list.length > 1 ? ' <select class="rz-in" id="tm-cv-pick" style="width:auto;display:inline-block;min-height:32px;margin-left:8px">' + list.map(function (x, j) { return "<option value=\"" + j + "\"" + (j === i ? " selected" : "") + ">" + esc(x.title) + "</option>"; }).join("") + "</select>" : "");
    $("tm-cv-page").innerHTML = RZT.render(c.template_id, c.data, c.language, c.accent);
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
    var box = $("tm-cv-page"), cv = box.firstElementChild, w = box.clientWidth;
    if (cv && w) { cv.style.transformOrigin = "top left"; cv.style.transform = "scale(" + Math.min(1, w / 794) + ")"; box.style.height = cv.scrollHeight * Math.min(1, w / 794) + "px"; }
    var pick = $("tm-cv-pick"); if (pick) pick.addEventListener("change", function () { showCv(m, list, +this.value); });
  }
  dlg.querySelector("[data-close]").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
  $("tm-cv-print").addEventListener("click", function () {
    if (!current) return;
    $("rz-print").innerHTML = RZT.render(current.template_id, current.data, current.language, current.accent);
    document.body.classList.add("rz-printing"); window.print(); setTimeout(function () { document.body.classList.remove("rz-printing"); }, 800);
  });
  document.addEventListener("rz:lang", function () { if (acc) paint(); });
})();
