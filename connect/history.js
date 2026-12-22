/* SideStage listening history (Spotify only). Two parts:
   1. "Keep my listening history": the page sends the refresh token from a fresh Spotify sign-in to SideStage's small
      server (a Cloudflare Worker, history/worker.js). Every 30 minutes it reads your last 50 plays and stores each one.
   2. The past: Spotify's Extended streaming history (a .zip of JSON files you request on spotify.com). It is read
      HERE in the browser and only per-song sums (plays, time, first and last play) are sent to the server.
   Only the random key the server hands back is kept in this browser (localStorage "ss_hist"). */

// Sum Extended streaming history entries per artist and song. Plain function so the tests can run it in Node.
// A play counts when 30 s or more were heard (Spotify's own rule for a stream); all listening time is summed.
function ssSummarizeStreams(lists) {
  const m = new Map(); let from = '', to = '', n = 0, skipped = 0;
  for (const list of lists) for (const s of list || []) {
    const artist = s && s.master_metadata_album_artist_name, track = s && s.master_metadata_track_name, ts = s && s.ts;
    if (!artist || !track || typeof ts !== 'string') { skipped++; continue; }   // podcasts, audiobooks, local files
    const ms = Math.max(0, +s.ms_played || 0), k = artist + '\u0001' + track;
    let r = m.get(k); if (!r) m.set(k, r = [artist, track, 0, 0, ts, ts]);
    if (ms >= 30000) r[2]++;
    r[3] += ms; if (ts < r[4]) r[4] = ts; if (ts > r[5]) r[5] = ts;
    if (!from || ts < from) from = ts; if (ts > to) to = ts; n++;
  }
  return { rows: [...m.values()].filter(r => r[3] > 0), from, to, streams: n, skipped };
}
if (typeof module !== 'undefined') module.exports = { ssSummarizeStreams };

(function () {
if (typeof window === 'undefined') return;
const S = window.SS_SETTINGS || {}, API = String(S.historyApi || '').replace(/\/+$/, ''), KEY = 'ss_hist';
const $ = id => document.getElementById(id);
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} },
  clear() { try { localStorage.removeItem(KEY); } catch (e) {} } };
