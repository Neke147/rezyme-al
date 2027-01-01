/* Order page: porosit.html?p=pro|biznes&periudha=muaj|vit. Saves a request; the admin activates it after payment. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var q = new URLSearchParams(location.search);
  var prices = { pro: { month: 500, year: 4000 }, biznes: { month: 5000, year: 50000, seats: 50 } };
  var me = null, acc = null, mine = [];
  function T(sq, en) { return R.t(sq, en); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString("de-DE") + " L"; }
  function val(name) { var x = document.querySelector('input[name="' + name + '"]:checked'); return x ? x.value : ""; }
  function set(name, v) { var x = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (x) x.checked = true; }
  set("plan", q.get("p") === "biznes" ? "biznes" : "pro");
  set("period", q.get("periudha") === "vit" ? "vit" : "muaj");

  var FEATS = {
    pro: [["12 ngjyra + çdo ngjyrë", "12 colours + any colour"], ["4 stile shkronjash", "4 font styles"], ["Kontroll i CV-së me pikë", "CV check with a score"], ["Letra motivimi", "Cover letters"], ["Lidhje për ta ndarë CV-në", "Share link for your CV"]],
    biznes: [["Pro për çdo anëtar", "Pro for every member"], ["Një kod për t’u bashkuar", "One code to join"], ["Logoja juaj në CV", "Your logo on CVs"], ["Lista e anëtarëve", "Member list"], ["CV-të që ndajnë me ju", "CVs they share with you"], ["Faturë me NIPT", "Invoice with NIPT"]]
  };
  function paint() {
    var plan = val("plan") || "pro", per = val("period") || "muaj", p = prices[plan];
    document.querySelectorAll("[data-pp]").forEach(function (el) { el.textContent = fmt(el.getAttribute("data-pp") === "vit" ? p.year : p.month); });
    $("or-biz").hidden = plan !== "biznes";
    var amount = per === "vit" ? p.year : p.month;
    $("or-summary").innerHTML = "<h2>" + (plan === "pro" ? "Pro" : T("Biznes", "Business")) + '</h2><p class="rz-big">' + fmt(amount) + " <small>" + (per === "vit" ? T("për 1 vit", "for 1 year") : T("për 1 muaj", "for 1 month")) + "</small></p>" +
      (plan === "biznes" && p.seats ? "<p>" + T("Deri në ", "Up to ") + p.seats + T(" anëtarë", " members") + "</p>" : "") +
      '<ul class="rz-ticks">' + FEATS[plan].map(function (f) { return "<li>" + T(f[0], f[1]) + "</li>"; }).join("") + "</ul>" +
      '<p class="rz-help">' + T("Pagesa: transfertë bankare ose faturë. Të dhënat t’i dërgojmë pas porosisë.", "Payment: bank transfer or invoice. We send the details after the order.") + "</p>";
  }
  document.addEventListener("change", function (e) { if (e.target.name === "plan" || e.target.name === "period") paint(); });
  document.addEventListener("rz:lang", function () { paint(); paintMine(); });
  paint();

  function paintMine() {
    if (!mine.length) { $("or-mine").innerHTML = ""; return; }
    var st = { "e re": ["Në pritje të pagesës", "Waiting for payment"], "aktivizuar": ["Aktivizuar", "Activated"], "anuluar": ["Anuluar", "Cancelled"] };
    $("or-mine").innerHTML = '<h2 style="margin-top:32px">' + T("Porositë e mia", "My orders") + '</h2><div class="rz-card">' + mine.map(function (o) {
      return '<div class="rz-orow"><b>' + (o.plan === "pro" ? "Pro" : T("Biznes", "Business")) + " · " + (o.period === "vit" ? T("1 vit", "1 year") : T("1 muaj", "1 month")) + '</b><span class="rz-help">' + new Date(o.created_at).toLocaleDateString() + '</span><span class="rz-badge">' + T(st[o.status][0], st[o.status][1]) + "</span></div>";
    }).join("") + "</div>";
  }

  if (!sb) return;
  sb.from("plans").select("id,price_month,price_year,seats").then(function (r) {
    (r.data || []).forEach(function (x) { if (prices[x.id]) { prices[x.id].month = x.price_month; prices[x.id].year = x.price_year; prices[x.id].seats = x.seats; } });
    paint();
  });
  R.requireLogin("porosit.html" + location.search).then(function (u) {
    if (!u) return;
    me = u;
    return Promise.all([sb.from("profiles").select("full_name,phone").eq("id", u.id).maybeSingle(), sb.from("plan_requests").select("*").order("created_at", { ascending: false }), R.account()]).then(function (r) {
      var p = r[0].data || {}; mine = r[1].data || []; acc = r[2];
      if (p.full_name) $("or-name").value = p.full_name;
      if (p.phone) $("or-phone").value = p.phone;
      paintMine();
    });
  });

  $("or-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("or-err"); err.hidden = true;
    var row = { name: $("or-name").value.trim(), phone: $("or-phone").value.trim(), plan: val("plan"), period: val("period"), email: me && me.email, message: $("or-msg").value.trim() || null };
    if (row.plan === "biznes") { row.org_name = $("or-org").value.trim() || null; row.nipt = $("or-nipt").value.trim() || null; }
    if (row.name.length < 2) { err.textContent = T("Shkruaj emrin.", "Enter your name."); err.hidden = false; return; }
    if (row.phone.replace(/[^0-9]/g, "").length < 8) { err.textContent = T("Shkruaj një numër telefoni që të të kontaktojmë.", "Enter a phone number so we can reach you."); err.hidden = false; return; }
    if (row.plan === "biznes" && !row.org_name) { err.textContent = T("Shkruaj emrin e shkollës ose kompanisë.", "Enter the school or company name."); err.hidden = false; return; }
    var btn = this.querySelector("button[type=submit]"); btn.disabled = true;
    sb.from("plan_requests").insert(row).select("*").single().then(function (r) {
      btn.disabled = false;
      if (r.error) { err.textContent = R.errorText(r.error); err.hidden = false; return; }
      mine.unshift(r.data); paintMine();
      document.querySelector(".rz-order").hidden = true;
      $("or-done").hidden = false;
      $("or-done").innerHTML = "<h2>" + T("Faleminderit! Porosia u dërgua.", "Thank you! Your order was sent.") + "</h2><p>" + T("Do të të kontaktojmë në ", "We'll contact you at ") + esc(row.phone) + T(" ose me email brenda një dite pune, me të dhënat e pagesës. Paketa aktivizohet sapo të vijë pagesa dhe e sheh te llogaria.", " or by email within one working day with the payment details. The plan is switched on as soon as the payment arrives, and you'll see it in your account.") + '</p><a class="rz-btn" href="llogaria.html">' + T("Te llogaria ime", "Go to my account") + "</a>";
      window.scrollTo(0, 0);
    });
  });
})();
