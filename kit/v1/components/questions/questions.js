// QuestionsPanel: a small reusable panel for multiple-choice questions, each with a recommended default and a
// free-text field. No libraries, no network calls of its own: the host page passes in the questions and a
// function that saves an answer. Builds everything with textContent (never runs text from a question).
//
//   QuestionsPanel.mount(element, {
//     load:   () => Promise<{questions: [...]}>,        // e.g. fetch('/api/questions').then(r => r.json())
//     answer: (q, choiceId, text) => Promise<any>,      // e.g. POST /api/answer
//     title:  'Questions for you'                       // optional
//   });
//
// A question: {session, id, text, choices: [{id, label}], default: choiceId, why?, asked?, allow_text?}
// Schema and the file folder: ~/.claude/team/questions/README.md
(function (root) {
  'use strict';
  function h(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function render(el, opts, data) {
    el.textContent = '';
    var qs = (data && data.questions) || [];
    var wrap = h('div', 'qp', null, el);
    var head = h('div', 'qp-head', null, wrap);
    h('span', 'qp-title', (opts.title || 'Questions for you') + (qs.length ? ' (' + qs.length + ')' : ''), head);
    if (!qs.length) { h('p', 'qp-empty', opts.empty || 'No open questions. Nothing is waiting on you.', wrap); return; }
    h('p', 'qp-hint', 'Each question has a recommended answer (marked). Pick one, add a note if you like, then Send. Skipping keeps the recommendation.', wrap);
    qs.forEach(function (q, qi) {
      var f = h('form', 'qp-q', null, wrap);
      f.setAttribute('aria-label', 'Question from ' + q.session);
      var meta = h('div', 'qp-meta', null, f);
      h('span', 'qp-from', q.session, meta);
      if (q.asked) h('span', 'qp-asked', String(q.asked).replace('T', ' ').slice(0, 16), meta);
      h('div', 'qp-text', q.text, f);
      if (q.why) h('div', 'qp-why', q.why, f);
      var name = 'qp-' + qi + '-' + String(q.id).replace(/[^a-z0-9_-]/gi, '');
      var group = h('div', 'qp-choices', null, f); group.setAttribute('role', 'radiogroup');
      (q.choices || []).forEach(function (c) {
        var lab = h('label', 'qp-choice' + (c.id === q.default ? ' rec' : ''), null, group);
        var r = h('input', null, null, lab); r.type = 'radio'; r.name = name; r.value = c.id; r.checked = c.id === q.default;
        h('span', null, c.label, lab);
        if (c.id === q.default) h('em', 'qp-rec', 'recommended', lab);
      });
      var txt = null;
      if (q.allow_text !== false) {
        txt = h('textarea', 'qp-textin', null, f); txt.rows = 2; txt.maxLength = 1000;
        txt.placeholder = (q.choices && q.choices.length) ? 'Anything to add? (optional)' : 'Your answer';
        txt.setAttribute('aria-label', 'Note for ' + q.session);
      }
      var row = h('div', 'qp-actions', null, f);
      var send = h('button', 'qp-send', 'Send', row); send.type = 'submit';
      var st = h('span', 'qp-status', '', row); st.setAttribute('aria-live', 'polite');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var picked = f.querySelector('input[type=radio]:checked');
        var choice = picked ? picked.value : null, text = txt ? txt.value.trim() : '';
        if (!choice && !text) { st.textContent = 'Pick an answer or write one.'; return; }
        send.disabled = true; st.textContent = 'Saving…';
        Promise.resolve(opts.answer(q, choice, text)).then(function () {
          f.classList.add('qp-done'); st.textContent = 'Saved. ' + q.session + ' will see it.';
          Array.prototype.forEach.call(f.querySelectorAll('input,textarea,button'), function (x) { x.disabled = true; });
        }).catch(function (err) { send.disabled = false; st.textContent = 'Not saved: ' + (err && err.message || err); });
      });
    });
  }
  function mount(el, opts) {
    var api = {
      refresh: function () {
        return Promise.resolve(opts.load()).then(function (d) { render(el, opts, d); return d; })
          .catch(function (e) { el.textContent = ''; h('p', 'qp-empty', 'Questions could not be loaded (' + (e && e.message || e) + ').', el); });
      }
    };
    api.refresh();
    return api;
  }
  root.QuestionsPanel = { mount: mount, render: render };
})(window);
