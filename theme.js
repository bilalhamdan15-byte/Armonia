/* ===== Bascule de thème Armonia (partagée entre toutes les pages) ===== */
(function () {
  // le thème est déjà posé tôt par le script inline du <head> ; ici on gère le bouton
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  }
  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('armonia_theme', theme); } catch (e) {}
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  function makeButton() {
    if (document.getElementById('theme-toggle')) return;
    var b = document.createElement('button');
    b.id = 'theme-toggle';
    b.type = 'button';
    b.title = 'Basculer clair / sombre';
    b.setAttribute('aria-label', 'Basculer le thème clair ou sombre');
    b.textContent = currentTheme() === 'dark' ? '☀️' : '🌙';
    b.addEventListener('click', function () {
      apply(currentTheme() === 'dark' ? 'light' : 'dark');
    });
    document.body.appendChild(b);
  }
  if (document.body) makeButton();
  else document.addEventListener('DOMContentLoaded', makeButton);
})();

/* ===== Garde-fou de lisibilité : corrige tout texte trop peu contrasté ===== */
(function () {
  var LIGHT = 'rgb(244, 232, 208)', DARK = 'rgb(42, 28, 16)';
  function parse(s) {
    var m = s.match(/(rgba?|color)\(([^)]+)\)/); if (!m) return null;
    var p = m[2].replace('srgb', '').split(/[ ,\/]+/).filter(Boolean).map(Number);
    var k = m[1] === 'color' ? 255 : 1;
    return [p[0] * k, p[1] * k, p[2] * k, p.length > 3 ? p[3] : 1];
  }
  function over(t, b) { var a = t[3]; return [0, 1, 2].map(function (i) { return t[i] * a + b[i] * (1 - a); }).concat(1); }
  function lum(c) {
    var v = [0, 1, 2].map(function (i) { var x = c[i] / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function backgrounds(el) {
    var layers = [];
    for (var e = el; e; e = e.parentElement) {
      var cs = getComputedStyle(e), img = cs.backgroundImage;
      if (img && img.indexOf('gradient') >= 0) {
        var cols = (img.match(/(rgba?|color)\([^)]+\)/g) || []).map(parse);
        if (cols.length) { layers.push(cols); if (cols.every(function (c) { return c[3] >= 0.99; })) break; }
      }
      var c = parse(cs.backgroundColor);
      if (c && c[3] > 0) { layers.push([c]); if (c[3] >= 0.99) break; }
    }
    var base = [[255, 255, 255, 1]];
    for (var i = layers.length - 1; i >= 0; i--) {
      var next = [];
      layers[i].forEach(function (t) { base.forEach(function (b) { next.push(over(t, b)); }); });
      base = next.slice(0, 8);
    }
    return base;
  }
  function worst(fg, bgs) { return Math.min.apply(null, bgs.map(function (bg) { return ratio(over(fg, bg), bg); })); }
  var fixed = [];
  function restore() {
    fixed.forEach(function (f) { f[0].style.color = f[1]; });
    fixed = [];
  }
  function check() {
    restore();
    var todo = [];
    document.querySelectorAll('body *').forEach(function (el) {
      if (el.closest('svg,script,style,noscript,#theme-toggle')) return;
      var own = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || Array.prototype.some.call(el.childNodes, function (n) {
        return n.nodeType === 3 && /[A-Za-zÀ-ÿ0-9+]/.test(n.textContent);
      });
      if (!own) return;
      var cs = getComputedStyle(el);
      if (cs.webkitBackgroundClip === 'text') return;
      var fg = parse(cs.color); if (!fg) return;
      var bgs = backgrounds(el);
      if (worst(fg, bgs) >= 3.2) return;
      var l = worst(parse(LIGHT), bgs), d = worst(parse(DARK), bgs);
      todo.push([el, l > d ? LIGHT : DARK]);
    });
    todo.forEach(function (t) {
      fixed.push([t[0], t[0].style.color]);
      t[0].style.color = t[1];
    });
  }
  var timer;
  function later(ms) { clearTimeout(timer); timer = setTimeout(check, ms); }
  function start() {
    later(60);
    new MutationObserver(function () { later(500); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    new MutationObserver(function () { later(500); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('beforeprint', restore);
  window.addEventListener('afterprint', check);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
