// 학습 기록: 퀴즈 결과·오답 노트·진도를 이 브라우저에 저장 (localStorage)
(function () {
  const G = window.GEO, App = window.App;
  const $ = id => document.getElementById(id);
  const KEY = "krTerrain.progress.v1";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let st = { q: {}, seen: {}, tours: {}, follow: {}, sessions: 0, days: {} };
  // 저장이 막힌 브라우저(시크릿 창, 저장 공간 꽉 참, 쿠키·사이트 데이터 차단 등)에서는 이번 방문 동안만 기록하고, 한 번 알려 준다
  let saveOk = true, warned = false, raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { saveOk = false; }
  try { if (raw) st = Object.assign(st, JSON.parse(raw)); } catch (e) { /* 망가진 기록은 버리고 새로 시작 */ }
  ["q", "seen", "tours", "follow", "days"].forEach(k => { if (!st[k] || typeof st[k] !== "object") st[k] = {}; });
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); saveOk = true; }
    catch (e) { saveOk = false; warnOnce(); }
  }
  function save() {
    persist();
    render();
  }
  // 알림 띠(한 번만): 공유 알림과 같은 모양
  const toast = document.createElement("div");
  toast.className = "toast hidden";
  toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  function warnOnce() {
    if (warned) return;
    warned = true;
    toast.innerHTML = "<b>이 브라우저에서는 학습 기록이 저장되지 않아요.</b> 이 창을 닫으면 푼 문제와 진도가 사라져요.";
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 8000);
  }

  // 기록의 열쇠: 문항마다 바뀌지 않는 번호(id). 문장을 고쳐도 기록이 그대로 이어진다 (번호가 없는 문항만 문장을 쓴다)
  const qKey = q => q.id || q.q;
  // 예전에는 문항 문장을 열쇠로 썼다. 그 기록을 번호로 옮긴다. 문장이 바뀐 문항은 예전 문장도 함께 찾는다.
  const OLD_TEXT = {
    "지리산 서쪽·남쪽을 감싸 흐르며 하류가 전남·경남 경계가 되는 강을 클릭하세요.": "q004",
    "한강 유역과 금강 유역을 대체로 가르는 차령산맥을 클릭하세요.": "q010",
    "전라북도와 전라남도를 가르는 노령산맥을 클릭하세요.": "q011",
    "겨울 북서 계절풍이 만든 우리나라 최대의 해안 사구를 클릭하세요.": "q042"
  };
  // 같은 문항의 기록이 둘이면 푼 횟수는 더하고, 복습 단계·날짜는 더 최근에 푼 기록을 따른다
  function mergeRec(a, b) {
    const recent = (b.t || 0) > (a.t || 0) ? b : a;
    return Object.assign({}, recent, { n: (a.n || 0) + (b.n || 0), ok: (a.ok || 0) + (b.ok || 0) });
  }
  function migrateKeys() {
    const toId = {}, has = {};
    G.quiz.forEach(q => { if (q.id) { toId[q.q] = q.id; has[q.id] = true; } });
    Object.keys(OLD_TEXT).forEach(s => { if (has[OLD_TEXT[s]] && !toId[s]) toId[s] = OLD_TEXT[s]; });
    let moved = false;
    Object.keys(st.q).forEach(k => {
      const id = toId[k];
      if (!id || id === k) return;
      const r = st.q[k];
      delete st.q[k];
      st.q[id] = st.q[id] ? mergeRec(st.q[id], r) : r;
      moved = true;
    });
    return moved;
  }

  // 간격 복습: 맞힐수록 다음 복습까지 간격이 길어진다 (틀리면 1단계로)
  // 복습일은 시각이 아니라 날짜로 센다: 푼 날로부터 N일 뒤 0시(이 기기의 시각 기준)부터 복습할 때가 된다
  const DAY = 864e5, GAP = [0, 1, 3, 7, 14, 30];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const dayStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const dueAt = (t, box) => {
    const d = new Date(t), gap = GAP[Math.max(0, Math.min(GAP.length - 1, box | 0))];
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + gap).getTime();
  };
  let changed = migrateKeys();
  Object.values(st.q).forEach(r => {
    if (!r || typeof r !== "object") return;
    if (!r.box) r.box = r.wrong ? 1 : Math.min(3, Math.max(1, r.ok || 0)); // 예전 기록에 복습 단계 채우기
    // 예전 복습일(푼 시각 + N×24시간)은 그날 0시로 맞춘다
    const due = typeof r.due === "number" && isFinite(r.due) ? dayStart(r.due) : dueAt(r.t || Date.now(), r.box);
    if (due !== r.due) { r.due = due; changed = true; }
  });
  if (changed && saveOk) persist();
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
      r.due = dueAt(r.t, r.box); // 1·3·7·14·30일 뒤 그날 0시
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
  // '내 학습 진도' 아래 안내: 저장이 막혀 있는 동안만 보인다
  const warnEl = document.createElement("p");
  warnEl.className = "hint pg-warn hidden";
  warnEl.textContent = "이 브라우저에서는 학습 기록이 저장되지 않아요(시크릿 창이거나 사이트 데이터 저장이 막혀 있을 수 있어요). 이 창을 닫으면 기록이 사라져요.";
  if ($("progressBox")) $("progressBox").before(warnEl);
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

    // 오늘의 복습 · 연속 학습 (지금 있는 문항의 기록만 센다)
    const due = P.dueList(), sk = streak();
    const recs = G.quiz.map(q => st.q[qKey(q)]).filter(r => r && isFinite(r.due));
    $("dueStart").disabled = !due.length;
    $("dueStart").textContent = due.length ? `오늘의 복습 시작 (${Math.min(10, due.length)}문제)`
      : recs.length ? "오늘은 복습할 문제가 없어요" : "아직 복습할 문제가 없어요 — 퀴즈를 먼저 풀어 보세요";
    let info = "퀴즈에서 푼 문제가 날짜에 맞춰 여기에 다시 나와요.";
    if (due.length) info = `복습할 때가 된 문제 <b>${due.length}개</b>`;
    else if (recs.length) { // 복습일은 0시로 맞춰져 있으므로 날짜 차이로 센다
      const next = Math.min(...recs.map(r => r.due)), d = Math.round((next - dayStart(Date.now())) / DAY);
      info = `다음 복습: <b>${d <= 1 ? "내일" : d + "일 뒤"}</b> (${recs.filter(r => r.due === next).length}문제)`;
    }
    $("dueInfo").innerHTML = (sk ? `<b class="streak">${sk}일 연속 공부 중</b> · ` : "") + info;
    warnEl.classList.toggle("hidden", saveOk);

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
