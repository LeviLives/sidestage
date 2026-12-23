/*
  e-Transfer pay card (kit 1.11.0, DRAFT: held for Levi's trust-UI review before any site uses it live).
  Plain script, no libraries, no network calls. It never asks for, stores or sends bank details: it copies text to the
  clipboard and opens the bank's own sign-in page (or its app, where the bank's own app-link file covers that page).

  <link rel="stylesheet" href="/kit/v1/components/etransfer/etransfer.css">
  <script src="/kit/v1/components/kit.js"></script>             (optional: Kit.copyText and Kit.toast are used if present)
  <script src="/kit/v1/components/etransfer/etransfer.js"></script>   ->  Kit.etransfer, window.KitEtransfer

    Kit.etransfer(el, {to_name, to_email, amount, memo, banks, title, storageKey}) -> {el, pick(id), copy(what)}
      to_name     who gets the money, shown in the heading ("Pay Lin")
      to_email    the Interac e-Transfer email to copy (required)
      amount      number in dollars (optional; shown and copyable)
      memo        message to paste in the bank's memo field (optional)
      banks       optional list to replace the directory, or {add:[...], only:['rbc','td']} to adjust it
      storageKey  localStorage key for the remembered bank id (default "kit.etransfer.bank"); only the bank's id is kept
    KitEtransfer.BANKS, .resolveBanks(opt), .linkFor(bank, ua), .formatAmount(n), .validate(opts), .detailsText(opts)
      pure, no page needed (tested under jsc)
*/
(function (root) {
  'use strict';

  // The directory. web = the bank's official online-banking sign-in page (driving site list, each checked to load on
  // 12-19). app = a page the bank's own apple-app-site-association / assetlinks.json file lists for its app, so a tap
  // on a phone with the app opens the app, and without it the same address opens the website. Only set where that
  // page is a plain sign-in or launch page. Sources and what is unconfirmed: README.md, "Bank links".
  var BANKS = [
    { id: 'rbc', name: 'RBC Royal Bank', short: 'RBC', color: '#005daa', web: 'https://secure.royalbank.com/statics/login-service-ui/index#/full/signin?LANGUAGE=ENGLISH' },
    { id: 'td', name: 'TD', short: 'TD', color: '#1a8a3a', web: 'https://easyweb.td.com/' },
    { id: 'scotiabank', name: 'Scotiabank', short: 'S', color: '#d8202c', web: 'https://auth.scotiaonline.scotiabank.com/online' },
    { id: 'bmo', name: 'BMO', short: 'BMO', color: '#0075be', web: 'https://www1.bmo.com/banking/digital/login', app: 'https://www1.bmo.com/launch-app' },
    { id: 'cibc', name: 'CIBC', short: 'CIBC', color: '#b5203a', web: 'https://www.cibconline.cibc.com/ebm-resources/online-banking/client/index.html#/auth/signon' },
    { id: 'national', name: 'National Bank', short: 'NB', color: '#c8102e', web: 'https://app.bnc.ca/' },
    { id: 'desjardins', name: 'Desjardins', short: 'D', color: '#00874e', web: 'https://accweb.mouv.desjardins.com/identifiantunique/identification' },
    { id: 'tangerine', name: 'Tangerine', short: 'T', color: '#e0760b', web: 'https://www.tangerine.ca/app/#/login' },
    { id: 'simplii', name: 'Simplii Financial', short: 'Si', color: '#5b3a8c', web: 'https://online.simplii.com/ebm-resources/public/client/web/index.html#/signon' },
    { id: 'eq', name: 'EQ Bank', short: 'EQ', color: '#3b3b58', web: 'https://secure.eqbank.ca/login', app: 'https://secure.eqbank.ca/login' }
  ];
  var STORE = 'kit.etransfer.bank';
  var EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

  function resolveBanks(opt) {
    if (Array.isArray(opt)) return opt.filter(function (b) { return b && b.id && b.name && safeHref(b.web); });
    var list = BANKS.slice();
    if (opt && opt.only) list = list.filter(function (b) { return opt.only.indexOf(b.id) >= 0; });
    if (opt && opt.add) list = list.concat(opt.add.filter(function (b) { return b && b.id && b.name && safeHref(b.web); }));
    return list;
  }
  function safeHref(h) { return /^https:\/\/[^\s"'<>]+$/i.test(h || '') ? h : ''; }
  function isPhone(ua) { return /iPhone|iPad|iPod|Android/i.test(ua || ''); }
  // Phones get the app link when the bank has one (it falls back to the website by itself); laptops get the website.
  function linkFor(bank, ua) { return safeHref(isPhone(ua) && bank.app ? bank.app : bank.web); }

  function formatAmount(n) {
    if (n == null || n === '' || isNaN(Number(n))) return '';
    var v = Math.round(Number(n) * 100) / 100;
    var parts = v.toFixed(2).split('.');
    return '$' + parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + parts[1];
  }
  function plainAmount(n) { return formatAmount(n).replace(/[$,]/g, ''); }

  function validate(o) {
    var p = [];
    o = o || {};
    if (!o.to_email || !EMAIL.test(String(o.to_email).trim())) p.push('to_email is missing or not an email');
    if (o.amount != null && o.amount !== '' && (isNaN(Number(o.amount)) || Number(o.amount) <= 0)) p.push('amount should be a number above 0');
    if (o.memo && String(o.memo).length > 400) p.push('memo is over 400 characters (most banks cut it)');
    return p;
  }
  function detailsText(o) {
    var lines = ['Send to: ' + String(o.to_email).trim()];
    if (formatAmount(o.amount)) lines.push('Amount: ' + formatAmount(o.amount));
    if (o.memo) lines.push('Message: ' + o.memo);
    return lines.join('\n');
  }

  // ---------- page part ----------
  var doc = root.document;
  function el(tag, cls, text, parent) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svg(path, cls) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls || 'ket-ico');
    var p = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', path); s.appendChild(p);
    return s;
  }
  var ICON = {
    lock: 'M7 10V7a5 5 0 0 1 10 0v3M5.5 10h13v10h-13z M12 14v2.5',
    copy: 'M9 9h10v11H9z M5 15V4h10',
    check: 'M5 12.5l4.5 4.5L19 7',
    out: 'M14 5h5v5 M19 5l-8 8 M17 14v5H5V7h5'
  };
  function store(key, v) {
    try { if (v === undefined) return root.localStorage.getItem(key); root.localStorage.setItem(key, v); } catch (e) { return null; }
  }
  function copyText(t) {
    if (root.Kit && root.Kit.copyText) return root.Kit.copyText(t);
    if (root.navigator && root.navigator.clipboard && root.isSecureContext) return root.navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; });
    return Promise.resolve(false);
  }

  function mount(host, o) {
    o = o || {};
    var problems = validate(o);
    host.textContent = '';
    var box = el('section', 'ket', null, host);
    box.setAttribute('aria-label', 'Pay by Interac e-Transfer');
    if (problems.indexOf('to_email is missing or not an email') >= 0) {
      el('p', 'k-empty', 'Payment details are not set up yet (no e-Transfer email).', box);
      if (root.console) root.console.warn('Kit.etransfer: ' + problems.join('; '));
      return { el: box, problems: problems };
    }
    if (problems.length && root.console) root.console.warn('Kit.etransfer: ' + problems.join('; '));
    var banks = resolveBanks(o.banks);
    var key = o.storageKey || STORE;
    var chosen = null;
    var saved = store(key);
    banks.forEach(function (b) { if (b.id === saved) chosen = b; });
    var email = String(o.to_email).trim();
    var ua = root.navigator ? root.navigator.userAgent : '';

    // Head: who and how much
    var head = el('header', 'ket-head', null, box);
    var who = el('div', 'ket-who', null, head);
    el('p', 'ket-kicker', 'Interac e-Transfer', who);
    el('h2', 'ket-title', o.title || ('Pay ' + (o.to_name || 'by e-Transfer')), who);
    if (formatAmount(o.amount)) el('p', 'ket-amount', formatAmount(o.amount), head);

    // Step 1: bank
    var s1 = el('div', 'ket-step', null, box);
    var s1h = el('div', 'ket-step-head', null, s1);
    el('span', 'ket-num', '1', s1h);
    el('h3', 'ket-step-title', 'Your bank', s1h);
    var change = el('button', 'ket-change k-btn k-btn--ghost k-btn--small', 'Change', s1h);
    change.type = 'button';
    var grid = el('div', 'ket-banks', null, s1);
    grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'Pick your bank');
    var tiles = {};
    banks.forEach(function (b) {
      var t = el('button', 'ket-bank', null, grid);
      t.type = 'button'; t.setAttribute('role', 'radio'); t.dataset.bank = b.id;
      var mark = el('span', 'ket-mark', b.short || b.name.charAt(0), t);
      mark.style.background = b.color || '#555';
      mark.setAttribute('aria-hidden', 'true');
      el('span', 'ket-bank-name', b.name, t);
      t.onclick = function () { pick(b.id); };
      tiles[b.id] = t;
    });
    var other = el('p', 'ket-other', null, s1);
    el('span', null, 'Bank not listed? Open your own bank’s app, find Interac e-Transfer, and paste the email.', other);

    // Step 2: details to paste
    var s2 = el('div', 'ket-step', null, box);
    var s2h = el('div', 'ket-step-head', null, s2);
    el('span', 'ket-num', '2', s2h);
    el('h3', 'ket-step-title', 'Paste these in your bank', s2h);
    var rows = el('dl', 'ket-rows', null, s2);
    var btns = {};
    function row(id, label, shown, value, said) {
      var r = el('div', 'ket-row', null, rows);
      el('dt', 'ket-row-label', label, r);
      var dd = el('dd', 'ket-row-val', null, r);
      var tx = el('span', 'ket-row-text', null, dd);
      // a long email breaks after the @, not in the middle of a word
      String(shown).split(/(?<=@)/).forEach(function (part, i) { if (i) tx.appendChild(doc.createElement('wbr')); tx.appendChild(doc.createTextNode(part)); });
      var b = el('button', 'ket-copy k-btn', null, dd);
      b.type = 'button'; b.setAttribute('aria-label', 'Copy ' + label.toLowerCase());
      b.appendChild(svg(ICON.copy)); el('span', 'ket-copy-word', 'Copy', b);
      b.onclick = function () { copy(id); };
      btns[id] = { btn: b, value: value, label: said || label };
    }
    row('email', 'Send to', email, email, 'Email');
    if (formatAmount(o.amount)) row('amount', 'Amount', formatAmount(o.amount), plainAmount(o.amount), 'Amount');
    if (o.memo) row('memo', 'Message', o.memo, String(o.memo), 'Message');

    // Trust line and what happens next
    var trust = el('p', 'ket-trust', null, box);
    trust.appendChild(svg(ICON.lock, 'ket-ico ket-lock'));
    el('span', null, 'We never see your bank info. This page only copies text and opens your bank’s own site or app.', trust);
    var next = el('details', 'ket-next', null, box);
    el('summary', null, 'What happens next', next);
    var ol = el('ol', null, null, next);
    ['You sign in to your bank the way you always do.',
     'In Interac e-Transfer, add ' + (o.to_name || 'the recipient') + ' with the email you copied, then paste the amount and message.',
     'The money arrives by email, usually within minutes. Your bank keeps the receipt.'].forEach(function (t) { el('li', null, t, ol); });

    // Actions: secondary left, primary bottom right
    var acts = el('div', 'ket-actions', null, box);
    var all = el('button', 'k-btn ket-all', 'Copy all details', acts);
    all.type = 'button';
    all.onclick = function () { copy('all'); };
    var go = el('a', 'k-btn k-btn--primary ket-go', null, acts);
    go.target = '_blank'; go.rel = 'noopener noreferrer';
    var goText = el('span', null, '', go);
    go.appendChild(svg(ICON.out));
    go.onclick = function (e) {
      if (!chosen) { e.preventDefault(); grid.classList.add('ket-nudge'); setTimeout(function () { grid.classList.remove('ket-nudge'); }, 700); if (tiles[banks[0] && banks[0].id]) tiles[banks[0].id].focus(); return; }
      copy('email');   // the email goes on the clipboard in the same tap, then the link opens
    };
    var status = el('p', 'ket-status', '', box);
    status.setAttribute('aria-live', 'polite');

    function render() {
      banks.forEach(function (b) {
        var on = chosen && chosen.id === b.id;
        tiles[b.id].setAttribute('aria-checked', on ? 'true' : 'false');
        tiles[b.id].hidden = !!chosen && !on && !box.classList.contains('ket-picking');
      });
      change.hidden = !chosen || box.classList.contains('ket-picking');
      other.hidden = !!chosen && !box.classList.contains('ket-picking');
      s2.hidden = !chosen;   // one level at a time: the details show once a bank is picked
      if (chosen) {
        go.href = linkFor(chosen, ua);
        goText.textContent = 'Copy email, open ' + (chosen.short && chosen.short.length > 2 ? chosen.short : chosen.name);
        go.removeAttribute('aria-disabled');
      } else {
        go.removeAttribute('href');
        goText.textContent = 'Pick your bank first';
        go.setAttribute('aria-disabled', 'true');
      }
    }
    function pick(id) {
      banks.forEach(function (b) { if (b.id === id) chosen = b; });
      box.classList.remove('ket-picking');
      if (chosen) store(key, chosen.id);
      render();
    }
    change.onclick = function () { box.classList.add('ket-picking'); render(); if (chosen) tiles[chosen.id].focus(); };

    var timers = {};
    function copy(what) {
      var text = what === 'all' ? detailsText(o) : btns[what].value;
      return copyText(text).then(function (ok) {
        var label = what === 'all' ? 'All details' : btns[what].label;
        status.textContent = ok ? label + ' copied' : 'Could not copy. Press and hold the text to copy it.';
        status.className = 'ket-status' + (ok ? ' is-ok' : ' is-err');
        var targets = what === 'all' ? Object.keys(btns) : [what];
        targets.forEach(function (k) {
          var b = btns[k].btn;
          b.classList.toggle('is-copied', ok);
          b.querySelector('.ket-copy-word').textContent = ok ? 'Copied' : 'Copy';
          b.replaceChild(svg(ok ? ICON.check : ICON.copy), b.querySelector('svg'));
          clearTimeout(timers[k]);
          timers[k] = setTimeout(function () {
            b.classList.remove('is-copied'); b.querySelector('.ket-copy-word').textContent = 'Copy';
            b.replaceChild(svg(ICON.copy), b.querySelector('svg'));
          }, 2500);
        });
        return ok;
      });
    }

    render();
    return { el: box, pick: pick, copy: copy, problems: problems };
  }

  root.KitEtransfer = { BANKS: BANKS, STORE: STORE, resolveBanks: resolveBanks, linkFor: linkFor, formatAmount: formatAmount,
    validate: validate, detailsText: detailsText, mount: mount };
  if (doc) { root.Kit = root.Kit || {}; root.Kit.etransfer = mount; }
})(typeof window !== 'undefined' ? window : globalThis);
