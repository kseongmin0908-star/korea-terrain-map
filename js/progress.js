// 학습 기록: 퀴즈 결과·오답 노트·진도를 이 브라우저에 저장 (localStorage)
(function () {
  const G = window.GEO, App = window.App;
  const $ = id => document.getElementById(id);
  const KEY = "krTerrain.progress.v1";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let st = { q: {}, seen: {}, tours: {}, follow: {}, sessions: 0, days: {} };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = Object.assign(st, JSON.parse(raw));
  } catch (e) { /* 저장소를 쓸 수 없으면 이번 방문 동안만 기록 */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 무시 */ }
    render();
  }

  const qKey = q => q.q; // 문항 문장을 그대로 키로 사용
  // 간격 복습: 맞힐수록 다음 복습까지 간격이 길어진다 (틀리면 1단계로)
  const DAY = 864e5, GAP = [0, 1, 3, 7, 14, 30];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  Object.values(st.q).forEach(r => { // 예전 기록에 복습 단계 채우기
    if (r.box) return;
    r.box = r.wrong ? 1 : Math.min(3, Math.max(1, r.ok));
    r.due = (r.t || Date.now()) + GAP[r.box] * DAY;
  });
  st.days = st.days || {};
  function streak() {
    let n = 0; const d = new Date();
    if (!st.days[today()]) d.setDate(d.getDate() - 1); // 오늘 아직 안 했으면 어제부터 센다
    for (;;) { const k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (!st.days[k]) break; n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // 이 문항을 다시 공부할 곳: 투어 단계
  function tourStepFor(q) {
    const id = q.type === "click" ? q.target : q.type === "abc" ? (Array.isArray(q.marks[q.a]) ? null : q.marks[q.a]) : q.show;
    if (!id) return null;
    for (const t of G.tours) {
      const i = t.steps.findIndex(s => (s.hl || []).includes(id));
      if (i >= 0) return { tour: t, i, id };
    }
    return { id };
  }
  const SCOPES = [["river", "강"], ["mount", "산·산맥"], ["region", "지역 구분"], ["landform", "지형 사례"], ["climate", "기후"], ["suneung", "수능형"]];

  const P = (App.progress = {
    // 문항 하나의 결과 기록. 틀리면 오답 노트에 들어가고, 나중에 맞히면 빠진다.
    answer(q, ok) {
      const r = st.q[qKey(q)] || (st.q[qKey(q)] = { n: 0, ok: 0, wrong: false, t: 0 });
      r.n++; if (ok) r.ok++;
      r.last = ok; r.t = Date.now();
      r.wrong = !ok ? true : false;
      r.box = ok ? Math.min(5, (r.box || 0) + 1) : 1;
      r.due = Date.now() + GAP[r.box] * DAY;
      st.days[today()] = (st.days[today()] || 0) + 1;
      save();
    },
    sessionDone() { st.sessions++; save(); },
    seen(id) { if (!st.seen[id]) { st.seen[id] = Date.now(); save(); } },
    tourDone(id) { st.tours[id] = Date.now(); save(); },
    followDone(id) { st.follow[id] = Date.now(); save(); },
    dueList() {
      const now = Date.now();
      return G.quiz.filter(q => { const r = st.q[qKey(q)]; return r && r.due <= now; })
        .sort((a, b) => st.q[qKey(a)].due - st.q[qKey(b)].due);
    },
    streak,
    tourStepFor,
    wrongList() { return G.quiz.filter(q => st.q[qKey(q)] && st.q[qKey(q)].wrong); },
    // 출제 순서: 오답 > 안 푼 문제 > 맞힌 문제, 같은 무리 안에서는 무작위
    order(pool) {
      const rank = q => { const r = st.q[qKey(q)]; return !r ? 1 : r.wrong ? 0 : 2; };
      return pool.map(q => ({ q, k: rank(q) + Math.random() * 0.9 })).sort((a, b) => a.k - b.k).map(x => x.q);
    }
  });

  // ---------- 화면 ----------
  function bar(label, done, total, pct, sub) {
    const w = total ? Math.round((100 * done) / total) : 0;
    return `<div class="pg-row"><div class="pg-top"><span>${label}</span><span>${sub}</span></div>
      <div class="pg-bar"><i style="width:${w}%"></i>${pct === null ? "" : `<b style="left:${pct}%" title="정답률 ${pct}%"></b>`}</div></div>`;
  }
  function render() {
    // 퀴즈 범위별: 푼 문항 수 / 전체, 정답률
    let h = "";
    SCOPES.forEach(([k, name]) => {
      const qs = G.quiz.filter(q => q.scope === k);
      const done = qs.filter(q => st.q[qKey(q)]);
      const n = done.reduce((s, q) => s + st.q[qKey(q)].n, 0), ok = done.reduce((s, q) => s + st.q[qKey(q)].ok, 0);
      const pct = n ? Math.round((100 * ok) / n) : null;
      h += bar(name, done.length, qs.length, pct, `${done.length}/${qs.length}문항${pct === null ? "" : ` · 정답률 ${pct}%`}`);
    });
    const allIds = Object.keys(App.index).filter(id => !["station", "subbasin", "term"].includes(App.index[id].type));
    const seenN = allIds.filter(id => st.seen[id]).length;
    h += `<div class="pg-sep"></div>`;
    h += bar("지도에서 열어 본 곳", seenN, allIds.length, null, `${seenN}/${allIds.length}`);
    const tN = G.tours.filter(t => st.tours[t.id]).length, fN = G.follow.filter(f => st.follow[f.id]).length;
    h += bar("주제 투어 완주", tN, G.tours.length, null, `${tN}/${G.tours.length}`);
    h += bar("강 따라가기 완주", fN, G.follow.length, null, `${fN}/${G.follow.length}`);
    $("progressBox").innerHTML = h;

    // 오늘의 복습 · 연속 학습
    const due = P.dueList(), sk = streak();
    $("dueStart").disabled = !due.length;
    $("dueStart").textContent = due.length ? `오늘의 복습 시작 (${Math.min(10, due.length)}문제)` : "오늘 복습할 문제를 다 풀었어요";
    const next = Object.values(st.q).filter(r => r.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    $("dueInfo").innerHTML = (sk ? `<b class="streak">${sk}일 연속 공부 중</b> · ` : "") +
      (due.length ? `복습할 때가 된 문제 <b>${due.length}개</b>` : next ? `다음 복습: ${Math.max(1, Math.ceil((next.due - Date.now()) / DAY))}일 뒤` : "퀴즈를 풀면 복습 일정이 생겨요");

    // 오답 노트
    const wl = P.wrongList();
    $("wrongCount").textContent = wl.length ? `${wl.length}문항` : "";
    $("reviewStart").disabled = !wl.length;
    $("reviewStart").textContent = wl.length ? `오답만 다시 풀기 (${Math.min(10, wl.length)}문제)` : "오답 노트가 비어 있어요";
    $("wrongList").innerHTML = wl.length
      ? wl.sort((a, b) => st.q[qKey(b)].t - st.q[qKey(a)].t).map((q, i) => {
          const r = st.q[qKey(q)];
          const mk = q.type === "abc" ? q.marks[q.a] : null;
          const ans = q.type === "mc" ? q.opts[q.a] : q.type === "abc" ? (Array.isArray(mk) ? mk[0] : (App.index[mk] ? App.index[mk].item.name : ""))
            : (App.index[q.target] ? App.index[q.target].item.name : "");
          const ts = tourStepFor(q);
          return `<details class="wn"><summary>${esc(q.q)} <em>틀림 ${r.n - r.ok}회</em></summary>
            <p><b>정답: ${esc(ans)}</b><br>${esc(q.explain)}</p>
            ${ts && ts.id && App.index[ts.id] ? `<button class="chip" data-wshow="${esc(ts.id)}">지도에서 보기</button>` : ""}
            ${ts && ts.tour ? `<button class="chip" data-wtour="${ts.tour.id}" data-wstep="${ts.i}">투어로 복습: ${esc(ts.tour.title)} ${ts.i + 1}단계</button>` : ""}</details>`;
        }).join("")
      : `<p class="hint">틀린 문제가 여기에 모입니다. 다시 풀어서 맞히면 자동으로 빠집니다.</p>`;
  }

  $("wrongList").addEventListener("click", e => {
    const b = e.target.closest("[data-wshow]");
    if (!b || !b.dataset.wshow) return;
    App.setMode("explore");
    App.showInfo(b.dataset.wshow, true);
  });
  $("reviewStart").onclick = () => App.startQuiz("review");
  $("dueStart").onclick = () => App.startQuiz("due");
  $("wrongList").addEventListener("click", e => {
    const b = e.target.closest("[data-wtour]");
    if (!b) return;
    App.setMode("tour");
    App.startTour(b.dataset.wtour, +b.dataset.wstep);
  });

  // 기록 지우기: 페이지 안에서 한 번 더 확인
  $("progressReset").onclick = () => $("resetConfirm").classList.remove("hidden");
  $("resetNo").onclick = () => $("resetConfirm").classList.add("hidden");
  $("resetYes").onclick = () => {
    st = { q: {}, seen: {}, tours: {}, follow: {}, sessions: 0, days: {} };
    save();
    $("resetConfirm").classList.add("hidden");
  };

  render();
})();
