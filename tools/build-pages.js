// 글로 읽는 설명 페이지(learn/)와 sitemap.xml · llms.txt 만들기 (개발용 도구, 사이트에서 실행되지 않음)
//
// 검색 엔진(네이버·구글)과 AI 검색은 자바스크립트로 그리는 지도 속 설명을 잘 읽지 못한다.
// 그래서 지도 앱의 설명 카드와 '같은 함수'(App.cardHTML)로 강·산·고개·지형마다 정적 HTML 페이지를 만든다.
// 데이터(js/data/*.js)를 고치면 이 도구를 다시 돌리면 된다. 내용과 정확도 표시가 지도 앱과 늘 같게 유지된다.
//
// 사용법(내 컴퓨터에서만)
//   1) 사이트 폴더에서:  python -m http.server 8765      (지도 사이트)
//                        python tools/recv.py              (만든 파일을 폴더에 저장해 주는 도우미)
//   2) 브라우저로 http://localhost:8765/ 를 열고, 개발자 도구 콘솔에서:
//        const s = document.createElement("script"); s.src = "tools/build-pages.js?" + Date.now(); document.body.appendChild(s);
//   3) 콘솔에 '완료'와 만든 파일 수가 나오면 끝. 깨진 링크가 있으면 경고로 알려 준다.
(async function () {
  "use strict";
  const G = window.GEO, App = window.App;
  if (!App || !App.cardHTML || !App.learnPath) { console.error("지도 페이지(index.html)에서 실행하세요."); return; }
  // 설명 카드는 데이터만으로 만든다. 데이터 목록(App.index)이 이미 있으면 지도(3D)가 다 뜨기를 기다리지 않는다
  if (!App.ready && !(App.index && Object.keys(App.index).length)) await new Promise(r => document.addEventListener("app:ready", r, { once: true }));

  const SITE = "https://kseongmin0908-star.github.io/korea-terrain-map/";
  const SAVE = "http://127.0.0.1:8766";
  const NAME = "한반도 지형 학습 지도";
  const VER = (((document.querySelector('link[href*="css/style.css"]') || {}).href || "").split("v=")[1] || "1").replace(/[^\w.-]/g, "");
  if (!/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/.test(G.checkedAt || "")) { console.error("GEO.checkedAt 날짜를 읽지 못했습니다."); return; }
  // 경고는 콘솔에 보이고, 끝난 뒤 window.__buildResult.warns 에도 모은다
  const WARN = [];
  const warn = (...a) => { WARN.push(a.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ")); console.warn(...a); };

  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 작업용 문서: 여기서 만든 HTML 조각은 그림 등을 불러오지 않는다
  const DOC = document.implementation.createHTMLDocument("");
  // 문단·표 칸 사이에 띄어쓰기를 넣고 글자만 뽑는다(그냥 textContent 는 '합니다.그래서'처럼 붙는다)
  const text = html => { const d = DOC.createElement("div"); d.innerHTML = html;
    d.querySelectorAll("p, li, dt, dd, th, td, tr, br, div, h1, h2, h3, h4").forEach(e => e.after(" "));
    return d.textContent.replace(/\s+/g, " ").trim(); };
  // 길면 줄인다: 뒤쪽에 문장 끝('다.' '요.')이 있으면 거기서 끊고, 없으면 낱말 단위로 끊고 '…'
  const cut = (s, n) => {
    if (s.length <= n) return s;
    const a = s.slice(0, n - 1), re = /[다요]\)?\.(?=\s)/g; // '…다.' '…요.' '…다).'
    let k = -1, m; while ((m = re.exec(a))) k = m.index + m[0].length;
    if (k >= n * 0.5) return a.slice(0, k);
    // 괄호 안에서 끊기게 되면 괄호 앞에서 끊는다('…설명한다(…' 방지)
    const o = a.lastIndexOf("(");
    if (o > a.lastIndexOf(")") && o >= n * 0.5) { const b = a.slice(0, o).trimEnd(); return /[다요]$/.test(b) ? b + "." : b + "…"; }
    return a.replace(/[\s,·(]+[^\s,·(]*$/, "").replace(/[\s=→·,(]+$/, "") + "…";
  };
  const fmt = n => Number(n).toLocaleString("ko-KR");
  const fmtD = n => Number(n).toLocaleString("ko-KR", { maximumFractionDigits: 2 });
  const plain = s => String(s).replace(/\s*\(.*?\)\s*/g, "").trim();
  // 받침이 있으면 a(은·이), 없으면 b(는·가)
  const josa = (w, a, b) => { const s = plain(w); const c = s.charCodeAt(s.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };

  // ---------- 주소 ----------
  const pathOf = id => App.learnPath(id); // 예: "learn/river/nakdong.html", "learn/regions.html#gwanbuk"
  function rel(from, to) {
    const [tp, hash] = to.split("#");
    const f = from.split("/"); f.pop();
    const t = tp.split("/");
    let i = 0;
    while (i < f.length && i < t.length - 1 && f[i] === t[i]) i++;
    const r = "../".repeat(f.length - i) + t.slice(i).join("/");
    return (r || "./") + (hash ? "#" + hash : "");
  }
  const mapHref = (from, hash) => rel(from, "") + (hash ? "#" + hash : "");
  const typeOf = id => (App.index[id] ? App.index[id].type : null);
  const itemOf = id => (App.index[id] ? App.index[id].item : null);

  // ---------- 위치 그림 (바탕: 고도 자료로 그린 음영 기복도) ----------
  const TZ = 8, WP = 256 * 2 ** TZ;
  const mx = lon => (lon + 180) / 360 * WP;
  const my = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WP; };
  function frame(bb, outW, img) {
    const X0 = mx(bb.w), X1 = mx(bb.e), Y0 = my(bb.n), Y1 = my(bb.s), SC = outW / (X1 - X0);
    return { X0, X1, Y0, Y1, SC, OUTW: outW, OUTH: Math.round((Y1 - Y0) * SC), RELIEF: img };
  }
  // 바탕 그림 두 장: 한반도(대부분의 페이지)와, 배타적 경제 수역·한일 공동 개발 구역·이어도까지 담은 넓은 그림(우리 바다 페이지)
  const MAIN = frame({ w: 123.8, e: 132.0, s: 32.85, n: 43.1 }, 880, "learn/img/relief.webp");
  const WIDE = frame({ w: 122.4, e: 134.3, s: 28.3, n: 43.1 }, 760, "learn/img/relief-sea.webp");
  let X0, X1, Y0, Y1, SC, OUTW, OUTH, RELIEF;
  const useFrame = f => ({ X0, X1, Y0, Y1, SC, OUTW, OUTH, RELIEF } = f);
  useFrame(MAIN);
  const P = c => [(mx(c[0]) - X0) * SC, (my(c[1]) - Y0) * SC];
  // 위치를 가늠하는 도시 (시청 부근, 대략)
  // 그림·안내 줄에 쓰는 출처 표시(라이선스가 요구하는 링크 포함)
  const MR_LINK = `<a href="https://www.marineregions.org/">Marine Regions</a>(<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)`;
  const LAW_LINK = `<a href="${esc((G.lawSource || {}).url || "https://www.law.go.kr/")}">영해 및 접속수역법 시행령</a>`;
  const MR_CREDIT = `바다 경계: ${MR_LINK}.`;
  const LAW_CREDIT = `직선 기선: ${LAW_LINK} 별표 1 좌표. 대한 해협 한계선: 같은 시행령 별표 2 규정대로 계산.`;
  const STRAIT_CREDIT = `한계선: ${LAW_LINK} 별표 2 규정대로 계산. 빗금의 바깥 경계(12해리선): ${MR_LINK}.`;
  const BASE_CREDIT = `기선·기점: ${LAW_LINK} 별표 1 좌표.`;
  const OSM_LINK = `<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>`;
  // 글자 색: 해안 지형의 청록(#0f9a9a)은 흰 바탕에서 글자로 읽기에 옅어(3.4:1) 설명 페이지에서는 진하게 쓴다
  const TC = { "#0f9a9a": "#0b7a7a", "#c9803a": "#8a5418" }; // 2차 산맥 주황(#c9803a)도 글자로는 옅다
  const tc = c => TC[c] || c;
  const CITIES = [["서울", [126.978, 37.566]], ["인천", [126.705, 37.456]], ["대전", [127.385, 36.351]], ["대구", [128.601, 35.871]], ["부산", [129.075, 35.18]],
    ["광주", [126.852, 35.16]], ["울산", [129.311, 35.539]], ["강릉", [128.876, 37.752]], ["제주", [126.531, 33.5]], ["평양", [125.754, 39.039]]];

  function rdp(pts, eps) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop();
      const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
      let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) {
        const d = L > 1e-9 ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
        if (d > md) { md = d; mi = i; }
      }
      if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  const pathD = (coords, eps, close) => {
    const pts = rdp(coords.map(P), eps);
    return "M" + pts.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join("L") + (close ? "Z" : "");
  };

  async function buildRelief(f) {
    useFrame(f);
    const tx0 =Math.floor(X0 / 256), tx1 = Math.floor((X1 - 1e-6) / 256), ty0 = Math.floor(Y0 / 256), ty1 = Math.floor((Y1 - 1e-6) / 256);
    const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
    const src = document.createElement("canvas"); src.width = W; src.height = H;
    const sx = src.getContext("2d", { willReadFrequently: true });
    const jobs = [];
    // 지도와 같은 자료(틀린 칸을 고친 것, js/map.js의 App.demTile)
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(App.demTile(TZ, tx, ty)
      .then(t => sx.putImageData(new ImageData(t.data, 256, 256), (tx - tx0) * 256, (ty - ty0) * 256),
        e => { throw new Error(`고도 타일을 못 받음 ${TZ}/${tx}/${ty} (${e.message})`); }));
    await Promise.all(jobs);
    const d = sx.getImageData(0, 0, W, H).data;
    const el = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) el[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    const out = sx.createImageData(W, H), o = out.data;
    const zen = Math.PI / 4, az = (360 - 315 + 90) * Math.PI / 180, ZF = 2.2;
    const tint = [[0, [236, 231, 210]], [200, [228, 218, 186]], [600, [216, 198, 158]], [1200, [198, 174, 134]], [2000, [178, 152, 118]], [3000, [160, 136, 108]]];
    const landCol = h => {
      for (let k = 1; k < tint.length; k++) if (h < tint[k][0]) {
        const [h0, c0] = tint[k - 1], [h1, c1] = tint[k], t = (h - h0) / (h1 - h0);
        return c0.map((v, j) => v + (c1[j] - v) * t);
      }
      return tint[tint.length - 1][1];
    };
    for (let y = 0; y < H; y++) {
      const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty0 * 256 + y + 0.5) / WP)));
      const px = 40075016.686 * Math.cos(lat) / WP; // 한 픽셀의 땅 위 길이(m)
      const ym = Math.max(0, y - 1) * W, y0 = y * W, yp = Math.min(H - 1, y + 1) * W;
      for (let x = 0; x < W; x++) {
        const i = y0 + x, h = el[i];
        let r, g, b;
        if (h <= 0) {
          const t = Math.min(1, -h / 2500);
          r = 206 - 42 * t; g = 221 - 32 * t; b = 231 - 18 * t;
        } else {
          const xm = Math.max(0, x - 1), xp = Math.min(W - 1, x + 1);
          const A = el[ym + xm], B = el[ym + x], C = el[ym + xp], D = el[y0 + xm], F = el[y0 + xp], Gg = el[yp + xm], Hh = el[yp + x], I = el[yp + xp];
          const dzdx = ((C + 2 * F + I) - (A + 2 * D + Gg)) / (8 * px);
          const dzdy = ((Gg + 2 * Hh + I) - (A + 2 * B + C)) / (8 * px);
          const slope = Math.atan(ZF * Math.hypot(dzdx, dzdy)), asp = Math.atan2(dzdy, -dzdx);
          const hs = Math.max(0, Math.cos(zen) * Math.cos(slope) + Math.sin(zen) * Math.sin(slope) * Math.cos(az - asp));
          const k = 0.55 + 0.6 * hs;
          [r, g, b] = landCol(h).map(v => Math.min(255, v * k));
        }
        o[i * 4] = r; o[i * 4 + 1] = g; o[i * 4 + 2] = b; o[i * 4 + 3] = 255;
      }
    }
    sx.putImageData(out, 0, 0);
    const cv = document.createElement("canvas"); cv.width = OUTW; cv.height = OUTH;
    const c2 = cv.getContext("2d"); c2.imageSmoothingQuality = "high";
    c2.drawImage(src, X0 - tx0 * 256, Y0 - ty0 * 256, X1 - X0, Y1 - Y0, 0, 0, OUTW, OUTH);
    // 위치를 가늠하도록 시·도 경계, 휴전선, 모든 강을 옅게 그려 둔다
    const stroke = (coords, style, w, dash) => {
      c2.beginPath(); coords.forEach((c, i) => { const [x, y] = P(c); i ? c2.lineTo(x, y) : c2.moveTo(x, y); });
      c2.strokeStyle = style; c2.lineWidth = w; c2.setLineDash(dash || []); c2.lineJoin = "round"; c2.stroke();
    };
    (G.sido || []).forEach(s => s.mp.forEach(poly => poly.forEach(ring => stroke(ring, "rgba(110,90,70,.42)", 0.7))));
    if (G.mdl) stroke(G.mdl.c, "rgba(70,70,70,.55)", 1, [4, 3]);
    G.rivers.forEach(r => stroke(r.c, "rgba(50,115,175,.6)", r.kind === "trib" ? 0.9 : 1.3));
    return cv.toDataURL("image/webp", 0.8);
  }

  // 겹쳐 그릴 모양: { k: "line" | "pt" | "poly", c, color, w, label, lc(라벨 좌표), dash, fill }
  const svgSeq = {}; // 그림 번호는 페이지마다 따로 센다(다른 페이지가 늘거나 줄어도 이 페이지 내용이 그대로 유지되게)
  function svgMap(from, shapes, opt) {
    opt = opt || {};
    useFrame(opt.frame || MAIN);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const eat = c => { const [x, y] = P(c); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    shapes.forEach(s => {
      if (s.ctx) return; // 맥락용 모양은 범위 계산에서 뺀다
      if (s.k === "pt") eat(s.c); else if (s.k === "line" || s.k === "bounds") s.c.forEach(eat); else s.c.forEach(ring => ring.forEach(eat));
    });
    if (!isFinite(x0)) { x0 = 0; y0 = 0; x1 = OUTW; y1 = OUTH; }
    let w = x1 - x0, h = y1 - y0;
    const pad = Math.max(w, h) * 0.16 + 18;
    w += pad * 2; h += pad * 2;
    const minW = OUTW * (opt.minW || 0.36);
    w = Math.max(w, minW); h = Math.max(h, minW * 0.8);
    if (h > w * 4 / 3) w = h * 3 / 4; else if (w > h * 4 / 3) h = w * 3 / 4;
    w = Math.min(w, OUTW); h = Math.min(h, OUTH);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const vx = Math.min(Math.max(cx - w / 2, 0), OUTW - w), vy = Math.min(Math.max(cy - h / 2, 0), OUTH - h);
    const fs = Math.max(w / 28, 9), eps = w / 900;
    // 폰(그림 너비 약 320px)에서는 글자를 11px 아래로 작아지지 않게 키운다(css/learn.css 의 --u). 자리 계산은 그 크기로 한다
    const fl = w / 320 * 11;
    svgSeq[from] = (svgSeq[from] || 0) + 1;
    const id = "fig" + svgSeq[from];
    let g = "", defs = "", hatchId = "";
    const inView = ([x, y]) => x > vx + fs && x < vx + w - fs && y > vy + fs && y < vy + h - fs * 0.4;
    const cities = [];
    const marks = []; // 점(항목 점·도시 점)의 자리: 이름이 다른 점을 덮지 않게 한다
    if (!opt.noCities) CITIES.forEach(([n, c]) => {
      const p = P(c); if (!inView(p)) return;
      // 이름 자리 후보: 점의 오른쪽(기본)·왼쪽 가운데 폰의 큰 글자로도 그림 밖으로 잘리지 않는 쪽(둘 다 안 되면 왼쪽)
      const f = fs * 0.72, fd = Math.max(f, fl), len = [...n].length, y = p[1] + fs * 0.32;
      let pos = [{ x: p[0] + fs * 0.3, a: "start" }, { x: p[0] - fs * 0.3, a: "end" }]
        .filter(q => q.a === "start" ? q.x + len * fd <= vx + w - fs * 0.15 : q.x - len * fd >= vx + fs * 0.15);
      if (!pos.length) pos = [{ x: p[0] - fs * 0.3, a: "end" }];
      const o = { n, f, y, pos, i: 0, dot: `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(fs * 0.16).toFixed(2)}" fill="#3a3a3a"/>` };
      o.box = k => { const q = o.pos[o.i], m = len * k; return q.a === "start" ? [q.x, y - k * 0.95, q.x + m, y + k * 0.3] : [q.x - m, y - k * 0.95, q.x, y + k * 0.3]; };
      marks.push({ own: o, b: [p[0] - fs * 0.16, p[1] - fs * 0.16, p[0] + fs * 0.16, p[1] + fs * 0.16] });
      cities.push(o);
    });
    const labels = [];
    shapes.forEach(s => {
      if (s.k === "bounds") return; // 범위만 정하는 모양
      const col = s.color || "#b0402a", sw = s.w || 3.2;
      const ve = ` vector-effect="non-scaling-stroke"`;
      if (s.k === "line") {
        const dd = pathD(s.c, eps, false);
        g += `<path d="${dd}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="${sw + 3}" stroke-linecap="round" stroke-linejoin="round"${ve}/>` +
          `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}${ve}/>`;
      } else if (s.k === "poly") {
        const dd = s.c.map(ring => pathD(ring, eps, true)).join("");
        g += `<path d="${dd}" fill="${s.fill || col}" fill-opacity="${s.fo == null ? 0.22 : s.fo}" fill-rule="evenodd" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}${ve}/>`;
        if (s.hatch) { // 빗금(3D 지도와 같은 표시): 대한 해협의 '12해리였다면 영해였을 곳'
          if (!hatchId) {
            hatchId = id + "-hatch";
            const sp = w / 110;
            defs += `<pattern id="${hatchId}" patternUnits="userSpaceOnUse" width="${sp.toFixed(2)}" height="${sp.toFixed(2)}" patternTransform="rotate(45)"><rect width="${(sp * 0.3).toFixed(2)}" height="${sp.toFixed(2)}" fill="${col}" fill-opacity=".8"/></pattern>`;
          }
          g += `<path d="${dd}" fill="url(#${hatchId})" fill-rule="evenodd" stroke="none"/>`;
        }
      } else {
        const [x, y] = P(s.c), r = fs * (s.r || 0.34);
        g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${col}" stroke="#fff" stroke-width="2"${ve}/>`;
        if ((s.r || 0.34) >= 0.05) marks.push({ own: s, b: [x - r, y - r, x + r, y + r] }); // 이름 자리만 잡는 아주 작은 점(r 0.01)은 빼고
        // 번호(예: 국립공원 지정 순서): 폰에서도 10px 아래로 작아지지 않게(css/learn.css 의 .ov-num)
        if (s.num != null) g += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dominant-baseline="central" font-size="${(r * 1.05).toFixed(1)}" style="--f:${(r * 1.05).toFixed(1)}" class="ov-num" fill="#fff" text-anchor="middle" font-weight="800">${s.num}</text>`;
      }
      if (s.label) labels.push(s);
    });
    // 이름표 자리 후보: 점은 위(기본)·아래·오른쪽·왼쪽, 선은 가운데(기본)에서 양 끝 쪽으로 몇 군데.
    // 폰의 큰 글자(fd)로도 그림 밖으로 잘리지 않게 안쪽으로 민다(예: 가장자리의 독도). 기본이 아닌 후보는 밀려야 하면 버린다
    const lab = labels.map(s => {
      const f = fs * (s.ls || 1), fd = Math.max(f, fl);
      const tw = k => [...String(s.label)].reduce((a, ch) => a + (/[가-힣]/.test(ch) ? 1 : 0.6), 0) * k;
      const cands = [];
      // 가운데 자리(lc)가 있는 이름(지역·강 이름)은 가운데·위·아래, 그다음 옆으로 비킨 자리(이름 너비의 30%, 50%)
      if (s.lc) { const [lx, ly] = P(s.lc), dx = tw(fd); cands.push([[lx, ly], "middle"], [[lx, ly - fd * 1.1], "middle"], [[lx, ly + fd * 1.1], "middle"], [[lx - dx * 0.3, ly], "middle"], [[lx + dx * 0.3, ly], "middle"], [[lx - dx * 0.5, ly], "middle"], [[lx + dx * 0.5, ly], "middle"]); }
      else if (s.k === "pt") {
        const [px, py] = P(s.c), r = fs * (s.r || 0.34);
        const d = r * 0.75;
        cands.push([[px, py - fs * 0.75], "middle"], [[px, py + r + fd * 0.95], "middle"], [[px + r + fd * 0.25, py + fd * 0.35], "start"], [[px - r - fd * 0.25, py + fd * 0.35], "end"],
          [[px + d, py - d - fd * 0.1], "start"], [[px - d, py - d - fd * 0.1], "end"], [[px + d, py + d + fd * 0.9], "start"], [[px - d, py + d + fd * 0.9], "end"]);
      } else if (s.k === "line") {
        const n = s.c.length;
        [0.5, 0.35, 0.65, 0.22, 0.78].forEach(q => cands.push([P(s.c[Math.min(n - 1, Math.floor(n * q))]), "middle"]));
      } else cands.push([P(s.c[0][0]), "middle"]);
      const all = cands.map(([[x0, y0], a], i) => {
        const L = a === "middle" ? tw(fd) / 2 : a === "end" ? tw(fd) : 0, R = a === "middle" ? tw(fd) / 2 : a === "start" ? tw(fd) : 0;
        const x = Math.min(Math.max(x0, vx + L + fd * 0.3), vx + w - R - fd * 0.3);
        const y = Math.min(Math.max(y0, vy + fd * 1.05), vy + h - fd * 0.35);
        // 기본 자리(점 위)가 그림 위쪽 끝이라 아래로 밀려 제 점을 덮게 되면 그 자리도 버린다(예: 극북 풍서리)
        const onOwn = i === 0 && s.k === "pt" && !s.lc && y - y0 > 0.5 && y + fd * 0.3 > P(s.c)[1] - fs * (s.r || 0.34);
        return { x, y, a, drop: (i > 0 && Math.hypot(x - x0, y - y0) > 0.5) || onOwn };
      });
      let pos = all.filter(p => !p.drop);
      if (!pos.length) pos = [all[0]];
      const o = { s, f, pos, i: 0 };
      o.box = k => { const p = o.pos[o.i], m = tw(k), x0 = p.a === "middle" ? p.x - m / 2 : p.a === "end" ? p.x - m : p.x;
        return [x0 - k * 0.15, p.y - k * 0.95, x0 + m + k * 0.15, p.y + k * 0.3]; };
      return o;
    });
    const ov = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const hit = (b, list) => list.some(o => ov(b, o));
    // 다른 점을 덮는지(자기 점은 빼고, 큰 화면에서 뺀 도시의 점도 뺀다)
    const onMark = (b, own) => marks.some(m => m.own !== own && !m.own.gone && ov(b, m.b));
    // 1) 큰 화면: 앞에 둔 모양부터 이름을 놓는다. 겹치면 다른 후보 자리로 옮기고, 둘 곳이 없으면
    //    opt.declutter 그림에서는 이름을 빼고(점·선은 남김) 아니면 가장 덜 겹치는 자리에 둔다. 같은 이름이 같은 자리에 또 있으면 하나만
    const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const shown = [];
    lab.forEach(l => {
      if (shown.some(q => q.s.label === l.s.label && Math.hypot(q.pos[0].x - l.pos[0].x, q.pos[0].y - l.pos[0].y) < fs * 0.5)) return;
      for (l.i = 0; l.i < l.pos.length; l.i++) { const b = l.box(l.f); if (!shown.some(q => ov(b, q.box(q.f))) && !onMark(b, l.s)) { shown.push(l); return; } }
      if (opt.declutter) { l.i = 0; return; }
      let best = 0, bestA = Infinity;
      for (l.i = 0; l.i < l.pos.length; l.i++) { const b = l.box(l.f), a = shown.reduce((s, q) => s + area(b, q.box(q.f)), 0) + marks.reduce((s, m) => s + (m.own !== l.s ? area(b, m.b) : 0), 0); if (a < bestA - 1e-6) { bestA = a; best = l.i; } }
      l.i = best; shown.push(l);
    });
    // 큰 화면에서 이 자리가 다른 이름(항목·놓인 도시)과 겹치지 않는지
    const deskClear = (b, self) => !onMark(b, self.s || self) && !shown.some(q => q !== self && ov(b, q.box(q.f))) && !cities.some(c => c !== self && c.placed && ov(b, c.box(c.f)));
    // 2) 큰 화면의 도시 이름: 항목 이름이 먼저. 겹치면 반대쪽에 적고, 그래도 겹치면(또는 항목 이름이 도시 점을 덮으면) 그 도시는 점과 이름을 모두 뺀다
    cities.forEach(c => {
      const dot = marks.find(m => m.own === c).b;
      if (!shown.some(q => ov(dot, q.box(q.f)))) for (c.i = 0; c.i < c.pos.length; c.i++) if (deskClear(c.box(c.f), c)) { c.placed = true; return; }
      c.i = 0; c.gone = true;
    });
    // 3) 폰: 글자가 커지므로 겹치면 다른 후보 자리로 옮기고(옮긴 자리는 큰 화면에서도 겹치지 않아야 함),
    //    둘 곳이 없으면 폰에서만 숨긴다(class ov-wide). 이 항목 자신의 이름, 다른 이름, 도시 이름 순으로 먼저 놓는다
    const small = [];
    const placePhone = o => {
      const i0 = o.i;
      for (const i of [i0, ...o.pos.keys()].filter((v, k, a) => a.indexOf(v) === k)) {
        o.i = i; const b = o.box(Math.max(o.f, fl));
        if (hit(b, small) || onMark(b, o.s || o) || (i !== i0 && !deskClear(o.box(o.f), o))) continue;
        small.push(b); return;
      }
      o.i = i0; o.wide = true;
    };
    shown.slice().sort((a, b) => (a.s.ctx ? 1 : 0) - (b.s.ctx ? 1 : 0)).forEach(placePhone);
    cities.filter(c => !c.gone).forEach(placePhone);
    g = cities.filter(c => !c.gone).map(c => c.wide ? c.dot.replace("<circle ", '<circle class="ov-wide" ') : c.dot).join("") + g; // 도시 점은 다른 모양 아래에(폰에서 이름을 숨긴 도시는 점도 숨김)
    const cls = l => `class="ov-label${l.wide ? " ov-wide" : ""}"`;
    cities.filter(c => !c.gone).forEach(c => { const q = c.pos[c.i];
      g += `<text x="${q.x.toFixed(1)}" y="${c.y.toFixed(1)}" font-size="${c.f.toFixed(1)}" style="--f:${c.f.toFixed(1)}" fill="#3a3a3a"${q.a === "end" ? ` text-anchor="end"` : ""} ${cls(c)} stroke-width="${(c.f * 0.22).toFixed(2)}">${c.n}</text>`;
    });
    shown.forEach(l => { const p = l.pos[l.i];
      g += `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" font-size="${l.f.toFixed(1)}" style="--f:${l.f.toFixed(1)}" fill="${tc(l.s.lcolor || l.s.color || "#222")}" text-anchor="${p.a}" ${cls(l)} stroke-width="${(l.f * 0.22).toFixed(2)}">${esc(l.s.label)}</text>`;
    });
    const img = rel(from, RELIEF);
    // 세로로 긴 그림도 화면 높이를 넘지 않게 너비를 줄인다(높이 최대 약 560px, 한반도 전체를 보여 주는 그림은 opt.maxH)
    const maxW = Math.round((opt.maxH || 560) * Math.min(1, w / h));
    // 그림의 이름(화면 낭독기)은 짧게(opt.alt), 긴 설명은 아래 figcaption 에 한 번만
    return `<figure class="mini"><svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" style="max-width:${maxW}px;--u:${(w / 320).toFixed(3)}" role="img" aria-label="${esc(opt.alt || "위치 그림")}">` +
      `${defs ? `<defs>${defs}</defs>` : ""}<image href="${img}" x="0" y="0" width="${OUTW}" height="${OUTH}" preserveAspectRatio="none"/>${g}</svg>` +
      `<figcaption>${esc(opt.caption || "")} 고도 자료(AWS Terrain Tiles)로 그린 음영 기복도 위에 학습용으로 단순화한 선과 점을 그린 그림이라 위치와 모양은 <b>근사</b>입니다.${opt.noCities ? "" : " 도시 점은 대략의 위치입니다."}${opt.creditHtml ? " " + opt.creditHtml : ""}</figcaption></figure>`;
  }

  // 항목마다 그릴 모양
  const RCOL = { 1: "#8f2f17", 2: "#c9803a" };
  const PCOL = { pass: "#b0402a", source: "#1b6fb0", confluence: "#1b6fb0", reservoir: "#2f7d4a" };
  let SEAS = null;
  // 직선 기선·대한 해협을 함께 그리는 바다 그림(독도 영해·공동 개발 구역은 그림 범위 밖이라 뺀다)
  const zoneCtx = it => !["dokdo12", "joint", "baseline", "strait"].includes(it.z);
  const seaPolys = z => (SEAS ? SEAS.features.filter(f => z.includes(f.properties.z)) : []).flatMap(f => f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates);
  // 영공 그림의 바다(내수·영해·독도 영해): 3D 지도의 하늘 기둥과 같은 범위. 대한 해협은 빗금 친 바다를 뺀 영해(빨간 선까지)를 쓴다
  const airPolys = () => {
    const ts = seaPolys(["ts12"]), cut = G.cutStraitBand ? G.cutStraitBand(ts) : null;
    if (!cut) warn("영공 그림에서 대한 해협의 빗금 친 바다를 빼지 못함(seas.json 또는 GEO.straitLimit·straitHatch 가 바뀜)");
    return (cut || ts).concat(seaPolys(["inner", "dokdo12"]));
  };
  // Marine Regions 의 EEZ 그림은 독도 둘레(독도 영해 그림과 같은 범위)를 구멍으로 비워 두었다. 다른 섬 둘레처럼 채워 그린다
  const fillDokdo = poly => poly.filter((r, i) => i === 0 || !r.every(q => Math.hypot(q[0] - 131.87, q[1] - 37.24) < 0.3));
  function shapesFor(type, it) {
    const S = [];
    if (type === "river") {
      G.rivers.filter(r => r.group === it.group).forEach(r => S.push({ k: "line", c: r.c, color: r.id === it.id ? "#0d4f8a" : "#5a9bd0", w: r.id === it.id ? 4.2 : 2.4, label: r.id === it.id ? null : r.name, lc: r.label, ls: 0.8, lcolor: "#2a5f8f", ctx: r.id !== it.id }));
      const s0 = S.find(s => !s.ctx); if (s0) { s0.label = it.name; s0.lc = it.label; }
      const txt = (it.naming || "") + it.desc + JSON.stringify(it.facts || {});
      G.points.filter(p => (p.kind === "source" || p.kind === "confluence") && txt.includes(plain(p.name))).forEach(p => S.push({ k: "pt", c: p.c, color: PCOL[p.kind], label: p.name, ls: 0.8 }));
    } else if (type === "range" || type === "baekdu") {
      S.push({ k: "line", c: it.c, color: type === "baekdu" ? "#2f6b3a" : RCOL[it.order], w: 4, label: it.name, lc: it.label });
      const ids = type === "baekdu" ? ["baekdu", "seorak", "odae", "taebaeksan", "sobaeksan", "songni", "deogyu", "jiri"] : G.peaks.filter(p => p.range === it.id).map(p => p.id);
      ids.map(itemOf).filter(Boolean).forEach(p => S.push({ k: "pt", c: p.c, color: "#2a2320", r: 0.24, label: p.name, ls: 0.72, ctx: true }));
    } else if (type === "peak") {
      const rg = it.range && itemOf(it.range);
      if (rg) S.push({ k: "line", c: rg.c, color: RCOL[rg.order] || "#8f2f17", w: 2.2, ctx: true, label: rg.name, lc: rg.label, ls: 0.72 });
      S.push({ k: "pt", c: it.c, color: "#2a2320", label: `${it.name} ${fmt(it.h)}m` });
    } else if (type === "point") {
      S.push({ k: "pt", c: it.c, color: PCOL[it.kind] || "#b0402a", label: it.name });
    } else if (type === "site") {
      S.push({ k: "pt", c: it.c, color: tc((G.siteCats[it.cat] || {}).color || "#b0402a"), label: it.name });
    } else if (type === "extreme") {
      // 이어도는 마라도와 함께 그려 거리를 가늠하게 한다(데이터의 '마라도 남서쪽 약 149km')
      const mara = it.id === "ex-ieodo" && itemOf("ex-south");
      if (mara) {
        S.push({ k: "line", c: [mara.c, it.c], color: "#6b5a4a", w: 1.6, dash: "4 3" });
        S.push({ k: "pt", c: mara.c, color: "#2a2320", r: 0.24, label: "마라도", ls: 0.8 });
      }
      S.push({ k: "pt", c: it.c, color: "#b0402a", label: it.name });
    } else if (type === "zone") {
      const col = it.color || "#1f6fd1";
      if (it.z === "baseline") {
        G.baselines.forEach(l => S.push({ k: "line", c: l, color: "#0b2f5c", w: 2 }));
        G.basepoints.forEach(p => S.push({ k: "pt", c: p.c, color: "#0b2f5c", r: 0.16 }));
      } else if (it.z === "strait") {
        S.push({ k: "poly", c: [G.straitHatch], color: "#c0392b", fo: 0.1, w: 1.2, hatch: true });
        S.push({ k: "line", c: G.straitLimit, color: "#c0392b", w: 2.6 });
      } else {
        // 영해 그림(Marine Regions)에는 독도 둘레가 빠져 있다(따로 '독도 영해' 그림). 영해 페이지에서는 함께 칠한다
        const zs = it.z === "ts12" ? ["ts12", "dokdo12"] : [it.z];
        // 영공은 영토 위 하늘도 포함한다: 휴전선 남쪽의 시·도(땅)도 같은 색으로 칠한다
        if (it.z === "air") (G.sido || []).forEach(s => s.mp.forEach(poly => S.push({ k: "poly", c: poly, color: col, fo: 0.26, w: 0.4, ctx: true })));
        // 영공의 바다는 내수·영해·독도 영해이고, 대한 해협은 빨간 선(3해리)까지만 칠한다(airPolys, 3D 지도의 하늘 기둥과 같은 범위)
        const polys = it.z === "air" ? airPolys() : seaPolys(zs);
        polys.map(p => it.z === "eez" ? fillDokdo(p) : p).forEach(poly => S.push({ k: "poly", c: poly, color: col, fo: it.z === "eez" ? 0.14 : 0.26, w: 1.6, dash: it.z === "eez" || it.z === "joint" ? "5 3" : null }));
        // 설명이 가리키는 직선 기선(검은 선·점)과 대한 해협의 영해 한계(빨간 선·빗금)를 함께 그린다(독도 영해 그림은 범위 밖이라 뺀다)
        if (zoneCtx(it)) {
          if (G.straitHatch) S.push({ k: "poly", c: [G.straitHatch], color: "#c0392b", fo: 0.1, w: 0.6, hatch: true, ctx: true });
          if (G.straitLimit) S.push({ k: "line", c: G.straitLimit, color: "#c0392b", w: 2, ctx: true });
          (G.baselines || []).forEach(l => S.push({ k: "line", c: l, color: "#0b2f5c", w: 1.4, ctx: true }));
          (G.basepoints || []).forEach(p => S.push({ k: "pt", c: p.c, color: "#0b2f5c", r: 0.1, ctx: true }));
        }
        // 독도 영해 그림은 바다만 보여서 어디인지 알기 어렵다: 독도와 울릉도 이름을 함께 적는다
        if (it.z === "dokdo12") {
          const dk = itemOf("s-dokdo"), ul = itemOf("seongin");
          if (dk) S.push({ k: "pt", c: dk.c, color: "#b0402a", r: 0.18, label: "독도", ls: 0.8 });
          if (ul) S.push({ k: "pt", c: ul.c, color: "#3a3a3a", r: 0.16, label: "울릉도", ls: 0.8 });
        }
      }
      // 바다 영역의 c 는 지도 앱이 화면을 맞출 범위([[서, 남], [동, 북]])다. 그림 범위로만 쓰고 그리지는 않는다
      if (Array.isArray(it.c) && Array.isArray(it.c[0])) S.push({ k: "bounds", c: it.c });
    } else if (type === "parallel") {
      S.push({ k: "line", c: it.c, color: "#b0402a", w: 3, dash: "6 4", label: "38선", lc: it.c[0] });
      if (G.mdl) S.push({ k: "line", c: G.mdl.c, color: "#333", w: 2.2, ctx: true });
    } else if (type === "mdl") {
      S.push({ k: "line", c: it.c, color: "#333", w: 3.4, label: "휴전선" });
      const p38 = itemOf("p38"); if (p38) S.push({ k: "line", c: p38.c, color: "#b0402a", w: 2, dash: "6 4", ctx: true });
    }
    return S;
  }

  // ---------- 카드 HTML → 정적 페이지용 ----------
  function staticCard(id, from, opt) {
    opt = opt || {};
    const root = DOC.createElement("div");
    root.innerHTML = App.cardHTML(id);
    if (!root.querySelector(".easy")) warn("쉬운 설명(js/data/easy.js)이 없음:", id);
    // 지도 카드 맨 아래의 '틀린 곳 알려 주기'(새 창)는 빼고, 설명 페이지는 맨 아래 안내 줄의 같은 링크 하나로 받는다
    root.querySelectorAll(".report-line").forEach(p => p.remove());
    // 지도 화면을 가리키는 말 손질 (용어 링크를 달기 전에, 글자가 그대로일 때)
    root.querySelectorAll(".basin-note").forEach(p => {
      p.querySelectorAll(".on-map").forEach(x => x.remove());
      const before = p.innerHTML, part = before.match(/ 이 유역은 ([^<]*)의 한 부분입니다\./);
      p.innerHTML = before.replace("지도에 색칠된 곳이 이 강의 <b>유역</b>(빗물이 모여 이 강으로 흘러드는 범위)입니다." + (part ? part[0] : ""), "이 강의 <b>유역</b>(빗물이 모여 이 강으로 흘러드는 범위)은 " + (part ? part[1] + "의 한 부분입니다." : "유역 페이지에 따로 정리했습니다."));
      if (p.innerHTML === before) warn("유역 안내 문장을 바꾸지 못함:", id);
    });
    // 3D 지도의 하늘 기둥을 가리키는 말: 정적 그림에서는 칠한 범위로 바꿔 말한다
    let airDone = false;
    root.querySelectorAll("p").forEach(p => {
      if (p.textContent.startsWith("지도의 하늘 기둥은 휴전선 남쪽의 영토(시·도)와 내수·영해 그림 위에 세웠습니다.")) {
        p.textContent = "그림에는 휴전선 남쪽의 영토(시·도)와 내수·영해를 칠했습니다. 다만 대한 해협은 영해가 3해리뿐이라 빨간 선(3해리)까지만 칠했고, 빨간 선 바깥의 빗금 친 바다는 영해가 아니므로 영공도 아닙니다. 3D 지도의 하늘 기둥도 같은 범위에 서 있으며, 기둥 높이는 보기 쉽게 정한 것으로 실제 영공의 높이를 뜻하지 않습니다.";
        airDone = true;
      }
    });
    if (id === "sea-air" && !airDone) warn("영공 안내 문장을 바꾸지 못함:", id);
    // 직선 기선·대한 해협을 그리지 않는 바다 그림(독도 영해·공동 개발 구역)에서는 그 정확도 줄과 기준 시점의 시행령을 뺀다(3D 지도 카드는 그대로)
    const zi = typeOf(id) === "zone" ? itemOf(id) : null;
    if (zi && !zoneCtx(zi) && !["baseline", "strait"].includes(zi.z)) {
      const row = [...root.querySelectorAll(".acc-row")].find(r => r.querySelector("b") && r.querySelector("b").textContent === "기선·대한 해협");
      if (row) row.remove(); else warn("기선·대한 해협 정확도 줄을 찾지 못함:", id);
      const as = root.querySelector(".acc-asof");
      if (as) as.textContent = as.textContent.replace(/ · 시행령[^·]*$/, "");
    }
    // 기점 좌표 표(스크롤 상자): 키보드로도 스크롤할 수 있게
    root.querySelectorAll(".bp-wrap").forEach(w => { w.setAttribute("tabindex", "0"); w.setAttribute("role", "region"); w.setAttribute("aria-label", `직선 기선 기점 ${(G.basepoints || []).length}개 좌표 표`); });
    root.querySelectorAll(".site-cat[style]").forEach(b => { const s = b.getAttribute("style"); Object.keys(TC).forEach(k => { if (s.includes(k)) b.setAttribute("style", s.split(k).join(TC[k])); }); });
    // 지도 앱 카드와 같은 규칙으로 본문 속 용어에 뜻풀이 링크 (카드마다 용어당 한 번, 제목 제외)
    if (App.linkTerms) App.linkTerms(root, id);
    const h3 = root.querySelector("h3");
    if (h3) {
      const h = document.createElement(opt.heading || "h1"); h.innerHTML = h3.innerHTML;
      // 이름 뒤 작은 글자(높이·종류)와는 띄어 쓴다('대관령832m' 방지). 이름이 이미 그 말로 끝나면 빼다('강화 갯벌 갯벌' 방지)
      const sm = h.querySelector("small"), nm = h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.nodeValue.trim() : "";
      if (sm && nm && plain(nm).replace(/\s/g, "").endsWith(sm.textContent.trim().replace(/\s/g, ""))) sm.remove(); else if (sm) sm.before(" ");
      h3.replaceWith(h);
    }
    const here = opt.self || null; // 지금 보고 있는 페이지(칸)를 가리키면 링크 대신 글자
    root.querySelectorAll("[data-goto]").forEach(b => {
      const p = pathOf(b.dataset.goto);
      const link = p && p !== here;
      const a = document.createElement(link ? "a" : "span");
      if (b.className) a.className = b.className;
      if (link) a.href = rel(from, p);
      else if (p) a.setAttribute("aria-current", "page");
      a.innerHTML = b.innerHTML;
      b.replaceWith(a);
    });
    // 지도 화면의 버튼을 가리키는 말은 '3D 지도에서'를 붙여 둔다
    root.querySelectorAll(".acc-row").forEach(r => { r.innerHTML = r.innerHTML.replace("정확한 물길은 '공식 하천망'을 켜서 보세요.", "정확한 물길은 3D 지도에서 '공식 하천망'을 켜서 보세요."); });
    root.querySelectorAll("[data-open-sources]").forEach(b => {
      const a = document.createElement("a"); a.className = "acc-more"; a.href = rel(from, "learn/about.html#sources"); a.textContent = b.textContent; b.replaceWith(a);
    });
    root.querySelectorAll("button").forEach(b => { const s = document.createElement("span"); s.className = b.className; s.innerHTML = b.innerHTML; b.replaceWith(s); });
    if (opt.lead !== false) {
      const h = root.querySelector("h1, h2");
      const p = [...root.children].find(e => e.tagName === "P" && !e.className);
      if (h && p) { p.classList.add("lead"); (root.querySelector(".easy") || h).after(p); } // 제목 → 쉬운 설명 → 첫 문단
    }
    if (opt.after) { // 설명 첫 문단 뒤에 넣을 것(위치 그림, 3D 버튼)
      const anchor = root.querySelector(".lead") || root.querySelector(".easy") || root.querySelector("h1, h2");
      anchor.insertAdjacentHTML("afterend", opt.after);
    }
    return root.innerHTML;
  }

  // ---------- 페이지 틀 ----------
  const LEARN = "learn/";
  const FOOT_LINKS = [["", "3D 지도"], ["learn/3d-map.html", "입체지도 보는 법"], ["learn/quiz.html", "지리 퀴즈"], ["learn/blank-map.html", "백지도"], ["learn/", "설명 모아 보기"], ["learn/river/", "강"], ["learn/peak/", "산"], ["learn/range/", "산맥"], ["learn/point/", "고개·발원지"], ["learn/regions.html", "지역 이름의 기준"], ["learn/sido.html", "도 이름의 유래"],
    ["learn/basins.html", "강의 유역"], ["learn/landform/", "지형 사례"], ["learn/territory/", "우리 영역"], ["learn/parks.html", "국립공원"], ["learn/terms.html", "용어 사전"], ["learn/about.html", "만든 이유·자료 출처"], ["learn/board.html", "게시판"]];
  const HOME = new URL("/", SITE).href; // 대표 주소의 첫 페이지(다른 저장소). 여기로 가는 링크가 없으면 검색 로봇이 그 페이지를 찾기 어렵다
  // 날짜 자리: 페이지를 다 만든 뒤 내용이 바뀐 페이지만 오늘 날짜로, 그대로인 페이지는 지난번 날짜로 채운다(맨 아래 '날짜' 참고)
  const PUB = "%%PUB%%", MOD = "%%MOD%%", MODK = "%%MODK%%", CHK = "%%CHK%%"; // CHK: 내용을 확인한 날
  const OG_ALT = "산맥과 산 이름이 적히고 강이 그려진 한반도 3D 입체지도와 사이트 이름 '한반도 지형 학습 지도'";
  const TBL_HINT = `<p class="tbl-hint" aria-hidden="true">표를 옆으로 밀면 나머지 칸이 보여요 →</p>`;
  function page(o) {
    const from = o.path, url = SITE + o.path.replace(/index\.html$/, "");
    // 폰에서 화면보다 넓은 표(한눈에 보기 표, 자료 출처 표) 앞에 안내를 붙인다
    o.body = o.body.replace(/<div class="tbl-wrap"><table class="cmp (hub-table|src-table)">/g, (m, k) => (k === "src-table" ? TBL_HINT.replace('"tbl-hint"', '"tbl-hint wide"') : TBL_HINT) + m);
    // 설명 모아 보기 페이지 자신은 마지막 칸을 링크 없이(aria-current) 적는다
    const isIndex = o.path === "learn/index.html", self = o.self || (isIndex ? "설명 모아 보기" : "");
    const crumbs = (isIndex ? [["", "지도"]] : [["", "지도"], [LEARN, "설명 모아 보기"]]).concat(o.crumbs || []);
    const ld = {
      "@context": "https://schema.org",
      "@graph": [
        Object.assign({ "@type": o.ldType || "Article", "@id": url + "#main", url, name: o.h1 || o.title, headline: cut(o.h1 || o.title, 110), description: o.desc,
          inLanguage: "ko-KR", datePublished: PUB, dateModified: MOD, image: SITE + (o.img ? o.img.f : "img/og.jpg"),
          author: { "@type": "Person", name: G.feedback.author, url: SITE + "learn/about.html#maker" }, publisher: { "@type": "Organization", name: NAME, url: SITE, logo: { "@type": "ImageObject", url: SITE + "img/icon-512.png" } },
          isPartOf: { "@type": "WebSite", name: NAME, url: SITE }, mainEntityOfPage: url,
          audience: [{ "@type": "EducationalAudience", educationalRole: "student" }, { "@type": "Audience", audienceType: "지리에 관심 있는 누구나" }], educationalLevel: "초등학교·중학교·고등학교, 일반" }, o.ldExtra || {}),
        // 구조화 데이터의 경로에는 '#칸' 주소를 넣지 않는다(같은 페이지가 두 번 나오지 않게)
        { "@type": "BreadcrumbList", itemListElement: crumbs.filter(([p]) => !p.includes("#")).concat(self ? [[o.path, self]] : []).map(([p, n], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITE + p.replace(/index\.html$/, "") })) }
      ]
    };
    const r = p => rel(from, p);
    const share = o.img ? { f: o.img.f, w: o.img.w, h: o.img.h, alt: o.imgAlt } : { f: "img/og.jpg", w: 1200, h: 630, alt: OG_ALT }; // 공유·검색에 쓰는 대표 그림
    return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${o.ogType || "article"}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(o.ogTitle || o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:image" content="${SITE}${share.f}">
<meta property="og:image:width" content="${share.w}">
<meta property="og:image:height" content="${share.h}">
<meta property="og:image:alt" content="${esc(share.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1d2830">
<link rel="icon" type="image/png" sizes="192x192" href="${r("img/icon-192.png")}">
<link rel="apple-touch-icon" href="${r("img/apple-touch-icon.png")}">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;800&amp;display=swap">
<link rel="stylesheet" href="${r("css/learn.css")}?v=${VER}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>${(o.scripts || []).map(s => `\n<script src="${r(s)}?v=${VER}" defer></script>`).join("")}
</head>
<body${o.bodyClass ? ` class="${o.bodyClass}"` : ""}>
<header class="lt"><div class="lt-in"><a class="lt-brand" href="${r("")}"><span aria-hidden="true">▲</span> ${NAME}</a><a class="lt-map" href="${o.mapHash ? mapHref(from, o.mapHash) : r("")}">3D 지도 열기</a></div></header>
<div class="wrap">
<nav class="crumbs" aria-label="현재 위치"><ol>${crumbs.map(([p, n]) => `<li><a href="${r(p)}">${esc(n)}</a></li>`).join("")}${self ? `<li aria-current="page">${esc(self)}</li>` : ""}</ol></nav>
<main>
${o.body}
</main>
</div>
<footer class="lf">
<nav aria-label="사이트 안내"><a href="${HOME}">사이트 소개</a>${FOOT_LINKS.map(([p, n]) => `<a href="${r(p)}">${n}</a>`).join("")}</nav>
<p>내용 확인: ${CHK} · 이 페이지를 고친 날: <time datetime="${MOD}">${MODK}</time> · 항목 설명마다 자료의 정확도(공식 자료·문헌값·근사·참고용)를 함께 적었습니다. 강·산 정상·고개 위치: © ${OSM_LINK} 기여자(ODbL). 공식 수치와 경계의 출처는 <a href="${r("learn/about.html#sources")}">자료 출처</a>에 있습니다. <a href="${o.path === "learn/board.html" ? "#posts" : esc(r("learn/board.html") + "#q=" + encodeURIComponent(String(o.ask || o.h1 || o.ogTitle || o.title).replace(/<[^>]*>/g, "").trim()))}">틀린 곳 알려 주기</a> · 만든 사람: ${esc(G.feedback.author)}</p>
</footer>
</body>
</html>
`;
  }

  // ---------- 항목 페이지 ----------
  const KINDNAME = { river: "강", peak: "산", range: "산맥·산줄기", baekdu: "산맥·산줄기", point: "고개·발원지·합류점", site: "대표 지형", zone: "우리 영역", extreme: "우리 영역", parallel: "우리 영역", mdl: "우리 영역" };
  const SECTION = { river: "river", peak: "peak", range: "range", baekdu: "range", point: "point", site: "landform", zone: "territory", extreme: "territory", parallel: "territory", mdl: "territory" };
  const PKIND = { pass: "고개", source: "발원지", confluence: "합류점", reservoir: "저수지" };
  // 항목 페이지는 '한눈에 보기' 페이지(learn/river/ 등)를 경로의 중간 단계로 둔다
  const TERR = ["learn/territory/", "우리 영역"];
  const CAT = { river: ["learn/river/", "강"], peak: ["learn/peak/", "산"], range: ["learn/range/", "산맥"], baekdu: ["learn/range/", "산맥"],
    point: ["learn/point/", "고개·발원지"], site: ["learn/landform/", "지형 사례"], zone: TERR, extreme: TERR, parallel: TERR, mdl: TERR };
  // 고개 제목 뒤의 설명. 고개 데이터(설명·시험 포인트)에 있는 말로만 쓰고, 그 말이 데이터에서 사라지면 경고하고 일반 문구로 바꾼다
  const PASS_SUB = {
    cheollyeong: ["관북·관서·관동 이름의 유래로 배우는 철령관의 고개", ["관북", "관서", "관동", "철령관", "교과서"]],
    daegwallyeong: ["영동과 영서를 나누는 고개", ["영동", "영서"]],
    jukryeong: ["영남과 호서를 잇는 소백산맥의 고개", ["영남", "호서", "소백산맥"]],
    joryeong: ["영남 지방 이름의 기준이 된 고개", ["영남", "남쪽"]],
    chupungnyeong: ["경부선·경부고속도로가 지나는 낮은 고개", ["경부선", "경부고속도로", "낮"]],
    yuksimnyeong: ["호남과 영남을 잇는 고개", ["호남", "영남"]]
  };
  const passSub = it => {
    const ps = PASS_SUB[it.id]; if (!ps) return null;
    const src = (it.desc || "") + " " + (it.exam || []).join(" ");
    if (ps[1].every(w => src.includes(w))) return ps[0];
    warn("고개 제목 설명이 데이터와 맞지 않음:", it.id); return null;
  };
  // 제목은 사람들이 실제로 찾는 말(예: '낙동강 발원지', '한라산 높이', '해안 단구 뜻·형성 과정', '영동 영서 구분')을 앞에 둔다
  const riversWhere = (key, name) => G.rivers.filter(r => ((r.facts || {})[key] || "").includes(plain(name)));
  function titleFor(type, it) {
    const off = (G.official || {})[it.id];
    switch (type) {
      case "river": {
        // 페이지(사실 목록)에 있는 것만 제목에 적는다: 발원지가 없는 강은 '발원지'를 빼고, 하구·끝이 없으면 흘러드는 바다
        const f = it.facts || {}, hasLen = !!(off || f["길이"]);
        const end = f["하구"] ? "하구" : /합류/.test(f["끝"] || "") ? "합류 지점" : f["끝"] ? "끝" : null;
        const parts = [f["발원지"] && "발원지", end, hasLen && "길이"].filter(Boolean);
        const sea = !end && (it.sea || f["흘러드는 바다"]) ? "흘러드는 바다" : "";
        const head = parts.join("·") + (sea ? (parts.length ? josa(parts[parts.length - 1], "과", "와") + " " : "") + sea : "");
        return `${it.name} ${head || "위치"} – 지도로 보는 물길`;
      }
      case "peak": { // 산맥·시험 포인트는 카드에 있을 때만(카드와 같은 조건)
        const rg = it.range && itemOf(it.range);
        return `${it.name} 높이 ${fmt(it.h)}m – ${["위치", rg && rg.name, (it.exam || []).length && "시험 포인트"].filter(Boolean).join("·")}`;
      }
      case "range": {
        const ps = G.peaks.some(p => p.range === it.id);
        return `${it.name} 위치와 지도 – ${it.order}차 산맥${ps ? "·주요 산" : ""}`;
      }
      case "baekdu": return "백두대간 뜻과 지도 – 백두산에서 지리산까지, 산경표의 산줄기";
      case "point": {
        if (it.kind === "pass") return `${it.name}${it.h ? ` 높이 ${fmt(it.h)}m·` : " "}위치 – ${passSub(it) || "어디와 어디를 잇는 고개인가"}`;
        if (it.kind === "source") {
          const rs = riversWhere("발원지", it.name).map(r => r.name);
          return rs.length ? `${it.name} – ${rs.join("·")} 발원지, 위치와 지도` : `${it.name} – 어느 강의 발원지인가`;
        }
        if (it.kind === "confluence") {
          const rs = riversWhere("끝", it.name).map(r => r.name);
          return rs.length === 2 ? `${it.name} – ${rs[0]}${josa(rs[0], "과", "와")} ${rs[1]}${josa(rs[1], "이", "가")} 만나는 곳` : `${it.name} – 두 물줄기가 만나는 곳`;
        }
        // 저수지를 지역 이름의 기준으로 보는 것은 여러 설 가운데 하나다(금강=호강 기준설도 있음)
        const regs = G.regions.filter(r => (r.basis || []).includes(it.id)).map(r => r.name);
        return `${it.name} – ${regs.length ? `'${regs.join("·")}'` : "지역"} 이름의 유래로 꼽히는 저수지(여러 설)`;
      }
      case "site": return it.id === "s-hanbando" ? `${it.name} 형성 과정 – 감입 곡류 뜻과 위치` : `${it.type} 뜻·형성 과정 – ${it.name} 사례와 위치`;
      case "zone": {
        // '영해 (12해리)' → '영해 12해리', '배타적 경제 수역 (EEZ)' → '배타적 경제 수역(EEZ)'
        const nm = it.name.replace(/\s*\(([^)]*)\)/, (m, g) => /^[A-Za-z]+$/.test(g) ? `(${g})` : ` ${g}`);
        if (it.z === "baseline") return `${plain(it.name)} 뜻과 위치 – 영해를 재는 기준선(${it.name.replace(/^.*\((.*)\).*$/, "$1")})`;
        return `${nm} 뜻과 범위 – 우리 ${it.z === "air" ? "하늘은" : "바다는"} 어디까지인가`;
      }
      case "extreme": {
        const END = { "ex-east": "동쪽 끝", "ex-west": "서쪽 끝", "ex-south": "남쪽 끝", "ex-north": "북쪽 끝" };
        return END[it.id] ? `${plain(it.name)} – 우리 영토의 ${END[it.id]}, 위치와 좌표` : `${plain(it.name)} – 섬이 아닌 수중 암초, 해양 과학 기지 위치`;
      }
      case "parallel": return "38선 – 위도로 그은 경계와 휴전선의 차이";
      case "mdl": return "휴전선(군사 분계선) – 38선과 어떻게 다른가";
    }
    return it.name;
  }
  function descFor(type, it) {
    const lead = text(it.desc || "");
    const off = (G.official || {})[it.id];
    if (type === "river") {
      const f = it.facts || {};
      const bits = [f["발원지"] && `발원지 ${f["발원지"]}`, f["하구"] ? `하구 ${f["하구"]}` : f["끝"] && `끝 ${f["끝"]}`, off ?`유로연장 ${fmtD(off.len)}km(${off.year}년 하천일람)` : f["길이"] && `길이 ${f["길이"]}`].filter(Boolean).join(", ");
      return cut(`${it.name}: ${bits}. ${lead}`, 155);
    }
    // 검색 결과 설명은 항목 이름으로 시작해야 무엇에 관한 글인지 바로 보인다
    if (type === "peak") return cut(`${it.name} ${fmt(it.h)}m. ${lead}`, 155);
    if (type === "point") return cut(`${it.name}${it.h ? `(${fmt(it.h)}m)` : ""} – ${PKIND[it.kind]}. ${lead}`, 155);
    if (type === "range" || type === "baekdu") {
      const ps = G.peaks.filter(p => p.range === it.id).sort((a, b) => b.h - a.h).slice(0, 3).map(p => `${p.name} ${fmt(p.h)}m`).join("·");
      return cut(`${it.name}${type === "range" ? `(${it.order}차 산맥)` : "(산경표의 산줄기)"}: ${lead}${ps ? ` 주요 산: ${ps}.` : ""}`, 155);
    }
    if (type === "site") return cut(`${it.name}: ${it.type} · ${it.place}. ${lead}`, 155);
    if (type === "extreme") return cut(`${it.name} – ${it.key}. ${lead}`, 155);
    if (type === "zone") return cut(`${it.name}: ${lead}`, 155);
    if (type === "parallel") return "38선은 1945년 북위 38°를 따라 그은 직선 경계입니다. 1953년 정전 당시 전선을 따라 그은 휴전선(군사 분계선)과 무엇이 다른지 지도와 함께 정리했습니다.";
    if (type === "mdl") return "휴전선(군사 분계선)은 1953년 정전 협정 때 양쪽 군대가 마주한 전선을 따라 그은 선입니다. 길이 약 248km, 비무장 지대, 38선과의 차이를 정리했습니다.";
    return cut(lead || it.name, 155);
  }
  const PLACE = { river: "RiverBodyOfWater", peak: "Mountain", range: "Landform", baekdu: "Landform", point: "Place", site: "Landform", zone: "Place", extreme: "Place", parallel: "Place", mdl: "Place" };
  function aboutLd(type, it) {
    // 점 위치만 넣는다. 강의 label 은 물줄기 위의 점이지만, 산맥·백두대간의 label 은 이름표 자리라 넣지 않는다
    const c = it.c && typeof it.c[0] === "number" ? it.c : type === "river" ? it.label || null : null;
    const o = { "@type": type === "point" && it.kind === "reservoir" ? "Reservoir" : type === "point" && it.kind === "pass" ? "Landform" : PLACE[type] || "Place", name: plain(it.name) };
    if (c) o.geo = { "@type": "GeoCoordinates", latitude: +c[1].toFixed(4), longitude: +c[0].toFixed(4) };
    if (type === "peak" && o.geo) o.geo.elevation = it.h; // 숫자만 쓰면 m (schema.org)
    return o;
  }
  // 이 항목이 나오는 투어와 용어
  const toursWith = id => G.tours.filter(t => t.steps.some(s => (s.hl || []).includes(id)));
  const termsWith = id => (G.terms || []).filter(t => (t.see || []).includes(id));

  function itemPage(id) {
    const type = typeOf(id), it = itemOf(id), path = pathOf(id);
    const mapHash = "s=" + encodeURIComponent(id);
    const seaFig = type === "zone" && !["baseline", "strait"].includes(it.z);
    const wide = type === "zone" || id === "ex-ieodo"; // 바다 영역·이어도는 넓은 바탕 그림에 그린다
    const ZONE_NOTE = " 검은 선과 점은 직선 기선과 기점이고, 빨간 선은 대한 해협의 영해 한계(3해리)입니다. 그 바깥의 빗금은 12해리였다면 영해였을 곳으로, 실제로는 영해가 아니며 접속 수역(배타적 경제 수역의 일부)입니다.";
    const caption = type !== "zone" ? `${plain(it.name)}의 위치.`
      : it.z === "air" ? "영공(영토와 영해 위 하늘)의 위치. 휴전선 남쪽의 영토(시·도)와 내수·영해를 칠했고, 대한 해협은 영해 한계인 빨간 선(3해리)까지만 칠했습니다. 검은 선은 직선 기선이고, 빨간 선 바깥(빗금)은 영해가 아니므로 영공도 아닙니다."
      : it.z === "strait" ? "빨간 선이 법령이 정한 대한 해협의 영해 한계(3해리)이고, 빗금은 12해리였다면 영해였을 곳으로, 실제로는 영해가 아니며 접속 수역(배타적 경제 수역의 일부)입니다."
      : it.z === "baseline" ? `${plain(it.name)}의 위치. 점은 기점 23개입니다.`
      : `${plain(it.name)}의 위치.` + (zoneCtx(it) ? ZONE_NOTE : "");
    const fig = svgMap(path, shapesFor(type, it), {
      frame: wide ? WIDE : MAIN,
      minW: wide ? 0.34 : type === "river" || type === "range" || type === "baekdu" || type === "mdl" || type === "parallel" ? 0.3 : type === "extreme" ? 0.5 : 0.38,
      alt: `${plain(it.name)} 위치 지도`, caption,
      creditHtml: type !== "zone" ? "" : seaFig ? MR_CREDIT + (zoneCtx(it) ? " " + LAW_CREDIT : "") : it.z === "strait" ? STRAIT_CREDIT : BASE_CREDIT
    });
    const cta = `<a class="cta" href="${mapHref(path, mapHash)}">3D 지도에서 ${esc(plain(it.name))} 보기 →</a><p class="cta-sub">3D 지도에서는 기울이고 돌려 가며 지형을 입체로 볼 수 있어요.</p>`;
    let body = `<article class="doc">${staticCard(id, path, { after: fig + cta, lead: type !== "mdl", self: path })}`;
    const tours = toursWith(id), terms = termsWith(id);
    if (tours.length || terms.length) {
      body += `<h2>더 알아보기</h2>`;
      if (tours.length) body += `<p><b>이 내용이 나오는 주제 투어</b></p><div class="related">${tours.map(t => `<a class="chip" href="${rel(path, `learn/tour/${t.id}.html`)}">${esc(t.title)}</a>`).join("")}</div>`;
      if (terms.length) body += `<p><b>관련 용어</b></p><div class="related">${terms.map(t => `<a class="chip" href="${rel(path, pathOf(t.id))}">${esc(t.name)}</a>`).join("")}</div>`;
    }
    // '한반도 지형'은 영월의 땅 모양 이름이기도 하고 한반도 전체의 지형이라는 뜻이기도 해서, 다른 뜻으로 온 사람에게 길을 알려 준다(그림 바로 위)
    if (id === "s-hanbando") {
      const was = body;
      body = body.replace(/(<figure)/, `<p class="note-box">이 페이지는 강원 영월에 있는 한반도 모양의 땅을 설명해요. 한반도 전체의 산맥과 강을 입체로 보려면 <a href="${rel(path, "learn/3d-map.html")}">한국 입체지도 보는 법</a>으로 가세요.</p>$1`);
      if (body === was) warn("영월 한반도 지형 안내 상자를 넣지 못함");
    }
    body += `</article>`;
    const sec = SECTION[type];
    return {
      path, html: page({
        path, title: `${titleFor(type, it)} | ${NAME}`, ogTitle: titleFor(type, it), desc: descFor(type, it), h1: plain(it.name), ask: App.askName(id), body, mapHash,
        crumbs: [CAT[type] || [`${LEARN}#${sec}`, KINDNAME[type]]], self: plain(it.name), ldExtra: { about: aboutLd(type, it) }
      })
    };
  }

  // ---------- 모아 보기 칸 페이지 (지역·도·유역·국립공원·용어) ----------
  function combined(o) {
    const path = o.path;
    let secs = o.ids.map(id => `<section class="anchor-sec" id="${esc(id)}">${staticCard(id, path, { heading: "h2", lead: false, self: pathOf(id) })}</section>`).join("");
    if (o.clean) secs = cleanSections(secs, o.clean);
    // 칸마다 똑같은 '정확도' 상자는 한 번만 위에 보이고, 다른 칸만 따로 남긴다
    let common = "";
    secs = cleanSections(secs, root => {
      const boxes = [...root.querySelectorAll(".anchor-sec .acc")];
      const count = {}; boxes.forEach(b => { count[b.outerHTML] = (count[b.outerHTML] || 0) + 1; });
      const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
      if (!best || best[1] < 2) return;
      common = best[0];
      boxes.forEach(b => { if (b.outerHTML === common) b.remove(); });
    });
    if (common) common = common.replace('<div class="acc-head">이 자료의 정확도', `<div class="acc-head">이 페이지 자료의 정확도${count2note(o.ids.length)}`);
    return { path, html: page({ path, title: `${o.title} | ${NAME}`, ogTitle: o.title, desc: o.desc, h1: o.h1, self: o.crumb, ldType: o.ldType || "Article", ldExtra: o.ldExtra, body: `<article class="doc">${o.head}${o.fig || ""}${o.top || ""}${common}${secs}${o.tail || ""}</article>`, mapHash: o.mapHash }) };
  }
  const count2note = () => " <small class=\"muted\">(따로 적은 칸 말고는 모두 같음)</small>";
  function cleanSections(html, rules) { // 칸마다 되풀이되는 글 빼기 (본문 조각에만 쓴다)
    const d = DOC.createElement("div"); d.innerHTML = html;
    rules(d);
    return d.innerHTML;
  }

  function regionsPage() {
    const path = "learn/regions.html";
    const shapes = [];
    G.regions.forEach(r => (r.lines || []).forEach(l => { const x = itemOf(l); if (x && x.c && typeOf(l) === "range") shapes.push({ k: "line", c: x.c, color: RCOL[x.order], w: 2, ctx: true }); }));
    // 이 그림의 주인공인 지역 이름을 먼저 놓고(겹치면 자리를 양보받음), 기준이 된 고개·저수지 이름은 그다음
    G.regions.forEach(r => shapes.push({ k: "pt", c: r.c, color: "#1d2830", r: 0.01, label: r.name.replace(/ · /, "·"), lc: r.c, ls: 0.95, lcolor: "#6a2a1a" }));
    const seenBasis = new Set(); // 철령·대관령처럼 여러 지역의 기준인 곳은 한 번만 그린다
    G.regions.forEach(r => (r.basis || []).forEach(b => { const x = itemOf(b); if (x && !seenBasis.has(b) && seenBasis.add(b)) shapes.push({ k: "pt", c: x.c, color: PCOL[x.kind] || "#b0402a", r: 0.22, label: plain(x.name), ls: 0.62 }); }));
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, maxH: 780, alt: "지역 이름과 기준이 된 고개·저수지 지도", caption: "지역 이름(갈색)과 기준이 된 고개·저수지(점), 경계가 된 산맥(선)." });
    const rows = G.regions.map(r => `<tr><td><a href="#${r.id}">${esc(r.name)}</a></td><td>${esc(r.sub)}</td><td>${esc(r.rule)}</td><td>${(r.basis || []).map(b => itemOf(b) ? `<a href="${rel(path, pathOf(b))}">${esc(itemOf(b).name)}</a>` : "").join(" · ") || "-"}</td></tr>`).join("");
    const head = `<div class="kind">지역 구분</div><h1>지역 이름은 무엇을 기준으로 붙었을까</h1>
<p class="lead">관북·관서·관동, 호서·호남·영남 같은 전통 지역 이름은 대부분 <b>고개(관문)·저수지·강</b>을 기준으로 붙었습니다. 예를 들어 영남은 조령(문경새재)·죽령의 남쪽이고, 관동은 흔히 철령관의 동쪽으로 설명합니다(고려 때 관내도의 동쪽이라는 설도 있음). 기준이 된 곳과 함께 한눈에 정리했습니다.</p>`;
    const top = `<a class="cta" href="${mapHref(path, "s=yeongnam")}">3D 지도에서 지역 이름 켜고 보기 →</a><div class="tbl-wrap"><table class="cmp"><thead><tr><th>지역 이름</th><th>옛 도</th><th>나뉜 기준</th><th>기준이 된 곳</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    return combined({ path, title: "지역 이름의 기준 – 관북·관서·관동·호서·호남·영남은 어떻게 나뉘었나", desc: "관북·관서·관동(철령관 또는 관내도), 영동·영서(대관령), 호서(의림지 또는 금강), 호남(벽골제 또는 금강), 영남(조령·죽령)처럼 전통 지역 이름이 어떤 고개·저수지·강을 기준으로 붙었는지 여러 설과 함께 지도와 표로 정리했습니다.", h1: "지역 이름의 기준", crumb: "지역 이름의 기준", head, fig, top, ids: G.regions.map(r => r.id), mapHash: "s=yeongnam" });
  }

  function sidoPage() {
    const path = "learn/sido.html";
    const GC = { gyeonggi: "#8e6bb5", chungcheong: "#c9a227", jeolla: "#3f8f4f", gyeongsang: "#b5523b", gangwon: "#2f7fb0", jeju: "#d07a2a" };
    // 이름 글자는 흰 테두리 위에서도 읽히게 같은 색 계열의 진한 색으로(대비 5:1 이상)
    const LC = { gyeonggi: "#74559f", chungcheong: "#7d6410", jeolla: "#2f7a3f", gangwon: "#276d99", jeju: "#a8521f" };
    const shapes = [];
    (G.sido || []).forEach(s => s.mp.forEach(poly => shapes.push({ k: "poly", c: poly, color: GC[s.group] || "#888", fo: 0.28, w: 0.8 })));
    Object.entries(G.doGroups).forEach(([k, d]) => {
      const ms = G.sido.filter(s => s.group === k).sort((a, b) => b.area - a.area)[0];
      const reg = itemOf(d.region);
      const c = reg && reg.c ? reg.c : null;
      if (c) shapes.push({ k: "pt", c, color: GC[k], r: 0.01, label: d.name + (k === "jeju" || k === "gyeonggi" ? "" : "도"), lc: c, lcolor: LC[k] || GC[k] });
    });
    const fig = svgMap(path, shapes, { minW: 0.62, alt: "지금의 시·도와 옛 도 지도", caption: "지금의 시·도를 옛 도(같은 색)로 묶은 그림." });
    const groups = Object.entries(G.doGroups).map(([k, d]) => {
      const ms = (G.sido || []).filter(s => s.group === k);
      const anchors = ms.map(s => `<span id="${s.id}"></span>`).join("");
      const reg = itemOf(d.region);
      return `<section class="anchor-sec" id="do-${k}">${anchors}<h2>${esc(d.name)}${k === "jeju" || k === "gyeonggi" ? "" : "도"}<small class="muted"> · ${esc(d.trad)}</small></h2>
