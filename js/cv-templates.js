/* Rezyme.al: the 12 CV templates.
   RZT.render(templateId, data, lang, accent) returns the CV's HTML (one A4-wide page that grows if needed).
   All user text is escaped here. Needs css/cv-templates.css. */
(function () {
  var L = {
    sq: { profile: "Profili", exp: "Përvoja e punës", edu: "Arsimi", skills: "Aftësitë", langs: "Gjuhët", certs: "Certifikatat", projects: "Projektet", pubs: "Publikimet", contact: "Kontakt", results: "Arritjet kryesore", avail: "Disponueshmëria", interests: "Interesat", driving: "Patentë", native: "Gjuha amtare", understand: "Kuptim", listen: "Dëgjim", read: "Lexim", spoken: "Të folurit", speak: "Të folur", write: "Shkrim", where: "Ku", shifts: "Turnet", stack: "Aftësitë teknike", digital: "Aftësi dixhitale", cefr: "A1–A2: bazë · B1–B2: i pavarur · C1–C2: i avancuar (Korniza e Përbashkët Europiane e Referencës)", present: "Sot" },
    en: { profile: "Profile", exp: "Work experience", edu: "Education", skills: "Skills", langs: "Languages", certs: "Certificates", projects: "Projects", pubs: "Publications", contact: "Contact", results: "Key results", avail: "Availability", interests: "Interests", driving: "Driving licence", native: "Mother tongue", understand: "Understanding", listen: "Listening", read: "Reading", spoken: "Speaking", speak: "Speaking", write: "Writing", where: "Where", shifts: "Shifts", stack: "Technical skills", digital: "Digital skills", cefr: "A1–A2: basic · B1–B2: independent · C1–C2: proficient (Common European Framework of Reference)", present: "Present" }
  };

  var TEMPLATES = [
    { id: "klasik", sq: "Klasik", en: "Classic", dsq: "Një kolonë, tradicional", den: "One column, traditional", fsq: "Banka, administratë, drejtësi", fen: "Banking, public sector, law" },
    { id: "modern", sq: "Modern", en: "Modern", dsq: "Shirit i errët anësor", den: "Dark sidebar", fsq: "Pothuajse çdo punë", fen: "Most jobs" },
    { id: "elegant", sq: "Elegant", en: "Elegant", dsq: "I qendërzuar, me shkronja serif", den: "Centred, serif type", fsq: "Menaxhim, hoteleri, ligj", fen: "Management, hospitality, law" },
    { id: "kompakt", sq: "Kompakt", en: "Compact", dsq: "Dy kolona, një faqe", den: "Two columns, one page", fsq: "Studentë, puna e parë", fen: "Students, first job" },
    { id: "afat", sq: "Afat", en: "Timeline", dsq: "Përvoja në një vijë kohore", den: "Experience on a timeline", fsq: "Karriera të gjata", fen: "Long careers" },
    { id: "krijues", sq: "Krijues", en: "Creative", dsq: "Kokë me ngjyrë dhe foto", den: "Bold colour header with photo", fsq: "Dizajn, marketing, media", fen: "Design, marketing, media" },
    { id: "teknik", sq: "Teknik", en: "Technical", dsq: "Aftësitë dhe projektet në fillim", den: "Skills and projects first", fsq: "IT, inxhinieri", fen: "IT, engineering" },
    { id: "ekzekutiv", sq: "Ekzekutiv", en: "Executive", dsq: "Përmbledhje dhe rezultate në krye", den: "Summary and results up top", fsq: "Drejtues, menaxherë të lartë", fen: "Senior managers" },
    { id: "minimal", sq: "Minimal", en: "Minimal", dsq: "Vetëm tekst, i lexueshëm nga ATS", den: "Text only, ATS-friendly", fsq: "Aplikime online, kompani të mëdha", fen: "Online applications, large companies" },
    { id: "europian", sq: "Europian", en: "European", dsq: "I strukturuar si formati i BE-së", den: "Structured like the EU format", fsq: "Punë në Europë dhe diasporë", fen: "Jobs in Europe and the diaspora" },
    { id: "akademik", sq: "Akademik", en: "Academic", dsq: "Arsimi dhe publikimet në fillim", den: "Education and publications first", fsq: "Mësues, mjekë, kërkues", fen: "Teachers, doctors, researchers" },
    { id: "sezonal", sq: "Sezonal", en: "Seasonal", dsq: "I shkurtër, me disponueshmërinë", den: "Short, with availability", fsq: "Turizëm, hotele, punë sezonale", fen: "Tourism, hotels, seasonal work" }
  ];

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lines(v) { return String(v || "").split(/\n+/).map(function (s) { return s.replace(/^[\s•\-–]+/, "").trim(); }).filter(Boolean); }
  function list(v) { return String(v || "").split(/[,\n]+/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function filled(o) { return o && Object.keys(o).some(function (k) { return String(o[k] || "").trim(); }); }

  /* Turn what the editor saves into one predictable shape. */
  function norm(d, lang) {
    d = d || {};
    var l = L[lang] || L.sq;
    var name = String(d.name || "").trim();
    var parts = name.split(/\s+/).filter(Boolean);
    var first = parts.length > 1 ? parts.slice(0, -1).join(" ") : (parts[0] || "");
    var last = parts.length > 1 ? parts[parts.length - 1] : "";
    var ini = parts.length ? (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() : "";
    function dates(e) {
      var to = String(e.to || "").trim();
      if (e.current) to = l.present;
      var from = String(e.from || "").trim();
      return from && to ? from + " – " + to : from || to;
    }
    var exp = (d.exp || []).filter(filled).map(function (e) {
      return { role: e.role || "", org: e.org || "", place: e.place || "", d: dates(e), b: lines(e.desc) };
    });
    var edu = (d.edu || []).filter(filled).map(function (e) {
      return { deg: e.deg || "", school: e.school || "", d: dates(e), note: e.note || "" };
    });
    var skills = (d.skills || []).filter(function (s) { return s && String(s.name || "").trim(); }).map(function (s) {
      var n = parseInt(s.level, 10); return { name: s.name, pct: isNaN(n) ? 70 : Math.max(10, Math.min(100, n)), note: s.note || "" };
    });
    var langs = (d.langs || []).filter(function (s) { return s && String(s.name || "").trim(); }).map(function (s) {
      var lv = String(s.level || "").trim();
      var map = { A1: 20, A2: 35, B1: 55, B2: 70, C1: 85, C2: 95 };
      var native = /amtare|native|mother/i.test(lv);
      return { name: s.name, level: lv, pct: native ? 100 : (map[lv.toUpperCase()] || 60), cefr: map[lv.toUpperCase()] ? lv.toUpperCase() : (native ? "C2" : lv), native: native };
    });
    var projects = (d.projects || []).filter(filled).map(function (p) { return { name: p.name || "", d: p.desc || "", t: p.tech || "" }; });
    var results = (d.results || []).filter(filled).map(function (r) { return { v: r.value || "", t: r.label || "" }; });
    var avail = d.avail || {};
    return {
      name: name, first: first, last: last, ini: ini, photo: d.photo || "",
      title: d.title || "", email: d.email || "", phone: d.phone || "", city: d.city || "", web: d.web || "",
      summary: d.summary || "", exp: exp, edu: edu, skills: skills, langs: langs,
      certs: lines(d.certs), interests: list(d.interests), projects: projects, pubs: lines(d.pubs),
      research: list(d.research), teach: lines(d.teach), results: results,
      avail: { start: avail.start || "", where: avail.where || "", shifts: avail.shifts || "" },
      driving: d.driving || ""
    };
  }

  /* ---------- small builders ---------- */
  function bl(b) { return b && b.length ? "<ul>" + b.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""; }
  function join(arr, sep) { return arr.filter(function (x) { return String(x || "").trim(); }).map(esc).join(sep); }
  function av(p, cls) {
    var inner = p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : esc(p.ini || "•");
    return '<div class="av' + (cls ? " " + cls : "") + '">' + inner + "</div>";
  }
  function ct(p, web) {
    var r = [];
    if (p.email) r.push('<span data-i="✉">' + esc(p.email) + "</span>");
    if (p.phone) r.push('<span data-i="☏">' + esc(p.phone) + "</span>");
    if (p.city) r.push('<span data-i="⌂">' + esc(p.city) + "</span>");
    if (web !== false && p.web) r.push('<span data-i="↗">' + esc(p.web) + "</span>");
    return r.length ? '<div class="ct">' + r.join("") + "</div>" : "";
  }
  function line(p) { return join([p.email, p.phone, p.city, p.web], "  ·  "); }
  function meta() { return join(Array.prototype.slice.call(arguments), " · "); }
  function S(cond, html) { return cond ? html : ""; }
  function nm(p) { return esc(p.name || ""); }

  /* ---------- the 12 layouts ---------- */
  var R = {
    klasik: function (p, l) {
      return '<div class="cv t1"><header><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + S(line(p), '<div class="line">' + line(p) + "</div>") + "</header>" +
        S(p.summary, "<h3>" + l.profile + "</h3><p>" + esc(p.summary) + "</p>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><div class="row"><b>' + esc(e.role) + "</b><span>" + esc(e.d) + '</span></div><div class="org">' + meta(e.org, e.place) + "</div>" + bl(e.b) + "</div>"; }).join("")) +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><div class="row"><b>' + esc(e.deg) + "</b><span>" + esc(e.d) + '</span></div><div class="org">' + esc(e.school) + "</div>" + S(e.note, '<p class="muted">' + esc(e.note) + "</p>") + "</div>"; }).join("")) +
        S(p.skills.length || p.langs.length, '<div class="cols"><div>' + S(p.skills.length, "<h3>" + l.skills + "</h3><p>" + join(p.skills.map(function (s) { return s.name; }), " · ") + "</p>") + "</div><div>" + S(p.langs.length, "<h3>" + l.langs + "</h3><p>" + p.langs.map(function (x) { return esc(x.name) + S(x.level, " (" + esc(x.level) + ")"); }).join(" · ") + "</p>") + "</div></div>") +
        S(p.certs.length, "<h3>" + l.certs + "</h3><p>" + join(p.certs, " · ") + "</p>") +
        S(p.interests.length, "<h3>" + l.interests + "</h3><p>" + join(p.interests, " · ") + "</p>") + "</div>";
    },
    modern: function (p, l) {
      return '<div class="cv t2"><aside>' + av(p) + S(ct(p), "<h4>" + l.contact + "</h4>" + ct(p)) +
        S(p.skills.length, "<h4>" + l.skills + "</h4>" + p.skills.map(function (s) { return '<div class="bar">' + esc(s.name) + '<i style="--p:' + s.pct + '%"></i></div>'; }).join("")) +
        S(p.langs.length, "<h4>" + l.langs + "</h4>" + p.langs.map(function (s) { return '<div class="bar">' + esc(s.name) + S(s.level, " · " + esc(s.level)) + '<i style="--p:' + s.pct + '%"></i></div>'; }).join("")) +
        S(p.interests.length, "<h4>" + l.interests + "</h4><p>" + join(p.interests, ", ") + "</p>") + "</aside>" +
        "<main><h1>" + esc(p.first) + S(p.last, "<br>" + esc(p.last)) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + S(p.summary, '<p class="muted">' + esc(p.summary) + "</p>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><b>' + esc(e.role) + '</b><div class="meta">' + meta(e.org, e.place, e.d) + "</div>" + bl(e.b) + "</div>"; }).join("")) +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><b>' + esc(e.deg) + '</b><div class="meta">' + meta(e.school, e.d) + "</div></div>"; }).join("")) +
        S(p.certs.length, "<h3>" + l.certs + "</h3>" + bl(p.certs)) + "</main></div>";
    },
    elegant: function (p, l) {
      var tri = [S(p.skills.length, "<div><h3>" + l.skills + "</h3>" + p.skills.map(function (s) { return "<div>" + esc(s.name) + "</div>"; }).join("") + "</div>"),
        S(p.langs.length, "<div><h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " — <i>" + esc(s.level) + "</i>") + "</div>"; }).join("") + "</div>"),
        S(p.certs.length, "<div><h3>" + l.certs + "</h3>" + p.certs.map(function (s) { return "<div>" + esc(s) + "</div>"; }).join("") + "</div>")].filter(Boolean);
      return '<div class="cv t3"><header><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + S(line(p), '<div class="line">' + line(p) + "</div>") + "</header>" +
        S(p.summary, '<p class="summary">' + esc(p.summary) + "</p>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><div class="row"><b>' + esc(e.role) + "</b><span>" + esc(e.d) + '</span></div><div class="org">' + meta(e.org, e.place) + "</div>" + bl(e.b) + "</div>"; }).join("")) +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><div class="row"><b>' + esc(e.deg) + "</b><span>" + esc(e.d) + '</span></div><div class="org">' + esc(e.school) + "</div></div>"; }).join("")) +
        S(tri.length, '<div class="tri" style="grid-template-columns:repeat(' + tri.length + ',1fr)">' + tri.join("") + "</div>") + "</div>";
    },
    kompakt: function (p, l) {
      return '<div class="cv t4"><header>' + av(p) + "<div><h1>" + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + "</div>" + ct(p) + "</header>" +
        '<div class="grid"><div>' + S(p.summary, "<h3>" + l.profile + "</h3><p>" + esc(p.summary) + "</p>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><b>' + esc(e.role) + '</b><div class="meta">' + meta(e.org, e.d) + "</div>" + bl(e.b) + "</div>"; }).join("")) + "</div><div>" +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><b>' + esc(e.deg) + '</b><div class="meta">' + meta(e.school, e.d) + "</div></div>"; }).join("")) +
        S(p.skills.length, "<h3>" + l.skills + '</h3><div class="chips">' + p.skills.map(function (s) { return "<span>" + esc(s.name) + "</span>"; }).join("") + "</div>") +
        S(p.langs.length, "<h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, ' — <span class="muted">' + esc(s.level) + "</span>") + "</div>"; }).join("")) +
        S(p.certs.length, "<h3>" + l.certs + "</h3>" + bl(p.certs)) +
        S(p.interests.length, "<h3>" + l.interests + '</h3><div class="chips">' + p.interests.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div>") + "</div></div></div>";
    },
    afat: function (p, l) {
      var ev = p.exp.map(function (e) { return { d: e.d, t: e.role, s: meta(e.org, e.place), b: e.b }; }).concat(p.edu.map(function (e) { return { d: e.d, t: e.deg, s: esc(e.school), b: [] }; }));
      var bottom = [S(p.skills.length, "<div><h3>" + l.skills + "</h3>" + bl(p.skills.map(function (s) { return s.name; })) + "</div>"),
        S(p.langs.length, "<div><h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " · " + esc(s.level)) + "</div>"; }).join("") + "</div>"),
        S(p.certs.length, "<div><h3>" + l.certs + "</h3>" + p.certs.map(function (s) { return "<div>" + esc(s) + "</div>"; }).join("") + "</div>")].filter(Boolean);
      return '<div class="cv t5"><header><div><h1>' + esc(p.first) + " <em>" + esc(p.last) + "</em></h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + "</div>" + ct(p, false) + "</header>" +
        S(p.summary, '<div class="sum">' + esc(p.summary) + "</div>") +
        S(ev.length, "<h3>" + l.exp + " & " + l.edu.toLowerCase() + '</h3><div class="tl">' + ev.map(function (e) { return '<div class="ev"><span class="d">' + esc(e.d) + "</span><b>" + esc(e.t) + '</b><div class="muted">' + e.s + "</div>" + bl(e.b) + "</div>"; }).join("") + "</div>") +
        S(bottom.length, '<div class="bottom" style="grid-template-columns:repeat(' + bottom.length + ',1fr)">' + bottom.join("") + "</div>") + "</div>";
    },
    krijues: function (p, l) {
      return '<div class="cv t6"><header><h1>' + esc(p.first) + S(p.last, "<br>" + esc(p.last)) + ".</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + av(p) + "</header>" +
        '<div class="body"><div>' + S(p.summary, '<p class="intro">' + esc(p.summary) + "</p>") + (p.summary ? "" : '<div style="height:62px"></div>') +
        S(p.exp.length, "<h3>" + l.exp + "<em>.</em></h3>" + p.exp.map(function (e) { return '<div class="it"><b>' + esc(e.role) + '</b><div class="meta">' + meta(e.org, e.d) + "</div>" + bl(e.b) + "</div>"; }).join("")) +
        S(p.edu.length, "<h3>" + l.edu + "<em>.</em></h3>" + p.edu.map(function (e) { return '<div class="it"><b>' + esc(e.deg) + '</b><div class="meta">' + meta(e.school, e.d) + "</div></div>"; }).join("")) + '</div><div style="padding-top:70px">' +
        S(ct(p), '<div class="box"><h4>' + l.contact + "</h4>" + ct(p) + "</div>") +
        S(p.skills.length, '<div class="box"><h4>' + l.skills + '</h4><div class="tags">' + p.skills.map(function (s) { return "<span>" + esc(s.name) + "</span>"; }).join("") + "</div></div>") +
        S(p.langs.length, '<div class="box"><h4>' + l.langs + "</h4>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " · " + esc(s.level)) + "</div>"; }).join("") + "</div>") +
        S(p.interests.length, '<div class="box"><h4>' + l.interests + '</h4><div class="tags">' + p.interests.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div></div>") + "</div></div></div>";
    },
    teknik: function (p, l) {
      return '<div class="cv t7"><header><div><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">&gt; ' + esc(p.title) + "</div>") + "</div>" + ct(p) + "</header>" +
        S(p.summary, "<h3>" + l.profile + "</h3><p>" + esc(p.summary) + "</p>") +
        S(p.skills.length, "<h3>" + l.stack + '</h3><div class="sk">' + p.skills.map(function (s) { return "<div><b>" + esc(s.name) + "</b>" + S(s.note, "<small>" + esc(s.note) + "</small>") + "</div>"; }).join("") + "</div>") +
        S(p.projects.length, "<h3>" + l.projects + '</h3><div class="pr">' + p.projects.map(function (s) { return "<div><b>" + esc(s.name) + "</b>" + S(s.d, '<p class="muted">' + esc(s.d) + "</p>") + S(s.t, "<code>" + esc(s.t) + "</code>") + "</div>"; }).join("") + "</div>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><div class="row"><b>' + meta(e.role, e.org) + "</b><span>" + esc(e.d) + "</span></div>" + bl(e.b) + "</div>"; }).join("")) +
        '<div class="two"><div>' + S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return "<b>" + esc(e.deg) + '</b><div class="muted">' + meta(e.school, e.d) + "</div>"; }).join("")) + S(p.certs.length, "<h3>" + l.certs + "</h3>" + join(p.certs, "<br>")) + "</div>" +
        "<div>" + S(p.langs.length, "<h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " · " + esc(s.level)) + "</div>"; }).join("")) + "</div></div></div>";
    },
    ekzekutiv: function (p, l) {
      var three = [S(p.skills.length, "<div><h3>" + l.skills + "</h3>" + p.skills.map(function (s) { return "<div>" + esc(s.name) + "</div>"; }).join("") + "</div>"),
        S(p.langs.length, "<div><h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " · " + esc(s.level)) + "</div>"; }).join("") + "</div>"),
        S(p.certs.length, "<div><h3>" + l.certs + "</h3>" + p.certs.map(function (s) { return "<div>" + esc(s) + "</div>"; }).join("") + "</div>")].filter(Boolean);
      return '<div class="cv t8"><header><div><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + "</div>" + ct(p) + "</header>" +
        S(p.summary, '<div class="sum">' + esc(p.summary) + "</div>") +
        S(p.results.length, "<h3>" + l.results + '</h3><div class="kpi" style="grid-template-columns:repeat(' + Math.min(3, p.results.length) + ',1fr)">' + p.results.slice(0, 3).map(function (k) { return "<div><b>" + esc(k.v) + "</b><small>" + esc(k.t) + "</small></div>"; }).join("") + "</div>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><div class="d">' + esc(e.d) + "</div><div><b>" + esc(e.role) + "</b>" + S(e.org, " — " + esc(e.org)) + bl(e.b) + "</div></div>"; }).join("")) +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><div class="d">' + esc(e.d) + "</div><div><b>" + esc(e.deg) + "</b>" + S(e.school, " — " + esc(e.school)) + "</div></div>"; }).join("")) +
        S(three.length, '<div class="three" style="grid-template-columns:repeat(' + three.length + ',1fr)">' + three.join("") + "</div>") + "</div>";
    },
    minimal: function (p, l) {
      function sec(t, body) { return "<section><h3>" + t + "</h3><div>" + body + "</div></section>"; }
      return '<div class="cv t9"><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + S(line(p), '<div class="line">' + line(p) + "</div>") +
        S(p.summary, sec(l.profile, "<p>" + esc(p.summary) + "</p>")) +
        S(p.exp.length, sec(l.exp, p.exp.map(function (e) { return '<div class="it"><b>' + esc(e.role) + "</b>" + S(e.org, ", " + esc(e.org)) + ' <span class="meta">— ' + meta(e.place, e.d) + "</span>" + bl(e.b) + "</div>"; }).join(""))) +
        S(p.edu.length, sec(l.edu, p.edu.map(function (e) { return '<div class="it"><b>' + esc(e.deg) + "</b>" + S(e.school, ", " + esc(e.school)) + ' <span class="meta">— ' + esc(e.d) + "</span></div>"; }).join(""))) +
        S(p.skills.length, sec(l.skills, "<p>" + join(p.skills.map(function (s) { return s.name; }), ", ") + "</p>")) +
        S(p.langs.length, sec(l.langs, "<p>" + p.langs.map(function (s) { return esc(s.name) + S(s.level, " (" + esc(s.level) + ")"); }).join(", ") + "</p>")) +
        S(p.certs.length, sec(l.certs, "<p>" + join(p.certs, ", ") + "</p>")) + "</div>";
    },
    europian: function (p, l) {
      function sec(t, body) { return '<div class="sec"><div class="lbl">' + t + "</div><div>" + body + "</div></div>"; }
      var nat = p.langs.filter(function (x) { return x.native; }), oth = p.langs.filter(function (x) { return !x.native; });
      return '<div class="cv t10"><header>' + av(p) + "<div><h1>" + nm(p) + "</h1>" + S(p.title, '<div class="muted">' + esc(p.title) + "</div>") + ct(p) + "</div></header>" +
        S(p.summary, sec(l.profile, esc(p.summary))) +
        S(p.exp.length, sec(l.exp, p.exp.map(function (e) { return '<div class="it"><div class="d">' + meta(e.d, e.place) + "</div><b>" + esc(e.role) + "</b>" + S(e.org, " — " + esc(e.org)) + bl(e.b) + "</div>"; }).join(""))) +
        S(p.edu.length, sec(l.edu, p.edu.map(function (e) { return '<div class="it"><div class="d">' + esc(e.d) + "</div><b>" + esc(e.deg) + "</b>" + S(e.school, " — " + esc(e.school)) + "</div>"; }).join(""))) +
        S(p.langs.length, sec(l.langs, S(nat.length, '<div style="margin-bottom:6px">' + l.native + ": <b>" + join(nat.map(function (x) { return x.name; }), ", ") + "</b></div>") +
          S(oth.length, "<table><tr><th></th><th colspan=\"2\">" + l.understand + "</th><th>" + l.spoken + "</th><th>" + l.write + "</th></tr><tr><th></th><th>" + l.listen + "</th><th>" + l.read + "</th><th>" + l.speak + "</th><th></th></tr>" +
            oth.map(function (s) { return "<tr><td><b>" + esc(s.name) + "</b></td>" + [0, 1, 2, 3].map(function () { return "<td>" + esc(s.cefr) + "</td>"; }).join("") + "</tr>"; }).join("") + '</table><div class="note">' + l.cefr + "</div>"))) +
        S(p.skills.length, sec(l.digital, join(p.skills.map(function (s) { return s.name; }), " · "))) +
        S(p.certs.length, sec(l.certs, join(p.certs, "<br>"))) +
        S(p.driving, sec(l.driving, esc(p.driving))) + "</div>";
    },
    akademik: function (p, l) {
      return '<div class="cv t11"><header><h1>' + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + S(line(p), '<div class="line">' + line(p) + "</div>") + "</header>" +
        S(p.summary, "<h3>" + l.profile + "</h3><p>" + esc(p.summary) + "</p>") +
        S(p.edu.length, "<h3>" + l.edu + "</h3>" + p.edu.map(function (e) { return '<div class="it"><div class="d">' + esc(e.d) + "</div><div><b>" + esc(e.deg) + "</b>" + S(e.school, ", " + esc(e.school)) + S(e.note, '<div class="muted"><i>' + esc(e.note) + "</i></div>") + "</div></div>"; }).join("")) +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><div class="d">' + esc(e.d) + "</div><div><b>" + esc(e.role) + "</b>" + S(e.org, ", " + esc(e.org)) + bl(e.b) + "</div></div>"; }).join("")) +
        S(p.pubs.length, "<h3>" + l.pubs + "</h3><ol>" + p.pubs.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>") +
        '<div class="two"><div>' + S(p.skills.length, "<h3>" + l.skills + "</h3>" + join(p.skills.map(function (s) { return s.name; }), " · ")) + "</div>" +
        "<div>" + S(p.langs.length, "<h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return "<div>" + esc(s.name) + S(s.level, " — " + esc(s.level)) + "</div>"; }).join("")) + S(p.certs.length, "<h3>" + l.certs + "</h3>" + join(p.certs, "<br>")) + "</div></div></div>";
    },
    sezonal: function (p, l) {
      var strip = [S(p.phone, "<div><b>" + l.contact + "</b>" + esc(p.phone) + "</div>"), S(p.email, "<div><b>Email</b>" + esc(p.email) + "</div>"),
        S(p.avail.where, "<div><b>" + l.where + "</b>" + esc(p.avail.where) + "</div>"), S(p.avail.shifts, "<div><b>" + l.shifts + "</b>" + esc(p.avail.shifts) + "</div>")].filter(Boolean);
      return '<div class="cv t12"><header>' + av(p) + "<div><h1>" + nm(p) + "</h1>" + S(p.title, '<div class="role">' + esc(p.title) + "</div>") + "</div>" + S(p.avail.start, '<div class="badge">' + l.avail + "<b>" + esc(p.avail.start) + "</b></div>") + "</header>" +
        S(strip.length, '<div class="strip" style="grid-template-columns:repeat(' + strip.length + ',1fr)">' + strip.join("") + "</div>") +
        '<div class="body"><div>' + S(p.summary, '<p class="muted" style="margin-bottom:14px">' + esc(p.summary) + "</p>") +
        S(p.exp.length, "<h3>" + l.exp + "</h3>" + p.exp.map(function (e) { return '<div class="it"><b>' + esc(e.role) + "</b>" + S(e.org, " · " + esc(e.org)) + '<div class="meta">' + meta(e.place, e.d) + "</div>" + bl(e.b) + "</div>"; }).join("")) + "</div><div>" +
        S(p.langs.length, "<h3>" + l.langs + "</h3>" + p.langs.map(function (s) { return '<div class="lang"><span>' + esc(s.name) + "</span><span>" + esc(s.level) + "</span></div>"; }).join("")) +
        S(p.skills.length, '<h3 style="margin-top:20px">' + l.skills + '</h3><ul class="ck">' + p.skills.map(function (s) { return "<li>" + esc(s.name) + "</li>"; }).join("") + "</ul>") +
        S(p.edu.length, '<h3 style="margin-top:20px">' + l.edu + "</h3>" + p.edu.map(function (e) { return "<div><b>" + esc(e.deg) + '</b><div class="meta">' + meta(e.school, e.d) + "</div></div>"; }).join("")) +
        S(p.driving, '<h3 style="margin-top:20px">' + l.driving + "</h3><div>" + esc(p.driving) + "</div>") + "</div></div></div>";
    }
  };

  /* Sample CV shown before someone types anything, and in template thumbnails. */
  var SAMPLE = {
    name: "Arta Hoxha", title: "Menaxhere Marketingu", email: "arta.hoxha@email.al", phone: "+355 69 123 4567", city: "Tiranë, Shqipëri", web: "linkedin.com/in/artahoxha",
    summary: "Menaxhere marketingu me 8 vite përvojë në marka shqiptare dhe ndërkombëtare. Kam drejtuar fushata dixhitale që rritën shitjet online me 40%.",
    exp: [
      { role: "Menaxhere Marketingu", org: "Adriatik Group sh.p.k.", place: "Tiranë", from: "2021", to: "", current: true, desc: "Drejtoj një ekip prej 6 vetash.\nRrita shitjet online me 40% brenda dy viteve." },
      { role: "Specialiste e Marketingut Dixhital", org: "Studio Vizion", place: "Tiranë", from: "2018", to: "2021", desc: "Menaxhova fushata në Meta dhe Google për mbi 20 klientë." }
    ],
    edu: [{ deg: "Master në Marketing", school: "Universiteti i Tiranës", from: "2014", to: "2016" }, { deg: "Bachelor në Ekonomi", school: "Universiteti i Tiranës", from: "2011", to: "2014" }],
    skills: [{ name: "Strategji marketingu", level: 95 }, { name: "Meta & Google Ads", level: 90 }, { name: "Analitikë (GA4)", level: 85 }, { name: "Menaxhim ekipi", level: 85 }],
    langs: [{ name: "Shqip", level: "Amtare" }, { name: "Anglisht", level: "C1" }, { name: "Italisht", level: "B2" }],
    certs: "Google Ads Search Certification\nMeta Certified Media Buying Professional",
    interests: "Fotografi, Vrapim, Udhëtime",
    results: [{ value: "+40%", label: "shitje online në 2 vite" }, { value: "6", label: "persona në ekip" }, { value: "3", label: "tregje të reja" }],
    projects: [{ name: "Lançimi në Kosovë", desc: "Hapja e tregut të ri me fushatë 3-mujore.", tech: "Meta · Google · Influencer" }],
    avail: { start: "Menjëherë", where: "Tiranë", shifts: "Me kohë të plotë" },
    driving: "B"
  };

  /* Pro: font pairs. Biznes: the team's logo in the corner. Both are kept in the CV's data. */
  var FONTS = {
    modern: { sq: "Moderne", en: "Modern", v: "" },
    klasik: { sq: "Klasike (serif)", en: "Classic (serif)", v: "--display:'Source Serif 4',Georgia,serif;--sans:'Source Serif 4',Georgia,serif" },
    miks: { sq: "Elegante (serif + sans)", en: "Elegant (serif + sans)", v: "--display:'Source Serif 4',Georgia,serif" },
    teknik: { sq: "Teknike (mono)", en: "Technical (mono)", v: "--display:'JetBrains Mono',ui-monospace,monospace" }
  };
  var LOGO_RE = /^(https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/org-logos\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+(\?v=\d+)?|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+)$/;

  window.RZT = {
    fonts: FONTS,
    logoOk: function (u) { return LOGO_RE.test(String(u || "")); },
    list: TEMPLATES,
    labels: L,
    sample: SAMPLE,
    norm: norm,
    esc: esc,
    render: function (id, data, lang, accent) {
      var fn = R[id] || R.modern;
      var l = L[lang] || L.sq;
      var html = fn(norm(data, lang), l);
      var acc = /^#[0-9a-f]{6}$/i.test(accent || "") ? accent : "#D0262E";
      var d = data || {}, f = FONTS[d.font] && FONTS[d.font].v ? FONTS[d.font].v + ";" : "";
      html = html.replace('<div class="cv', '<div style="--acc:' + acc + ";" + f + '" class="cv');
      if (d.orgLogo && LOGO_RE.test(String(d.orgLogoUrl || ""))) {
        html = html.replace(/(<div style="[^"]*" class="cv[^"]*">)/, '$1<img class="cv-org-logo" src="' + esc(d.orgLogoUrl) + '" alt="' + esc(d.orgName || "") + '">');
      }
      return html;
    }
  };
})();
