// 지도 퀴즈
(function () {
  const G = window.GEO, App = window.App;
  const $ = id => document.getElementById(id);
  const card = $("quizCard");
  let scope = "all", qs = [], i = 0, score = 0, answered = false, wrong = [];

  const shuffle = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const nameOf = id => (App.index[id] ? App.index[id].item.name : id);

  $("quizScope").addEventListener("click", e => {
    const b = e.target.closest("[data-scope]");
    if (!b) return;
    scope = b.dataset.scope;
    $("quizScope").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  });
  $("quizStart").onclick = () => App.startQuiz();

  const VIEW_SOUTH = { center: [127.7, 36.1], zoom: 6.3, pitch: 40, bearing: 0 };
  const VIEW_NORTH = { center: [127.6, 39.3], zoom: 5.3, pitch: 35, bearing: 0 };

  let review = false, dueMode = false;
  App.startQuiz = function (mode) {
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
  function pickAbc(k) {
    const q = qs[i];
    if (!q || q.type !== "abc" || answered) return;
    $("quizOpts").querySelectorAll("button").forEach(x => {
      x.disabled = true;
      if (+x.dataset.k === q.a) x.classList.add("correct");
      if (+x.dataset.k === k && k !== q.a) x.classList.add("wrong");
    });
    abcMarks.forEach((m, j) => {
      const el = m.getElement();
      el.classList.add("done");
      if (j === q.a) el.classList.add("ok");
      else if (j === k) el.classList.add("bad");
      el.querySelector("span").textContent = markName(q.marks[j]);
    });
    const ans = q.marks[q.a];
    if (!Array.isArray(ans)) App.highlight([ans]);
    finish(k === q.a, k !== q.a ? LET[k] : null, true);
  }

  function render() {
    const q = qs[i];
    answered = false;
    clearAbc();
    App.highlight([]);
    document.querySelectorAll(".lbl-keep").forEach(el => el.classList.remove("lbl-keep"));
    $("quizProg").textContent = `${i + 1} / ${qs.length}`;
    $("quizScore").textContent = `점수 ${score}`;
    $("quizQ").textContent = q.q;
    // 기후 그래프 문항: 그래프를 보여 주고 지점 이름은 숨긴다
    let gbox = $("quizGraph");
    if (!gbox) { gbox = document.createElement("div"); gbox.id = "quizGraph"; $("quizQ").after(gbox); }
    gbox.innerHTML = q.graph && App.climateGraph ? App.climateGraph(q.graph) : "";
    $("quizFeedback").className = "quiz-feedback";
    $("quizFeedback").innerHTML = "";
    $("quizNext").classList.add("hidden");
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
      $("quizOpts").innerHTML = `<div class="quiz-click-hint">지도에서 위치를 찾아 클릭하세요. 확대·회전해도 됩니다.</div>`;
      const c = App.coordsOf(q.target);
      const north = c.some(p => p[1] > 38.6);
      // 남한(또는 북한) 전체가 카드 밖 보이는 곳에 들어오게: 화면이 좁으면 그만큼 더 멀리서 본다
      App.camTo(Object.assign({ duration: 1400, fit: north ? [[124.2, 37.4], [130.9, 43.05]] : [[125.6, 34.2], [130.95, 38.65]] }, north ? VIEW_NORTH : VIEW_SOUTH));
    }
  }

  function reveal(id) {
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
    App.flyToIds([id], { duration: 1400 });
  }

  function finish(ok, picked, keepView) {
    const q = qs[i];
    answered = true;
    if (App.sfx) App.sfx(ok ? "ding" : "wrong");
    if (ok) score++; else wrong.push(q);
    App.progress.answer(q, ok);
    $("quizScore").textContent = `점수 ${score}`;
    const fb = $("quizFeedback");
    fb.className = "quiz-feedback " + (ok ? "ok" : "bad");
    const pickedTxt = !ok && picked ? ` (고른 곳: ${picked})` : "";
    const legend = q.type === "abc" ? `<div class="abc-legend">${q.marks.map((m, j) => `<span${j === q.a ? ' class="on"' : ""}><b>${LET[j]}</b> ${markName(m)}</span>`).join("")}</div>` : "";
    const ts = App.progress.tourStepFor(q);
    const more = !ok && ts && ts.tour ? `<p class="fb-more">📖 복습하기: 투어 '${ts.tour.title}' ${ts.i + 1}단계 — 퀴즈가 끝나면 오답 노트에서 바로 갈 수 있어요.</p>` : "";
    fb.innerHTML = `<b>${ok ? "정답!" : "아쉬워요" + pickedTxt}</b>${q.explain}${legend}${more}`;
    if (!keepView) reveal(q.type === "click" ? q.target : q.show);
    const btn = $("quizNext");
    btn.textContent = i === qs.length - 1 ? "결과 보기" : "다음 문제";
    btn.classList.remove("hidden");
  }

  $("quizOpts").addEventListener("click", e => {
    const b = e.target.closest("[data-k]");
    if (!b || answered) return;
    const q = qs[i], k = +b.dataset.k;
    if (q.type === "abc") return pickAbc(k);
    $("quizOpts").querySelectorAll("button").forEach(x => {
      x.disabled = true;
      if (+x.dataset.k === q.a) x.classList.add("correct");
    });
    if (k !== q.a) b.classList.add("wrong");
    finish(k === q.a);
  });

  App.quizClick = function (fs) {
    const q = qs[i];
    if (!q || q.type !== "click" || answered) return;
    const ids = fs.map(f => f.properties.id);
    const ok = ids.includes(q.target);
    finish(ok, ok ? null : (ids.length ? nameOf(ids[0]) : "빈 곳"));
  };

  $("quizNext").onclick = () => {
    if (i < qs.length - 1) { i++; render(); return; }
    showResult();
  };

  function showResult() {
    App.endQuiz();
    App.progress.sessionDone();
    const pct = Math.round((score / qs.length) * 100);
    if (App.sfx) setTimeout(() => App.sfx(pct >= 70 ? "fanfare" : "ding"), 180);
    const left = App.progress.wrongList().length;
    const msg = dueMode ? `오늘 복습 끝! ${left ? `오답 노트에 ${left}문항이 있어요.` : "다음 복습 날짜는 '오늘의 복습'에 나와요."}` : review
      ? (left ? `오답 노트에 ${left}문항이 남았어요.` : "오답 노트를 모두 비웠어요!")
      : pct >= 90 ? "지형 박사!" : pct >= 70 ? "잘했어요. 틀린 문제는 오답 노트에 모였어요." : "투어로 복습한 뒤 오답 노트로 다시 도전해 보세요.";
    $("quizHistory").innerHTML = `<div class="result"><b>${score} / ${qs.length}</b> · ${msg}` +
      (wrong.length ? `<ul>${wrong.map(q => `<li>${q.q}</li>`).join("")}</ul>` : "") + `</div>`;
    if (window.innerWidth <= 820) $("sidebar").classList.remove("collapsed");
  }

  App.endQuiz = function () {
    clearAbc();
    document.body.classList.remove("quiz-mode");
    card.classList.add("hidden");
    App.highlight([]);
    qs = qs || [];
  };
  $("quizQuit").onclick = () => { App.endQuiz(); qs = []; };
})();
