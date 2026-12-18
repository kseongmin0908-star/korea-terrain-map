// 시점 조작: 회전·기울기 버튼, 자동 회전, 첫 방문 조작 안내
(function () {
  const App = window.App, map = App.map;
  if (!map) return; // 3D 지도를 열 수 없는 환경(js/map.js의 안내 참고)
  const $ = id => document.getElementById(id);
  const touch = matchMedia("(pointer: coarse)").matches;

  // ---------- 버튼 묶음 (지도 왼쪽 위, 확대/축소 버튼 아래) ----------
  const BTN = [
    ["rotL", "⟲", "왼쪽으로 돌리기"],
    ["rotR", "⟳", "오른쪽으로 돌리기"],
    ["tiltUp", "◢", "더 기울이기 (입체로)"],
    ["tiltDown", "▭", "위에서 내려다보기 (평면)"],
    ["orbit", "▶", "자동 회전 시작/멈춤"],
    ["share", "🔗", "지금 이 장면 링크 복사"],
    ["help", "?", "조작 방법 보기"]
  ];
  class ViewControl {
    onAdd() {
      const el = document.createElement("div");
      el.className = "maplibregl-ctrl maplibregl-ctrl-group view-ctrl";
      el.innerHTML = BTN.map(([k, t, tip]) => `<button type="button" data-v="${k}" title="${tip}" aria-label="${tip}">${t}</button>`).join("");
      el.addEventListener("click", e => {
        const b = e.target.closest("[data-v]");
        if (b) act(b.dataset.v);
      });
      this.el = el;
      return el;
    }
    onRemove() { this.el.remove(); }
  }
  map.addControl(new ViewControl(), "top-left");

  function act(k) {
    if (k === "share") { if (App.shareScene) App.shareScene(); return; }
    if (k !== "orbit" && k !== "help") stopOrbit();
    const d = 400;
    if (k === "rotL") map.easeTo({ bearing: map.getBearing() - 45, duration: d });
    if (k === "rotR") map.easeTo({ bearing: map.getBearing() + 45, duration: d });
    if (k === "tiltUp") map.easeTo({ pitch: Math.min(map.getMaxPitch(), map.getPitch() + 20), duration: d });
    if (k === "tiltDown") map.easeTo({ pitch: Math.max(0, map.getPitch() - 20), duration: d });
    if (k === "orbit") orbiting ? stopOrbit() : startOrbit();
    if (k === "help") showHint(true);
  }

  // ---------- 자동 회전: 지금 보는 곳을 중심으로 천천히 한 바퀴 ----------
  let orbiting = false, last = 0, raf = 0;
  const SPEED = 7; // 초당 각도 (약 50초에 한 바퀴)
  function frame(t) {
    if (!orbiting) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    map.jumpTo({ bearing: map.getBearing() + SPEED * dt });
    raf = requestAnimationFrame(frame);
  }
  function startOrbit() {
    if (orbiting) return;
    orbiting = true; last = 0;
    // 평면이면 회전이 잘 안 보이므로 조금 기울인다
    if (map.getPitch() < 35) map.easeTo({ pitch: 55, duration: 800 });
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
    b.textContent = orbiting ? "❚❚" : "▶";
    b.classList.toggle("on", orbiting);
  }
  App.stopOrbit = stopOrbit;
  // 사용자가 지도를 직접 만지면 멈춘다
  const c = map.getCanvasContainer();
  ["mousedown", "touchstart", "wheel"].forEach(ev => c.addEventListener(ev, stopOrbit, { passive: true }));
  // 투어·강 따라가기·퀴즈는 카메라를 직접 움직이므로 시작할 때 멈춘다
  ["startTour", "startFollow", "startQuiz"].forEach(fn => {
    const f = App[fn];
    if (typeof f === "function") App[fn] = function () { stopOrbit(); return f.apply(this, arguments); };
  });

  // ---------- 처음 온 사람을 위한 안내 (단계별) ----------
  const KEY = "krTerrain.welcome.v1";
  const OLD_KEY = "krTerrain.hintSeen.v1"; // 예전 조작 안내를 본 사람도 새 안내는 한 번 보여 준다
  const controls = `<ul class="g-list">${touch ? `
      <li><span>한 손가락 끌기</span>이동</li>
      <li><span>두 손가락 돌리기</span>회전</li>
      <li><span>두 손가락 위아래로 밀기</span>기울이기</li>
      <li><span>두 손가락 벌리기·오므리기</span>확대·축소</li>` : `
      <li><span>왼쪽 버튼 끌기</span>이동</li>
      <li><span>오른쪽 버튼 끌기</span>회전·기울이기 (Ctrl + 왼쪽 끌기도 같아요)</li>
      <li><span>마우스 휠</span>확대·축소</li>`}
      <li><span>⟲ ⟳ ◢ ▭ 버튼</span>돌리기·기울이기 (지도 왼쪽 위)</li>
      <li><span>▶ 버튼</span>지금 보는 곳을 중심으로 자동 회전</li>
    </ul>
    <p>${touch ? "아래 메뉴" : "왼쪽 메뉴"}의 <b>높이 과장</b>을 올리면 산이 더 입체적으로 보여요.</p>`;
  const SLIDES = [
    { t: "한반도 지형 학습 지도에 오신 걸 환영해요",
      b: `<p class="g-lead">실제 높낮이가 살아 있는 <b>3D 지도</b>로 한국지리의 지형을 익히는 곳이에요. 중·고등학생과 수능 한국지리를 준비하는 분을 위해 만들었어요.</p>
        <ul class="g-points">
          <li><b>강</b> 어디서 시작해 어디로 흐르고, 어디서 이름이 바뀌는지</li>
          <li><b>산맥과 산</b> 어디에 있고 얼마나 높은지</li>
          <li><b>지역 구분</b> 영남·호남·관동 같은 이름이 왜 산·고개·강을 기준으로 나뉘었는지</li>
          <li><b>유역·기후·지형 사례</b> 공식 자료로 확인하기</li>
        </ul>
        <p class="muted">처음이라면 1분만 둘러보세요. 언제든 오른쪽 위 <b>?</b> 버튼으로 다시 볼 수 있어요.</p>` },
    { t: "지도를 이렇게 움직여요", b: controls },
    { t: "세 가지 방법으로 공부해요",
      b: `<p>화면 맨 위 버튼으로 바꿔요.</p>
        <dl class="g-modes">
          <dt>탐색</dt><dd>강·산·고개를 <b>눌러</b> 설명과 시험 포인트를 봐요. 왼쪽 메뉴에서 유역, 기후, 지역 이름, 38선 같은 층을 켜고 끌 수 있어요.</dd>
          <dt>주제 투어</dt><dd>'동고서저와 산맥', '강 이름이 바뀌는 곳'처럼 한 주제를 <b>순서대로</b> 따라가는 설명이에요. 지도가 알아서 움직여요.</dd>
          <dt>지도 퀴즈</dt><dd>이름표가 숨겨진 지도에서 위치를 <b>직접 찾아 클릭</b>하거나 보기를 골라요. 틀린 문제는 <b>오답 노트</b>에 모여요.</dd>
        </dl>
        <p class="muted">푼 문제와 진도는 이 브라우저에만 저장돼요. 로그인은 필요 없어요.</p>` },
    { t: "이것부터 해 보세요",
      b: `<div class="g-start">
          <button type="button" data-start="tour"><b>첫 투어 시작</b><small>동고서저와 1·2차 산맥 · 5단계</small></button>
          <button type="button" data-start="river"><b>한강 눌러 보기</b><small>강 이름이 바뀌는 곳과 유역 보기</small></button>
          <button type="button" data-start="quiz"><b>퀴즈로 실력 확인</b><small>10문제 · 오답 노트 저장</small></button>
        </div>
        <p class="muted">그냥 둘러보려면 아래 <b>시작하기</b>를 누르세요.</p>` }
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
  let gi = 0;
  function renderGuide() {
    const s = SLIDES[gi];
    $("guideStep").textContent = `${gi + 1} / ${SLIDES.length}`;
    $("guideTitle").textContent = s.t;
    $("guideBody").innerHTML = s.b;
    $("guideDots").innerHTML = SLIDES.map((_, i) => `<i class="${i === gi ? "on" : ""}"></i>`).join("");
    $("guidePrev").style.visibility = gi === 0 ? "hidden" : "";
    $("guideSkip").style.visibility = gi === SLIDES.length - 1 ? "hidden" : "";
    $("guideNext").textContent = gi === SLIDES.length - 1 ? "시작하기" : "다음";
  }
  function showGuide(start) {
    gi = start || 0;
    renderGuide();
    ov.classList.remove("hidden");
    $("guideNext").focus();
  }
  function closeGuide() {
    ov.classList.add("hidden");
    try { localStorage.setItem(KEY, "1"); localStorage.setItem(OLD_KEY, "1"); } catch (e) { /* 무시 */ }
  }
  App.showGuide = showGuide;
  $("guideNext").onclick = () => { if (gi < SLIDES.length - 1) { gi++; renderGuide(); } else closeGuide(); };
  $("guidePrev").onclick = () => { if (gi > 0) { gi--; renderGuide(); } };
  $("guideSkip").onclick = closeGuide;
  ov.querySelector(".g-close").onclick = closeGuide;
  ov.addEventListener("click", e => {
    if (e.target === ov) return closeGuide();
    const b = e.target.closest("[data-start]");
    if (!b) return;
    closeGuide();
    const k = b.dataset.start;
    if (k === "tour") { App.setMode("tour"); App.startTour("t1"); }
    else if (k === "quiz") App.setMode("quiz");
    else { App.setMode("explore"); App.showInfo("hangang", true); }
  });
  document.addEventListener("keydown", e => {
    if (ov.classList.contains("hidden")) return;
    if (e.key === "Escape") closeGuide();
    else if (e.key === "ArrowRight") $("guideNext").click();
    else if (e.key === "ArrowLeft") $("guidePrev").click();
  });
  const gb = $("guideBtn");
  if (gb) gb.onclick = () => showGuide(0);
  function showHint() { showGuide(1); } // 지도 위 ? 버튼: 조작 방법 장부터
  map.once("idle", () => {
    let seen = false;
    try { seen = !!localStorage.getItem(KEY); } catch (e) { /* 저장소 없음: 보여 준다 */ }
    if (!seen && !App.sharedScene) showGuide(0); // 공유 링크로 온 사람에게는 장면을 먼저 보여 준다
  });
})();
