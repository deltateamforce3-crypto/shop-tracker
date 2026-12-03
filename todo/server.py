"""Minimal to-do + habits + journal + AI companion server.

Everything is kept in one JSON file and pushed live to every open browser
via Server-Sent Events (GET /api/events). The AI companion uses the
Google Gemini API (plain HTTPS, no extra packages) and switches on when
GEMINI_API_KEY is set.
"""

from __future__ import annotations

import calendar
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
ROOT = Path(__file__).parent
DATA_FILE = Path(os.environ.get("DATA_FILE", ROOT / "data.json"))
LEGACY_FILE = ROOT / "tasks.json"
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash")

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^\d{2}:\d{2}$")
MOODS = {"😞", "😕", "😐", "🙂", "😄"}

DEFAULT_HABITS = [
    {"name": "Drink water", "emoji": "💧", "every": 60, "goal": 8, "start": "08:00", "end": "21:00"},
    {"name": "Stretch", "emoji": "🧘", "every": 120, "goal": 4, "start": "09:00", "end": "20:00"},
    {"name": "Rest your eyes", "emoji": "👀", "every": 45, "goal": 6, "start": "09:00", "end": "18:00"},
]


def now_ms() -> int:
    return int(time.time() * 1000)


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def make_habit(fields: dict) -> dict:
    return {"id": new_id(), "enabled": True, "log": {}, "last": None, **fields}


# --------------------------------------------------------------------------
# Storage
# --------------------------------------------------------------------------

class Store:
    """Thread-safe app state with a version counter that SSE clients wait on."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.cond = threading.Condition()
        self.version = 0
        self.state = self._load()

    def _load(self) -> dict:
        state = {}
        try:
            state = json.loads(self.path.read_text())
        except (FileNotFoundError, json.JSONDecodeError):
            try:  # migrate the original tasks-only file
                state = {"tasks": json.loads(LEGACY_FILE.read_text())}
            except (FileNotFoundError, json.JSONDecodeError):
                pass
        if isinstance(state, list):
            state = {"tasks": state}
        state.setdefault("tasks", [])
        state.setdefault("journal", [])
        state.setdefault("chat", [])
        if "habits" not in state:
            state["habits"] = [make_habit(h) for h in DEFAULT_HABITS]
        return state

    def _commit(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.state, indent=2, ensure_ascii=False))
        tmp.replace(self.path)
        self.version += 1
        self.cond.notify_all()

    def snapshot(self) -> tuple[int, str]:
        with self.cond:
            return self.version, json.dumps(self.state, ensure_ascii=False)

    def wait_for_change(self, version: int, timeout: float) -> tuple[int, str]:
        with self.cond:
            self.cond.wait_for(lambda: self.version != version, timeout)
            return self.version, json.dumps(self.state, ensure_ascii=False)

    def mutate(self, fn):
        """Run fn(state) under the lock; commit unless it returns None."""
        with self.cond:
            result = fn(self.state)
            if result is not None:
                self._commit()
            return result

    def read(self, fn):
        with self.cond:
            return fn(self.state)


store = Store(DATA_FILE)


def find(items: list, item_id: str):
    return next((x for x in items if x["id"] == item_id), None)


# --------------------------------------------------------------------------
# Validation
# --------------------------------------------------------------------------

class BadRequest(Exception):
    pass


def text(value, limit=500, required=True) -> str:
    if not isinstance(value, str) or (required and not value.strip()):
        raise BadRequest("text is required")
    return value.strip()[:limit]


def timestamp(value):
    if value is None:
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return int(value)
    raise BadRequest("due must be a millisecond timestamp or null")


def int_in(value, lo, hi, name) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not lo <= value <= hi:
        raise BadRequest(f"{name} must be a number from {lo} to {hi}")
    return int(value)


def date_str(value) -> str:
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise BadRequest("date must look like YYYY-MM-DD")
    return value


def time_str(value, name) -> str:
    if not isinstance(value, str) or not TIME_RE.match(value):
        raise BadRequest(f"{name} must look like HH:MM")
    return value


def habit_fields(data: dict, partial: bool) -> dict:
    out = {}
    checks = {
        "name": lambda v: text(v, 60),
        "emoji": lambda v: text(v, 8, required=False) or "✨",
        "every": lambda v: int_in(v, 5, 24 * 60, "every"),
        "goal": lambda v: int_in(v, 1, 50, "goal"),
        "start": lambda v: time_str(v, "start"),
        "end": lambda v: time_str(v, "end"),
        "enabled": bool,
    }
    defaults = {"emoji": "✨", "every": 60, "goal": 1, "start": "08:00", "end": "21:00"}
    for key, check in checks.items():
        if key in data:
            out[key] = check(data[key])
        elif not partial and key in defaults:
            out[key] = defaults[key]
    if not partial and "name" not in out:
        raise BadRequest("name is required")
    return out


# --------------------------------------------------------------------------
# AI companion
# --------------------------------------------------------------------------

GEMINI_KEY = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
GEMINI_URL = ("https://generativelanguage.googleapis.com/v1beta/models/"
              "{model}:streamGenerateContent?alt=sse")
companion_on = bool(GEMINI_KEY)

COMPANION_SYSTEM = """You are a warm, upbeat personal companion built into the user's \
to-do, habits and journal app. You help them plan their day, stay on top of tasks, \
keep healthy habits (water, stretching, breaks) and reflect on how they feel.

