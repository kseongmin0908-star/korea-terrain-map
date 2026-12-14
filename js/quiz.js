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

  let review = false;
  App.startQuiz = function (mode) {
    review = mode === "review";
    if (App.base === "vmap") App.setBase("map"); // 지명이 보이면 답이 드러나므로 퀴즈에서는 지형 바탕으로
    const pool = review ? App.progress.wrongList() : G.quiz.filter(q => scope === "all" || q.scope === scope);
    if (!pool.length) return;
    // 오답·안 푼 문제를 먼저 고르고, 고른 10문제의 순서는 섞는다
    qs = shuffle(App.progress.order(pool).slice(0, 10));
    i = 0; score = 0; wrong = [];
    App.hideInfo();
    ["rivers", "ranges", "peaks", "points", "sites"].forEach(k => App.setLayer(k, true));
    App.setLayer("regions", false);
    App.setLayer("climate", false);
    App.setLayer("baekdu", false);
    document.body.classList.add("quiz-mode");
    card.classList.remove("hidden");
    $("quizHistory").innerHTML = "";
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    render();
  };

  function render() {
    const q = qs[i];
    answered = false;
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
    if (q.type === "mc") {
      const order = shuffle(q.opts.map((o, k) => k));
      $("quizOpts").innerHTML = order.map(k => `<button data-k="${k}">${q.opts[k]}</button>`).join("");
    } else {
      App.setLayer("climate", false); // 기후 지점이 클릭을 가로채지 않도록
      $("quizOpts").innerHTML = `<div class="quiz-click-hint">지도에서 위치를 찾아 클릭하세요. 확대·회전해도 됩니다.</div>`;
      const c = App.coordsOf(q.target);
      const north = c.some(p => p[1] > 38.6);
      App.map.flyTo(Object.assign({ duration: 1400 }, north ? VIEW_NORTH : VIEW_SOUTH));
    }
  }

  function reveal(id) {
    if (!id || !App.index[id]) return;
    const e = App.index[id];
    if (e.type === "region") App.setLayer("regions", true);
    if (e.type === "baekdu") App.setLayer("baekdu", true);
    if (e.type === "station") App.setLayer("climate", true);
    App.highlight([id]);
    App.flyToIds([id], { duration: 1400 });
  }

  function finish(ok, picked) {
    const q = qs[i];
    answered = true;
    if (ok) score++; else wrong.push(q);
    App.progress.answer(q, ok);
    $("quizScore").textContent = `점수 ${score}`;
    const fb = $("quizFeedback");
    fb.className = "quiz-feedback " + (ok ? "ok" : "bad");
    const pickedTxt = !ok && picked ? ` (고른 곳: ${picked})` : "";
    fb.innerHTML = `<b>${ok ? "정답!" : "아쉬워요" + pickedTxt}</b>${q.explain}`;
    reveal(q.type === "click" ? q.target : q.show);
    const btn = $("quizNext");
    btn.textContent = i === qs.length - 1 ? "결과 보기" : "다음 문제";
    btn.classList.remove("hidden");
  }

  $("quizOpts").addEventListener("click", e => {
    const b = e.target.closest("[data-k]");
    if (!b || answered) return;
    const q = qs[i], k = +b.dataset.k;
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
    const left = App.progress.wrongList().length;
    const msg = review
      ? (left ? `오답 노트에 ${left}문항이 남았어요.` : "오답 노트를 모두 비웠어요!")
      : pct >= 90 ? "지형 박사!" : pct >= 70 ? "잘했어요. 틀린 문제는 오답 노트에 모였어요." : "투어로 복습한 뒤 오답 노트로 다시 도전해 보세요.";
    $("quizHistory").innerHTML = `<div class="result"><b>${score} / ${qs.length}</b> · ${msg}` +
      (wrong.length ? `<ul>${wrong.map(q => `<li>${q.q}</li>`).join("")}</ul>` : "") + `</div>`;
    if (window.innerWidth <= 820) $("sidebar").classList.remove("collapsed");
  }

  App.endQuiz = function () {
    document.body.classList.remove("quiz-mode");
    card.classList.add("hidden");
    App.highlight([]);
    qs = qs || [];
  };
  $("quizQuit").onclick = () => { App.endQuiz(); qs = []; };
})();
