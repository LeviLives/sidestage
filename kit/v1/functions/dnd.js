/* KitDnd: drag and drop for kit pages (kit 1.13.0).
   Two parts, both usable alone.

   1. Day grid math (pure, no page): lifted as it is from the driving scheduler's dnd.js
      (~/driving-site/scheduler/public/dnd.js, window.GYDrag). snap, minuteAt, clampStart, moveTo, resizeEnd,
      atMinute, minuteOfDay. The scheduler's lesson rules (canDrag, dropProblem) stay in the scheduler.
   2. Moving items between zones (columns, lists, stages):
      - step(list, cur, dir)       pure: the neighbour of cur in list (dir -1 or +1), or cur at either end
      - zoneAt(x, y, rects)        pure: the index of the rect that holds the point, or -1
      - between(root, opts)        page: pointer drag of items between zones; mouse, pen and touch
        opts: item  CSS selector of draggable items (inside root)
              zone  CSS selector of drop zones (inside root)
              onDrop(itemEl, zoneEl, fromZoneEl)   called when an item is dropped on a different zone
              canDrag(itemEl)       optional, return false to keep an item still
              threshold             px of movement before a mouse drag starts (default 6)
              holdMs                touch: hold this long before a drag starts, so a swipe still scrolls (default 260)
              scroll                optional element that scrolls by itself while the pointer is near its top or
                                    bottom edge (a phone layout where the columns stack)
        Classes it sets: k-dnd-dragging on the item while it moves, k-dnd-over on the zone under the pointer,
        k-dnd-active on root during a drag. The floating copy is styled inline, so no CSS is needed.
        A click right after a drag is swallowed, so dropping a button-card doesn't also open it.
        Returns { destroy() }.
   Keyboard: pair it with step() (for example [ and ] move the selected item one zone), and label the keys. */
