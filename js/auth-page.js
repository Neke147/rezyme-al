/* Log in, sign up, forgotten and new password. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var msg = document.getElementById("rz-auth-msg");
  var forms = { login: document.getElementById("rz-login"), signup: document.getElementById("rz-signup"), reset: document.getElementById("rz-reset") };
  var tabs = { login: document.getElementById("tab-login"), signup: document.getElementById("tab-signup") };
  var back = new URLSearchParams(location.search).get("pas");
  var next = back && /^[a-z0-9\-]+\.html(\?[\w=&%\-.]*)?$/i.test(back) ? back : "llogaria.html";

  function say(text, ok) { msg.hidden = !text; msg.textContent = text || ""; msg.className = "rz-msg " + (ok ? "ok" : "bad"); }
  function show(which) {
    Object.keys(forms).forEach(function (k) { forms[k].hidden = k !== which; });
    Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute("aria-selected", k === which ? "true" : "false"); });
    document.querySelector(".rz-tabs").hidden = which === "reset";
    say("");
  }
  function busy(form, on) { form.querySelectorAll("button,input").forEach(function (el) { el.disabled = on; }); }

  tabs.login.addEventListener("click", function () { show("login"); history.replaceState(null, "", "#hyr"); });
  tabs.signup.addEventListener("click", function () { show("signup"); history.replaceState(null, "", "#regjistrohu"); });
  if (location.hash === "#regjistrohu") show("signup");

  if (!sb) { say(R ? R.t("Nuk u lidhëm dot me serverin. Rifresko faqen.", "We couldn't reach the server. Please reload the page.") : "Error"); return; }

  /* Already signed in: go straight on. Password-reset links land here too. */
  sb.auth.onAuthStateChange(function (event) { if (event === "PASSWORD_RECOVERY") show("reset"); });
  if (/type=recovery/.test(location.hash)) show("reset");
  else R.user().then(function (u) { if (u && forms.reset.hidden) location.replace(next); });

  forms.login.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = document.getElementById("li-email").value.trim(), pass = document.getElementById("li-pass").value;
    if (!email || !pass) return say(R.t("Shkruaj email-in dhe fjalëkalimin.", "Enter your email and password."));
    busy(forms.login, true);
    sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
      busy(forms.login, false);
      if (r.error) return say(R.errorText(r.error));
      location.href = next;
    });
  });

  forms.signup.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("su-name").value.trim(), email = document.getElementById("su-email").value.trim(), pass = document.getElementById("su-pass").value;
    if (!name || !email) return say(R.t("Plotëso emrin dhe email-in.", "Fill in your name and email."));
    if (pass.length < 8) return say(R.t("Fjalëkalimi duhet të ketë të paktën 8 shkronja.", "The password must have at least 8 characters."));
    if (!document.getElementById("su-terms").checked) return say(R.t("Prano kushtet për të vazhduar.", "Please accept the terms to continue."));
    busy(forms.signup, true);
    sb.auth.signUp({ email: email, password: pass, options: { data: { full_name: name }, emailRedirectTo: R.siteUrl("llogaria.html") } }).then(function (r) {
      busy(forms.signup, false);
      if (r.error) return say(R.errorText(r.error));
      if (r.data && r.data.session) { location.href = next; return; }
      forms.signup.reset();
      say(R.t("Gati! Të dërguam një email për të konfirmuar llogarinë. Hape dhe kliko lidhjen (shiko edhe te Spam).", "Done! We sent you an email to confirm your account. Open it and click the link (check Spam too)."), true);
    });
  });

  document.getElementById("rz-forgot").addEventListener("click", function () {
    var email = document.getElementById("li-email").value.trim();
    if (!email) return say(R.t("Shkruaj email-in tënd më sipër, pastaj kliko sërish.", "Type your email above, then click again."));
    sb.auth.resetPasswordForEmail(email, { redirectTo: R.siteUrl("hyr.html") }).then(function (r) {
      if (r.error) return say(R.errorText(r.error));
      say(R.t("Të dërguam një email për të ndryshuar fjalëkalimin.", "We sent you an email to reset your password."), true);
    });
  });

  forms.reset.addEventListener("submit", function (e) {
    e.preventDefault();
    var pass = document.getElementById("rs-pass").value;
    if (pass.length < 8) return say(R.t("Fjalëkalimi duhet të ketë të paktën 8 shkronja.", "The password must have at least 8 characters."));
    busy(forms.reset, true);
    sb.auth.updateUser({ password: pass }).then(function (r) {
      busy(forms.reset, false);
      if (r.error) return say(R.errorText(r.error));
      say(R.t("Fjalëkalimi u ndryshua.", "Your password was changed."), true);
      setTimeout(function () { location.href = "llogaria.html"; }, 1200);
    });
  });
})();
