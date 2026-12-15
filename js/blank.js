// 백지도 연습: 이름을 지운 지도에 번호만 찍고, 그 자리의 이름을 직접 써 넣는다
(function () {
  const App = window.App, G = window.GEO;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SETS = {
    rivers: { name: "강", layers: ["rivers", "ranges"], ids: ["amnok", "duman", "cheongcheon", "daedong", "imjin", "bukhan", "namhan", "hangang", "geumgang", "mangyeong", "yeongsan", "seomjin", "nakdong", "namgang", "hyeongsan"] },
    ranges: { name: "산맥", layers: ["ranges", "rivers"], ids: ["nangnim", "hamgyeong", "macheollyeong", "gangnam", "myohyang", "myeorak", "gwangju", "taebaek", "charyeong", "sobaek", "noryeong"] },
    peaks: { name: "산", layers: ["peaks", "ranges", "rivers"], ids: ["baekdu", "gwanmo", "nangnimsan", "geumgangsan", "seorak", "odae", "taebaeksan", "sobaeksan", "songni", "deogyu", "jiri", "halla", "bukhansan", "gyeryong", "mudeung"] },
    points: { name: "고개·발원지", layers: ["points", "ranges", "rivers"], ids: ["cheollyeong", "daegwallyeong", "jukryeong", "joryeong", "chupungnyeong", "yuksimnyeong", "geomryongso", "hwangji", "tteunbong", "dumulmeori", "uirimji", "byeokgolje"] }
  };
  const norm = s => String(s).replace(/[\s·()\-]/g, "").toLowerCase();
  // 맞게 볼 답: 원래 이름, 괄호 안팎, '산맥·산·강' 없이 쓴 것
  function accepts(name) {
    const a = new Set([norm(name)]);
    const m = name.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (m) { a.add(norm(m[1])); a.add(norm(m[2])); }
    [...a].forEach(x => { const y = x.replace(/(산맥|산|강)$/, ""); if (y.length >= 1 && y !== x) a.add(y); });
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
    <p class="hint">이름이 지워진 지도에 번호만 찍혀 있어요. 그 자리의 이름을 직접 써 넣으세요. 고르기보다 훨씬 오래 기억에 남아요.</p>
    <div class="blank-sets">${Object.entries(SETS).map(([k, s]) => `<button data-blank="${k}">${s.name} <small>${s.ids.length}곳</small></button>`).join("")}</div>
    <div id="blankBest" class="hint"></div>`;
  $("quizHistory").after(box);

  const card = document.createElement("article");
  card.className = "card quiz-card blank-card hidden";
  card.id = "blankCard";
  card.innerHTML = `<div class="tour-head"><span id="blankTitle"></span><span id="blankScore"></span></div>
    <p class="hint" style="margin:4px 0 8px">번호를 누르면 그 자리로 갑니다. 다 쓰면 '채점하기'를 누르세요.</p>
    <ol id="blankList" class="blank-list"></ol>
    <div class="tour-nav"><button id="blankQuit" class="ghost">그만하기</button><button id="blankCheck" class="primary">채점하기</button></div>`;
  document.querySelector(".map-wrap").appendChild(card);

  const BEST = "krTerrain.blankBest.v1";
  let best = {};
  try { best = JSON.parse(localStorage.getItem(BEST) || "{}"); } catch (e) { /* 무시 */ }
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
    App.hideInfo();
    cur = k; checked = false; clear();
    ["rivers", "ranges", "peaks", "points", "sites", "regions", "basins", "climate", "baekdu", "sido", "p38", "mdl"].forEach(l => App.setLayer(l, set.layers.includes(l)));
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
      el.addEventListener("click", () => focusN(i, false));
      marks.push(new maplibregl.Marker({ element: el }).setLngLat(p).addTo(App.map));
    });
    card.classList.remove("hidden");
    $("blankCheck").textContent = "채점하기";
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const narrow = window.innerWidth <= 820;
    App.map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], {
      padding: narrow ? { top: window.innerHeight * 0.5, bottom: 40, left: 30, right: 30 } : { top: 60, bottom: 60, left: 60, right: 480 }, pitch: 15, bearing: 0, duration: 1200 });
    setTimeout(() => focusN(0, true), 50);
  }
  function focusN(i, noFly) {
    const li = $("blankList").children[i];
    if (!li) return;
    marks.forEach((m, j) => m.getElement().classList.toggle("on", j === i));
    if (!checked) li.querySelector("input").focus();
    if (!noFly) App.map.easeTo({ center: marks[i].getLngLat(), duration: 600 });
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
  box.addEventListener("click", e => { const b = e.target.closest("[data-blank]"); if (b) start(b.dataset.blank); });
  $("blankCheck").onclick = check;
  $("blankQuit").onclick = quit;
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
})();
