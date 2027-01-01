/* Sponsors on the public pages: the logo strip (#rz-sponsors) and anonymous view/click counts for the sponsor's report. */
(function () {
  var R = window.RZ, sb = R && R.sb, box = document.getElementById("rz-sponsors");
  if (!sb || !box) return;
  var sid = null; try { sid = sessionStorage.getItem("rz-sid"); } catch (e) {}
  var path = location.pathname.replace(/\.html$/, "") || "/";
  var TIER = { kryesor: 0, partner: 1, mbeshtetes: 2 }, list = [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ev(id, kind) { sb.rpc("sponsor_event", { sponsor: id, kind: kind, sid: sid, path: path }).then(function () {}, function () {}); }
  function paint() {
    var en = R.lang() === "en", grid = box.querySelector(".rz-sp-grid");
    grid.innerHTML = list.map(function (s) {
      var tag = en ? (s.tagline_en || s.tagline_sq) : s.tagline_sq, inner = (s.logo_url ? '<img alt="' + esc(s.name) + '" loading="lazy" src="' + esc(s.logo_url) + '">' : '<span class="rz-sp-name">' + esc(s.name) + "</span>") + (tag ? "<small>" + esc(tag) + "</small>" : "");
      return '<div class="rz-sp rz-sp-' + s.tier + '" data-id="' + s.id + '">' + (s.link ? '<a href="' + esc(s.link) + '" rel="sponsored noopener" target="_blank">' + inner + "</a>" : '<div class="rz-sp-in">' + inner + "</div>") + "</div>";
    }).join("");
  }
  sb.from("sponsors").select("id,name,logo_url,link,tagline_sq,tagline_en,tier,sort").then(function (r) {
    if (r.error || !r.data || !r.data.length) return;
    var onlyTop = /pricing/.test(path);
    list = r.data.filter(function (s) { return !onlyTop || s.tier !== "mbeshtetes"; }).sort(function (a, b) { return (TIER[a.tier] - TIER[b.tier]) || (a.sort - b.sort); });
    if (!list.length) return;
    box.hidden = false; paint();
    var seen = {};
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { var id = e.target.getAttribute("data-id"); if (e.isIntersecting && !seen[id]) { seen[id] = 1; ev(id, "view"); } });
    }, { threshold: 0.6 }) : null;
    box.querySelectorAll(".rz-sp").forEach(function (el) { if (io) io.observe(el); else ev(el.getAttribute("data-id"), "view"); });
    box.addEventListener("click", function (e) { var a = e.target.closest(".rz-sp a"); if (a) ev(a.closest(".rz-sp").getAttribute("data-id"), "click"); });
  });
  document.addEventListener("rz:lang", function () { if (list.length) paint(); });
})();
