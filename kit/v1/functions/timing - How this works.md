# Open-period timing: how it works

Two files in the kit, `functions/timing.js` (the page side) and `functions/timing_store.py` (the server side and the
command). They are the Study viewer's question timer (`~/coursework/viewer/static/timer.js` and the timing part of
`study.py`, December 20) taken out so other apps can use them. The Study viewer itself is unchanged and stays the
reference.

## What it records

Each stretch of time someone has one thing open is one **period**, one line in a JSON file:

```
{"id":"pk3v9...","s":"2026-12-20T08:12:05-05:00","e":"2026-12-20T08:31:40-05:00","a":1104,"f":"reads/stoics.md","q":""}
```

- `f` is the item (a file path, a reading's id). `q` is the part inside it (a question, a paragraph), or `""`.
- `s` and `e` are the local start and end, written with the UTC offset, so the day is the day it was where you were.
- `a` is the active seconds. Time counts only while the page is visible, its window is in front, and the mouse,
  keys, scroll or touch moved in the last 2 minutes. So `a` can be less than `e - s`, and it never goes above it.

A period ends when the page is hidden or closed, the window loses focus, 2 minutes pass with no movement, or the item
changes. The next counted second starts a new period, with one exception: back on the **same** item within 1 minute,
the old period goes on. A quick look at another window does not make a new line.

Nothing else is recorded: no page text, no keystrokes, no mouse positions. Only which item, when, and for how long.

## The same steps by hand

This is what the code does, so you can check it or do it with a stopwatch:

1. Open the item. Note the clock time: that is `s`.
2. Start a stopwatch. Pause it whenever you switch to another window or stop touching the computer for 2 minutes
   (the code pauses at the 2-minute mark, so the 2 idle minutes count, nothing after).
3. When you leave the item (close it, open another, walk away), note the time: that is `e`. The stopwatch is `a`.
4. If you come back to the same item within a minute, keep the same line: move `e` later and add to `a`.
5. At the end of the day, sort the lines by `s`. Lines that start less than 10 minutes after the previous block ended
   join it into one **focus block**. Add up `a` per block and for the day. That is what
   `python3 timing_store.py --day YYYY-MM-DD --file timing.json` prints.

## What each piece is

- `KitTiming.start(opts)` in `timing.js` runs the clock: one tick a second, plus the page's own events (visibility,
  focus, blur, pagehide, and mouse, key, wheel, scroll, touch as "someone is here").
- Every 5 seconds, and when the page is hidden or closed, it hands the periods that changed to one of three places:
  `endpoint` (a POST of `{"periods": [...]}` to your server), `onPeriods` (your own function), or, with neither,
  the browser's localStorage. A send that fails waits in localStorage (`<storageKey>.unsent`) and goes up on the next
  start. Each period has an id, so sending it again, or sending it again after it grew, updates its line and never
  counts twice.
- `timing_store.py` keeps the file: it checks each period, merges by id (earliest start, latest end, larger active
  time), keeps the newest 20000, and writes under a lock through a temporary file, so two servers lose nothing. Other
  keys in the file are kept, so it can also read the Study viewer's `timing.json`.
- `timing_store.handle(self, path)` answers `/api/timing` inside a `http.server` handler: POST stores periods, GET
  returns a day's summary as JSON (`?day=YYYY-MM-DD&gap=10`).
- `KitTiming.day(periods, 'YYYY-MM-DD', 10)` does the focus-block sum in the page, for a static page with no server.

Options for `KitTiming.start`: `item`, `sub` (what is timed now; change with `t.set(item, sub)`), `endpoint`,
`headers` (for a token), `onPeriods`, `storageKey` (default `kitTiming.v1`), `idleMs` (120000), `joinMs` (60000),
`saveMs` (5000), `maxStep` (5000: a laptop waking from sleep never adds more than 5 seconds at once).
`t.flush()`, `t.stop()`, `t.now()`, `t.stored()`.

It needs no inline script and no eval, so it works under a strict Content Security Policy (`script-src 'self'`, plus
`connect-src 'self'` when it posts).

## Wiring it in

### (a) A page with its own Python server

Copy or link `timing_store.py` next to your server (or import it from the kit's stable channel), then add the call to
your handler. Your page's own script starts the tracker.

```python
# server.py
import timing_store, pathlib
from http.server import BaseHTTPRequestHandler
STORE = pathlib.Path(__file__).with_name("timing.json")   # keep it out of git if it is private

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if timing_store.handle(self, STORE, token=TOKEN, token_header="X-App-Token"):
            return
        ...                                                # your other routes
    do_POST = do_GET
```

```js
// static/reads.js (your own file, loaded after timing.js)
var timer = KitTiming.start({
  item: 'reads/' + readingId, endpoint: '/api/timing',
  headers: { 'X-App-Token': token }
});
// when the reader opens another reading or part:
timer.set('reads/' + nextId, 'part 2');
```

Then `python3 timing_store.py --day 2026-12-20 --file timing.json` prints that day's focus blocks.

### (b) A static page (no server)

Periods stay in this browser's localStorage. No script of your own is needed: the script tag starts it.

```html
<script src="kit/v1/functions/timing.js"
        data-timing-item="reads/sample-reading"
        data-timing-storage="readsTiming.v1"></script>
<script src="show-time.js"></script>
```

```js
// show-time.js: today's total on the page
var today = KitTiming.core.iso(Date.now()).slice(0, 10);   // the local date, YYYY-MM-DD
var sum = KitTiming.day(KitTiming.auto.stored(), today, 10);
document.getElementById('time-today').textContent =
  Math.round(sum.total_active_s / 60) + ' min today';
```

To change the item later from your own script, use `KitTiming.auto.set('reads/other')`. To send periods somewhere
else (a file download, another tab), pass `onPeriods` to `KitTiming.start` instead.

## Tests

`scripts/test` runs `tests/timing_test.js` under jsc (the clock, the idle pause, the one-minute rejoin, item changes,
localStorage, the endpoint and the unsent queue, against a fake page) and `tests/test_timing_store.py` (the file, the
day summary, the command, the HTTP helper, and the command's output against `study.py timing` when the coursework
viewer is on the Mac). All test data is made up.
