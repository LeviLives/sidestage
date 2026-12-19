/*
  Add to calendar (.ics, RFC 5545), shared kit function (v1). Plain script, no libraries.
  Lifted from hangout-planner/app/public/js/widgets/ics.js (utcStamp, escText, fold) and generalised.
  The driving scheduler's feed writer and reader (driving-site-wt-calendar-sync/scheduler/ics.js + ics.py)
  came from the same code.

    KitIcs.icsText(event | [events], {prodId})  -> string
      event = { uid, title, start, end, location, description, url, lat, lng, allDay }
      start/end: Date, ms, or ISO string. Without end: start + 1 hour (allDay: next day).
    KitIcs.download(event | [events], fileName)  saves a .ics file (laptops open it in Calendar)
    KitIcs.fileName(title) -> "saturday-in-the-city.ics"

  iPhone Safari ignores blob/data links and the download attribute (SideStage round 4 found this). For phones,
  serve a REAL .ics file from your site (SideStage's build_web.py writes ics/<id>.ics) and link to it WITHOUT the
  download attribute; Safari then opens Calendar's "Add" sheet. KitIcs.isIOS() tells you which path to take.
*/
(function (root) {
  'use strict';
  var HOUR = 3600000;

  function ms(v) { return v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v); }
  // 2026-12-19T15:00:00Z -> 20261219T150000Z
  function utcStamp(v) { return new Date(ms(v)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function dateStamp(v) { var d = new Date(ms(v)); return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Backslash, semicolon, comma and line breaks need escaping in TEXT values.
  function escText(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  // Fold one content line so no physical line passes 75 bytes (UTF-8). Continuation lines start with a space.
  function fold(line) {
    var out = [], cur = '', bytes = 0;
    for (var ch of line) {
      var n = unescape(encodeURIComponent(ch)).length;
      var limit = out.length === 0 ? 75 : 74;
      if (bytes + n > limit) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += n;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  function eventLines(e, now) {
    var start = ms(e.start);
    var end = e.end != null ? ms(e.end) : start + (e.allDay ? 24 * HOUR : HOUR);
    var L = ['BEGIN:VEVENT', 'UID:' + (e.uid || (start + '-' + Math.random().toString(36).slice(2)) + '@levi-kit'),
      'DTSTAMP:' + utcStamp(now)];
    if (e.allDay) L.push('DTSTART;VALUE=DATE:' + dateStamp(start), 'DTEND;VALUE=DATE:' + dateStamp(end));
    else L.push('DTSTART:' + utcStamp(start), 'DTEND:' + utcStamp(end));
    L.push('SUMMARY:' + escText(e.title || 'Event'));
    if (e.location) L.push('LOCATION:' + escText(e.location));
    if (typeof e.lat === 'number' && typeof e.lng === 'number') L.push('GEO:' + e.lat + ';' + e.lng);
    if (e.description) L.push('DESCRIPTION:' + escText(e.description));
    if (e.url) L.push('URL:' + e.url);
    if (e.alarmMin) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escText(e.title || 'Reminder'),
      'TRIGGER:-PT' + Math.round(e.alarmMin) + 'M', 'END:VALARM');
    L.push('END:VEVENT');
    return L;
  }

  function icsText(events, opts) {
    var list = Array.isArray(events) ? events : [events];
    var o = opts || {};
    var now = o.now != null ? o.now : Date.now();
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:' + (o.prodId || '-//Levi UI kit//EN'), 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    list.forEach(function (e) { lines = lines.concat(eventLines(e, now)); });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function fileName(title) {
    var slug = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return (slug || 'event') + '.ics';
  }

  function isIOS() {
    var n = root.navigator || {};
    return /iP(hone|ad|od)/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
  }

  function download(events, name) {
    var first = Array.isArray(events) ? events[0] : events;
    var blob = new Blob([icsText(events)], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = root.document.createElement('a');
    a.href = url; a.download = name || fileName(first && first.title); a.style.display = 'none';
    root.document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  var api = { icsText: icsText, download: download, fileName: fileName, isIOS: isIOS, utcStamp: utcStamp, escText: escText, fold: fold };
  root.KitIcs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(this);
