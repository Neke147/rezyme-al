/* Contact page: messages are saved in Supabase (table contact_messages) and read by the team in the dashboard. */
(function () {
  var f = document.getElementById("rz-contact-form");
  if (!f) return;
  var box = document.getElementById("success_fail_info");
  function say(text, ok) { box.innerHTML = '<div class="rz-msg ' + (ok ? "ok" : "bad") + '"></div>'; box.firstChild.textContent = text; }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var R = window.RZ, v = function (id) { return (document.getElementById(id).value || "").trim(); };
    var row = { name: v("name"), email: v("email"), subject: v("subject"), message: v("message"), language: R.lang() };
    if (!row.name || !row.message || !/^\S+@\S+\.\S+$/.test(row.email)) return say(R.t("Plotëso emrin, një email të saktë dhe mesazhin.", "Fill in your name, a valid email and your message."));
    if (!R.sb) return say(R.t("Nuk u lidhëm dot. Na shkruaj në info@rezyme.al.", "We couldn't connect. Write to info@rezyme.al."));
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    R.sb.from("contact_messages").insert(row).then(function (r) {
      btn.disabled = false;
      if (r.error) return say(R.errorText(r.error));
      f.reset();
      say(R.t("Faleminderit! Mesazhi u dërgua. Të përgjigjemi brenda një dite pune.", "Thank you! Your message was sent. We reply within one working day."), true);
    });
  });
})();
