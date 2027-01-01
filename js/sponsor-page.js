/* "Become a sponsor" form: saved as a message (subject "Sponsorizim") that the team reads in the dashboard. */
(function () {
  var f = document.getElementById("sp-req"); if (!f) return;
  var R = window.RZ, info = document.getElementById("sr-info");
  function v(id) { return (document.getElementById(id).value || "").trim(); }
  function say(t, ok) { info.innerHTML = '<span class="rz-msg ' + (ok ? "ok" : "bad") + '" style="display:block"></span>'; info.firstChild.textContent = t; }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var company = v("sr-company"), name = v("sr-name"), email = v("sr-email");
    if (!company || !name || !/^\S+@\S+\.\S+$/.test(email)) return say(R.t("Plotëso kompaninë, emrin dhe një email të saktë.", "Fill in the company, your name and a valid email."));
    var row = { name: name, email: email, subject: ("Sponsorizim – " + v("sr-pack") + " – " + company).slice(0, 200), language: R.lang(),
      message: ["Kompania: " + company, "Paketa: " + v("sr-pack"), v("sr-phone") ? "Telefon: " + v("sr-phone") : "", v("sr-msg")].filter(Boolean).join("\n").slice(0, 4000) };
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    R.sb.from("contact_messages").insert(row).then(function (r) {
      btn.disabled = false;
      if (r.error) return say(R.errorText(r.error));
      f.reset(); say(R.t("Faleminderit! Ju kontaktojmë brenda një dite pune me një ofertë.", "Thank you! We'll contact you within one working day with an offer."), true);
    });
  });
})();
