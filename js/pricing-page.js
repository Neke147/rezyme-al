/* Prices come from the database (the admin can change them). Monthly / yearly switch. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var prices = { pro: { month: 500, year: 4000 }, biznes: { month: 5000, year: 50000, seats: 50 } };
  var period = "muaj";
  function fmt(n) { return Number(n || 0).toLocaleString("de-DE"); }
  function paint() {
    ["pro", "biznes"].forEach(function (id) {
      var p = prices[id], yr = period === "vit";
      document.querySelectorAll('[data-price="' + id + '"]').forEach(function (el) { el.textContent = fmt(yr ? p.year : p.month); });
      document.querySelectorAll('[data-per="' + id + '"]').forEach(function (el) { el.innerHTML = R.t(yr ? "në vit" : "në muaj", yr ? "per year" : "per month"); });
      document.querySelectorAll('#' + id + ' a[href^="porosit.html"]').forEach(function (a) { a.href = "porosit.html?p=" + id + "&periudha=" + period; });
    });
    if (prices.biznes.seats) document.querySelectorAll("[data-seats]").forEach(function (el) { el.textContent = prices.biznes.seats; });
    var pr = prices.pro, save = pr.month ? Math.round((1 - pr.year / (pr.month * 12)) * 100) : 0;
    document.querySelectorAll(".rz-save").forEach(function (el) { el.textContent = save > 0 ? "−" + save + "%" : ""; });
    document.querySelectorAll("[data-period]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-period") === period ? "true" : "false"); });
  }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-period]"); if (!b) return; period = b.getAttribute("data-period"); paint(); });
  document.addEventListener("rz:lang", paint);
  paint();
  if (sb) sb.from("plans").select("id,price_month,price_year,seats").then(function (r) {
    if (r.error || !r.data) return;
    r.data.forEach(function (x) { if (prices[x.id]) { prices[x.id].month = x.price_month; prices[x.id].year = x.price_year; prices[x.id].seats = x.seats; } });
    paint();
  });
})();