<div class="easy"><b>쉽게 말하면</b> ${esc(G.easyDo[k])}</div>
<div class="naming"><b>이름의 유래</b>${esc(d.origin)}</div>
<dl class="facts"><dt>조선 시대</dt><dd>${esc(d.old)}${d.more ? `. ${esc(d.more)}` : ""}</dd><dt>전통 지역 이름</dt><dd>${reg ? `<a href="${rel(path, pathOf(d.region))}">${esc(d.trad)}</a>` : esc(d.trad)}</dd><dt>지금의 시·도</dt><dd>${ms.map(s => `${esc(s.name)} <small class="muted">${fmt(s.area)}km²</small>`).join(" · ")}</dd></dl>
<p>${esc(d.basis)}</p></section>`;
    }).join("");
    const north = (G.doNorth || []).map(d => `<tr><td>${esc(d.name)}도</td><td>${esc(d.origin)}</td><td>${itemOf(d.region) ? `<a href="${rel(path, pathOf(d.region))}">${esc(d.trad)}</a>` : esc(d.trad)}</td></tr>`).join("");
    const exam = `<div class="exam"><b>시험 포인트</b><ul><li>도 이름 = 그 도의 큰 고을 두 곳의 첫 글자: 충청(충주+청주), 전라(전주+나주), 경상(경주+상주), 강원(강릉+원주), 황해(황주+해주), 평안(평양+안주), 함경(함흥+경성)</li><li>전통 지역 이름은 고개·저수지·강 기준(여러 설이 있는 이름도 있음): 영남(조령·죽령의 남쪽), 호남(금강=호강 또는 벽골제의 남쪽), 호서(의림지 또는 호강의 서쪽), 관동·관서·관북(교과서 풀이: 철령관의 동·서·북쪽)</li></ul></div>`;
    const acc = staticCard((G.sido || [])[0].id, path, { heading: "h2", lead: false });
    const accOnly = (() => { const t = document.createElement("template"); t.innerHTML = acc; const a = t.content.querySelector(".acc"); return a ? a.outerHTML : ""; })();
    const head = `<div class="kind">시·도 · 옛 도</div><h1>도 이름의 유래: 경상도는 경주+상주</h1>
