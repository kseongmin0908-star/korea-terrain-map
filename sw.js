// 서비스 워커: 사이트 파일은 '새것 먼저(안 되면 저장본)', 라이브러리는 저장본을 쓰며 뒤에서 갱신,
// 지도 타일은 본 곳만 저장해 두었다가 인터넷이 끊겨도 다시 보여 준다.
// 설치할 때 지도 화면(index.html)과 그 화면이 부르는 파일을 미리 저장해 두어, 한 번 연 뒤에는 인터넷 없이도 화면이 뜬다.
// 저장 칸 이름(APP·LIB)을 바꾸면 옛 칸은 새 칸이 다 찼을 때 지운다(dropOldShell). v2: 버전별 사본이 쌓인 v1과 예전 Pretendard 글꼴을 비움.
const APP = "app-v2", LIB = "lib-v2", TILE = "tile-v1", TILE_MAX = 1500;
const OFFLINE = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>인터넷 연결 없음</title>' +
  '<p style="font:16px/1.6 sans-serif;padding:16px">인터넷에 연결되어 있지 않아 이 설명 페이지를 열 수 없어요. 연결된 뒤 다시 열어 주세요.</p></html>';

const isLib = u => /(^|\.)(unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
const isTile = u => /elevation-tiles-prod|arcgisonline\.com|api\.vworld\.kr/.test(u.href);
const isOwn = href => new URL(href).origin === location.origin;

// index.html이 부르는 파일 주소: 같은 사이트의 <script src>, <link rel="stylesheet·manifest·icon"> href, 라이브러리(unpkg 등) 주소.
// ?v= 버전 꼬리까지 그대로 읽으므로, 파일 이름과 버전을 여기에 따로 적어 두지 않아도 된다.
function shellUrls(html, base) {
  const out = new Set();
  for (const m of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
    const tag = m[0], attr = n => (tag.match(new RegExp("\\s" + n + "\\s*=\\s*[\"']([^\"']+)", "i")) || [])[1];
    const ref = /^script$/i.test(m[1]) ? attr("src")
      : /^(stylesheet|manifest|icon|apple-touch-icon)$/i.test(attr("rel") || "") ? attr("href") : "";
    if (!ref) continue;
    try {
      const u = new URL(ref.replace(/&amp;/g, "&"), base);
      if (u.origin === location.origin || isLib(u)) out.add(u.href);
    } catch (err) { /* 잘못된 주소는 건너뜀 */ }
  }
  return [...out];
}

// 지도 화면이 쓰는 파일 중 아직 저장하지 않은 것만 받아 두고, ?v=가 바뀌어 더는 쓰지 않는 옛 사본은 지운다
async function syncShell(html, base) {
  const want = shellUrls(html, base);
  const [app, lib] = await Promise.all([caches.open(APP), caches.open(LIB)]);
  await Promise.all(want.map(async href => {
    const c = isOwn(href) ? app : lib;
    if (await c.match(href)) return;
    try {
      const r = await fetch(href);
      if (r.ok) await c.put(href, r);
    } catch (err) { /* 인터넷이 없으면 다음 기회에 */ }
  }));
  const now = new Map(want.filter(isOwn).map(href => [new URL(href).pathname, href]));
  for (const req of await app.keys()) {
    const cur = now.get(new URL(req.url).pathname);
    if (cur && cur !== req.url && await app.match(cur)) await app.delete(req);
  }
}

// 지도 화면 HTML을 저장본(./ 와 index.html)으로 두고 그 화면이 쓰는 파일을 맞춘다.
// 지도 화면이 아닌 HTML(공용 와이파이 로그인 화면 등)은 저장하지 않는다.
async function keepShell(html) {
  if (!html.includes('id="map"')) return;
  const base = new URL("./", location.href).href, c = await caches.open(APP);
  const page = () => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  await c.put(base, page());
  await c.put(base + "index.html", page());
  await syncShell(html, base);
}

// 지도 화면을 받지 못하면(인터넷이 잠깐 끊김·서버 오류·공용 와이파이 로그인 화면) 설치를 실패시킨다.
// 그러면 옛 서비스 워커와 그 저장본을 그대로 쓰고, 브라우저가 다음 방문 때 다시 설치한다.
self.addEventListener("install", e => {
  e.waitUntil(fetch("./", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error("지도 화면 " + r.status); return r.text(); })
    .then(html => { if (!html.includes('id="map"')) throw new Error("지도 화면이 아님"); return keepShell(html); })
    .then(() => self.skipWaiting()));
});
// 인터넷 없이 지도 화면을 그리는 데 꼭 필요한 파일: 같은 사이트의 스크립트·스타일과 지도 프로그램(unpkg). 글꼴 CSS(jsdelivr·Google)·아이콘은 없어도 화면이 뜬다
const needed = href => { const u = new URL(href); return isOwn(href) ? /\.(js|css)$/.test(u.pathname) : u.hostname === "unpkg.com"; };
// 새 저장 칸(APP·LIB)에 지도 화면과 그 화면이 꼭 쓰는 파일이 모두 들어 있는지
async function shellReady() {
  const base = new URL("./", location.href).href, [app, lib] = await Promise.all([caches.open(APP), caches.open(LIB)]);
  const page = await app.match(base);
  if (!page) return false;
  for (const href of shellUrls(await page.text(), base).filter(needed)) if (!(await (isOwn(href) ? app : lib).match(href))) return false;
  return true;
}
// 이름이 바뀐 옛 칸(app-v1·lib-v1 등)은 새 칸이 다 찼을 때만 지운다. 설치 중 일부 파일을 못 받았으면 옛 저장본을 남겨 두었다가
// (그동안 인터넷이 끊겨도 옛 저장본으로 화면이 뜬다) 다음에 지도 화면을 열어 새 칸이 다 차면 그때 지운다.
async function dropOldShell() {
  if (!(await shellReady().catch(() => false))) return;
  for (const k of await caches.keys()) if (/^(app|lib)-v\d+$/.test(k) && k !== APP && k !== LIB) await caches.delete(k);
}
// 그 밖의 옛 칸은 바로 지운다. 지도 타일 칸은 이름이 같아 그대로 쓴다.
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![APP, LIB, TILE].includes(k) && !/^(app|lib)-v\d+$/.test(k)).map(k => caches.delete(k))))
    .then(dropOldShell)
    .then(() => self.clients.claim()));
});