const E = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const K = s => (window.Engine && Engine.key) ? Engine.key(s) : String(s).toLowerCase().trim();
const day = s => s ? new Date(s).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const when = s => s ? new Date(s).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'not yet';
const dur = ms => { const m = Math.round((ms || 0) / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const plays = n => (n || 0).toLocaleString('en-CA') + (n === 1 ? ' play' : ' plays');

async function call(path, opt = {}) {
  if (!API) throw Error('History tracking is not set up on this page yet.');
  const h = store.get();
  const r = await fetch(API + path, { ...opt, headers: { 'Content-Type': 'application/json', ...(h && path !== '/enrol' ? { Authorization: 'Bearer ' + h.key } : {}) } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/enrol') { store.clear(); cache.clear(); }
  if (!r.ok) throw Error(j.error || ('Server said ' + r.status));
  return j;
}
const cache = new Map();
let pub = null;

const H = window.SS_HISTORY = {
  ready: () => !!API,
  // account dashboard (12-22): this browser's tracking status (tracked plays, last check) from the server
  me: () => call('/me'),
  local: () => store.get(),
  on: () => !!(API && store.get()),
  // after a Spotify sign-in that was started from the "Keep my listening history" button (called by connect.js)
  wanted: () => sessionStorage.getItem('ss_enrol') === '1',
  async enrol(refreshToken) {
    sessionStorage.removeItem('ss_enrol');
    if (!refreshToken) throw Error('Spotify did not give a refresh token. Try again.');
    const j = await call('/enrol', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) });
    store.set({ key: j.key, user: j.user, name: j.name, since: j.since }); cache.clear();
    return j;
  },
  start() {
    if (typeof window.SS_SPOTIFY_START !== 'function') return alert('Spotify sign-in is not available here.');
    sessionStorage.setItem('ss_enrol', '1');
    window.SS_SPOTIFY_START().catch(e => { sessionStorage.removeItem('ss_enrol'); alert(e.message); });
  },
  async artist(name) {
    const k = K(name);
    if (!cache.has(k)) cache.set(k, call('/artist?name=' + encodeURIComponent(name)).catch(e => { cache.delete(k); throw e; }));
    return cache.get(k);
  },
  // Levi's public view: per-artist play counts only
  publicCounts() {
    if (!API) return Promise.resolve({});
    if (!pub) pub = fetch(API + '/public/artists').then(r => r.json()).then(j => {
      const o = {}; for (const [n, c] of Object.entries(j.artists || {})) o[K(n)] = c; return o; }).catch(() => ({}));
    return pub;
  },
  /* Fills the artist profile. box = an empty element in the Summary tab. row(k, v, cls) makes a stat row. */
  publicRow(name, box, row) {
    box.replaceChildren(row('Plays', 'Loading…', 'miss'));
    H.publicCounts().then(c => { const n = c[K(name)];
      box.replaceChildren(row('Plays', n ? plays(n) + ' (Levi\'s tracked plays)' : 'Not tracked yet', n ? '' : 'miss')); });
  },
  fill(name, box, row, recentLast) {
    box.replaceChildren(row('Listening time', 'Loading your history…', 'miss'));
    H.artist(name).then(a => {
      const out = [], imp = a.imported, h = store.get() || {};
      const last = [a.last, recentLast].filter(Boolean).sort().pop();
      out.push(row('Plays', a.plays ? plays(a.plays) : 'None yet', a.plays ? '' : 'miss'));
      out.push(row('Listening time', a.ms ? dur(a.ms) : 'None yet', a.ms ? '' : 'miss'));
      out.push(row(imp ? 'First listen' : 'First tracked play', a.first ? day(a.first) : 'None yet', a.first ? '' : 'miss'));
      out.push(row('Last listen', last ? day(last) : 'None yet', last ? '' : 'miss'));
      out.push(E('p', 'anote', imp
        ? 'From your Spotify history file (' + day(imp.from) + ' to ' + day(imp.to) + ') plus plays tracked since. Times after the file are estimates.'
        : 'Counting since you turned on history on ' + day(h.since || a.tracked.since) + '. Times are estimates. Add your Spotify history file for your first-ever listen.'));
      if (a.top && a.top.length) {
        out.push(E('h3', '', 'Top songs by time'));
        const list = E('div', 'alist');
        for (const [t, ms, n] of a.top) { const r = E('div', 'arow'); r.append(E('b', '', t), E('span', '', dur(ms) + '  ·  ' + plays(n))); list.append(r); }
        out.push(list);
      }
      const more = E('button', 'stat linkrow hrow'); more.type = 'button';
      more.append(E('b', '', 'History settings'), E('span', '', 'Import, check now, delete  ›')); more.onclick = () => H.panel();
      out.push(more);
      box.replaceChildren(...out);
    }).catch(e => box.replaceChildren(row('Listening time', 'History is unavailable right now (' + e.message + ')', 'miss')));
  },

  /* The settings panel, in the page's own dialog */
  async panel(msg) {
    const modal = $('modal'), body = $('body');
    $('section').textContent = 'SPOTIFY  /  LISTENING HISTORY';
    body.replaceChildren(E('h2', '', 'Listening history'));
    if (!modal.open) modal.showModal();
    const btn = (label, fn, primary) => { const b = E('button', primary ? 'go' : 'outline', label); b.type = 'button'; b.onclick = fn; body.append(b); return b; };
    const p = t => body.append(E('p', 'anote', t));
    if (msg) body.append(E('p', 'hmsg', msg));
    if (!API) { p('History tracking is not switched on for this page yet.'); return; }
    if (!store.get()) {
      p('Spotify only shares your last 50 plays. To show total listening time and your first listen, SideStage can keep a record for you.');
      const ul = E('ul', 'hlist');
      ['What is kept: the song, the artist, when each play ended and about how long you listened.',
       'Where: SideStage\'s small server on Cloudflare, run by Levi. Your Spotify sign-in is stored encrypted and is used only to read your recently played list every 30 minutes.',
       'Who sees it: only you, in this browser. Levi\'s own page shows his play counts per artist, never yours.',
       'Stop any time: "Turn off and delete" removes your sign-in and every stored play at once.'].forEach(t => ul.append(E('li', '', t)));
      body.append(ul);
      btn('Keep my listening history', () => H.start(), true);
      p('This opens Spotify sign-in once more so SideStage gets permission to keep reading your plays.');
      return;
    }
    const rows = E('div', 'facts'); body.append(rows);
    const row = (k, v, cls) => { const r = E('div', 'stat' + (cls ? ' ' + cls : '')); r.append(E('b', '', k), E('span', '', v)); rows.append(r); };
    row('Status', 'Loading…', 'miss');
    let me;
    try { me = await call('/me'); } catch (e) { rows.replaceChildren(); row('Status', e.message, 'miss'); if (!store.get()) btn('Keep my listening history', () => H.start(), true); return; }
    rows.replaceChildren();
    row('Spotify account', me.name || me.user);
    row('Status', me.status === 'on' ? 'Tracking every 30 minutes' : 'Paused, Spotify sign-in was removed', me.status === 'on' ? '' : 'miss');
    row('Tracking since', day(me.since));
    row('Last check', when(me.last_poll) + (me.last_error ? ' (failed, will retry)' : ''));
    row('Plays tracked', (me.tracked_plays || 0).toLocaleString('en-CA'));
    row('History file', me.import ? day(me.import.from) + ' to ' + day(me.import.to) : 'Not added yet', me.import ? '' : 'miss');
    if (me.status !== 'on') btn('Reconnect Spotify', () => H.start(), true);

    body.append(E('h3', '', 'Add your past listening'));
    p('Spotify keeps your whole history but only sends it on request. On spotify.com go to Account, then Privacy settings (spotify.com/account/privacy). Under "Download your data", tick "Extended streaming history" and press "Request data", then confirm in the email. Spotify says it can take up to 30 days. When the email arrives, download the .zip and pick it here (the whole .zip, or all its JSON files at once; a new pick replaces the last one). It is read in this browser, and only totals per song are sent.');
    const file = E('input'); file.type = 'file'; file.accept = '.zip,.json,application/zip,application/json'; file.multiple = true; file.className = 'hfile';
    const status = E('p', 'anote', '');
    file.onchange = () => H.importFiles([...file.files], t => status.textContent = t).then(r => H.panel('Added ' + r.streams.toLocaleString('en-CA') + ' plays from ' + day(r.from) + ' to ' + day(r.to) + '.'))
      .catch(e => status.textContent = 'Could not read that file: ' + e.message);
    const lab = E('label', 'outline hpick', 'Choose the Spotify .zip or JSON files'); lab.append(file); body.append(lab, status);

    body.append(E('h3', '', 'Manage'));
    btn('Check for new plays now', async e => { e.target.disabled = true; try { const r = await call('/poll', { method: 'POST' }); cache.clear(); H.panel(r.error ? 'Check failed: ' + r.error : 'Added ' + plays(r.added) + '.'); } catch (x) { H.panel(x.message); } });
    btn('Turn off and delete my history', async () => {
      if (!confirm('Delete your Spotify sign-in and every stored play from SideStage\'s server? This cannot be undone.')) return;
      try { await call('/me', { method: 'DELETE' }); store.clear(); cache.clear(); H.panel('Deleted. Nothing about your listening is stored on SideStage\'s server now.'); }
      catch (e) { H.panel('Delete failed: ' + e.message); } });
  },

  /* Read a Spotify data .zip (or the JSON files inside it), sum per song, send in batches of 500 */
  async importFiles(files, say) {
    const lists = [];
    for (const f of files) {
      if (/\.zip$/i.test(f.name) || f.type.includes('zip')) {
        say('Opening ' + f.name + '…');
        for (const [name, text] of await unzipJson(f, n => /Streaming_History/i.test(n) && !/Video/i.test(n))) { say('Reading ' + name.split('/').pop() + '…'); lists.push(JSON.parse(text)); }
      } else { say('Reading ' + f.name + '…'); lists.push(JSON.parse(await f.text())); }
    }
    const s = ssSummarizeStreams(lists);
    if (!s.rows.length) throw Error('no song plays found. Pick the Extended streaming history files (Streaming_History_Audio_…json).');
    for (let i = 0; i < s.rows.length; i += 500) {
      say('Sending ' + Math.min(i + 500, s.rows.length).toLocaleString('en-CA') + ' of ' + s.rows.length.toLocaleString('en-CA') + ' songs…');
      await call('/import', { method: 'POST', body: JSON.stringify({ reset: i === 0, from: s.from, to: s.to, rows: s.rows.slice(i, i + 500) }) });
    }
    cache.clear();
    return s;
  },
};

/* Catch-up: opening the page also reads the last 50 plays (at most every 20 minutes). The 30-minute cron does
   the same on the server; this covers the time before the cron is switched on, and costs one request. */
if (H.on()) { let t = 0; try { t = +localStorage.getItem('ss_hist_poll') || 0; } catch (e) {}
  if (Date.now() - t > 20 * 60 * 1000) { try { localStorage.setItem('ss_hist_poll', String(Date.now())); } catch (e) {}
    call('/poll', { method: 'POST' }).then(() => cache.clear()).catch(() => {}); } }

/* Minimal .zip reader: finds entries in the central directory and inflates them with the browser's own
   DecompressionStream (no library). Handles "stored" and "deflate" entries, which is what Spotify's zip uses. */
async function unzipJson(file, want, none) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw Error('not a zip file');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true), out = [];
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true),
      xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    if (!/\.json$/i.test(name) || !want(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = buf.subarray(start, start + csize);
    let text;
    if (method === 0) text = new TextDecoder().decode(data);
    else if (method === 8) text = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    else throw Error('unsupported zip compression in ' + name);
    out.push([name, text]);
  }
  if (!out.length) throw Error(none || 'no Streaming_History JSON files in this zip');
  return out;
}
// also used by "Shows I went to" (went.js) to read a Wallet pass (.pkpass is a zip with pass.json inside)
window.SS_UNZIP = unzipJson;
})();