<p class="lead">충청·전라·경상·강원처럼 '도' 이름은 대부분 그 도에서 가장 큰 고을 <b>두 곳의 첫 글자</b>를 따서 지었습니다. 지금의 시·도 경계도 상당 부분 옛 도의 경계를 이어받았고, 옛 도의 경계는 산줄기·고개·강을 따라 그어진 곳이 많습니다.</p>`;
    const body = `<article class="doc">${head}${fig}<a class="cta" href="${mapHref(path, "s=sd-47")}">3D 지도에서 시·도 경계 켜고 보기 →</a>${groups}
<section class="anchor-sec" id="do-north"><h2>북한 지역의 옛 도</h2><div class="tbl-wrap"><table class="cmp"><thead><tr><th>도</th><th>이름의 유래</th><th>전통 지역 이름</th></tr></thead><tbody>${north}</tbody></table></div></section>
${exam}<p class="src-note">경계: <a href="${esc(G.sidoSource.url)}">${esc(G.sidoSource.name)}</a>. 면적은 경계선으로 계산한 값이라 공식 면적과 조금 다를 수 있어요.</p>${accOnly}</article>`;
    return { path, html: page({ path, title: `도 이름의 유래 – 경상도·전라도·충청도·강원도 이름은 어디서 왔나 | ${NAME}`, ogTitle: "도 이름의 유래 – 경상도는 경주+상주", desc: "경상(경주+상주), 전라(전주+나주), 충청(충주+청주), 강원(강릉+원주)처럼 도 이름이 큰 고을 두 곳의 첫 글자에서 왔다는 것과, 지금의 시·도가 어느 옛 도에 속하는지 지도로 정리했습니다.", h1: "도 이름의 유래", self: "도 이름의 유래", body, mapHash: "s=sd-47" }) };
  }

  function basinsPage() {
    const path = "learn/basins.html";
    const PAL = ["#2f7fb0", "#b5523b", "#3f8f4f", "#8e6bb5", "#c9a227", "#2a9d8f", "#d07a2a", "#6b8e23", "#9c4f96", "#4f6d7a"];
    const shapes = [];
    (G.basins || []).forEach((b, i) => b.mp.forEach(poly => shapes.push({ k: "poly", c: poly, color: PAL[i % PAL.length], fo: b.main ? 0.3 : 0.14, w: 0.9 })));
    (G.basins || []).filter(b => b.main && itemOf(b.main)).forEach(b => { const r = itemOf(b.main); shapes.push({ k: "pt", c: r.label, color: "#1d2830", r: 0.01, label: b.name.replace(" 유역", ""), lc: r.label, ls: 0.85, lcolor: "#0d3f6a" }); });
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, alt: "큰 강의 유역과 권역 지도", caption: "큰 강의 유역(진한 색)과 주변 권역(옅은 색)." });
    const sorted = (G.basins || []).slice().sort((a, b) => b.area - a.area);
    const rows = sorted.map(b => { const off = (G.official || {})[b.main]; return `<tr><td><a href="#${b.id}">${esc(b.name)}</a></td><td>${b.computed ? "약 " + fmt(b.area) : fmtD(b.area)}km²${b.computed ? " <small class=\"muted\">(고도 자료로 계산한 근사)</small>" : ""}</td><td>${off && off.area ? fmtD(off.area) + "km²" : "-"}</td></tr>`; }).join("");
    const head = `<div class="kind">유역 · 분수계</div><h1>강의 유역 한눈에 보기</h1>
