"""Local test page. Saves what was really submitted, so the agent's claim can be checked."""
import html
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qsl

HERE = Path(__file__).parent


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def page(self, body):
        data = body.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.page((HERE / "form.html").read_text(encoding="utf-8"))

    def do_POST(self):
        fields = dict(parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode()))
        (HERE / "submission.json").write_text(json.dumps(fields, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        style = (HERE / "form.html").read_text(encoding="utf-8").split("<main")[0]
        name, service, message = (html.escape(fields.get(k, "")) for k in ("name", "service", "message"))
        self.page(f"{style}<main><h1>הפרטים התקבלו</h1><p>תודה, {name}. אישור מספר 1042.</p><p>שירות: {service}<br>הודעה: {message}</p></main>")


def serve():
    return HTTPServer(("127.0.0.1", 8899), Handler)


if __name__ == "__main__":
    serve().serve_forever()
