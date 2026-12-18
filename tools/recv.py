# 개발용 도구: 브라우저(tools/build-pages.js)가 만든 정적 설명 페이지를 사이트 폴더에 저장한다.
# 사이트에서 실행되는 파일이 아니다. 내 컴퓨터에서만 쓴다.
#
# 사용법
#   1) 사이트 폴더에서 로컬 서버:   python -m http.server 8765
#   2) 이 저장 도우미:              python tools/recv.py
#   3) 브라우저로 http://localhost:8765/ 를 열고 콘솔에서 tools/build-pages.js 를 불러온다.
#
# 127.0.0.1에서만 받고, learn/ 폴더와 sitemap.xml · llms.txt 에만 쓸 수 있다.
import base64
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ALLOWED_DIRS = ("learn/",)
ALLOWED_FILES = ("sitemap.xml", "llms.txt", "tools/learn-state.json")
ORIGINS = ("http://localhost:8765", "http://127.0.0.1:8765")


def safe_path(rel):
    rel = rel.replace("\\", "/").lstrip("/")
    parts = rel.split("/")
    if any(p in ("", ".", "..") for p in parts):
        return None
    if not (rel in ALLOWED_FILES or rel.startswith(ALLOWED_DIRS)):
        return None
    p = os.path.normpath(os.path.join(ROOT, rel))
    if not p.startswith(ROOT + os.sep):
        return None
    return p


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin", "")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _reply(self, code, text):
        body = text.encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        return self._reply(200, "저장 도우미 대기 중: tools/build-pages.js가 만든 파일을 learn/ 폴더에 저장합니다.")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        data = json.loads(self.rfile.read(n).decode("utf-8"))
        if self.path == "/save":
            p = safe_path(data.get("path", ""))
            if not p:
                return self._reply(400, "bad path")
            os.makedirs(os.path.dirname(p), exist_ok=True)
            if data.get("b64"):
                with open(p, "wb") as f:
                    f.write(base64.b64decode(data["b64"]))
            else:
                with open(p, "w", encoding="utf-8", newline="\n") as f:
                    f.write(data.get("text", ""))
            return self._reply(200, "ok")
        if self.path == "/prune":
            # learn/ 안에서 이번에 만들지 않은 .html 파일만 지운다(예전에 만든 페이지 정리)
            keep = {os.path.normpath(os.path.join(ROOT, k)) for k in data.get("keep", [])}
            gone = []
            base = os.path.join(ROOT, "learn")
            for d, _, files in os.walk(base):
                for fn in files:
                    fp = os.path.normpath(os.path.join(d, fn))
                    if fn.endswith(".html") and fp not in keep:
                        os.remove(fp)
                        gone.append(os.path.relpath(fp, ROOT))
            return self._reply(200, json.dumps(gone, ensure_ascii=False))
        return self._reply(404, "no")

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print("저장 도우미 대기 중: http://127.0.0.1:8766  (끄려면 Ctrl+C)")
    HTTPServer(("127.0.0.1", 8766), Handler).serve_forever()
