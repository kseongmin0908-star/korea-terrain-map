// 학습 기록: 퀴즈 결과·오답 노트·진도를 이 브라우저에 저장 (localStorage)
(function () {
  const G = window.GEO, App = window.App;
  const $ = id => document.getElementById(id);
  const KEY = "krTerrain.progress.v1";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let st = { q: {}, seen: {}, tours: {}, follow: {}, sessions: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = Object.assign(st, JSON.parse(raw));
  } catch (e) { /* 저장소를 쓸 수 없으면 이번 방문 동안만 기록 */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 무시 */ }
    render();
  }

  const qKey = q => q.q; // 문항 문장을 그대로 키로 사용
  const SCOPES = [["river", "강"], ["mount", "산·산맥"], ["region", "지역 구분"], ["landform", "지형 사례"], ["climate", "기후"], ["suneung", "수능형"]];

  const P = (App.progress = {
    // 문항 하나의 결과 기록. 틀리면 오답 노트에 들어가고, 나중에 맞히면 빠진다.
    answer(q, ok) {
      const r = st.q[qKey(q)] || (st.q[qKey(q)] = { n: 0, ok: 0, wrong: false, t: 0 });
      r.n++; if (ok) r.ok++;
      r.last = ok; r.t = Date.now();
      r.wrong = !ok ? true : false;
      save();
    },
    sessionDone() { st.sessions++; save(); },
    seen(id) { if (!st.seen[id]) { st.seen[id] = Date.now(); save(); } },
    tourDone(id) { st.tours[id] = Date.now(); save(); },
    followDone(id) { st.follow[id] = Date.now(); save(); },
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

    // 오답 노트
    const wl = P.wrongList();
    $("wrongCount").textContent = wl.length ? `${wl.length}문항` : "";
    $("reviewStart").disabled = !wl.length;
    $("reviewStart").textContent = wl.length ? `오답만 다시 풀기 (${Math.min(10, wl.length)}문제)` : "오답 노트가 비어 있어요";
    $("wrongList").innerHTML = wl.length
      ? wl.sort((a, b) => st.q[qKey(b)].t - st.q[qKey(a)].t).map((q, i) => {
          const r = st.q[qKey(q)];
          const ans = q.type === "mc" ? q.opts[q.a] : (App.index[q.target] ? App.index[q.target].item.name : "");
          return `<details class="wn"><summary>${esc(q.q)} <em>틀림 ${r.n - r.ok}회</em></summary>
            <p><b>정답: ${esc(ans)}</b><br>${esc(q.explain)}</p>
            <button class="chip" data-wshow="${esc(q.type === "click" ? q.target : q.show || "")}">지도에서 보기</button></details>`;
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

  // 기록 지우기: 페이지 안에서 한 번 더 확인
  $("progressReset").onclick = () => $("resetConfirm").classList.remove("hidden");
  $("resetNo").onclick = () => $("resetConfirm").classList.add("hidden");
  $("resetYes").onclick = () => {
    st = { q: {}, seen: {}, tours: {}, follow: {}, sessions: 0 };
    save();
    $("resetConfirm").classList.add("hidden");
  };

  render();
})();