Style: short, friendly, conversational replies (usually 1-4 sentences). Plain text, \
no markdown headings or bold; a short list only when it really helps. Be encouraging \
but honest, never preachy. If they share something heavy, be kind and suggest talking \
to someone they trust or a professional when appropriate.

You can change their app with tools: add tasks (with optional reminder times), mark \
tasks done, log habits, and add a note to today's journal. Use them when the user asks \
or clearly agrees; tell them briefly what you did. Below is a context note with their \
current local time, tasks, habits and recent journal entries - use it naturally and \
don't recite it back."""

TOOLS = [
    {
        "name": "add_task",
        "description": "Add a task to the user's to-do list, optionally with a reminder time.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Short task title"},
                "due_local": {
                    "type": "string",
                    "description": "Optional reminder time in the user's local time, "
                                   "format YYYY-MM-DDTHH:MM. Omit for no reminder.",
                },
                "star": {"type": "boolean", "description": "Mark as important"},
            },
            "required": ["title"],
        },
    },
    {
        "name": "complete_task",
        "description": "Mark one of the user's open tasks as done, by its id from the context note.",
        "parameters": {
            "type": "object",
            "properties": {"task_id": {"type": "string"}},
            "required": ["task_id"],
        },
    },
    {
        "name": "log_habit",
        "description": "Record that the user did a habit once today (e.g. drank a glass of water).",
        "parameters": {
            "type": "object",
            "properties": {"habit_id": {"type": "string"}},
            "required": ["habit_id"],
        },
    },
    {
        "name": "add_journal_note",
        "description": "Append a short note to the user's journal entry for today. "
                       "Only when the user asks you to write something down.",
        "parameters": {
            "type": "object",
            "properties": {"text": {"type": "string"}},
            "required": ["text"],
        },
    },
]


class AIError(Exception):
    pass


def gemini_stream(contents: list, system: str):
    """Yield parsed chunks from Gemini's streaming generateContent endpoint."""
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "tools": [{"functionDeclarations": TOOLS}],
        "generationConfig": {"thinkingConfig": {"thinkingLevel": "low"},
                             "maxOutputTokens": 8192},
    }
    req = urllib.request.Request(
        GEMINI_URL.format(model=urllib.parse.quote(MODEL)),
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY},
        method="POST",
    )
    try:
        resp = urllib.request.urlopen(req, timeout=120)
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read()).get("error", {}).get("message", "")
        except (ValueError, AttributeError):
            detail = ""
        print(f"Gemini error {e.code}: {detail}")
        if e.code in (401, 403) or "API key" in detail:
            raise AIError("The Gemini API key was rejected. Check GEMINI_API_KEY.")
        if e.code == 429:
            raise AIError("I'm getting too many requests right now. Try again in a minute.")
        if e.code == 404:
            raise AIError(f"Model {MODEL} wasn't found. Check GEMINI_MODEL.")
        raise AIError(f"Something went wrong talking to Gemini ({e.code}).")
    except (urllib.error.URLError, TimeoutError):
        raise AIError("I couldn't reach Gemini. Check the server's internet connection.")
    with resp:
        for raw in resp:
            line = raw.decode("utf-8").strip()
            if line.startswith("data:"):
                yield json.loads(line[5:])


