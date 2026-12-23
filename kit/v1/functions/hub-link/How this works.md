# Hub link: how this works

Levi's ask (2026-12-22 14:4x): "There should be a unified page that directs me everywhere. And every page should point back to that page."

The unified page is the **Hub** (Edison's, http://127.0.0.1:8830/). This piece puts two small controls on any other local page:

- **Hub** goes back to the Hub, straight to this page's own Space (`http://127.0.0.1:8830/?space=ID&tab=ID`, a Hub deep link) when the page is a Hub tab, else the Hub's front.
- **Study viewer ▾** (the page's own name) opens one list: "Hub: all Spaces" at the top, then every Hub Space with its tabs, in two columns. "you are here" marks this page. A tab whose server is not running says "opens via Hub" and links to the Hub, which starts it. The journal is never listed; it opens only in Hub.app behind Touch ID.

Both are hidden when the page is shown inside the Hub (`?embed=1`, `html.embed`, Hub.app's page shim, or a frame), because the Hub's rail already does this job there.

## What a click does

1. The page loads `hub-link.js`. It adds `hub-link.css` from the same folder and draws the two controls.
2. It asks its own server for `GET /api/places` (same origin, so no browser security exceptions are needed).
3. The server answers with `hub_places.places()`: it reads the "hub" field of every `~/.claude/apps/registry.d/<owner>.json` (the same files the Hub reads), checks which ports answer (0.15 s each, all at once), and returns the list as JSON. It never writes a file and never starts anything.
4. The script finds which tab this page is (same port, then the same `#hash`, then the same path), names the switcher after it and points the Hub link at that tab's Space.

## The same by hand

- See the list the switcher shows: `python3 ~/project_ideas/ui-kit/functions/hub-link/hub_places.py`
- Open a Space in the Hub: `open "http://127.0.0.1:8830/?space=coursework&tab=study"`
- See which Spaces exist: `curl -s http://127.0.0.1:8830/api/spaces`

## The pieces

| File | What it is |
|---|---|
| `hub-link.js` | The two controls and the list. Plain ES5, no network except `/api/places` on its own origin. |
| `hub-link.css` | Their look. Uses the page's colour names when it has them (`--card`, `--text`, `--muted`, `--outline`, `--callout`), else a plain light look. |
| `hub_places.py` | Builds the list from the registry. Python 3.9, standard library only. |

## Adding it to a page (one script tag)

```html
<script src="/kit/hub-link/hub-link.js" defer></script>
```

Your server serves this folder at `/kit/hub-link/` (only `.js` and `.css`) and answers `GET /api/places`:

```python
import sys; sys.path.insert(0, "/Users/leviguo/project_ideas/ui-kit/functions/hub-link")
import hub_places
# in your GET handler:
if path == "/api/places":
    return send_json(hub_places.places())
```

No Python server? Point the tag at the viewer core instead: `data-places="http://127.0.0.1:8790/api/places"`. The core lets local pages (`http://127.0.0.1:PORT`, `http://localhost:PORT`) read it; your page's Content-Security-Policy then needs `connect-src` to allow `http://127.0.0.1:8790`.

Options (data- attributes on the tag, all optional):

| Attribute | Default | Meaning |
|---|---|---|
| `data-places` | `/api/places` | where the list comes from |
| `data-mount` | none: a small fixed box, top left | put the controls inside this element (CSS selector) |
| `data-where` | `end` | `start` or `end` of that element |
| `data-btn-class` | none | extra class on both controls, to match your own buttons |
| `data-name` | the Hub tab's name, else `document.title` | the switcher's label |
| `data-space`, `data-tab` | found from the address | which Hub tab this page is (see below) |

### Pages with their own tabs (tell it which Space and tab you are)

By default the script finds the tab from the address: same port, then the same `#hash`, then the same path. It looks
again on every `hashchange` and `popstate`, so a page whose in-page tabs change the hash (the Agent Board's `#queued`
and `#usage`) gets the right Hub link without doing anything.

When the address does not say it, the page can say it, in either of two ways (both are read again on every change):

```html
<script src="/kit/hub-link/hub-link.js" data-space="agent-board" data-tab="queued" defer></script>
```

```js
window.hubLinkWhere = function () { return { space: 'agent-board', tab: currentTab === 'q' ? 'queued' : 'board' }; };
HubLink.refresh();   // after your page switches without changing the address
```

The hook wins over `data-space`/`data-tab`, which win over the address. `tab` is optional (the Space's first tab then).
If the hook throws, the address is used. Space and tab ids are the Hub's (`curl -s http://127.0.0.1:8830/api/spaces`).

Keys: only Esc, which closes the open list. The list says so ("Esc closes this list").

## First user

The viewer core (`~/project_ideas/ui-kit/viewer`): Study viewer 8790, Notes Reader 8791, Readings 8795, QRV core site 8796, Docs (read only) 8798. It mounts the controls at the start of its top bar (`data-mount=".controls" data-where="start" data-btn-class="site-control"`) and adds its own sites that are not Hub tabs from `viewer/sites/places.json` ("More viewer sites"). Tests: `tests/hublink_test.js` (jsc, in `scripts/test`: address, hash change, popstate, data-space/data-tab, the hook, embedded), `viewer/coretest.py` part 6 and `viewer/spacetest.py` part 6.
