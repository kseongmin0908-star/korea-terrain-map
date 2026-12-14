// 시점 조작: 회전·기울기 버튼, 자동 회전, 첫 방문 조작 안내
(function () {
  const App = window.App, map = App.map;
  const $ = id => document.getElementById(id);
  const touch = matchMedia("(pointer: coarse)").matches;

  // ---------- 버튼 묶음 (지도 왼쪽 위, 확대/축소 버튼 아래) ----------
  const BTN = [
    ["rotL", "⟲", "왼쪽으로 돌리기"],
    ["rotR", "⟳", "오른쪽으로 돌리기"],
    ["tiltUp", "◢", "더 기울이기 (입체로)"],
    ["tiltDown", "▭", "위에서 내려다보기 (평면)"],
    ["orbit", "▶", "자동 회전 시작/멈춤"],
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

  // ---------- 첫 방문 안내 ----------
  const KEY = "krTerrain.hintSeen.v1";
  const hint = document.createElement("div");
  hint.id = "viewHint";
  hint.className = "view-hint hidden";
  hint.setAttribute("role", "dialog");
  hint.setAttribute("aria-label", "지도 조작 방법");
  hint.innerHTML = `<b>지도를 이렇게 움직여 보세요</b>
    <ul>${touch ? `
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
    <p>${touch ? "아래 메뉴" : "왼쪽 메뉴"}의 <b>높이 과장</b>을 올리면 산이 더 입체적으로 보여요.</p>
    <button type="button" class="primary" id="viewHintOk">알겠어요</button>`;
  $("map").appendChild(hint);
  function showHint(force) {
    if (!force) { try { if (localStorage.getItem(KEY)) return; } catch (e) { /* 저장소 없음: 그냥 보여 준다 */ } }
    hint.classList.remove("hidden");
  }
  function closeHint() {
    hint.classList.add("hidden");
    try { localStorage.setItem(KEY, "1"); } catch (e) { /* 무시 */ }
  }
  $("viewHintOk").onclick = closeHint;
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !hint.classList.contains("hidden")) closeHint(); });
  map.once("idle", () => showHint(false));
})();