<p class="lead"><b>유역</b>은 빗물이 모여 한 강으로 흘러드는 범위이고, 이웃한 유역을 가르는 경계가 <b>분수계</b>입니다. 분수계는 대부분 산줄기의 능선을 따라갑니다. 한 유역에 떨어진 빗물은 거의 모두 같은 물줄기로 모여 바다로 빠져나갑니다. 큰 강으로 모이지 않는 바닷가의 작은 하천들은 여럿을 한 권역으로 묶어 나타냈습니다.</p>`;
    const top = `<a class="cta" href="${mapHref(path, "s=b-han")}">3D 지도에서 유역 켜고 보기 →</a>
<div class="tbl-wrap"><table class="cmp"><thead><tr><th>유역·권역 (넓은 순)</th><th>권역 면적 (경계로 계산)</th><th>본류 유역면적 (하천일람 등)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="src-note">경계: <a href="${esc(G.basinSource.url)}">${esc(G.basinSource.name)}</a>를 화면용으로 조금 단순화했습니다. 권역에는 본류로 들지 않고 바다로 곧장 가는 주변 하천이나 북한 지역이 함께 들어 있어, 권역 면적은 본류 유역면적과 다를 수 있습니다.</p>
<div class="exam"><b>시험 포인트</b><ul><li>유역: 하천에 물이 모여드는 범위 / 분수계: 유역과 유역의 경계</li><li>큰 산맥·산줄기 = 큰 유역의 경계 (예: 태백산맥 → 동해·황해 유역 구분)</li><li>같은 유역 = 같은 생활권이 되기 쉬움 (예: 영남 ≈ 낙동강 유역)</li></ul></div>
<p class="note-box">대권역은 다시 큰 지류나 댐을 기준으로 <b>중권역</b>, 더 작게는 <b>표준유역</b>으로 나뉩니다. 이름에 '댐'이 붙은 중권역은 그 댐으로 물이 모이는 범위입니다.</p>`;
    return combined({ path, title: "강의 유역 한눈에 – 한강·낙동강·금강 유역 면적과 분수계", desc: "한강·낙동강·금강·섬진강·영산강 등 큰 강의 유역과 주변 권역의 면적을 표와 지도로 비교하고, 유역과 분수계가 무엇인지 정리했습니다.", h1: "강의 유역 한눈에 보기", crumb: "강의 유역", head, fig, top, ids: sorted.map(b => b.id), mapHash: "s=b-han",
      clean: root => root.querySelectorAll(".anchor-sec").forEach(sec => {
        sec.querySelectorAll("p").forEach(p => { if (p.textContent.startsWith("이 범위에") || (p.classList.contains("src-note") && p.textContent.startsWith("경계:"))) p.remove(); });
        sec.querySelectorAll(".exam").forEach(e => e.remove());
      }) });
  }

  function parksPage() {
    const path = "learn/parks.html";
    const order = (G.parks || []).slice().sort((a, b) => a.year - b.year || 0);
    const shapes = order.map((p, i) => ({ k: "pt", c: p.label, color: p.kind === "해상·해안형" ? "#1f6fd1" : p.kind === "사적형" ? "#8a5a2a" : "#2f6b3a", r: 0.7, num: i + 1 }));
    const fig = svgMap(path, shapes, { minW: 0.6, maxH: 780, alt: "국립공원 위치 지도", caption: "번호는 지정된 순서(초록 산악형, 파랑 해상·해안형, 갈색 사적형)." });
    const rows = order.map((p, i) => `<tr><td>${i + 1}</td><td><a href="#${p.id}">${esc(p.name)}</a></td><td>${p.year}</td><td>${esc(p.kind)}</td><td>${p.areaOfficial ? "" : "약 "}${fmtD(p.area)}km²</td></tr>`).join("");
    const head = `<div class="kind">국립공원</div><h1>국립공원 24곳: 지정 순서와 유형</h1>
<p class="lead">우리나라 국립공원은 2026년 기준 <b>24곳</b>입니다. 1967년 지리산이 처음 지정됐고, 가장 최근은 2025년 금정산입니다. 산악형 19곳, 해상·해안형 4곳(한려해상·태안해안·다도해해상·변산반도), 사적형 1곳(경주)입니다.</p>`;
    const top = `<a class="cta" href="${mapHref(path, "s=np-jiri")}">3D 지도에서 국립공원 경계 켜고 보기 →</a><div class="tbl-wrap"><table class="cmp"><thead><tr><th>순서</th><th>국립공원</th><th>지정</th><th>유형</th><th>면적</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="src-note">경계: <a href="${esc(G.parkSource.url)}">${esc(G.parkSource.name)}</a>. 화면용으로 단순화했습니다. '약'이 붙은 면적은 경계선으로 계산한 값이라 공식 면적과 조금 다를 수 있고, 팔공산과 금정산은 국립공원으로 지정할 때 발표한 값입니다.</p>`;
    return combined({ path, title: "국립공원 24곳 – 지정 순서·유형·면적 한눈에", desc: "지리산(1967)부터 금정산(2025)까지 우리나라 국립공원 24곳의 지정 순서, 유형(산악형·해상·해안형·사적형), 면적과 특징을 지도와 표로 정리했습니다.", h1: "국립공원 24곳", crumb: "국립공원", head, fig, top, ids: order.map(p => p.id), mapHash: "s=np-jiri",
      clean: root => {
        root.querySelectorAll(".anchor-sec .exam li").forEach(li => { if (li.textContent.startsWith("국립공원 24곳(")) li.remove(); });
        root.querySelectorAll(".anchor-sec p.src-note").forEach(p => { if (p.textContent.startsWith("경계:")) p.remove(); });
      } });
  }

  function termsPage() {
    const path = "learn/terms.html";
    const head = `<div class="kind">용어 사전</div><h1>한국지리 지형 용어 사전</h1>
