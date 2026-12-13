#!/usr/bin/env python3
"""Tiny static dev server for Scoops Ahoy.

Serves the repo root and accepts POST /__shot?name=foo with a PNG data URL
body (sent by SA.debug.shot() in the browser), saving it to screenshots/foo.png.

Usage: python3 tools/devserver.py [port] [--lan]
  --lan  also listen on your Wi-Fi network so a phone on the same network can open the game
"""
import base64
import http.server
import os
import re
import socket
import sys
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "screenshots")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/__shot" or self.client_address[0] not in ("127.0.0.1", "::1"):
            self.send_error(404)
            return
        name = parse_qs(url.query).get("name", ["shot"])[0]
        name = re.sub(r"[^a-zA-Z0-9_-]", "_", name)[:60] or "shot"
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length).decode("ascii", "ignore")
        if "," in body:
            body = body.split(",", 1)[1]
        os.makedirs(SHOTS, exist_ok=True)
        path = os.path.join(SHOTS, name + ".png")
        with open(path, "wb") as f:
            f.write(base64.b64decode(body))
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.end_headers()
        self.wfile.write(path.encode())

    def log_message(self, fmt, *args):
        pass


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # no packet is sent; this just picks the outgoing interface
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    lan = "--lan" in sys.argv
    port = int(args[0]) if args else 8085
    print(f"Scoops Ahoy dev server on http://localhost:{port}")
    if lan:
        ip = lan_ip()
        print(f"On your phone (same Wi-Fi): http://{ip or '<this computer>'}:{port}")
        print("Screenshot saving (POST /__shot) is turned off in --lan mode.")
    http.server.ThreadingHTTPServer(("0.0.0.0" if lan else "127.0.0.1", port), Handler).serve_forever()
