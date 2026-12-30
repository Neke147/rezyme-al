/* Templates page: the 12 templates with a live sample CV, a large preview and a link into the editor. */
(function () {
  var grid = document.getElementById("rz-templates");
  if (!grid || !window.RZT) return;

  function lang() { return window.rzLang ? window.rzLang.get() : "sq"; }
  function T(sq, en) { return lang() === "en" ? en : sq; }

  function fit(box) {
    var cv = box.firstElementChild;
    if (cv) cv.style.transform = "scale(" + box.clientWidth / 794 + ")";
  }

  var shown = RZT.list.slice(), badges = {};
  function applySettings(rows) {
    if (!rows || !rows.length) return;
    var order = rows.filter(function (r) { return r.is_active; }).map(function (r) { badges[r.id] = r.badge || ""; return r.id; });
    shown = order.map(function (id) { return RZT.list.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
  }
  function draw() {
    var l = lang();
    grid.innerHTML = shown.map(function (t, i) {
      return '<article class="rz-tpl" id="' + t.id + '">' +
        '<button type="button" class="rz-tpl-thumb" data-open="' + t.id + '" aria-label="' + RZT.esc(T("Shiko shabllonin ", "Preview the template ") + t[l]) + '">' + RZT.render(t.id, RZT.sample, l) + "</button>" +
        '<div class="rz-tpl-body"><h3><span class="n">' + (i + 1) + ".</span> " + RZT.esc(t[l]) + (badges[t.id] ? ' <span class="rz-tpl-badge">' + RZT.esc(badges[t.id]) + "</span>" : "") + "</h3>" +
        "<p>" + RZT.esc(l === "en" ? t.den : t.dsq) + '</p><p class="for">' + RZT.esc(T("Për: ", "For: ") + (l === "en" ? t.fen : t.fsq)) + "</p>" +
        '<div class="rz-tpl-actions"><button type="button" class="rz-btn ghost" data-open="' + t.id + '">' + T("Shiko", "Preview") + '</button>' +
        '<a class="rz-btn" href="editor.html?t=' + t.id + '">' + T("Përdore", "Use it") + "</a></div></div></article>";
    }).join("");
    grid.querySelectorAll(".rz-tpl-thumb").forEach(fit);
  }

  /* Large preview dialog */
  var dlg = document.createElement("dialog");
  dlg.className = "rz-dialog";
  dlg.innerHTML = '<div class="rz-dialog-bar"><strong id="rz-dlg-title"></strong><span class="sp"></span><a class="rz-btn" id="rz-dlg-use" href="editor.html">Përdore</a><button type="button" class="rz-btn ghost" id="rz-dlg-close">Mbyll</button></div><div class="rz-dialog-page" id="rz-dlg-page"></div>';
  document.body.appendChild(dlg);
  function open(id) {
    var t = RZT.list.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var l = lang();
    document.getElementById("rz-dlg-title").textContent = t[l] + " · " + (l === "en" ? t.den : t.dsq);
    var use = document.getElementById("rz-dlg-use");
    use.href = "editor.html?t=" + t.id; use.textContent = T("Përdore këtë shabllon", "Use this template");
    document.getElementById("rz-dlg-close").textContent = T("Mbyll", "Close");
    var page = document.getElementById("rz-dlg-page");
    page.innerHTML = '<div class="rz-dialog-fit">' + RZT.render(t.id, RZT.sample, l) + "</div>";
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    var box = page.firstElementChild, s = Math.min(1, (page.clientWidth - 8) / 794);
    box.firstElementChild.style.transform = "scale(" + s + ")";
    box.style.height = box.firstElementChild.offsetHeight * s + "px";
  }
  grid.addEventListener("click", function (e) {
    var b = e.target.closest("[data-open]");
    if (b) open(b.getAttribute("data-open"));
  });
  document.getElementById("rz-dlg-close").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg && dlg.close) dlg.close(); });

  draw();
  if (window.RZ && RZ.templateSettings) RZ.templateSettings().then(function (rows) { applySettings(rows); draw(); });
  document.addEventListener("rz:lang", draw);
  window.addEventListener("resize", function () { grid.querySelectorAll(".rz-tpl-thumb").forEach(fit); });
  if (location.hash && document.getElementById(location.hash.slice(1))) {
    setTimeout(function () { document.getElementById(location.hash.slice(1)).scrollIntoView({ block: "center" }); }, 300);
  }
})();