<p class="lead">한국지리 교과서에 나오는 지형 용어 ${G.terms.length}개를 쉬운 말로 풀고, 지도에서 볼 수 있는 예시 장소를 붙였습니다.</p>
<div class="toc">${G.terms.map(t => `<a class="chip" href="#${t.id}">${esc(t.name)}</a>`).join("")}</div>`;
    const url = SITE + path;
    return combined({ path, title: "한국지리 지형 용어 사전 – 동고서저·감입 곡류·석호·분수계 뜻과 예시", desc: `동고서저, 경동성 요곡 운동, 1·2차 산맥, 백두대간, 유역과 분수계, 감입 곡류, 석호 등 한국지리 지형 용어 ${G.terms.length}개의 뜻을 쉬운 말로 풀고 지도 예시를 붙였습니다.`, h1: "한국지리 지형 용어 사전", crumb: "용어 사전", head, ids: G.terms.map(t => t.id), ldType: "DefinedTermSet",
      ldExtra: { hasDefinedTerm: G.terms.map(t => ({ "@type": "DefinedTerm", name: t.name, description: t.def, url: `${url}#${t.id}` })) },
      // 다른 이름(별칭)을 정의 아래에 보이기
      clean: root => root.querySelectorAll(".anchor-sec").forEach(sec => {
        const t = G.terms.find(x => x.id === sec.id); const d = sec.querySelector(".term-def");
        if (t && d && t.alias && t.alias.length) d.insertAdjacentHTML("afterend", `<p class="src-note">다른 말: ${t.alias.map(esc).join(", ")}</p>`);
        sec.querySelectorAll(".kind").forEach(k => { if (k.textContent === "지도에서 예시 보기") k.textContent = "예시 보기"; });
      }) });
  }

  // ---------- 투어 페이지 ----------
  // 투어 글은 3D 지도의 투어 창에서도 쓰므로 데이터는 그대로 두고, 글로 읽는 페이지에서만 지도 화면을 가리키는 문장에 '3D 지도'를 붙인다
  const TOUR_FIX = [
    ["지도를 남쪽에서 비스듬히 내려다보면", "3D 지도를 남쪽에서 비스듬히 내려다보면"],
    ["서쪽에서 동쪽을 바라보도록 돌렸습니다.", "3D 지도의 이 장면은 서쪽에서 동쪽을 바라본 모습입니다."],
    ["네 끝(4극)을 찍어 두었습니다.", "네 끝(4극)은 3D 지도에 점으로 찍어 두었습니다."],
    ["오늘날의 시·도 경계입니다. 색이 같은 곳은", "3D 지도의 이 장면은 오늘날의 시·도 경계입니다. 지도에서 색이 같은 곳은"],
    ["경계선이 소백산맥·태백산맥의 능선과 얼마나 겹치는지도 확인해 보세요.", "3D 지도에서 경계선이 소백산맥·태백산맥의 능선과 얼마나 겹치는지도 확인해 보세요."],
    ["두 선을 겹쳐 비교해 보세요.", "3D 지도에서 두 선을 겹쳐 비교해 보세요."],
    ["지도에 색칠된 한강·금강·낙동강 유역이 바로 이 점 근처에서 맞닿습니다.", "3D 지도에서 색칠해 보여 주는 한강·금강·낙동강 유역도 바로 이 근처에서 맞닿습니다."],
    ["<p>1월 평균기온 지도입니다.", "<p>3D 지도의 이 장면은 1월 평균기온 지도입니다."],
    ["개마고원(삼지연 -16.9℃)과 태백산맥 줄기가 진하게 파랗고", "3D 지도에서는 개마고원(삼지연 -16.9℃)과 태백산맥 줄기가 진하게 파랗고"],
    ["<p>연강수량 지도입니다.", "<p>3D 지도의 이 장면은 연강수량 지도입니다."],
    ["<p>여름 강수 비율 지도입니다.", "<p>3D 지도의 이 장면은 여름 강수 비율 지도입니다."],
    ["<p>연교차 지도입니다.", "<p>3D 지도의 이 장면은 연교차 지도입니다."],
    ["지형 단면도 '지리산 넘기'로", "3D 지도의 지형 단면도 '지리산 넘기'로"],
    ["지도의 <b>검은 선과 흰 점</b>이", "3D 지도의 <b>검은 선과 흰 점</b>이"],
    ["보라색으로 칠한 바다가 <b>내수</b>입니다.", "3D 지도에서 보라색으로 칠한 바다가 <b>내수</b>입니다."],
    ["<b style='color:#c0392b'>빨간 선</b>이 법령", "3D 지도의 <b style='color:#c0392b'>빨간 선</b>이 법령"]
  ];
  // 검색 결과에 나오는 설명: 첫 단계 글에서 지도 문장을 빼면 뜻이 달라지는 투어만 따로 적는다
  const TOUR_DESC = { t1: "한반도는 동쪽이 높고 서쪽이 낮은 동고서저 지형입니다. 그래서 큰 강은 대부분 서쪽(황해)과 남쪽(남해)으로 흐릅니다. 산맥이 생긴 방식에 따라 1차·2차 산맥으로 나눠 봅니다." };
  const TOUR_FIX_USED = new Set();
  const tourBody = html => TOUR_FIX.reduce((h, [a, b]) => { if (!h.includes(a)) return h; TOUR_FIX_USED.add(a); return h.split(a).join(b); }, html);
  function tourPage(t) {
    const path = `learn/tour/${t.id}.html`;
    const steps = t.steps.map((s, i) => {
      const ids = (s.hl || []).filter((v, k, a) => a.indexOf(v) === k && pathOf(v));
      return `<section class="anchor-sec" id="step${i + 1}"><h2>${i + 1}. ${esc(s.title)}</h2>${tourBody(s.body)}
${ids.length ? `<div class="related">${ids.map(id => `<a class="chip" href="${rel(path, pathOf(id))}">${esc(itemOf(id).name)}</a>`).join("")}</div>` : ""}
<a class="step-link" href="${mapHref(path, `tour=${t.id}&step=${i + 1}`)}">이 장면 3D로 보기 →</a></section>`;
    }).join("");
    const body = `<article class="doc"><div class="kind">주제 투어 · ${t.steps.length}단계</div><h1>${esc(t.title)}</h1><p class="lead">${esc(t.summary)}</p>
<a class="cta" href="${mapHref(path, `tour=${t.id}`)}">3D 지도에서 이 투어 따라가기 →</a><p class="cta-sub">지도가 단계마다 알아서 움직이며 설명해요. 아래는 같은 내용을 글로 읽는 판입니다.</p>${steps}</article>`;
    const firstText = (() => { const d = DOC.createElement("div"); d.innerHTML = t.steps[0].body; d.querySelectorAll("table, ul, ol, dl").forEach(e => e.remove());
      // 설명(description)에는 지도 화면을 가리키는 문장을 넣지 않는다(이 페이지에는 그림이 없다)
      return text(d.innerHTML).split(/(?<=[.!?])\s+/).filter(x => !/지도|칠한|색칠|빨간 선|검은 선|파랗/.test(x)).join(" "); })();
    return { path, html: page({ path, title: `${t.title} – 주제 투어로 정리 | ${NAME}`, ogTitle: t.title, desc: TOUR_DESC[t.id] || cut(`${t.summary} ${firstText}`, 155), h1: t.title, body, crumbs: [[`${LEARN}#tour`, "주제 투어"]], self: t.title, mapHash: `tour=${t.id}` }) };
  }

  // ---------- 모아 보기 · 만든 이유 ----------
  function cardLink(from, id, sub) {
    const it = itemOf(id);
    return `<a href="${rel(from, pathOf(id))}"><b>${esc(it.name)}</b><span>${esc(sub || cut(text(it.desc || it.def || ""), 58))}</span></a>`;
  }
  function indexPage(itemIds) {
    const path = "learn/index.html";
    const shapes = [];
    G.ranges.forEach(r => shapes.push({ k: "line", c: r.c, color: RCOL[r.order], w: r.order === 1 ? 2.6 : 1.8 }));
    // 긴 강부터 이름을 놓는다(겹치면 짧은 강 이름을 뺀다)
    G.rivers.filter(r => r.kind !== "trib").sort((a, b) => ((riverLen(b) || {}).km || 0) - ((riverLen(a) || {}).km || 0)).forEach(r => shapes.push({ k: "line", c: r.c, color: "#1b6fb0", w: 2.2, label: r.kind === "main" ? r.name : null, lc: r.label, ls: 0.8, lcolor: "#0d3f6a" }));
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, maxH: 780, declutter: true, alt: "큰 강과 산맥 지도", caption: "큰 강(파랑)과 1차 산맥(진한 갈색)·2차 산맥(주황). 이름이 겹치는 곳은 긴 강 이름만 적었습니다." });
    const sec = (id, title, intro, cards) => `<section class="sec" id="${id}"><h2>${title}</h2>${intro ? `<p>${intro}</p>` : ""}<div class="cards">${cards}</div></section>`;
    const peaks = G.peaks.slice().sort((a, b) => b.h - a.h);
    const siteGroups = Object.entries(G.siteCats).map(([k, c]) => [c.name, G.sites.filter(s => s.cat === k)]).filter(([, l]) => l.length);
    const body = `<article class="doc"><div class="kind">설명 모아 보기</div><h1>우리나라 강·산·지형 설명 모아 보기</h1>
<p class="lead">한국지리를 공부할 때 찾아볼 수 있게, 3D 지도 속 설명을 글로 모았습니다. 강이 어디서 시작해 어디서 이름이 바뀌는지, 산맥과 산은 어디에 있고 얼마나 높은지, 영남·호남 같은 지역 이름은 무엇을 기준으로 붙었는지 찾아보세요. 항목 페이지마다 <b>3D 지도에서 ○○ 보기</b> 버튼이 있습니다.</p>
${fig}<a class="cta" href="${mapHref(path)}">3D 지도 열기 →</a>
<nav class="toc" aria-label="차례">${[["start", "처음이라면"], ["tour", "주제 투어"], ["river", "강"], ["range", "산맥"], ["peak", "산"], ["point", "고개·발원지"], ["landform", "지형 사례"], ["overview", "한눈에 보기"], ["territory", "우리 영역"]].map(([a, n]) => `<a class="chip" href="#${a}">${n}</a>`).join("")}</nav>
${sec("start", "처음이라면", "", [["learn/3d-map.html", "한국 입체지도 보는 법", "지도 움직이는 법과 산 높이 키우기"], ["learn/quiz.html", "한국 지리 퀴즈", `지도에서 찾고 보기에서 고르는 ${G.quiz.length}문제`], ["learn/blank-map.html", "한국 지리 백지도", "산맥·강·산 이름 쓰기와 인쇄"]].map(([p, n, s]) => `<a href="${rel(path, p)}"><b>${n}</b><span>${s}</span></a>`).join(""))}
${sec("tour", "주제 투어 (글로 읽기)", "한 주제를 순서대로 따라가는 설명입니다.", G.tours.map(t => `<a href="${rel(path, `learn/tour/${t.id}.html`)}"><b>${esc(t.title)}</b><span>${esc(cut(t.summary, 58))}</span></a>`).join(""))}
${sec("river", "강", `발원지·길이·하구와 이름이 바뀌는 곳. <a href="${rel(path, "learn/river/")}">주요 강 길이·발원지 표로 보기 →</a>`, G.rivers.map(r => cardLink(path, r.id)).join(""))}
${sec("range", "산맥 · 산줄기", `1차 산맥은 높고 이어지며, 2차 산맥은 낮고 끊기는 곳이 많습니다. <a href="${rel(path, "learn/range/")}">산맥 지도와 종류 표로 보기 →</a>`, G.ranges.map(r => cardLink(path, r.id, `${r.order === 1 ? "1차" : "2차"} 산맥`)).concat(cardLink(path, G.baekdu.id, "산경표의 산줄기")).join(""))}
${sec("peak", "산 (높은 순)", `<a href="${rel(path, "learn/peak/")}">높이 순서 표로 보기 →</a>`, peaks.map(p => cardLink(path, p.id, `${fmt(p.h)}m${p.range && itemOf(p.range) ? " · " + itemOf(p.range).name : ""}`)).join(""))}
${sec("point", "고개 · 발원지 · 합류점 · 저수지", `지역 이름과 강 이름의 기준이 된 곳. <a href="${rel(path, "learn/point/")}">고개 높이와 발원지를 표로 보기 →</a>`,G.points.map(p => cardLink(path, p.id, PKIND[p.kind] + (p.h ? ` · ${fmt(p.h)}m` : ""))).join(""))}
<section class="sec" id="landform"><h2>대표 지형 사례</h2><p><a href="${rel(path, "learn/landform/")}">지형 사례의 위치를 지도와 표로 보기 →</a></p>${siteGroups.map(([n, l]) => `<h3>${esc(n)}</h3><div class="cards">${l.map(s => cardLink(path, s.id, `${s.type} · ${s.place}`)).join("")}</div>`).join("")}</section>
${sec("overview", "한눈에 보기", "", [["learn/river/", "우리나라 강 지도와 길이", "주요 강의 발원지·하구·길이"], ["learn/peak/", "우리나라 높은 산", `주요 산 ${G.peaks.length}곳 높이 순서`], ["learn/range/", "우리나라 산맥 지도", "1차 산맥·2차 산맥 종류"], ["learn/point/", "주요 고개 높이와 위치", "고개·발원지·합류점·저수지"], ["learn/landform/", "대표 지형 사례", `지형 사례 ${G.sites.length}곳의 위치`], ["learn/territory/", "우리나라의 영역", "영해·EEZ·영공과 영토의 끝"], ["learn/regions.html", "지역 이름의 기준", "관북·관서·관동·호서·호남·영남"],["learn/sido.html", "도 이름의 유래", "경상=경주+상주, 전라=전주+나주"], ["learn/basins.html", "강의 유역", "유역 면적 비교와 분수계"], ["learn/parks.html", "국립공원 24곳", "지정 순서·유형·면적"], ["learn/terms.html", "지형 용어 사전", `용어 ${G.terms.length}개`]].map(([p, n, s]) => `<a href="${rel(path, p)}"><b>${n}</b><span>${s}</span></a>`).join(""))}
${sec("territory", "우리 영역: 바다·하늘·땅의 끝", `<a href="${rel(path, "learn/territory/")}">영해·배타적 경제 수역·영토의 끝을 표로 보기 →</a>`,G.zones.map(z => cardLink(path, z.id)).concat(G.extremes.map(x => cardLink(path, x.id, x.place)), cardLink(path, "p38", "위도로 그은 경계"), G.mdl ? cardLink(path, "mdl", "1953년 정전 당시 전선") : "").join(""))}
<p class="note-box">자료의 출처와 정확도, 이 사이트를 만든 이유는 <a href="${rel(path, "learn/about.html")}">만든 이유·자료 출처</a>에 있습니다.</p></article>`;
    return { path, html: page({ path, title: `한국지리 공부 – 산맥·강·산·지형 설명 모음 | ${NAME}`, ogTitle: "한국지리 공부 – 산맥·강·산·지형 설명 모음", desc: "우리나라 강의 발원지, 산맥 지도, 높은 산 순서, 지역 이름의 기준, 대표 지형을 쉬운 말로 정리했습니다. 3D 지도로도 볼 수 있습니다.", h1: "우리나라 강·산·지형 설명 모아 보기", body, ldType: "CollectionPage", ogType: "website" }) };
  }

  function aboutPage() {
    const path = "learn/about.html";
    const CLS = { "공식 자료": "official", "문헌값": "literature", "근사": "approx", "참고용": "reference", "공개 자료": "official" };
    const body = `<article class="doc"><div class="kind">안내</div><h1>이 사이트를 만든 이유와 자료 출처</h1>
<p class="lead">강이 어디서 시작하고 어디까지가 낙동강인지, 북한강은 어디서 끝나고 한강이 되는지, 산줄기가 어떻게 지역을 나누는지는 일반 지도로는 한눈에 보기 어렵습니다. 그래서 실제 높낮이가 살아 있는 3D 지형 위에 강·산맥·고개를 직접 그려, 눈으로 보며 익힐 수 있게 만들었습니다.</p>
<h2>누구를 위한 사이트인가요</h2>
<p>초·중·고 학생과, 우리 땅이 궁금한 모든 사람을 위한 사이트입니다. 강·산·지형 같은 항목마다 맨 위에 쉬운 말로 줄인 <b>쉽게 말하면</b>을 두고, 그 아래에 교과서 용어로 쓴 설명을 이어 적었습니다. 시험에 자주 나오는 항목에는 시험 포인트도 붙였습니다(기후 관측 지점은 그래프와 숫자 위주로 보여 줍니다). 지리를 처음 보는 사람은 맨 위만 읽어도 되고, 시험을 준비하는 학생은 아래까지 읽으면 됩니다. 로그인 없이 무료로 쓸 수 있고, 푼 문제와 진도는 각자의 브라우저에만 저장됩니다.</p>
<h2>할 수 있는 것</h2>
<ul><li><b>탐색</b>: 강·산·고개·지형을 눌러 쉬운 설명, 교과서 설명, 시험 포인트 보기</li><li><b>주제 투어</b>: 동고서저와 1·2차 산맥, 강 이름이 바뀌는 곳 같은 주제를 순서대로 따라가기</li><li><b>지도 퀴즈</b>: 이름표가 숨겨진 지도에서 위치 찾기, 수능형 문항, 오답 노트와 복습 일정</li><li><b>글로 읽기</b>: <a href="${rel(path, "learn/")}">설명 모아 보기</a>에서 같은 내용을 글로 읽고 인쇄하기</li></ul>
<h2 id="accuracy">정확도를 가장 중요하게 여깁니다</h2>
<p>강·산·고개·지형 같은 항목 설명 아래에는 그 자료가 얼마나 정확한지 적었고, 바뀔 수 있는 자료에는 언제 기준인지도 함께 적었습니다. 주제 투어 글에는 정확도 표시를 따로 달지 않았으니, 수치는 각 항목 페이지의 정확도 표시를 함께 보세요. 자료는 <b>${esc(G.checkedAt)}</b>에 마지막으로 점검했습니다.</p>
<div class="acc">${Object.entries(G.accLevels).map(([k, v]) => `<div class="acc-row"><span class="acc-badge acc-${k}">${esc(v.name)}</span>${esc(v.desc)}</div>`).join("")}<div class="acc-row"><span class="acc-badge acc-official">공개 자료</span>누구나 볼 수 있게 공개된 지도 자료를 썼습니다. 얼마나 자세한지, 언제 것인지는 곳마다 다릅니다.</div></div>
<h2 id="sources">자료 출처 · 정확도 · 기준 시점</h2>
<div class="tbl-wrap"><table class="cmp src-table"><thead><tr><th>자료</th><th>출처</th><th>정확도</th><th>얼마나 자주 바뀌나</th><th>참고</th></tr></thead><tbody>
${G.datasets.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${G.datasetUrl && G.datasetUrl(r) ? `<a href="${esc(G.datasetUrl(r))}">${esc(r[1])}</a>` : esc(r[1])}</td><td><span class="acc-badge acc-${CLS[r[2]] || "approx"}">${esc(r[2])}</span></td><td>${esc(r[3])}</td><td>${esc(r[4])}</td></tr>`).join("")}
</tbody></table></div>
<p class="src-note">잘 바뀌는 자료(행정 구역·국립공원·바다 경계·기후 평년값)는 바뀌면 고칩니다. 산·강의 모양처럼 거의 바뀌지 않는 자료는 기준 시점을 따로 적지 않았습니다.</p>
<h2 id="report">궁금한 점 묻기 · 틀린 곳 알려 주기</h2>
<p>궁금한 점이 있거나 지도와 설명에서 틀린 곳, 바뀐 자료를 발견하면 <a href="${rel(path, "learn/board.html")}">게시판</a>에 남겨 주세요. 가입하지 않아도 쓸 수 있고, 다른 사람 글에 댓글을 달아 함께 이야기할 수도 있습니다. 확인해서 고치면 그 글에 댓글로 알려 드립니다. 게시판 글은 패들렛(Padlet)이라는 서비스에 저장되고 누구나 볼 수 있으니, 이름·학교·연락처 같은 개인정보는 적지 말고, 얼굴이나 이름·학교가 보이는 사진·영상도 올리지 마세요.</p>
<h2 id="maker">만든 사람</h2>
<p>이 사이트는 <b>${esc(G.feedback.author)}</b>가 만들고 고칩니다.</p>
<a class="cta" href="${mapHref(path)}">3D 지도 열기 →</a></article>`;
    return { path, html: page({ path, title: `만든 이유와 자료 출처·정확도 | ${NAME}`, ogTitle: "만든 이유와 자료 출처·정확도", desc: "한반도 지형 학습 지도를 만든 이유, 누구를 위한 사이트인지, 강·산·경계 자료의 출처와 정확도(공식 자료·문헌값·근사·참고용), 기준 시점을 정리했습니다.", h1: "만든 이유와 자료 출처", self: "만든 이유·자료 출처", body, ldType: "AboutPage", ogType: "website" }) };
  }

  // ---------- 처음 온 사람을 위한 안내 페이지: 입체지도 보는 법 · 지리 퀴즈 · 백지도 ----------
  // 입체 그림(learn/img/*.jpg)은 공개 고도 자료(App.demTile)에 높이별 색을 직접 입혀 찍은 것이라 바탕 지도 회사의 그림이 들어 있지 않다
  const PICS = {
    korea: { f: "learn/img/korea-3d-relief-map.jpg", w: 1280, h: 1200 },
    taebaek: { f: "learn/img/taebaek-3d.jpg", w: 1280, h: 840 },
    jeju: { f: "learn/img/jeju-3d.jpg", w: 1280, h: 760 },
    seorak1: { f: "learn/img/seorak-height-1x.jpg", w: 960, h: 600 },
    seorak35: { f: "learn/img/seorak-height-35x.jpg", w: 960, h: 600 },
    rangesMap: { f: "learn/img/korea-mountain-ranges-map.jpg", w: 1364, h: 1929 }, rangesBlank: { f: "learn/img/korea-mountain-ranges-blank-map.jpg", w: 1364, h: 1929 },
    riversMap: { f: "learn/img/korea-rivers-map.jpg", w: 1364, h: 1929 }, riversBlank: { f: "learn/img/korea-rivers-blank-map.jpg", w: 1364, h: 1929 },
    peaksMap: { f: "learn/img/korea-mountains-map.jpg", w: 1364, h: 1929 }, peaksBlank: { f: "learn/img/korea-mountains-blank-map.jpg", w: 1364, h: 1929 }
  };
  // A4 그림(이름 지도·백지도) 여섯 장에 적힌 번호의 차례. 그림은 이 자료로 미리 만들어 둔 것이라, 자료가 바뀌면 그림도 다시 만들어야 한다
  const SHEET = {
    ranges: { name: "산맥", unit: "개", ids: ["nangnim", "hamgyeong", "macheollyeong", "gangnam", "jeogyuryeong", "myohyang", "eonjin", "myeorak", "masikryeong", "gwangju", "taebaek", "charyeong", "sobaek", "noryeong"] },
    rivers: { name: "강", unit: "개", ids: ["amnok", "duman", "cheongcheon", "daedong", "imjin", "bukhan", "namhan", "hangang", "geumgang", "mangyeong", "dongjin", "yeongsan", "seomjin", "nakdong", "namgang", "hyeongsan"] },
    peaks: { name: "산", unit: "곳", ids: ["baekdu", "gwanmo", "nangnimsan", "geumgangsan", "seorak", "odae", "bukhansan", "taebaeksan", "sobaeksan", "songni", "gyeryong", "deogyu", "jiri", "mudeung", "halla"] }
  };
  const PIC_KEY = "q5klz8"; // 그림을 만들 때의 자료(산맥·강·산의 이름, 높이, 자리)를 줄인 값
  const picKey = () => { let h = 7; const s = JSON.stringify([G.ranges.map(r => [r.id, r.name, r.order, r.c]), G.rivers.map(r => [r.id, r.name, r.kind, r.sea, r.c]), G.peaks.map(q => [q.id, q.name, q.h, q.c])]); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  if (picKey() !== PIC_KEY) warn("산맥·강·산 자료가 바뀌어 learn/img/ 의 그림을 다시 만들어야 합니다: 새 값 " + picKey());
  const pic = (from, k, alt, cap, first) => `<figure class="pic"><img src="${rel(from, PICS[k].f)}" width="${PICS[k].w}" height="${PICS[k].h}" alt="${esc(alt)}"${first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"><figcaption>${cap}</figcaption></figure>`;
  // A4 그림: 누르면 원래 크기로 열린다
  const sheetPic = (from, k, alt, cap, first) => `<figure class="pic sheet-pic"><a href="${rel(from, PICS[k].f)}"><img src="${rel(from, PICS[k].f)}" width="${PICS[k].w}" height="${PICS[k].h}" alt="${esc(alt)}"${first === true ? ' fetchpriority="high"' : first ? "" : ' loading="lazy"'} decoding="async"></a><figcaption>${cap}</figcaption></figure>`;
  const SHEET_ALT = { ranges: ["낭림산맥·함경산맥·태백산맥·소백산맥 같은 1차 산맥과 차령산맥·노령산맥 같은 2차 산맥의 이름이 적힌 우리나라 산맥 지도", "산맥 이름을 지우고 1번부터 14번까지 번호를 찍은 우리나라 산맥 백지도. 오른쪽에 이름을 쓰는 칸이 있다"],
    rivers: ["압록강·두만강·대동강·한강·금강·낙동강·섬진강·영산강의 이름이 적힌 우리나라 강 지도", "강 이름을 지우고 1번부터 16번까지 번호를 찍은 우리나라 강 백지도. 오른쪽에 이름을 쓰는 칸이 있다"],
    peaks: ["백두산·한라산·지리산·설악산 같은 산 15곳의 이름과 높이가 적힌 우리나라 산 지도", "산 이름을 지우고 1번부터 15번까지 번호를 찍은 우리나라 산 백지도. 오른쪽에 이름을 쓰는 칸이 있다"] };
  // 산맥·강·산 모음 페이지의 'A4 그림' 묶음
  const sheetPair = (from, k) => { const s = SHEET[k]; return `<h2 id="print">저장하고 인쇄할 그림 (A4)</h2>
<div class="pics">${sheetPic(from, k + "Map", SHEET_ALT[k][0], `<b>우리나라 ${s.name} 지도</b>: ${s.name} ${s.ids.length}${s.unit}의 이름을 적은 그림입니다.`)}${sheetPic(from, k + "Blank", SHEET_ALT[k][1], `<b>우리나라 ${s.name} 백지도</b>: 이름을 쓰는 칸이 있습니다. <a href="${rel(from, "learn/blank-map.html#" + k)}">정답과 인쇄하는 법</a>`)}</div>
<p class="src-note">그림을 누르면 크게 열립니다. 선은 대략 그린 것(근사)입니다. ${PIC_SRC}</p>`; };
  const PIC_SRC = `고도: AWS Terrain Tiles, 강·산 위치: © ${OSM_LINK} 기여자.`;
  const go = (from, hash, label) => `<a class="chip go" href="${mapHref(from, hash)}">${label}</a>`;
  const linkTo = (from, id, label) => `<a href="${rel(from, pathOf(id))}">${esc(label || plain(itemOf(id).name))}</a>`;
  const cardsTo = (from, list) => `<div class="cards">${list.map(([h, n, d]) => `<a href="${/^#/.test(h) ? mapHref(from, h.slice(1)) : rel(from, h)}"><b>${esc(n)}</b><span>${esc(d)}</span></a>`).join("")}</div>`;
  const qna = list => list.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join("\n");

  function map3dPage() {
    const path = "learn/3d-map.html", H1 = "한국 입체지도 보는 법";
    const t1 = G.tours.find(t => t.id === "t1"), halla = itemOf("halla"), bd = itemOf("baekdu"), so = itemOf("seorak");
    const n = itemOf("ex-north"), s = itemOf("ex-south");
    const span = Math.round((n.c[1] - s.c[1]) * 111.2 / 100) * 100; // 남북 끝의 위도 차로 잰 거리(백 km 단위)
    const body = `<article class="doc"><div class="kind">안내</div><h1>${H1}</h1>
<p class="lead">입체지도는 땅의 높낮이를 입체로 나타낸 지도예요. 이 사이트의 3D 입체지도로 한반도 전체를 돌리고 기울여 보면, 산맥이 어디로 뻗고 강이 왜 그쪽으로 흐르는지 한눈에 들어와요. 따로 사거나 설치하지 않아도 인터넷 브라우저에서 무료로 볼 수 있어요.</p>
${pic(path, "korea", "한반도 입체지도. 태백산맥·소백산맥·낭림산맥·함경산맥과 압록강·한강·금강·낙동강, 백두산·설악산·지리산·한라산, 울릉도와 독도가 보인다", `한반도 입체지도. 낮은 땅은 옅은 연두색, 높은 땅은 갈색이에요. 높낮이가 잘 보이도록 산 높이를 실제의 3배로 키워 그렸어요. 산맥 선과 강 선은 대략 그린 것(<b>근사</b>)이고, 색은 이 그림에만 입힌 것이라 3D 지도의 바탕색과는 달라요. ${PIC_SRC}`, true)}
<a class="cta" href="${mapHref(path)}">3D 입체지도 열기 →</a><p class="cta-sub">로그인 없이 바로 열려요.</p>
<h2 id="see">입체로 보면 바로 보이는 것</h2>
<h3>동쪽이 높고 서쪽이 낮아요</h3>
<p>${linkTo(path, "taebaek")}이 동해 쪽으로 치우쳐 있어요. 그래서 동쪽(영동)은 바다까지 가파르게 떨어지고, 서쪽(영서)은 천천히 낮아져요. 한강이나 금강 같은 큰 강이 서쪽으로 길게 흐르는 까닭도 여기에 있어요.</p>
${pic(path, "taebaek", "태백산맥 입체지도. 산줄기 오른쪽 영동은 동해까지 가파르고, 왼쪽 영서는 넓게 이어지는 산지다", `남쪽에서 북쪽을 바라본 태백산맥. 태백산맥 선의 오른쪽이 영동, 왼쪽이 영서예요. 태백산에서 왼쪽으로 갈라진 선은 소백산맥이에요. 산 높이는 실제의 1.8배로 키웠고, 선은 대략 그린 거예요. ${PIC_SRC}`)}
<p class="links">${go(path, "tour=t1", "3D 지도에서 따라가 보기")} <a href="${rel(path, "learn/tour/t1.html")}">글로 읽기: ${esc(t1.title)}</a></p>
<h3>제주도는 한가운데가 솟은 화산섬이에요</h3>
<p>제주도는 바닷가에서 ${linkTo(path, "halla")}(${fmt(halla.h)}m)까지 천천히 높아져요. 방패를 엎어 놓은 것처럼 완만한 이런 화산을 <b>순상 화산</b>이라고 해요. 꼭대기 가까이는 더 가파르게 솟아 있어요. 둘레에 볼록볼록 솟은 작은 봉우리들은 <b>오름</b>(기생 화산)이에요.</p>
${pic(path, "jeju", "제주도 입체지도. 가운데 한라산이 솟아 있고 둘레에 작은 오름이 흩어져 있다", `남쪽에서 바라본 제주도. 산 높이는 실제의 1.8배로 키웠어요. ${PIC_SRC}`)}
<p class="links">${go(path, "s=halla", "3D 지도에서 한라산 보기")} <a href="${rel(path, "learn/landform/")}">화산·해안·동굴 같은 대표 지형 ${G.sites.length}곳</a></p>
<h2 id="height">산 높이를 키워서 보는 까닭</h2>
<p>우리나라는 북쪽 끝(함북 온성)에서 남쪽 끝(제주 마라도)까지 남북으로 ${fmt(span)}km쯤 되는데, 가장 높은 백두산은 ${fmt(bd.h)}m로 3km도 안 돼요. 그래서 실제 비율 그대로 그리면 산이 납작해 보여요. 입체지도가 높이를 키워서 보여 주는 까닭이에요. 아래 두 그림은 같은 자리에서 본 설악산(${fmt(so.h)}m)이에요.</p>
<div class="pics">${pic(path, "seorak1", "산 높이를 실제 비율 그대로 그린 설악산 입체지도", "<b>1배</b>: 실제 비율 그대로")}${pic(path, "seorak35", "산 높이를 3.5배로 키워 그린 설악산 입체지도", "<b>3.5배</b>: 모양은 또렷하지만 실제보다 훨씬 가팔라 보여요")}</div>
<p>이 사이트의 지도는 처음에 산 높이를 실제의 1.8배로 키운 모습으로 열려요. 메뉴의 <b>화면 설정</b>에 있는 <b>산 높이</b> 막대로 1배부터 3.5배까지 바꿀 수 있어요. 산줄기의 모양을 익힐 때는 키우고, 산이 실제로 얼마나 가파른지 짐작할 때는 1배로 낮춰 보세요.</p>
<h2 id="move">지도 움직이는 법</h2>
<div class="tbl-wrap"><table class="cmp move-table"><thead><tr><th>하고 싶은 것</th><th>컴퓨터</th><th>휴대폰·태블릿</th></tr></thead><tbody>
<tr><th scope="row">옮기기</th><td>왼쪽 버튼으로 끌기</td><td>한 손가락으로 끌기</td></tr>
<tr><th scope="row">돌리기</th><td>오른쪽 버튼으로 좌우로 끌기</td><td>두 손가락으로 돌리기</td></tr>
<tr><th scope="row">기울이기</th><td>오른쪽 버튼으로 위아래로 끌기</td><td>두 손가락으로 위아래로 밀기</td></tr>
<tr><th scope="row">크게·작게</th><td>마우스 휠 굴리기</td><td>두 손가락 벌리기·오므리기</td></tr>
</tbody></table></div>
<p>오른쪽 버튼이 없으면 Ctrl을 누른 채 왼쪽 버튼으로 끌어도 돼요. 지도 왼쪽 위(휴대폰은 왼쪽 아래)의 <b>자동 회전</b>을 누르면 지금 보는 곳을 중심으로 천천히 돌아가요. 위에서 똑바로 내려다보는 보통 지도로 보려면 화면 설정에서 <b>위에서 (평면)</b>을 고르세요.</p>
<h2 id="do">입체지도로 할 수 있는 것</h2>
<ul>
<li><b>눌러서 읽기</b>: 강 ${G.rivers.length}개, 산맥 ${G.ranges.length}개, 산 ${G.peaks.length}곳, 대표 지형 ${G.sites.length}곳을 누르면 쉬운 설명부터 나와요. <a href="${rel(path, "learn/")}">글로 모아 보기</a></li>
<li><b>따라가 보기</b>: <b>주제 투어</b>의 <b>강 따라가기</b>에서 한강·낙동강 같은 큰 강 ${G.follow.length}개를 물이 시작되는 곳부터 바다까지 따라 내려가요.</li>
<li><b>잘라 보기</b>: 두 곳을 찍으면 그 사이를 칼로 자른 듯 높낮이를 그래프로 보여 줘요(지형 단면도).</li>
<li><b>바꿔 보기</b>: 메뉴의 <b>화면 설정</b>에서 바탕 지도를 <b>지형</b>(땅 모양), <b>지명</b>(도시·도로 이름), <b>항공사진</b>(하늘에서 찍은 사진), <b>음영</b>(그늘만)으로 바꿀 수 있어요.</li>
<li><b>맞혀 보기</b>: <a href="${rel(path, "learn/quiz.html")}">한국 지리 퀴즈</a>와 <a href="${rel(path, "learn/blank-map.html")}">산맥·강·산 백지도</a>로 익힌 것을 확인해요.</li>
</ul>
<h2 id="others">이럴 때는 이 지도</h2>
<p>우리나라를 3D로 볼 수 있는 무료 지도는 여럿 있어요. 하고 싶은 일에 맞게 골라 쓰세요.</p>
<div class="tbl-wrap"><table class="cmp move-table"><thead><tr><th>하고 싶은 일</th><th>알맞은 지도</th></tr></thead><tbody>
<tr><th scope="row">산맥과 강을 쉬운 설명과 퀴즈로 배우기</th><td><b>이 사이트</b>. 공식 지도는 아니고, 건물 모양이나 길 찾기는 없어요.</td></tr>
<tr><th scope="row">건물까지 입체로 보고 거리와 넓이 재기</th><td><a href="https://www.vworld.kr/" rel="noopener">브이월드</a>(국토교통부). 서울은 <a href="https://smap.seoul.go.kr/" rel="noopener">S-Map</a>(서울시)이 더 자세해요.</td></tr>
<tr><th scope="row">다른 나라까지 이어서 보기</th><td><a href="https://earth.google.com/web/" rel="noopener">구글 어스</a>. 위성 사진을 입체로 보여 줘요.</td></tr>
<tr><th scope="row">나라에서 펴낸 지도책으로 깊이 읽기</th><td><a href="https://nationalatlas.ngii.go.kr/" rel="noopener">대한민국 국가지도집</a>(국토지리정보원). 3D 지도는 아니에요.</td></tr>
<tr><th scope="row">등고선 지형도와 옛 지도 찾기</th><td><a href="https://map.ngii.go.kr/mn/mainPage.do" rel="noopener">국토정보플랫폼</a>(국토지리정보원)</td></tr>
<tr><th scope="row">길 찾기</th><td>카카오맵, 네이버 지도</td></tr>
</tbody></table></div>
<p class="src-note">2026년 12월에 확인한 내용이에요. 이 사이트도 항공사진과 유역·시도 경계 같은 자료 일부를 브이월드에서 받아 써요. <a href="${rel(path, "learn/about.html")}">자료 출처</a></p>
<h2 id="faq">자주 묻는 것</h2>
${qna([
      ["벽에 거는 입체지도도 있나요?", "아니요. 여기는 손으로 만지는 입체지도가 아니라 화면에서 돌려 보는 지도예요. 파는 물건은 없고, 모두 무료로 볼 수 있어요."],
      ["휴대폰에서도 되나요?", "네. 휴대폰·태블릿·컴퓨터에서 열려요. 지도를 보면서 받아 오기 때문에 인터넷이 필요해요. 아주 오래된 기기나, 지도 프로그램 주소를 막아 둔 학교·회사 인터넷에서는 안 열릴 수도 있어요."],
      ["북한 땅도 입체로 보이나요?", `네. ${linkTo(path, "baekdu")}, ${linkTo(path, "nangnim")}, ${linkTo(path, "amnok")}, ${linkTo(path, "duman")}까지 한반도 전체가 나와요. 울릉도와 독도도 있어요.`],
      ["영월의 '한반도 지형'을 찾고 있어요", `강이 크게 휘돌아 한반도 모양이 된 영월의 땅은 <a href="${rel(path, "learn/landform/hanbando.html")}">영월 한반도 지형</a> 페이지에 따로 있어요. 이 페이지는 한반도 전체를 보는 지도를 설명해요.`],
      ["높이와 위치는 얼마나 정확한가요?", `산 높이는 국토지리정보원이 잰 높이나 교과서·백과사전에 실린 값을 적었어요. 땅의 모양은 여러 나라의 고도 자료를 합친 공개 자료로 그려서 작은 봉우리나 골짜기는 뭉개져 보일 수 있어요. 강과 산맥의 선은 대략 그린 것이라 실제와 조금 달라요. 공부할 때 쓰는 지도이니 길 찾기나 등산, 측량에는 쓰지 마세요. <a href="${rel(path, "learn/about.html#accuracy")}">자료의 정확도 자세히 보기</a>`]
    ])}
</article>`;
    return { path, html: page({ path, title: `${H1} – 산맥과 강을 3D로 | ${NAME}`, ogTitle: `${H1} – 산맥과 강을 3D로`, h1: H1, self: "입체지도 보는 법", body, img: PICS.korea, imgAlt: "산맥과 강, 산 이름이 적힌 한반도 입체지도",
      desc: "우리나라를 3D 입체지도로 돌려 보는 방법과 산 높이를 키워서 보는 까닭을 그림으로 설명했어요. 설치나 로그인 없이 무료로 볼 수 있어요." }) };
  }

  // 퀴즈 보기의 순서를 늘 같은 방법으로 섞는다(원래 자료는 정답이 맨 앞에 있고, 페이지를 다시 만들 때마다 달라지면 '고친 날'이 바뀐다)
  const fixedOrder = (id, n) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 16) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const QKIND = { river: "강", mount: "산·산맥", region: "지역 구분", landform: "지형 사례", climate: "기후", suneung: "수능형" };
  const posOf = it => it.label || (Array.isArray(it.c[0]) ? it.c[Math.floor(it.c.length / 2)] : it.c); // js/blank.js 의 번호 자리와 같다
  // 이름 없는 바탕: 산맥과 강의 선만 그린다. set 이 있으면 그 선을 진하게
  const bareLines = (main, ids) => G.ranges.map(r => ({ k: "line", c: r.c, color: RCOL[r.order], w: main === "ranges" && ids.includes(r.id) ? 3.6 : 1.8 }))
    .concat(G.rivers.map(r => ({ k: "line", c: r.c, color: main === "rivers" && ids.includes(r.id) ? "#0d4f8a" : "#5a9bd0", w: main === "rivers" && ids.includes(r.id) ? 3.2 : 1.6 })))
    .sort((a, b) => a.w - b.w);

  function quizPage() {
    const path = "learn/quiz.html", H1 = "한국 지리 퀴즈", Q = G.quiz;
    const cnt = k => Q.filter(q => q.scope === k).length, typ = k => Q.filter(q => q.type === k).length;
    if (typ("click") + typ("mc") + typ("abc") !== Q.length || Object.keys(QKIND).reduce((a, k) => a + cnt(k), 0) !== Q.length) warn("퀴즈 안내 페이지: 모르는 문제 종류나 분야가 생김(js/data/quiz.js)");
    const SC = [["river", "강의 자리와 발원지, 흘러드는 바다"], ["mount", "산맥 찾기, 1차·2차 산맥, 이름난 산"], ["region", "영남·호남·관동, 도 이름의 유래, 영해"], ["landform", "석호·모래 언덕·동굴·주상 절리"], ["climate", "기온·강수량 그래프 읽기, 지역마다 기후가 다른 까닭"], ["suneung", "지도에 찍힌 A~E에서 고르기"]];
    // 맛보기: 지도 문제 하나와 고르기 문제 여섯
    const pickQ = id => { const q = Q.find(x => x.id === id); if (!q) throw new Error(`퀴즈 안내 페이지: 맛보기 문제 ${id} 없음(js/data/quiz.js). tools/build-pages.js 의 quizPage 에서 다른 문제로 바꾸세요`); return q; };
    const abc = pickQ("q081"), L = ["A", "B", "C", "D", "E"];
    const spots = abc.marks.map(itemOf);
    const abcFig = svgMap(path, bareLines("", []).map(x => Object.assign(x, { ctx: true })).concat(spots.map((it, i) => ({ k: "pt", c: posOf(it), color: "#1d2830", r: 0.62, num: L[i] }))), { noCities: true, minW: 0.5, alt: "A부터 E까지 다섯 곳이 찍힌, 이름 없는 지도", caption: "산맥(갈색·주황)과 강(파랑)의 이름을 지운 지도입니다." });
    const MC = ["q036", "q027", "q084", "q046", "q062", "q104"].map(pickQ);
    const more = q => { const id = q.show && itemOf(q.show) && pathOf(q.show) ? q.show : null; return id ? ` <a href="${rel(path, pathOf(id))}">${esc(plain(itemOf(id).name))} 더 읽기</a>` : ""; };
    const mcHtml = MC.map(q => `<li><p class="try-q">${esc(q.q)} <small>${QKIND[q.scope]}</small></p><ol class="try-o">${fixedOrder(q.id, q.opts.length).map(j => `<li>${esc(q.opts[j])}</li>`).join("")}</ol><details class="try-a"><summary>정답 보기</summary><p><b>${esc(q.opts[q.a])}</b> ${esc(q.explain)}${more(q)}</p></details></li>`).join("");
    const body = `<article class="doc"><div class="kind">지도 퀴즈</div><h1>${H1}</h1>
<p class="lead">산맥·강·산·고개의 자리와 지역 이름, 지형과 기후를 묻는 무료 퀴즈예요. <b>3D 지도에서 직접 찾아 누르거나</b> 보기에서 골라요. 문제는 모두 ${Q.length}개이고 한 번에 10문제씩 나와요. 로그인은 필요 없어요.</p>
<a class="cta" href="${mapHref(path, "quiz=all")}">10문제 바로 풀기 →</a><p class="cta-sub">시·군 이름이 아니라 산맥·강·지형을 묻는 퀴즈예요.</p>
<h2 id="pick">분야를 골라서 풀기</h2>
<p>지리가 처음이면 강과 산·산맥부터 풀어 보세요. 고등학생이라면 기후와 수능형까지 풀면 좋아요.</p>
${cardsTo(path, SC.map(([k, d]) => [`#quiz=${k}`, `${QKIND[k]} ${cnt(k)}문제`, d]))}
<h2 id="try">맛보기 문제</h2>
<p>여기서 먼저 몇 문제 풀어 보세요. <b>정답 보기</b>를 누르면 풀이도 함께 나와요.</p>
<ol class="try">
<li><p class="try-q">${esc(abc.q)} <small>${QKIND[abc.scope]}</small></p>${abcFig}<details class="try-a"><summary>정답 보기</summary><p><b>${L[abc.a]}. ${esc(spots[abc.a].name)}</b> ${esc(abc.explain)} 나머지는 ${spots.map((it, i) => i === abc.a ? "" : `${L[i]} ${esc(it.name)}`).filter(Boolean).join(", ")}입니다.</p></details></li>
${mcHtml}</ol>
<a class="cta" href="${mapHref(path, "quiz=all")}">지도에서 이어서 풀기 →</a>
<h2 id="kinds">문제는 세 가지로 나와요</h2>
<ul>
<li><b>지도에서 찾기</b> (${typ("click")}문제): 이름표가 숨은 지도에서 강·산맥·산·고개·대표 지형 같은 곳을 직접 찾아 눌러요. 어려우면 <b>보기로 풀기(A~E)</b>로 바꿀 수 있어요.</li>
<li><b>보기에서 고르기</b> (${typ("mc")}문제): 넷 가운데 하나를 골라요.</li>
<li><b>수능형</b> (${typ("abc")}문제): 지도에 찍힌 A~E 가운데 설명에 맞는 곳을 골라요.</li>
</ul>
<h2 id="review">틀린 문제는 다시 나와요</h2>
<p>틀린 문제는 <b>오답 노트</b>에 모이고, 다음 날 <b>오늘의 복습</b>에 다시 나와요. 맞힌 문제도 다시 물어요. 맞힐 때마다 다시 나오는 간격이 1일 → 3일 → 7일 → 14일 → 30일로 길어져요. 잊을 때쯤 다시 풀면 오래 기억돼요. 기록은 이 브라우저에만 저장돼서 다른 기기에서는 이어지지 않아요.</p>
<h2 id="read">풀기 전에 읽으면 좋은 글</h2>
${cardsTo(path, [["learn/range/", "우리나라 산맥 지도", "1차 산맥과 2차 산맥"], ["learn/river/", "우리나라 강", "발원지·하구·길이"], ["learn/peak/", "우리나라 높은 산", `산 ${G.peaks.length}곳의 높이 순서`], ["learn/regions.html", "지역 이름의 기준", "영남·호남·관동·관북"], ["learn/landform/", "대표 지형 사례", `하천·해안·화산·동굴 같은 지형 ${G.sites.length}곳`], ["learn/terms.html", "지형 용어 사전", `용어 ${G.terms.length}개의 뜻`], ["learn/blank-map.html", "한국 지리 백지도", "이름을 지운 지도에 이름 쓰기"]])}
</article>`;
    return { path, html: page({ path, title: `${H1} – 지도에서 산맥·강 찾기 | ${NAME}`, ogTitle: `${H1} – 지도에서 산맥·강 찾기`, h1: H1, self: H1, body, mapHash: "quiz=all", ldType: ["WebPage", "LearningResource"],
      ldExtra: { learningResourceType: "퀴즈", about: { "@type": "Thing", name: "한국지리" }, isAccessibleForFree: true },
      desc: `산맥·강·산·지형·기후를 묻는 한국 지리 퀴즈 ${Q.length}문제예요. 지도에서 찾기, 보기에서 고르기, 수능형이 있고, 로그인 없이 무료로 풀 수 있어요.` }) };
  }

  function blankPage() {
    const path = "learn/blank-map.html", H1 = "한국 지리 백지도", S = App.blankSets;
    if (!S) { warn("백지도 페이지: js/blank.js 의 App.blankSets 가 없음"); return null; }
    const sheet = (k, note, first) => {
      const s = SHEET[k], list = s.ids.map(itemOf);
      if (list.some(x => !x)) { warn(`백지도 페이지: ${s.name} 목록에 없는 항목이 있음`); return ""; }
      return `<section class="sheet" id="${k}"><h2>${s.name} 백지도 (${s.ids.length}${s.unit})</h2>
${sheetPic(path, k + "Blank", SHEET_ALT[k][1], `${note} 그림을 누르면 크게 열려요.`, first || "바로")}
<details class="try-a"><summary>정답 보기</summary><ol class="answers">${s.ids.map((id, i) => `<li>${linkTo(path, id, list[i].name)}${k === "peaks" ? ` ${fmt(list[i].h)}m` : ""}</li>`).join("")}</ol></details>
<p class="links"><a class="chip" href="${rel(path, PICS[k + "Map"].f)}">이름이 적힌 ${s.name} 지도</a>${go(path, `blank=${k}`, `3D 지도에서 이름 써 보기 (${S[k].ids.length}${s.unit})`)}</p></section>`;
    };
    for (const k of ["ranges", "rivers", "peaks"]) if (S[k].ids.join() !== SHEET[k].ids.join()) warn("백지도 페이지: 3D 지도 연습(js/blank.js)과 A4 그림의 번호 차례가 다름:", k);
    // 고개·발원지 묶음에 무엇이 몇 곳 들었는지는 자료에서 센다
    const kindOf = k => S.points.ids.map(itemOf).filter(p => p.kind === k);
    if (["pass", "source", "confluence", "reservoir"].reduce((n, k) => n + kindOf(k).length, 0) !== S.points.ids.length) warn("백지도 페이지: 고개·발원지 묶음의 설명을 고쳐야 함(js/blank.js)");
    const pts = `철령·대관령·조령 같은 고개 ${kindOf("pass").length}곳, 강이 시작되는 발원지 ${kindOf("source").length}곳, 두 강이 만나는 곳 ${kindOf("confluence").length}곳, 옛 저수지 ${kindOf("reservoir").length}곳`; // 답이 되는 이름은 적지 않는다
    const o1 = G.ranges.filter(r => r.order === 1).map(r => r.name), top = G.peaks.slice().sort((a, b) => b.h - a.h).filter(p => SHEET.peaks.ids.includes(p.id));
    const body = `<article class="doc blank-doc"><div class="kind">백지도</div><h1>${H1}</h1>
<p class="lead">이름을 지우고 번호만 찍은 우리나라 지도예요. 산맥 ${SHEET.ranges.ids.length}개, 강 ${SHEET.rivers.ids.length}개, 산 ${SHEET.peaks.ids.length}곳이 A4 한 장씩에 들어 있고 이름을 쓰는 칸도 있어서 바로 인쇄해 쓸 수 있어요. 3D 지도에서 이름을 써넣고 채점할 수도 있어요. 모두 무료예요.</p>
<nav class="toc" aria-label="차례">${["ranges", "rivers", "peaks"].map(k => `<a class="chip" href="#${k}">${SHEET[k].name}</a>`).join("")}<a class="chip" href="#points">${S.points.name}</a><a class="chip" href="#print">인쇄하는 법</a><a class="chip" href="#tip">외우는 순서</a></nav>
<p class="noprint">종이에 쓴 답은 그림 아래의 <b>정답 보기</b>로 맞춰 보세요. 3D 지도에서 하는 산맥·강·산 연습도 번호 차례가 같아요.</p>
${sheet("ranges", "진한 갈색 선은 1차 산맥(높고 이어진 산맥), 주황 점선은 2차 산맥(대체로 낮고 끊기는 곳이 많은 산맥)이에요.", true)}
${sheet("rivers", "진한 파란 선에 번호를 찍었어요. 6번과 7번이 만나 8번이 돼요.")}
${sheet("peaks", "번호를 찍은 자리가 산꼭대기예요. 북쪽부터 차례로 번호를 매겼어요.")}
<section class="noprint" id="points"><h2>${S.points.name} 백지도 (${S.points.ids.length}곳)</h2>
<p>${pts}이에요. 서로 가까이 붙은 곳이 있어서 종이보다 3D 지도에서 확대해 가며 푸는 편이 좋아요.</p>
<p class="links">${go(path, "blank=points", `3D 지도에서 ${S.points.name} 이름 써 보기`)}</p></section>
<section class="noprint" id="print"><h2>인쇄하는 법</h2>
<ul>
<li><b>백지도 세 장</b>: 이 페이지를 그대로 인쇄하면 산맥, 강, 산 백지도가 A4 한 장씩 나와요. 정답은 나오지 않아요.</li>
<li><b>한 장만</b>: 인쇄 창에서 쪽 번호를 고르세요. 1쪽이 산맥, 2쪽이 강, 3쪽이 산이에요.</li>
<li><b>문제와 정답지까지</b>: 위의 <b>이름 써 보기</b>로 3D 지도를 연 다음 <b>학습지 인쇄</b>를 누르세요. 번호 지도와 고르기 문제, 정답과 풀이가 함께 나와요. 새 창이 막혔다는 말이 나오면 브라우저에서 팝업을 허용해 주세요.</li>
</ul>
<p>시·도나 시·군 경계만 있는 행정 구역 백지도는 여기에 없어요. 그런 지도는 국토지리정보원 어린이 지도여행의 <a href="https://www.ngii.go.kr/child/content.do?sq=149" rel="noopener">백지도 내려받기</a>에서 받을 수 있어요. 전국 지도와 시·도별 지도가 있고, 이름이 적힌 지도도 함께 있어요.</p></section>
<section class="noprint" id="tip"><h2>외우기 쉬운 순서</h2>
<ul>
<li><b>산맥</b>: 1차 산맥 ${o1.length}개(${o1.map(esc).join("·")})부터 외우세요. 그다음 북동쪽에서 남서쪽으로 비스듬히 뻗은 2차 산맥을 북쪽부터 차례로 붙이면 돼요. <a href="${rel(path, "learn/range/")}">산맥 지도와 표</a></li>
<li><b>강</b>: 흘러드는 바다로 묶어 보세요. 두만강·형산강은 동해, 낙동강·섬진강은 남해로 가고, 압록강·대동강·한강·금강·영산강은 황해로 가요. <a href="${rel(path, "learn/river/")}">강 지도와 표</a></li>
<li><b>산</b>: 높은 순서로 외우면 편해요. 백지도에 나온 산은 ${top.slice(0, 5).map(p => esc(p.name)).join(", ")} 순으로 높아요. <a href="${rel(path, "learn/peak/")}">높이 순서 표</a></li>
</ul>
<p>다 외웠으면 <a href="${rel(path, "learn/quiz.html")}">한국 지리 퀴즈</a>로 확인해 보세요.</p></section>
<p class="src-note noprint">그림의 선은 대략 그린 것(근사)이고, 산맥을 나누는 방법은 책마다 조금씩 달라요. ${PIC_SRC} <a href="${rel(path, "learn/about.html#accuracy")}">자료의 정확도</a></p>
</article>`;
    return { path, html: page({ path, title: `${H1} – 산맥·강·산 무료 인쇄 | ${NAME}`, ogTitle: `${H1} – 산맥·강·산 무료 인쇄`, h1: H1, self: H1, body, mapHash: "blank=ranges", bodyClass: "blank-page", img: PICS.rangesBlank, imgAlt: SHEET_ALT.ranges[1],
      desc: "이름을 지운 우리나라 산맥·강·산 백지도와 정답이에요. A4로 바로 인쇄하거나 3D 지도에서 이름을 써넣고 채점할 수 있어요." }) };
  }

  // ---------- 게시판(궁금한 점과 틀린 곳) ----------
  // 패들렛(Padlet) 담벼락을 끼워 넣는다. 주소는 js/data/accuracy.js 의 GEO.feedback.padlet(보통 주소)·padletEmbed(끼워 넣는 주소).
  // 글과 댓글만 쓰는 곳이라, 패들렛 기본 코드에 있는 카메라·마이크·위치·화면 녹화 권한은 넘기지 않는다(allow 는 복사만).
  // 안내 글은 패들렛 설정(2026-12-25)에 맞춰 썼다: 로그인 없이 쓰기, 콘텐츠 검토 '자동', 작성자 이름 표시 켬, 글·댓글의 촬영·녹음·화면 녹화 끔.
  // 패들렛에서 이 설정을 바꾸면 여기 글도 함께 고친다.
  // 주소가 아직 없으면 '준비 중' 안내만 둔다. 지도 카드·설명 페이지에서 오면 주소 끝 #q=항목 이름 을 js/board.js 가 읽어 안내를 띄운다
  function boardPage() {
    const path = "learn/board.html", F = G.feedback, H1 = "게시판 · 궁금한 점과 틀린 곳";
    const ok = u => typeof u === "string" && /^https:\/\/padlet\.com\/[^\s"'<>]+$/.test(u);
    const embed = ok(F.padletEmbed) ? F.padletEmbed : "", open = ok(F.padlet) ? F.padlet : "";
    const board = embed
      ? `<p class="board-open">글은 게시판 오른쪽 아래의 <b>+ 게시</b>를, 댓글은 글 아래의 <b>댓글 추가</b>를 눌러 쓰세요.</p>${open ? `
<p class="board-open"><a href="${esc(open)}" target="_blank" rel="noopener">패들렛에서 크게 열기<span aria-hidden="true"> ↗</span><span class="sr-only">(새 창)</span></a> · 게시판이 안 보이거나, 글이 안 써지거나, 화면이 좁으면 크게 열어 쓰세요.</p>` : ""}
<div class="padlet-box"><iframe src="${esc(embed)}" title="게시판(패들렛)" allow="clipboard-write" loading="lazy"></iframe></div>
<div class="note-box"><b>알아 두세요</b><ul><li>올린 글이 바로 안 보이면 확인을 기다리는 중일 수 있어요. 다시 올리지 않아도 돼요.</li><li>확인해서 고치면 그 글에 댓글로 알려 드려요.</li><li>방문자가 쓴 글과 댓글은 틀릴 수 있어요. 교과서나 공식 자료로 한 번 더 확인하세요.</li><li>이 페이지를 떠나면 내가 쓴 글을 고치거나 지우지 못할 수 있어요. 지워야 할 글이 있으면 그 글에 ‘지워 주세요’라고만 댓글을 달아 주세요. 까닭이나 개인정보는 다시 쓰지 마세요.</li><li>급하면 글 오른쪽 위 점 세 개 단추의 ‘게시물 신고’로 패들렛에 바로 알릴 수도 있어요.</li></ul></div>`
      : `<p class="board-msg">게시판을 준비하고 있어요. 조금만 기다려 주세요.</p>`;
    const body = `<article class="doc"><div class="kind">안내</div><h1>${H1}</h1>
<p class="lead">우리나라 지리에서 궁금한 점, 지도와 설명에서 틀리거나 헷갈리는 곳, 바뀐 자료를 여기에 남겨 주세요. 가입하지 않아도 쓸 수 있고, 다른 사람 글에 댓글을 달아 함께 이야기할 수도 있어요.</p>
<div id="board-q" class="board-q" hidden></div>
<div class="note-box"><b>쓰기 전에</b><ul><li>올린 글과 댓글은 누구나 볼 수 있어요. 이름·학교·연락처 같은 개인정보는 적지 말고, 얼굴이나 이름·학교가 보이는 사진·영상도 올리지 마세요.</li><li>패들렛이나 패들렛 앱에 로그인되어 있으면 글과 댓글에 계정 이름이 보일 수 있어요. 로그아웃하고 쓰세요.</li><li>틀린 곳을 알려 줄 때는 어느 항목(또는 페이지)인지, 맞는 내용이 무엇인지 적어 주세요. 교과서 쪽수나 공식 자료 주소 같은 근거가 있으면 더 빨리 고칠 수 있어요.</li><li>욕설이나 장난 글은 지워요. 만 14세 미만이면 보호자나 선생님과 함께 써 주세요.</li></ul></div>
<h2 id="posts">글쓰기 · 올라온 글</h2>
${board}
<p class="src-note">이 게시판은 미국 회사 패들렛(Padlet)의 서비스를 끼워 넣은 것이에요. 글을 쓰지 않아도 이 페이지를 열면 IP 주소와 브라우저 정보가 패들렛에 전해지고, 쓴 글은 패들렛에 저장돼요. 자세한 내용은 <a href="https://legal.padlet.com/privacy">패들렛 개인정보 처리방침(영어)</a>에 있어요. · 만든 사람: ${esc(F.author)}</p></article>`;
    return { path, html: page({ path, title: `${H1} | ${NAME}`, ogTitle: H1, desc: "우리나라 지리에서 궁금한 점을 묻고, 지도와 설명에서 틀린 곳이나 바뀐 자료를 알려 주고, 댓글로 함께 이야기하는 게시판입니다. 가입하지 않아도 글을 쓸 수 있습니다.", h1: H1, self: "게시판", ldType: "WebPage", body, scripts: ["js/board.js"] }) };
  }

  // ---------- 강·산·산맥 한눈에 보기 ----------
  // 사람들이 많이 찾는 말: '우리나라 강 길이 순위', '우리나라 높은 산 순위', '우리나라 산맥 지도'
  const accBadge = k => `<span class="acc-badge acc-${k}" title="${esc(G.accLevels[k].desc)}">${esc(G.accLevels[k].name)}</span>`;
  const accBox = (from, rows) => `<div class="acc"><div class="acc-head">이 자료의 정확도</div>${rows.map(([k, b, t]) => `<div class="acc-row">${accBadge(k)}<b>${esc(b)}</b> ${esc(t)}</div>`).join("")}<a class="acc-more" href="${rel(from, "learn/about.html#sources")}">자료 출처·정확도 전체 보기</a></div>`;
  const accRows = (type, it) => (G.accuracyOf(type, it).rows || []);
  const toStatic = t => t.replace("정확한 물길은 '공식 하천망'을 켜서 보세요.", "정확한 물길은 3D 지도에서 '공식 하천망'을 켜서 보세요.");
  const itemList = (list, name) => ({ "@type": "ItemList", name, numberOfItems: list.length, itemListElement: list.map(([id, n], i) => ({ "@type": "ListItem", position: i + 1, name: n, url: SITE + pathOf(id) })) });
  const paren = s => { const m = /\((.*)\)\s*$/.exec(s || ""); return m ? m[1] : ""; };
  const litKm = r => { const m = /약\s*([\d,.]+)\s*km/.exec((r.facts || {})["길이"] || ""); return m ? +m[1].replace(/,/g, "") : null; };
  // 남한 강은 하천일람 유로연장(공식 자료), 나머지는 교과서·문헌값 (지도 앱 설명 카드와 같은 기준)
  const riverLen = r => { const off = (G.official || {})[r.id]; return off ? { km: off.len, lvl: "official", lit: litKm(r) } : litKm(r) != null ? { km: litKm(r), lvl: "literature" } : null; };

  function riversHub() {
    const path = "learn/river/index.html";
    const L = r => riverLen(r) || {};
    const mains = G.rivers.filter(r => r.kind === "main").sort((a, b) => (L(b).km || 0) - (L(a).km || 0));
    const subs = G.rivers.filter(r => r.kind !== "main");
    const southTop = mains.find(r => L(r).lvl === "official");
    const sure = mains.length > 1 && mains[0].id === "amnok" && mains[1].id === "duman" && southTop && southTop.id === "nakdong";
    if (!sure) warn("강 길이 순서가 데이터와 달라졌습니다. 강 한눈에 보기의 첫 문장을 확인하세요.");
    const lenCell = r => {
      const l = riverLen(r); if (!l) return "–";
      const v = l.lvl === "official" ? `${fmtD(l.km)}km` : esc(((r.facts || {})["길이"] || "").replace(/\s*\(.*\)\s*$/, ""));
      return `<span class="nw">${v}</span> ${accBadge(l.lvl)}`;
    };
    const noteCell = r => {
      const l = riverLen(r), s = (r.facts || {})["길이"] || ""; if (!l) return "";
      if (l.lvl === "official" && l.lit != null && Math.abs(l.lit - l.km) >= 1) return esc(`교과서·문헌: ${s}`);
      return esc(paren(s));
    };
    const name = r => `<th scope="row" class="nw"><a href="${rel(path, pathOf(r.id))}"><b>${esc(r.name)}</b></a></th>`;
    const mainRows = mains.map(r => { const f = r.facts || {}, sea = r.sea || f["흘러드는 바다"] || "";
      return `<tr>${name(r)}<td>${lenCell(r)}</td><td>${esc(f["발원지"] || "–")}</td><td>${f["하구"] ? `${esc(f["하구"])}<small>→ ${esc(sea)}</small>` : esc(sea || "–")}</td><td>${noteCell(r)}</td></tr>`; }).join("");
    const subRows = subs.map(r => { const f = r.facts || {};
      return `<tr>${name(r)}<td>${lenCell(r)}</td><td>${esc(f["발원지"] || "–")}</td><td>${esc(f["끝"] || "–")}</td><td>${noteCell(r)}</td></tr>`; }).join("");
    const shapes = mains.concat(subs).map(r => ({ k: "line", c: r.c, color: r.kind === "main" ? "#1b6fb0" : "#4f93c9", w: r.kind === "main" ? 2.6 : 1.7, label: r.name, lc: r.label, ls: r.kind === "main" ? 0.8 : 0.64, lcolor: "#0d3f6a" }));
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, maxH: 780, declutter: true, alt: "주요 강과 물줄기 지도", caption: `주요 강과 물줄기 ${G.rivers.length}개(이름이 겹치는 곳은 이름을 줄였습니다).` });
    const hanRow = accRows("river", G.rivers.find(r => G.official && G.official[r.id]) || {}), norRow = accRows("river", G.rivers.find(r => r.id === "amnok") || {});
    // 하천일람 연도는 강마다 다를 수 있다(가장 최근 일람년도 값): 가장 많이 쓴 해와 다른 강을 함께 적는다
    const offs = G.rivers.filter(r => (G.official || {})[r.id]);
    const yc = {}; offs.forEach(r => { const y = G.official[r.id].year; yc[y] = (yc[y] || 0) + 1; });
    const y0 = +Object.entries(yc).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    const odd = {}; offs.filter(r => G.official[r.id].year !== y0).forEach(r => (odd[G.official[r.id].year] = odd[G.official[r.id].year] || []).push(r.name));
    const oddTxt = Object.entries(odd).map(([y, ns]) => `, ${ns.join("·")}${josa(ns[ns.length - 1], "은", "는")} ${y}년`).join("");
    const acc = accBox(path, [["approx", "물줄기 선", toStatic(hanRow[0][2])], ["official", "남한 강의 길이", `기후에너지환경부 하천일람(${y0}년${oddTxt}) 값입니다. 길이는 유로연장입니다.`], ["literature", "북한·국경 강의 길이", (norRow[1] || [])[2]], ["literature", "발원지·하구", "교과서·백과사전에 실린 설명입니다."]]);
    const t2 = G.tours.find(t => t.id === "t2");
    const body = `<article class="doc"><div class="kind">강</div><h1>우리나라 주요 강 – 길이·발원지·하구</h1>
<p class="lead">${sure ? `한반도에서 가장 긴 강은 <b>${esc(mains[0].name)}</b>, 두 번째는 <b>${esc(mains[1].name)}</b>이고, 남한에서 가장 긴 강은 <b>${esc(southTop.name)}</b>입니다. ` : ""}주요 강과 물줄기 ${G.rivers.length}개가 어디서 시작해 어디로 흘러가는지, 길이는 얼마인지 지도와 표로 정리했습니다.</p>
${fig}<a class="cta" href="${mapHref(path)}">3D 지도에서 강 따라가 보기 →</a><p class="cta-sub">강을 누르면 발원지·하구와 이름이 바뀌는 곳이 나와요.</p>
<h2 id="main">바다로 흘러드는 강 (긴 순서)</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>강</th><th>길이</th><th>발원지</th><th>하구 → 바다</th><th>참고</th></tr></thead><tbody>${mainRows}</tbody></table></div>
<p class="src-note">길이는 자료와 재는 방법(어느 물줄기를 발원지로 볼지, 하구를 어디로 볼지)에 따라 다릅니다. 그래서 길이가 비슷한 강끼리는 자료에 따라 순서가 바뀔 수 있습니다.</p>
<h2 id="branch">큰 강으로 합쳐지는 물줄기</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>강</th><th>길이</th><th>발원지</th><th>끝 (합류하는 곳)</th><th>참고</th></tr></thead><tbody>${subRows}</tbody></table></div>
${sheetPair(path, "rivers")}
${acc}
<h2>더 알아보기</h2>
<ul><li><a href="${rel(path, "learn/basins.html")}">강의 유역과 분수계</a>: 유역 면적 비교</li>${t2 ? `<li><a href="${rel(path, "learn/tour/t2.html")}">주제 투어: ${esc(t2.title)}</a></li>` : ""}<li><a href="${rel(path, pathOf("t-source"))}">발원지</a>와 <a href="${rel(path, pathOf("t-confl"))}">합류점</a>의 뜻</li></ul></article>`;
    return { path, html: page({ path, title: `우리나라 강 길이 순서와 지도 – 주요 강 발원지·하구 한눈에 | ${NAME}`, ogTitle: "우리나라 강 길이 순서와 지도", h1: "우리나라 주요 강 – 길이·발원지·하구", self: "강", body, img: PICS.riversMap, imgAlt: SHEET_ALT.rivers[0],
      desc: cut(`${sure ? `한반도에서 가장 긴 강은 ${mains[0].name}, 남한에서 가장 긴 강은 ${southTop.name}입니다. ` : ""}한강·낙동강·금강·섬진강·영산강 등 주요 강 ${G.rivers.length}개의 길이(하천일람 유로연장·문헌값), 발원지, 하구를 지도와 표로 정리했습니다.`, 155),
      ldExtra: { mainEntity: itemList(mains.map(r => [r.id, r.name]), "바다로 흘러드는 주요 강(긴 순서)") } }) };
  }

  function peaksHub() {
    const path = "learn/peak/index.html";
    const lv = p => (accRows("peak", p)[0] || [])[1] || "literature";
    const peaks = G.peaks.slice().sort((a, b) => b.h - a.h);
    const south = peaks.filter(p => lv(p) === "official");
    const sure = peaks[0].id === "baekdu" && south.slice(0, 3).map(p => p.id).join() === "halla,jiri,seorak";
    if (!sure) warn("산 높이 순서가 데이터와 달라졌습니다. 산 한눈에 보기의 첫 문장을 확인하세요.");
    // 정확도 설명 중 산마다 덧붙인 말(예: 지리산 1,916.77m)만 '참고'에 보인다
    const plainOf = lvl => { const p = G.peaks.find(q => lv(q) === lvl && !q.hNote && !q.hSrc && q.id !== "baekdu"); return p ? accRows("peak", p)[0][2] : ""; };
    // 덧붙인 말이 없으면 빈칸, 산마다 출처 문장을 따로 쓴 산(hSrc, 예: 북한산)은 그 문장
    const noteOf = p => { const t = (accRows("peak", p)[0] || [])[2] || "", s = plainOf(lv(p)); return s && t.startsWith(s) ? t.slice(s.length).trim() : p.hSrc || ""; };
    const rows = peaks.map((p, i) => { const rg = p.range && itemOf(p.range);
      return `<tr><td>${i + 1}</td><th scope="row" class="nw"><a href="${rel(path, pathOf(p.id))}"><b>${esc(p.name)}</b></a></th><td><span class="nw">${fmt(p.h)}m</span> ${accBadge(lv(p))}</td><td class="nw">${rg ? `<a href="${rel(path, pathOf(rg.id))}">${esc(rg.name)}</a>` : "–"}</td><td>${esc(noteOf(p))}</td></tr>`; }).join("");
    const shapes = G.ranges.map(r => ({ k: "line", c: r.c, color: RCOL[r.order], w: 1.4, ctx: true })).concat(peaks.map(p => ({ k: "pt", c: p.c, color: "#2a2320", r: 0.2, label: p.name, ls: 0.68, lcolor: "#2a2320" })));
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, maxH: 780, declutter: true, alt: "주요 산 위치와 산맥 지도", caption: `점은 주요 산 ${peaks.length}곳이고, 이름이 겹치는 곳은 높은 산 이름만 적었습니다. 선은 산맥.` });
    const sp = south.find(p => !p.hNote && !p.hSrc), np = peaks.find(p => lv(p) === "literature" && p.id !== "baekdu");
    const pos = accRows("peak", sp)[1]; // 정상 위치(정확도 수준은 accuracyOf 를 따른다)
    // 공식 값 대신 흔히 쓰는 값을 쓴 산(hSrc, 예: 북한산)은 문헌값으로 따로 적는다
    const hs = peaks.filter(p => p.hSrc && lv(p) === "literature");
    const acc = accBox(path, [["official", `남한 산의 높이${hs.length ? `(${hs.map(p => p.name).join("·")} 제외)` : ""}`, accRows("peak", sp)[0][2]], ["literature", "백두산·북한 지역 산의 높이", accRows("peak", np)[0][2]]]
      .concat(hs.map(p => ["literature", `${p.name}의 높이`, p.hSrc]), pos ? [[pos[1], "정상 위치", pos[2]]] : []));
    const top = p => `<b>${esc(p.name)}(${fmt(p.h)}m)</b>`;
    const body = `<article class="doc"><div class="kind">산</div><h1>우리나라 높은 산 – 주요 산 ${peaks.length}곳 높이 순서</h1>
<p class="lead">${sure ? `한반도에서 가장 높은 산은 ${top(peaks[0])}이고, 남한에서는 ${top(south[0])}·${top(south[1])}·${top(south[2])} 순으로 높습니다. ` : ""}교과서와 시험에 자주 나오는 주요 산 ${peaks.length}곳을 높은 순서로 정리했습니다.</p>
${fig}<a class="cta" href="${mapHref(path)}">3D 지도에서 산 높이 비교해 보기 →</a><p class="cta-sub">화면 설정에서 산 높이를 키우면 높고 낮음이 더 잘 보여요.</p>
<h2 id="list">주요 산 높이 순서</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>순서</th><th>산</th><th>높이</th><th>산맥</th><th>참고</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note-box">이 표는 이 사이트에 실린 주요 산 ${peaks.length}곳만 높은 순서로 늘어놓은 것이라, 우리나라 모든 산의 높이 순위는 아닙니다. 특히 북한 북부(백두산 주변과 함경산맥·마천령산맥·낭림산맥 일대)에는 이 표에 없는 2,000m가 넘는 산이 여럿 더 있습니다(예: 낭림산맥의 최고봉 와갈봉 약 2,260m).</p>
${sheetPair(path, "peaks")}
${acc}
<h2>더 알아보기</h2>
<ul><li><a href="${rel(path, "learn/range/")}">우리나라 산맥 지도와 종류</a></li><li><a href="${rel(path, "learn/parks.html")}">국립공원 24곳</a></li><li><a href="${rel(path, pathOf("t-dgsj"))}">동고서저</a>: 동쪽이 높고 서쪽이 낮은 까닭</li></ul></article>`;
    return { path, html: page({ path, title: `우리나라 높은 산 높이 순서 – 백두산·한라산·지리산 등 주요 산 ${peaks.length}곳 | ${NAME}`, ogTitle: "우리나라 높은 산 높이 순서", h1: `우리나라 높은 산 – 주요 산 ${peaks.length}곳 높이 순서`, self: "산", body, img: PICS.peaksMap, imgAlt: SHEET_ALT.peaks[0],
      desc: cut(`${sure ? `한반도에서 가장 높은 산은 백두산(${fmt(peaks[0].h)}m), 남한에서는 한라산(${fmt(south[0].h)}m)·지리산(${fmt(south[1].h)}m)·설악산(${fmt(south[2].h)}m) 순입니다. ` : ""}주요 산 ${peaks.length}곳의 높이와 산맥을 표로 정리하고 높이 자료의 출처를 함께 적었습니다.`, 155),
      ldExtra: { mainEntity: itemList(peaks.map(p => [p.id, `${p.name} ${fmt(p.h)}m`]), "주요 산 높이 순서") } }) };
  }

  function rangesHub() {
    const path = "learn/range/index.html";
    const ordered = G.ranges.slice().sort((a, b) => a.order - b.order);
    const n1 = ordered.filter(r => r.order === 1).length, n2 = ordered.length - n1;
    const shapes = ordered.map(r => ({ k: "line", c: r.c, color: RCOL[r.order], w: r.order === 1 ? 3.4 : 2.6, label: r.name, lc: r.label, ls: r.order === 1 ? 0.74 : 0.64, lcolor: r.order === 1 ? "#5e1d0d" : "#7a4a17" }));
    const fig = svgMap(path, shapes, { minW: 1, noCities: true, maxH: 780, declutter: true, alt: "1차·2차 산맥 지도", caption: "1차 산맥(진한 갈색, 굵은 선)과 2차 산맥(주황)." });
    const rows = ordered.map(r => { const ps = G.peaks.filter(p => p.range === r.id).sort((a, b) => b.h - a.h);
      return `<tr><th scope="row" class="nw"><a href="${rel(path, pathOf(r.id))}"><b>${esc(r.name)}</b></a></th><td class="nw">${r.order}차 산맥</td><td>${esc(text(r.desc))}</td><td>${ps.map(p => `<a href="${rel(path, pathOf(p.id))}">${esc(p.name)}</a> <span class="nw">${fmt(p.h)}m</span>`).join(", ") || "–"}</td></tr>`; }).join("");
    const term = id => (G.terms || []).find(t => t.id === id) || {};
    const acc = accBox(path, accRows("range", G.ranges[0]).map(([b, k, t]) => [k, b, t])); // accuracyOf 행: [무엇, 정확도, 설명]
    const t4 = G.tours.find(t => t.id === "t4"), t1 = G.tours.find(t => t.id === "t1");
    const body = `<article class="doc"><div class="kind">산맥 · 산줄기</div><h1>우리나라 산맥 지도와 종류</h1>
<p class="lead">한반도의 산맥은 생긴 방식에 따라 <b>1차 산맥</b>(${n1}개)과 <b>2차 산맥</b>(${n2}개)으로 나눕니다. 산맥 ${ordered.length}개의 위치를 지도로 보고, 산맥마다 어떤 산이 있는지 표로 정리했습니다.</p>
${fig}<a class="cta" href="${mapHref(path)}">3D 지도에서 산맥 보기 →</a><p class="cta-sub">지형을 기울이면 1차 산맥이 높고 이어진 모습이 보여요.</p>
<h2 id="kinds">1차 산맥과 2차 산맥</h2>
<p><b><a href="${rel(path, pathOf("t-range1"))}">1차 산맥</a></b>: ${esc(term("t-range1").def || "")}</p>
<p><b><a href="${rel(path, pathOf("t-range2"))}">2차 산맥</a></b>: ${esc(term("t-range2").def || "")}</p>
<h2 id="list">산맥 한눈에 보기</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>산맥</th><th>구분</th><th>위치와 특징</th><th>주요 산</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="src-note">주요 산은 이 사이트에 실린 산만 적었습니다.</p>
${sheetPair(path, "ranges")}
${acc}
<h2 id="baekdu">산맥과 백두대간은 어떻게 다를까</h2>
<p>${esc(term("t-baekdu").def || "")} 산맥은 땅속 지질 구조를 기준으로 나눈 것이고, 백두대간은 <a href="${rel(path, pathOf("t-sanja"))}">산자분수령</a>처럼 물이 갈라지는 능선을 따라 이은 것입니다.</p>
<ul><li><a href="${rel(path, pathOf(G.baekdu.id))}">백두대간 자세히 보기</a></li>${t1 ? `<li><a href="${rel(path, "learn/tour/t1.html")}">주제 투어: ${esc(t1.title)}</a></li>` : ""}${t4 ? `<li><a href="${rel(path, "learn/tour/t4.html")}">주제 투어: ${esc(t4.title)}</a></li>` : ""}<li><a href="${rel(path, "learn/peak/")}">우리나라 높은 산 높이 순서</a></li></ul></article>`;
    return { path, html: page({ path, title: `우리나라 산맥 지도 – 1차 산맥·2차 산맥 종류와 위치 | ${NAME}`, ogTitle: "우리나라 산맥 지도 – 1차 산맥·2차 산맥", h1: "우리나라 산맥 지도와 종류", self: "산맥", body, img: PICS.rangesMap, imgAlt: SHEET_ALT.ranges[0],
      desc: `태백산맥·함경산맥·소백산맥 같은 1차 산맥 ${n1}개와 광주산맥·차령산맥·노령산맥 같은 2차 산맥 ${n2}개의 위치를 지도로 보고, 산맥마다 주요 산을 표로 정리했습니다. 산맥과 백두대간의 차이도 함께 설명합니다.`,
      ldExtra: { mainEntity: itemList(ordered.map(r => [r.id, r.name]), "한반도의 산맥") } }) };
  }

  // ---------- 고개·발원지·합류점 한눈에 보기 ('대관령 높이', '죽령 위치', '영동 영서 기준', '한강 발원지') ----------
  function pointsHub() {
    const path = "learn/point/index.html";
    const by = k => G.points.filter(p => p.kind === k);
    const passes = by("pass"), sources = by("source"), confls = by("confluence"), resv = by("reservoir");
    const link = (id, n) => `<a href="${rel(path, pathOf(id))}">${esc(n)}</a>`;
    const nm = p => `<th scope="row" class="nw"><a href="${rel(path, pathOf(p.id))}"><b>${esc(p.name)}</b></a></th>`;
    // 지역 이름이 '관동 · 영서'처럼 두 겹이면 이 고개가 기준인 쪽만 적는다(철령 → 관동, 대관령 → 영서·영동). 같은 이름은 한 번만
    const regs = p => { const out = [];
      G.regions.filter(r => (r.basis || []).includes(p.id)).forEach(r => { const ps = r.name.split("·").map(s => s.trim());
        const n = ps.length < 2 ? r.name : p.id === "cheollyeong" ? ps[0] : ps[ps.length - 1];
        if (!out.some(o => o[1] === n)) out.push([r.id, n]); });
      return out.map(([id, n]) => link(id, n)).join(" · ") || "–"; };
    const rivs = (key, p) => { const rs = riversWhere(key, p.name); return rs.length ? rs.map(r => link(r.id, r.name)).join(" · ") : esc((p.exam || [])[0] || "–"); };
    const table = (heads, rows) => `<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
    const passT = table(["고개", "높이", "위치와 특징", "기준이 된 지역 이름"], passes.map(p => `<tr>${nm(p)}<td class="nw">${p.h ? fmt(p.h) + "m" : "–"}</td><td>${esc(text(p.desc))}</td><td>${regs(p)}</td></tr>`));
    const srcT = table(["발원지", "어느 강의 발원지", "설명"], sources.map(p => `<tr>${nm(p)}<td>${rivs("발원지", p)}</td><td>${esc(text(p.desc))}</td></tr>`));
    const cfT = table(["합류점", "만나는 물줄기", "설명"], confls.map(p => `<tr>${nm(p)}<td class="nw">${esc((p.exam || [])[0] || "–")}</td><td>${esc(text(p.desc))}</td></tr>`));
    // 저수지를 기준으로 보는 지역 이름은 여러 설이 있으므로 지역 데이터의 풀이(예: '의림지 또는 호강의 서쪽')를 그대로 함께 적는다
    const regsRule = p => G.regions.filter(r => (r.basis || []).includes(p.id)).map(r => `${link(r.id, r.name)}<small>${esc(r.rule || "")}</small>`).join("") || "–";
    const rvT = table(["저수지", "지역 이름과 그 풀이", "설명"], resv.map(p => `<tr>${nm(p)}<td>${regsRule(p)}</td><td>${esc(text(p.desc))}</td></tr>`));
    // 첫 문단에 쓰는 지역 이름 풀이와 '합류 뒤 이름이 바뀐다'는 말이 데이터와 맞는지 확인
    const RG = id => G.regions.find(r => r.id === id) || {};
    const ruleOk = /조령/.test(RG("yeongnam").rule || "") && /죽령/.test(RG("yeongnam").rule || "") && /의림지/.test(RG("hoseo").rule || "") && /호강/.test(RG("hoseo").rule || "") && /벽골제/.test(RG("honam").rule || "") && /호강/.test(RG("honam").rule || "") && G.regions.some(r => /철령관의 동쪽/.test(r.rule || ""));
    const renamed = confls.length > 0 && confls.every(p => /→/.test((p.exam || [])[0] || ""));
    if (!ruleOk) warn("고개 한눈에 보기 첫 문단의 지역 이름 풀이가 지역 데이터와 다릅니다.");
    const shapes = G.ranges.map(r => ({ k: "line", c: r.c, color: RCOL[r.order], w: 1.2, ctx: true }))
      .concat(G.rivers.filter(r => r.kind !== "trib").map(r => ({ k: "line", c: r.c, color: "#7fb0d8", w: 1.4, ctx: true })))
      .concat(G.points.map(p => ({ k: "pt", c: p.c, color: PCOL[p.kind], r: 0.26, label: plain(p.name), ls: 0.7, lcolor: PCOL[p.kind] })));
    const fig = svgMap(path, shapes, { minW: 0.55, maxH: 700, declutter: true, alt: "고개·발원지·합류점·저수지 위치 지도", caption: "고개(빨강), 발원지·합류점(파랑), 저수지(초록). 이름이 겹치는 곳은 앞의 이름만 적었습니다." });
    const hp = passes.find(p => p.h);
    const acc = accBox(path, [["approx", "위치", accRows("point", passes[0])[0][2]], hp && accRows("point", hp)[1] ? ["literature", "고개 높이", accRows("point", hp)[1][2]] : null,
      ["literature", "발원지·이름의 유래", "교과서·백과사전에 실린 설명입니다. 지역 이름의 유래처럼 여러 설이 있는 것은 '설'이라고 적었습니다."]].filter(Boolean));
    const body = `<article class="doc"><div class="kind">고개 · 발원지 · 합류점</div><h1>고개·발원지·합류점 – 지역과 강 이름의 기준이 된 곳</h1>
<p class="lead">고개와 저수지 가운데 여럿은 <b>지역 이름의 기준</b>이 되었습니다.${ruleOk ? " 영남은 조령·죽령의 남쪽이라는 뜻이고, 관북·관서·관동은 교과서에서 철령관을 기준으로 설명합니다(고려 때 관내도를 기준으로 보는 설도 있습니다). 호서·호남은 의림지·벽골제를 기준으로 보는 설과 금강(호강)을 기준으로 보는 설이 있습니다." : ""} <b>발원지</b>는 강이 시작하는 곳, <b>합류점</b>은 두 물줄기가 만나는 곳입니다${renamed ? "(여기 실은 합류점은 모두 만난 뒤 강 이름이 바뀝니다)" : ""}. 고개 ${passes.length}곳, 발원지 ${sources.length}곳, 합류점 ${confls.length}곳, 저수지 ${resv.length}곳을 지도와 표로 정리했습니다.</p>
${fig}<a class="cta" href="${mapHref(path, "s=daegwallyeong")}">3D 지도에서 고개와 발원지 보기 →</a><p class="cta-sub">고개를 누르면 그곳으로 날아가 설명 카드가 열려요. 지도를 기울이면 고개 양쪽의 높낮이를 입체로 볼 수 있어요.</p>
<h2 id="pass">고개</h2>${passT}
<h2 id="source">발원지</h2>${srcT}
<h2 id="confluence">합류점</h2>${cfT}
<h2 id="reservoir">저수지</h2>${rvT}
${acc}
<h2>더 알아보기</h2>
<ul><li><a href="${rel(path, "learn/regions.html")}">지역 이름의 기준</a>: 관북·관서·관동·호서·호남·영남</li>${(t => t ? `<li><a href="${rel(path, "learn/tour/t3.html")}">주제 투어: ${esc(t.title)}</a></li>` : "")(G.tours.find(t => t.id === "t3"))}<li><a href="${rel(path, "learn/river/")}">우리나라 강 길이 순서와 지도</a></li><li><a href="${rel(path, pathOf("t-source"))}">발원지</a>와 <a href="${rel(path, pathOf("t-confl"))}">합류점</a>의 뜻</li></ul></article>`;
    const top3 = ["daegwallyeong", "jukryeong", "joryeong"].map(itemOf).filter(Boolean).map(p => plain(p.name));
    return { path, html: page({ path, title: `우리나라 주요 고개 높이와 위치 – ${top3.join("·")}, 강의 발원지와 합류점 | ${NAME}`, ogTitle: "우리나라 주요 고개 높이와 위치", h1: "고개·발원지·합류점 – 지역과 강 이름의 기준이 된 곳", self: "고개·발원지", body, mapHash: "s=daegwallyeong",
      desc: cut(`${passes.filter(p => p.h).map(p => `${plain(p.name)}(${fmt(p.h)}m)`).join("·")} 같은 고개의 높이와 위치, 어느 지역 이름의 기준이 되었는지와 ${sources.map(p => p.name).join("·")} 같은 발원지, ${confls[0] ? confls[0].name + " 같은 " : ""}합류점을 지도와 표로 정리했습니다.`, 155),
      ldExtra: { mainEntity: itemList(passes.map(p => [p.id, `${plain(p.name)}${p.h ? " " + fmt(p.h) + "m" : ""}`]), "주요 고개") } }) };
  }

  // ---------- 대표 지형 사례 한눈에 보기 ('{지형} 위치', '{지형} 뜻·형성 과정') ----------
  function landformsHub() {
    const path = "learn/landform/index.html";
    const groups = Object.entries(G.siteCats).map(([k, c]) => [k, c, G.sites.filter(s => s.cat === k)]).filter(g => g[2].length);
    const termOf = s => (G.terms || []).find(t => t.name === s.type || (t.alias || []).concat(t.kw || []).includes(s.type));
    const typeCell = s => { const t = termOf(s); return t ? `<a href="${rel(path, pathOf(t.id))}">${esc(s.type)}</a>` : esc(s.type); };
    const tables = groups.map(([k, c, list]) => `<h2 id="${k}">${esc(c.name)}</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>지형</th><th>사례 장소</th><th>위치</th><th>한 줄 설명</th></tr></thead><tbody>${list.map(s => `<tr><td>${typeCell(s)}</td><th scope="row"><a href="${rel(path, pathOf(s.id))}"><b>${esc(s.name)}</b></a></th><td>${esc(s.place)}</td><td>${esc(text(s.desc))}</td></tr>`).join("")}</tbody></table></div>`).join("");
    const shapes = G.sites.map(s => ({ k: "pt", c: s.c, color: tc((G.siteCats[s.cat] || {}).color || "#b0402a"), r: 0.26, label: s.type.split(/\s*·\s*/)[0], ls: 0.66, lcolor: tc((G.siteCats[s.cat] || {}).color) }));
    const fig = svgMap(path, shapes, { maxH: 780, declutter: true, alt: `지형 사례 ${G.sites.length}곳 위치 지도`, caption: `지형 사례 ${G.sites.length}곳. 점의 색은 지형 종류이고, 이름이 겹치는 곳은 앞의 이름만 적었습니다.` });
    // 범례: 색 점은 읽지 않게(aria-hidden), 항목은 줄바꿈 때 쪼개지지 않게
    const legend = `<p class="src-note map-legend">${groups.map(([, c]) => `<span class="lg"><span aria-hidden="true" style="color:${tc(c.color)}">●</span> ${esc(c.name)}</span>`).join(" ")}</p>`;
    // 설명 문장에 쓴 예가 데이터와 맞는지 확인
    const CHECK = [["s-hanbando", "감입 곡류"], ["s-gyeongpo", "석호"], ["s-hwajinpo", "석호"], ["s-cheorwon", "용암대지"], ["s-gosu", "석회동굴"], ["s-jeongdongjin", "해안 단구"]];
    const sure = CHECK.every(([id, t]) => itemOf(id) && itemOf(id).type === t) && G.siteCats.karst;
    if (!sure) warn("지형 사례 한눈에 보기의 제목·설명에 쓴 예가 데이터와 다릅니다.");
    const acc = accBox(path, accRows("site", G.sites[0]).map(([b, k, t]) => [k, b, t]).concat([["literature", "지형 설명", "교과서·백과사전의 일반적인 설명입니다."]]));
    const t5 = G.tours.find(t => t.id === "t5"), t7 = G.tours.find(t => t.id === "t7");
    const body = `<article class="doc"><div class="kind">대표 지형</div><h1>대표 지형 사례 – 어디에 있을까</h1>
<p class="lead">교과서와 시험에 자주 나오는 지형을 실제 장소 ${G.sites.length}곳으로 정리했습니다. ${groups.map(([, c, l]) => `${esc(c.name)} ${l.length}곳`).join(", ")}이 어디에 있는지 지도로 보고, 장소 이름을 누르면 만들어진 과정과 시험 포인트를 볼 수 있습니다.</p>
${fig}${legend}<a class="cta" href="${mapHref(path, "s=s-hanbando")}">3D 지도에서 지형 사례 보기 →</a><p class="cta-sub">지도를 기울이면 침식 분지나 화산처럼 큰 지형의 높낮이를 입체로 볼 수 있어요.</p>
${tables}
${acc}
<h2>더 알아보기</h2>
<ul><li><a href="${rel(path, "learn/terms.html")}">한국지리 지형 용어 사전</a></li>${t5 ? `<li><a href="${rel(path, "learn/tour/t5.html")}">주제 투어: ${esc(t5.title)}</a></li>` : ""}${t7 ? `<li><a href="${rel(path, "learn/tour/t7.html")}">주제 투어: ${esc(t7.title)}</a></li>` : ""}<li><a href="${rel(path, "learn/parks.html")}">국립공원 24곳</a></li></ul></article>`;
    return { path, html: page({ path, title: `대표 지형 사례 위치 – ${sure ? "감입 곡류·석호·용암대지·카르스트 지형" : "하천·해안·화산 지형"} 지도 | ${NAME}`, ogTitle: "대표 지형 사례 위치", h1: "대표 지형 사례 – 어디에 있을까", self: "지형 사례", body, mapHash: "s=s-hanbando",
      desc: sure ? `감입 곡류(영월 한반도 지형), 석호(경포호·화진포), 용암대지(철원), 석회동굴(단양 고수동굴), 해안 단구(정동진)처럼 교과서와 시험에 자주 나오는 대표 지형 ${G.sites.length}곳의 위치와 특징을 지도와 표로 정리했습니다.`
        : `교과서와 시험에 자주 나오는 대표 지형 ${G.sites.length}곳의 위치와 특징을 지도와 표로 정리했습니다.`,
      ldExtra: { mainEntity: itemList(G.sites.map(s => [s.id, `${s.type} – ${s.name}`]), "대표 지형 사례") } }) };
  }

  // ---------- 우리 영역 한눈에 보기 ('우리나라 영해 범위', '영해 EEZ 차이', '우리나라 영토 4극') ----------
  function territoryHub() {
    const path = "learn/territory/index.html";
    const Z = id => itemOf(id);
    const ladder = ["sea-inner", "sea-ts12", "sea-cz24", "sea-eez", "sea-air"].map(Z).filter(Boolean);
    const more = ["sea-baseline", "sea-strait", "sea-dokdo12", "sea-joint"].map(Z).filter(Boolean);
    const ENDS = [["ex-east", "동쪽 끝"], ["ex-west", "서쪽 끝"], ["ex-south", "남쪽 끝"], ["ex-north", "북쪽 끝"]].filter(([id]) => Z(id));
    const ts = Z("sea-ts12"), eez = Z("sea-eez"), ieodo = Z("ex-ieodo");
    const tsF = Object.fromEntries((ts && ts.facts) || []);
    const sure = !!(ts && eez && /12해리/.test(tsF["폭"] || "") && /3해리/.test(tsF["대한 해협"] || "") && /200해리/.test(eez.sub || ""));
    if (!sure) warn("영해·EEZ 폭이 데이터와 달라졌습니다. 우리 영역 한눈에 보기의 첫 문장을 확인하세요.");
    const ladderRows = ladder.map(z => `<tr><th scope="row" class="nw"><a href="${rel(path, pathOf(z.id))}"><b>${esc(plain(z.name))}</b></a></th><td>${esc(z.sub || "")}</td><td>${esc(text(z.desc))}</td></tr>`).join("");
    const endRows = ENDS.map(([id, n]) => { const x = Z(id); return `<tr><th scope="row" class="nw">${n}</th><td class="nw"><a href="${rel(path, pathOf(id))}"><b>${esc(plain(x.name))}</b></a></td><td>${esc(x.place)}</td><td class="nw">${esc(x.key)}</td></tr>`; }).join("");
    const S = [];
    seaPolys(["eez"]).map(fillDokdo).forEach(poly => S.push({ k: "poly", c: poly, color: "#3aa0d8", fo: 0.12, w: 1.2, dash: "5 3" }));
    seaPolys(["ts12", "dokdo12"]).forEach(poly => S.push({ k: "poly", c: poly, color: "#1f6fd1", fo: 0.35, w: 0.8 }));
    if (G.straitHatch) S.push({ k: "poly", c: [G.straitHatch], color: "#c0392b", fo: 0.1, w: 0.6, hatch: true });
    if (G.straitLimit) S.push({ k: "line", c: G.straitLimit, color: "#c0392b", w: 2 });
    G.baselines.forEach(l => S.push({ k: "line", c: l, color: "#0b2f5c", w: 1.6 }));
    ENDS.forEach(([id, n]) => { const x = Z(id); S.push({ k: "pt", c: x.c, color: "#b0402a", r: 0.22, label: `${plain(x.name)}(${n})`, ls: 0.62 }); });
    if (ieodo) S.push({ k: "pt", c: ieodo.c, color: "#6b5a4a", r: 0.2, label: "이어도", ls: 0.62 });
    const fig = svgMap(path, S, { frame: WIDE, minW: 1, maxH: 780, declutter: true, noCities: true, alt: "우리나라 영해·배타적 경제 수역·직선 기선과 영토 끝 지도",
      caption: "배타적 경제 수역(옅은 파랑, 점선), 영해(진한 파랑), 직선 기선(검은 선), 대한 해협의 영해 한계(빨간 선)와 그 바깥 빗금(12해리였다면 영해였을 곳으로, 실제로는 영해가 아닌 접속 수역), 영토의 끝과 이어도(점).", creditHtml: MR_CREDIT + " " + LAW_CREDIT });
    // 이 그림에는 기점(점)을 그리지 않았다
    const hubBase = t => { const u = t.replace("검은 직선 기선과 점(기점 23개), ", "검은 직선 기선과 "); if (u === t) warn("우리 영역 한눈에 보기: 기선 정확도 문장을 바꾸지 못함"); return u; };
    const zr = ts ? accRows("zone", ts) : [], er = ENDS.length ? accRows("extreme", Z(ENDS[0][0])) : [];
    const acc = accBox(path, [zr[0] && [zr[0][1], "바다 경계 그림", zr[0][2]], zr[1] && [zr[1][1], zr[1][0], hubBase(zr[1][2])], er[0] && [er[0][1], "영토 끝의 경위도", er[0][2]]].filter(Boolean));
    const exam = [].concat((ts && ts.exam) || [], (eez && eez.exam) || []);
    const body = `<article class="doc"><div class="kind">우리 영역</div><h1>우리나라의 영역 – 바다·하늘·땅의 끝</h1>
<p class="lead">우리나라의 영역은 <b>영토</b>(땅)·<b>영해</b>(바다)·<b>영공</b>(하늘)으로 이루어집니다. ${sure ? "영해는 기선에서 <b>12해리</b>(대한 해협은 3해리)까지이고, 기선에서 200해리까지의 바다 가운데 영해를 뺀 곳이 <b>배타적 경제 수역(EEZ)</b>입니다. " : ""}바다와 하늘을 나누는 기준과 영토의 동서남북 끝을 지도와 표로 정리했습니다.</p>
${fig}<a class="cta" href="${mapHref(path, "s=sea-ts12")}">3D 지도에서 우리 바다 켜고 보기 →</a><p class="cta-sub">영공은 하늘 기둥으로 볼 수 있어요.</p>
<h2 id="zones">바다와 하늘의 구분 (육지에서 가까운 순)</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>구분</th><th>범위</th><th>설명</th></tr></thead><tbody>${ladderRows}</tbody></table></div>
${tsF["폭"] && /1,852m/.test(tsF["폭"]) ? `<p class="src-note">1해리는 1,852m입니다.</p>` : ""}
<h2 id="more">더 자세히</h2><div class="cards">${more.map(z => cardLink(path, z.id, z.sub)).join("")}</div>
<h2 id="ends">영토의 끝 (4극)</h2>
<div class="tbl-wrap"><table class="cmp hub-table"><thead><tr><th>끝</th><th>곳</th><th>위치</th><th>경위도</th></tr></thead><tbody>${endRows}</tbody></table></div>
${ieodo ? `<p class="note-box"><b><a href="${rel(path, pathOf(ieodo.id))}">이어도</a></b>: ${esc(text(ieodo.desc))}</p>` : ""}
<h2 id="border">38선과 휴전선</h2><div class="cards">${cardLink(path, "p38", "위도로 그은 경계")}${G.mdl ? cardLink(path, "mdl", "1953년 정전 당시 전선") : ""}</div>
${exam.length ? `<div class="exam"><b>시험 포인트</b><ul>${exam.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>` : ""}
${acc}
${(t => t ? `<h2>더 알아보기</h2><ul><li><a href="${rel(path, "learn/tour/t8.html")}">주제 투어: ${esc(t.title)}</a></li></ul>` : "")(G.tours.find(t => t.id === "t8"))}</article>`;
    return { path, html: page({ path, title: `우리나라 영해·배타적 경제 수역(EEZ)·영공 – 영역 지도와 영토의 4극 | ${NAME}`, ogTitle: "우리나라 영해·배타적 경제 수역(EEZ)·영공", h1: "우리나라의 영역 – 바다·하늘·땅의 끝", self: "우리 영역", body, mapHash: "s=sea-ts12",
      desc: `${sure ? "우리나라 영해는 기선에서 12해리(대한 해협은 3해리), 배타적 경제 수역은 200해리까지입니다. " : ""}내수·영해·접속 수역·EEZ·영공의 차이와 독도·마라도 같은 영토의 동서남북 끝을 지도와 표로 정리했습니다.`,
      ldExtra: { mainEntity: itemList(ladder.map(z => [z.id, plain(z.name)]), "우리나라 바다와 하늘의 구분") } }) };
  }

  // ---------- 만들기 ----------
  const save = async (path, payload) => {
    const r = await fetch(SAVE + "/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ path }, payload)) });
    if (!r.ok) throw new Error(`저장 실패 ${path}: ${r.status}`);
  };
  console.log("고도 타일로 바탕 그림을 그리는 중…");
  SEAS = await fetch("data/seas.json").then(r => r.json());
  for (const f of [MAIN, WIDE]) { const data = await buildRelief(f); await save(f.RELIEF, { b64: data.split(",")[1] }); }
  useFrame(MAIN);

  const ITEM_TYPES = ["river", "peak", "range", "baekdu", "point", "site", "zone", "extreme", "parallel", "mdl"];
  const itemIds = Object.keys(App.index).filter(id => ITEM_TYPES.includes(typeOf(id)) && pathOf(id));
  const pages = itemIds.map(itemPage)
    .concat([riversHub(), peaksHub(), rangesHub(), pointsHub(), landformsHub(), territoryHub()])
    .concat([regionsPage(), sidoPage(), basinsPage(), parksPage(), termsPage()])
    .concat(G.tours.map(tourPage))
    .concat([indexPage(itemIds), map3dPage(), quizPage(), blankPage(), aboutPage(), boardPage()].filter(Boolean));
  TOUR_FIX.forEach(([a]) => { if (!TOUR_FIX_USED.has(a)) warn("투어 문장을 찾지 못함(tours.js 가 바뀜):", a); });

  // 깨진 링크 검사 (사이트 안 링크만)
  const have = new Set(pages.map(p => p.path).concat(["", "learn/", MAIN.RELIEF, WIDE.RELIEF, "css/learn.css", "img/icon-192.png", "img/apple-touch-icon.png"], Object.values(PICS).map(x => x.f)));
  const anchorsOf = {};
  pages.forEach(p => { const t = document.createElement("template"); t.innerHTML = p.html; anchorsOf[p.path] = new Set([...t.content.querySelectorAll("[id]")].map(e => e.id)); });
  const broken = [];
  pages.forEach(p => {
    const t = document.createElement("template"); t.innerHTML = p.html;
    t.content.querySelectorAll("a[href], link[href], image[href], img[src]").forEach(a => {
      const h = a.getAttribute("href") || a.getAttribute("src");
      if (/^(https?:|mailto:)/.test(h)) return;
      const u = new URL(h, "http://x/" + p.path);
      let path = decodeURIComponent(u.pathname.slice(1));
      if (path !== "" && path.endsWith("/")) path += "index.html";
      if (!have.has(path) && !have.has(path.replace(/index\.html$/, ""))) { broken.push(`${p.path} → ${h}`); return; }
      // 게시판 주소 끝의 #q=이름 은 칸 이름이 아니라 js/board.js 가 읽는 값이라 칸 검사에서 뺀다
      if (u.hash && path !== "" && /\.html$/.test(path) && !(path === "learn/board.html" && /^#q=/.test(u.hash))) {
        const ids = anchorsOf[path]; const frag = decodeURIComponent(u.hash.slice(1));
        if (ids && !ids.has(frag)) broken.push(`${p.path} → ${h} (없는 칸)`);
      }
    });
  });
  if (broken.length) console.warn("깨진 링크", broken);

  // ---------- 날짜 ----------
  // 검색 엔진은 '고친 날'이 실제로 내용이 바뀐 날이기를 바란다. 그래서 페이지마다 내용의 지문(해시)을 지난번 것과 비교해
  // 바뀐 페이지만 오늘 날짜로 바꾸고, 그대로인 페이지는 지난번 날짜를 유지한다(tools/learn-state.json 에 기록).
  // 지문에서는 모든 페이지에 똑같이 들어가는 값(아래 안내 줄, '내용 확인' 날짜, ?v= 캐시 번호)을 뺀다.
  const now = new Date();
  const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const korDate = iso => { const [y, m, d] = iso.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };
  // 전체를 점검한 날(GEO.checkedAt)보다 나중에 고친 페이지는 고치면서 다시 확인했으므로, 둘 가운데 나중 날짜를 '내용 확인'으로 적는다
  const CHECKED = G.checkedAt.match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/).slice(1).map((n, i) => (i ? n.padStart(2, "0") : n)).join("-");
  const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
  const norm = s => s.replace(/\r\n?/g, "\n").replace(/<footer class="lf">[\s\S]*?<\/footer>/, "").split(G.checkedAt).join("").replace(/\?v=[\w.-]+/g, "?v=");
  // 설명 페이지는 내용이 든 부분(제목·설명·구조화 데이터·본문)만 비교한다: 머리말·위 막대 같은 틀을 고쳐도 모든 페이지 날짜가 바뀌지 않게
  const core = s => [/<title>[\s\S]*?<\/title>/, /<meta name="description"[^>]*>/, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, /<main>[\s\S]*?<\/main>/].map(re => (s.match(re) || [""])[0]).join("\n");
  const STATE = "tools/learn-state.json";
  // 기록 파일이 없으면(첫 실행) 빈 기록으로 시작하고, 읽을 수 없거나 깨졌으면 멈춘다(처음 낸 날을 오늘로 덮어쓰지 않게)
  const stRes = await fetch(STATE + "?t=" + Date.now(), { cache: "no-store" });
  if (!stRes.ok && stRes.status !== 404) throw new Error(`learn-state.json 읽기 실패: ${stRes.status}`);
  const oldState = stRes.ok ? await stRes.json() : {};
  if (!Object.keys(oldState).length) warn("learn-state.json 이 없어 모든 페이지의 처음 낸 날·고친 날을 오늘로 적습니다(첫 실행일 때만 정상).");
  const state = {};
  const stamp = async (key, html) => {
    const h = await sha(norm(html)), o = oldState[key];
    return (state[key] = { hash: h, published: (o && o.published) || TODAY, modified: o && o.hash === h && o.modified ? o.modified : TODAY });
  };
  for (const p of pages) {
    const s = await stamp(p.path, core(p.html));
    p.html = p.html.split(PUB).join(s.published).split(MOD).join(s.modified).split(MODK).join(korDate(s.modified)).split(CHK).join(korDate(s.modified > CHECKED ? s.modified : CHECKED));
    if (p.html.includes("%%")) warn("날짜 자리가 남은 페이지:", p.path);
    if (/="-?NaN|NaN[ ,"]/.test(p.html)) warn("그림 좌표가 숫자가 아닌 페이지(NaN):", p.path);
  }
  // 첫 화면(index.html)은 손으로 고치는 파일이라 내용이 바뀌었는지만 기록한다(사이트맵의 첫 주소 날짜)
  await stamp("index.html", await fetch("index.html?t=" + Date.now(), { cache: "no-store" }).then(r => r.text()));
  const changed = pages.filter(p => state[p.path].modified === TODAY && !(oldState[p.path] && oldState[p.path].modified === TODAY)).map(p => p.path);

  for (const p of pages) await save(p.path, { text: p.html });
  const gone = await fetch(SAVE + "/prune", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keep: pages.map(p => p.path) }) }).then(r => r.json());
  if (gone.length) console.log("예전 페이지 정리:", gone);

  // sitemap.xml
  const urls = [""].concat(pages.map(p => p.path.replace(/index\.html$/, "")));
  const keyOf = u => u === "" ? "index.html" : (u.endsWith("/") ? u + "index.html" : u);
  const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${state[keyOf(u)].modified}</lastmod></url>`).join("\n")}
