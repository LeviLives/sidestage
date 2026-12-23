"""Where Levi can go from any local page: every Hub Space and its tabs, as direct links.

hub-link.js (beside this file) draws the "Hub" back link and the "Study ▾" switcher from what places() returns.
A Python server serves it as JSON on its own origin (GET /api/places), so the page needs no cross-origin fetch:

    import sys; sys.path.insert(0, "/Users/leviguo/project_ideas/ui-kit/functions/hub-link")
    import hub_places
    body = hub_places.places()            # a dict; send it as JSON

It reads the same files the Hub reads (the "hub" field of ~/.claude/apps/registry.d/<owner>.json, and
~/.claude/hub/spaces.d/<owner>.json only for an owner whose registry file has none), so a Space an owner adds shows up
here with no code change. Read-only: it never writes a file and never starts a server.

Rules (Levi 2026-12-22 14:4x, "a unified page that directs me everywhere. And every page should point back to it"):
- the journal is never listed (it opens only in Hub.app behind Touch ID), nor any tab that points into ~/.claude/journal;
- a tab whose server answers gets its direct http://127.0.0.1:PORT/PATH link (any ?embed=1 taken off, so the page
  opens with its own switcher); one that is not running, and markdown/file/app tabs, link to the Hub deep link
  http://127.0.0.1:8830/?space=ID&tab=ID, which starts or shows it ("opens via Hub");
- extra places that are not Hub tabs (for example the viewer core's own sites) can be passed in; they are dropped when a
  Hub tab already has their port and path, and say "not running" when nothing answers (the Hub cannot start them).

Plain Python 3.9 (the Mac's /usr/bin/python3), standard library only.
"""
import json
import os
import socket
import threading
import urllib.parse
from pathlib import Path

HUB = os.environ.get("HUB_URL", "http://127.0.0.1:8830/")
NEVER = ("/.claude/journal",)


def _registry_dir():
    return Path(os.environ.get("HUB_REGISTRY", os.environ.get("MYAPPS_REGISTRY", "~/.claude/apps/registry.d"))).expanduser()


def _spaces_dir():
    return Path(os.environ.get("HUB_SPACES", "~/.claude/hub/spaces.d")).expanduser()


def read_spaces(reg=None, old=None):
    """Every Space from the registry's "hub" fields, then spaces.d for owners the registry does not cover.
    A file that does not parse is skipped (the Hub's own validate command reports it)."""
    reg = Path(reg) if reg else _registry_dir()
    old = Path(old) if old else _spaces_dir()
    out, covered = [], set()
    for f in sorted(reg.glob("*.json")) if reg.is_dir() else []:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        hub = data.get("hub") if isinstance(data, dict) else None
        if not isinstance(hub, dict):
            continue
        covered.add(f.stem)
        out += [s for s in hub.get("spaces") or [] if isinstance(s, dict)]
    for f in sorted(old.glob("*.json")) if old.is_dir() else []:
        if f.stem in covered:
            continue
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        out += [s for s in (data.get("spaces") or []) if isinstance(s, dict)] if isinstance(data, dict) else []
    out.sort(key=lambda s: (s.get("order", 100), str(s.get("name", ""))))
    return out


def hub_link(space=None, tab=None, hub=None):
    """The Hub, or its deep link to one Space (and tab): http://127.0.0.1:8830/?space=ID&tab=ID."""
    base = hub or HUB
    if not space:
        return base
    q = {"space": space}
    if tab:
        q["tab"] = tab
    return base + "?" + urllib.parse.urlencode(q)


def strip_embed(url):
    """Takes embed=1 off a link: opened directly, the page should show its own Hub link and switcher."""
    u = urllib.parse.urlsplit(url)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(u.query, keep_blank_values=True) if k != "embed"]
    return urllib.parse.urlunsplit((u.scheme, u.netloc, u.path, urllib.parse.urlencode(q), u.fragment))


