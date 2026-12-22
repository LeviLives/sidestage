/*
  Open-period timing, shared kit function (v1). Plain ES5 script, no libraries, no eval, no inline script needed.
  Lifted from the Study viewer's question timer (~/coursework/viewer/static/timer.js, "open periods", 2026-12-20,
  coursework commit fab52f7) and made general. The coursework viewer is the reference: same clock, same idle rule,
  same rejoin rule, same period shape, so its server (study.py /api/timing) and functions/timing_store.py both read
  what this sends.

  What it records: each stretch of time someone has one item open is a "period":
    {id, f, q, s, e, a}   f = the item (a file path, a reading id), q = the part inside it (a question; "" if none),
                          s / e = local start and end, ISO with the UTC offset ("2026-12-20T08:12:05-05:00"),
                          a = active seconds (only time the page was visible, in front and not idle).
  A period closes when the page is hidden or closed, the window loses focus, nothing moves for idleMs (2 minutes),
  or the item changes. The next counted second opens a new one, except on the same item within joinMs (1 minute),
  where the closed one goes on (a glance at another window does not make a new line).

    var t = KitTiming.start({
      item: 'reads/2026-12-20', sub: '',   // what is being timed now (change it later with t.set(item, sub))
      endpoint: '/api/timing',             // POST {periods:[...]} here; null = no server
      headers: {'X-Study-Token': tok},     // extra request headers (a token), optional
      onPeriods: function (ps) {},         // called with every batch, as well as or instead of the endpoint
      storageKey: 'kitTiming.v1',          // with no endpoint and no onPeriods, periods are kept in localStorage
      idleMs: 120000, joinMs: 60000, saveMs: 5000, maxStep: 5000
    });
    t.set(item, sub)   t.flush()   t.stop()   t.now() -> {item, sub, on, activeMs}   t.stored() -> periods in localStorage

  No script of your own? <script src="kit/v1/functions/timing.js" data-timing-item="reads/today"
  data-timing-endpoint="/api/timing"></script> starts one tracker (data-timing-sub, data-timing-idle-ms,
  data-timing-join-ms, data-timing-storage are read too). Strict CSP pages need only script-src 'self' and, with an
  endpoint, connect-src 'self'.

  Batches a closing page could not confirm wait in localStorage "<storageKey>.unsent" and go up on the next start.
  Every period has an id, so a resent or grown period updates its line on the server, never counts twice.
  KitTiming.core (pure, no page) and KitTiming.day(periods, 'YYYY-MM-DD', gapMin) run under jsc (tests/timing_test.js).
  Plain-words guide: functions/timing - How this works.md.
*/
(function (root) {
  'use strict';

  // ---- core: the pure parts (no DOM, no storage)
  var core = (function () {
    function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k) && k !== '__proto__'; }
    function two(n) { return (n < 10 ? '0' : '') + n; }
    // a time (ms) -> local ISO with the UTC offset, to the second: "2026-12-20T08:12:05-05:00"
    function iso(ms) {
      var d = new Date(ms), z = -d.getTimezoneOffset(), a = Math.abs(z);
      return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + 'T' + two(d.getHours()) + ':' +
        two(d.getMinutes()) + ':' + two(d.getSeconds()) + (z < 0 ? '-' : '+') + two(Math.floor(a / 60)) + ':' + two(a % 60);
    }
    function newId(pre) {
      var s = pre || 'p';
      for (var i = 0; i < 20; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36));
      return s;
    }
    function state() { return { cur: null, last: null, dirty: {} }; }
    // the span from..to (ms) was counted on item f / part q. A different item closes the open period; the same item
    // within joinMs of the last closed one goes on with it.
    function credit(st, f, q, from, to, id, joinMs) {
      var c = st.cur;
      if (!c || c.f !== f || c.q !== q) {
        close(st);
        var l = st.last;
        if (l && l.f === f && l.q === q && from - l.e < joinMs) c = l;
        else c = { id: id, f: f, q: q, s: from, e: to, a: 0 };
        st.cur = c; st.last = null;
      }
      if (to > c.e) c.e = to;
      c.a += to - from;
      st.dirty[c.id] = c;
      return c;
    }
    function close(st) { if (st.cur) { st.last = st.cur; st.cur = null; } }
    // the periods waiting to be sent, as the store keeps them: {id, f, q, s, e, a (whole seconds)}; dirty is emptied
    function take(st) {
      var out = [];
      for (var id in st.dirty) if (own(st.dirty, id)) {
        var c = st.dirty[id];
        out.push({ id: c.id, f: c.f, q: c.q, s: iso(c.s), e: iso(c.e), a: Math.round(c.a / 1000) });
      }
      st.dirty = {};
      return out;
    }
    // how much of the time since `last` counts: never past the idle line, never more than maxStep in one go
    function step(now, last, lastAct, idleMs, maxStep) { return Math.min(Math.min(now, lastAct + idleMs) - last, maxStep); }
    // list (changed in place) + new periods, by id: a known id keeps the earlier start, later end, larger active time
    // (the same rule as timing_store.py merge_periods). Kept in start order, newest `max` kept.
    function merge(list, add, max) {
      var by = {}, i;
      for (i = 0; i < list.length; i++) if (list[i] && typeof list[i].id === 'string') by[list[i].id] = list[i];
      for (i = 0; i < add.length; i++) {
        var n = add[i];
        if (!n || typeof n.id !== 'string') continue;
        var o = own(by, n.id) ? by[n.id] : null;
        if (!o) { o = { id: n.id, f: n.f, q: n.q, s: n.s, e: n.e, a: n.a }; list.push(o); by[n.id] = o; continue; }
        if (Date.parse(n.s) < Date.parse(o.s)) o.s = n.s;
        if (Date.parse(n.e) > Date.parse(o.e)) o.e = n.e;
        if (n.a > o.a) o.a = n.a;
      }
      list.sort(function (x, y) { return Date.parse(x.s) - Date.parse(y.s); });
      if (max && list.length > max) list.splice(0, list.length - max);
      return list;
    }
    return { iso: iso, newId: newId, state: state, credit: credit, close: close, take: take, step: step, merge: merge };
  })();

  // ---- day summary: the same focus blocks as `timing_store.py --day` (periods within gapMin joined)
  function day(periods, date, gapMin) {
    var gap = (gapMin == null ? 10 : gapMin) * 60000, ps = [], blocks = [];
    (periods || []).forEach(function (x) {
      if (x && typeof x.s === 'string' && x.s.slice(0, 10) === date) ps.push({ s: Date.parse(x.s), e: Date.parse(x.e), x: x });
    });
    ps.sort(function (a, b) { return a.s - b.s; });
    ps.forEach(function (p) {
      var b = blocks[blocks.length - 1];
      if (!b || p.s - b._e > gap) { b = { _s: p.s, _e: p.e, start: p.x.s.slice(11, 16), end: p.x.e.slice(11, 16), active_s: 0, items: {} }; blocks.push(b); }
      if (p.e >= b._e) { b._e = p.e; b.end = p.x.e.slice(11, 16); }
      b.active_s += p.x.a;
      b.items[p.x.f] = (b.items[p.x.f] || 0) + p.x.a;
    });
    var total = 0;
    blocks.forEach(function (b) { delete b._s; delete b._e; total += b.active_s; });
    return { day: date, gap_min: gap / 60000, total_active_s: total, blocks: blocks };
  }

  // ---- the tracker (browser only)
  function start(opts) {
    if (typeof document === 'undefined') return null;
    opts = opts || {};
    var cfg = {
      idleMs: opts.idleMs || 120000, joinMs: opts.joinMs || 60000, saveMs: opts.saveMs || 5000, maxStep: opts.maxStep || 5000,
      endpoint: opts.endpoint || null, headers: opts.headers || {}, onPeriods: opts.onPeriods || null,
      storageKey: opts.storageKey || 'kitTiming.v1', localMax: opts.localMax || 5000
    };
    var UNSENT = cfg.storageKey + '.unsent';
    var per = core.state(), cur = { f: null, q: '' };
    var on = false, last = Date.now(), lastAct = Date.now(), lastSave = Date.now(), timers = [], offs = [];

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
    function readList(k) { try { var j = JSON.parse(lsGet(k) || 'null'); return j && Array.isArray(j.periods) ? j.periods : Array.isArray(j) ? j : []; } catch (e) { return []; } }
    function stored() { return readList(cfg.storageKey); }
    function keepLocal(ps) { lsSet(cfg.storageKey, JSON.stringify({ v: 1, periods: core.merge(stored(), ps, cfg.localMax) })); }
    function unsentPut(ps) { lsSet(UNSENT, JSON.stringify(core.merge(readList(UNSENT), ps, cfg.localMax))); }
    function unsentDrop(ps) {
      var ids = {}; ps.forEach(function (p) { ids[p.id] = 1; });
      var left = readList(UNSENT).filter(function (p) { return !ids[p.id]; });
      lsSet(UNSENT, left.length ? JSON.stringify(left) : null);
    }
    function post(ps, keep) {
      var h = { 'Content-Type': 'application/json' };
      for (var k in cfg.headers) if (Object.prototype.hasOwnProperty.call(cfg.headers, k)) h[k] = cfg.headers[k];
      if (keep) unsentPut(ps);   // a closing page may not hear the answer: keep a copy until one comes
      if (typeof fetch !== 'function') { unsentPut(ps); return null; }
      return fetch(cfg.endpoint, { method: 'POST', headers: h, body: JSON.stringify({ periods: ps }), keepalive: !!keep })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); unsentDrop(ps); }, function () { throw new Error('offline'); })
        .then(null, function () { unsentPut(ps); });
    }
    // send what changed since the last save (keep: the page is being hidden or closed)
    function flush(keep) {
      lastSave = Date.now();
      var ps = core.take(per);
      if (!ps.length) return;
      if (cfg.onPeriods) { try { cfg.onPeriods(ps); } catch (e) { /* the app's callback failed; the periods still go on */ } }
      if (cfg.endpoint) post(ps, keep);
      else if (!cfg.onPeriods) keepLocal(ps);
    }
    function activeNow(now) { return !!cur.f && document.visibilityState === 'visible' && document.hasFocus() && now - lastAct < cfg.idleMs; }
    // credit the time since the last call to the item that was open, if the page was active then
    function accrue() {
      var now = Date.now();
      if (on && cur.f) {
        var dt = core.step(now, last, lastAct, cfg.idleMs, cfg.maxStep);
        if (dt > 0) core.credit(per, cur.f, cur.q, last, last + dt, core.newId('p'), cfg.joinMs);
      }
      last = now;
      on = activeNow(now);
      if (!on) core.close(per);   // hidden, not in front, idle, or nothing open: the open period ends
    }
    function set(item, sub) {
      var f = item == null || item === '' ? null : String(item), q = sub == null ? '' : String(sub);
      if (f === cur.f && q === cur.q) return;
      accrue();
      core.close(per);   // another item: a new period
      cur.f = f; cur.q = f ? q : '';
      on = activeNow(Date.now());
    }
    function tick() { accrue(); if (Date.now() - lastSave >= cfg.saveMs) flush(); }
    function activity() { var was = on; lastAct = Date.now(); if (!was && cur.f) accrue(); }   // resume at once
    function listen(t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); }
    var cap = { capture: true, passive: true };
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) { listen(document, ev, activity, cap); });
    listen(document, 'visibilitychange', function () {
      accrue();
      if (document.visibilityState !== 'visible') flush(true); else { last = Date.now(); lastAct = Date.now(); }
    });
    listen(window, 'blur', function () { accrue(); flush(); });
    listen(window, 'focus', function () { accrue(); last = Date.now(); lastAct = Date.now(); on = activeNow(last); });
    listen(window, 'pagehide', function () { accrue(); flush(true); });
    timers.push(setInterval(tick, 1000));
    // periods a closed page could not confirm go up now
    if (cfg.endpoint) { var u = readList(UNSENT); if (u.length) post(u, false); }
    set(opts.item, opts.sub);

    return {
      set: set,
      flush: function () { accrue(); flush(); },
      stop: function () { accrue(); core.close(per); flush(true); timers.forEach(clearInterval); offs.forEach(function (f) { f(); }); timers = []; offs = []; },
      now: function () { var c = per.cur; return { item: cur.f, sub: cur.q, on: on, activeMs: c ? c.a : 0 }; },
      stored: stored,
      cfg: cfg
    };
  }

  // one tracker from the script tag's data-timing-* attributes (for pages that run no script of their own)
  var tag = typeof document !== 'undefined' ? document.currentScript : null;
  var auto = null;
  if (tag && tag.getAttribute('data-timing-item')) {
    var num = function (n) { var v = tag.getAttribute(n); return v ? Number(v) : undefined; };
    auto = start({
      item: tag.getAttribute('data-timing-item'), sub: tag.getAttribute('data-timing-sub') || '',
      endpoint: tag.getAttribute('data-timing-endpoint') || null, storageKey: tag.getAttribute('data-timing-storage') || undefined,
      idleMs: num('data-timing-idle-ms'), joinMs: num('data-timing-join-ms')
    });
  }

  root.KitTiming = { start: start, day: day, core: core, auto: auto, version: '1.0' };
})(typeof window !== 'undefined' ? window : this);
