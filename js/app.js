// 모드 전환과 공통 조작
(function () {
  const App = window.App;
  const $ = id => document.getElementById(id);

  App.setMode = function (mode) {
    if (App.mode === "tour" && mode !== "tour") { App.endTour(); App.endFollow && App.endFollow(); }
    if (App.mode === "quiz" && mode !== "quiz") App.endQuiz();
    if (mode !== "explore" && App.profile) App.profile.clear();
    App.mode = mode;
    document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
    ["explore", "tour", "quiz"].forEach(m => $("panel-" + m).classList.toggle("hidden", m !== mode));
    App.hideInfo();
    if (mode === "explore") {
      document.querySelectorAll("input[data-layer]").forEach(cb => App.setLayer(cb.dataset.layer, cb.checked));
    }
    $("sidebar").classList.remove("collapsed");
  };
  document.querySelectorAll(".mode-btn").forEach(b => (b.onclick = () => App.setMode(b.dataset.mode)));

  document.querySelectorAll("input[data-layer]").forEach(cb =>
    cb.addEventListener("change", () => App.setLayer(cb.dataset.layer, cb.checked)));

  $("baseSeg").addEventListener("click", e => {
    const b = e.target.closest("[data-base]");
    if (!b) return;
    $("baseSeg").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
    App.setBase(b.dataset.base);
  });

  $("exag").addEventListener("input", e => {
    const v = parseFloat(e.target.value);
    $("exagOut").textContent = v.toFixed(1) + "배";
    App.setExaggeration(v);
  });

  $("sheetHandle").onclick = () => $("sidebar").classList.toggle("collapsed");

  App.onMapClick = function (fs, e) {
    if (App.profile && App.profile.armed) { App.profile.click(e.lngLat); return; }
    if (App.mode === "quiz") App.quizClick(fs);
    else if (App.mode === "explore") App.exploreClick(fs);
    else if (App.mode === "tour" && fs.length) App.showInfo(fs[0].properties.id, false);
  };

  if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");

  // 처음 레이어 상태 반영
  document.addEventListener("app:ready", () => {
    document.querySelectorAll("input[data-layer]").forEach(cb => App.setLayer(cb.dataset.layer, cb.checked));
  });
})();