(function (root) {
'use strict';

// ---------------------------------------------------------------- 1. day grid math (from the scheduler)
var STEP = 15;      // everything lands on a quarter hour
var MIN_LEN = 15;   // a resize never makes an item shorter than this
var DAY = 24 * 60;

function snap(min, step) { step = step || STEP; return Math.round(min / step) * step; }
function minuteAt(topPx, hourPx, h0, step) { return snap(h0 * 60 + (topPx / hourPx) * 60, step); }
function clampStart(min, lenMin, lo, hi) {
  lo = lo == null ? 0 : lo; hi = hi == null ? DAY : hi;
  if (hi - lo < lenMin) { lo = 0; hi = DAY; }
  return Math.max(lo, Math.min(hi - lenMin, min));
}
function moveTo(topPx, hourPx, h0, h1, lenMin, step) {
  var s = clampStart(minuteAt(topPx, hourPx, h0, step), lenMin, h0 * 60, h1 * 60);
  return { startMin: s, endMin: s + lenMin };
}
function resizeEnd(startMin, endMin, dyPx, hourPx, step, hi) {
  hi = hi == null ? DAY : hi;
  var e = snap(endMin + (dyPx / hourPx) * 60, step);
  return Math.max(startMin + MIN_LEN, Math.min(hi, e));
}
function atMinute(ymdS, min) {
  var a = ymdS.split('-');
  return new Date(+a[0], a[1] - 1, +a[2], Math.floor(min / 60), min % 60, 0, 0);
}
function minuteOfDay(d) { return d.getHours() * 60 + d.getMinutes(); }

// ---------------------------------------------------------------- 2. between zones
function step(list, cur, dir) {
  var i = list.indexOf(cur);
  if (i < 0) return cur;
  var j = Math.max(0, Math.min(list.length - 1, i + (dir < 0 ? -1 : 1)));
  return list[j];
}

function zoneAt(x, y, rects) {
  for (var i = 0; i < rects.length; i++) {
    var r = rects[i];
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return i;
  }
  return -1;
}

function between(rootEl, opts) {
  var doc = rootEl.ownerDocument, win = doc.defaultView;
  var threshold = opts.threshold == null ? 6 : opts.threshold;
  var holdMs = opts.holdMs == null ? 260 : opts.holdMs;
  var s = null;           // the current press: {item, from, x0, y0, dx, dy, ghost, over, timer, armed, touch, id}
  var swallowUntil = 0;

  function closest(el, sel) { return el && el.closest ? el.closest(sel) : null; }

  function start() {
    var r = s.item.getBoundingClientRect();
    s.dx = s.x0 - r.left; s.dy = s.y0 - r.top;
    var g = s.item.cloneNode(true);
    g.removeAttribute('id');
    g.setAttribute('aria-hidden', 'true');
    g.style.cssText += ';position:fixed;left:0;top:0;margin:0;z-index:1000;pointer-events:none;box-sizing:border-box;' +
      'width:' + r.width + 'px;opacity:0.92;transform:translate(' + r.left + 'px,' + r.top + 'px) rotate(2deg);' +
      'box-shadow:0 12px 28px rgba(0,0,0,0.18);transition:none;';
    doc.body.appendChild(g);
    s.ghost = g; s.dragging = true;
    s.item.classList.add('k-dnd-dragging');
    rootEl.classList.add('k-dnd-active');
    if (opts.scroll) s.raf = win.requestAnimationFrame(autoScroll);
  }

  function autoScroll() {
    if (!s || !s.dragging || !opts.scroll) return;
    var r = opts.scroll.getBoundingClientRect(), edge = 56, v = 0;
    if (s.y < r.top + edge) v = -Math.ceil((r.top + edge - s.y) / 4);
    else if (s.y > r.bottom - edge) v = Math.ceil((s.y - (r.bottom - edge)) / 4);
    if (v) { opts.scroll.scrollTop += v; move(s.x, s.y); }
    s.raf = win.requestAnimationFrame(autoScroll);
  }

  function move(x, y) {
    s.ghost.style.transform = 'translate(' + (x - s.dx) + 'px,' + (y - s.dy) + 'px) rotate(2deg)';
    var zones = Array.prototype.slice.call(rootEl.querySelectorAll(opts.zone));
    var i = zoneAt(x, y, zones.map(function (z) { return z.getBoundingClientRect(); }));
    var over = i >= 0 ? zones[i] : null;
    if (over !== s.over) {
      if (s.over) s.over.classList.remove('k-dnd-over');
      if (over) over.classList.add('k-dnd-over');
      s.over = over;
    }
  }

  function end(drop) {
    if (!s) return;
    var st = s; s = null;
    clearTimeout(st.timer);
    if (st.raf) win.cancelAnimationFrame(st.raf);
    doc.removeEventListener('pointermove', onMove);
    doc.removeEventListener('pointerup', onUp);
    doc.removeEventListener('pointercancel', onCancel);
    doc.removeEventListener('touchmove', onTouchMove, { passive: false });
    if (!st.dragging) return;
    st.ghost.remove();
    st.item.classList.remove('k-dnd-dragging');
    rootEl.classList.remove('k-dnd-active');
    if (st.over) st.over.classList.remove('k-dnd-over');
    swallowUntil = Date.now() + 400;
    if (drop && st.over && st.over !== st.from && opts.onDrop) opts.onDrop(st.item, st.over, st.from);
  }

  function onDown(e) {
    if (s || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var item = closest(e.target, opts.item);
    if (!item || !rootEl.contains(item)) return;
    if (opts.canDrag && opts.canDrag(item) === false) return;
    s = { item: item, from: closest(item, opts.zone), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      id: e.pointerId, touch: e.pointerType === 'touch', dragging: false, over: null };
    if (s.touch) {
      // Touch: a hold starts the drag, so a quick swipe still scrolls the column.
      s.timer = setTimeout(function () { if (s && !s.dragging) { start(); move(s.x, s.y); } }, holdMs);
    }
    doc.addEventListener('pointermove', onMove);
    doc.addEventListener('pointerup', onUp);
    doc.addEventListener('pointercancel', onCancel);
    doc.addEventListener('touchmove', onTouchMove, { passive: false });
  }

  function onMove(e) {
    if (!s || e.pointerId !== s.id) return;
    s.x = e.clientX; s.y = e.clientY;
    var far = Math.abs(s.x - s.x0) + Math.abs(s.y - s.y0);
    if (!s.dragging) {
      if (s.touch) { if (far > 10) end(false); return; }   // moved before the hold: it's a scroll
      if (far < threshold) return;
      start();
    }
    e.preventDefault();
    move(s.x, s.y);
  }
  function onTouchMove(e) { if (s && s.dragging) e.preventDefault(); }   // keep the page still while a card is held
  function onUp(e) { if (s && e.pointerId === s.id) end(true); }
  function onCancel(e) { if (s && e.pointerId === s.id) end(false); }
  function onClick(e) { if (Date.now() < swallowUntil) { e.preventDefault(); e.stopPropagation(); } }
  function onKey(e) { if (s && e.key === 'Escape') { s.over && s.over.classList.remove('k-dnd-over'); s.over = null; end(false); } }
  function onContext(e) { if (s && s.touch) e.preventDefault(); }   // a long press shouldn't open the phone's menu

  rootEl.addEventListener('pointerdown', onDown);
  rootEl.addEventListener('click', onClick, true);
  rootEl.addEventListener('contextmenu', onContext);
  doc.addEventListener('keydown', onKey);
  return {
    destroy: function () {
      end(false);
      rootEl.removeEventListener('pointerdown', onDown);
      rootEl.removeEventListener('click', onClick, true);
      rootEl.removeEventListener('contextmenu', onContext);
      doc.removeEventListener('keydown', onKey);
    }
  };
}

root.KitDnd = { version: '1.13.0', STEP: STEP, MIN_LEN: MIN_LEN, snap: snap, minuteAt: minuteAt, clampStart: clampStart,
  moveTo: moveTo, resizeEnd: resizeEnd, atMinute: atMinute, minuteOfDay: minuteOfDay,
  step: step, zoneAt: zoneAt, between: between };
})(typeof window !== 'undefined' ? window : this);