def companion_context(s: dict, now_text: str, today: str, tz_offset_min: int) -> str:
    open_tasks = [t for t in s["tasks"] if not t["done"]]
    lines = [f"Current local time: {now_text} (today is {today})."]
    if open_tasks:
        lines.append("Open tasks:")
        for t in open_tasks[:30]:
            due = ""
            if t.get("due"):
                local = time.gmtime(t["due"] / 1000 - tz_offset_min * 60)
                due = time.strftime(" (reminder %Y-%m-%d %H:%M)", local)
            star = " (important)" if t.get("star") else ""
            lines.append(f"- [{t['id']}] {t['title']}{star}{due}")
    else:
        lines.append("No open tasks.")
    done_today = [t["title"] for t in s["tasks"] if t["done"]][-5:]
    if done_today:
        lines.append("Recently completed: " + "; ".join(done_today))
    lines.append("Habits today:")
    for h in s["habits"]:
        if h["enabled"]:
            lines.append(f"- [{h['id']}] {h['emoji']} {h['name']}: "
                         f"{h['log'].get(today, 0)}/{h['goal']}")
    entries = sorted(s["journal"], key=lambda e: e["date"])[-3:]
    if entries:
        lines.append("Recent journal entries:")
        for e in entries:
            lines.append(f"- {e['date']} {e.get('mood') or ''}: {e['text'][:600]}")
    return "\n".join(lines)


