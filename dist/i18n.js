// POWDERLINE i18n (2026-12-09): one language module for every screen (app.js, weather, favourites, MY RIDE, ...).
//
// The UI is written in Korean (the source language). Korean mode never changes any text: nothing is translated.
// In another language the Korean text the screens write (DOM text, aria-label / title / placeholder / alt, native
// alert / confirm / prompt, Canvas via PowderlineI18n.tr) is looked up in a phrase dictionary keyed by the Korean
// text itself (gettext style), so existing render code keeps working unchanged. English already in the UI is never
// touched (only text containing Hangul is looked up), and text without a dictionary entry stays as it is.
//
// Dictionaries: dist/i18n/<lang>.js calls PowderlineI18n.addPhrases('<lang>', {'한국어': 'Text'}). Entries with
// {0}, {1} ... are patterns ("결과 {0}건" -> "{0} results"); a captured value with Hangul must itself be in the
// dictionary (e.g. a resort name), otherwise the pattern does not apply. app.js adds its existing ko/en table with
// addTable(I18N). Adding Japanese later = an 'ja' entry in LANGS + dist/i18n/ja.js with the same Korean keys.
(function () {
  'use strict';
  if (window.PowderlineI18n) return;

  const STORAGE_KEY = 'powderline.lang';
  const SOURCE = 'ko';
  // Order = toggle order. The mobile home toggle shows the code of the language it switches to.
  const LANGS = {
    ko: {locale: 'ko-KR', code: 'KO'},
    en: {locale: 'en-US', code: 'EN'}
  };
  const HANGUL = /[가-힣]/;
  const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'CODE', 'PRE']);
  // Not translated: admin screens (kept Korean by decision), explicit opt-outs and editable user text.
  const SKIP_SELECTOR = [
    '[data-i18n-skip]', '[contenteditable="true"]',
    '#adminPanel', '#adminRegionMapPicker', '[id^="mobileAdmin"]', '#pcAdminModal', '#kickModal', '#adminToast'
  ].join(',');
  // Inline rules applied before the lookup (dates written by the screens).
  const WEEKDAYS = {'일': 'Sun', '월': 'Mon', '화': 'Tue', '수': 'Wed', '목': 'Thu', '금': 'Fri', '토': 'Sat'};
  const INLINE = {
    en: [
      [/\((일|월|화|수|목|금|토)\)/g, (_, d) => `(${WEEKDAYS[d]})`],
      [/(\d{4})\. ?(\d{1,2})\. ?(\d{1,2})\.? ?(오전|오후) ?(\d{1,2}):(\d{2})/g,
        (_, y, mo, d, ap, h, mi) => `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')} ${h}:${mi} ${ap === '오전' ? 'AM' : 'PM'}`],
      [/(오전|오후) ?(\d{1,2}):(\d{2})/g, (_, ap, h, mi) => `${h}:${mi} ${ap === '오전' ? 'AM' : 'PM'}`]
    ]
  };

  const phrases = {};  // lang -> Map(normalised Korean -> text); '@context:한국어' keys = context-only wording
  const patterns = {}; // lang -> [{re, out}]
  const templates = {}; // lang -> Map('결과 {0}건' -> '{0} results') for format()
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  let lang = SOURCE;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGS[saved]) lang = saved;
  } catch (_) { /* storage unavailable: Korean */ }

  function addPhrase(l, ko, text) {
    if (typeof ko !== 'string' || typeof text !== 'string' || !HANGUL.test(ko)) return;
    const key = norm(ko);
    if (!key || text === '-') return;
    if (key.startsWith('@')) { (phrases[l] = phrases[l] || new Map()).set(key, text); return; }
    if (/\{\d\}/.test(key)) {
      const order = [];
      const re = new RegExp('^' + escapeRe(key).replace(/\\\{(\d)\\\}/g, (_, i) => { order.push(Number(i)); return '(.+?)'; }) + '$');
      (patterns[l] = patterns[l] || []).push({re, order, out: text});
      (templates[l] = templates[l] || new Map()).set(key, text);
    } else {
      (phrases[l] = phrases[l] || new Map()).set(key, text);
    }
  }

  function addPhrases(l, dict) {
    if (!dict) return;
    for (const [ko, text] of Object.entries(dict)) addPhrase(l, ko, text);
    if (l === lang && lang !== SOURCE && document.documentElement) translateTree(document.documentElement);
  }

  // app.js I18N = {ko: {key: '한국어'}, en: {key: 'English'}}: every string pair becomes a phrase.
  function addTable(table) {
    if (!table || !table[SOURCE]) return;
    for (const l of Object.keys(table)) {
      if (l === SOURCE) continue;
      // The reviewed dictionary (i18n/<lang>.js) wins; the table fills in what it does not have.
      for (const [key, ko] of Object.entries(table[SOURCE])) {
        if (typeof ko === 'string' && !phrases[l]?.has(norm(ko)) && !templates[l]?.has(norm(ko))) addPhrase(l, ko, table[l]?.[key]);
      }
    }
    if (lang !== SOURCE && document.documentElement) translateTree(document.documentElement);
  }

  function lookup(key, l, depth) {
    const exact = phrases[l]?.get(key);
    if (exact != null) return exact;
    if (depth > 2) return null;
    for (const p of patterns[l] || []) {
      const m = p.re.exec(key);
      if (!m) continue;
      const values = [];
      let ok = true;
      p.order.forEach((index, k) => {
        const v = m[k + 1];
        if (!HANGUL.test(v)) { values[index] = v; return; }
        const t = lookup(norm(v), l, depth + 1) ?? applyInline(v, l);
        if (t == null || HANGUL.test(t)) ok = false; else values[index] = t;
      });
      if (ok) return p.out.replace(/\{(\d)\}/g, (_, i) => values[Number(i)] ?? '');
    }
    return null;
  }

  function applyInline(text, l) {
    let out = text;
    for (const [re, fn] of INLINE[l] || []) out = out.replace(re, fn);
    return out === text ? null : out;
  }

  // Translate one string into the current (or given) language; returns the input when there is no translation.
  function tr(text, l = lang) {
    if (l === SOURCE || typeof text !== 'string' || !HANGUL.test(text)) return text;
    const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
    const key = norm(text);
    let out = lookup(key, l, 0);
    if (out == null) {
      const inline = applyInline(key, l);
      if (inline != null) out = HANGUL.test(inline) ? (lookup(inline, l, 0) ?? inline) : inline;
    }
    if (out == null && key.includes(' · ')) {
      // "A · B" status lines built from separate pieces: translate each piece, only if every piece is known.
      const parts = key.split(' · ').map(part => (HANGUL.test(part) ? (lookup(part, l, 0) ?? applyInline(part, l)) : part));
      if (parts.every(part => part != null && !HANGUL.test(part))) out = parts.join(' · ');
    }
    return out == null ? text : lead + out + trail;
  }

  // Render code with values: the Korean template is the key, values stay apart (numbers, names already translated
  // by the caller with tr). format('총 {0}회', 12) -> '총 12회' in Korean, '12 Runs' in English.
  function format(ko, ...args) {
    const key = norm(ko);
    const tmpl = lang === SOURCE ? ko : (templates[lang]?.get(key) ?? phrases[lang]?.get(key) ?? ko);
    return tmpl.replace(/\{(\d)\}/g, (_, i) => (args[Number(i)] ?? ''));
  }

  // Wording for one place only (e.g. 'short' labels in narrow stat cells): '@short:활주 거리' -> 'Run Dist.';
  // falls back to the normal translation.
  function trIn(context, text) {
    if (lang === SOURCE || typeof text !== 'string') return text;
    return phrases[lang]?.get(`@${context}:${norm(text)}`) ?? tr(text);
  }

  // ---- DOM ---------------------------------------------------------------------------------------------------
  const original = new WeakMap(); // Text -> Korean it replaced
  const written = new WeakMap();  // Text -> text this module wrote (to ignore our own mutations)
  const originalAttr = new WeakMap(); // Element -> {attr: Korean}
  const writtenAttr = new WeakMap();  // Element -> {attr: text written}

  const skipped = el => !el || SKIP_TAGS.has(el.tagName) || !!el.closest?.(SKIP_SELECTOR);

  function translateText(node) {
    const value = node.data;
    if (written.get(node) === value) return;
    if (!HANGUL.test(value)) { original.delete(node); return; }
    if (skipped(node.parentElement)) return;
    const out = tr(value);
    if (out === value) { original.delete(node); return; }
    original.set(node, value);
    written.set(node, out);
    node.data = out;
  }

  function translateAttr(el, attr) {
    const value = el.getAttribute(attr);
    if (value == null) return;
    const mine = writtenAttr.get(el);
    if (mine && mine[attr] === value) return;
    const orig = originalAttr.get(el) || {};
    if (!HANGUL.test(value)) { delete orig[attr]; return; }
    if (skipped(el)) return;
    const out = tr(value);
    if (out === value) { delete orig[attr]; return; }
    orig[attr] = value; originalAttr.set(el, orig);
    const w = mine || {}; w[attr] = out; writtenAttr.set(el, w);
    el.setAttribute(attr, out);
  }

  function translateTree(root) {
    if (lang === SOURCE || !root) return;
    if (root.nodeType === 3) { translateText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    const el = root.nodeType === 9 ? root.documentElement : root;
    if (!el || skipped(el)) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (HANGUL.test(n.data)) translateText(n);
    const sel = ATTRS.map(a => `[${a}]`).join(',');
    for (const a of ATTRS) if (el.hasAttribute?.(a)) translateAttr(el, a);
    for (const child of el.querySelectorAll(sel)) for (const a of ATTRS) if (child.hasAttribute(a)) translateAttr(child, a);
  }

  function restoreTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const orig = original.get(n);
      if (orig != null && written.get(n) === n.data) n.data = orig;
      original.delete(n); written.delete(n);
    }
    for (const el of root.querySelectorAll(ATTRS.map(a => `[${a}]`).join(','))) {
      const orig = originalAttr.get(el);
      if (!orig) continue;
      const mine = writtenAttr.get(el) || {};
      for (const [a, v] of Object.entries(orig)) if (el.getAttribute(a) === mine[a]) el.setAttribute(a, v);
      originalAttr.delete(el); writtenAttr.delete(el);
    }
  }

  const observer = new MutationObserver(records => {
    if (lang === SOURCE) return;
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(translateTree);
      else if (r.type === 'characterData') translateText(r.target);
      else if (r.type === 'attributes') translateAttr(r.target, r.attributeName);
    }
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS
  });

  // Native dialogs used by the screens (alert / confirm / prompt message only; a prompt's default value is user text).
  for (const name of ['alert', 'confirm', 'prompt']) {
    const native = window[name];
    if (typeof native !== 'function') continue;
    window[name] = function (message, ...rest) { return native.call(window, typeof message === 'string' ? tr(message) : message, ...rest); };
  }

  // ---- language switch ---------------------------------------------------------------------------------------
  const listeners = new Set();
  const codes = Object.keys(LANGS);

  function updateToggles() {
    const next = codes[(codes.indexOf(lang) + 1) % codes.length];
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      btn.textContent = LANGS[next].code;
      btn.setAttribute('aria-label', `Language: ${LANGS[next].code}`);
      btn.dataset.lang = lang;
    });
  }

  function setLang(next) {
    next = LANGS[next] ? next : SOURCE;
    if (next === lang) { updateToggles(); return lang; }
    const root = document.documentElement;
    if (lang !== SOURCE) restoreTree(root);
    lang = next;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (_) { /* not saved */ }
    root.lang = lang;
    if (lang !== SOURCE) translateTree(root);
    updateToggles();
    for (const fn of listeners) { try { fn(lang); } catch (e) { console.warn('i18n listener failed', e); } }
    window.dispatchEvent(new CustomEvent('powderline:languagechange', {detail: {lang}}));
    return lang;
  }

  function toggle() { return setLang(codes[(codes.indexOf(lang) + 1) % codes.length]); }

  function onReady() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      btn.setAttribute('data-i18n-skip', '');
      btn.addEventListener('click', event => { event.preventDefault(); toggle(); });
    });
    updateToggles();
    if (lang !== SOURCE) translateTree(document.documentElement);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady, {once: true});
  else onReady();

  window.PowderlineI18n = Object.freeze({
    get lang() { return lang; },
    languages: codes,
    source: SOURCE,
    locale: (l = lang) => LANGS[l]?.locale || LANGS[SOURCE].locale,
    setLang,
    toggle,
    tr,
    trIn,
    format,
    addPhrases,
    addTable,
    translate: root => translateTree(root || document.documentElement),
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  });
})();