</urlset>
`;
  await save("sitemap.xml", { text: sm });
  // 지난 상태에만 있고 이번에 없는 페이지는 기록에서 뺀다(지운 페이지)
  await save(STATE, { text: JSON.stringify(state, null, 1) + "\n" });

  // llms.txt (AI가 사이트를 빨리 파악하도록 하는 요약 안내)
  const L = (p, n, d) => `- [${n}](${SITE}${p})${d ? ": " + d : ""}`;
  const llms = `# ${NAME}

> 초·중·고 학생과 지리에 관심 있는 누구나 우리 땅을 입체로 보고 쉽게 이해하는 무료 3D 지형 학습 사이트. 기후 관측 지점을 뺀 항목마다 쉬운 설명을 먼저, 교과서 설명을 그다음에 두고, 시험에 자주 나오는 항목에는 시험 포인트도 붙인다. 강의 발원지·하구와 이름이 바뀌는 곳, 산맥과 산의 높이, 고개·강으로 나뉜 지역 이름, 교과서와 시험에 자주 나오는 대표 지형을 3D 지도와 글로 설명한다. 강·산·고개·지형·영역 항목 설명마다 자료의 정확도(공식 자료·문헌값·근사·참고용)를 적고, 바뀔 수 있는 자료(하천일람 수치·행정 구역·국립공원·바다 경계·기후 평년값)에는 기준 시점도 적는다. 주제 투어 글에는 정확도 표시가 따로 없다. 내용 확인: ${G.checkedAt}.

