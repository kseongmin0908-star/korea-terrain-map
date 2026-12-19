// 지형 단면도: 두 점 사이의 높낮이 그래프
(function () {
  const G = window.GEO, App = window.App;
  if (!App.map) return; // 3D 지도를 열 수 없는 환경(js/map.js의 안내 참고)
  const $ = id => document.getElementById(id);
  const card = $("profileCard"), svg = $("profileSvg"), tip = $("profileTip");
  const P = (App.profile = { armed: false, a: null, b: null, samples: null });

  // ---------- 고도 타일 읽기 (AWS Terrain Tiles, terrarium) ----------
  const Z = 10, tiles = new Map();
  function tileXY(lon, lat) {
    const n = 2 ** Z;
    return [(lon + 180) / 360 * n, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n];
  }
  function loadTile(x, y) {
    const k = x + "/" + y;
    if (!tiles.has(k)) {
      tiles.set(k, fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`)
        .then(r => { if (!r.ok) throw new Error("tile " + r.status); return r.blob(); })
        .then(b => createImageBitmap(b))
        .then(img => {
          const c = document.createElement("canvas");
          c.width = c.height = 256;
          const g = c.getContext("2d", { willReadFrequently: true });
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, 256, 256).data;
        })
        .catch(() => { tiles.delete(k); return null; })); // 실패는 기억하지 않는다: 다음에 그릴 때 다시 받는다
    }
    return tiles.get(k);
  }
  async function elevations(pts) {
    const xy = pts.map(p => tileXY(p[0], p[1]));
    const need = [...new Set(xy.map(([x, y]) => Math.floor(x) + "/" + Math.floor(y)))];
    const data = {};
    await Promise.all(need.map(k => { const [x, y] = k.split("/").map(Number); return loadTile(x, y).then(d => (data[k] = d)); }));
    return xy.map(([x, y]) => {
      const tx = Math.floor(x), ty = Math.floor(y), d = data[tx + "/" + ty];
      if (!d) return null;
      const px = Math.min(255, Math.floor((x - tx) * 256)), py = Math.min(255, Math.floor((y - ty) * 256));
      const i = (py * 256 + px) * 4;
      return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
    });
  }

  // ---------- 기하 ----------
  const KX = lat => 111.32 * Math.cos(lat * Math.PI / 180), KY = 110.57;
  function km(a, b) { const k = KX((a[1] + b[1]) / 2); return Math.hypot((b[0] - a[0]) * k, (b[1] - a[1]) * KY); }
  // 단면선 AB 위의 비율 t와 선까지 거리(km)
  function project(p, a, b) {
    const k = KX((a[1] + b[1]) / 2);
    const ax = 0, ay = 0, bx = (b[0] - a[0]) * k, by = (b[1] - a[1]) * KY;
    const px = (p[0] - a[0]) * k, py = (p[1] - a[1]) * KY;
    const L2 = bx * bx + by * by || 1;
    const t = (px * bx + py * by) / L2;
    const cx = ax + t * bx, cy = ay + t * by;
    return { t, d: Math.hypot(px - cx, py - cy) };
  }
  // 선분 교차: AB와 CD가 만나는 AB 위 비율 t
  function cross(a, b, c, d) {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-12) return null;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  function crossings(a, b, items) {
    const out = [];
    items.forEach(it => {
      let last = -1;
      for (let i = 0; i < it.c.length - 1; i++) {
        const t = cross(a, b, it.c[i], it.c[i + 1]);
        if (t !== null && (last < 0 || Math.abs(t - last) > 0.02)) { out.push({ t, it }); last = t; }
      }
    });
    return out;
  }

  // ---------- 지도 위 단면선 ----------
  const mkA = mk("A"), mkB = mk("B");
  function mk(label) {
    const el = document.createElement("div");
    el.className = "pf-pin";
    el.textContent = label;
    const m = new maplibregl.Marker({ element: el, draggable: true });
    m.on("dragend", () => {
      const ll = m.getLngLat();
      if (label === "A") P.a = [ll.lng, ll.lat]; else P.b = [ll.lng, ll.lat];
      if (P.a && P.b) run();
    });
    return m;
  }
  const hoverEl = document.createElement("div");
  hoverEl.className = "pf-hover";
  const hoverMk = new maplibregl.Marker({ element: hoverEl });

  function setLine() {
    const src = App.map.getSource("profile");
    if (!src) return;
    const f = P.a && P.b ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [P.a, P.b] } }] : [];
    src.setData({ type: "FeatureCollection", features: f });
  }
  document.addEventListener("app:ready", () => {
    const map = App.map;
    map.addSource("profile", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({ id: "profile-casing", type: "line", source: "profile", paint: { "line-color": "#fff", "line-width": 7, "line-opacity": 0.9 } });
    map.addLayer({ id: "profile-line", type: "line", source: "profile", paint: { "line-color": "#1d2830", "line-width": 3, "line-dasharray": [2, 1] } });
  }, { once: true });

  // ---------- 그리기 ----------
  // 화면 읽기 프로그램에는 그리기 결과(다 그림·못 받음)만 한 번 알린다. 창 크기를 바꿔 다시 그릴 때는 조용히 둔다(#profileLive)
  let sayT = 0;
  function hush() { // 알림 줄을 비운다: 닫을 때·새로 그리기 시작할 때(옛 결과가 남아 읽히지 않게)
    clearTimeout(sayT);
    const el = $("profileLive");
    if (el) el.textContent = "";
  }
  function say(t) {
    const el = $("profileLive");
    if (!el) return;
    hush();
    sayT = setTimeout(() => { // 같은 글을 다시 써도 다시 읽히게 잠깐 비웠다가 쓴다
      el.textContent = t;
      // 읽힌 뒤에는 비운다: 카드를 훑어 읽을 때 수치가 두 번(창 크기가 바뀐 뒤엔 옛 값으로) 들리지 않게. 지우는 것은 읽지 않는다
      sayT = setTimeout(() => { el.textContent = ""; }, 8000);
    }, 60);
  }
  async function run() {
    const a = P.a, b = P.b, L = km(a, b);
    mkA.setLngLat(a).addTo(App.map);
    mkB.setLngLat(b).addTo(App.map);
    setLine();
    card.classList.remove("hidden");
    hush();
    $("profileStats").textContent = "고도 자료를 읽는 중…";
    svg.innerHTML = "";
    // 읽는 동안 창 크기가 바뀌어도 앞 단면을 다시 그려 옛 수치를 보이지 않게 비워 둔다
    P.samples = null; $("profileRain").innerHTML = ""; $("profileRainNote").textContent = "";
    const n = Math.max(120, Math.min(700, Math.round(L * 4)));
    const pts = Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    const el = await elevations(pts);
    if (P.a !== a || P.b !== b) return; // 그 사이 다른 단면을 골랐음
    if (el.some(v => v === null)) { // 고도 타일을 하나라도 못 받으면 빈 구간을 평평하게 채워 그리지 않고, 다시 받을 수 있게 한다
      const again = document.activeElement === $("profileStats"); // '다시 불러오기'로 왔는데 또 못 받았으면 새 버튼에 포커스
      const msg = `고도 자료${el.every(v => v === null) ? "를" : " 일부를"} 불러오지 못했습니다. 인터넷 연결을 확인하세요.`;
      $("profileStats").innerHTML = `${msg} <button type="button" class="chip" id="profileRetry">다시 불러오기</button>`;
      // run()이 이 줄을 새로 쓰면 누른 버튼이 사라져 포커스가 길을 잃으므로, 먼저 이 상태 문장(tabindex=-1)으로 옮겨 둔다
      $("profileRetry").onclick = () => { $("profileStats").focus({ preventScroll: true }); run(); };
      if (again) $("profileRetry").focus({ preventScroll: true });
      say(msg);
      return;
    }
    for (let i = 0; i < el.length; i++) if (el[i] === null) el[i] = i ? el[i - 1] : 0;

    // 단면선이 지나는 강·산맥, 가까운 산·고개
    const marks = [];
    crossings(a, b, G.rivers).forEach(({ t, it }) => marks.push({ t, kind: "river", name: it.name, id: it.id }));
    crossings(a, b, G.ranges).forEach(({ t, it }) => marks.push({ t, kind: "range", name: it.name, id: it.id }));
    if (App.layerOn.baekdu) crossings(a, b, [G.baekdu]).forEach(({ t, it }) => marks.push({ t, kind: "range", name: it.name, id: it.id }));
    const near = Math.max(2, Math.min(6, L / 40));
    G.peaks.concat(G.points).forEach(it => {
      const pr = project(it.c, a, b);
      if (pr.t >= 0 && pr.t <= 1 && pr.d <= near) marks.push({ t: pr.t, kind: it.kind === "pass" ? "pass" : it.h && !it.kind ? "peak" : "point", name: it.name, id: it.id, h: it.h, off: pr.d });
    });
    P.samples = { pts, el, L, marks, rain: pts.map((p, i) => (el[i] > 0 ? rainAt(p) : null)) };
    draw();
    say($("profileStats").textContent);
  }

  const fmt = n => (Math.round(n) || 0).toLocaleString("ko-KR");
  // 연강수량 추정: 가까운 기상 관측 지점 8곳의 평년값을 거리로 가중 평균 (기후 지도와 같은 방법)
  const ST = (G.climate || []).map(r => ({ lon: r[3][0], lat: r[3][1], p: r[6] })).filter(s => s.p > 0);
  function rainAt(p) {
    if (!ST.length) return null;
    const k = Math.cos(p[1] * Math.PI / 180);
    const d = ST.map(s => [((s.lon - p[0]) * k) ** 2 + (s.lat - p[1]) ** 2, s.p]).sort((a, b) => a[0] - b[0]).slice(0, 8);
    if (d[0][0] < 1e-8) return d[0][1];
    let w = 0, v = 0;
    d.forEach(([dd, pv]) => { const ww = 1 / dd; w += ww; v += ww * pv; });
    return v / w;
  }
  function drawRain(S, m, iw, W, n) {
    const rs = $("profileRain");
    const vals = S.rain.filter(v => v != null);
    if (!rs || !vals.length) { if (rs) rs.innerHTML = ""; $("profileRainNote").textContent = ""; return; }
    const H = 74, top = 8, bot = 16, ih = H - top - bot;
    const hi = Math.max(1600, Math.ceil(Math.max(...vals) / 400) * 400);
    const Y = v => top + (1 - v / hi) * ih, X = t => m.l + t * iw;
    const bw = Math.max(1, iw / (n + 1));
    let h = `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" class="pf-grid"/>`;
    [hi / 2, hi].forEach(v => (h += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="pf-grid"/><text x="${m.l - 6}" y="${Y(v) + 4}" class="pf-ax" text-anchor="end">${fmt(v)}</text>`));
    S.rain.forEach((v, i) => {
      if (v == null) return;
      const c = v < 1100 ? "#c8a46a" : v < 1300 ? "#a9c98e" : v < 1500 ? "#6fb0c8" : "#2f6fb0";
      h += `<rect x="${(X(i / n) - bw / 2).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0) - Y(v)).toFixed(1)}" fill="${c}"/>`;
    });
    h += `<text x="4" y="${H - 3}" class="pf-ax">연강수량(mm)</text>`;
    rs.setAttribute("viewBox", `0 0 ${W} ${H}`);
    rs.innerHTML = h;
    // 최고점 양쪽 비교
    const i = S.el.indexOf(Math.max(...S.el));
    const avg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const A = avg(S.rain.slice(0, i)), B = avg(S.rain.slice(i + 1));
    let note = "막대는 단면선을 따라 추정한 연강수량입니다 (기상청 1991~2020 평년값을 관측 지점 사이로 이어 계산).";
    if (A && B && i > n * 0.08 && i < n * 0.92) {
      const r = A > B ? A / B : B / A;
      if (r >= 1.12) note = `<b>최고점을 사이에 두고 ${A > B ? "A" : "B"} 쪽이 약 ${Math.round((r - 1) * 100)}% 더 비가 많아요</b> (A 쪽 평균 ${fmt(A)}mm, B 쪽 ${fmt(B)}mm). 습한 바람이 부딪히는 바람받이와 넘어간 바람그늘의 차이를 생각해 보세요. ` + note;
      else note = `최고점 양쪽의 강수량 차이는 크지 않아요 (A 쪽 평균 ${fmt(A)}mm, B 쪽 ${fmt(B)}mm). ` + note;
    }
    $("profileRainNote").innerHTML = note;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function draw() {
    const S = P.samples;
    if (!S) return;
    const W = svg.clientWidth || 600, H = svg.clientHeight || 190;
    const m = { l: 46, r: 12, t: 30, b: 34 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.max(...S.el), min = Math.min(...S.el);
    const lo = Math.min(0, Math.floor(min / 100) * 100);
    const hi = Math.max(200, Math.ceil(max * 1.12 / 100) * 100);
    const X = t => m.l + t * iw, Y = v => m.t + (1 - (v - lo) / (hi - lo)) * ih;
    const n = S.el.length - 1;

    let h = "";
    // 바다(0m 아래)
    if (lo < 0) h += `<rect x="${m.l}" y="${Y(0)}" width="${iw}" height="${Y(lo) - Y(0)}" class="pf-sea"/>`;
    // 눈금
    const step = [100, 200, 250, 500, 1000][[100, 200, 250, 500, 1000].findIndex(s => (hi - lo) / s <= 6)] || 1000;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step)
      h += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="pf-grid"/><text x="${m.l - 6}" y="${Y(v) + 4}" class="pf-ax" text-anchor="end">${fmt(v + 0)}</text>`;
    const kstep = [5, 10, 20, 25, 50, 100][[5, 10, 20, 25, 50, 100].findIndex(s => S.L / s <= 8)] || 100;
    for (let d = 0; d <= S.L; d += kstep)
      h += `<text x="${X(d / S.L)}" y="${H - m.b + 14}" class="pf-ax" text-anchor="middle">${d}</text>`;
    h += `<text x="${W - m.r}" y="${H - 4}" class="pf-ax" text-anchor="end">거리(km)</text><text x="4" y="12" class="pf-ax">고도(m)</text>`;
    // 지형 면
    let d = `M${X(0)},${Y(lo)}`;
    S.el.forEach((v, i) => (d += `L${X(i / n).toFixed(1)},${Y(Math.max(v, lo)).toFixed(1)}`));
    d += `L${X(1)},${Y(lo)}Z`;
    h += `<defs><linearGradient id="pfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a32"/><stop offset=".55" stop-color="#b9905c"/><stop offset="1" stop-color="#7d9b5a"/></linearGradient></defs>`;
    h += `<path d="${d}" fill="url(#pfg)" class="pf-land"/>`;
    // 표시
    const elAt = t => S.el[Math.round(t * n)];
    const used = [];
    const row = x => { let r = 0; while (used.some(u => u.r === r && Math.abs(u.x - x) < 62)) r++; used.push({ x, r }); return r; };
    S.marks.sort((p, q) => p.t - q.t).forEach(k => {
      const x = X(k.t), y = Y(elAt(k.t));
      if (k.kind === "river") {
        h += `<line x1="${x}" x2="${x}" y1="${y}" y2="${H - m.b}" class="pf-river"/><circle cx="${x}" cy="${y}" r="3.5" class="pf-river-dot"/>`;
        h += `<text x="${x}" y="${H - m.b - 4}" class="pf-river-t" text-anchor="middle">${esc(k.name)}</text>`;
      } else {
        const r = row(x), ty = m.t - 16 + r * 13;
        const cls = k.kind === "range" ? "pf-range-t" : k.kind === "pass" ? "pf-pass-t" : "pf-peak-t";
        h += `<line x1="${x}" x2="${x}" y1="${ty + 3}" y2="${y - 3}" class="pf-lead"/>`;
        if (k.kind !== "range") h += `<circle cx="${x}" cy="${y}" r="3" class="${k.kind === "pass" ? "pf-pass" : "pf-peak"}"/>`;
        h += `<text x="${x}" y="${ty}" class="${cls}" text-anchor="middle">${esc(k.name)}${k.h ? " " + fmt(k.h) : ""}${k.off >= 1 ? ` (${Math.round(k.off)}km 옆)` : ""}</text>`;
      }
    });
    h += `<line id="pfCursor" class="pf-cursor" y1="${m.t}" y2="${H - m.b}" x1="-10" x2="-10"/>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = h;

    // 요약: 최고점, 길이, 세로 과장
    const iMax = S.el.indexOf(max);
    const ve = (S.L * 1000 / iw) / ((hi - lo) / ih);
    const q = S.el.length > 4 ? describeSlope(S) : "";
    $("profileStats").innerHTML = `길이 <b>${fmt(S.L)}km</b> · 최고 <b>${fmt(max)}m</b> (A에서 ${fmt(S.L * iMax / n)}km) · 세로 과장 약 ${fmt(ve)}배${q}`;
    P.geom = { m, iw, W, H, n };
    if (S.rain) drawRain(S, m, iw, W, n);
  }

  // 양쪽 경사 비교: 최고점 기준 왼쪽·오른쪽 평균 경사
  function describeSlope(S) {
    const n = S.el.length - 1, i = S.el.indexOf(Math.max(...S.el));
    if (i < n * 0.08 || i > n * 0.92) return "";
    const kmPer = S.L / n;
    const left = (S.el[i] - Math.max(0, S.el[0])) / (i * kmPer), right = (S.el[i] - Math.max(0, S.el[n])) / ((n - i) * kmPer);
    if (left <= 0 || right <= 0) return "";
    const r = left > right ? left / right : right / left;
    if (r < 1.6) return "";
    return ` · 최고점에서 <b>${left > right ? "A" : "B"} 쪽이 약 ${r.toFixed(1)}배 급경사</b>`;
  }

  // ---------- 그래프 위 커서 ↔ 지도 ----------
  svg.addEventListener("mousemove", e => {
    const S = P.samples, g = P.geom;
    if (!S || !g) return;
    const rect = svg.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (g.W / rect.width);
    const t = Math.max(0, Math.min(1, (x - g.m.l) / g.iw));
    const i = Math.round(t * g.n);
    const cur = $("pfCursor");
    if (cur) { cur.setAttribute("x1", g.m.l + t * g.iw); cur.setAttribute("x2", g.m.l + t * g.iw); }
    tip.textContent = `A에서 ${(t * S.L).toFixed(1)}km · 고도 ${fmt(S.el[i])}m` + (S.rain && S.rain[i] != null ? ` · 연강수량 약 ${fmt(S.rain[i])}mm` : "");
    tip.style.opacity = 1;
    hoverMk.setLngLat(S.pts[i]).addTo(App.map);
  });
  svg.addEventListener("mouseleave", () => { tip.style.opacity = 0; hoverMk.remove(); });
  svg.addEventListener("click", e => {
    const t = e.target.closest("text");
    if (!t || !P.samples) return;
    const k = P.samples.marks.find(mk => t.textContent.startsWith(mk.name));
    if (k) App.showInfo(k.id, false);
  });
  window.addEventListener("resize", () => { if (!card.classList.contains("hidden")) draw(); });

  // ---------- 조작 ----------
  P.arm = function () {
    P.clear();
    P.armed = true;
    document.body.classList.add("pf-armed");
    $("profileStats").textContent = "";
    $("profileHint").textContent = "지도에서 시작점(A)을 클릭하세요.";
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
  };
  P.click = function (ll) {
    if (App.sfx) App.sfx("snap");
    if (!P.a || (P.a && P.b)) {
      P.a = [ll.lng, ll.lat]; P.b = null;
      mkA.setLngLat(P.a).addTo(App.map); mkB.remove(); setLine();
      $("profileHint").textContent = "이제 끝점(B)을 클릭하세요.";
    } else {
      P.b = [ll.lng, ll.lat];
      P.armed = false;
      document.body.classList.remove("pf-armed");
      $("profileHint").textContent = "A·B 핀을 끌어 옮기면 단면이 다시 그려집니다.";
      run();
      App.keepInView([P.a, P.b]); // 열린 단면도 카드가 A·B를 가리면 보이는 곳으로 옮긴다
    }
  };
  P.show = function (a, b, cam) {
    P.clear();
    P.a = a; P.b = b;
    $("profileHint").textContent = "A·B 핀을 끌어 옮기면 단면이 다시 그려집니다.";
    run();
    // 단면도 카드가 열린 뒤에 재서, 단면선 A–B가 카드에 가리지 않는 곳에 들어오게(대표 구간의 확대 정도는 넘지 않게)
    if (cam) App.fitCam([a, b], { padding: 50, maxZoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing, duration: 1800 });
  };
  P.clear = function () {
    P.armed = false; P.a = P.b = null; P.samples = null;
    hush();
    document.body.classList.remove("pf-armed");
    mkA.remove(); mkB.remove(); hoverMk.remove();
    setLine();
    card.classList.add("hidden");
    $("profileHint").textContent = "";
  };
  $("profileClose").onclick = P.clear;
  $("profileDraw").onclick = P.arm;

  // 대표 구간
  const PRESETS = [
    { name: "서해 → 동해 (서울·대관령 지나기)", note: "동고서저", a: [126.45, 37.56], b: [129.15, 37.72],
      cam: { center: [127.8, 37.4], zoom: 6.9, pitch: 50, bearing: -10 } },
    { name: "대관령 넘기 (영서 ↔ 영동)", note: "높새바람", a: [128.35, 37.6], b: [129.0, 37.78],
      cam: { center: [128.68, 37.62], zoom: 8.7, pitch: 60, bearing: -20 } },
    { name: "지리산 넘기 (호남 ↔ 영남)", note: "소백산맥", a: [127.25, 35.40], b: [128.25, 35.27],
      cam: { center: [127.75, 35.28], zoom: 8.3, pitch: 60, bearing: 0 } },
    { name: "조령 넘기 (호서 ↔ 영남)", note: "영남대로", a: [127.75, 36.95], b: [128.35, 36.65],
      cam: { center: [128.05, 36.75], zoom: 8.6, pitch: 60, bearing: 0 } },
    { name: "낭림산맥 가로지르기 (관서 ↔ 관북)", note: "1차 산맥", a: [125.7, 40.05], b: [128.4, 40.45],
      cam: { center: [127.0, 40.0], zoom: 6.9, pitch: 50, bearing: 0 } },
    { name: "한라산 남북 단면", note: "순상 화산", a: [126.53, 33.56], b: [126.53, 33.20],
      cam: { center: [126.53, 33.30], zoom: 9.2, pitch: 55, bearing: 90 } }
  ];
  $("profilePresets").innerHTML = PRESETS.map((p, i) => `<button class="chip" data-pf="${i}">${p.name}</button>`).join("");
  $("profilePresets").addEventListener("click", e => {
    const b = e.target.closest("[data-pf]");
    if (!b) return;
    const p = PRESETS[+b.dataset.pf];
    P.show(p.a, p.b, p.cam);
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
  });
})();
