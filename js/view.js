// 시점 조작: 회전·기울기 버튼, 자동 회전, 조작법, 첫 방문 안내, 주제 투어 메뉴 나눠 보기
(function () {
  const App = window.App, map = App.map, G = window.GEO || {};
  if (!map) return; // 3D 지도를 열 수 없는 환경(js/map.js의 안내 참고)
  const $ = id => document.getElementById(id);
  const touch = matchMedia("(pointer: coarse)").matches; // 손가락·마우스 조작 안내를 고를 때만 쓴다
  const narrowMq = matchMedia("(max-width: 820px)"); // 메뉴 위치(왼쪽 / 아래)는 CSS 화면 배치와 같은 기준
  const narrow = () => narrowMq.matches;
  const count = a => (Array.isArray(a) ? a.length : 0);

  // ---------- 버튼 묶음 (지도 왼쪽 위, 확대/축소 버튼 아래) ----------
  const BTN = [
    ["rotL", "⟲", "왼쪽으로 돌리기"],
    ["rotR", "⟳", "오른쪽으로 돌리기"]
  ];
  // 그림만으로는 뜻을 알기 어려운 것은 글자 버튼으로 둔다. 기울이기는 메뉴의 '화면 설정 → 보는 각도'가 맡는다
  const TXT_BTN = [
    ["orbit", "자동 회전", "지금 보는 곳을 중심으로 천천히 돌려 보기"],
    ["share", "링크 복사", "지금 이 장면을 그대로 여는 링크 복사"],
    ["help", "조작법", "지도 조작법 보기"] // 머리글의 ? 는 사용 안내 전체
  ];
  class ViewControl {
    constructor(btns, cls) { this.btns = btns; this.cls = cls; }
    onAdd() {
      const el = document.createElement("div");
      el.className = "maplibregl-ctrl maplibregl-ctrl-group " + this.cls;
      el.innerHTML = this.btns.map(([k, t, tip]) => `<button type="button" data-v="${k}" title="${tip}"${t.length < 2 ? ` aria-label="${tip}"` : ""}>${t}</button>`).join("");
      el.addEventListener("click", e => {
        const b = e.target.closest("[data-v]");
        if (b) act(b.dataset.v);
      });
      this.el = el;
      return el;
    }
    onRemove() { this.el.remove(); }
  }
  map.addControl(new ViewControl(BTN, "view-ctrl"), "top-left");
  map.addControl(new ViewControl(TXT_BTN, "view-ctrl view-txt"), "top-left");

  function act(k) {
    if (k === "share") { if (App.shareScene) App.shareScene(); return; }
    if (k !== "orbit" && k !== "help") stopOrbit();
    const d = 400;
    if (k === "rotL") map.easeTo({ bearing: map.getBearing() - 45, duration: d });
    if (k === "rotR") map.easeTo({ bearing: map.getBearing() + 45, duration: d });
    if (k === "orbit") orbiting ? stopOrbit() : startOrbit();
    if (k === "help") showGuide(1, true); // 조작법 한 장만 (단계 안내 없이)
  }

  // ---------- 자동 회전: 지금 보는 곳을 중심으로 천천히 돌린다(멈출 때까지) ----------
  let orbiting = false, last = 0, raf = 0;
  const SPEED = 7; // 초당 각도 (약 50초에 한 바퀴)
  function frame(t) {
    if (!orbiting) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    map.jumpTo({ bearing: map.getBearing() + SPEED * dt }, { orbit: true });
    raf = requestAnimationFrame(frame);
  }
  function startOrbit() {
    if (orbiting) return;
    orbiting = true; last = 0;
    // 평면이면 회전이 잘 안 보이므로 조금 기울인다
    if (map.getPitch() < 35) map.easeTo({ pitch: 55, duration: 800 }, { orbit: true });
    setTimeout(() => { if (orbiting) raf = requestAnimationFrame(frame); }, map.getPitch() < 35 ? 800 : 0);
    setOrbitBtn();
  }
  function stopOrbit() {
    if (!orbiting) return;
    orbiting = false;
    cancelAnimationFrame(raf);
    setOrbitBtn();
  }
  function setOrbitBtn() {
    const b = document.querySelector('.view-ctrl [data-v="orbit"]');
    if (!b) return;
    b.textContent = orbiting ? "회전 멈춤" : "자동 회전";
    b.title = orbiting ? "돌아가는 지도 멈추기" : "지금 보는 곳을 중심으로 천천히 돌려 보기";
    b.classList.toggle("on", orbiting);
  }
  App.stopOrbit = stopOrbit;
  App.isOrbiting = () => orbiting;
  // 사용자가 지도를 직접 만지면 멈춘다
  const c = map.getCanvasContainer();
  ["mousedown", "touchstart", "wheel"].forEach(ev => c.addEventListener(ev, stopOrbit, { passive: true }));
  // 검색·목록·확대 버튼·나침반처럼 다른 것이 지도를 움직이기 시작해도 멈춘다(계속 돌리면 회전이 매 순간 그 이동을 끊어서 지도가 가지 않는다)
  // (창 크기가 바뀌어 지도가 다시 맞춰질 때는 빼고: 그때는 라이브러리가 크기 변화 목록을 e[0]에 실어 보낸다)
  map.on("movestart", e => { if (!e.orbit && !(e[0] && e[0].contentRect)) stopOrbit(); });
  // 투어·강 따라가기·퀴즈는 카메라를 직접 움직이므로 시작할 때 멈춘다
  ["startTour", "startFollow", "startQuiz"].forEach(fn => {
    const f = App[fn];
    if (typeof f === "function") App[fn] = function () { stopOrbit(); return f.apply(this, arguments); };
  });

  // ---------- 보는 각도: 메뉴의 '비스듬히 (입체)' / '위에서 (평면)' ----------
  const aSeg = $("angleSeg");
  function markAngle(flat) {
    aSeg.querySelectorAll("[data-angle]").forEach(b => {
      const on = (b.dataset.angle === "flat") === flat;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  if (aSeg) {
    aSeg.addEventListener("click", e => {
      const b = e.target.closest("[data-angle]");
      if (!b) return;
      const flat = b.dataset.angle === "flat";
      stopOrbit();
      markAngle(flat);
      // 평면은 북쪽이 위인 보통 지도로 돌려놓는다(투어·자동 회전 뒤에 누운 채로 남지 않게)
      map.easeTo(flat ? { pitch: 0, bearing: 0, duration: 500 } : { pitch: App.homeView ? App.homeView.pitch : 50, duration: 500 });
    });
    // 손으로 기울이거나 투어·검색이 카메라를 움직여도 맞춘다(움직이는 동안은 두고, 멈춘 뒤에)
    const sync = () => markAngle(App.isFlat());
    map.on("pitchend", sync);
    map.on("moveend", sync);
    sync();
  }

  // ---------- 처음 온 사람을 위한 안내 (단계별) ----------
  const KEY = "krTerrain.welcome.v1";
  const OLD_KEY = "krTerrain.hintSeen.v1"; // 예전 조작 안내를 본 사람도 새 안내는 한 번 보여 준다
  const firstTour = () => (G.tours || []).find(t => t.id === "t1") || (G.tours || [])[0];
  // 정확도 단계 이름(공식 자료·문헌값·근사·참고용)은 설명 카드와 같은 자료에서 가져온다
  const accNames = () => Object.values(G.accLevels || {}).map(v => v && v.name).filter(Boolean).join("·");
  // 머리글 버튼은 지금 보이는 글자 그대로 부른다 (효과음을 끄면 🔇로 바뀜)
  const btnText = (id, alt) => { const b = $(id), t = b ? b.textContent.trim().replace(/[&<>"]/g, "") : ""; return t && t.length <= 6 ? t : alt; };
  // 안내 글은 열 때마다 만든다: 화면 폭이 바뀌면(휴대폰 회전 등) 메뉴 위치 문구도 따라 바뀐다
  const controls = () => `<ul class="g-list">${touch ? `
      <li><span>한 손가락 끌기</span>이동</li>
      <li><span>두 손가락 돌리기</span>회전</li>
      <li><span>두 손가락 위아래로 밀기</span>기울이기</li>
      <li><span>두 손가락 벌리기·오므리기</span>확대·축소</li>` : `
      <li><span>왼쪽 버튼 끌기</span>이동</li>
      <li><span>오른쪽 버튼 끌기</span>회전·기울이기 (Ctrl + 왼쪽 끌기도 같아요)</li>
      <li><span>마우스 휠</span>확대·축소</li>`}
      <li><span>⟲ ⟳ 버튼</span>왼쪽·오른쪽으로 돌리기 (지도 왼쪽 위)</li>
      <li><span>자동 회전 버튼</span>지금 보는 곳을 중심으로 천천히 돌려 보기 (다시 누르면 멈춰요)</li>${$("sfxBtn") ? `
      <li><span>${btnText("sfxBtn", "🔊")} 버튼</span>효과음 끄고 켜기 (화면 위쪽)</li>` : ""}
    </ul>
    <p>${narrow() ? "아래 <b>메뉴</b>를 눌러 열면" : "왼쪽 메뉴"} 맨 위 <b>화면 설정</b>에서 <b>산 높이</b>를 키우거나, 입체와 평면을 바꿔 볼 수 있어요. (<b>탐색</b> 화면)</p>`;
  const SLIDES = [
    { t: "한반도 지형 학습 지도에 오신 걸 환영해요",
      b: () => `<p class="g-lead">실제 높낮이가 살아 있는 <b>3D 지도</b>로 한국지리의 지형을 익히는 곳이에요. 중·고등학생과 수능 한국지리를 준비하는 분을 위해 만들었어요.</p>
        <ul class="g-points">
          <li><b>강</b> 어디서 시작해 어디로 흐르고, 어디서 이름이 바뀌는지</li>
          <li><b>산맥과 산</b> 어디에 있고 얼마나 높은지</li>
          <li><b>지역 구분</b> 영남·호남·관동 같은 이름이 왜 산·고개·강을 기준으로 나뉘었는지</li>
          <li><b>유역·기후·지형 사례</b><span>지도에서 직접 찾아보기. 설명 카드마다 그 자료가 얼마나 정확한지${accNames() ? `(${accNames()})` : ""} 적혀 있어요</span></li>
        </ul>
        <p class="muted">처음이라면 1분만 둘러보세요. 언제든 화면 위쪽 <b>${btnText("guideBtn", "?")}</b> 버튼으로 다시 볼 수 있어요.</p>` },
    { t: "지도를 이렇게 움직여요", b: controls },
    { t: "세 가지 방법으로 공부해요",
      b: () => `<p>화면 맨 위 버튼으로 모드를 바꾸면 ${narrow() ? "아래 <b>메뉴</b>(눌러서 펼쳐요)" : "왼쪽 메뉴"}에 그 모드에서 할 수 있는 것이 나와요.</p>
        <dl class="g-modes">
          <dt>탐색</dt><dd>강·산·고개를 <b>눌러</b> 설명과 시험 포인트를 봐요. <small class="g-in">메뉴: 화면 설정 · 지도에 보일 것(유역·38선 등) · 지형 단면도 · 기후 지도 · 목록에서 찾기</small></dd>
          <dt>주제 투어</dt><dd>한 주제를 <b>순서대로</b> 따라가는 설명이에요. 지도가 알아서 움직여요. <small class="g-in">메뉴: 주제 투어 ${count(G.tours)}개 · 강 따라가기 ${count(G.follow)}개(발원지에서 하구까지)</small></dd>
          <dt>지도 퀴즈</dt><dd>이름표가 숨겨진 지도에서 위치를 <b>직접 찾아 클릭</b>하거나 보기를 골라요. <small class="g-in">메뉴: 퀴즈 ${count(G.quiz)}문제(한 번에 10문제씩) · 백지도 연습 · 오늘의 복습 · 오답 노트</small></dd>
        </dl>
        <p>어느 모드에서든 화면 위쪽 <b>검색창</b>에서 지명·용어를 바로 찾을 수 있어요.</p>
        <p class="muted">푼 문제와 진도는 이 브라우저에만 저장돼요. 로그인은 필요 없어요.</p>` },
    { t: "이것부터 해 보세요",
      b: () => {
        const t = firstTour();
        return `<div class="g-start">${t ? `
          <button type="button" data-start="tour"><b>첫 투어 시작</b> <small>${t.title} · ${t.time}</small></button>` : ""}
          <button type="button" data-start="river"><b>한강 눌러 보기</b> <small>강 이름이 바뀌는 곳과 유역 보기</small></button>
          <button type="button" data-start="quiz"><b>퀴즈로 실력 확인</b> <small>10문제 바로 풀기 · 틀린 문제는 오답 노트에 모여요</small></button>
        </div>
        <p class="muted">그냥 둘러보려면 아래 <b>시작하기</b>를 누르세요.</p>`;
      } }
  ];
  const ov = document.createElement("div");
  ov.className = "guide-ov hidden";
  ov.innerHTML = `<div class="guide" role="dialog" aria-modal="true" aria-labelledby="guideTitle">
      <button type="button" class="g-close" aria-label="안내 닫기">×</button>
      <div class="g-step" id="guideStep"></div>
      <h2 id="guideTitle"></h2>
      <div class="g-body" id="guideBody"></div>
      <div class="g-nav">
        <button type="button" class="g-skip" id="guideSkip">건너뛰기</button>
        <div class="g-dots" id="guideDots"></div>
        <button type="button" class="g-prev" id="guidePrev">이전</button>
        <button type="button" class="primary" id="guideNext">다음</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  let gi = 0, solo = false, opener = null; // solo: 지도 왼쪽 '조작법' 버튼으로 연 조작법 한 장, opener: 안내를 연 버튼
  function renderGuide() {
    const s = SLIDES[gi], isLast = gi === SLIDES.length - 1;
    $("guideStep").textContent = solo ? "조작법" : `${gi + 1} / ${SLIDES.length}`;
    $("guideTitle").textContent = s.t;
    $("guideBody").innerHTML = typeof s.b === "function" ? s.b() : s.b;
    $("guideDots").innerHTML = solo ? "" : SLIDES.map((_, i) => `<i class="${i === gi ? "on" : ""}"></i>`).join("");
    $("guidePrev").style.visibility = solo || gi === 0 ? "hidden" : "";
    $("guideSkip").style.visibility = solo || isLast ? "hidden" : "";
    $("guideNext").textContent = solo ? "닫기" : isLast ? "시작하기" : "다음";
    ov.querySelector(".guide").scrollTop = 0; // 낮은 화면에서도 늘 제목부터 보이게
  }
  function showGuide(start, only) {
    if (ov.classList.contains("hidden")) opener = document.activeElement;
    gi = start || 0;
    solo = !!only;
    ov.classList.remove("hidden"); // 숨어 있는 동안에는 내려 둔 자리를 되돌릴 수 없으므로 먼저 보이게 한다
    renderGuide();
    $("guideNext").focus({ preventScroll: true });
  }
  function closeGuide() {
    ov.classList.add("hidden");
    // 닫으면 안내를 연 버튼(? 또는 조작법)으로 초점을 돌려준다
    if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    opener = null;
    if (solo) return; // 조작법 한 장만 본 것은 첫 안내를 본 것으로 치지 않는다
    try { localStorage.setItem(KEY, "1"); localStorage.setItem(OLD_KEY, "1"); } catch (e) { /* 무시 */ }
  }
  App.showGuide = showGuide;
  $("guideNext").onclick = () => { if (!solo && gi < SLIDES.length - 1) { gi++; renderGuide(); } else closeGuide(); };
  $("guidePrev").onclick = () => {
    if (solo || gi === 0) return;
    gi--; renderGuide();
    if (gi === 0) $("guideNext").focus({ preventScroll: true }); // '이전' 버튼이 숨으므로 초점을 옮긴다
  };
  // 건너뛰기: 닫지 않고 마지막 장(바로 시작할 수 있는 버튼)으로 간다
  $("guideSkip").onclick = () => {
    if (solo) return closeGuide();
    gi = SLIDES.length - 1; renderGuide();
    (ov.querySelector("[data-start]") || $("guideNext")).focus({ preventScroll: true });
  };
  ov.querySelector(".g-close").onclick = closeGuide;
  ov.addEventListener("click", e => {
    if (e.target === ov) return closeGuide();
    const b = e.target.closest("[data-start]");
    if (!b) return;
    closeGuide();
    const k = b.dataset.start;
    if (k === "tour") { const t = firstTour(); App.setMode("tour"); if (t) App.startTour(t.id); }
    else if (k === "quiz") { App.setMode("quiz"); if (App.startQuiz) App.startQuiz(); } // 바로 10문제를 시작한다
    else { App.setMode("explore"); App.showInfo("hangang", true); }
  });
  document.addEventListener("keydown", e => {
    if (ov.classList.contains("hidden")) return;
    if (e.key === "Escape") closeGuide();
    else if (e.key === "Tab") {
      // 창이 열려 있는 동안 Tab은 창 안에서만 돈다(숨긴 '이전'·'건너뛰기'는 건너뛴다)
      const box = ov.querySelector(".guide"), f = [...box.querySelectorAll("button")].filter(el => el.style.visibility !== "hidden");
      const a = document.activeElement, inside = box.contains(a), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (a === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !inside)) { e.preventDefault(); first.focus(); }
    }
    else if (solo) return;
    else if (e.key === "ArrowRight") $("guideNext").click();
    else if (e.key === "ArrowLeft") $("guidePrev").click();
  });
  // 안내가 열린 채로 화면 폭이 820px을 넘나들면(휴대폰·태블릿 회전) 메뉴 위치 문구를 다시 쓴다
  const relayout = () => {
    if (ov.classList.contains("hidden")) return;
    renderGuide();
    if (!ov.contains(document.activeElement)) $("guideNext").focus({ preventScroll: true });
  };
  if (narrowMq.addEventListener) narrowMq.addEventListener("change", relayout);
  else if (narrowMq.addListener) narrowMq.addListener(relayout);
  const gb = $("guideBtn");
  if (gb) gb.onclick = () => showGuide(0);
  map.once("idle", () => {
    let seen = false;
    try { seen = !!localStorage.getItem(KEY); } catch (e) { /* 저장소 없음: 보여 준다 */ }
    // 공유 링크로 온 사람에게는 장면을 먼저 보여 주고, 이미 사용 안내를 열어 보고 있으면 처음으로 되돌리지 않는다
    if (!seen && !App.sharedScene && (ov.classList.contains("hidden") || solo)) showGuide(0);
  });

  // ---------- 주제 투어 메뉴: '주제 투어'와 '강 따라가기'를 두 칸으로 나눠 둘 다 맨 위에서 고른다 ----------
  const tSeg = $("tourSeg");
  function showTourPane(k) {
    if (!tSeg) return;
    tSeg.querySelectorAll("[data-tpane]").forEach(b => {
      const on = b.dataset.tpane === k, pane = $(b.getAttribute("aria-controls"));
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
      if (pane) pane.classList.toggle("hidden", !on);
    });
  }
  if (tSeg) {
    const n = { tours: count(G.tours), follow: count(G.follow) };
    tSeg.querySelectorAll("[data-tpane]").forEach(b => {
      const s = b.querySelector("small");
      if (s) s.textContent = `${n[b.dataset.tpane] || 0}개`;
    });
    tSeg.addEventListener("click", e => {
      const b = e.target.closest("[data-tpane]");
      if (b) showTourPane(b.dataset.tpane);
    });
    showTourPane("tours");
    // 오답 노트·공유 링크·첫 안내에서 투어나 강 따라가기를 열면 그 칸을 보여 준다
    [["startTour", "tours"], ["startFollow", "follow"]].forEach(([fn, k]) => {
      const f = App[fn];
      if (typeof f === "function") App[fn] = function () { showTourPane(k); return f.apply(this, arguments); };
    });
  }
})();
