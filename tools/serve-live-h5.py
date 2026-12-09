"""Serve only the files required by the local H5 broadcast pages."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent.parent
PAGES = {
    "mangcang.html",
    "live-console.html",
    "css/mangcang.css",
    "css/live-console.css",
    "Shushan/Assets/Resources/mangcang.json",
}
ASSET_TYPES = {".js", ".webp", ".png", ".jpg", ".jpeg", ".wav", ".mp3", ".ogg"}


class LiveFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def send_head(self):
        if urlsplit(self.path).path == "/":
            self.send_response(302)
            self.send_header("Location", "/mangcang.html?view=live")
            self.end_headers()
            return None
        try:
            path = Path(self.translate_path(self.path)).resolve()
            relative = path.relative_to(ROOT).as_posix()
        except (OSError, ValueError):
            self.send_error(404)
            return None
        game_script = relative.startswith("js/world/") and path.suffix == ".js"
        asset = relative.startswith("assets/") and path.suffix.lower() in ASSET_TYPES
        if not path.is_file() or not (relative in PAGES or game_script or asset):
            self.send_error(404)
            return None
        return super().send_head()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--bind", default="0.0.0.0")
    args = parser.parse_args()
    handler = partial(LiveFiles, directory=str(ROOT))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        port = server.server_address[1]
        hosts = {"127.0.0.1"} if args.bind == "0.0.0.0" else {args.bind}
        if args.bind == "0.0.0.0":
            try:
                hosts.update(socket.gethostbyname_ex(socket.gethostname())[2])
            except OSError:
                pass
        for host in sorted(hosts):
            print(f"Live H5: http://{host}:{port}/mangcang.html?view=live", flush=True)
        print(f"Console: http://127.0.0.1:{port}/live-console.html", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
