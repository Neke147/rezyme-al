/* Rezyme.al language switch: Albanian (default) and English.
   Albanian text is in the HTML; English lives in data-en attributes. */
(function () {
  var KEY = 'rezyme-lang';
  function get() { try { return localStorage.getItem(KEY) || 'sq'; } catch (e) { return 'sq'; } }
  function save(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }
  function apply(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-en]').forEach(function (el) {
      if (!el.hasAttribute('data-sq')) el.setAttribute('data-sq', el.textContent);
      el.textContent = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-sq');
    });
    document.querySelectorAll('[data-en-ph]').forEach(function (el) {
      if (!el.hasAttribute('data-sq-ph')) el.setAttribute('data-sq-ph', el.getAttribute('placeholder') || '');
      el.setAttribute('placeholder', lang === 'en' ? el.getAttribute('data-en-ph') : el.getAttribute('data-sq-ph'));
    });
    document.querySelectorAll('[data-en-value]').forEach(function (el) {
      if (!el.hasAttribute('data-sq-value')) el.setAttribute('data-sq-value', el.value);
      el.value = lang === 'en' ? el.getAttribute('data-en-value') : el.getAttribute('data-sq-value');
    });
    var t = document.querySelector('title');
    if (t && t.getAttribute('data-en')) document.title = lang === 'en' ? t.getAttribute('data-en') : t.getAttribute('data-sq');
    document.querySelectorAll('.rz-lang button').forEach(function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.rz-lang button');
    if (!b) return;
    e.preventDefault();
    var l = b.getAttribute('data-lang'); save(l); apply(l);
    try { document.dispatchEvent(new CustomEvent('rz:lang', { detail: l })); } catch (err) {}
  });
  function init() { apply(get()); }
  window.rzLang = { get: get, refresh: function () { apply(get()); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
