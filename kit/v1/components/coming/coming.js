/*
  "Features to come" list (kit 1.9.0). Plain script, no libraries, no network calls except reading the one file you name.
  <link rel="stylesheet" href="/kit/v1/components/coming/coming.css">
  <script src="/kit/v1/components/coming/coming.js"></script>   ->  Kit.coming, window.KitComing

    Kit.coming(el, {src, text, plan, title, height}) -> Promise<{items, done, problems}>
      src     address of one plain markdown file (fetched with the page's own origin), or
      text    the markdown itself
      plan    default address for "Open the plan" (an item's own "plan:" field wins)
      title   heading over the list (default "Features to come")
      height  max height of the scrolling list box (default 320px)
    KitComing.parse(text) -> {items, done, problems}   pure, no page needed (tested under jsc)

  One line per item:
    - [ ] Label of 5 words or fewer | Owner | status | Details: one or two sentences. | asked: 2026-12-21 | plan: /path/or/url
  status is held, queued, building or done. "- [x]" also means done. asked and plan are optional.
  Lines that don't start with "- [" (headings, notes) are ignored, so the file can carry a short intro.
  Done items fold under "Done", one level deeper. Clicking a label opens a floating window with the details,
  owner, status and date asked; "Open the plan" is its primary action, bottom right; Close (Esc) to its left.
  All text goes in with textContent, never as HTML.
*/
(function (root) {
  'use strict';
  var STATUSES = ['held', 'queued', 'building', 'done'];
  var MAX_WORDS = 5;

  function parse(text) {
    var items = [], done = [], problems = [];
    String(text || '').replace(/\r\n/g, '\n').split('\n').forEach(function (line, n) {
      var m = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(line);
      if (!m) return;
      var parts = m[2].split('|').map(function (s) { return s.trim(); });
      var it = { line: n + 1, label: parts[0] || '', owner: parts[1] || '', status: (parts[2] || 'queued').toLowerCase(),
                 details: '', asked: '', plan: '' };
      parts.slice(3).forEach(function (p) {
        var k = /^(details|asked|plan)\s*:\s*(.*)$/i.exec(p);
        if (!k) { it.details = it.details ? it.details + ' | ' + p : p; return; }
        var key = k[1].toLowerCase();
        it[key] = key === 'details' && it.details ? k[2] + ' | ' + it.details : k[2];
      });
      if (!it.label) { problems.push('line ' + it.line + ': no label'); return; }
      if (STATUSES.indexOf(it.status) < 0) { problems.push('line ' + it.line + ': status "' + it.status + '" is not held, queued, building or done'); it.status = 'queued'; }
      if (m[1] !== ' ') it.status = 'done';
      var words = it.label.split(/\s+/);
      it.short = words.length > MAX_WORDS ? words.slice(0, MAX_WORDS).join(' ') + '…' : it.label;
      if (words.length > MAX_WORDS) problems.push('line ' + it.line + ': label has ' + words.length + ' words (5 or fewer)');
      if (it.asked && !/^\d{4}-\d{2}-\d{2}$/.test(it.asked)) problems.push('line ' + it.line + ': asked should be YYYY-MM-DD');
      (it.status === 'done' ? done : items).push(it);
    });
    return { items: items, done: done, problems: problems };
  }

  var doc = root.document;
  function el(tag, cls, text, parent) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  var STATUS_TAG = { held: 'k-tag--warn', queued: 'k-tag--outline', building: 'k-tag--accent', done: 'k-tag--ok' };
  function safeHref(h) { return /^(https?:\/\/|\/|\.{0,2}\/|[\w.-]+\.(md|html)$)/i.test(h || '') && !/^\s*javascript:/i.test(h) ? h : ''; }

  function openWindow(it, opts) {
    var d = el('dialog', 'k-dialog kc-window');
    d.setAttribute('aria-label', it.label);
    el('h2', 'k-h3 kc-wtitle', it.label, d);
    var meta = el('div', 'kc-wmeta', null, d);
    el('span', 'k-tag ' + (STATUS_TAG[it.status] || ''), it.status, meta);
    if (it.owner) el('span', 'kc-owner', 'Owner: ' + it.owner, meta);
    el('span', 'kc-asked', it.asked ? 'Asked ' + it.asked : 'Date asked not given', meta);
    el('p', 'kc-details', it.details || 'No details yet.', d);
    var acts = el('div', 'k-dialog-actions', null, d);
    var close = el('button', 'k-btn k-btn--ghost', 'Close ', acts);
    el('span', 'k-kbd', 'Esc', close);
    var href = safeHref(it.plan || opts.plan);
    var go = el(href ? 'a' : 'button', 'k-btn k-btn--primary', 'Open the plan', acts);
    if (href) { go.href = href; go.target = '_blank'; go.rel = 'noopener'; }
    else { go.disabled = true; go.title = 'No plan linked yet'; }
    doc.body.appendChild(d);
    function done() { d.close(); d.remove(); }
    close.onclick = done;
    d.addEventListener('cancel', function (e) { e.preventDefault(); done(); });
    d.addEventListener('click', function (e) { if (e.target === d) done(); });
    d.showModal();
    (href ? go : close).focus();
    return d;
  }

  function row(it, opts, parent) {
    var b = el('button', 'kc-item', null, parent);
    b.type = 'button';
    el('span', 'kc-label', it.short, b);
    el('span', 'k-tag ' + (STATUS_TAG[it.status] || ''), it.status, b);
    b.title = it.label;
    b.onclick = function () { openWindow(it, opts); };
    return b;
  }

  function render(host, data, opts) {
    host.textContent = '';
    var box = el('section', 'kc', null, host);
    var head = el('div', 'kc-head', null, box);
    el('h3', 'kc-title', opts.title || 'Features to come', head);
    el('span', 'kc-count k-muted', data.items.length ? data.items.length + ' to come' : '', head);
    var list = el('div', 'kc-list k-scroll', null, box);
    list.style.maxHeight = typeof opts.height === 'number' ? opts.height + 'px' : (opts.height || '320px');
    if (!data.items.length && !data.done.length) el('p', 'k-empty kc-empty', 'Nothing planned yet. Add a line to the list file.', list);
    data.items.forEach(function (it) { row(it, opts, list); });
    if (data.done.length) {
      var det = el('details', 'kc-done', null, list);
      el('summary', 'kc-done-sum', 'Done (' + data.done.length + ')', det);
      data.done.forEach(function (it) { row(it, opts, det); });
    }
  }

  function mount(host, opts) {
    opts = opts || {};
    var get = opts.text != null ? Promise.resolve(opts.text)
      : root.fetch(opts.src, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
    return get.then(function (t) {
      var data = parse(t);
      render(host, data, opts);
      if (data.problems.length && root.console) root.console.warn('Kit.coming: ' + data.problems.join('; '));
      return data;
    }, function (err) {
      host.textContent = '';
      el('p', 'k-empty kc-empty', 'Could not read the list (' + err.message + ').', host);
      return { items: [], done: [], problems: [String(err.message)] };
    });
  }

  root.KitComing = { parse: parse, mount: mount, open: openWindow, STATUSES: STATUSES, MAX_WORDS: MAX_WORDS };
  if (doc) { root.Kit = root.Kit || {}; root.Kit.coming = mount; }
})(typeof window !== 'undefined' ? window : globalThis);
