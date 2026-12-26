// 지도 퀴즈
(function () {
  const G = window.GEO, App = window.App;
  const $ = id => document.getElementById(id);
  const card = $("quizCard");
  let scope = "all", qs = [], i = 0, score = 0, answered = false, wrong = [];

  const shuffle = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const nameOf = id => (App.index[id] ? App.index[id].item.name : id);

  const scopeBtn = s => [...$("quizScope").querySelectorAll("[data-scope]")].find(b => b.dataset.scope === s);
  function setScope(b) {
    scope = b.dataset.scope;
    $("quizScope").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  }
  $("quizScope").addEventListener("click", e => {
    const b = e.target.closest("[data-scope]");
    if (b) setScope(b);
  });
  $("quizStart").onclick = () => App.startQuiz();

  const VIEW_SOUTH = { center: [127.7, 36.1], zoom: 6.3, pitch: 40, bearing: 0 };
  const VIEW_NORTH = { center: [127.6, 39.3], zoom: 5.3, pitch: 35, bearing: 0 };

  let review = false, dueMode = false;
  // mode: "review"(오답만) · "due"(오늘의 복습) · 문제 범위 이름(all·river 등, 주소 #quiz=… 로 들어올 때). 없으면 지금 고른 범위
  App.startQuiz = function (mode) {
    const pick = mode && scopeBtn(mode);
    if (pick) setScope(pick);
    review = mode === "review" || mode === "due";
    const due = mode === "due";
    dueMode = due;
    if (App.base === "vmap") App.setBase("map"); // 지명이 보이면 답이 드러나므로 퀴즈에서는 지형 바탕으로
    const pool = due ? App.progress.dueList() : review ? App.progress.wrongList() : G.quiz.filter(q => scope === "all" || q.scope === scope);
    if (!pool.length) return;
    // 오답·안 푼 문제를 먼저 고르고, 고른 10문제의 순서는 섞는다
    qs = shuffle((due ? pool : App.progress.order(pool)).slice(0, 10));
    i = 0; score = 0; wrong = [];
    App.hideInfo();
    ["rivers", "ranges", "peaks", "points", "sites"].forEach(k => App.setLayer(k, true));
    App.setLayer("regions", false);
    App.setLayer("climate", false);
    App.setLayer("baekdu", false);
    App.setLayer("sido", false);
    App.setLayer("p38", false);
    App.setLayer("mdl", false);
    App.setLayer("parks", false);
    App.setLayer("streams", false);
    App.setLayer("air", false);
    App.setLayer("seas", false);
    document.body.classList.add("quiz-mode");
    card.classList.remove("hidden");
    $("quizHistory").innerHTML = "";
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    render();
  };

  // ---- 수능형: 지도에 A~E를 찍고 고르기 ----
  const LET = ["A", "B", "C", "D", "E"];
  let abcMarks = [];
  function clearAbc() { abcMarks.forEach(m => m.remove()); abcMarks = []; }
  function markPos(m) {
    if (Array.isArray(m)) return [m[1], m[2]];
    const it = App.index[m] && App.index[m].item;
    if (!it) return null;
    if (it.label) return it.label;
    return Array.isArray(it.c[0]) ? it.c[Math.floor(it.c.length / 2)] : it.c;
  }
  const markName = m => (Array.isArray(m) ? m[0] : nameOf(m));
  function showAbc(q) {
    clearAbc();
    const pts = [];
    q.marks.forEach((m, k) => {
      const p = markPos(m);
      if (!p) return;
      pts.push(p);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "abc-mark";
      el.dataset.k = k;
      el.innerHTML = `<b>${LET[k]}</b><span></span>`;
      el.setAttribute("aria-label", `${LET[k]} 지점 고르기`);
      el.addEventListener("click", ev => { ev.stopPropagation(); pickAbc(k); });
      // 가까운 지점끼리 글자가 겹치지 않게 조금씩 비켜 놓는다 (실제 위치는 작은 점)
      const near = pts.slice(0, -1).filter(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 0.25).length;
      const off = near ? [[22, -16], [-22, -16], [22, 16]][(near - 1) % 3] : [0, 0];
      if (near) el.classList.add("shifted");
      el.style.setProperty("--dx", -off[0] + "px"); el.style.setProperty("--dy", -off[1] + "px");
      abcMarks.push(new maplibregl.Marker({ element: el, anchor: "center", offset: off }).setLngLat(p).addTo(App.map));
    });
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const narrow = window.innerWidth <= 820;
    App.fitCam([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { // 카드 크기는 App.fitCam이 직접 잰다
      padding: narrow ? 40 : { top: 90, bottom: 90, left: 80, right: 80 },
      maxZoom: 9, pitch: 20, bearing: 0, duration: 1400 });
  }
  // 답한 뒤: 보기 버튼과 지도의 A~E에 정답·고른 답을 색과 글자로 함께 표시하고 이름을 붙인다 (k가 -1이면 '모르겠어요')
  function markChoices(set, k) {
    $("quizOpts").querySelectorAll("button").forEach(x => {
      x.disabled = true;
      if (+x.dataset.k === set.a) { x.classList.add("correct"); tagOpt(x, "✓ 정답"); }
      else if (+x.dataset.k === k) { x.classList.add("wrong"); tagOpt(x, "✗ 고른 답"); }
    });
    abcMarks.forEach((m, j) => {
      const el = m.getElement(), nm = markName(set.marks[j]);
      el.classList.add("done");
      if (j === set.a) el.classList.add("ok");
      else if (j === k) el.classList.add("bad");
      el.querySelector("span").textContent = nm;
      el.setAttribute("aria-label", `${LET[j]} ${nm}${j === set.a ? " (정답)" : j === k ? " (고른 답)" : ""}`);
    });
    const ans = set.marks[set.a];
    if (!Array.isArray(ans)) App.highlight([ans]);
  }
  function tagOpt(b, text) { if (!b.querySelector(".opt-tag")) b.insertAdjacentHTML("beforeend", `<small class="opt-tag">${text}</small>`); }
  function pickAbc(k) {
    const q = qs[i];
    const set = q && (q.type === "abc" ? q : q.type === "click" ? choice : null); // 지도에서 찾기 문제는 '보기로 풀기'를 골랐을 때
    if (!set || answered || set.marks[k] === undefined) return;
    markChoices(set, k);
    const bad = k !== set.a;
    finish(!bad, bad ? (q.type === "abc" ? LET[k] : `${LET[k]} ${markName(set.marks[k])}`) : null, true);
  }

  // ---- 지도에서 찾기: '보기로 풀기'(키보드로도 풀 수 있게)와 '모르겠어요' ----
  let choice = null; // 보기로 풀 때 { marks: [정답과 가까운 같은 종류 4곳], a: 정답 번호 }
  // 정답과, 가까이 있는 같은 종류 4곳(고개·발원지 같은 점은 같은 갈래를 먼저)에 A~E를 붙인다
  function choiceSet(target) {
    const e = App.index[target], p0 = e ? markPos(target) : null;
    if (!p0) return null;
    const k0 = Math.cos((p0[1] * Math.PI) / 180);
    const near = Object.keys(App.index)
      .filter(id => id !== target && App.index[id].type === e.type && markPos(id))
      .map(id => {
        const p = markPos(id), other = e.type === "point" && App.index[id].item.kind !== e.item.kind ? 1 : 0;
        return { id, other, d: Math.hypot((p[0] - p0[0]) * k0, p[1] - p0[1]) };
      })
      .sort((a, b) => a.other - b.other || a.d - b.d)
      .slice(0, 4).map(x => x.id);
    if (!near.length) return null;
    const marks = shuffle([target].concat(near));
    return { marks, a: marks.indexOf(target) };
  }
  function drawClickOpts() {
    const alt = (choice ? "" : `<button type="button" data-act="choice">보기로 풀기 (A~E)</button>`) +
      `<button type="button" data-act="giveup">모르겠어요 (정답 보기)</button>`;
    $("quizOpts").innerHTML = (choice
      ? `<div class="abc-opts">${choice.marks.map((m, k) => `<button type="button" data-k="${k}">${LET[k]}</button>`).join("")}</div>` +
        `<div class="quiz-click-hint">지도에 표시된 A~${LET[choice.marks.length - 1]} 가운데 하나를 고르세요. 지도 위 글자를 눌러도 됩니다.</div>`
      : `<div class="quiz-click-hint">지도에서 위치를 찾아 클릭하세요. 확대·회전해도 됩니다.</div>`) +
      `<div class="quiz-alt">${alt}</div>`;
  }
  function startChoice() {
    const q = qs[i];
    if (!q || q.type !== "click" || answered || choice) return;
    const set = choiceSet(q.target);
    if (!set) return;
    cancelPending();
    choice = set;
    drawClickOpts();
    $("quizFeedback").className = "quiz-feedback";
    $("quizFeedback").innerHTML = "";
    showAbc(choice);
    const b = $("quizOpts").querySelector(".abc-opts button");
    if (b) b.focus({ preventScroll: true });
  }
  function giveUp() {
    const q = qs[i];
    if (!q || q.type !== "click" || answered) return;
    if (choice) markChoices(choice, -1);
    finish(false, null, !!choice, { giveUp: true });
  }

  // ---- 답한 뒤: 정답·고른 곳의 이름표, 누른 자리(✕)에서 정답까지의 선과 거리 ----
  // 이름표는 점이나 선으로 그린 것에만 붙인다 (시·도·바다처럼 넓은 곳은 색칠로 보인다)
  const TAG_TYPES = ["peak", "point", "site", "station", "extreme", "region", "river", "range", "baekdu", "park", "parallel", "mdl"];
  let revealMarks = [];
  function tagPos(id) {
    const e = App.index[id];
    if (!e || !TAG_TYPES.includes(e.type)) return null;
    const it = e.item;
    if (it.label) return it.label;
    if (!Array.isArray(it.c) || !it.c.length) return null;
    return Array.isArray(it.c[0]) ? midLine(it.c) : it.c;
  }
  // 선의 길이가 절반이 되는 곳
  function midLine(cs) {
    const len = [];
    let half = 0;
    for (let j = 1; j < cs.length; j++) { len.push(Math.hypot(cs[j][0] - cs[j - 1][0], cs[j][1] - cs[j - 1][1])); half += len[j - 1] / 2; }
    for (let j = 1; j < cs.length; j++) {
      if (half <= len[j - 1]) { const t = len[j - 1] ? half / len[j - 1] : 0; return [cs[j - 1][0] + (cs[j][0] - cs[j - 1][0]) * t, cs[j - 1][1] + (cs[j][1] - cs[j - 1][1]) * t]; }
      half -= len[j - 1];
    }
    return cs[cs.length - 1];
  }
  // 선(점 하나여도 됨)에서 p와 가장 가까운 곳. 좁은 범위라 경도를 위도에 맞춰 줄인 평면으로 센다
  function nearestOn(cs, p) {
    const k = Math.cos((p[1] * Math.PI) / 180);
    let best = cs[0], bd = Infinity;
    for (let j = 0; j < cs.length; j++) {
      const a = cs[j], b = cs[j + 1] || a;
      const ax = (a[0] - p[0]) * k, ay = a[1] - p[1], vx = (b[0] - a[0]) * k, vy = b[1] - a[1], L = vx * vx + vy * vy;
      const t = L ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L)) : 0;
      const x = ax + vx * t, y = ay + vy * t;
      if (x * x + y * y < bd) { bd = x * x + y * y; best = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    }
    return best;
  }
  // 두 점 사이 거리(km, 대원 거리)
  function km(a, b) {
    const r = Math.PI / 180, s1 = Math.sin(((b[1] - a[1]) * r) / 2), s2 = Math.sin(((b[0] - a[0]) * r) / 2);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * s2 * s2)));
  }
  const DIRS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
  function dirName(a, b) {
    const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
    const deg = (Math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180) / Math.PI;
    return DIRS[Math.round(((deg + 360) % 360) / 45) % 8];
  }
  // 선이 학습용으로 단순화돼 있으므로 거리는 '약'으로, 둥글려서 쓴다
  const fmtKm = d => `약 ${(d < 10 ? Math.round(d) : d < 100 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10).toLocaleString("ko-KR")}km`;
  // 지도에서 잘못 누른 곳 → 정답(선이면 가장 가까운 곳)까지의 방향과 거리
  function missInfo(id, at) {
    const cs = App.coordsOf(id);
    if (!cs.length || !at) return null;
    const to = nearestOn(cs, at), d = km(at, to);
    const text = d < 1 ? "정답은 누른 곳 바로 옆(1km 안)에 있어요."
      : `정답은 누른 곳에서 ${dirName(at, to)}쪽으로 ${fmtKm(d)} 떨어져 있어요${cs.length > 1 ? "(가장 가까운 곳까지 잰 거리)" : ""}.`;
    return { at, to, text };
  }
  function addTag(p, text, cls, anchor, offset) {
    if (!p) return;
    const el = document.createElement("div");
    el.className = "quiz-tag " + cls;
    el.textContent = text;
    revealMarks.push(new maplibregl.Marker({ element: el, anchor: anchor || "bottom", offset: offset || [0, -10] }).setLngLat(p).addTo(App.map));
  }
  function addMiss(m, picked) {
    const x = document.createElement("div");
    x.className = "quiz-x";
    x.textContent = "✕";
    revealMarks.push(new maplibregl.Marker({ element: x }).setLngLat(m.at).addTo(App.map));
    addTag(m.at, picked ? `고른 곳: ${picked}` : "누른 곳", "bad", "left", [15, 0]);
    if (!App.ready) return;
    const map = App.map;
    const data = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [m.at, m.to] } }] };
    if (map.getSource("quiz-miss")) { map.getSource("quiz-miss").setData(data); return; }
    map.addSource("quiz-miss", { type: "geojson", data });
    map.addLayer({ id: "quiz-miss-case", type: "line", source: "quiz-miss", layout: { "line-cap": "round" }, paint: { "line-color": "#fff", "line-width": 6, "line-opacity": 0.85 } });
    map.addLayer({ id: "quiz-miss-line", type: "line", source: "quiz-miss", paint: { "line-color": "#b0402a", "line-width": 3, "line-dasharray": [2, 1.5] } });
  }
  function clearReveal() {
    revealMarks.forEach(m => m.remove());
    revealMarks = [];
    const src = App.map.getSource("quiz-miss");
    if (src) src.setData({ type: "FeatureCollection", features: [] });
    document.querySelectorAll(".lbl-keep").forEach(el => el.classList.remove("lbl-keep"));
  }
  // 두 곳이 함께 보이게 맞추되 너무 당기지 않는다 (줌 7 안팎).
  // 카드·아래 메뉴가 가리는 만큼의 여백은 App.fitCam이 직접 재고, 해설이 붙어 카드가 커져도 이 지점들이 계속 보이게 지켜 준다
  // (지도를 바로 움직이면 카드 크기가 바뀔 때 문제 시작 때의 넓은 화면으로 되돌아갔다)
  function frame(pts) {
    pts = pts.filter(p => p && isFinite(p[0]) && isFinite(p[1]));
    if (!pts.length) return;
    App.fitCam(pts, { padding: window.innerWidth <= 820 ? 30 : { top: 60, bottom: 50, left: 50, right: 50 }, maxZoom: 7, pitch: 30, bearing: 0, duration: 1400 });
  }
  function markAnswer(id, ex) {
    const e = App.index[id], pts = App.coordsOf(id).slice();
    const keep = e.type === "region" && App.regionEls && App.regionEls[id];
    if (keep) keep.classList.add("lbl-keep"); // 지역은 원래 이름표(퀴즈 중에는 숨김)를 보인다
    else addTag(tagPos(id), `정답: ${nameOf(id)}`, "ok");
    const pp = ex.pickId && ex.pickId !== id ? tagPos(ex.pickId) : null;
    if (pp) { addTag(pp, `고른 답: ${nameOf(ex.pickId)}`, "bad"); pts.push(pp); }
    if (ex.miss) { addMiss(ex.miss, ex.picked); pts.push(ex.miss.at); }
    frame(pts);
  }
  // 객관식에서 고른 보기가 지도에 있는 곳의 이름과 똑같으면 그곳 (여러 곳이면 정답과 같은 종류가 하나일 때만)
  const normName = s => String(s).replace(/[\s·()\-]/g, "");
  function formsOf(name) {
    const f = [normName(name)], m = String(name).match(/^(.*?)\s*\((.*)\)\s*$/);
    if (m) f.push(normName(m[1]), normName(m[2]));
    return f.filter(Boolean);
  }
  function placeByName(txt, type) {
    const n = normName(txt);
    if (!n) return null;
    let hits = Object.keys(App.index).filter(id => TAG_TYPES.includes(App.index[id].type) && formsOf(App.index[id].item.name || "").includes(n));
    if (hits.length > 1) hits = hits.filter(id => App.index[id].type === type);
    return hits.length === 1 ? hits[0] : null;
  }

  function render() {
    const q = qs[i];
    answered = false;
    cancelPending();
    choice = null;
    clearAbc();
    App.highlight([]);
    clearReveal();
    card.scrollTop = 0;
    // 휴대폰에서 지도에서 찾는 동안에는 지도 왼쪽 버튼(공유·도움말·회전)을 숨긴다 (CSS)
    document.body.classList.toggle("quiz-click", q.type === "click");
    $("quizProg").textContent = `${i + 1} / ${qs.length}`;
    $("quizScore").textContent = `점수 ${score}`;
    $("quizQ").textContent = q.q;
    // 기후 그래프 문항: 그래프를 보여 주고 지점 이름은 숨긴다
    let gbox = $("quizGraph");
    if (!gbox) { gbox = document.createElement("div"); gbox.id = "quizGraph"; $("quizQ").after(gbox); }
    gbox.innerHTML = q.graph && App.climateGraph ? App.climateGraph(q.graph, "이 지점의 기후 그래프 (월별 기온과 강수량)") : "";
    $("quizFeedback").className = "quiz-feedback";
    $("quizFeedback").innerHTML = "";
    $("quizNext").classList.add("hidden");
    // 앞 문제의 정답을 보이려고 켠 층(지역 이름·시·도·바다·기후 등)은 다시 끈다
    ["regions", "baekdu", "sido", "parks", "seas", "mdl", "p38", "climate"].forEach(k => App.setLayer(k, false));
    // 수능형은 시험지처럼 강·산맥만 남기고 다른 점은 숨긴다
    ["peaks", "points", "sites"].forEach(k => App.setLayer(k, q.type !== "abc"));
    if (q.type === "abc") App.setLayer("climate", false);
    if (q.type === "abc") {
      $("quizOpts").innerHTML = `<div class="abc-opts">${LET.slice(0, q.marks.length).map((L, k) => `<button data-k="${k}">${L}</button>`).join("")}</div>` +
        `<div class="quiz-click-hint">지도에 표시된 A~E 중에서 고르세요. 지도 위 글자를 눌러도 됩니다.</div>`;
      showAbc(q);
    } else if (q.type === "mc") {
      const order = shuffle(q.opts.map((o, k) => k));
      $("quizOpts").innerHTML = order.map(k => `<button data-k="${k}">${q.opts[k]}</button>`).join("");
    } else {
      App.setLayer("climate", false); // 기후 지점이 클릭을 가로채지 않도록
      drawClickOpts();
      const c = App.coordsOf(q.target);
      const north = c.some(p => p[1] > 38.6);
      // 남한(또는 북한) 전체가 카드 밖 보이는 곳에 들어오게: 화면이 좁으면 그만큼 더 멀리서 본다
      App.camTo(Object.assign({ duration: 1400, fit: north ? [[124.2, 37.4], [130.9, 43.05]] : [[125.6, 34.2], [130.95, 38.65]] }, north ? VIEW_NORTH : VIEW_SOUTH));
    }
    // 새 문제가 나오면 문제 제목으로 포커스를 옮긴다 (키보드·화면 읽기 프로그램)
    $("quizQ").focus({ preventScroll: true });
  }

  function reveal(id, ex) {
    if (!id || !App.index[id]) return;
    const e = App.index[id];
    if (e.type === "region") App.setLayer("regions", true);
    if (e.type === "baekdu") App.setLayer("baekdu", true);
    if (e.type === "station") { App.setLayer("climate", true); App.setLayer("stations", true); }
    if (e.type === "sido") App.setLayer("sido", true);
    if (e.type === "park") App.setLayer("parks", true);
    if (e.type === "zone" || e.type === "extreme") App.setLayer("seas", true);
    if (e.type === "mdl" || e.type === "parallel") { App.setLayer("mdl", true); App.setLayer("p38", true); }
    App.highlight([id]);
    markAnswer(id, ex || {});
  }

  function finish(ok, picked, keepView, ex) {
    const q = qs[i];
    ex = ex || {};
    answered = true;
    cancelPending();
    document.body.classList.remove("quiz-click"); // 답했으면 지도 왼쪽 버튼을 다시 보인다
    if (App.sfx) App.sfx(ok ? "ding" : "wrong");
    if (ok) score++; else wrong.push(q);
    App.progress.answer(q, ok);
    $("quizScore").textContent = `점수 ${score}`;
    $("quizOpts").querySelectorAll("button").forEach(x => (x.disabled = true));
    const fb = $("quizFeedback");
    fb.className = "quiz-feedback " + (ok ? "ok" : "bad");
    const pickedTxt = !ok && picked ? ` (고른 곳: ${picked})` : "";
    const set = q.type === "abc" ? q : choice;
    const legend = set ? `<div class="abc-legend">${set.marks.map((m, j) => `<span${j === set.a ? ' class="on"' : ""}><b>${LET[j]}</b> ${markName(m)}${j === set.a ? " (정답)" : ""}</span>`).join("")}</div>` : "";
    const ts = App.progress.tourStepFor(q);
    const more = !ok && ts && ts.tour ? `<p class="fb-more">📖 복습하기: 투어 '${ts.tour.title}' ${ts.i + 1}단계 — 퀴즈가 끝나면 오답 노트에서 바로 갈 수 있어요.</p>` : "";
    const miss = !ok && ex.at && q.type === "click" ? missInfo(q.target, ex.at) : null;
    const head = ok ? "정답!" : ex.giveUp ? "정답을 지도에 표시했어요. 이 문제는 오답 노트에 담아 둘게요." : "아쉬워요" + pickedTxt;
    fb.innerHTML = `<b>${head}</b>${miss ? `<p class="fb-dist">${miss.text}</p>` : ""}${q.explain}${legend}${more}`;
    const btn = $("quizNext");
    btn.textContent = i === qs.length - 1 ? "결과 보기" : "다음 문제";
    btn.classList.remove("hidden");
    // 카드 안의 버튼으로 답했으면(키보드·화면 읽기 프로그램) 포커스를 '다음 문제'로 잇는다
    const act = document.activeElement;
    if (!act || act === document.body || card.contains(act)) btn.focus({ preventScroll: true });
    if (keepView) return;
    try { reveal(q.type === "click" ? q.target : q.show, { miss, picked: ok ? null : picked, pickId: ex.pickId }); }
    catch (err) { console.error("[퀴즈 정답 표시]", err); } // 지도 표시가 실패해도 퀴즈는 이어 간다
  }

  $("quizOpts").addEventListener("click", e => {
    const b = e.target.closest("[data-k]");
    if (!b || answered || !qs[i]) return;
    const q = qs[i], k = +b.dataset.k;
    if (q.type === "abc" || q.type === "click") return pickAbc(k);
    $("quizOpts").querySelectorAll("button").forEach(x => {
      x.disabled = true;
      if (+x.dataset.k === q.a) { x.classList.add("correct"); tagOpt(x, "✓ 정답"); }
    });
    if (k !== q.a) { b.classList.add("wrong"); tagOpt(b, "✗ 고른 답"); }
    finish(k === q.a, null, false, k === q.a ? {} : { pickId: placeByName(q.opts[k], App.index[q.show] && App.index[q.show].type) });
  });
  $("quizOpts").addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b || answered) return;
    if (b.dataset.act === "giveup") giveUp();
    else if (b.dataset.act === "choice") startChoice();
  });

  // ---- 지도 클릭 채점: 잠깐(0.3초) 기다렸다가 한다. 두 번 눌러 확대하거나 곧바로 끌면 앞의 클릭은 채점하지 않는다 ----
  let pending = 0, clickAt = null;
  function cancelPending() { clearTimeout(pending); pending = 0; }
  if (App.map) { // 3D 지도를 열 수 없는 환경(js/map.js의 안내)에서는 지도 클릭이 없다
    App.map.on("click", e => { clickAt = e.lngLat; });
    App.map.on("dblclick", cancelPending);
    ["mousedown", "touchstart"].forEach(ev => App.map.getCanvasContainer().addEventListener(ev, cancelPending, { passive: true }));
  }
  App.quizClick = function (fs) {
    const q = qs[i];
    if (!q || q.type !== "click" || answered || choice) return;
    cancelPending();
    pending = setTimeout(() => { pending = 0; gradeClick(q, fs || []); }, 300);
  };
  // 누른 자리와 가장 가까운 점·선을 기준으로 채점한다. 누르는 허용 범위(손가락이면 더 넓다) 안에 정답이 함께 걸려도,
  // 다른 점·선이 정답보다 NEAR(px)를 넘게 더 가까우면 그것을 고른 것으로 본다. 예) 조령 문제에서 죽령 점을 바로 누르면 오답
  const NEAR = 5;
  function gradeClick(q, fs) {
    if (qs[i] !== q || answered || choice) return;
    // 아무것도 안 걸렸거나 넓은 색칠 면(유역·시·도 등)만 걸리면 채점하지 않고 다시 찾게 한다
    const hits = fs.filter(f => f && f.properties && f.properties.id && !(f.layer && /(-fill|-hatch)$/.test(f.layer.id)));
    if (!hits.length) {
      $("quizFeedback").className = "quiz-feedback tip";
      $("quizFeedback").textContent = "여기엔 고를 점이나 선이 없어요. 다시 찾아보세요.";
      return;
    }
    // 거리는 App.pick이 붙인 화면 거리(px). 점 안쪽·선 위는 0으로 본다(강 위에 찍힌 합류점 점을 함께 눌렀어도 그 강을 고른 것으로 칠 수 있게)
    const dist = f => Math.max(0, typeof f.pickDist === "number" ? f.pickDist : 0);
    const best = Math.min(...hits.map(dist));
    const mine = hits.filter(f => f.properties.id === q.target);
    const ok = mine.length > 0 && Math.min(...mine.map(dist)) - best <= NEAR;
    // 틀렸으면 가장 가까운 것(App.pick의 첫째)을 고른 것으로 알려 준다
    finish(ok, ok ? null : nameOf(hits[0].properties.id), false, ok || !clickAt ? {} : { at: [clickAt.lng, clickAt.lat] });
  }

  $("quizNext").onclick = () => {
    if (i < qs.length - 1) { i++; render(); return; }
    showResult();
  };

  function showResult() {
    const n = qs.length, hadFocus = card.contains(document.activeElement);
    App.endQuiz();
    App.progress.sessionDone();
    const pct = Math.round((score / n) * 100);
    if (App.sfx) setTimeout(() => App.sfx(pct >= 70 ? "fanfare" : "ding"), 180);
    const left = App.progress.wrongList().length;
    const msg = dueMode ? `오늘 복습 끝! ${left ? `오답 노트에 ${left}문항이 있어요.` : "다음 복습 날짜는 '오늘의 복습'에 나와요."}` : review
      ? (left ? `오답 노트에 ${left}문항이 남았어요.` : "오답 노트를 모두 비웠어요!")
      : pct >= 90 ? "지형 박사!" : pct >= 70 ? "잘했어요. 틀린 문제는 오답 노트에 모였어요." : "투어로 복습한 뒤 오답 노트로 다시 도전해 보세요.";
    $("quizHistory").innerHTML = `<div class="result" tabindex="-1"><b>${score} / ${n}</b> · ${msg}` +
      (wrong.length ? `<ul>${wrong.map(q => `<li>${q.q}</li>`).join("")}</ul>` : "") + `</div>`;
    // 휴대폰: 메뉴를 바로 펴서(App.openSheet가 inert까지 곧장 푼다) 아래 결과에 포커스를 줄 수 있게 한다
    if (window.innerWidth <= 820) { if (App.openSheet) App.openSheet(); else $("sidebar").classList.remove("collapsed"); }
    // '결과 보기'를 누른 자리(카드)가 사라지므로 결과로 포커스를 옮긴다
    const res = $("quizHistory").querySelector(".result");
    if (hadFocus && res) {
      res.focus({ preventScroll: true });
      if (window.innerWidth > 820) res.scrollIntoView({ block: "nearest" });
    }
  }

  App.endQuiz = function () {
    cancelPending();
    clearAbc();
    clearReveal();
    choice = null;
    document.body.classList.remove("quiz-mode", "quiz-click");
    card.classList.add("hidden");
    App.highlight([]);
    // 끝난 퀴즈의 문제가 나중의 지도 클릭으로 채점되지 않게 비운다 (탭·검색·오답 노트·백지도로 나갈 때도)
    qs = []; i = 0; answered = false;
  };
  $("quizQuit").onclick = () => {
    const back = card.contains(document.activeElement) && window.innerWidth > 820;
    App.endQuiz();
    if (back) $("quizStart").focus({ preventScroll: true });
  };
})();
