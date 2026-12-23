// Hub link: a "Hub" back link and a "Study ▾" switcher for any of Levi's local pages (ui-kit, 2026-12-22).
// Levi 14:4x: "There should be a unified page that directs me everywhere. And every page should point back to that page."
//
// One script tag:   <script src="/kit/hub-link/hub-link.js" defer></script>
// It loads hub-link.css from beside itself and GET data-places (default /api/places, same origin) for the list;
// hub_places.py beside this file makes that JSON. Options, all optional, as data- attributes on the script tag:
//   data-places="/api/places"   where the list comes from (must be the page's own origin)
//   data-mount=".controls"      put the two controls inside this element (default: a small fixed box, top left)
//   data-where="start"          start or end of that element (default end)
//   data-btn-class="site-control"  extra class on both controls, so they match the page's own buttons
//   data-name="Study viewer"    the name on the switcher (default: the Hub tab this page is, else document.title)
//   data-space="agent-board" data-tab="queued"   which Hub tab this page is (default: found from the address)
// Or a hook, asked each time: window.hubLinkWhere = function () { return { space: 'agent-board', tab: 'queued' }; };
// The Space and tab are picked again on hashchange and popstate; call HubLink.refresh() after any other switch.
// Hidden, and nothing fetched, when the page is shown inside the Hub: ?embed=1, html.embed, Hub.app's own page shim
// (window.__hubShim), or a frame. The Hub's rail already does this job there.
// No keyboard shortcut except Esc, which closes the open list; the list says so. Plain ES5, no other network.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var me = document.currentScript || (function () {
    var s = document.querySelectorAll('script[src*="hub-link.js"]'); return s[s.length - 1];
  })();
  function opt(k, d) { var v = me && me.getAttribute('data-' + k); return v == null || v === '' ? d : v; }
  var HUB = 'http://127.0.0.1:8830/';

  function embedded() {
    try {
      if (/[?&]embed=1(&|$)/.test(location.search)) return true;
      if (document.documentElement.classList.contains('embed')) return true;
      if (window.__hubShim) return true;
      if (window.self !== window.top) return true;
    } catch (e) { return true; }   // a cross-origin frame
    return false;
  }

  // which Hub tab the page says it is: window.hubLinkWhere() first, then data-space / data-tab on the script tag (both
  // read each time, so a page with in-page tabs can change them), else null
  function supplied() {
    try {
      if (typeof window.hubLinkWhere === 'function') {
        var w = window.hubLinkWhere();
        if (w && w.space) return { space: String(w.space), tab: w.tab ? String(w.tab) : '' };
      }
    } catch (e) { /* a broken hook falls back to the address */ }
    var sp = opt('space', '');
    return sp ? { space: sp, tab: opt('tab', '') } : null;
  }

  // which Hub tab this page is: what the page supplies, else same port, then the same #hash, then the same path
  function hereOf(data) {
    var port = +(location.port || 80), best = null, score = -1, want = supplied();
    (data.groups || []).forEach(function (g) {
      g.items.forEach(function (it) {
        if (want) {
          if (it.space !== want.space || (want.tab && it.tab !== want.tab)) return;
          var t = 1 + (+it.port === port ? 1 : 0);
          if (t > score) { score = t; best = it; }
          return;
        }
        if (+it.port !== port) return;
        var p = String(it.path || '/'), path = p.split('#')[0], hash = p.indexOf('#') >= 0 ? p.slice(p.indexOf('#')) : '';
        var s = 1 + (hash && hash === location.hash ? 2 : 0) + (path === location.pathname ? 1 : 0);
        if (s > score) { score = s; best = it; }
      });
    });
    return best;
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function build() {
    if (embedded()) { window.HubLink = { hidden: true }; return; }
    if (me && me.src && !document.querySelector('link[data-hub-link]')) {
      var css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = me.src.replace(/\.js(\?.*)?$/, '.css'); css.setAttribute('data-hub-link', '');
      document.head.appendChild(css);
    }
    var extra = opt('btn-class', '');
    var box = el('span', 'hl-box');
    var mount = opt('mount', '') && document.querySelector(opt('mount', ''));
    if (!mount) { box.className += ' hl-float'; mount = document.body; }
    var hub = el('a', 'hl-hub ' + extra, 'Hub');
    hub.href = HUB; hub.title = 'Back to the Hub: every Space in one place';
    var sw = el('button', 'hl-sw ' + extra);
    sw.type = 'button'; sw.setAttribute('aria-haspopup', 'true'); sw.setAttribute('aria-expanded', 'false');
    sw.title = 'Go to another page';
    var label0 = opt('name', document.title || 'This page');
    var nm = el('span', 'hl-nm', label0);
    sw.appendChild(nm); sw.appendChild(el('span', 'hl-car', ' ▾'));
    var pop = el('div', 'hl-pop'); pop.hidden = true; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', 'Places');
    box.appendChild(hub); box.appendChild(sw);
    // the list lives on <body>, fixed: a page's bar is often its own stacking layer (the viewer's .controls), and a
    // side panel above that layer would cover a list kept inside it
    document.body.appendChild(pop);
    if (opt('where', 'end') === 'start') mount.insertBefore(box, mount.firstChild); else mount.appendChild(box);

    var data = null;
    function close() { pop.hidden = true; sw.setAttribute('aria-expanded', 'false'); }
    function openPop() {
      pop.hidden = false; sw.setAttribute('aria-expanded', 'true');
      // keep the list on screen (the switcher may sit near the right edge)
      var b = sw.getBoundingClientRect();
      pop.style.top = Math.round(b.bottom + 6) + 'px';
      pop.style.left = Math.round(Math.max(8, Math.min(box.getBoundingClientRect().left, window.innerWidth - pop.offsetWidth - 8))) + 'px';
    }
    sw.addEventListener('click', function (e) { e.stopPropagation(); if (pop.hidden) openPop(); else close(); });
    document.addEventListener('click', function (e) { if (!pop.hidden && !box.contains(e.target) && !pop.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { close(); sw.focus(); } });

    function draw() {
      pop.textContent = '';
      var here = hereOf(data);
      if (!opt('name', '')) nm.textContent = here ? here.name : label0;
      sw.title = 'Go to another page (this is ' + nm.textContent + ')';
      hub.href = here && here.hub ? here.hub : (data.hub || HUB);   // back to this page's own Space in the Hub
      if (data.hub_live === false) hub.title = 'The Hub is not running: open Hub.app from the Dock or Applications';
      var top = el('a', 'hl-item hl-top'); top.href = data.hub || HUB; top.setAttribute('role', 'menuitem');
      top.appendChild(el('span', 'hl-in', 'Hub: all Spaces'));
      pop.appendChild(top);
      var cols = el('div', 'hl-cols');   // two columns, so the whole list fits a laptop screen without scrolling
      pop.appendChild(cols);
      data.groups.forEach(function (g) {
        var sec = el('div', 'hl-sec');
        sec.appendChild(el('div', 'hl-gh', (g.icon ? g.icon + ' ' : '') + g.name));
        g.items.forEach(function (it) {
          var a = el(it.url ? 'a' : 'span', 'hl-item');
          if (it.url) { a.href = it.url; a.setAttribute('role', 'menuitem'); } else a.className += ' hl-off';
          a.appendChild(el('span', 'hl-in', it.name));
          if (it === here) { a.className += ' hl-here'; a.setAttribute('aria-current', 'page'); a.appendChild(el('span', 'hl-note', 'you are here')); }
          else if (!it.url) a.appendChild(el('span', 'hl-note', 'not running'));
          else if (it.via_hub) a.appendChild(el('span', 'hl-note', 'opens via Hub'));
          sec.appendChild(a);
        });
        cols.appendChild(sec);
      });
      pop.appendChild(el('div', 'hl-foot', 'Esc closes this list'));
    }

    data = { hub: HUB, groups: [] }; draw();   // the Hub line at once; the Spaces fill in when the list arrives
    var url = opt('places', '/api/places');
    if (window.fetch) {
      fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !d.groups) return;
        data = d; draw();
      }).catch(function () {});
    }
    // a page with in-page tabs (the Agent Board's #queued / #usage) changes its address without loading again: pick
    // the Space and tab again then. A page that switches some other way calls HubLink.refresh().
    function refresh() { if (data) draw(); }
    window.addEventListener('hashchange', refresh);
    window.addEventListener('popstate', refresh);
    window.HubLink = { hidden: false, box: box, pop: pop, open: openPop, close: close, refresh: refresh,
      data: function () { return data; }, here: function () { return data && hereOf(data); },
      setData: function (d) { if (d && d.groups) { data = d; draw(); } } };   // setData: for tests
  }

  // build at once when the page's bar is already there (the viewer core puts this tag before its bar fitting), else
  // after the page has loaded
  if (document.body && (!opt('mount', '') || document.querySelector(opt('mount', '')))) build();
  else document.addEventListener('DOMContentLoaded', build);
})();
