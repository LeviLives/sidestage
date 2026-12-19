# Questions panel (shared component)

A small panel that shows multiple-choice questions, each with a recommended answer and an optional note, and saves
the answer through the page's own local server. First used by the Day Board (`~/project_ideas/dashboard`).

## Files

- `questions.js` adds `window.QuestionsPanel` (`mount(element, {load, answer, title})`). No libraries, no network calls of its own.
- `questions.css` holds the styles. It uses the host page's CSS variables (`--card`, `--outline`, `--muted`, `--accent`, `--fill`) when they exist.

## Using it in another viewer

1. Copy both files into your viewer's static folder (or serve this folder, as the Day Board does at `/kit/questions/`).
2. Add `<link rel="stylesheet" href="questions.css">` and `<script src="questions.js"></script>`.
3. Mount it:

```js
QuestionsPanel.mount(document.getElementById('questions'), {
  load: () => fetch('/api/questions').then(r => r.json()),
  answer: (q, choice, text) => fetch('/api/answer', { method: 'POST',
    headers: { 'Content-Type': 'application/json' /* plus your server's token header */ },
    body: JSON.stringify({ session: q.session, id: q.id, choice, text }) })
    .then(r => r.ok ? r.json() : r.json().then(j => { throw new Error(j.error); }))
});
```

Your server reads the questions from `~/.claude/team/questions/*.json` and appends answers to
`~/.claude/team/answers.jsonl`. The schema for both is in `~/.claude/team/questions/README.md`. The Day Board's
`dayboard_data.py` (`open_questions`, `answer_question`) is a working example of the server side.
