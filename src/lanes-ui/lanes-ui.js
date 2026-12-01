/* Lanes UI 1.22, the design system of this page by Simon Höher. Copy for this repository, with the page kinds it does not use and the code comments removed. MIT licence, see LICENSE. */
(function (G) {
  'use strict';
  var VERSION = '1.22';
  var SVGNS = 'http://www.w3.org/2000/svg';

  
  function setA(el, a, svg) {
    if (!a) return;
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v == null || v === false) return;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (p) { if (p.indexOf('--') === 0) el.style.setProperty(p, v[p]); else el.style[p] = v[p]; });
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value' && !svg) el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
  }
  function kids(el, c) {
    if (c == null || c === false || c === '') return;
    if (Array.isArray(c)) { c.forEach(function (x) { kids(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function h(tag, a, c) { var el = document.createElement(tag); setA(el, a); kids(el, c); return el; }
  function sv(tag, a, c) { var el = document.createElementNS(SVGNS, tag); setA(el, a, true); kids(el, c); return el; }
  function fill(el, c) { while (el.firstChild) el.removeChild(el.firstChild); kids(el, c); return el; }
  function cx() { return Array.prototype.slice.call(arguments).filter(Boolean).join(' '); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  
  var WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  function word(n) { return WORDS[n] || String(n); }
  function Word(n) { var w = word(n); return w.charAt(0).toUpperCase() + w.slice(1); }
  function mins(m) { m = Math.round(m); if (m < 60) return m + ' min'; var hh = Math.floor(m / 60), mm = m % 60; return hh + ' h' + (mm ? ' ' + mm : ''); }
  function hrs(x) { var w = Math.floor(x), f = Math.round((x - w) * 100) / 100; return (w || (f ? '' : '0')) + (f === 0.5 ? '½' : f === 0.25 ? '¼' : f === 0.75 ? '¾' : f ? String(f).slice(1) : ''); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function short(s, n) { n = n || 34; return s.length > n ? s.slice(0, n - 2).replace(/\s+\S*$/, '') + '…' : s; }
  function plural(n, one, many) { return n === 1 ? one : many; }

  
  var A = null;          // { root, wrap, toast, data, kind, S, undo, key }
  var KINDS = {};
  var REDUCED = !!(G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var ARRIVE = 1400;     // ms after mount in which a redraw carries the arrival on instead of restarting it

  function inLanes() { return !!(G.lanes && typeof G.lanes.draft === 'function'); }
  function hasState() { return !!(G.lanes && G.lanes.state && typeof G.lanes.state.get === 'function'); }
  var LSKEY = 'lanes-ui:' + (G.location ? G.location.pathname : '');

  function readAll() {
    if (hasState()) return G.lanes.state.get().then(function (v) { return v && typeof v === 'object' ? v : {}; }, function () { return {}; });
    var v = {};
    try { v = JSON.parse(G.localStorage.getItem(LSKEY) || '{}') || {}; } catch (e) { v = {}; }
    return Promise.resolve(v);
  }
  var ALL = {};
  
  var TKEY = 'lanes-ui:theme';
  function lsTheme() { try { return G.localStorage.getItem(TKEY) || ''; } catch (e) { return ''; } }
  function curTheme() { return ALL.__theme || lsTheme() || 'auto'; }
  function applyTheme(t) { var r = document.documentElement; if (!t || t === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', t); }
  function setTheme(t) { ALL.__theme = t; applyTheme(t); try { G.localStorage.setItem(TKEY, t); } catch (e) { } save(); if (A) render(false, true); }
  var saveTimer = null;
  function save() {
    if (!A) return;
    ALL[A.key] = A.S;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (hasState()) { try { G.lanes.state.set(ALL); } catch (e) { } }
      else { try { G.localStorage.setItem(LSKEY, JSON.stringify(ALL)); } catch (e) { } }
    }, 150);
  }

  function mount(root, data, opts) {
    opts = opts || {};
    var kind = KINDS[data && data.kind];
    if (!kind) { fill(root, h('p', { class: 'ln-lead', text: 'This page asks for a kind Lanes UI does not know: ' + (data && data.kind) + '.' })); return; }
    root.classList.add('ln-page');
    if (opts.showGrid) root.classList.add('ln-show-grid'); else root.classList.remove('ln-show-grid');
    var wrap = h('div', { class: 'ln-wrap' });
    var toastEl = h('div', { class: 'ln-toast', role: 'status', 'aria-live': 'polite' });
    fill(root, [wrap, toastEl]);
    var key = opts.key || data.kind;
    A = { root: root, wrap: wrap, toast: toastEl, data: data, kind: kind, key: key, undo: [], touched: false, born: opts.still ? 0 : Date.now() };
    if (kind.prep) kind.prep(data);
    A.S = Object.assign(kind.fresh(data), ALL[key] || {});
    applyTheme(curTheme());
    render(false);
    if (!opts.noStore) readAll().then(function (all) {
      ALL = Object.assign({}, all, ALL);
      if (all.__theme) { applyTheme(all.__theme); if (A && A.key === key) render(false, true); }
      if (A && A.key === key && !A.touched && all[key]) { A.S = Object.assign(kind.fresh(data), all[key]); render(false, true); }
    });
    return A;
  }

  
  function render(animate, quiet) {
    if (!A) return;
    var age = Date.now() - A.born, arriving = age < ARRIVE;
    var before = quiet ? (arriving ? blank() : null) : capture(A.wrap);
    if (before && arriving) { before.tw = {}; before.roll = {}; }   // while the page arrives, tracks keep filling and nothing rolls
    var go = function () {
      var y = G.scrollY;
      var node = A.kind.render(A);
      fill(A.wrap, node);
      if (G.scrollY !== y) G.scrollTo(0, y);
    };
    if (animate) flip(A.wrap, go); else go();
    arrive(A.wrap, arriving, age);
    if (before) settle(A.wrap, before);
    land(A.wrap, A.just); A.just = null;
    if (A.kind.after) A.kind.after(A);
  }
  function snap() { if (!A) return; A.touched = true; A.undo.push(JSON.stringify(A.S)); if (A.undo.length > 80) A.undo.shift(); }
  function undo() {
    if (!A || !A.undo.length) { toast('Nothing to undo'); return; }
    A.S = JSON.parse(A.undo.pop()); save(); render(true); toast('Undone');
  }
  
  function commit(msg, just) { A.just = just ? [].concat(just) : null; save(); render(true); if (msg) toast(msg, true); }
  function select(field, id) { if (!A) return; A.S[field] = id; save(); render(true); }
  
  function replay() { if (!A) return; A.born = Date.now(); render(false, true); }

  
  var tt = null;
  function toast(msg, withUndo) {
    if (!A) return;
    var was = A.toast.classList.contains('on');
    fill(A.toast, [h('span', { text: msg }), withUndo ? h('button', { type: 'button', text: 'Undo', onclick: undo }) : null]);
    A.toast.classList.remove('ln-again');
    if (was && !REDUCED) { void A.toast.offsetWidth; A.toast.classList.add('ln-again'); }
    A.toast.classList.add('on');
    clearTimeout(tt); tt = setTimeout(function () { A && A.toast.classList.remove('on'); }, 2800);
  }

  
  function flip(root, fn) {
    var before = {};
    $$('[data-k]', root).forEach(function (e) { before[e.getAttribute('data-k')] = e.getBoundingClientRect(); });
    fn();
    if (REDUCED || !Element.prototype.animate) return;
    $$('[data-k]', root).forEach(function (e) {
      var b = before[e.getAttribute('data-k')]; if (!b) return;
      var a = e.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }

  
  function blank() { return { roll: {}, tw: {}, sel: {} }; }
  function capture(root) {
    var c = { roll: {}, tw: {}, sel: {} };
    $$('[data-rk]', root).forEach(function (e) { c.roll[e.getAttribute('data-rk')] = e.textContent; });
    $$('[data-tw]', root).forEach(function (e) { c.tw[e.getAttribute('data-tw')] = [e.style.left, e.style.width]; });
    $$('.is-sel[data-k]', root).forEach(function (e) { c.sel[e.getAttribute('data-k')] = 1; });
    return c;
  }
  function num(t) { var m = String(t).replace('½', '.5').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; }
  function settle(root, c) {
    $$('.is-sel[data-k]', root).forEach(function (e) { if (c.sel[e.getAttribute('data-k')]) e.classList.add('ln-still'); });
    if (REDUCED) return;
    $$('[data-rk]', root).forEach(function (e) {
      var was = c.roll[e.getAttribute('data-rk')];
      if (was == null || was === e.textContent) return;
      var a = num(was), b = num(e.textContent);
      e.classList.add('ln-rolled', a != null && b != null && b < a ? 'down' : 'up');
    });
    $$('[data-tw]', root).forEach(function (e) {
      var was = c.tw[e.getAttribute('data-tw')], to = [e.style.left, e.style.width];
      if (was && was[0] === to[0] && was[1] === to[1]) return;
      e.style.transition = 'none';
      e.style.left = was ? was[0] : to[0]; e.style.width = was ? was[1] : '0%';
      void e.offsetWidth;
      e.style.transition = '';
      e.style.left = to[0]; e.style.width = to[1];
    });
  }
  function land(root, keys) {
    if (!keys || REDUCED) return;
    keys.forEach(function (k, i) {
      $$('[data-k="' + k + '"]', root).forEach(function (e) { e.classList.add('ln-just'); e.style.setProperty('--j', Math.min(i, 14)); });
    });
  }
  function arrive(wrap, on, age) {
    var go = !!on && !REDUCED;
    wrap.classList.toggle('ln-arrive', go);
    if (!go) return;
    wrap.style.setProperty('--ln-at', Math.round(age || 0) + 'ms');
    var i = 0;
    Array.prototype.forEach.call(wrap.children, function (ch) {
      if (ch.classList.contains('ln-head')) Array.prototype.forEach.call(ch.children, function (x) { x.style.setProperty('--i', Math.min(i++, 9)); });
      else ch.style.setProperty('--i', Math.min(i++, 9));
    });
  }

  
  function dragOn(el, box, onMove, onEnd) {
    el.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      ev.preventDefault();
      try { el.setPointerCapture(ev.pointerId); } catch (e) { }
      var r = box.getBoundingClientRect(), moved = false, sx = ev.clientX, sy = ev.clientY, snapped = false;
      function mv(e) {
        if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 4) return;
        if (!snapped) { snap(); snapped = true; }
        moved = true; el.classList.add('dragging');
        onMove(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1));
      }
      function up() { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.classList.remove('dragging'); onEnd(moved); }
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  
  var DRAFT_MAX = 2000;
  function sendLabel() { return inLanes() ? 'Send to thread' : 'Copy for thread'; }
  function handBack() {
    if (!A || !A.kind.back) return;
    var b = A.data.back || {}, text = A.kind.back(A), label = b.label || A.data.name || A.data.kind;
    if (inLanes()) {
      
      if (text.length > DRAFT_MAX) {
        var path = ((G.location && G.location.pathname) || '').replace(/^\//, '');
        var tail = '\n\n[Cut at 2,000 characters. The full answers are in .lanes/artifact-state/' + path + '.json]';
        text = text.slice(0, DRAFT_MAX - tail.length) + tail;
      }
      var ok = false;
      try { ok = G.lanes.draft(label, text) !== false; } catch (e) { ok = false; }
      if (ok) { sent('Sent'); toast('In the thread’s composer. Send it when ready.'); return; }
    }
    copyText(text);
  }
  
  var sentT = null;
  function sent(word) {
    var bs = A && $$('.ln-back .ln-btn', A.wrap), btn = bs && bs[bs.length - 1];
    if (!btn) return;
    var sp = btn.querySelector('span'), was = sp ? sp.textContent : '';
    btn.style.minWidth = btn.getBoundingClientRect().width + 'px';
    btn.classList.remove('ln-sent'); void btn.offsetWidth; btn.classList.add('ln-sent');
    if (sp) sp.textContent = '✓ ' + word;
    clearTimeout(sentT);
    sentT = setTimeout(function () { btn.classList.remove('ln-sent'); if (sp) sp.textContent = was; btn.style.minWidth = ''; }, 1800);
  }
  function copyText(text) {
    function fallback() {
      var ta = h('textarea', { style: { position: 'fixed', opacity: '0', top: '0', left: '0' } });
      ta.value = text; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      ta.remove();
      if (ok) sent('Copied');
      toast(ok ? 'Copied. Paste it into the thread.' : 'Could not copy here. Open this page in Lanes to hand it back.');
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { sent('Copied'); toast('Copied. Paste it into the thread.'); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }

  
  document.addEventListener('keydown', function (e) {
    if (!A || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
      if (e.key === 'Escape') t.blur();
      return;
    }
    if (!A.root.isConnected) return;
    var k = e.key, done = false;
    if (A.kind.keys) done = A.kind.keys(A, e);
    if (!done && A.kind.step) {
      if (k === 'j' || (k === 'ArrowDown' && !A.kind.arrows)) { A.kind.step(A, 1); done = true; }
      else if (k === 'k' || (k === 'ArrowUp' && !A.kind.arrows)) { A.kind.step(A, -1); done = true; }
    }
    if (!done && (k === 'z' || k === 'Z' || k === 'u')) { undo(); done = true; }
    if (done) e.preventDefault();
  });
  function scrollSel() {
    var el = A && A.wrap.querySelector('.is-sel');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
  }
  function stepIn(field, ids, dir) {
    var i = ids.indexOf(A.S[field]);
    A.S[field] = ids[clamp(i + dir, 0, ids.length - 1)] || ids[0];
    save(); render(true); scrollSel();
  }

  
  var ui = {};
  ui.dot = function (v) { return h('i', { class: 'ln-dot ' + v }); };
  ui.pair = function () { return h('b', { class: 'ln-pair' }, [ui.dot('cl'), ui.dot('you')]); };
  ui.led = function (v) { return h('i', { class: cx('ln-led', v) }); };
  ui.tag = function (text, v) { return h('span', { class: cx('ln-tag', v), text: text }); };
  ui.kbd = function (text) { return h('kbd', { class: 'ln-kbd', text: text }); };
  
  ui.mast = function (cells) {
    return h('div', { class: 'ln-mast' }, cells.filter(Boolean).map(function (c) {
      return h('span', { class: cx(c.end && 'end', c.opt && 'ln-wide') }, [c.mark ? ui.pair() : null, c.led ? ui.led(c.led) : null, c.l ? h('span', { text: c.l }) : null, c.v != null ? (c.href ? h('a', { href: c.href, text: String(c.v) }) : h('b', { text: String(c.v) })) : null]);
    }).concat([ui.theme()]));
  };
  
  ui.theme = function () {
    var t = curTheme();
    return h('span', { class: 'end ln-theme', role: 'group', 'aria-label': 'Colour' }, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(function (x) {
      return h('button', { type: 'button', class: x[0] === t ? 'on' : null, 'aria-pressed': x[0] === t ? 'true' : 'false', onclick: function (e) { e.stopPropagation(); setTheme(x[0]); } }, x[1]);
    }));
  };
  
  ui.head = function (o) { return h('header', { class: 'ln-head' }, [o.mast, o.title != null ? ui.title(o.title) : null, o.lead, o.legend]); };
  ui.title = function (text) { return h('h1', { class: 'ln-title', 'data-t': text }, h('span', { text: text })); };
  
  ui.lead = function (segs, onGo) {
    var out = [], vi = 0;
    (function walk(a) {
      a.forEach(function (s) {
        if (s == null || s === false || s === '') return;
        if (Array.isArray(s)) return walk(s);
        if (typeof s === 'string') return out.push(s);
        if (s.href) return out.push(h('span', { class: cx('ln-v', s.v), 'data-rk': 'v' + (vi++) }, h('a', { href: s.href, text: s.n })));
        out.push(h('span', { class: cx('ln-v', s.v, s.go && onGo && 'go'), 'data-rk': 'v' + (vi++), text: s.n, onclick: s.go && onGo ? function () { onGo(s.go); } : null }));
      });
    })(segs);
    return h('p', { class: 'ln-lead' }, out);
  };
  
  ui.legend = function (items) {
    return h('div', { class: 'ln-legend' }, (items || [['cl', 'Claude proposes'], ['you', 'You decide'], ['both', 'Agreed']]).map(function (it) {
      return h('span', {}, [it[0] === 'both' ? ui.pair() : ui.dot(it[0]), it[1]]);
    }));
  };
  
  ui.sec = function (o, body) {
    return h('section', { class: cx('ln-sec', o.cls) }, [h('div', { class: 'ln-sh' }, [o.no != null ? h('span', { class: 'no', text: typeof o.no === 'number' ? pad(o.no) : o.no }) : null, h('h2', { text: o.title }), o.aside ? h('span', { class: 'aside', 'data-rk': 'aside:' + o.title }, o.aside) : null]), body]);
  };
  
  ui.panel = function (o, body) {
    return h('div', { class: cx('ln-panel', o.cls), 'data-k': o.k || null }, [o.head ? h('div', { class: 'ln-ph' }, [h('span', {}, o.head[0]), o.head[1] ? h('span', {}, o.head[1]) : null]) : null, h('div', { class: 'ln-pb' }, body)]);
  };
  
  ui.stat = function (o) { var rk = o.rk || o.k || (typeof o.l === 'string' ? 'stat:' + o.l : null); return h('div', { class: cx('ln-stat', o.cls), 'data-k': o.k || null }, [h('div', { class: 'n', 'data-rk': rk }, o.n), h('div', { class: 'l' }, o.l), o.s ? h('div', { class: 's', 'data-rk': rk ? rk + ':s' : null }, o.s) : null]); };
  ui.ratio = function (you, cl) { return h('span', { class: 'ln-ratio' }, [h('span', { class: 'you', text: String(you) }), h('span', { class: 'sep', text: '/' }), h('span', { class: 'cl', text: String(cl) })]); };
  
  ui.meter = function (n, fn) { var cells = []; for (var i = 0; i < n; i++) cells.push(h('i', { class: fn ? fn(i) || null : null, style: { '--c': i } })); return h('div', { class: 'ln-meter', style: { '--n': n } }, cells); };
  
  ui.level = function (v, cls, n) { n = n || 20; var on = Math.round(clamp(v, 0, 100) / 100 * n); return ui.meter(n, function (i) { return i < on ? cls : ''; }); };
  
  ui.load = function (o) {
    var on = o.on || 0, all = Math.max(o.cl || 0, on), lim = o.limit || all || 1, mx = Math.max(lim, all) || 1;
    var pc = function (x) { return (x / mx * 100) + '%'; };
    return h('div', { class: 'ln-load', role: 'img', 'aria-label': (o.label || '') }, [
      h('i', { class: 'on', 'data-tw': 'load:on', style: { left: '0%', width: pc(Math.min(on, lim)) } }),
      all > on ? h('i', { class: 'cl', 'data-tw': 'load:cl', style: { left: pc(Math.min(on, lim)), width: pc(Math.max(0, Math.min(all, lim) - Math.min(on, lim))) } }) : null,
      all > lim ? h('i', { class: 'over', 'data-tw': 'load:over', style: { left: pc(lim), width: pc(all - lim) } }) : null]);
  };
  
  ui.gauge = function (label, meter, value, rk) { return h('div', { class: 'ln-gauge' }, [h('span', { class: 'l', text: label }), meter, h('span', { class: 'v', 'data-rk': rk || null, text: String(value) })]); };
  
  ui.bar = function (o) {
    var mx = o.max || Math.max(o.plan, o.act) || 1, pl = o.plan / mx * 100, ac = o.act / mx * 100;
    return h('div', { class: 'ln-bar' }, [h('i', { class: 'plan', style: { width: pl + '%' } }), h('i', { class: 'act', style: { width: Math.min(ac, pl) + '%' } }), ac > pl ? h('i', { class: 'over', style: { left: pl + '%', width: (ac - pl) + '%' } }) : null]);
  };
  
  ui.slots = function (o) {
    return h('div', { class: 'ln-slots', style: { '--n': o.opts.length } }, o.opts.map(function (b, i) {
      var isCl = o.cl === b.k, isYou = o.you === b.k;
      return h('button', { type: 'button', class: cx('ln-slot', isCl && 'c', isYou && 'y'), 'aria-label': b.label + (isCl ? ', Claude’s call' : '') + (isYou ? ', your choice' : ''), 'aria-pressed': isYou ? 'true' : 'false', onclick: function (e) { e.stopPropagation(); o.onPick(b.k); } },
        [isCl ? ui.dot('cl') : null, isYou ? ui.dot('you') : null, h('i', { class: 'ghost' }), o.keys !== false ? h('span', { class: 'k', text: String(i + 1) }) : null]);
    }));
  };
  
  ui.opts = function (o) {
    return h('div', { class: 'ln-opts' }, o.opts.map(function (x, i) {
      var isCl = o.cl === x.k, isYou = o.you === x.k;
      return h('button', { type: 'button', class: cx('ln-opt', isCl && 'c', isYou && 'on'), 'aria-pressed': isYou ? 'true' : 'false', onclick: function (e) { e.stopPropagation(); o.onPick(x.k); } }, [
        h('span', { class: 'mk' }, [isCl ? ui.dot('cl') : null, isYou ? ui.dot('you') : null]),
        h('span', { text: x.t }),
        isCl ? h('span', { class: 'by', text: 'Claude' }) : (o.keys !== false ? h('span', { class: 'kk', text: String(i + 1) }) : h('span'))]);
    }));
  };
  ui.btn = function (text, onclick, v) { return h('button', { type: 'button', class: cx('ln-btn', v), onclick: onclick }, h('span', { text: text })); };
  
  ui.line = function (o) { return h('label', { class: 'ln-line' }, [h('b', { text: '›' }), h('input', { type: 'text', value: o.value || '', placeholder: o.ph || '', 'aria-label': o.label || 'Your line', oninput: o.oninput })]); };
  
  function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
  ui.text = function (o) {
    var ta = h('textarea', { rows: o.rows || 2, placeholder: o.ph || '', 'aria-label': o.label || 'Your words', oninput: function (e) { grow(e.target); if (o.oninput) o.oninput(e); } });
    ta.value = o.value || '';
    setTimeout(function () { grow(ta); }, 0);
    return h('label', { class: 'ln-text' }, [h('b', { text: '›' }), ta]);
  };
  ui.kv = function (pairs) { var out = []; pairs.forEach(function (p) { out.push(h('dt', { text: p[0] })); out.push(h('dd', {}, p[1])); }); return h('dl', { class: 'ln-kv' }, out); };
  
  ui.facts = function (o) {
    return h('div', { class: cx('ln-facts', o.cls) }, [o.label ? h('div', { class: 'ln-label', text: o.label }) : null,
      h('ul', {}, (o.items || []).map(function (x) {
        if (typeof x === 'string') x = { t: x };
        return h('li', {}, [h('span', { class: 't', text: x.t }), x.s ? h('span', { class: 's' }, x.href ? h('a', { href: x.href, text: x.s }) : x.s) : null]);
      }))]);
  };
  
  ui.picks = function (o) {
    return h('div', { class: 'ln-picks', role: 'group', 'aria-label': o.label || 'Choose one' }, o.opts.map(function (x) {
      var isCl = o.cl === x.k, isYou = o.you === x.k;
      return h('button', { type: 'button', class: cx('ln-pick', isCl && 'c', isYou && 'on'), 'data-pick': x.k, 'aria-pressed': isYou ? 'true' : 'false',
        'aria-label': x.t + (isCl ? ', Claude suggests this' : '') + (isYou ? ', your choice' : ''), onclick: function (e) { e.stopPropagation(); o.onPick(x.k); } },
        [isCl || isYou ? h('span', { class: 'mk' }, [isCl ? ui.dot('cl') : null, isYou ? ui.dot('you') : null]) : null, h('span', { text: x.t })]);
    }));
  };
  
  ui.back = function (o) {
    return h('div', { class: 'ln-back', 'data-sticky': '' }, [
      h('div', { class: 'st', 'data-rk': 'status' }, o.status),
      o.keys ? h('div', { class: 'keys' }, o.keys.slice(0, 3).map(function (k) { return h('span', {}, [ui.kbd(k[0]), k[1]]); })) : null,
      o.actions]);
  };
  ui.sendBtn = function () { return ui.btn(sendLabel(), handBack); };

  
  G.LN = {
    version: VERSION,
    h: h, sv: sv, fill: fill, cx: cx, clamp: clamp,
    word: word, Word: Word, mins: mins, hrs: hrs, pad: pad, short: short, plural: plural,
    ui: ui,
    kinds: KINDS,
    mount: mount,
    render: render,
    snap: snap, undo: undo, commit: commit, save: save, select: select, stepIn: stepIn,
    toast: toast, flip: flip, dragOn: dragOn, replay: replay, setTheme: setTheme, theme: curTheme,
    handBack: handBack, copyText: copyText, sendLabel: sendLabel, inLanes: inLanes,
    get page() { return A; }
  };
})(window);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  var EN = { copy: 'Copy', copied: 'Copied', download: 'Download', saved: 'Saved', failed: 'Could not copy here. Select the text and copy it by hand.' };
  function flash(btn, word) {
    var s = btn.querySelector('span'), was = btn.getAttribute('data-label') || s.textContent;
    btn.setAttribute('data-label', was);
    s.textContent = word; btn.classList.remove('ln-sent'); void btn.offsetWidth; btn.classList.add('ln-sent');
    clearTimeout(btn._lnT); btn._lnT = setTimeout(function () { s.textContent = was; btn.classList.remove('ln-sent'); }, 1800);
  }
  function legacy(text) {
    var ta = h('textarea', { style: { position: 'fixed', opacity: '0', top: '0', left: '0' } });
    ta.value = text; document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    ta.remove(); return ok;
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(text); });
    return Promise.resolve(legacy(text));
  }
  ui.code = function (o) {
    var w = Object.assign({}, EN, o.words || {}), text = o.text || '';
    var cb = ui.btn(w.copy, function (e) { e.stopPropagation(); copy(text).then(function (ok) { if (ok) flash(cb, w.copied); else if (LN.page) LN.toast(w.failed); }); }, 'ghost');
    var acts = [cb];
    if (o.file) {
      var db = ui.btn(w.download, function (e) {
        e.stopPropagation();
        var url = URL.createObjectURL(new Blob([text], { type: o.type || 'application/octet-stream' }));
        var a = h('a', { href: url, download: o.file, style: { display: 'none' } });
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
        flash(db, w.saved);
      }, 'quiet');
      acts.push(db);
    }
    return h('div', { class: cx('ln-code', o.cls), 'data-k': o.k || null }, [
      h('div', { class: 'ln-ch' }, [h('span', { class: 'l', text: o.label || '' }), h('span', { class: 'acts' }, acts)]),
      h('pre', { tabindex: '0' }, h('code', { text: text }))]);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  ui.stack = function (c, cls) { return h('div', { class: cx('ln-stack', cls) }, c); };
  
  ui.rowopen = function (c, k) { return h('div', { class: 'ln-rowopen', 'data-k': k || null }, c); };
  ui.board = function (o) {
    var cols = o.cols || [], rows = o.rows || [], out = [h('div', { class: 'bh corner', text: o.corner || '' })];
    cols.forEach(function (c) {
      out.push(h('div', { class: 'bh' }, [c.led ? ui.led(c.led) : null, h('span', { text: c.t }), c.n != null ? h('span', { class: 'n', text: String(c.n) }) : null]));
    });
    rows.forEach(function (r) {
      out.push(h('div', { class: cx('br', r.cls) }, [r.k ? h('span', { class: 'k', text: r.k }) : null, h('span', { class: 't', text: r.t }), r.d ? h('span', { class: 'd', text: r.d }) : null]));
      cols.forEach(function (c) { out.push(h('div', { class: 'bc', 'data-cell': r.key + ':' + c.key, 'data-col': c.t }, o.cell ? o.cell(r, c) : null)); });
    });
    return h('div', { class: cx('ln-board', o.cls), style: { '--n': String(cols.length) }, 'data-k': o.k || null }, out);
  };
  ui.card = function (o) {
    var btn = typeof o.onclick === 'function';
    var a = { class: cx('ln-card', o.c && 'c', o.sel && 'is-sel', o.cls), 'data-k': o.k || null };
    if (btn) { a.type = 'button'; a['aria-pressed'] = o.sel ? 'true' : 'false'; a['aria-label'] = o.label || null; a.onclick = function (e) { e.stopPropagation(); o.onclick(e); }; }
    var top = (o.no != null || o.top || o.end) ? h('span', { class: 'top' }, [o.no != null ? h('span', { class: 'no', text: String(o.no) }) : null, o.top ? h('span', {}, o.top) : null, o.end ? h('span', { class: 'end' }, o.end) : null]) : null;
    return h(btn ? 'button' : 'div', a, [top, o.t ? h('span', { class: 't', text: o.t }) : null, o.d ? h('span', { class: 'd', text: o.d }) : null, o.foot ? h('span', { class: 'f' }, o.foot) : null]);
  };
  ui.cards = function (items, o) {
    o = o || {};
    return h('div', { class: cx('ln-cards', o.cls), style: o.min ? { '--ln-card-min': o.min } : null }, (items || []).map(function (x) { return x && x.nodeType ? x : ui.card(x); }));
  };
  ui.tabs = function (o) {
    return h('div', { class: 'ln-tabs', role: 'tablist', 'aria-label': o.label || 'Parts' }, (o.tabs || []).map(function (t) {
      var on = o.on === t.k;
      return h('button', { type: 'button', role: 'tab', class: cx('ln-tab', on && 'on'), 'aria-selected': on ? 'true' : 'false', 'data-tab': t.k,
        onclick: function (e) { e.stopPropagation(); if (o.onPick) o.onPick(t.k); } },
        [t.dot ? ui.dot(t.dot) : null, h('span', { text: t.t }), t.n != null ? h('span', { class: 'n', text: String(t.n) }) : null]);
    }));
  };
  ui.tabpane = function (body) { return h('div', { class: 'ln-tabpane', role: 'tabpanel' }, body); };
  ui.chip = function (text, onclick, label) {
    return h('button', { type: 'button', class: 'ln-chip', 'aria-label': label || null, onclick: function (e) { e.stopPropagation(); if (onclick) onclick(e); } }, [h('span', { text: text })]);
  };
  ui.steps = function (o) {
    var st = o.steps || [];
    return h('ol', { class: cx('ln-steps', o.cls), style: { '--n': String(st.length) } }, st.map(function (s, i) {
      return h('li', { 'data-k': s.k || null }, [h('span', { class: 'no', text: s.no != null ? String(s.no) : String(i + 1) }), h('span', { class: 't', text: s.t }),
        s.chips && s.chips.length ? h('span', { class: 'chips' }, s.chips) : null]);
    }));
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  ui.months = function (o) {
    var items = o.items || [], lim = o.limit && o.limit.v != null ? o.limit.v : null;
    var vals = items.map(function (x) { return +x.v || 0; }).concat(items.filter(function (x) { return x.lo != null; }).map(function (x) { return +x.lo; }));
    var hi = Math.max.apply(null, [0].concat(vals, lim != null ? [lim] : []));
    var lo = Math.min.apply(null, [0].concat(vals));
    var span = (hi - lo) || 1, pad = span * 0.06;
    hi += pad; lo = lo < 0 ? lo - pad : lo; span = hi - lo;
    var y = function (v) { return ((hi - v) / span * 100) + '%'; };
    var cols = items.map(function (x) {
      var v = +x.v || 0, top = v >= 0 ? y(v) : y(0), height = (Math.abs(v) / span * 100) + '%';
      var st = v < 0 ? 'late' : (lim != null && v < lim ? 'warn' : '');
      return h('button', { type: 'button', class: cx('ln-mo', x.past ? 'past' : 'fore', st, x.mark && 'mark', o.sel === x.k && 'is-sel'), 'data-k': 'mo' + x.k,
        'aria-pressed': o.sel === x.k ? 'true' : 'false', 'aria-label': o.say ? o.say(x) : x.t + ' ' + v,
        onclick: o.onPick ? function (e) { e.stopPropagation(); o.onPick(x.k); } : null },
        [h('i', { class: 'b', style: { top: top, height: height } }),
         x.lo != null && x.lo < v ? h('i', { class: cx('lo', x.lo < 0 ? 'late' : (lim != null && x.lo < lim ? 'warn' : '')), style: { top: y(+x.lo) } }) : null]);
    });
    var field = h('div', { class: 'ln-months-field' }, [
      h('i', { class: 'ln-months-zero', style: { top: y(0) } }),
      lim != null ? h('i', { class: 'ln-months-limit', style: { top: y(lim) } }, o.limit.t ? h('span', { text: o.limit.t }) : null) : null,
      h('div', { class: 'ln-months-cols', style: { '--n': String(items.length) } }, cols)]);
    var xs = h('div', { class: 'ln-months-x', style: { '--n': String(items.length) }, 'aria-hidden': 'true' }, items.map(function (x) {
      return h('span', { class: cx(o.sel === x.k && 'sel', x.y && 'y'), text: x.t });
    }));
    return h('div', { class: 'ln-months', role: 'group', 'aria-label': o.label || 'Months' }, [field, xs, o.key ? h('div', { class: 'ln-months-key' }, o.key.map(function (k) { return h('span', {}, [h('i', { class: k[0] }), k[1]]); })) : null]);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  ui.nav = function (o) {
    return h('nav', { class: 'ln-nav', role: 'tablist', 'aria-label': o.label || 'Views' }, (o.items || []).map(function (x) {
      var on = o.on === x.k;
      return h('button', { type: 'button', role: 'tab', class: on ? 'on' : null, 'aria-selected': on ? 'true' : 'false', 'data-view': x.k,
        onclick: function (e) { e.stopPropagation(); if (o.onPick) o.onPick(x.k); } },
        [h('span', { text: x.t }), x.n != null ? h('span', { class: cx('n', x.st), text: String(x.n) }) : null]);
    }));
  };
  ui.rowh = function (o) {
    var s = o.sort || {};
    return h('div', { class: 'ln-rowh' }, (o.cells || []).map(function (c) {
      var label = c.k ? h('button', { type: 'button', class: cx('th', s.k === c.k && 'on'), 'aria-label': 'Sort by ' + c.t,
        onclick: function (e) { e.stopPropagation(); if (o.onSort) o.onSort(c.k); } }, [h('span', { text: c.t }), s.k === c.k ? h('span', { text: s.dir < 0 ? '↓' : '↑' }) : null]) : h('span', { text: c.t || '' });
      return h('span', { class: cx(c.end && 'end', c.wide && 'ln-wide') }, label);
    }));
  };
  ui.tbl = function (o, rows) {
    return h('div', { class: 'ln-rows ln-tbl', style: { '--ln-rowcols': o.cols, '--ln-rowcols-s': o.colsS || o.cols }, 'data-k': o.k || null }, rows);
  };
  ui.alloc = function (o) {
    var parts = (o.parts || []).filter(function (p) { return p.v > 0; }), tot = parts.reduce(function (a, p) { return a + p.v; }, 0) || 1;
    var fmt = o.fmt || function (v) { return String(Math.round(v)); };
    return h('div', { class: 'ln-alloc', role: 'img', 'aria-label': o.label || '' }, [
      h('div', { class: 'bar' }, parts.map(function (p, i) { return h('i', { class: p.s || 's' + (i + 1), style: { flexGrow: String(p.v / tot) } }); })),
      h('ul', {}, parts.map(function (p, i) {
        return h('li', {}, [h('i', { class: 'sw ' + (p.s || 's' + (i + 1)) }), h('span', { text: p.t }), h('span', { class: 'v', text: fmt(p.v) }),
          h('span', { class: 'p', text: (p.v / tot * 100).toLocaleString(o.locale || undefined, { maximumFractionDigits: 1 }) + ' %' })]);
      }))]);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx, sv = LN.sv;
  function nice(v) { if (!(v > 0)) return 1; var m = Math.pow(10, Math.floor(Math.log10(v))), n = v / m; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * m; }
  function sum(a) { return a.reduce(function (x, p) { return x + (+p.v || 0); }, 0); }
  function tone(t, i) { return 'ln-' + (t || ('v' + Math.min(i + 1, 3))); }
  ui.chartLegend = function (items) {
    return h('div', { class: 'ln-chart-legend' }, (items || []).map(function (it, i) {
      return h('span', { class: tone(it.tone, i) }, [h('i', { class: it.line ? cx('ln-line-sw', it.dash && 'dash') : null }), h('span', { text: it.t })]);
    }));
  };
  function tipRows(rows) { return rows.map(function (r) { return h('span', { class: tone(r.tone, 0) }, [h('i'), h('span', { text: r.t }), h('em', { text: r.v })]); }); }

  ui.curve = function (o) {
    var S = (o.series || []).filter(function (s) { return s.pts && s.pts.length; }), xmin = o.xmin, xmax = o.xmax;
    var fmt = o.yfmt || String, ys = [0];
    S.forEach(function (s) { s.pts.forEach(function (p) { ys.push(p[1]); }); });
    if (o.limit) ys.push(o.limit.v);
    var hi = Math.max.apply(null, ys), lo = Math.min.apply(null, ys), pad = (hi - lo) * 0.08 || 1; hi += pad; lo -= pad;
    var X = function (x) { return (x - xmin) / ((xmax - xmin) || 1) * 1000; }, Y = function (y) { return (hi - y) / ((hi - lo) || 1) * 1000; };
    var pc = function (v) { return (v / 10) + '%'; };
    var st = nice((hi - lo) / 4), ticks = [];
    for (var t = Math.ceil(lo / st) * st; t <= hi; t += st) ticks.push(Math.round(t * 100) / 100);
    function path(s) {
      var d = '';
      s.pts.forEach(function (p, i) { var x = X(p[0]), y = Y(p[1]); d += !i ? 'M' + x + ' ' + y : s.step ? 'H' + x + 'V' + y : 'L' + x + ' ' + y; });
      return d;
    }
    var els = [];
    if (o.split != null) els.push(sv('rect', { class: 'past', x: 0, y: 0, width: Math.max(0, X(o.split)), height: 1000 }));
    ticks.forEach(function (tk) { els.push(sv('line', { class: 'grid', x1: 0, x2: 1000, y1: Y(tk), y2: Y(tk) })); });
    if (o.limit) els.push(sv('line', { class: 'limit', x1: 0, x2: 1000, y1: Y(o.limit.v), y2: Y(o.limit.v) }));
    els.push(sv('line', { class: 'zero', x1: 0, x2: 1000, y1: Y(0), y2: Y(0) }));
    if (S[0] && lo < 0) {
      var id = 'lnc' + Math.random().toString(36).slice(2, 9), m = S[0], f = m.pts[0], l = m.pts[m.pts.length - 1];
      els.push(sv('clipPath', { id: id }, [sv('rect', { x: 0, y: Y(0), width: 1000, height: Math.max(0, 1000 - Y(0)) })]));
      els.push(sv('path', { class: 'neg', 'clip-path': 'url(#' + id + ')', d: path(m) + (m.step ? 'H' + X(Math.max(l[0], xmax)) : '') + 'V' + Y(0) + 'H' + X(f[0]) + 'Z' }));
    }
    S.slice().reverse().forEach(function (s, i) { els.push(sv('path', { class: cx('ser', tone(s.tone, S.length - 1 - i), s.dash && 'dash'), d: path(s) + (s.step ? 'H' + X(xmax) : '') })); });
    var kids = [sv('svg', { viewBox: '0 0 1000 1000', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, els)]
      .concat(ticks.map(function (tk) { return h('span', { class: 'yl', style: { top: pc(Y(tk)) }, text: fmt(tk) }); }))
      .concat(o.limit && o.limit.t ? [h('span', { class: 'lt', style: { top: pc(Y(o.limit.v)) }, text: o.limit.t })] : [])
      .concat((o.marks || []).map(function (mk) { return h('span', { class: cx('pt', mk.cls, Y(mk.y) < 140 && 'below'), style: { left: pc(X(mk.x)), top: pc(Y(mk.y)) } }, mk.t ? h('span', { text: mk.t }) : null); }));
    var cross = h('i', { class: 'cross' }), tip = h('div', { class: 'ln-chart-tip' }), hit = h('div', { class: 'hit' });
    var field = h('div', { class: 'field', style: { '--h': (o.h || 240) + 'px' } }, kids.concat([cross, tip, hit]));
    function valAt(s, x) {
      var v = null, i;
      for (i = 0; i < s.pts.length && s.pts[i][0] <= x; i++) v = s.pts[i][1];
      if (!s.step && i > 0 && i < s.pts.length) { var a = s.pts[i - 1], b = s.pts[i]; v = a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) || 1); }
      return i === 0 ? null : v;
    }
    function show(cxp) {
      var r = field.getBoundingClientRect(), fx = Math.max(0, Math.min(1, (cxp - r.left) / (r.width || 1))), x = xmin + fx * (xmax - xmin);
      field.classList.add('on'); cross.style.left = (fx * 100) + '%';
      LN.fill(tip, [h('b', { text: o.xfmt ? o.xfmt(x) : String(Math.round(x)) })].concat(tipRows(S.map(function (s, i) { var v = valAt(s, x); return v == null ? null : { t: s.t, tone: s.tone || 'v' + Math.min(i + 1, 3), v: fmt(v) }; }).filter(Boolean))));
      tip.style.left = (fx * 100) + '%'; tip.style.top = '0';
      tip.style.transform = fx > 0.55 ? 'translate(calc(-100% - 10px), 6px)' : 'translate(10px, 6px)';
    }
    hit.addEventListener('mousemove', function (e) { show(e.clientX); });
    hit.addEventListener('mouseleave', function () { field.classList.remove('on'); });
    hit.addEventListener('touchstart', function (e) { if (e.touches[0]) show(e.touches[0].clientX); }, { passive: true });
    hit.addEventListener('touchmove', function (e) { if (e.touches[0]) show(e.touches[0].clientX); }, { passive: true });
    var xl = h('div', { class: 'xl' }, (o.xticks || []).map(function (xt) { return h('span', { style: { left: pc(X(xt.x)) }, text: xt.t }); }));
    var leg = S.length > 1 || o.legend ? ui.chartLegend(S.map(function (s, i) { return { t: s.t, tone: s.tone || 'v' + Math.min(i + 1, 3), line: true, dash: s.dash }; }).concat(o.legend || [])) : null;
    return h('div', { class: 'ln-curve', role: 'img', 'aria-label': o.label || '' }, [field, xl, leg]);
  };

  ui.donut = function (o) {
    var parts = (o.parts || []).filter(function (p) { return p.v > 0; }), tot = sum(parts) || 1, fmt = o.fmt || String;
    var R = 40, C = 2 * Math.PI * R, gap = parts.length > 1 ? 1.4 : 0, off = 0;
    var mid = h('div', { class: 'mid' }), circles = [sv('circle', { class: 'bg', cx: 50, cy: 50, r: R })], lis = [];
    var ring = h('div', { class: 'ring' });
    function centre(i) {
      if (i == null) LN.fill(mid, [h('b', { text: o.center ? o.center.n : fmt(tot) }), h('span', { text: o.center ? o.center.l : '' })]);
      else LN.fill(mid, [h('b', { text: Math.round(parts[i].v / tot * 100) + ' %' }), h('span', { text: parts[i].t })]);
    }
    function mark(i) {
      ring.classList.toggle('hov', i != null);
      circles.slice(1).forEach(function (c, j) { c.classList.toggle('on', j === i); });
      lis.forEach(function (li, j) { li.classList.toggle('on', j === i); });
      centre(i);
    }
    parts.forEach(function (p, i) {
      var len = p.v / tot * C, seg = Math.max(0.2, len - gap);
      circles.push(sv('circle', { class: tone(p.tone, i), cx: 50, cy: 50, r: R, 'stroke-dasharray': seg + ' ' + (C - seg), 'stroke-dashoffset': String(-off),
        onmouseenter: function () { mark(i); }, onmouseleave: function () { mark(null); }, onclick: function () { mark(i); } }));
      off += len;
      lis.push(h('li', { class: tone(p.tone, i), onmouseenter: function () { mark(i); }, onmouseleave: function () { mark(null); } },
        [h('i'), h('span', { text: p.t }), h('span', { class: 'v', text: fmt(p.v) }), h('span', { class: 'p', text: Math.round(p.v / tot * 100) + ' %' })]));
    });
    LN.fill(ring, [sv('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, circles), mid]);
    centre(null);
    return h('div', { class: cx('ln-donut', o.stack && 'stack'), role: 'img', 'aria-label': o.label || '', style: o.size ? { '--size': o.size + 'px' } : null }, [ring, h('ul', {}, lis)]);
  };

  ui.stackbars = function (o) {
    var cols = o.cols || [], fmt = o.fmt || String, max = Math.max.apply(null, [1].concat(cols.map(function (c) { return sum(c.parts); })));
    var st = nice(max / 3), top = Math.ceil(max / st) * st, ticks = [];
    for (var t = 0; t <= top + 0.001; t += st) ticks.push(t);
    var tip = h('div', { class: 'ln-chart-tip', style: { display: 'none' } });
    var colEls = cols.map(function (c, ci) {
      var segs = c.parts.filter(function (p) { return p.v > 0; }).map(function (p, i) { return h('i', { class: cx('seg', tone(p.tone, i)), style: { height: (p.v / top * 100) + '%' } }); });
      return h('button', { type: 'button', class: cx('col', o.sel === c.k && 'is-sel'), 'aria-label': c.t + ', ' + fmt(sum(c.parts)), 'data-k': 'sb' + c.k,
        onclick: function (e) { e.stopPropagation(); if (o.onPick) o.onPick(c.k); },
        onmouseenter: function () {
          LN.fill(tip, [h('b', { text: (c.long || c.t) + ', ' + fmt(sum(c.parts)) })].concat(tipRows(c.parts.filter(function (p) { return p.v > 0; }).map(function (p, i) { return { t: p.t, tone: p.tone || 'v' + Math.min(i + 1, 3), v: fmt(p.v) }; }))));
          var fx = (ci + 0.5) / cols.length; tip.style.display = 'block'; tip.style.left = (fx * 100) + '%'; tip.style.top = '0';
          tip.style.transform = fx > 0.55 ? 'translate(calc(-100% - 12px), 0)' : 'translate(12px, 0)';
        },
        onmouseleave: function () { tip.style.display = 'none'; } }, segs);
    });
    var field = h('div', { class: 'field', style: { '--h': (o.h || 180) + 'px' } },
      ticks.map(function (tk) { return h('i', { class: 'grid', style: { top: ((1 - tk / top) * 100) + '%' } }); })
        .concat(ticks.map(function (tk) { return h('span', { class: 'yl', style: { top: ((1 - tk / top) * 100) + '%' }, text: fmt(tk) }); }))
        .concat([h('div', { class: 'cols', style: { '--n': String(cols.length) } }, colEls), tip]));
    var x = h('div', { class: 'x', style: { '--n': String(cols.length) } }, cols.map(function (c) { return h('span', { class: o.sel === c.k ? 'sel' : null, text: c.t }); }));
    return h('div', { class: 'ln-stackbars', role: 'group', 'aria-label': o.label || '' }, [field, x, o.legend ? ui.chartLegend(o.legend) : null]);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  ui.regions = function (c, o) { o = o || {}; return h('div', { class: 'ln-regions', style: o.min ? { '--ln-region-min': o.min } : null }, c); };
  ui.region = function (o) {
    return h('section', { class: cx('ln-region', o.cls), 'data-k': o.k || null }, [
      h('div', { class: 'rh' }, [h('h3', { class: 't', text: o.t }), o.n != null ? h('span', { class: 'n', text: String(o.n) }) : null]),
      o.d ? h('p', { class: 'd', text: o.d }) : null,
      h('div', { class: o.list ? 'items' : 'pills' }, o.items || [])]);
  };
  
  ui.entry = function (o) {
    return h('button', { type: 'button', class: cx('ln-entry', o.mute && 'mute'), 'data-k': o.k || null, 'aria-label': o.label || null,
      onclick: function (e) { e.stopPropagation(); if (o.onclick) o.onclick(e); } },
      [ui.led(o.led || ''), h('span', { class: 'tx' }, [h('span', { class: 't', text: o.t }), o.s ? h('span', { class: 's', text: o.s }) : null]), h('span', { class: 'end' }, o.tag || null)]);
  };
  ui.pill = function (o) {
    return h('button', { type: 'button', class: cx('ln-pill', o.you && (o.both ? 'both' : 'on'), o.mute && 'mute'), 'data-k': o.k || null, 'aria-label': o.label || null,
      onclick: function (e) { e.stopPropagation(); if (o.onclick) o.onclick(e); } },
      [ui.led(o.led || ''), h('span', { class: 'x', text: o.t }), o.you ? (o.both ? ui.pair() : ui.dot('you')) : null]);
  };
  ui.keyline = function (items) {
    return h('div', { class: 'ln-keyline' }, (items || []).map(function (x) { return h('span', {}, [ui.led(x.led || ''), x.t]); }));
  };
  var host = null, lastKey = null, onEsc = null;
  LN.sheet = function (o) {
    var doc = document, root = doc.documentElement;
    if (!o) {
      if (host && host.parentNode) host.parentNode.removeChild(host);
      host = null; lastKey = null; onEsc = null; root.classList.remove('ln-sheet-open');
      return null;
    }
    var same = !!host && lastKey === o.key, keep = same ? host.querySelector('.ln-sheet').scrollTop : 0;
    var close = function () { if (o.onClose) o.onClose(); };
    onEsc = close;
    var sheet = h('div', { class: cx('ln-sheet', same && 'still'), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.label || o.t }, [
      h('div', { class: 'grab', 'aria-hidden': 'true' }),
      h('div', { class: 'sh' }, [h('div', { class: 'tt' }, [o.top ? h('div', { class: 'top' }, o.top) : null, h('h2', { text: o.t })]), ui.btn(o.close || 'Close', close, 'ghost')]),
      h('div', { class: 'sb' }, o.body)]);
    var bg = h('div', { class: cx('ln-sheet-bg', same && 'still') });
    bg.appendChild(sheet);
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    if (host && host.parentNode) host.parentNode.replaceChild(bg, host); else doc.body.appendChild(bg);
    host = bg; lastKey = o.key; root.classList.add('ln-sheet-open');
    if (same) sheet.scrollTop = keep;
    else setTimeout(function () { var b = sheet.querySelector('.sh .ln-btn'); if (b && b.focus) b.focus({ preventScroll: true }); }, 30);
    return bg;
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && host && onEsc) { e.preventDefault(); e.stopPropagation(); onEsc(); } }, true);
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, cx = LN.cx;
  ui.waterfall = function (o) {
    var fmt = o.fmt || String, run = o.start.v, pts = [run, 0], rows = [];
    (o.steps || []).forEach(function (s) { var a = run; run += s.v; pts.push(run); rows.push({ s: s, a: a, b: run }); });
    if (o.limit != null) pts.push(o.limit);
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), sp = (hi - lo) || 1;
    var pc = function (v) { return ((v - lo) / sp * 100) + '%'; };
    function track(a, b, tone) {
      return h('div', { class: 'tr' }, [h('i', { class: 'z', style: { left: pc(0) } }), o.limit != null ? h('i', { class: 'lim', style: { left: pc(o.limit) } }) : null,
        h('i', { class: cx('b', tone && 'ln-' + tone), style: { left: pc(Math.min(a, b)), width: 'calc(' + ((Math.abs(b - a)) / sp * 100) + '% )' } })]);
    }
    var out = [h('div', { class: cx('r tot', o.start.v < 0 && 'neg') }, [h('div', { class: 'l' }, [h('span', { text: o.start.t }), o.start.m ? h('small', { text: o.start.m }) : null]), track(0, o.start.v), h('div', { class: 'v', text: fmt(o.start.v) })])];
    rows.forEach(function (r) {
      out.push(h('div', { class: cx('r', r.s.hi && 'hi') }, [h('div', { class: 'l' }, [h('span', { text: r.s.t }), r.s.m ? h('small', { text: r.s.m }) : null]),
        track(r.a, r.b, r.s.tone || (r.s.v >= 0 ? 'e1' : 'a1')),
        h('div', { class: 'v' }, [h('span', { text: (r.s.v > 0 ? '+' : '') + fmt(r.s.v) }), h('small', { class: r.b < 0 ? 'late' : null, text: fmt(r.b) })])]));
    });
    out.push(h('div', { class: cx('r tot sep', run < 0 && 'neg') }, [h('div', { class: 'l' }, [h('span', { text: o.end.t }), o.end.m ? h('small', { text: o.end.m }) : null]), track(0, run), h('div', { class: 'v', text: fmt(run) })]));
    return h('div', { class: 'ln-wf', role: 'img', 'aria-label': o.label || '' }, out);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, sv = LN.sv, ui = LN.ui, cx = LN.cx, clamp = LN.clamp;
  var G = window, MEM = {};
  var PX = 74, PY = 26;

  
  function layout(nodes, edges) {
    var n = nodes.length, idx = {}, deg = [], P = [], L = [], seen = {}, i, j, it;
    nodes.forEach(function (d, q) { idx[d.k] = q; deg.push(0); var a = q * 2.399963, r = Math.sqrt((q + 0.5) / Math.max(n, 1)); P.push([r * Math.cos(a), r * Math.sin(a)]); });
    edges.forEach(function (e) {
      var a = idx[e.a], b = idx[e.b];
      if (a == null || b == null || a === b) return;
      var pk = a < b ? a + '_' + b : b + '_' + a;
      if (seen[pk]) return;
      seen[pk] = 1; L.push([a, b]); deg[a]++; deg[b]++;
    });
    var KR = 0.0008, KA = 0.8, KG = 0.02, T = 0.05, steps = 800;
    for (it = 0; it < steps; it++) {
      var D = [];
      for (i = 0; i < n; i++) D.push([0, 0]);
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d2 = dx * dx + dy * dy + 1e-4, f = KR * (deg[i] + 1) * (deg[j] + 1) / d2;
        D[i][0] += dx * f; D[i][1] += dy * f; D[j][0] -= dx * f; D[j][1] -= dy * f;
      }
      L.forEach(function (p) {
        var a = p[0], b = p[1], dx = P[a][0] - P[b][0], dy = P[a][1] - P[b][1], d = Math.sqrt(dx * dx + dy * dy) + 1e-6, f = KA * Math.log(1 + d) / d;
        D[a][0] -= dx * f; D[a][1] -= dy * f; D[b][0] += dx * f; D[b][1] += dy * f;
      });
      var t = T * (1 - it / steps) + T * 0.02;
      for (i = 0; i < n; i++) {
        D[i][0] -= P[i][0] * KG * (deg[i] + 1); D[i][1] -= P[i][1] * KG * (deg[i] + 1);
        var m = Math.sqrt(D[i][0] * D[i][0] + D[i][1] * D[i][1]) + 1e-9, s = Math.min(m, t) / m;
        P[i][0] += D[i][0] * s; P[i][1] += D[i][1] * s;
      }
    }
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    P.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var out = {};
    nodes.forEach(function (d, q) { out[d.k] = [((P[q][0] - x0) / ((x1 - x0) || 1)) * 2 - 1, ((P[q][1] - y0) / ((y1 - y0) || 1)) * 2 - 1]; });
    return out;
  }

  ui.graph = function (o) {
    var key = o.key || 'graph', nodes = o.nodes || [], edges = o.edges || [];
    var sig = nodes.map(function (d) { return d.k; }).join('|') + '#' + edges.length;
    var M = MEM[key];
    if (!M || M.sig !== sig) M = MEM[key] = { sig: sig, pos: layout(nodes, edges), s: 1, tx: 0, ty: 0, lastSel: null };
    var byK = {}, outs = {}, ins = {}, pairs = {}, plist = [];
    nodes.forEach(function (d) { byK[d.k] = d; outs[d.k] = {}; ins[d.k] = {}; });
    edges.forEach(function (e) {
      if (!byK[e.a] || !byK[e.b] || e.a === e.b) return;
      outs[e.a][e.b] = 1; ins[e.b][e.a] = 1;
      var lo = e.a < e.b ? e.a : e.b, hi = e.a < e.b ? e.b : e.a, pk = lo + '\u0001' + hi;
      if (!pairs[pk]) { pairs[pk] = { a: lo, b: hi }; plist.push(pairs[pk]); }
    });
    var sel = o.sel && byK[o.sel] ? o.sel : null;
    var seq = (o.seq || []).filter(function (k) { return byK[k]; }), onSeq = {};
    seq.forEach(function (k, i) { onSeq[k] = i + 1; });
    var mark = {}; (o.mark || []).forEach(function (k) { mark[k] = 1; });
    var near = {};
    if (sel && !seq.length) {
      Object.keys(outs[sel]).forEach(function (k) { near[k] = 'out'; });
      Object.keys(ins[sel]).forEach(function (k) { near[k] = near[k] ? 'both' : 'in'; });
    }
    var wmax = 1; nodes.forEach(function (d) { wmax = Math.max(wmax, d.w || 0); });
    var hubs = {}; nodes.slice().sort(function (a, b) { return (b.w || 0) - (a.w || 0); }).slice(0, o.hubs == null ? 14 : o.hubs).forEach(function (d) { hubs[d.k] = 1; });
    function rad(d) { return 3.5 + 7.5 * Math.sqrt((d.w || 0) / wmax); }
    var hov = null, W = 0, H = 0;

    var svg = sv('svg', { 'aria-hidden': 'true' });
    var gE = sv('g'), gS = sv('g'), gA = sv('g'), gN = sv('g'), gL = sv('g');
    [gE, gS, gA, gN, gL].forEach(function (g) { svg.appendChild(g); });
    function edgeCls(p) {
      if (sel && !seq.length && (p.a === sel || p.b === sel)) { var other = p.a === sel ? p.b : p.a; return near[other] === 'in' ? 'e in' : 'e out'; }
      return 'e';
    }
    var EP = plist.map(function (p) { return { p: p, el: sv('path', { class: edgeCls(p) }) }; });
    EP.filter(function (x) { return x.el.getAttribute('class') === 'e'; }).concat(EP.filter(function (x) { return x.el.getAttribute('class') !== 'e'; }))
      .forEach(function (x) { gE.appendChild(x.el); });
    var seqPath = seq.length > 1 ? sv('path', { class: 'sq' }) : null;
    if (seqPath) gS.appendChild(seqPath);

    var NP = nodes.map(function (d) {
      var r = rad(d), st = cx(hubs[d.k] && 'hub', d.k === sel && 'sel', near[d.k] && 'near', mark[d.k] && 'mark', onSeq[d.k] && 'on-seq');
      var label = sv('text', { class: cx('lb', st), text: d.t });
      var g = sv('g', { class: cx('n', st), tabindex: '0', role: 'button', 'aria-label': d.t, 'data-k': d.k });
      if (d.k === sel) g.appendChild(sv('circle', { class: 'ring', r: r + 6 }));
      g.appendChild(sv('circle', { class: 'dot', r: r }));
      gL.appendChild(label);
      label.addEventListener('click', function (e) { e.stopPropagation(); if (o.onPick) o.onPick(d.k); });
      if (onSeq[d.k]) g.appendChild(sv('g', { class: 'no', transform: 'translate(' + (-r - 7) + ',' + (-r - 7) + ')' }, [sv('circle', { r: 8 }), sv('text', { text: String(onSeq[d.k]), y: 3.5 })]));
      g.addEventListener('click', function (e) { e.stopPropagation(); if (o.onPick) o.onPick(d.k); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (o.onPick) o.onPick(d.k); } });
      [g, label].forEach(function (el) {
        el.addEventListener('mouseenter', function () { hov = d.k; showTip(d); place(); });
        el.addEventListener('mouseleave', function () { if (hov === d.k) { hov = null; tipEl.style.display = 'none'; place(); } });
      });
      gN.appendChild(g);
      return { d: d, r: r, g: g, label: label };
    });

    var tipEl = h('div', { class: 'tip', role: 'presentation' });
    function showTip(d) {
      var t = o.tip ? o.tip(d.k) : '';
      LN.fill(tipEl, [h('b', { text: d.t }), t ? h('span', { text: t }) : null]);
      tipEl.style.display = 'block';
    }
    var words = o.words || {};
    function zoomBy(f) { zoomAt(W / 2, H / 2, f); }
    var ctl = h('div', { class: 'ctl' }, [
      h('button', { type: 'button', 'aria-label': words.zoomIn || 'Zoom in', title: words.zoomIn || 'Zoom in', text: '+', onclick: function (e) { e.stopPropagation(); zoomBy(1.4); } }),
      h('button', { type: 'button', 'aria-label': words.zoomOut || 'Zoom out', title: words.zoomOut || 'Zoom out', text: '−', onclick: function (e) { e.stopPropagation(); zoomBy(1 / 1.4); } }),
      h('button', { type: 'button', class: 'fit', 'aria-label': words.fit || 'Show all', title: words.fit || 'Show all', text: words.fitShort || '⤢', onclick: function (e) { e.stopPropagation(); M.s = 1; M.tx = 0; M.ty = 0; place(); } }),
      o.sel && o.onClear ? h('button', { type: 'button', class: 'clear', 'aria-label': words.clear || 'Clear the selection', title: words.clear || 'Clear the selection', text: '×', onclick: function (e) { e.stopPropagation(); o.onClear(); } }) : null]);
    var field = h('div', { class: 'field', role: 'group', 'aria-label': o.label || 'Network', style: o.h ? { '--h': o.h } : null }, [svg, tipEl, ctl]);

    function P(k) { var u = M.pos[k] || [0, 0]; return [W / 2 + u[0] * (W / 2 - PX) * M.s + M.tx, H / 2 + u[1] * (H / 2 - PY) * M.s + M.ty]; }
    function zoomAt(px, py, f) {
      var s2 = clamp(M.s * f, 0.6, 6), q = s2 / M.s;
      M.tx = px - W / 2 - (px - W / 2 - M.tx) * q; M.ty = py - H / 2 - (py - H / 2 - M.ty) * q; M.s = s2; place();
    }
    function curve(a, b, ra, rb) {
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var cxp = (a[0] + b[0]) / 2 - dy * 0.12, cyp = (a[1] + b[1]) / 2 + dx * 0.12;
      function cut(p, r) { var ux = cxp - p[0], uy = cyp - p[1], l = Math.sqrt(ux * ux + uy * uy) || 1; return [p[0] + ux / l * r, p[1] + uy / l * r]; }
      var a2 = cut(a, ra), b2 = cut(b, rb);
      return { d: 'M' + a2[0].toFixed(1) + ',' + a2[1].toFixed(1) + 'Q' + cxp.toFixed(1) + ',' + cyp.toFixed(1) + ' ' + b2[0].toFixed(1) + ',' + b2[1].toFixed(1), a: a2, b: b2, c: [cxp, cyp], len: len };
    }
    function head(at, from, cls) {
      var ux = at[0] - from[0], uy = at[1] - from[1], l = Math.sqrt(ux * ux + uy * uy) || 1; ux /= l; uy /= l;
      var s = 6.5, bx = at[0] - ux * s, by = at[1] - uy * s;
      gA.appendChild(sv('path', { class: cls, d: 'M' + at[0].toFixed(1) + ',' + at[1].toFixed(1) + 'L' + (bx - uy * s * 0.55).toFixed(1) + ',' + (by + ux * s * 0.55).toFixed(1) + 'L' + (bx + uy * s * 0.55).toFixed(1) + ',' + (by - ux * s * 0.55).toFixed(1) + 'Z' }));
    }
    function place() {
      if (!W || !H) return;
      if (sel && M.lastSel !== sel) {
        var ps = P(sel);
        if (ps[0] < 60 || ps[0] > W - 60 || ps[1] < 40 || ps[1] > H - 40) { M.tx += W / 2 - ps[0]; M.ty += H / 2 - ps[1]; }
      }
      M.lastSel = sel;
      var pos = {};
      NP.forEach(function (x) { pos[x.d.k] = P(x.d.k); x.g.setAttribute('transform', 'translate(' + pos[x.d.k][0].toFixed(1) + ',' + pos[x.d.k][1].toFixed(1) + ')'); });
      while (gA.firstChild) gA.removeChild(gA.firstChild);
      var hn = {};
      if (hov) { Object.keys(outs[hov]).forEach(function (k) { hn[k] = 1; }); Object.keys(ins[hov]).forEach(function (k) { hn[k] = 1; }); }
      EP.forEach(function (x) {
        var ra = rad(byK[x.p.a]) + 1.5, rb = rad(byK[x.p.b]) + 1.5, c = curve(pos[x.p.a], pos[x.p.b], ra, rb);
        x.el.setAttribute('d', c.d);
        x.el.classList.toggle('hv', !!hov && (x.p.a === hov || x.p.b === hov));
        if (sel && !seq.length && (x.p.a === sel || x.p.b === sel)) {
          var other = x.p.a === sel ? x.p.b : x.p.a, kind = near[other];
          var selEnd = x.p.a === sel ? c.a : c.b, otherEnd = x.p.a === sel ? c.b : c.a;
          if (kind === 'out' || kind === 'both') head(otherEnd, c.c, 'ah');
          if (kind === 'both') head(selEnd, c.c, 'ah');
        }
      });
      if (seqPath) {
        var d = '';
        seq.forEach(function (k, i) {
          var p = pos[k]; d += (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1);
          if (i) { var q = pos[seq[i - 1]], mid = [(q[0] + p[0]) / 2, (q[1] + p[1]) / 2]; head([mid[0] + (p[0] - q[0]) * 0.04, mid[1] + (p[1] - q[1]) * 0.04], q, 'ah sqh'); }
        });
        seqPath.setAttribute('d', d);
      }
      
      var showAll = M.s >= 1.8, boxes = [];
      NP.forEach(function (x) {
        var k0 = x.d.k, shown = seq.length ? (onSeq[k0] || k0 === sel || mark[k0]) : sel ? (k0 === sel || near[k0] || mark[k0]) : true;
        if (!shown) return;
        var p = pos[k0]; boxes.push([p[0] - x.r - 1, p[1] - x.r - 1, p[0] + x.r + 1, p[1] + x.r + 1, k0]);
      });
      boxes.push([W - 54, 0, W, 140, '__ctl']);
      var order = NP.slice().sort(function (a, b) { return prio(b) - prio(a); });
      function prio(x) { var k = x.d.k; return (k === sel ? 1000 : 0) + (k === hov ? 900 : 0) + (near[k] ? 500 : 0) + (onSeq[k] ? 450 : 0) + (mark[k] ? 400 : 0) + (hn[k] ? 300 : 0) + (x.d.w || 0); }
      order.forEach(function (x) {
        var k = x.d.k, want = true;
        if (sel && !seq.length && !(k === sel || near[k] || k === hov || mark[k]) && !showAll) want = false;
        if (seq.length && !onSeq[k] && k !== hov && !mark[k] && !showAll) want = false;
        var p = pos[k], tw = x.d.t.length * (k === sel ? 8 : 6.7) + 4, th = 15, box = null;
        if (want) {
          var cands = [
            { b: [p[0] + x.r + 4, p[1] - th / 2, p[0] + x.r + 4 + tw, p[1] + th / 2], x: p[0] + x.r + 5, y: p[1] + 4, a: 'start' },
            { b: [p[0] - x.r - 4 - tw, p[1] - th / 2, p[0] - x.r - 4, p[1] + th / 2], x: p[0] - x.r - 5, y: p[1] + 4, a: 'end' },
            { b: [p[0] - tw / 2, p[1] - x.r - 3 - th, p[0] + tw / 2, p[1] - x.r - 3], x: p[0], y: p[1] - x.r - 6, a: 'middle' },
            { b: [p[0] - tw / 2, p[1] + x.r + 3, p[0] + tw / 2, p[1] + x.r + 3 + th], x: p[0], y: p[1] + x.r + 14, a: 'middle' }];
          var hit = function (b) { return b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2 || boxes.some(function (q) { return q[4] !== k && !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]); }); };
          for (var ci = 0; ci < cands.length && !box; ci++) if (!hit(cands[ci].b)) box = cands[ci];
          if (!box && (k === sel || k === hov)) box = cands[0];
        }
        if (box) {
          boxes.push(box.b);
          x.label.setAttribute('x', box.x.toFixed(1)); x.label.setAttribute('y', box.y.toFixed(1));
          x.label.setAttribute('text-anchor', box.a); x.label.removeAttribute('display');
        } else x.label.setAttribute('display', 'none');
      });
      if (hov) {
        var hp = pos[hov];
        tipEl.style.left = clamp(hp[0] + 14, 8, Math.max(8, W - 290)) + 'px';
        tipEl.style.top = (hp[1] + 14 > H - 90 ? hp[1] - 86 : hp[1] + 14) + 'px';
      }
      field.classList.toggle('hovering', !!hov);
    }

    
    var ptrs = {}, last = null, pinch = null, tap = null;
    field.addEventListener('pointerdown', function (e) {
      if (e.target.closest && (e.target.closest('.n') || e.target.closest('.ctl'))) return;
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      if (field.setPointerCapture) field.setPointerCapture(e.pointerId);
      var ks = Object.keys(ptrs);
      if (ks.length === 1) { last = [e.clientX, e.clientY]; tap = [e.clientX, e.clientY]; } else tap = null;
      if (ks.length === 2) { var a = ptrs[ks[0]], b = ptrs[ks[1]]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      field.classList.add('drag');
    });
    field.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 5) tap = null;
      var ks = Object.keys(ptrs);
      if (ks.length === 2 && pinch) {
        var a = ptrs[ks[0]], b = ptrs[ks[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = field.getBoundingClientRect();
        zoomAt((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, d / pinch); pinch = d; return;
      }
      if (last) { M.tx += e.clientX - last[0]; M.ty += e.clientY - last[1]; last = [e.clientX, e.clientY]; place(); }
    });
    function up(e) {
      var was = !!ptrs[e.pointerId];
      delete ptrs[e.pointerId]; if (Object.keys(ptrs).length < 2) pinch = null; if (!Object.keys(ptrs).length) { last = null; field.classList.remove('drag'); }
      var t = was && tap && e.type === 'pointerup' && !Object.keys(ptrs).length; tap = null;
      if (t && o.sel && o.onClear) o.onClear();   
    }
    field.addEventListener('pointerup', up);
    field.addEventListener('pointercancel', up);
    field.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;   
      e.preventDefault();
      var r = field.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01));
    }, { passive: false });
    var g0 = 1;
    field.addEventListener('gesturestart', function (e) { e.preventDefault(); g0 = 1; });
    field.addEventListener('gesturechange', function (e) { e.preventDefault(); var r = field.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.scale / g0); g0 = e.scale; });

    function measure() { if (!field.isConnected) return false; W = field.clientWidth; H = field.clientHeight; place(); return true; }
    if (G.ResizeObserver) {
      var ro = new G.ResizeObserver(function () { if (!field.isConnected) { ro.disconnect(); return; } measure(); });
      ro.observe(field);
    }
    G.requestAnimationFrame(function () { measure(); });

    var legend = (o.legend || []).map(function (x) {
      var s = sv('svg', { viewBox: '0 0 24 12', 'aria-hidden': 'true' });
      if (x.k === 'size') { s.appendChild(sv('circle', { class: 'ks', cx: 4, cy: 6, r: 2.5 })); s.appendChild(sv('circle', { class: 'ks', cx: 16, cy: 6, r: 5 })); }
      else if (x.k === 'seq') { s.appendChild(sv('line', { class: 'ksq', x1: 1, y1: 6, x2: 23, y2: 6 })); }
      else {
        s.appendChild(sv('line', { class: 'k' + x.k, x1: 1, y1: 6, x2: x.k === 'out' ? 18 : 23, y2: 6 }));
        if (x.k === 'out') s.appendChild(sv('path', { class: 'kah', d: 'M23,6L17,3L17,9Z' }));
      }
      return h('span', {}, [s, x.t]);
    });
    var root = h('div', { class: cx('ln-graph', sel && !seq.length && 'focus', seq.length && 'seq') }, [field, legend.length ? h('div', { class: 'key' }, legend) : null]);
    root.lnMark = function (keys) {
      mark = {}; (keys || []).forEach(function (k) { mark[k] = 1; });
      NP.forEach(function (x) { x.g.classList.toggle('mark', !!mark[x.d.k]); });
      place();
    };
    return root;
  };

  
  ui.prose = function (md, o) {
    o = o || {};
    var link = o.link || function (k, t) { return h('a', { href: '#' + k, text: t }); };
    function inline(s) {
      var out = [], re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*/g, m, at = 0;
      while ((m = re.exec(s))) {
        if (m.index > at) out.push(s.slice(at, m.index));
        if (m[1]) out.push(link(m[1].trim(), (m[2] || m[1]).trim()));
        else if (m[3]) out.push(h('strong', {}, inline(m[3])));
        else if (m[4]) out.push(h('em', {}, inline(m[4])));
        at = re.lastIndex;
      }
      if (at < s.length) out.push(s.slice(at));
      return out;
    }
    var out = [];
    String(md || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(function (block) {
      var run = null;
      block.split('\n').forEach(function (line) {
        if (!line.trim()) return;
        var t = /^\s*[-•*]\s+/.test(line) ? 'ul' : /^\s*\d+[.)]\s+/.test(line) ? 'ol' : /^\s*>\s?/.test(line) ? 'q' : 'p';
        var text = line.replace(/^\s*([-•*]|\d+[.)])\s+/, '').replace(/^\s*>\s?/, '');
        if (!run || run.t !== t || t === 'ul' || t === 'ol') {
          if (run && run.t === t && (t === 'ul' || t === 'ol')) { run.items.push(text); return; }
          run = { t: t, items: [text] }; out.push(run);
        } else run.items[run.items.length - 1] += ' ' + text.trim();
      });
    });
    return h('div', { class: cx('ln-prose', o.cls) }, out.map(function (r) {
      if (r.t === 'ul' || r.t === 'ol') return h(r.t, {}, r.items.map(function (x) { return h('li', {}, inline(x)); }));
      if (r.t === 'q') return h('blockquote', {}, inline(r.items.join(' ')));
      return h('p', {}, inline(r.items.join(' ')));
    }));
  };

  
  ui.split = function (a, b, cls) { return h('div', { class: cx('ln-split', cls) }, [h('div', { class: 'a' }, a), h('div', { class: 'b' }, b)]); };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui;
  ui.foot = function (children) { return h('footer', { class: 'ln-foot' }, children); };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui;
  ui.footband = function (o) {
    return h('footer', { class: 'ln-footband' + (o.cls ? ' ' + o.cls : ''), 'data-theme': 'dark' }, h('div', { class: 'in' }, [
      h('div', { class: 'cols' }, (o.cols || []).map(function (c) { return h('div', { class: 'col' }, c); })),
      o.more ? h('details', {}, [h('summary', { text: o.more.t }), h('div', { class: 'more' }, o.more.body)]) : null]));
  };
  ui.select = function (o) {
    var sel = h('select', { 'aria-label': o.label || null, onchange: function (e) { if (o.onPick) o.onPick(e.target.value); } },
      (o.options || []).map(function (x) { return h('option', { value: x.k, text: x.t }); }));
    if (o.value != null) sel.value = o.value;
    return h('label', { class: 'ln-select' }, sel);
  };
})(window.LN);

(function (LN) {
  'use strict';
  var h = LN.h, ui = LN.ui, n = 0;
  ui.hint = function (o) {
    var id = 'ln-hint-' + (++n);
    var pop = h('div', { class: 'pop', id: id, role: 'dialog', 'aria-label': o.label || o.t }, o.body || []);
    var tr = h('button', { type: 'button', class: 'tr', 'aria-expanded': 'false', 'aria-controls': id },
      [h('span', { text: o.t }), h('span', { class: 'q', 'aria-hidden': 'true', text: '?' })]);
    var el = h('span', { class: 'ln-hint' + (o.cls ? ' ' + o.cls : '') }, [tr, pop]);
    function place() {
      pop.style.left = '0px';
      var r = pop.getBoundingClientRect(), vw = document.documentElement.clientWidth, shift = Math.max(0, r.right - (vw - 16));
      if (r.left - shift < 16) shift = r.left - 16;
      pop.style.left = (-shift) + 'px';
    }
    function outside(e) { if (!el.contains(e.target)) set(false); }
    function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); set(false); tr.focus(); } }
    
    var lifted = [];
    function lift(on) {
      lifted.forEach(function (x) { x[0].style.zIndex = x[1]; x[0].style.position = x[2]; });
      lifted = [];
      if (!on) return;
      for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        var c = getComputedStyle(p);
        if (c.transform !== 'none' || c.filter !== 'none' || parseFloat(c.opacity) < 1 || c.isolation === 'isolate' || /transform|opacity/.test(c.willChange)) {
          lifted.push([p, p.style.zIndex, p.style.position]);
          if (c.position === 'static') p.style.position = 'relative';
          p.style.zIndex = '30';
        }
      }
    }
    function set(open) {
      lift(open);
      el.classList.toggle('open', open);
      tr.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { place(); document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', esc, true); }
      else { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc, true); }
    }
    tr.addEventListener('click', function (e) { e.stopPropagation(); set(!el.classList.contains('open')); });
    el.lnOpen = set;
    return el;
  };
})(window.LN);

(function (LN) {
  'use strict';
  function boot() {
    var el = document.getElementById('ln-data');
    if (!el) return;
    document.body.classList.add('ln-body');
    var root = document.getElementById('ln');
    if (!root) { root = document.createElement('main'); root.id = 'ln'; document.body.appendChild(root); }
    var data;
    try { data = JSON.parse(el.textContent); } catch (e) {
      root.classList.add('ln-page');
      LN.fill(root, LN.h('div', { class: 'ln-wrap' }, LN.ui.lead(['This page’s data could not be read: ', { n: String(e.message), v: 'bad' }, '. Check the JSON in #ln-data.'])));
      return;
    }
    if (!document.title && data.name) document.title = data.name;
    LN.mount(root, data);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.LN);
