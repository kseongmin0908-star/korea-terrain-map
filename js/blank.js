// 백지도 연습: 이름을 지운 지도에 번호만 찍고, 그 자리의 이름을 직접 써넣는다
(function () {
  const App = window.App, G = window.GEO;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 강·산맥·산의 목록과 차례는 인쇄용 그림(learn/img/ 의 A4 백지도)과 같다. 바꾸면 그림도 다시 만들어야 번호가 맞는다
  const SETS = {
    rivers: { name: "강", layers: ["rivers", "ranges"], ids: ["amnok", "duman", "cheongcheon", "daedong", "imjin", "bukhan", "namhan", "hangang", "geumgang", "mangyeong", "dongjin", "yeongsan", "seomjin", "nakdong", "namgang", "hyeongsan"] },
    ranges: { name: "산맥", layers: ["ranges", "rivers"], ids: ["nangnim", "hamgyeong", "macheollyeong", "gangnam", "jeogyuryeong", "myohyang", "eonjin", "myeorak", "masikryeong", "gwangju", "taebaek", "charyeong", "sobaek", "noryeong"] },
    peaks: { name: "산", layers: ["peaks", "ranges", "rivers"], ids: ["baekdu", "gwanmo", "nangnimsan", "geumgangsan", "seorak", "odae", "bukhansan", "taebaeksan", "sobaeksan", "songni", "gyeryong", "deogyu", "jiri", "mudeung", "halla"] },
    points: { name: "고개·발원지", layers: ["points", "ranges", "rivers"], ids: ["cheollyeong", "daegwallyeong", "jukryeong", "joryeong", "chupungnyeong", "yuksimnyeong", "geomryongso", "hwangji", "tteunbong", "dumulmeori", "uirimji", "byeokgolje"] }
  };
  App.blankSets = SETS; // 백지도 페이지(tools/build-pages.js)도 같은 목록을 쓴다
  const norm = s => String(s).replace(/[\s·()\-]/g, "").toLowerCase();
  const strip = x => x.replace(/(산맥|산|강)$/, "");
  // 이름의 형태: 원래 이름과 괄호 안팎 (조령(문경새재) → 조령문경새재 · 조령 · 문경새재)
  function forms(name) {
    const a = [norm(name)];
    const m = String(name).match(/^(.*?)\s*\((.*)\)\s*$/);
    if (m) a.push(norm(m[1]), norm(m[2]));
    return a.filter(Boolean);
  }
  // 지도에 있는 모든 곳(용어 풀이 제외)의 이름 형태와, 끝의 '산맥·산·강'을 뗀 형태 → 그 이름들
  let owners = null;
  function ownersOf(x) {
    if (!owners) {
      owners = {};
      Object.values(App.index || {}).forEach(e => {
        const nm = e && e.type !== "term" && e.item && e.item.name;
        if (nm) forms(nm).forEach(f => [f, strip(f)].forEach(y => (owners[y] = owners[y] || new Set()).add(norm(nm))));
      });
    }
    return owners[x] || new Set();
  }
  // 맞게 볼 답: 원래 이름, 괄호 안팎, 끝의 '산맥·산·강'을 뗀 것.
  // 뗀 것은 두 글자 이상이고, 나라 이름(남한·북한)이 아니고, 다른 곳의 이름과 겹치지 않을 때만 맞게 본다
  // (예: '낙동'·'설악'은 맞음 / '한'(한강)·'금강'(금강산)·'태백'(태백산·태백산맥)은 틀림)
  function accepts(name) {
    const a = new Set(forms(name)), me = norm(name);
    forms(name).forEach(x => {
      const y = strip(x);
      if (y === x || y.length < 2 || y === "남한" || y === "북한") return;
      if ([...ownersOf(y)].every(o => o === me)) a.add(y);
    });
    return a;
  }
  function pos(id) {
    const it = App.index[id] && App.index[id].item;
    if (!it) return null;
    return it.label || (Array.isArray(it.c[0]) ? it.c[Math.floor(it.c.length / 2)] : it.c);
  }

  // 사이드바(퀴즈 패널) 버튼
  const box = document.createElement("section");
  box.className = "blank-box";
  box.innerHTML = `<h2>백지도 연습</h2>
    <p class="hint">이름이 지워진 지도에 번호만 찍혀 있어요. 그 자리의 이름을 직접 써넣으세요. 고르기보다 훨씬 오래 기억에 남아요.</p>
    <div class="blank-sets">${Object.entries(SETS).map(([k, s]) => `<button data-blank="${k}">${s.name} <small>${s.ids.length}곳</small></button>`).join("")}</div>
    <div id="blankBest" class="hint"></div>
    <p class="hint">연습 화면의 <b>🖨 학습지 인쇄</b>를 누르면 번호 지도·문제·정답지를 종이로 뽑을 수 있어요.</p>`;
  $("quizHistory").after(box);

  const card = document.createElement("article");
  card.className = "card quiz-card blank-card hidden";
  card.id = "blankCard";
  card.innerHTML = `<div class="tour-head"><span id="blankTitle"></span><span id="blankScore"></span></div>
    <p class="hint" style="margin:4px 0 8px">번호를 누르면 그 자리로 갑니다. 다 쓰면 '채점하기'를 누르세요.</p>
    <ol id="blankList" class="blank-list"></ol>
    <div class="tour-nav"><button id="blankQuit" class="ghost">그만하기</button><button id="blankPrint" class="ghost" title="번호 지도와 문제, 정답지를 종이로 인쇄">🖨 학습지 인쇄</button><button id="blankCheck" class="primary">채점하기</button></div>`;
  document.querySelector(".map-wrap").appendChild(card);

  const BEST = "krTerrain.blankBest.v1";
  let best = {};
  try { best = JSON.parse(localStorage.getItem(BEST) || "{}") || {}; } catch (e) { /* 무시 */ }
  if (!best.n) { delete best.rivers; delete best.ranges; best.n = 2; } // 2026-12-27: 강 15→16개, 산맥 11→14개로 늘어 예전 기록과 견줄 수 없다
  function drawBest() {
    const t = Object.entries(SETS).filter(([k]) => best[k] != null).map(([k, s]) => `${s.name} ${best[k]}/${s.ids.length}`);
    $("blankBest").textContent = t.length ? "최고 기록: " + t.join(" · ") : "";
  }
  drawBest();

  let cur = null, marks = [], checked = false;
  function clear() { marks.forEach(m => m.remove()); marks = []; }
  function start(k) {
    const set = SETS[k];
    if (App.endQuiz) App.endQuiz();
    if (App.stopOrbit) App.stopOrbit(); // 백지도에서는 멈춤 버튼이 숨으므로 먼저 멈춘다
    if (App.base === "vmap") App.setBase("map"); // 지명이 보이면 답이 드러나므로 지형 바탕으로(탐색으로 돌아가면 되돌아온다)
    App.hideInfo();
    cur = k; checked = false; clear();
    ["rivers", "ranges", "peaks", "points", "sites", "regions", "basins", "climate", "baekdu", "sido", "p38", "mdl", "parks", "streams", "seas", "air"].forEach(l => App.setLayer(l, set.layers.includes(l)));
    document.body.classList.add("quiz-mode");
    const ids = set.ids.filter(id => App.index[id] && pos(id));
    $("blankTitle").textContent = `백지도 · ${set.name}`;
    $("blankScore").textContent = `${ids.length}곳`;
    $("blankList").innerHTML = ids.map((id, i) => `<li data-id="${id}"><button type="button" class="bn" data-n="${i}">${i + 1}</button>
      <input type="text" data-n="${i}" autocomplete="off" spellcheck="false" aria-label="${i + 1}번 이름"><span class="ba"></span></li>`).join("");
    const pts = [];
    ids.forEach((id, i) => {
      const p = pos(id); pts.push(p);
      const el = document.createElement("button");
      el.type = "button"; el.className = "abc-mark blank-mark"; el.dataset.n = i;
      el.innerHTML = `<b>${i + 1}</b><span></span>`;
      el.addEventListener("click", ev => { ev.stopPropagation(); focusN(i, false); }); // 지도 클릭(퀴즈 채점 등)으로 이어지지 않게
      marks.push(new maplibregl.Marker({ element: el }).setLngLat(p).addTo(App.map));
    });
    card.classList.remove("hidden");
    $("blankCheck").textContent = "채점하기";
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    // 번호가 모두 카드에 가리지 않는 곳에 들어오게(카드 크기는 App.fitCam이 직접 잰다)
    App.fitCam(pts, { padding: window.innerWidth <= 820 ? 30 : 60, pitch: 15, bearing: 0, duration: 1200 });
    setTimeout(() => focusN(0, true), 50);
  }
  function focusN(i, noFly) {
    const li = $("blankList").children[i];
    if (!li) return;
    marks.forEach((m, j) => m.getElement().classList.toggle("on", j === i));
    if (!checked) li.querySelector("input").focus();
    if (!noFly) App.camTo({ center: marks[i].getLngLat(), duration: 600 }, "ease");
  }
  function check() {
    if (checked) { start(cur); return; }
    checked = true;
    let n = 0;
    [...$("blankList").children].forEach((li, i) => {
      const id = li.dataset.id, name = App.index[id].item.name;
      const inp = li.querySelector("input"), ok = inp.value.trim() && accepts(name).has(norm(inp.value));
      if (ok) n++;
      inp.readOnly = true;
      li.classList.add(ok ? "ok" : "bad");
      li.querySelector(".ba").textContent = ok ? "✓" : `→ ${name}`;
      const el = marks[i].getElement();
      el.classList.add("done", ok ? "ok" : "bad");
      el.querySelector("span").textContent = name;
    });
    const total = $("blankList").children.length;
    $("blankScore").textContent = `${n} / ${total}`;
    if (App.sfx) App.sfx(n === total ? "fanfare" : n ? "ding" : "wrong");
    $("blankCheck").textContent = "다시 하기";
    if (best[cur] == null || n > best[cur]) { best[cur] = n; try { localStorage.setItem(BEST, JSON.stringify(best)); } catch (e) { /* 무시 */ } }
    drawBest();
  }
  function quit() {
    clear(); cur = null;
    card.classList.add("hidden");
    document.body.classList.remove("quiz-mode");
    ["rivers", "ranges", "peaks", "points", "sites"].forEach(l => App.setLayer(l, true));
    if (window.innerWidth <= 820) $("sidebar").classList.remove("collapsed");
  }
  App.endBlank = () => { if (cur) quit(); };
  App.startBlank = k => { if (SETS[k]) start(k); }; // 주소 #blank=… 로 들어올 때(js/share.js)

  // ---------- 인쇄용 학습지 ----------
  const SCOPE = { rivers: "river", ranges: "mount", peaks: "mount", points: "region" };
  function printSheet() {
    if (!cur) return;
    const w = window.open("", "_blank");
    if (!w) { alert("새 창이 막혀 있어요. 브라우저에서 팝업을 허용한 뒤 다시 눌러 주세요."); return; }
    w.document.write("<p style='font:16px sans-serif;padding:20px'>학습지를 만드는 중…</p>");
    const map = App.map, set = SETS[cur];
    const cam = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: Object.assign({}, map.getPadding()) };
    const pts = marks.map(m => m.getLngLat().toArray());
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    marks.forEach(m => (m.getElement().style.visibility = "hidden"));
    map.jumpTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 } }); // 학습지 그림은 카드 여백 없이 지도 전체에 고르게
    map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 50, pitch: 0, bearing: 0, animate: false });
    map.once("idle", () => {
      map.once("render", () => {
        let img = "";
        try { img = map.getCanvas().toDataURL("image/jpeg", 0.88); } catch (e) { /* 타일 보안 제한 시 그림 없이 */ }
        const cv = map.getCanvas(), cw = cv.clientWidth, ch = cv.clientHeight;
        const pos = pts.map(p => { const q = map.project(p); return [(100 * q.x) / cw, (100 * q.y) / ch]; });
        marks.forEach(m => (m.getElement().style.visibility = ""));
        map.jumpTo(cam);
        w.document.open();
        w.document.write(sheetHtml(set, img, cw / ch, pos));
        w.document.close();
      });
      map.triggerRepaint();
    });
  }
  function sheetHtml(set, img, ratio, pos) {
    const ids = [...$("blankList").children].map(li => li.dataset.id);
    const names = ids.map(id => App.index[id].item.name);
    const pool = G.quiz.filter(q => q.type === "mc" && q.scope === SCOPE[cur]);
    const qs = pool.map(q => [Math.random(), q]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(x => {
      // 보기 순서를 섞는다 (원래 자료는 정답이 앞쪽에 몰려 있음)
      const q = x[1], ord = q.opts.map((_, j) => [Math.random(), j]).sort((p, r) => p[0] - r[0]).map(y => y[1]);
      return { q: q.q, explain: q.explain, opts: ord.map(j => q.opts[j]), a: ord.indexOf(q.a) };
    });
    const num = ["①", "②", "③", "④", "⑤"];
    const d = new Date(), date = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
    const dots = pos.map((p, i) => `<span class="m" style="left:${p[0].toFixed(2)}%;top:${p[1].toFixed(2)}%">${i + 1}</span>`).join("");
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>한반도 지형 학습지 · ${esc(set.name)}</title><style>
      @page { size: A4; margin: 14mm; }
      * { box-sizing: border-box; }
      body { font-family: "Pretendard", "Noto Sans KR", "Malgun Gothic", sans-serif; color: #1d2a20; margin: 0; padding: 18px; }
      h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 18px 0 8px; border-bottom: 2px solid #1d2a20; padding-bottom: 4px; }
      .who { display: flex; gap: 24px; font-size: 13px; margin: 6px 0 10px; } .who span { flex: 1; border-bottom: 1px solid #999; padding-bottom: 2px; }
      .map { position: relative; width: 100%; aspect-ratio: ${ratio.toFixed(4)}; max-width: ${(150 * ratio).toFixed(1)}mm; margin: 0 auto; border: 1px solid #999; background: #eef3f2 center/cover no-repeat; }
      .map img { width: 100%; height: 100%; object-fit: fill; display: block; }
      .m { position: absolute; transform: translate(-50%, -50%); width: 17px; height: 17px; border-radius: 50%; background: #fff; border: 1.5px solid #111;
        font: 800 10px/14px sans-serif; text-align: center; }
      .blanks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 16px; font-size: 14px; margin-top: 10px; }
      .blanks div { border-bottom: 1px solid #999; padding: 6px 0 2px; }
      ol.qs { padding-left: 22px; font-size: 14px; line-height: 1.55; } ol.qs li { margin-bottom: 12px; break-inside: avoid; }
      .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 16px; margin-top: 4px; }
      .key { page-break-before: always; font-size: 13px; line-height: 1.6; }
      .key .ans { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px 16px; }
      .src { font-size: 10px; color: #666; margin-top: 12px; }
      .noprint { position: fixed; top: 10px; right: 10px; } .noprint button { font-size: 15px; padding: 8px 14px; cursor: pointer; }
      @media print { .noprint { display: none; } body { padding: 0; } }
      </style></head><body>
      <div class="noprint"><button onclick="print()">🖨 인쇄하기</button></div>
      <h1>한반도 지형 학습지 · ${esc(set.name)} 백지도</h1>
      <div class="who"><span>이름:</span><span>날짜: ${date}</span><span>점수: &nbsp;&nbsp;&nbsp;&nbsp; / ${ids.length + qs.length}</span></div>
      <h2>1. 지도의 번호에 알맞은 ${esc(set.name)} 이름을 쓰세요</h2>
      <div class="map">${img ? `<img src="${img}" alt="">` : ""}${dots}</div>
      <div class="blanks">${ids.map((_, i) => `<div>${i + 1}. </div>`).join("")}</div>
      ${qs.length ? `<h2>2. 알맞은 답을 고르세요</h2><ol class="qs">${qs.map(q => `<li>${esc(q.q)}<div class="opts">${q.opts.map((o, j) => `<span>${num[j]} ${esc(o)}</span>`).join("")}</div></li>`).join("")}</ol>` : ""}
      <div class="key"><h2>정답과 풀이</h2>
        <b>1. 백지도</b><div class="ans">${names.map((n, i) => `<span>${i + 1}. ${esc(n)}</span>`).join("")}</div>
        ${qs.length ? `<p><b>2. 고르기</b></p><ol class="qs">${qs.map(q => `<li><b>${num[q.a]} ${esc(q.opts[q.a])}</b> — ${esc(q.explain)}</li>`).join("")}</ol>` : ""}
        <p class="src">한반도 지형 학습 지도 (kseongmin0908-star.github.io/korea-terrain-map) · 지형: AWS Terrain Tiles · 강·산맥 선은 학습용으로 단순화한 표현입니다.</p>
      </div>
      <script>window.addEventListener("load", () => setTimeout(() => print(), 400));<\/script>
      </body></html>`;
  }
  box.addEventListener("click", e => { const b = e.target.closest("[data-blank]"); if (b) start(b.dataset.blank); });
  $("blankCheck").onclick = check;
  $("blankQuit").onclick = quit;
  $("blankPrint").onclick = printSheet;
  $("blankList").addEventListener("click", e => { const b = e.target.closest(".bn"); if (b) focusN(+b.dataset.n); });
  $("blankList").addEventListener("focusin", e => { const t = e.target.closest("input"); if (t) marks.forEach((m, j) => m.getElement().classList.toggle("on", j === +t.dataset.n)); });
  $("blankList").addEventListener("keydown", e => {
    const t = e.target.closest("input");
    if (!t || e.key !== "Enter") return;
    e.preventDefault();
    const n = +t.dataset.n, total = $("blankList").children.length;
    if (n < total - 1) focusN(n + 1); else check();
  });
  // 다른 모드로 가거나 퀴즈를 시작하면 백지도는 닫는다
  ["setMode", "startQuiz", "startTour", "startFollow"].forEach(fn => {
    const f = App[fn];
    if (typeof f === "function") App[fn] = function () { if (cur && !(fn === "setMode" && arguments[0] === "quiz")) quit(); return f.apply(this, arguments); };
  });
  if (App.wantBlank) { App.startBlank(App.wantBlank); App.wantBlank = null; }
})();
