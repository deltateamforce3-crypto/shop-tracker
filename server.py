"""Minimal to-do server using only the Python standard library.

Tasks are stored in a JSON file and pushed live to every open browser
via Server-Sent Events (GET /api/events).
"""

from __future__ import annotations

import json
import os
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
ROOT = Path(__file__).parent
DATA_FILE = Path(os.environ.get("DATA_FILE", ROOT / "tasks.json"))
INDEX_HTML = (ROOT / "index.html").read_bytes()


class Store:
    """Thread-safe task list with a version counter that SSE clients wait on."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.cond = threading.Condition()
        self.version = 0
        try:
            self.tasks = json.loads(path.read_text())
        except (FileNotFoundError, json.JSONDecodeError):
            self.tasks = []

    def _commit(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.tasks, indent=2))
        tmp.replace(self.path)
        self.version += 1
        self.cond.notify_all()

    def snapshot(self) -> tuple[int, list]:
        with self.cond:
            return self.version, list(self.tasks)

    def wait_for_change(self, version: int, timeout: float) -> tuple[int, list]:
        with self.cond:
            self.cond.wait_for(lambda: self.version != version, timeout)
            return self.version, list(self.tasks)

    def add(self, title: str, due) -> dict:
        task = {"id": uuid.uuid4().hex[:12], "title": title, "done": False,
                "due": due, "created": int(time.time() * 1000)}
        with self.cond:
            self.tasks.append(task)
            self._commit()
        return task

    def update(self, task_id: str, changes: dict):
        with self.cond:
            for t in self.tasks:
                if t["id"] == task_id:
                    t.update(changes)
                    self._commit()
                    return t
        return None

    def delete(self, task_id: str) -> bool:
        with self.cond:
            before = len(self.tasks)
            self.tasks = [t for t in self.tasks if t["id"] != task_id]
            if len(self.tasks) == before:
                return False
            self._commit()
            return True

    def clear_done(self) -> int:
        with self.cond:
            before = len(self.tasks)
            self.tasks = [t for t in self.tasks if not t["done"]]
            self._commit()
            return before - len(self.tasks)


store = Store(DATA_FILE)


def clean_title(value) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip()[:500]
    return value or None


def clean_due(value):
    if value is None:
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return int(value)
    raise ValueError("due must be a millisecond timestamp or null")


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
        self._send(status, json.dumps(payload).encode(), "application/json; charset=utf-8")

    def _body(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b""
        return json.loads(raw) if raw else {}

    def _route(self) -> str:
        # Ignore query strings like ?fbclid=... that messengers append to links
        return urlsplit(self.path).path

    def _task_id(self) -> str | None:
        parts = self._route().split("/")
        return parts[3] if len(parts) == 4 and parts[1:3] == ["api", "tasks"] else None

    # ---- GET ----
    def do_GET(self) -> None:
        path = self._route()
        if path == "/":
            self._send(200, INDEX_HTML, "text/html; charset=utf-8")
        elif path == "/health":
            self._json(200, {"status": "ok"})
        elif path == "/api/tasks":
            self._json(200, store.snapshot()[1])
        elif path == "/api/events":
            self._events()
        else:
            self._json(404, {"error": "not found"})

    def _events(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        self.close_connection = True
        version, tasks = store.snapshot()
        try:
            self.wfile.write(f"data: {json.dumps(tasks)}\n\n".encode())
            self.wfile.flush()
            while True:
                new_version, tasks = store.wait_for_change(version, timeout=25)
                if new_version == version:
                    msg = b": ping\n\n"  # heartbeat keeps proxies from closing the stream
                else:
                    msg = f"data: {json.dumps(tasks)}\n\n".encode()
                    version = new_version
                self.wfile.write(msg)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass

    # ---- Writes ----
    def do_POST(self) -> None:
        try:
            data = self._body()
            path = self._route()
            if path == "/api/tasks":
                title = clean_title(data.get("title"))
                if not title:
                    return self._json(400, {"error": "title is required"})
                self._json(201, store.add(title, clean_due(data.get("due"))))
            elif path == "/api/tasks/clear-done":
                self._json(200, {"removed": store.clear_done()})
            else:
                self._json(404, {"error": "not found"})
        except (json.JSONDecodeError, ValueError, AttributeError) as e:
            self._json(400, {"error": str(e) or "invalid request"})

    def do_PATCH(self) -> None:
        task_id = self._task_id()
        if not task_id:
            return self._json(404, {"error": "not found"})
        try:
            data = self._body()
            changes = {}
            if "title" in data:
                title = clean_title(data["title"])
                if not title:
                    return self._json(400, {"error": "title cannot be empty"})
                changes["title"] = title
            if "done" in data:
                changes["done"] = bool(data["done"])
            if "due" in data:
                changes["due"] = clean_due(data["due"])
        except (json.JSONDecodeError, ValueError, AttributeError) as e:
            return self._json(400, {"error": str(e) or "invalid request"})
        task = store.update(task_id, changes)
        self._json(200, task) if task else self._json(404, {"error": "no such task"})

    def do_DELETE(self) -> None:
        task_id = self._task_id()
        if task_id and store.delete(task_id):
            self._json(200, {"deleted": task_id})
        else:
            self._json(404, {"error": "no such task"})


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    print(f"Listening on http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
