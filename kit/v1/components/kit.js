/*
  Levi's UI kit, small helpers (v1). Plain script, no libraries, no network calls.
  <script src="/kit/v1/components/kit.js"></script>  ->  window.Kit

    Kit.tabs(root)                       wire .k-tabs/.k-tab + .k-tabpanel (aria-controls); remembers the tab in the URL hash
    Kit.pager(el, {pages, current, onGo, slots, ends, noun})   SideStage pager: neighbours only, fixed slots, First/Last below
    Kit.toast(text, ms)                  a short message at the bottom
    Kit.confirm({title, text, ok, cancel}) -> Promise<boolean>   a kit dialog instead of window.confirm
    Kit.copyText(text) -> Promise<boolean>
    Kit.shareLink({url, title, text}) -> Promise<'shared'|'copied'|'failed'>   phone share sheet, else copy
    Kit.avatar(name, {src, size}) -> element   rounded-square avatar with initials and a steady colour per name
    Kit.theme(name)                      set data-kit-theme on <html> (paper, cream, doodle, sidestage)

  Also: any <details class="k-more"> closes when you click outside it or press Esc.
*/
(function (root) {
  'use strict';
  var doc = root.document;

  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- tabs ----------
  function tabs(rootEl) {
    var list = rootEl.querySelector('.k-tabs');
    if (!list) return;
    var all = Array.prototype.slice.call(list.querySelectorAll('.k-tab'));
    function show(tab, fromHash) {
      all.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var p = doc.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (!fromHash && tab.dataset.hash) {
        var h = new URLSearchParams(location.hash.slice(1));
        h.set('tab', tab.dataset.hash);
        history.replaceState(null, '', '#' + h.toString());
      }
    }
    list.setAttribute('role', 'tablist');
    all.forEach(function (t, i) {
      t.setAttribute('role', 'tab');
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        var n = all[(i + d + all.length) % all.length];
        n.focus(); show(n);
      });
    });
    var want = new URLSearchParams(location.hash.slice(1)).get('tab');
    var start = all.filter(function (t) { return t.dataset.hash === want; })[0] ||
      all.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || all[0];
    if (start) show(start, true);
  }

  // ---------- pager ----------
  // pages: how many; current: 0-based; onGo(i): called only for a different page; slots: number slots (7 default).
  function pager(p, o) {
    var n = o.pages, cur = o.current, SL = Math.min(o.slots || 7, n), noun = o.noun || 'Page';  // slots never exceed pages, so short lists stay compact
    p.classList.add('k-pager');
    p.setAttribute('aria-label', o.label || 'Pages');
    p.hidden = n < 2;
    if (n < 2) return;
    function go(i) { if (i !== cur && i >= 0 && i < n) o.onGo(i); }
    function btn(label, i, cls, aria) {
      var b = el('button', cls || '', label);
      b.type = 'button';
      b.addEventListener('click', function () { go(i); });
      if (aria) b.setAttribute('aria-label', aria);
      return b;
    }
    var row = el('div', 'k-pager-row');
    var prev = btn('‹', cur - 1, 'k-pg-nav', 'Previous ' + noun.toLowerCase());
    prev.disabled = cur === 0;
    row.appendChild(prev);
    var a = Math.max(0, Math.min(cur - Math.floor(SL / 2), n - SL));
    for (var k = 0; k < SL; k++) {
      var i = a + k;
      if (i >= n) { row.appendChild(el('span', 'k-pg-slot-empty')); continue; }
      var b = btn(String(i + 1), i, 'k-pg-slot', noun + ' ' + (i + 1));
      if (i === cur) b.setAttribute('aria-current', 'page');
      row.appendChild(b);
    }
    var next = btn('›', cur + 1, 'k-pg-nav', 'Next ' + noun.toLowerCase());
    next.disabled = cur === n - 1;
    row.appendChild(next);
    var kids = [row];
    if (o.ends !== false) {
      var e = el('div', 'k-pg-ends');
      var f = btn('First', 0, '', 'First ' + noun.toLowerCase());
      var l = btn('Last · ' + n, n - 1, '', 'Last ' + noun.toLowerCase() + ', ' + n);
      f.disabled = cur === 0; l.disabled = cur === n - 1;
      e.appendChild(f); e.appendChild(l);
      e.style.visibility = n > SL ? '' : 'hidden';
      kids.push(e);
    }
    p.replaceChildren.apply(p, kids);
  }

  // ---------- toast ----------
  // toast(text), toast(text, ms) or toast(text, {ms, kind: 'error'})   (error kind added in 1.2.0)
  function toast(text, ms) {
    var kind = '';
    if (ms && typeof ms === 'object') { kind = ms.kind || ''; ms = ms.ms; }
    var r = doc.querySelector('.k-toast-root');
    if (!r) { r = el('div', 'k-toast-root'); r.setAttribute('aria-live', 'polite'); doc.body.appendChild(r); }
    var t = el('div', 'k-toast' + (kind ? ' k-toast--' + kind : ''), text);
    if (kind === 'error') { t.setAttribute('role', 'alert'); }
    r.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 300); }, ms || 2200);
  }

  // ---------- dialog ----------
  function confirmDialog(o) {
    return new Promise(function (resolve) {
      var d = el('dialog', 'k-dialog');
      var h = el('h2', 'k-h3', o.title || 'Are you sure?');
      d.appendChild(h);
      if (o.text) d.appendChild(el('p', 'k-muted', o.text));
      var acts = el('div', 'k-dialog-actions');
      var no = el('button', 'k-btn k-btn--ghost', o.cancel || 'Cancel');
      no.appendChild(el('span', 'k-kbd', 'Esc'));   // Esc works here, so it is labelled (shortcut rule)
      var yes = el('button', 'k-btn ' + (o.danger ? 'k-btn--danger' : 'k-btn--primary'), o.ok || 'OK');
      acts.appendChild(no); acts.appendChild(yes); d.appendChild(acts);
      doc.body.appendChild(d);
      function done(v) { d.close(); d.remove(); resolve(v); }
      no.onclick = function () { done(false); };
      yes.onclick = function () { done(true); };
      d.addEventListener('cancel', function (e) { e.preventDefault(); done(false); });
      d.addEventListener('click', function (e) { if (e.target === d) done(false); });  // tap the dim background
      d.showModal();
      yes.focus();
    });
  }

  // ---------- copy and share ----------
  function copyText(value) {
    if (root.navigator.clipboard && root.isSecureContext) {
      return root.navigator.clipboard.writeText(value).then(function () { return true; }, fallback);
    }
    return Promise.resolve(fallback());
    function fallback() {
      var ta = el('textarea');
      ta.value = value; ta.style.cssText = 'position:fixed;opacity:0';
      doc.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    }
  }
  // On phones the share sheet; on a laptop (or if the sheet is cancelled for an error) copy the link.
  function shareLink(o) {
    var nav = root.navigator;
    var coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
    if (nav.share && coarse) {
      return nav.share({ url: o.url, title: o.title, text: o.text }).then(function () { return 'shared'; }, function (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        return copyText(o.url).then(function (ok) { return ok ? 'copied' : 'failed'; });
      });
    }
    return copyText(o.url).then(function (ok) {
      if (ok) toast('Link copied');
      return ok ? 'copied' : 'failed';
    });
  }

  // ---------- avatar ----------
  function hueOf(name) {
    var h = 0, s = String(name || '?');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 360;
  }
  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function avatar(name, o) {
    o = o || {};
    var a = el('span', 'k-avatar' + (o.size ? ' k-avatar--' + o.size : ''));
    a.style.setProperty('--hue', hueOf(name));
    a.setAttribute('aria-label', name);
    if (o.src) { var img = el('img'); img.src = o.src; img.alt = ''; a.appendChild(img); }
    else a.textContent = initials(name);
    return a;
  }

  function theme(name) {
    if (name) doc.documentElement.setAttribute('data-kit-theme', name);
    else doc.documentElement.removeAttribute('data-kit-theme');
  }

  // Esc closes an open More menu, so each open panel says so (shortcut rule: label it or don't have it)
  doc.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d.open || !d.classList || !d.classList.contains('k-more')) return;
    var panel = d.querySelector('.k-more-panel');
    if (panel && !panel.querySelector('.k-more-hint')) {
      var hint = el('span', 'k-more-hint');
      hint.appendChild(el('span', 'k-kbd', 'Esc'));
      hint.appendChild(doc.createTextNode(' closes this menu'));
      panel.appendChild(hint);
    }
  }, true);

  // close open More menus on an outside click or Esc
  doc.addEventListener('click', function (e) {
    Array.prototype.forEach.call(doc.querySelectorAll('details.k-more[open]'), function (d) {
      if (!d.contains(e.target)) d.open = false;
    });
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    Array.prototype.forEach.call(doc.querySelectorAll('details.k-more[open]'), function (d) { d.open = false; });
  });

  root.Kit = { version: '1.2.0', tabs: tabs, pager: pager, toast: toast, confirm: confirmDialog, copyText: copyText,
    shareLink: shareLink, avatar: avatar, hueOf: hueOf, initials: initials, theme: theme };
})(this);