async function trim() {
  const c = await caches.open(TILE), ks = await c.keys();
  for (let i = 0; i < ks.length - TILE_MAX; i++) await c.delete(ks[i]);
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    // 지도 화면으로 들어오는 길(./ 또는 index.html, 뒤에 ?fbclid= 같은 꼬리가 붙어도)
    const shellNav = req.mode === "navigate" && /\/(index\.html)?$/.test(u.pathname) && !u.pathname.includes("/learn/");
    e.respondWith(fetch(req).then(r => {
      if (r.ok) {
        if (shellNav) {
          // 지도 화면을 새로 받으면 저장본(./ 와 index.html)을 바꾸고, 그 화면이 쓰는 파일을 저장하며 옛 버전 사본을 정리한다.
          // 들어온 주소 그대로(꼬리 포함) 따로 저장하지는 않는다: 그런 사본은 다시 고쳐지지 않아 나중에 옛 화면에 새 파일이 섞일 수 있다
          const page = r.clone();
          try { e.waitUntil(page.text().then(keepShell).then(dropOldShell).catch(() => {})); } catch (err) { /* 무시 */ }
        } else {
          const cp = r.clone();
          caches.open(APP).then(c => c.put(req, cp));
        }
      }
      return r;
    }).catch(async () => {
      // 인터넷이 없으면 저장본. 지금 칸(APP)을 먼저 보고, 없으면 옛 칸(설치 중 다 못 채워 남겨 둔 칸)까지 찾는다
      const app = await caches.open(APP), base = new URL("./", location.href).href;
      if (shellNav) return (await app.match(base)) || (await caches.match(base)) || (await caches.match("index.html")) || Response.error();
      return (await app.match(req)) || (await caches.match(req)) ||
        (await app.match(req, { ignoreSearch: true })) || (await caches.match(req, { ignoreSearch: true })) ||
        (req.mode !== "navigate" ? Response.error()
          // 글로 읽는 설명(learn/)은 저장해 두지 않은 페이지면 지도 화면 대신 짧은 안내를 보인다(지도 화면은 이 주소에서 제대로 뜨지 않음)
          : u.pathname.includes("/learn/") ? new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })
          : (await app.match(base)) || (await caches.match("index.html")) || Response.error());
    }));
  } else if (isLib(u)) {
    e.respondWith(caches.open(LIB).then(async c => {
      const hit = (await c.match(req)) || (await caches.match(req)); // 지금 칸에 없으면 옛 칸(lib-v1 등)에 남은 저장본이라도
      const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else if (isTile(u)) {
    e.respondWith(caches.open(TILE).then(async c => {
      // 브이월드는 오류도 200으로 답하며 그림 대신 글(XML)을 보낸다. 그런 답은 저장하지 않고, 예전에 저장된 것도 쓰지 않는다(쓰면 브이월드가 되살아나도 사진이 안 보인다)
      const isPic = r => !/xml|text/.test(r.headers.get("content-type") || ""), hit = await c.match(req);
      if (hit && isPic(hit)) return hit;
      const r = await fetch(req);
      if (r.ok && isPic(r)) { c.put(req, r.clone()); if (Math.random() < 0.05) trim(); }
      return r;
    }));
  }
});
