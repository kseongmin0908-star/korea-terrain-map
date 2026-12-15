// 서비스 워커: 사이트 파일은 '새것 먼저(안 되면 저장본)', 라이브러리는 저장본을 쓰며 뒤에서 갱신,
// 지도 타일은 본 곳만 저장해 두었다가 인터넷이 끊겨도 다시 보여 준다.
const APP = "app-v1", LIB = "lib-v1", TILE = "tile-v1", TILE_MAX = 1500;
const SHELL = ["./", "index.html", "manifest.webmanifest", "img/icon-192.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![APP, LIB, TILE].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isLib = u => /(^|\.)(unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
const isTile = u => /elevation-tiles-prod|arcgisonline\.com|api\.vworld\.kr/.test(u.href);

async function trim() {
  const c = await caches.open(TILE), ks = await c.keys();
  for (let i = 0; i < ks.length - TILE_MAX; i++) await c.delete(ks[i]);
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(APP).then(c => c.put(req, cp)); }
      return r;
    }).catch(async () => (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true })) ||
      (req.mode === "navigate" ? caches.match("index.html") : Response.error())));
  } else if (isLib(u)) {
    e.respondWith(caches.open(LIB).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else if (isTile(u)) {
    e.respondWith(caches.open(TILE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) { c.put(req, r.clone()); if (Math.random() < 0.05) trim(); }
      return r;
    }));
  }
});
