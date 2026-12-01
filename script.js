// Chargé dans <head> : la classe "js" arrive avant le premier rendu, donc les
// animations d'entrée ne s'appliquent que si ce script tourne (sans JS, tout est visible).
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', function () {
  'use strict';
  var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var main = document.querySelector('main');
  var grid = document.getElementById('grid');
  var feats = document.querySelector('.feats');
  var cards = $('.card', grid);
  var q = document.getElementById('q');
  var count = document.getElementById('count');
  var empty = document.getElementById('empty');
  var snd = document.getElementById('snd');
  var cat = 'all', acc = 'all', gen = 0;
  var total = cards.length - $('.dup', grid).length + $('.card', feats).length; // dups = cartes à la une
  var nFeat = $('.card', feats).length;

  function track(name, props) {
    try { if (window.posthog) window.posthog.capture(name, props); } catch (e) {}
  }

  // ---- Sons 8-bit, synthétisés à la volée (aucun fichier) ----
  var muted = false, ac = null, out = null;
  try { muted = localStorage.getItem('zf-muted') === '1'; } catch (e) {}
  function audio(create) {
    if (muted) return null;
    try {
      if (!ac) {
        if (!create) return null;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        out = ac.createGain();
        out.gain.value = 0.5;
        out.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    } catch (e) { return null; }
  }
  function note(f, at, dur, type, vol, to) {
    var t0 = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function sfx(name) {
    var soft = name === 'tick' || name === 'key';
    if (!audio(!soft)) return; // un survol ne réveille jamais l'audio : seul un clic le fait
    var arp = function (fs, step, d, type, vol) { fs.forEach(function (f, i) { note(f, i * step, d, type, vol); }); };
    switch (name) {
      case 'tick': note(1760, 0, 0.025, 'square', 0.02); break;
      case 'key': note(1200 + Math.random() * 400, 0, 0.02, 'square', 0.015); break;
      case 'press': note(523, 0, 0.05, 'square', 0.06); note(784, 0.05, 0.07, 'square', 0.06); break;
      case 'spin': arp([523, 659, 784, 1047], 0.05, 0.06, 'square', 0.06); break;
      case 'shake': note(147, 0, 0.09, 'sawtooth', 0.06, 110); note(147, 0.1, 0.09, 'sawtooth', 0.05, 110); break;
      case 'blink': note(1319, 0, 0.04, 'triangle', 0.08); note(1319, 0.12, 0.04, 'triangle', 0.08); break;
      case 'dash': note(1400, 0, 0.18, 'square', 0.05, 160); break;
      case 'grow': arp([392, 523, 659], 0.06, 0.07, 'triangle', 0.09); break;
      default: note(330, 0, 0.16, 'square', 0.07, 990);
    }
  }
  function paintSound() {
    snd.setAttribute('aria-pressed', muted ? 'false' : 'true');
    snd.textContent = muted ? 'Son : off' : 'Son : on';
  }
  if (snd) {
    snd.hidden = false;
    paintSound();
    snd.addEventListener('click', function () {
      muted = !muted;
      try { localStorage.setItem('zf-muted', muted ? '1' : '0'); } catch (e) {}
      paintSound();
      sfx('press');
    });
  }

  // ---- Titre : lettres qui tombent une par une ----
  var h1 = document.getElementById('title');
  if (h1) {
    var text = h1.textContent;
    h1.setAttribute('aria-label', text);
    h1.textContent = '';
    var i = 0;
    text.split(' ').forEach(function (word, w) {
      if (w) { h1.appendChild(document.createTextNode(' ')); i++; }
      var wrap = document.createElement('span'); // un mot ne se coupe jamais en deux
      wrap.className = 'word';
      wrap.setAttribute('aria-hidden', 'true');
      Array.prototype.forEach.call(word, function (ch) {
        var s = document.createElement('span');
        s.className = 'ltr';
        s.textContent = ch;
        s.style.setProperty('--i', i++);
        wrap.appendChild(s);
      });
      h1.appendChild(wrap);
    });
  }

  // ---- Entrées en cascade (rejouées à chaque changement de filtre) ----
  function stagger(container, list) {
    list.forEach(function (c, i) { c.style.setProperty('--i', i); });
    container.classList.remove('ga', 'gb');
    void container.offsetWidth;
    container.classList.add(gen % 2 ? 'gb' : 'ga');
  }
  stagger(feats, $('.card', feats));

  // ---- Filtres ----
  function apply(animate) {
    var t = q.value.trim().toLowerCase();
    var filtered = cat !== 'all' || acc !== 'all' || !!t;
    main.classList.toggle('filtered', filtered);
    var shown = [];
    cards.forEach(function (c) {
      var a = c.dataset.acc === 'pub' ? 'pub' : 'priv';
      var ok = (cat === 'all' || c.dataset.cat === cat) && (acc === 'all' || acc === a) &&
        (!t || c.textContent.toLowerCase().indexOf(t) > -1) &&
        (filtered || !c.classList.contains('dup'));
      c.hidden = !ok;
      if (ok) shown.push(c);
    });
    count.textContent = filtered
      ? shown.length + (shown.length > 1 ? ' projets' : ' projet')
      : total + ' projets, dont ' + nFeat + ' à la une';
    empty.hidden = shown.length > 0;
    if (animate) { gen++; grid.classList.remove('first'); stagger(grid, shown); }
  }
  apply(false);
  stagger(grid, cards.filter(function (c) { return !c.hidden; }));

  var tq;
  q.addEventListener('input', function () {
    sfx('key');
    apply(false);
    clearTimeout(tq);
    tq = setTimeout(function () { if (q.value.trim()) track('portfolio_search', { query_length: q.value.trim().length }); }, 1200);
  });
  function group(attr, set) {
    var btns = $('[' + attr + ']');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('press');
        if (b.getAttribute('aria-pressed') === 'true') return;
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        set(b.getAttribute(attr));
        apply(true);
      });
    });
  }
  group('data-f', function (v) { cat = v; });
  group('data-a', function (v) { acc = v; });

  // ---- Clic sur une carte : animation de l'icône, éclat de pixels, son ----
  $('.card').forEach(function (c) {
    var hits = 0;
    c.addEventListener('click', function () {
      hits++;
      c.classList.remove('a1', 'a2');
      c.classList.add(hits % 2 ? 'a1' : 'a2');
      sfx(c.dataset.k);
      if (c.tagName === 'BUTTON') track('private_project_click', { project: c.querySelector('.name').textContent });
    });
  });
  $('.card, .chip, .cta').forEach(function (el) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') sfx('tick'); });
  });
  var cta = document.querySelector('.hero .cta');
  if (cta) cta.addEventListener('click', function () { sfx('jump'); });

  // ---- Analytics : sortie vers GitHub ou vers le site d'un projet ----
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="http"]');
    if (a) track('outbound_click', { destination: a.hostname === 'github.com' ? 'github' : a.hostname, url: a.getAttribute('href') });
  });
});