## 시작
${L("", "3D 지형 지도", "탐색·주제 투어·지도 퀴즈")}
${L("learn/3d-map.html", "한국 입체지도 보는 법", "3D 지도 움직이는 법, 산 높이를 키워서 보는 까닭, 다른 3D 지도와 다른 점")}
${L("learn/quiz.html", "한국 지리 퀴즈", `산맥·강·산·지형·기후 문제 ${G.quiz.length}개와 맛보기 문제`)}
${L("learn/blank-map.html", "한국 지리 백지도", "이름을 지운 산맥·강·산 지도와 정답, 인쇄하는 법")}
${L("learn/", "강·산·지형 설명 모아 보기", "모든 설명 페이지 목록")}
${L("learn/about.html", "만든 이유와 자료 출처·정확도", "만든 사람: " + G.feedback.author)}
${L("learn/board.html", "게시판 · 궁금한 점과 틀린 곳", "우리나라 지리에서 궁금한 점을 묻고, 틀린 곳이나 바뀐 자료를 알려 주고, 댓글로 함께 이야기하는 곳(패들렛)")}

## 한눈에 보기
${L("learn/river/", "우리나라 강 지도와 길이", "주요 강의 발원지·하구·길이 표")}
${L("learn/peak/", "우리나라 높은 산", `주요 산 ${G.peaks.length}곳 높이 순서`)}
${L("learn/range/", "우리나라 산맥 지도", "1차 산맥·2차 산맥 종류와 위치")}
${L("learn/point/", "주요 고개 높이와 위치", "고개·발원지·합류점·저수지와 지역 이름의 기준")}
${L("learn/landform/", "대표 지형 사례", `하천·해안·화산·카르스트·산지 지형 사례 ${G.sites.length}곳의 위치`)}
${L("learn/territory/", "우리나라의 영역", "영해·접속 수역·배타적 경제 수역·영공과 영토의 4극")}
${L("learn/regions.html", "지역 이름의 기준", "관북·관서·관동·호서·호남·영남")}
${L("learn/sido.html", "도 이름의 유래")}
${L("learn/basins.html", "강의 유역과 분수계")}
${L("learn/parks.html", "국립공원 24곳")}
${L("learn/terms.html", "한국지리 지형 용어 사전")}