def port_open(port, timeout=0.15):
    try:
        with socket.create_connection(("127.0.0.1", int(port)), timeout=timeout):
            return True
    except (OSError, ValueError):
        return False


def _private(tab):
    for k in ("root", "file", "url", "app"):
        v = tab.get(k)
        if isinstance(v, str) and any(n in os.path.expanduser(v) for n in NEVER):
            return True
    return tab.get("kind") == "journal"


def _target(tab):
    """(port, direct url) for a tab that is a local page, else (None, None)."""
    k = tab.get("kind")
    if k == "serve" and isinstance(tab.get("serve"), dict) and tab["serve"].get("port"):
        p = int(tab["serve"]["port"])
        return p, strip_embed(f"http://127.0.0.1:{p}{tab['serve'].get('path') or '/'}")
    if k == "url" and isinstance(tab.get("url"), str):
        u = urllib.parse.urlsplit(tab["url"])
        if u.hostname in ("127.0.0.1", "localhost") and u.port:
            return u.port, strip_embed(tab["url"])
    return None, None


def places(extra=(), extra_group="More viewer sites", hub=None, check=True):
    """{"hub": url, "hub_live": bool, "groups": [{"space", "name", "icon", "items": [item]}]}.
    item = {"space", "tab", "name", "url", "port", "path", "live", "via_hub", "hub"} where url is where a click goes
    (None when nothing can open it), path is the page part (path + #hash) used to tell which tab a page is, and hub
    is the item's Hub deep link (None for extras that are not Hub tabs)."""
    hub = hub or HUB
    groups, seen = [], set()
    for s in read_spaces():
        sid = s.get("id")
        items = []
        for t in s.get("tabs") or []:
            if not isinstance(t, dict) or not t.get("id") or _private(t):
                continue
            port, url = _target(t)
            path = None
            if url:
                u = urllib.parse.urlsplit(url)
                path = u.path + ("#" + u.fragment if u.fragment else "")
                seen.add((port, u.path))
            items.append({"space": sid, "tab": t["id"], "name": t.get("name") or t["id"], "url": url or hub_link(sid, t["id"], hub), "port": port,
                          "path": path, "live": None, "via_hub": url is None, "hub": hub_link(sid, t["id"], hub),
                          "kind": t.get("kind")})
        if items:
            groups.append({"space": sid, "name": s.get("name") or sid, "icon": s.get("icon") or "", "items": items})
    more = []
    for x in extra or ():
        try:
            port, path = int(x["port"]), x.get("path") or "/"
        except (KeyError, TypeError, ValueError):
            continue
        if (port, urllib.parse.urlsplit(path).path) in seen:
            continue
        more.append({"space": None, "tab": None, "name": x.get("name") or f"Port {port}",
                     "url": f"http://127.0.0.1:{port}{path}", "port": port, "path": path, "live": None,
                     "via_hub": False, "hub": None, "kind": "serve"})
    if more:
        groups.append({"space": None, "name": extra_group, "icon": "", "items": more})

    # which servers answer, all at once (each check waits at most 0.15 s)
    hub_port = urllib.parse.urlsplit(hub).port or 80
    ports = sorted({i["port"] for g in groups for i in g["items"] if i["port"]} | {hub_port})
    live = {}
    if check:
        def probe(p):
            live[p] = port_open(p)
        ts = [threading.Thread(target=probe, args=(p,)) for p in ports]
        for t in ts:
            t.start()
        for t in ts:
            t.join(1)
    for g in groups:
        for i in g["items"]:
            if not i["port"]:
                continue
            i["live"] = live.get(i["port"]) if check else None
            if i["live"] is False:
                if i["hub"]:
                    i["url"], i["via_hub"] = i["hub"], True   # the Hub starts a registered server on a click
                else:
                    i["url"] = None                          # not a Hub tab: nothing here can start it
    return {"hub": hub, "hub_live": live.get(hub_port) if check else None, "groups": groups}


if __name__ == "__main__":
    print(json.dumps(places(), indent=1, ensure_ascii=False))