def run_tool(name: str, args: dict, today: str, tz_offset_min: int) -> str:
    if name == "add_task":
        due = None
        if args.get("due_local"):
            try:
                tm = time.strptime(args["due_local"][:16], "%Y-%m-%dT%H:%M")
            except ValueError:
                return "Error: due_local must be YYYY-MM-DDTHH:MM"
            # interpret as the user's local time
            due = (calendar.timegm(tm) + tz_offset_min * 60) * 1000
        task = {"id": new_id(), "title": text(args.get("title"), 500), "done": False,
                "due": due, "star": bool(args.get("star")), "created": now_ms()}
        store.mutate(lambda s: s["tasks"].append(task) or task)
        return f"Added task {task['id']}"
    if name == "complete_task":
        def done(s):
            t = find(s["tasks"], args.get("task_id", ""))
            if t:
                t["done"] = True
            return t
        return "Marked done" if store.mutate(done) else "Error: no such task"
    if name == "log_habit":
        def log(s):
            h = find(s["habits"], args.get("habit_id", ""))
            if h:
                h["log"][today] = h["log"].get(today, 0) + 1
                h["last"] = now_ms()
            return h
        h = store.mutate(log)
        return f"Logged. Now {h['log'][today]}/{h['goal']} today" if h else "Error: no such habit"
    if name == "add_journal_note":
        note = text(args.get("text"), 2000)

        def jot(s):
            entry = next((e for e in s["journal"] if e["date"] == today), None)
            if entry is None:
                entry = {"date": today, "text": "", "mood": None, "created": now_ms()}
                s["journal"].append(entry)
            entry["text"] = (entry["text"].rstrip() + "\n\n" + note).strip()
            entry["updated"] = now_ms()
            return entry
        store.mutate(jot)
        return "Added to today's journal"
    return f"Error: unknown tool {name}"


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args) -> None:
        if not self.path.startswith("/api/events"):
            super().log_message(fmt, *args)

    def _send(self, status: int, body: bytes, ctype: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status: int, payload) -> None:
        self._send(status, json.dumps(payload, ensure_ascii=False).encode(),
                   "application/json; charset=utf-8")

    def _body(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            raise BadRequest("invalid Content-Length")
        if length < 0:
            raise BadRequest("invalid Content-Length")
        raw = self.rfile.read(length) if length else b""
        try:
            data = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            raise BadRequest("invalid JSON")
        if not isinstance(data, dict):
            raise BadRequest("expected a JSON object")
        return data

    def _route(self, method: str) -> None:
        parts = [p for p in self.path.split("?")[0].split("/") if p]
        try:
            handler = self._dispatch(method, parts)
            if handler is None:
                return self._json(404, {"error": "not found"})
            handler()
        except BadRequest as e:
            self._json(400, {"error": str(e)})

    do_GET = lambda self: self._route("GET")
    do_POST = lambda self: self._route("POST")
    do_PATCH = lambda self: self._route("PATCH")
    do_PUT = lambda self: self._route("PUT")
    do_DELETE = lambda self: self._route("DELETE")

    def _dispatch(self, m: str, p: list):
        routes = {
            ("GET", ()): self.index,
            ("GET", ("health",)): lambda: self._json(200, {"status": "ok"}),
            ("GET", ("api", "config")): lambda: self._json(200, {"companion": companion_on, "model": MODEL}),
            ("GET", ("api", "events")): self.events,
            ("POST", ("api", "tasks")): self.add_task,
            ("POST", ("api", "tasks", "clear-done")): self.clear_done,
            ("POST", ("api", "habits")): self.add_habit,
            ("POST", ("api", "chat")): self.chat,
            ("POST", ("api", "chat", "clear")): self.clear_chat,
        }
        if (m, tuple(p)) in routes:
            return routes[(m, tuple(p))]
        if len(p) == 3 and p[:2] == ["api", "tasks"]:
            return {"PATCH": lambda: self.update_task(p[2]),
                    "DELETE": lambda: self.delete_item("tasks", p[2])}.get(m)
        if len(p) == 3 and p[:2] == ["api", "habits"]:
            return {"PATCH": lambda: self.update_habit(p[2]),
                    "DELETE": lambda: self.delete_item("habits", p[2])}.get(m)
        if len(p) == 4 and p[:2] == ["api", "habits"] and p[3] == "log" and m == "POST":
            return lambda: self.log_habit(p[2])
        if len(p) == 3 and p[:2] == ["api", "journal"]:
            return {"PUT": lambda: self.save_journal(p[2]),
                    "DELETE": lambda: self.delete_journal(p[2])}.get(m)
        return None

    # ---- pages & live stream ----
    def index(self) -> None:
        self._send(200, (ROOT / "index.html").read_bytes(), "text/html; charset=utf-8")

    def events(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        self.close_connection = True
        version, payload = store.snapshot()
        try:
            self.wfile.write(f"data: {payload}\n\n".encode())
            self.wfile.flush()
            while True:
                new_version, payload = store.wait_for_change(version, timeout=25)
                if new_version == version:
                    msg = b": ping\n\n"  # heartbeat keeps proxies from closing the stream
                else:
                    msg = f"data: {payload}\n\n".encode()
                    version = new_version
                self.wfile.write(msg)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass

    # ---- tasks ----
    def add_task(self) -> None:
        d = self._body()
        task = {"id": new_id(), "title": text(d.get("title")), "done": False,
                "due": timestamp(d.get("due")), "star": bool(d.get("star")),
                "created": now_ms()}
        store.mutate(lambda s: s["tasks"].append(task) or task)
        self._json(201, task)

    def update_task(self, task_id: str) -> None:
        d = self._body()
        changes = {}
        if "title" in d:
            changes["title"] = text(d["title"])
        if "done" in d:
            changes["done"] = bool(d["done"])
        if "due" in d:
            changes["due"] = timestamp(d["due"])
        if "star" in d:
            changes["star"] = bool(d["star"])

        def apply(s):
            t = find(s["tasks"], task_id)
            if t:
                t.update(changes)
            return t
        t = store.mutate(apply)
        self._json(200, t) if t else self._json(404, {"error": "no such task"})

    def clear_done(self) -> None:
        def apply(s):
            before = len(s["tasks"])
            s["tasks"] = [t for t in s["tasks"] if not t["done"]]
            return before - len(s["tasks"])
        self._json(200, {"removed": store.mutate(apply)})

    def delete_item(self, kind: str, item_id: str) -> None:
        def apply(s):
            before = len(s[kind])
            s[kind] = [x for x in s[kind] if x["id"] != item_id]
            return True if len(s[kind]) < before else None
        if store.mutate(apply):
            self._json(200, {"deleted": item_id})
        else:
            self._json(404, {"error": "not found"})

    # ---- habits ----
    def add_habit(self) -> None:
        habit = make_habit(habit_fields(self._body(), partial=False))
        store.mutate(lambda s: s["habits"].append(habit) or habit)
        self._json(201, habit)

    def update_habit(self, habit_id: str) -> None:
        changes = habit_fields(self._body(), partial=True)

        def apply(s):
            h = find(s["habits"], habit_id)
            if h:
                h.update(changes)
            return h
        h = store.mutate(apply)
        self._json(200, h) if h else self._json(404, {"error": "no such habit"})

    def log_habit(self, habit_id: str) -> None:
        d = self._body()
        day = date_str(d.get("date"))
        delta = int_in(d.get("delta", 1), -1, 1, "delta")

        def apply(s):
            h = find(s["habits"], habit_id)
            if h:
                h["log"][day] = max(0, h["log"].get(day, 0) + delta)
                if delta > 0:
                    h["last"] = now_ms()
                # keep the log small: last 60 days
                for old in sorted(h["log"])[:-60]:
                    del h["log"][old]
            return h
        h = store.mutate(apply)
        self._json(200, h) if h else self._json(404, {"error": "no such habit"})

    # ---- journal ----
    def save_journal(self, day: str) -> None:
        day = date_str(day)
        d = self._body()
        body = text(d.get("text", ""), 20000, required=False)
        mood = d.get("mood")
        if mood is not None and mood not in MOODS:
            raise BadRequest("unknown mood")

        def apply(s):
            entry = next((e for e in s["journal"] if e["date"] == day), None)
            if entry is None:
                entry = {"date": day, "text": "", "mood": None, "created": now_ms()}
                s["journal"].append(entry)
            entry.update(text=body, mood=mood, updated=now_ms())
            if not entry["text"] and not entry["mood"]:
                s["journal"].remove(entry)
            return entry
        self._json(200, store.mutate(apply))

    def delete_journal(self, day: str) -> None:
        def apply(s):
            before = len(s["journal"])
            s["journal"] = [e for e in s["journal"] if e["date"] != day]
            return True if len(s["journal"]) < before else None
        self._json(200, {"deleted": day}) if store.mutate(apply) else self._json(404, {"error": "not found"})

    # ---- companion ----
    def clear_chat(self) -> None:
        store.mutate(lambda s: s.update(chat=[]) or True)
        self._json(200, {"cleared": True})

    def chat(self) -> None:
        if not companion_on:
            return self._json(503, {"error": "Companion is off. Set GEMINI_API_KEY on the server."})
        d = self._body()
        message = text(d.get("message"), 4000)
        today = date_str(d.get("today"))
        now_text = text(d.get("now", today), 80)
        tz = int_in(d.get("tzOffset", 0), -900, 900, "tzOffset")

        history = store.read(lambda s: [dict(m) for m in s["chat"][-30:]])
        store.mutate(lambda s: s["chat"].append({"role": "user", "text": message, "ts": now_ms()}) or True)

        contents = [{"role": "model" if m["role"] == "assistant" else "user",
                     "parts": [{"text": m["text"]}]} for m in history]
        contents.append({"role": "user", "parts": [{"text": message}]})
        context = store.read(lambda s: companion_context(s, now_text, today, tz))
        system = COMPANION_SYSTEM + "\n\n--- Context note ---\n" + context

        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True

        reply = []

        def emit(chunk: str) -> None:
            reply.append(chunk)
            try:
                self.wfile.write(chunk.encode())
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass

        try:
            for _ in range(5):  # tool-call rounds
                parts, calls, finish, blocked = [], [], None, False
                for chunk in gemini_stream(contents, system):
                    if chunk.get("promptFeedback", {}).get("blockReason"):
                        blocked = True
                    cand = (chunk.get("candidates") or [{}])[0]
                    finish = cand.get("finishReason") or finish
                    for part in cand.get("content", {}).get("parts", []):
                        parts.append(part)  # keep thought signatures for the next round
                        if "functionCall" in part:
                            calls.append(part["functionCall"])
                        elif part.get("text") and not part.get("thought"):
                            emit(part["text"])
                if blocked or (finish in ("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST") and not reply):
                    emit("Sorry, I can't help with that one.")
                    break
                if not calls:
                    break
                contents.append({"role": "model", "parts": parts})
                responses = []
                for call in calls:
                    try:
                        out = run_tool(call.get("name", ""), call.get("args") or {}, today, tz)
                    except BadRequest as e:
                        out = f"Error: {e}"
                    fr = {"name": call.get("name", ""), "response": {"result": out}}
                    if call.get("id"):
                        fr["id"] = call["id"]
                    responses.append({"functionResponse": fr})
                if reply and not reply[-1].endswith(("\n", " ")):
                    emit(" ")
                contents.append({"role": "user", "parts": responses})
        except AIError as e:
            emit(f"\n({e})")

        answer = "".join(reply).strip() or "…"
        store.mutate(lambda s: (s["chat"].append({"role": "assistant", "text": answer, "ts": now_ms()}),
                                s.update(chat=s["chat"][-200:])) or True)


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    status = f"on ({MODEL})" if companion_on else "off (set GEMINI_API_KEY to enable)"
    print(f"Listening on http://{HOST}:{PORT} - companion {status}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