## 주제 투어
${G.tours.map(t => L(`learn/tour/${t.id}.html`, t.title, t.summary)).join("\n")}

## 강
${G.rivers.map(r => {
    const f = r.facts || {}, off = (G.official || {})[r.id];
    const bits = [f["발원지"] && `발원지 ${f["발원지"]}`, f["하구"] ? `하구 ${f["하구"]}` : f["끝"] && `끝 ${f["끝"]}`, off && `유로연장 ${fmtD(off.len)}km(${off.year}년 하천일람)`].filter(Boolean).join(", ");
    return L(pathOf(r.id), r.name, bits);
  }).join("\n")}

## 산맥과 산
${G.ranges.map(r => L(pathOf(r.id), r.name, `${r.order}차 산맥`)).concat(L(pathOf(G.baekdu.id), G.baekdu.name, "산경표의 산줄기"),G.peaks.slice().sort((a, b) => b.h - a.h).map(p => { const lv = (G.accuracyOf("peak", p).rows[0] || [])[1];
    return L(pathOf(p.id), `${p.name} ${fmt(p.h)}m`, p.hSrc ? "높이는 흔히 쓰는 값(문헌값, 자료에 따라 다름)" : lv === "literature" ? "높이는 문헌값" + (p.id === "baekdu" ? "(북한 자료 2,750m)" : "") : "국토지리정보원 표고(반올림)"); })).join("\n")}

## 고개·발원지·지형 사례
${G.points.map(p => L(pathOf(p.id), p.name, PKIND[p.kind] + (p.h ? ` ${fmt(p.h)}m(문헌값)` : ""))).concat(G.sites.map(s => L(pathOf(s.id), s.name, `${s.type} · ${s.place}`))).join("\n")}

## 우리 영역
${G.zones.map(z => L(pathOf(z.id), z.name)).concat(G.extremes.map(x => L(pathOf(x.id), x.name)), L(pathOf("p38"), "38선"), G.mdl ? L(pathOf("mdl"), "휴전선") : "").filter(Boolean).join("\n")}
`;
  await save("llms.txt", { text: llms });
  console.log(`완료: 페이지 ${pages.length}개 + sitemap.xml(${urls.length}개 주소) + llms.txt + 바탕 그림`, broken.length ? `깨진 링크 ${broken.length}개` : "깨진 링크 없음");
  window.__buildResult = { pages: pages.length, urls: urls.length, broken, warns: WARN, today: TODAY, changed: changed.length, gone };
})().catch(e => { console.error("만들기 실패:", e); window.__buildResult = { error: String(e) }; });
