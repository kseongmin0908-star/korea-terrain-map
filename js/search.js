// 검색: 지명·용어를 찾아 지도로 이동하고 설명 카드를 연다. 카드 속 용어에는 뜻풀이 연결을 단다.
(function () {
  const App = window.App, G = window.GEO;
  const $ = id => document.getElementById(id);
  const TYPE = { river: "강", peak: "산", range: "산맥", baekdu: "산줄기", point: "고개·발원지", site: "지형 사례", region: "지역 이름",
    basin: "유역", subbasin: "중권역", station: "기후 지점", sido: "시·도", park: "국립공원", zone: "영역", extreme: "영토의 끝", parallel: "경계선", mdl: "경계선", term: "용어" };
  const norm = s => String(s).toLowerCase().replace(/[\s·()\-·,]/g, "");
  const items = Object.entries(App.index).map(([id, e]) => {
    const it = e.item;
    const names = [it.name].concat(it.alias || [], it.kw || []); // kw: 용어의 검색용 관련어
    return { id, type: e.type, kind: it.kindName || TYPE[e.type] || "", name: it.name, keys: names.map(norm) };
  });
  const ORDER = ["term", "river", "peak", "range", "point", "site", "region", "sido", "basin", "baekdu", "mdl", "parallel", "station", "subbasin"];

  function find(q) {
    const n = norm(q);
    if (!n) return [];
    const out = [];
    items.forEach(x => {
      let s = 99;
      x.keys.forEach((k, i) => {
        if (k === n) s = Math.min(s, i ? 1 : 0);
        else if (k.startsWith(n)) s = Math.min(s, i ? 3 : 2);
        else if (k.includes(n)) s = Math.min(s, i ? 5 : 4);
      });
      if (s < 99) out.push([s, ORDER.indexOf(x.type), x]);
    });
    out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].name.length - b[2].name.length);
    return out.slice(0, 8).map(o => o[2]);
  }

  const inp = $("searchIn"), list = $("searchList"), box = inp.closest(".search") || inp.parentNode;
  // 화면 읽기 프로그램에 찾은 결과를 알려 주는 칸(눈에는 보이지 않음)
  const status = document.createElement("div");
  status.className = "s-status";
  status.setAttribute("role", "status");
  box.appendChild(status);
  let res = [], sel = 0, moved = false, sayT = 0;
  function say(t) { clearTimeout(sayT); sayT = setTimeout(() => (status.textContent = t), 500); }
  // 콤보 상자: 목록이 열렸는지(aria-expanded), ↑↓로 고른 결과(aria-activedescendant)를 검색창에 적는다
  function close() {
    list.classList.add("hidden");
    inp.setAttribute("aria-expanded", "false");
    inp.removeAttribute("aria-activedescendant");
  }
  function draw() {
    if (!res.length) {
      list.innerHTML = inp.value.trim() ? `<div class="s-empty">찾는 이름이 없어요. 다른 낱말로 찾아보세요.</div>` : "";
      list.classList.toggle("hidden", !inp.value.trim());
      inp.setAttribute("aria-expanded", "false");
      inp.removeAttribute("aria-activedescendant");
      return;
    }
    list.innerHTML = res.map((x, i) => `<button type="button" role="option" id="s-opt-${i}" aria-selected="${i === sel}" class="s-item${i === sel ? " on" : ""}" data-i="${i}"><b>${x.name}</b><small>${x.kind}</small></button>`).join("");
    list.classList.remove("hidden");
    inp.setAttribute("aria-expanded", "true");
    if (moved) inp.setAttribute("aria-activedescendant", "s-opt-" + sel);
    else inp.removeAttribute("aria-activedescendant");
  }
  // byKey: 키보드로 골랐으면 카드 제목으로 포커스를 옮기고, 카드를 닫으면 검색창으로 돌아오게 한다
  function go(x, byKey) {
    if (!x) return;
    close();
    say("");
    inp.value = "";
    res = []; sel = 0; moved = false;
    if (!byKey) inp.blur();
    if (App.mode !== "explore") App.setMode("explore");
    App.showInfo(x.id, true);
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    if (byKey && App.focusInfo) App.focusInfo(inp);
  }
  inp.addEventListener("input", () => {
    res = find(inp.value); sel = 0; moved = false; draw();
    const x = res[0];
    say(!inp.value.trim() ? "" : x ? `검색 결과 ${res.length}개. 첫째: ${x.name}${x.kind ? ", " + x.kind : ""}. 위아래 화살표 키로 고를 수 있어요.` : "찾는 이름이 없어요.");
  });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!res.length) return;
      sel = e.key === "ArrowDown" ? Math.min(sel + 1, res.length - 1) : Math.max(sel - 1, 0);
      moved = true; draw(); e.preventDefault();
    }
    else if (e.key === "Enter") { go(res[sel], true); e.preventDefault(); }
    else if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.stopPropagation(); // 글자 사이를 움직일 때 투어 단계가 넘어가지 않게
  });
  inp.addEventListener("focus", () => { if (inp.value.trim()) draw(); });
  // 마우스·터치로 누르는 동안 검색창 포커스를 지켜 목록이 닫히지 않게 하고, 고르기는 click에서 한다(결과 버튼에서 누른 Enter도 click으로 온다)
  list.addEventListener("mousedown", e => { if (e.target.closest("[data-i]")) e.preventDefault(); });
  list.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) go(res[+b.dataset.i], e.detail === 0); });
  list.addEventListener("keydown", e => { if (e.key === "Escape") { inp.focus(); close(); } }); // 검색창으로 돌아가며 목록을 닫는다
  // 포커스가 검색창과 결과 목록 밖으로 나가면 목록을 닫는다(누르는 동작이 먼저 처리되도록 조금 기다린다)
  box.addEventListener("focusout", () => setTimeout(() => { if (!box.contains(document.activeElement)) close(); }, 200));
  document.addEventListener("click", e => { if (!e.target.closest(".search")) close(); });
  document.addEventListener("keydown", e => {
    if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") { e.preventDefault(); inp.focus(); }
  });

  // 설명 카드 속 용어에 뜻풀이 연결 (카드마다 용어당 한 번)
  const TERMS = [];
  // 같은 뜻의 말(alias)만 잇는다. 검색용 관련어(kw)는 뜻이 달라 잇지 않는다. notIn 안에 든 경우(예: 충북 영동군)는 건너뛴다
  (G.terms || []).forEach(t => [t.name].concat(t.alias || []).forEach(w => { if (w.length >= 2 && !/[ ]/.test(w) || w === t.name) TERMS.push([w, t.id, t.notIn || []]); }));
  const inside = (text, i, w, notIn) => notIn.some(c => { for (let j = text.indexOf(c); j >= 0; j = text.indexOf(c, j + 1)) if (j <= i && i + w.length <= j + c.length) return true; return false; });
  TERMS.sort((a, b) => b[0].length - a[0].length);
  function linkTerms(root, selfId) {
    const used = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest("button, h3, .kind, .easy, .term-link, .src-note, a, small") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      let text = node.nodeValue, hit = null;
      for (const [w, id, notIn] of TERMS) {
        if (id === selfId || used.has(id)) continue;
        let i = text.indexOf(w);
        while (i >= 0 && notIn.length && inside(text, i, w, notIn)) i = text.indexOf(w, i + 1);
        if (i >= 0 && (!hit || i < hit.i)) hit = { i, w, id };
      }
      if (!hit) return;
      used.add(hit.id);
      const a = document.createElement("button");
      a.type = "button"; a.className = "term-link"; a.dataset.goto = hit.id; a.textContent = hit.w;
      a.title = "용어 뜻 보기";
      const after = node.splitText(hit.i);
      after.nodeValue = after.nodeValue.slice(hit.w.length);
      node.parentNode.insertBefore(a, after);
    });
  }
  App.linkTerms = linkTerms; // 설명 페이지 생성기(tools/build-pages.js)도 같은 규칙으로 용어를 잇는다
  const show = App.showInfo;
  App.showInfo = function (id) {
    const r = show.apply(this, arguments);
    const body = $("infoBody");
    if (body) linkTerms(body, id);
    return r;
  };
})();
