/* Rezyme.al editor: CVs (editor.html, editor.html?id=…, editor.html?t=modern) and cover letters (editor.html?letra=e-re | id).
   Signed in: saves to Supabase automatically. Signed out: keeps a draft in this browser until the person signs up. */
(function () {
  var R = window.RZ, sb = R && R.sb;
  var q = new URLSearchParams(location.search);
  var LETTER = q.has("letra");
  var DRAFT_KEY = "rezyme-draft-v1";
  var COLORS = ["#D0262E", "#1C2033", "#0F766E", "#2563EB", "#7C3AED", "#B45309"];
  document.body.classList.add("rz-editor-page");

  var $ = function (id) { return document.getElementById(id); };
  var form = $("ed-form"), page = $("ed-page"), status = $("ed-status");
  function T(sq, en) { return R.t(sq, en); }
  function esc(s) { return RZT.esc(s); }

  /* ---------- state ---------- */
  var st = {
    id: null, title: LETTER ? T("Letër motivimi", "Cover letter") : T("CV-ja ime", "My CV"),
    template: RZT.list.some(function (t) { return t.id === q.get("t"); }) ? q.get("t") : "modern",
    accent: COLORS[0], language: R.lang(), photoPath: null,
    data: { exp: [{}], edu: [{}], skills: [{}, {}, {}], langs: [{ name: "Shqip", level: "Amtare" }, { name: "Anglisht", level: "B2" }], projects: [], results: [], avail: {} },
    letter: { company: "", to: "", body: "" }
  };
  var me = null, profile = null, acc = null, dirty = false, saving = false, saveTimer = null;
  var PRO_COLORS = ["#0E7490", "#BE185D", "#4D7C0F", "#374151", "#9A3412", "#1E3A8A"];
  function isPro() { return R.has && R.has(acc, "pro"); }

  function isEmpty(d) {
    if (!d) return true;
    var keys = ["name", "title", "summary", "email", "phone"];
    if (keys.some(function (k) { return String(d[k] || "").trim(); })) return false;
    return !(d.exp || []).some(function (e) { return e && (e.role || e.org); });
  }

  /* ---------- form building ---------- */
  function field(path, sq, en, opts) {
    opts = opts || {};
    var v = get(path), id = "f-" + path.replace(/[^a-z0-9]/gi, "-");
    var input = opts.area
      ? '<textarea class="rz-in" id="' + id + '" data-p="' + path + '" rows="' + (opts.rows || 4) + '" placeholder="' + esc(opts.ph || "") + '">' + esc(v) + "</textarea>"
      : '<input class="rz-in" id="' + id + '" data-p="' + path + '" type="' + (opts.type || "text") + '" value="' + esc(v) + '" placeholder="' + esc(opts.ph || "") + '"' + (opts.ac ? ' autocomplete="' + opts.ac + '"' : "") + (opts.list ? ' list="' + opts.list + '" autocomplete="off"' : "") + ">";
    return '<div class="rz-field"><label for="' + id + '">' + T(sq, en) + "</label>" + input + (opts.help ? '<p class="rz-help">' + T(opts.help[0], opts.help[1]) + "</p>" : "") + "</div>";
  }
  function get(path) {
    return path.split(".").reduce(function (o, k) { return o == null ? "" : o[k]; }, st.data);
  }
  function set(path, val) {
    var ks = path.split("."), o = st.data;
    for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }
  function sec(key, sq, en, inner, open, hint) {
    return '<details class="rz-sec" data-sec="' + key + '"' + (open ? " open" : "") + "><summary>" + T(sq, en) + (hint ? " <small>" + T(hint[0], hint[1]) + "</small>" : "") + '</summary><div class="in">' + inner + "</div></details>";
  }
  function items(key, render, addSq, addEn) {
    var arr = st.data[key] || [];
    return arr.map(function (it, i) { return render(it, i); }).join("") + '<button class="rz-add" data-add="' + key + '" type="button">+ ' + T(addSq, addEn) + "</button>";
  }
  var X = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var UP = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
  function head(key, i, label) {
    return '<div class="rz-item-head"><b>' + esc(label) + '</b><button class="rz-icon" data-up="' + key + "." + i + '" type="button" aria-label="' + T("Lëvize lart", "Move up") + '">' + UP + '</button><button class="rz-icon" data-del="' + key + "." + i + '" type="button" aria-label="' + T("Fshije", "Remove") + '">' + X + "</button></div>";
  }
  var LEVELS = ["Amtare", "C2", "C1", "B2", "B1", "A2", "A1"];

  function buildCv() {
    var d = st.data, open = form.dataset.open ? form.dataset.open.split(",") : ["personal"];
    var photo = '<div class="rz-photo"><div class="pv" id="ed-photo-pv">' + (d.photo ? '<img alt="" src="' + esc(d.photo) + '">' : T("Foto", "Photo")) + "</div><div>" +
      '<label class="rz-btn sm ghost" for="ed-photo" style="cursor:pointer">' + T("Ngarko foto", "Upload photo") + '</label><input accept="image/jpeg,image/png,image/webp" class="sr-only" id="ed-photo" type="file">' +
      (d.photo ? ' <button class="rz-link" id="ed-photo-rm" type="button">' + T("Hiqe", "Remove") + "</button>" : "") +
      '<p class="rz-help">' + T("Opsionale. Shfaqet në shabllonet me foto.", "Optional. Shown in templates with a photo.") + "</p></div></div>";
    var html =
      sec("personal", "Të dhënat personale", "Personal details", photo +
        field("name", "Emri i plotë", "Full name", { ph: "p.sh. Arta Hoxha", ac: "name" }) +
        field("title", "Profesioni ose pozicioni", "Job title", { ph: T("Fillo të shkruash, p.sh. Infermier/e", "Start typing, e.g. Nurse"), list: "dl-prof", help: ["Zgjidh nga lista ose shkruaj tëndin.", "Pick from the list or type your own."] }) +
        '<div class="rz-grid2">' + field("email", "Email", "Email", { type: "email", ac: "email" }) + field("phone", "Telefon", "Phone", { type: "tel", ac: "tel" }) + "</div>" +
        '<div class="rz-grid2">' + field("city", "Qyteti", "City", { ph: T("p.sh. Tiranë, Shqipëri", "e.g. Tirana, Albania"), list: "dl-city" }) + field("web", "LinkedIn ose faqja", "LinkedIn or website", { ph: "linkedin.com/in/…" }) + "</div>", open.indexOf("personal") > -1) +
      sec("summary", "Profili", "Profile", field("summary", "Disa fjali për veten", "A few sentences about you", { area: 1, rows: 5, ph: T("Kush je, çfarë di të bësh mirë dhe çfarë kërkon.", "Who you are, what you do well and what you are looking for."), help: ["2–4 fjali mjaftojnë.", "2–4 sentences are enough."] }), open.indexOf("summary") > -1) +
      sec("exp", "Përvoja e punës", "Work experience", items("exp", function (e, i) {
        return '<div class="rz-item">' + head("exp", i, e.role || T("Punë e re", "New job")) +
          field("exp." + i + ".role", "Pozicioni", "Position", { list: "dl-prof" }) + '<div class="rz-grid2">' + field("exp." + i + ".org", "Kompania", "Company", { list: "dl-comp" }) + field("exp." + i + ".place", "Qyteti", "City", { list: "dl-city" }) + "</div>" +
          '<div class="rz-grid2">' + field("exp." + i + ".from", "Nga (viti)", "From (year)", { ph: "2021" }) + (e.current ? '<div class="rz-field"><label>' + T("Deri", "To") + "</label><div class=\"rz-in\" style=\"display:flex;align-items:center;color:var(--ink-soft)\">" + T("Sot", "Present") + "</div></div>" : field("exp." + i + ".to", "Deri (viti)", "To (year)", { ph: "2024" })) + "</div>" +
          '<label class="rz-check"><input data-p="exp.' + i + '.current" type="checkbox"' + (e.current ? " checked" : "") + "> " + T("Punoj ende këtu", "I still work here") + "</label>" +
          field("exp." + i + ".desc", "Çfarë bëje (një rresht për çdo pikë)", "What you did (one line per point)", { area: 1, rows: 4, ph: T("Drejtova një ekip prej 6 vetash\nRrita shitjet me 40%", "Led a team of 6\nGrew sales by 40%") }) + "</div>";
      }, "Shto punë", "Add a job"), open.indexOf("exp") > -1) +
      sec("edu", "Arsimi", "Education", items("edu", function (e, i) {
        return '<div class="rz-item">' + head("edu", i, e.deg || T("Shkollë e re", "New school")) +
          field("edu." + i + ".deg", "Diploma ose dega", "Degree or subject", { ph: T("p.sh. Bachelor në Ekonomi", "e.g. BSc in Economics") }) + field("edu." + i + ".school", "Shkolla ose universiteti", "School or university", { list: "dl-school" }) +
          '<div class="rz-grid2">' + field("edu." + i + ".from", "Nga", "From", { ph: "2019" }) + field("edu." + i + ".to", "Deri", "To", { ph: "2023" }) + "</div>" +
          field("edu." + i + ".note", "Shënim (opsional)", "Note (optional)", { ph: T("p.sh. Mesatarja 9.2, teza…", "e.g. GPA, thesis…") }) + "</div>";
      }, "Shto shkollë", "Add a school"), open.indexOf("edu") > -1) +
      sec("skills", "Aftësitë", "Skills", (st.data.skills || []).map(function (s, i) {
        return '<div class="rz-row"><label class="sr-only" for="sk-' + i + '">' + T("Aftësia", "Skill") + '</label><input class="rz-in" id="sk-' + i + '" data-p="skills.' + i + '.name" value="' + esc(s.name || "") + '" placeholder="' + T("p.sh. Excel", "e.g. Excel") + '">' +
          '<input aria-label="' + T("Niveli", "Level") + '" data-p="skills.' + i + '.level" max="100" min="10" step="5" type="range" value="' + esc(s.level || 70) + '">' +
          '<button class="rz-icon" data-del="skills.' + i + '" type="button" aria-label="' + T("Fshije", "Remove") + '">' + X + "</button></div>";
      }).join("") + '<button class="rz-add" data-add="skills" type="button">+ ' + T("Shto aftësi", "Add a skill") + '</button><p class="rz-help">' + T("Rrëshqitësi tregon nivelin në shabllonet me shirita.", "The slider sets the level in templates with bars.") + "</p>", open.indexOf("skills") > -1) +
      sec("langs", "Gjuhët", "Languages", (st.data.langs || []).map(function (s, i) {
        return '<div class="rz-row"><label class="sr-only" for="lg-' + i + '">' + T("Gjuha", "Language") + '</label><input class="rz-in" id="lg-' + i + '" data-p="langs.' + i + '.name" value="' + esc(s.name || "") + '" placeholder="' + T("p.sh. Italisht", "e.g. Italian") + '">' +
          '<select aria-label="' + T("Niveli", "Level") + '" class="rz-in" data-p="langs.' + i + '.level">' + LEVELS.map(function (lv) { return '<option value="' + lv + '"' + (s.level === lv ? " selected" : "") + ">" + (lv === "Amtare" ? T("Amtare", "Native") : lv) + "</option>"; }).join("") + "</select>" +
          '<button class="rz-icon" data-del="langs.' + i + '" type="button" aria-label="' + T("Fshije", "Remove") + '">' + X + "</button></div>";
      }).join("") + '<button class="rz-add" data-add="langs" type="button">+ ' + T("Shto gjuhë", "Add a language") + '</button><p class="rz-help">' + T("A1–A2 bazë, B1–B2 mesatar, C1–C2 shumë mirë.", "A1–A2 basic, B1–B2 independent, C1–C2 proficient.") + "</p>", open.indexOf("langs") > -1) +
      sec("certs", "Certifikata dhe interesa", "Certificates and interests",
        field("certs", "Certifikatat (një për rresht)", "Certificates (one per line)", { area: 1, rows: 3 }) +
        field("interests", "Interesat (me presje)", "Interests (comma separated)", { ph: T("Fotografi, Vrapim", "Photography, Running") }) +
        field("driving", "Patentë", "Driving licence", { ph: "B" }), open.indexOf("certs") > -1) +
      sec("more", "Më shumë", "More", '<p class="rz-help" style="margin-top:0">' + T("Këto shfaqen vetëm në disa shabllone: Projektet te Teknik, Arritjet te Ekzekutiv, Publikimet te Akademik, Disponueshmëria te Sezonal.", "These appear in some templates only: Projects in Technical, Results in Executive, Publications in Academic, Availability in Seasonal.") + "</p>" +
        "<h4 style=\"font:600 14px Sora,sans-serif;margin:14px 0 8px\">" + T("Projektet", "Projects") + "</h4>" + items("projects", function (p, i) {
          return '<div class="rz-item">' + head("projects", i, p.name || T("Projekt", "Project")) + field("projects." + i + ".name", "Emri", "Name") + field("projects." + i + ".desc", "Përshkrimi", "Description") + field("projects." + i + ".tech", "Mjetet", "Tools", { ph: "React · Node" }) + "</div>";
        }, "Shto projekt", "Add a project") +
        "<h4 style=\"font:600 14px Sora,sans-serif;margin:14px 0 8px\">" + T("Arritjet kryesore", "Key results") + "</h4>" + items("results", function (r, i) {
          return '<div class="rz-item">' + head("results", i, r.value || T("Arritje", "Result")) + '<div class="rz-grid2">' + field("results." + i + ".value", "Shifra", "Figure", { ph: "+40%" }) + field("results." + i + ".label", "Çfarë do të thotë", "What it means", { ph: T("shitje në 2 vite", "sales in 2 years") }) + "</div></div>";
        }, "Shto arritje", "Add a result") +
        field("pubs", "Publikimet (një për rresht)", "Publications (one per line)", { area: 1, rows: 3 }) +
        '<div class="rz-grid2">' + field("avail.start", "E disponueshme nga", "Available from", { ph: T("1 Maj", "1 May") }) + field("avail.where", "Ku", "Where") + "</div>" + field("avail.shifts", "Turnet", "Shifts", { ph: T("Ditë, natë, fundjavë", "Day, night, weekend") }), open.indexOf("more") > -1);
    form.innerHTML = html;
  }

  function buildLetter() {
    var d = st.data, L = st.letter;
    form.innerHTML = sec("letter", "Letra e motivimit", "Cover letter",
      field("name", "Emri yt", "Your name") + '<div class="rz-grid2">' + field("email", "Email", "Email", { type: "email" }) + field("phone", "Telefon", "Phone") + "</div>" + field("city", "Qyteti", "City") +
      '<div class="rz-field"><label for="lt-company">' + T("Kompania", "Company") + '</label><input class="rz-in" id="lt-company" data-l="company" value="' + esc(L.company) + '"></div>' +
      '<div class="rz-field"><label for="lt-to">' + T("Drejtuar (opsionale)", "Addressed to (optional)") + '</label><input class="rz-in" id="lt-to" data-l="to" value="' + esc(L.to) + '" placeholder="' + T("p.sh. Znj. Elira Shehu, Burimet Njerëzore", "e.g. Ms Elira Shehu, HR") + '"></div>' +
      '<div class="rz-field"><label for="lt-body">' + T("Teksti i letrës", "Letter text") + '</label><textarea class="rz-in" id="lt-body" data-l="body" rows="14">' + esc(L.body) + "</textarea></div>" +
      '<button class="rz-btn sm ghost" id="lt-sample" type="button">' + T("Fillo me një shembull", "Start from an example") + "</button>", true);
  }

  function letterHTML() {
    var d = st.data, L = st.letter, l = st.language;
    var date = new Date().toLocaleDateString(l === "en" ? "en-GB" : "sq-AL", { day: "numeric", month: "long", year: "numeric" });
    var paras = String(L.body || "").split(/\n\s*\n/).map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
    return '<div class="rz-letter" style="--acc:' + st.accent + '"><div class="lh"><h1>' + esc(d.name || T("Emri Mbiemri", "Your Name")) + "</h1><p>" + [d.email, d.phone, d.city].filter(Boolean).map(esc).join("  ·  ") + "</p></div>" +
      '<div class="to">' + esc((d.city ? d.city + ", " : "") + date) + "<br><br>" + (L.to ? "<b>" + esc(L.to) + "</b><br>" : "") + esc(L.company || "") + '</div><div class="bd">' + (paras || '<p style="color:#858B9C">' + T("Teksti i letrës shfaqet këtu.", "The letter text appears here.") + "</p>") + "</div></div>";
  }

  var SAMPLE_LETTER = {
    sq: "I/E nderuar,\n\nJu shkruaj për pozicionin [POZICIONI] në [KOMPANIA]. Kam [X] vite përvojë në [FUSHA] dhe besoj se mund të sjell vlerë të menjëhershme në ekipin tuaj.\n\nNë punën time të fundit në [KOMPANIA E MËPARSHME], [NJË ARRITJE ME SHIFËR]. Më pëlqen të punoj në ekip, mësoj shpejt dhe i marr seriozisht afatet.\n\nDo të isha i/e lumtur ta diskutonim më shumë në një takim. Ju falënderoj për kohën dhe vëmendjen.\n\nMe respekt,\n[EMRI JUAJ]",
    en: "Dear Hiring Manager,\n\nI am writing to apply for the [POSITION] role at [COMPANY]. I have [X] years of experience in [FIELD] and I believe I can add value to your team from day one.\n\nIn my most recent role at [PREVIOUS COMPANY], I [ONE RESULT WITH A NUMBER]. I work well in a team, learn quickly and take deadlines seriously.\n\nI would be glad to discuss this further in an interview. Thank you for your time and consideration.\n\nKind regards,\n[YOUR NAME]"
  };

  /* ---------- suggestion lists ---------- */
  var CITIES = ["Tiranë", "Durrës", "Vlorë", "Shkodër", "Elbasan", "Korçë", "Fier", "Berat", "Lushnjë", "Kavajë", "Pogradec", "Gjirokastër", "Sarandë", "Laç", "Kukës", "Lezhë", "Patos", "Krujë", "Peshkopi", "Kuçovë", "Burrel", "Shijak", "Ksamil", "Himarë", "Përmet", "Tepelenë", "Gramsh", "Librazhd", "Rrëshen", "Bajram Curri", "Prishtinë", "Prizren", "Pejë", "Gjakovë", "Ferizaj", "Mitrovicë", "Shkup", "Tetovë", "Ulqin"];
  function datalists(data) {
    var old = document.getElementById("rz-datalists"); if (old) old.remove();
    var en = st.language === "en", box = document.createElement("div"); box.id = "rz-datalists"; box.hidden = true;
    function dl(id, rows) { return '<datalist id="' + id + '">' + rows.map(function (r) { return '<option value="' + esc(r[0]) + '"' + (r[1] ? ' label="' + esc(r[1]) + '"' : "") + "></option>"; }).join("") + "</datalist>"; }
    var d = data || {};
    box.innerHTML =
      dl("dl-prof", (d.professions || []).map(function (p) { return [en && p.name_en ? p.name_en : p.name_sq, p.category]; })) +
      dl("dl-school", (d.schools || []).map(function (x) { return [x.name, [x.short, x.city].filter(Boolean).join(" · ")]; })) +
      dl("dl-comp", (d.companies || []).map(function (x) { return [x.name, [x.sector, x.city].filter(Boolean).join(" · ")]; })) +
      dl("dl-city", CITIES.map(function (c) { return [c, ""]; }));
    document.body.appendChild(box);
  }
  var listData = null;
  datalists(null);
  if (R.lists) R.lists().then(function (d) { listData = d; datalists(d); });

  /* ---------- preview ---------- */
  var drawT = null;
  function draw() {
    clearTimeout(drawT);
    drawT = setTimeout(function () {
      var sample = !LETTER && isEmpty(st.data);
      $("ed-sample-note").hidden = !sample;
      var html = LETTER ? letterHTML() : RZT.render(st.template, sample ? RZT.sample : st.data, st.language, st.accent);
      page.innerHTML = html;
      $("rz-print").innerHTML = LETTER ? letterHTML() : RZT.render(st.template, st.data, st.language, st.accent);
      var doc = page.firstElementChild;
      var h = doc.offsetHeight, pages = Math.max(1, Math.ceil((h - 4) / 1123));
      for (var i = 1; i < pages; i++) {
        var br = document.createElement("div"); br.className = "rz-break"; br.style.top = i * 1123 + "px";
        br.innerHTML = "<span>" + T("Faqja ", "Page ") + (i + 1) + "</span>"; doc.appendChild(br);
      }
      var note = $("ed-pages-note");
      note.hidden = sample || pages < 2;
      note.textContent = T("CV-ja ka " + pages + " faqe. Shumica e punëdhënësve preferojnë 1–2 faqe: shkurto përshkrimet ose provo shabllonin Kompakt.", "Your CV has " + pages + " pages. Most employers prefer 1–2: shorten descriptions or try the Compact template.");
      fit();
    }, 60);
  }
  function fit() {
    var doc = page.firstElementChild; if (!doc) return;
    var w = $("ed-view").clientWidth - 48, s = Math.min(1, w / 794);
    page.style.width = 794 * s + "px"; page.style.height = doc.offsetHeight * s + "px";
    doc.style.transform = "scale(" + s + ")"; doc.style.transformOrigin = "0 0";
  }
  window.addEventListener("resize", fit);

  /* ---------- toolbar ---------- */
  function paintTools() {
    $("ed-title").value = st.title;
    var t = RZT.list.filter(function (x) { return x.id === st.template; })[0];
    $("ed-tpl-name").textContent = t ? t[R.lang()] : st.template;
    $("ed-tpl-btn").hidden = LETTER;
    $("ed-swatches").innerHTML = COLORS.map(function (c) { return '<button aria-checked="' + (c === st.accent) + '" aria-label="' + c + '" data-c="' + c + '" role="radio" style="background:' + c + '" type="button"></button>'; }).join("");
    $("ed-save").textContent = me ? T("Ruaj", "Save") : T("Ruaj në llogari", "Save to account");
    document.querySelectorAll("#ed-lang button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-l") === st.language ? "true" : "false"); });
  }
  /* ---------- After the first PDF: offer notifications once ---------- */
  function offerPush() {
    if (!R.push || !R.push.supported) return;
    try { if (localStorage.getItem("rz-push-asked")) return; localStorage.setItem("rz-push-asked", "1"); } catch (e) { return; }
    R.push.state().then(function (st) {
      if (st !== "off") return;
      setTimeout(function () {
        var d = document.createElement("div"); d.className = "rz-push-offer"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", T("Njoftime", "Notifications"));
        d.innerHTML = "<b>" + T("CV-ja jote është gati!", "Your CV is ready!") + "</b><p>" + T("Dëshiron njoftime për oferta pune, këshilla dhe risi nga Rezyme.al?", "Want notifications about job offers, tips and news from Rezyme.al?") + '</p><div><button class="rz-btn sm" type="button" data-p="yes">' + T("Po, më njofto", "Yes, notify me") + '</button><button class="rz-btn sm ghost" type="button" data-p="no">' + T("Jo tani", "Not now") + "</button></div>";
        document.body.appendChild(d);
        d.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-p]"); if (!b) return;
          if (b.getAttribute("data-p") === "yes") R.push.on().then(function () { R.toast(T("Njoftimet u ndezën.", "Notifications are on.")); }, function () {});
          d.remove();
        });
      }, 1500);
    });
  }

  /* ---------- Pro: style (colours, fonts, team logo) ---------- */
  function openDlg(d) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
  function closeDlg(d) { if (d.close) d.close(); else d.removeAttribute("open"); }
  document.querySelectorAll("#rz-ed dialog [data-close]").forEach(function (b) { b.addEventListener("click", function () { closeDlg(b.closest("dialog")); }); });
  function upsell(sq, en) {
    return "<p><b>" + T("Kjo është pjesë e paketës Pro.", "This is part of the Pro plan.") + "</b> " + T(sq, en) + '</p><a class="rz-btn sm" href="pricing.html#pro">' + T("Shiko paketat", "See the plans") + "</a>";
  }
  function paintStyle() {
    var pro = isPro(), team = acc && acc.team;
    $("ed-style-lock").hidden = pro;
    $("ed-style-lock").innerHTML = pro ? "" : upsell("Zgjidh nga 12 ngjyra ose çdo ngjyrë tjetër dhe 4 lloje shkronjash.", "Choose from 12 colours or any colour, and 4 font styles.");
    $("ed-style-set").disabled = !pro;
    $("ed-pro-swatches").innerHTML = COLORS.concat(PRO_COLORS).map(function (c) { return '<button aria-checked="' + (c.toLowerCase() === String(st.accent).toLowerCase()) + '" aria-label="' + c + '" data-c="' + c + '" role="radio" style="background:' + c + '" type="button"></button>'; }).join("");
    $("ed-custom-color").value = /^#[0-9a-f]{6}$/i.test(st.accent) ? st.accent : "#D0262E";
    var cur = st.data.font && RZT.fonts[st.data.font] ? st.data.font : "modern";
    $("ed-fonts").innerHTML = Object.keys(RZT.fonts).map(function (k) {
      var f = RZT.fonts[k], css = f.v.split(";").filter(function (x) { return x.indexOf("--display") === 0; }).map(function (x) { return "font-family:" + x.split(":").slice(1).join(":"); })[0] || "font-family:Sora,sans-serif";
      return '<button aria-checked="' + (k === cur) + '" data-f="' + k + '" role="radio" type="button"><span class="aa" style="' + css + '">Aa</span><span>' + esc(f[R.lang()]) + "</span></button>";
    }).join("");
    var logo = team && team.active !== false && team.logo_url && team.role === "member" || (team && team.role === "owner" && team.logo_url);
    $("ed-logo-box").hidden = !logo;
    if (logo) { $("ed-logo").checked = !!st.data.orgLogo; $("ed-logo-label").textContent = T("Shfaq logon e ", "Show the logo of ") + team.name + T(" në CV", " on the CV"); }
  }
  $("ed-style-btn").addEventListener("click", function () { paintStyle(); openDlg($("ed-style-dialog")); });
  $("ed-pro-swatches").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b || !isPro()) return; st.accent = b.getAttribute("data-c"); paintTools(); paintStyle(); changed(); });
  $("ed-custom-color").addEventListener("input", function () { if (!isPro()) return; st.accent = this.value.toUpperCase(); paintTools(); changed(); });
  $("ed-fonts").addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (!b || !isPro()) return; var f = b.getAttribute("data-f"); if (f === "modern") delete st.data.font; else st.data.font = f; paintStyle(); changed(); });
  $("ed-logo").addEventListener("change", function () {
    var team = acc && acc.team;
    if (this.checked && team && team.logo_url) { st.data.orgLogo = true; st.data.orgLogoUrl = team.logo_url; st.data.orgName = team.name; }
    else { delete st.data.orgLogo; delete st.data.orgLogoUrl; delete st.data.orgName; }
    changed();
  });

  /* ---------- Pro: CV check (automatic rules, score out of 100) ---------- */
  function checkCV(d) {
    var items = [];
    function add(ok, pts, sq, en, tipSq, tipEn) { items.push({ ok: !!ok, pts: pts, sq: sq, en: en, tsq: tipSq, ten: tipEn }); }
    function txt(v) { return String(v || "").trim(); }
    var exp = (d.exp || []).filter(function (e) { return e && (txt(e.role) || txt(e.org)); });
    var edu = (d.edu || []).filter(function (e) { return e && txt(e.school); });
    var skills = (d.skills || []).filter(function (x) { return x && txt(x.name || x); });
    var langs = (d.langs || []).filter(function (x) { return x && txt(x.name); });
    var sum = txt(d.summary);
    add(txt(d.name).split(/\s+/).length >= 2, 6, "Emri dhe mbiemri", "First and last name", "Shkruaj emrin e plotë.", "Write your full name.");
    add(txt(d.title), 8, "Profesioni ose pozicioni", "Job title", "Shto pozicionin që kërkon, p.sh. «Infermiere».", "Add the job you want, e.g. “Nurse”.");
    add(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(txt(d.email)), 8, "Email i saktë", "Valid email", "Kontrollo email-in. Përdor një email serioz (emër.mbiemër@…).", "Check your email. Use a professional one (name.surname@…).");
    add(txt(d.phone).replace(/[^0-9]/g, "").length >= 9, 6, "Numër telefoni", "Phone number", "Shto numrin me prefiksin, p.sh. +355 69 …", "Add your number with the prefix, e.g. +355 69 …");
    add(txt(d.city), 3, "Qyteti", "City", "Shto qytetin ku jeton.", "Add the city you live in.");
    add(d.photo || st.photoPath, 5, "Foto profesionale", "Professional photo", "Në Shqipëri shumica e punëdhënësve presin një foto. Përdor një foto të qartë me sfond të thjeshtë.", "Most employers in Albania expect a photo. Use a clear one on a plain background.");
    add(sum.length >= 150 && sum.length <= 700, 10, "Përmbledhje 2–5 fjali", "Summary of 2–5 sentences", sum.length < 150 ? "Shkruaj 2–5 fjali: kush je, çfarë di të bësh dhe çfarë kërkon." : "Përmbledhja është shumë e gjatë. Mbaje nën 5 fjali.", sum.length < 150 ? "Write 2–5 sentences: who you are, what you can do and what you want." : "The summary is too long. Keep it under 5 sentences.");
    add(exp.length >= 1, 12, "Të paktën një përvojë pune", "At least one job", "Shto punë, praktika ose vullnetarizëm. Edhe punët sezonale vlejnë.", "Add jobs, internships or volunteering. Seasonal work counts too.");
    var dated = exp.length && exp.every(function (e) { return txt(e.from || e.start || e.dates || e.when); });
    add(dated, 6, "Datat te çdo punë", "Dates for every job", "Shto muajin dhe vitin e fillimit dhe mbarimit.", "Add the start and end month and year.");
    var described = exp.length && exp.every(function (e) { return txt(e.desc || e.text || e.points).length >= 60; });
    add(described, 10, "Përshkrim i detyrave dhe arritjeve", "Duties and results described", "Për çdo punë shkruaj 2–4 rreshta me çfarë bëre dhe çfarë arrite (me numra kur mundesh).", "For each job write 2–4 lines on what you did and achieved (with numbers when you can).");
    add(edu.length >= 1, 8, "Arsimi", "Education", "Shto shkollën ose universitetin.", "Add your school or university.");
    add(skills.length >= 4, 8, "Të paktën 4 aftësi", "At least 4 skills", "Shto aftësi konkrete: programe, gjuhë, makineri, aftësi me klientët.", "Add concrete skills: software, tools, machines, customer skills.");
    add(langs.length >= 2 && langs.every(function (x) { return txt(x.level); }), 6, "Gjuhët me nivel", "Languages with level", "Shto të paktën 2 gjuhë me nivel (A1–C2 ose Amtare).", "Add at least 2 languages with a level (A1–C2 or Native).");
    var caps = [d.name, d.title, d.summary].some(function (v) { v = txt(v); return v.length > 8 && v === v.toUpperCase() && /[A-ZË]/.test(v); });
    add(!caps, 2, "Pa tekst vetëm me shkronja të mëdha", "No all-caps text", "Shkruaj normalisht, jo ME SHKRONJA TË MËDHA.", "Write normally, NOT IN CAPITALS.");
    var pages = Math.ceil(((page.querySelector(".cv") || {}).scrollHeight || 1123) / 1123);
    add(pages <= 2, 2, "Jo më shumë se 2 faqe", "No more than 2 pages", "Shkurtoje CV-në në 1–2 faqe.", "Shorten the CV to 1–2 pages.");
    var total = items.reduce(function (a, x) { return a + x.pts; }, 0), got = items.reduce(function (a, x) { return a + (x.ok ? x.pts : 0); }, 0);
    return { score: Math.round(got / total * 100), items: items };
  }
  $("ed-check-btn").addEventListener("click", function () {
    var body = $("ed-check-body");
    if (!isPro()) { body.innerHTML = '<div class="rz-upsell">' + upsell("Kontrolli i jep CV-së një pikë nga 100 dhe të tregon saktë çfarë të përmirësosh.", "The check scores your CV out of 100 and tells you exactly what to improve.") + "</div>"; openDlg($("ed-check-dialog")); return; }
    var r = checkCV(st.data), bad = r.items.filter(function (x) { return !x.ok; }), good = r.items.filter(function (x) { return x.ok; });
    var label = r.score >= 85 ? T("Shumë mirë!", "Very good!") : r.score >= 60 ? T("Mirë, por mund të bëhet më e fortë.", "Good, but it can be stronger.") : T("Ka ende punë për të bërë.", "There's still work to do.");
    body.innerHTML = '<div class="rz-score" style="--p:' + r.score + '"><b>' + r.score + '</b><span>/100</span></div><p class="rz-score-l">' + label + "</p>" +
      (bad.length ? "<h3>" + T("Për të përmirësuar", "To improve") + '</h3><ul class="rz-checklist">' + bad.map(function (x) { return '<li class="no"><b>' + T(x.sq, x.en) + "</b><span>" + T(x.tsq, x.ten) + "</span></li>"; }).join("") + "</ul>" : "") +
      (good.length ? "<h3>" + T("Në rregull", "Done") + '</h3><ul class="rz-checklist">' + good.map(function (x) { return '<li class="ok"><b>' + T(x.sq, x.en) + "</b></li>"; }).join("") + "</ul>" : "") +
      '<p class="rz-help">' + T("Kontroll automatik sipas rregullave që ndjekin punëdhënësit në Shqipëri. Nuk e lexon kuptimin e tekstit.", "An automatic check based on what employers in Albania look for. It doesn't judge the meaning of your text.") + "</p>";
    openDlg($("ed-check-dialog"));
  });
  function paintProButtons() {
    document.querySelectorAll("#ed-style-btn .rz-pro-tag, #ed-check-btn .rz-pro-tag").forEach(function (t) { t.hidden = isPro(); });
    $("ed-style-btn").hidden = $("ed-check-btn").hidden = LETTER;
  }

  $("ed-swatches").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; st.accent = b.getAttribute("data-c"); paintTools(); changed(); });
  $("ed-lang").addEventListener("click", function (e) { var b = e.target.closest("[data-l]"); if (!b) return; st.language = b.getAttribute("data-l"); paintTools(); datalists(listData); changed(); });
  $("ed-title").addEventListener("input", function () { st.title = this.value; changed(true); });

  var tplRows = null;
  if (R.templateSettings) R.templateSettings().then(function (rows) { tplRows = rows; });
  var dlg = $("ed-tpl-dialog");
  $("ed-tpl-btn").addEventListener("click", function () {
    var data = isEmpty(st.data) ? RZT.sample : st.data;
    var list = RZT.list.slice(), badges = {};
    if (tplRows && tplRows.length) {
      list = tplRows.filter(function (r) { return r.is_active || r.id === st.template; }).map(function (r) { badges[r.id] = r.badge || ""; return RZT.list.filter(function (t) { return t.id === r.id; })[0]; }).filter(Boolean);
    }
    $("ed-tpl-grid").innerHTML = list.map(function (t) { return '<button aria-pressed="' + (t.id === st.template) + '" data-t="' + t.id + '" type="button"><div class="box">' + RZT.render(t.id, data, st.language, st.accent) + '</div><span class="n">' + esc(t[R.lang()]) + (badges[t.id] ? ' <span class="badge">' + esc(badges[t.id]) + "</span>" : "") + "</span></button>"; }).join("");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    $("ed-tpl-grid").querySelectorAll(".box").forEach(function (b) { b.firstElementChild.style.transform = "scale(" + b.clientWidth / 794 + ")"; });
  });
  $("ed-tpl-grid").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (!b) return; st.template = b.getAttribute("data-t"); dlg.close ? dlg.close() : dlg.removeAttribute("open"); paintTools(); changed(); });
  $("ed-tpl-close").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });

  document.querySelector(".rz-ed-tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pane]"); if (!b) return;
    document.querySelector(".rz-ed-main").setAttribute("data-pane", b.getAttribute("data-pane"));
    document.querySelectorAll(".rz-ed-tabs button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
    if (b.getAttribute("data-pane") === "view") fit();
    window.scrollTo(0, 0);
  });
  document.querySelector(".rz-ed-main").setAttribute("data-pane", "form");

  $("ed-pdf").addEventListener("click", function () {
    if (!LETTER && isEmpty(st.data)) { R.toast(T("Plotëso fillimisht të dhënat e tua.", "Fill in your details first."), true); return; }
    draw();
    setTimeout(function () {
      R.toast(T("Te «Destinacioni» zgjidh «Ruaj si PDF».", "Under “Destination”, choose “Save as PDF”."));
      var old = document.title; document.title = (st.data.name || "CV") + (LETTER ? " - " + T("Letër motivimi", "Cover letter") : " - CV");
      window.print(); setTimeout(function () { document.title = old; }, 1000);
      if (R.track) R.track(LETTER ? "pdf_letter" : "pdf_cv"); if (!LETTER) offerPush();
    }, 150);
  });
  $("ed-save").addEventListener("click", function () {
    if (!me) { saveDraft(); location.href = "hyr.html?pas=" + encodeURIComponent("editor.html?draft=1") + "#regjistrohu"; return; }
    save(true);
  });

  /* ---------- typing ---------- */
  form.addEventListener("input", function (e) {
    var el = e.target, p = el.getAttribute("data-p"), lk = el.getAttribute("data-l");
    if (p) set(p, el.type === "checkbox" ? el.checked : el.value);
    if (lk) st.letter[lk] = el.value;
    if (p && /\.(role|deg|name|value)$/.test(p)) {
      var headB = el.closest(".rz-item") && el.closest(".rz-item").querySelector(".rz-item-head b");
      if (headB) headB.textContent = el.value;
    }
    changed();
  });
  form.addEventListener("change", function (e) {
    var el = e.target;
    if (el.type === "checkbox" && el.getAttribute("data-p")) { set(el.getAttribute("data-p"), el.checked); rebuild(); changed(); }
    if (el.id === "ed-photo" && el.files[0]) uploadPhoto(el.files[0]);
  });
  form.addEventListener("click", function (e) {
    var b = e.target.closest("[data-add],[data-del],[data-up],#ed-photo-rm,#lt-sample"); if (!b) return;
    e.preventDefault();
    if (b.id === "lt-sample") {
      if (st.letter.body.trim() && !confirm(T("Ta zëvendësoj tekstin me shembullin?", "Replace your text with the example?"))) return;
      st.letter.body = SAMPLE_LETTER[st.language]; rebuild(); changed(); return;
    }
    if (b.id === "ed-photo-rm") { st.data.photo = ""; st.photoPath = null; rebuild(); changed(); return; }
    var add = b.getAttribute("data-add"), del = b.getAttribute("data-del"), up = b.getAttribute("data-up");
    if (add) { (st.data[add] = st.data[add] || []).push(add === "langs" ? { level: "B1" } : add === "skills" ? { level: 70 } : {}); }
    if (del) { var a = del.split("."); st.data[a[0]].splice(+a[1], 1); }
    if (up) { var u = up.split("."), arr = st.data[u[0]], i = +u[1]; if (i > 0) { var t = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = t; } }
    rebuild(); changed();
  });
  function rebuild() {
    var open = [].slice.call(form.querySelectorAll("details[open]")).map(function (d) { return d.getAttribute("data-sec"); });
    form.dataset.open = open.join(",");
    var y = form.scrollTop;
    LETTER ? buildLetter() : buildCv();
    form.scrollTop = y;
  }

  /* ---------- photo ---------- */
  function uploadPhoto(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return R.toast(T("Përdor një foto JPG, PNG ose WebP.", "Use a JPG, PNG or WebP photo."), true);
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var s = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      var side = Math.min(img.width, img.height); // square crop from the centre
      c.width = c.height = Math.round(side * s);
      c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      if (!me) {
        st.data.photo = c.toDataURL("image/jpeg", 0.85); rebuild(); changed();
        R.toast(T("Foto u shtua. Krijo llogari që të ruhet.", "Photo added. Create an account to keep it."));
        return;
      }
      c.toBlob(function (blob) {
        var path = me.id + "/" + Date.now() + ".jpg";
        status.textContent = T("Duke ngarkuar foton…", "Uploading photo…");
        sb.storage.from("cv-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false }).then(function (r) {
          if (r.error) { status.textContent = ""; return R.toast(R.errorText(r.error), true); }
          return sb.storage.from("cv-photos").createSignedUrl(path, 60 * 60 * 24 * 365).then(function (s2) {
            if (s2.error) return R.toast(R.errorText(s2.error), true);
            st.photoPath = path; st.data.photo = s2.data.signedUrl; rebuild(); changed();
          });
        });
      }, "image/jpeg", 0.85);
    };
    img.src = url;
  }

  /* ---------- saving ---------- */
  function changed(noDraw) {
    dirty = true; if (!noDraw) draw();
    status.textContent = me ? T("Ndryshime të paruajtura", "Unsaved changes") : T("Ruajtur vetëm në këtë pajisje", "Saved on this device only");
    if (me) { clearTimeout(saveTimer); saveTimer = setTimeout(save, 1500); } else saveDraft();
  }
  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ letter: LETTER, st: st })); } catch (e) {}
  }
  function row() {
    var d = JSON.parse(JSON.stringify(st.data));
    if (d.photo && /^data:/.test(d.photo)) d.photo = ""; // only uploaded photos are kept online
    return LETTER
      ? { title: st.title || T("Letër motivimi", "Cover letter"), company: st.letter.company, language: st.language, body: st.letter.body }
      : { title: st.title || "CV", template_id: st.template, accent: st.accent, language: st.language, data: d, photo_path: st.photoPath };
  }
  function save(manual) {
    if (!me || saving) { if (saving) saveTimer = setTimeout(save, 800); return; }
    if (!dirty && !manual) return;
    saving = true; dirty = false;
    status.textContent = T("Duke ruajtur…", "Saving…");
    var table = LETTER ? "cover_letters" : "cvs";
    var req = st.id ? sb.from(table).update(row()).eq("id", st.id).select("id").single() : sb.from(table).insert(row()).select("id").single();
    req.then(function (r) {
      saving = false;
      if (r.error) { dirty = true; status.textContent = T("Nuk u ruajt", "Not saved"); return R.toast(R.errorText(r.error), true); }
      if (!st.id) {
        st.id = r.data.id;
        history.replaceState(null, "", "editor.html?" + (LETTER ? "letra=" : "id=") + st.id);
        try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
      }
      status.textContent = T("Ruajtur ✓", "Saved ✓");
      if (manual) R.toast(T("U ruajt në llogarinë tënde.", "Saved to your account."));
    });
  }
  window.addEventListener("beforeunload", function (e) { if (me && dirty) { save(); e.preventDefault(); e.returnValue = ""; } });

  /* ---------- start ---------- */
  function start() {
    paintTools();
    LETTER ? buildLetter() : buildCv();
    draw();
    status.textContent = me ? (st.id ? T("Ruajtur ✓", "Saved ✓") : "") : T("Pa llogari: ruhet vetëm në këtë pajisje", "No account: saved on this device only");
  }
  function fromProfile() {
    if (!profile) return;
    ["name", "email", "phone", "city"].forEach(function (k) {
      var v = k === "name" ? profile.full_name : k === "email" ? (profile.email || (me && me.email)) : profile[k];
      if (v && !st.data[k]) st.data[k] = v;
    });
  }
  function loadDraft() {
    try { var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); if (d && !!d.letter === LETTER && d.st) { var keep = st.id; st = d.st; st.id = keep; return true; } } catch (e) {}
    return false;
  }

  (sb ? R.user() : Promise.resolve(null)).then(function (u) {
    me = u;
    paintProButtons();
    if (!u) { if (q.get("draft") || !q.get("ri")) loadDraft(); if (RZT.list.some(function (t) { return t.id === q.get("t"); })) st.template = q.get("t"); start(); return; }
    return Promise.all([sb.from("profiles").select("*").eq("id", u.id).maybeSingle(), R.account()]).then(function (res) {
      var pr = res[0]; acc = res[1]; paintProButtons();
      profile = pr.data;
      if (LETTER && !R.has(acc, "student")) {
        form.innerHTML = '<div class="rz-card"><h2>' + T("Letrat e motivimit janë për Student, Pro dhe Biznes", "Cover letters are for Student, Pro and Business") + "</h2><p>" + T("Studentët i kanë falas me email-in e universitetit (.edu.al). Të tjerët mund të marrin paketën Pro.", "Students get them free with a university email (.edu.al). Everyone else can get the Pro plan.") + '</p><a class="rz-btn" href="pricing.html">' + T("Shiko paketat", "See the plans") + '</a> <a class="rz-btn ghost" href="llogaria.html">' + T("Kthehu te llogaria", "Back to my account") + "</a></div>";
        page.innerHTML = ""; $("ed-pdf").disabled = true; $("ed-save").disabled = true; return;
      }
      var id = LETTER ? q.get("letra") : q.get("id");
      if (id && id !== "e-re") {
        var table = LETTER ? "cover_letters" : "cvs";
        return sb.from(table).select("*").eq("id", id).maybeSingle().then(function (r) {
          if (!r.data) { R.toast(T("Nuk u gjet. Po hap një të re.", "Not found. Opening a new one."), true); fromProfile(); start(); return; }
          var x = r.data; st.id = x.id; st.title = x.title; st.language = x.language || "sq";
          if (LETTER) { st.letter = { company: x.company || "", to: "", body: x.body || "" }; fromProfile(); start(); return; }
          st.template = x.template_id; st.accent = x.accent; st.data = x.data || {}; st.photoPath = x.photo_path;
          if (x.photo_path) {
            return sb.storage.from("cv-photos").createSignedUrl(x.photo_path, 60 * 60 * 24 * 365).then(function (s2) { if (s2.data) st.data.photo = s2.data.signedUrl; start(); });
          }
          start();
        });
      }
      if (q.get("draft") && loadDraft()) { fromProfile(); start(); dirty = true; save(); return; }
      fromProfile(); start();
    });
  });

  document.addEventListener("rz:lang", function () { paintTools(); rebuild(); draw(); });
})();
