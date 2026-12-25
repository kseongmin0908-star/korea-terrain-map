// 모드 전환과 공통 조작
(function () {
  const App = window.App;
  const $ = id => document.getElementById(id);
  const sheet = $("sidebar"), handle = $("sheetHandle");
  const narrowMq = matchMedia("(max-width: 820px)"); // css/style.css의 휴대폰 화면 기준과 같은 값
  const isNarrow = () => narrowMq.matches;
  const tabs = [...document.querySelectorAll(".mode-btn")];
  const layerBoxes = () => [...document.querySelectorAll("input[data-layer]")];
  // 접힌 손잡이에 적는 메뉴 내용 (모드마다)
  const SHEET_HINT = { explore: "화면 설정 · 보일 것 · 단면도 · 목록", tour: "주제 투어 · 강 따라가기", quiz: "퀴즈 · 복습 · 오답 노트" };

  // ---------- 탐색 화면 기억 ----------
  // 투어·퀴즈·백지도·강 따라가기는 층(체크)을 바꾸므로, 탐색을 떠날 때 모습을 적어 두었다가 돌아오면 그대로 되돌린다
  let saved = null;
  function rememberExplore() {
    saved = {
      layers: layerBoxes().map(cb => [cb.dataset.layer, cb.checked]),
      base: App.base || "map",
      flat: App.isFlat ? App.isFlat() : false,
      pitch: App.isFlat ? App.map.getPitch() : 0,
      clim: App.getClimateVar ? App.getClimateVar() : null
    };
  }
  function restoreExplore() {
    if (!saved) { layerBoxes().forEach(cb => App.setLayer(cb.dataset.layer, cb.checked)); return; }
    // 강과 '흐르는 방향'을 함께 되돌려야 화살표도 체크대로 다시 보인다(App.setLayer가 둘을 같이 본다)
    saved.layers.forEach(([k, on]) => App.setLayer(k, on));
    if ((App.base || "map") !== saved.base && App.setBase) App.setBase(saved.base);
    if (saved.clim && App.setClimateVar && App.getClimateVar() !== saved.clim) App.setClimateVar(saved.clim);
    // '보는 각도'도 되돌린다: 투어는 지도를 기울이고, 퀴즈·백지도는 자리가 잘 보이게 눕힌다
    if (App.isFlat) {
      const moving = App.map.isMoving();
      // 평면으로 보던 사람: 천천히 눕히면(easeTo) 뒤이어 떠나는 검색·목록의 이동이 '아직 기울어져 있다'고 읽어 다시 기울이므로 바로 눕힌다
      if (saved.flat) { if (moving || !App.isFlat()) App.map.jumpTo({ pitch: 0, bearing: 0 }); }
      // 비스듬히 보던 사람: 눈에 띄게 납작해졌을 때만(투어가 더 기울인 것은 그대로 둔다)
      else if (moving || App.map.getPitch() < saved.pitch - 10) App.camTo({ pitch: saved.pitch, duration: 500 }, "ease");
    }
    saved = null;
  }

  // ---------- 모드 탭 ----------
  function markTabs(mode) {
    tabs.forEach(b => {
      const on = b.dataset.mode === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  const scrollAt = {}; // 모드마다 메뉴를 어디까지 내렸는지. 다른 모드에서 내려 둔 만큼 밀린 채로 목록이 열리지 않게 한다
  App.setMode = function (mode) {
    const from = App.mode;
    if (from !== mode) scrollAt[from] = sheet.scrollTop;
    if (from === "explore" && mode !== "explore") rememberExplore();
    if (App.mode === "tour" && mode !== "tour") { App.endTour(); App.endFollow && App.endFollow(); }
    if (App.mode === "quiz" && mode !== "quiz") App.endQuiz();
    if (mode !== "explore" && App.profile) App.profile.clear();
    App.mode = mode;
    markTabs(mode);
    ["explore", "tour", "quiz"].forEach(m => $("panel-" + m).classList.toggle("hidden", m !== mode));
    if (from !== mode) sheet.scrollTop = scrollAt[mode] || 0;
    App.hideInfo();
    if (mode === "explore") {
      if (from !== "explore") restoreExplore();
      else layerBoxes().forEach(cb => App.setLayer(cb.dataset.layer, cb.checked));
    }
    setSheet(true);
    syncSheet();
  };
  tabs.forEach(b => (b.onclick = () => App.setMode(b.dataset.mode)));
  markTabs(App.mode);
  ["explore", "tour", "quiz"].forEach(m => {
    const p = $("panel-" + m);
    if (p) { p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", "tab-" + m); }
  });
  // ←/→·Home/End는 탭 사이로 포커스만 옮긴다. 모드를 바꾸면 투어·퀴즈가 끝나므로 Enter·Space로 눌러야 바뀐다
  const tablist = document.querySelector(".modes");
  if (tablist) tablist.addEventListener("keydown", e => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const n = tabs.length;
    const j = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    e.stopPropagation(); // 투어 중이라도 ←/→로 단계가 넘어가지 않게
    tabs[j].focus();
  });

  document.querySelectorAll("input[data-layer]").forEach(cb =>
    cb.addEventListener("change", () => App.setLayer(cb.dataset.layer, cb.checked)));

  $("baseSeg").addEventListener("click", e => {
    const b = e.target.closest("[data-base]");
    if (b) App.setBase(b.dataset.base);
  });
  $("exag").addEventListener("input", e => App.setExaggeration(parseFloat(e.target.value)));

  // 접힌 묶음을 펴면 내용이 메뉴 아래쪽에 가려 안 보이기 쉽다. 편 묶음이 되도록 다 보이게 메뉴를 올려 준다
  App.revealFold = function (fold) {
    const box = sheet.getBoundingClientRect(), d = fold.getBoundingClientRect();
    const foot = sheet.querySelector(".menu-foot"), stuck = foot && getComputedStyle(foot).position === "sticky";
    const top = box.top + (isNarrow() && handle ? handle.offsetHeight : 0);
    const over = d.bottom - (box.bottom - (stuck ? foot.offsetHeight : 0));
    if (over > 0) sheet.scrollBy({ top: Math.min(over, d.top - top),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  $("panel-explore").addEventListener("click", e => {
    const sm = e.target.closest("summary"); // 묶음 안의 작은 목록(강·산맥 이름 등)도 함께
    if (!sm || sm.parentElement.open) return; // 펴져 있던 것은 이번에 접힌다
    setTimeout(() => App.revealFold(sm.parentElement), 0);
  });

  // ---------- 휴대폰 아래 메뉴(시트) ----------
  function setSheet(open) { sheet.classList.toggle("collapsed", !open); }
  function syncSheet() {
    const open = !isNarrow() || !sheet.classList.contains("collapsed");
    const a = document.activeElement, had = a && a !== handle && sheet.contains(a) ? a : null;
    if (handle) {
      // 단면도 점을 찍는 동안에는 메뉴 속 안내 문장을 손잡이에 보여 준다(메뉴가 접혀도 읽히게)
      const hint = $("profileHint"), pf = App.profile && App.profile.armed && hint ? hint.textContent.trim() : "";
      const t = handle.querySelector(".sh-t"), s = handle.querySelector(".sh-sub"), ar = handle.querySelector(".sh-arrow");
      handle.setAttribute("aria-expanded", String(open));
      if (t) t.textContent = open ? "메뉴 접기" : "메뉴";
      if (s) { s.textContent = open ? "" : pf || SHEET_HINT[App.mode] || ""; s.classList.toggle("sh-tip", !open && !!pf); }
      if (ar) ar.textContent = open ? "▼" : "▲";
    }
    // 접힌 메뉴 속으로는 Tab이 들어가지 않게 막는다(손잡이만 남긴다)
    [...sheet.children].forEach(el => { if (el !== handle) el.toggleAttribute("inert", !open); });
    // 메뉴 속에 있던 포커스가 갈 곳을 잃으면 손잡이로 옮긴다(다른 코드가 카드 등으로 옮겼으면 그대로 둔다)
    if (!open && had && handle) setTimeout(() => {
      if (!isNarrow() || !sheet.classList.contains("collapsed")) return;
      const now = document.activeElement;
      if (!now || now === document.body || now === had || (sheet.contains(now) && now !== handle)) handle.focus({ preventScroll: true });
    }, 0);
  }
  // 다른 파일들도 class로 접고 펴므로, class가 바뀔 때마다 손잡이 글자·aria-expanded·inert를 맞춘다
  new MutationObserver(syncSheet).observe(sheet, { attributes: true, attributeFilter: ["class"], childList: true });
  // 메뉴를 펴고 inert를 곧바로 푼다. 위의 감시는 클릭 처리가 끝난 뒤에야 돌아서, 편 직후 메뉴 속으로 포커스를 옮길 때는 이것을 쓴다
  App.openSheet = function () { setSheet(true); syncSheet(); };
  if ($("profileHint")) new MutationObserver(syncSheet).observe($("profileHint"), { childList: true, characterData: true, subtree: true });

  // 톡 누르면 여닫고, 위아래로 밀어도 여닫는다
  let y0 = null, swipedAt = 0;
  if (handle) {
    handle.onclick = () => { if (Date.now() - swipedAt > 500) setSheet(sheet.classList.contains("collapsed")); };
    handle.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true });
    handle.addEventListener("touchend", e => {
      const t = e.changedTouches[0];
      if (y0 === null || !t) return;
      const dy = t.clientY - y0;
      y0 = null;
      if (Math.abs(dy) < 24) return; // 짧은 톡은 click이 처리한다
      swipedAt = Date.now();
      setSheet(dy < 0); // 위로 밀면 펼치고, 아래로 내리면 접는다
    }, { passive: true });
  }

  // 화면 폭이 820px 경계를 넘거나(창 크기·기기 회전) 휴대폰을 돌리면 메뉴를 접어, 펼친 채 지도를 덮고 남지 않게 한다
  const portraitMq = matchMedia("(orientation: portrait)");
  const listen = (mq, f) => (mq.addEventListener ? mq.addEventListener("change", f) : mq.addListener(f));
  listen(narrowMq, () => { if (isNarrow()) setSheet(false); syncSheet(); });
  listen(portraitMq, () => { if (isNarrow()) setSheet(false); });

  // 휴대폰: 설명 카드가 열리면(지도·검색·목록·첫 안내의 '한강 눌러 보기' 등) 메뉴를 접어, 카드와 메뉴가 지도를 함께 덮지 않게 한다
  const showInfo0 = App.showInfo;
  App.showInfo = function () {
    const r = showInfo0.apply(this, arguments);
    const card = $("infoCard");
    if (isNarrow() && card && !card.classList.contains("hidden")) setSheet(false);
    return r;
  };

  App.onMapClick = function (fs, e) {
    if (isNarrow()) setSheet(false); // 휴대폰: 지도를 누르면 메뉴를 접어 지도를 보여 준다
    if (App.profile && App.profile.armed) { App.profile.click(e.lngLat); return; }
    if (App.mode === "quiz") App.quizClick(fs);
    else if (App.mode === "explore") App.exploreClick(fs);
    else if (App.mode === "tour" && fs.length) App.showInfo(fs[0].properties.id, false);
  };

  if (isNarrow()) setSheet(false);
  syncSheet();

  // 처음 레이어 상태 반영
  document.addEventListener("app:ready", () => {
    document.querySelectorAll("input[data-layer]").forEach(cb => App.setLayer(cb.dataset.layer, cb.checked));
  });
})();
