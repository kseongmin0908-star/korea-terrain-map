// 주제 투어
(function () {
  const G = window.GEO, App = window.App;
  const card = document.getElementById("tourCard");
  const $ = id => document.getElementById(id);
  let tour = null, step = 0;

  $("tourList").innerHTML = G.tours.map(t =>
    `<button class="tour-item" data-tour="${t.id}"><b>${t.title}</b><span>${t.summary}</span><em>${t.time}</em></button>`).join("");
  $("tourList").addEventListener("click", e => {
    const b = e.target.closest("[data-tour]");
    if (b) App.startTour(b.dataset.tour);
  });

  const ALL = ["rivers", "ranges", "peaks", "points", "regions", "baekdu", "sites", "basins", "climate", "sido", "p38", "mdl", "parks", "streams", "seas", "air"];

  function render() {
    const s = tour.steps[step];
    $("tourTitle").textContent = tour.title;
    $("tourProg").textContent = `${step + 1} / ${tour.steps.length}`;
    $("tourStepTitle").textContent = s.title;
    $("tourStepBody").innerHTML = s.body;
    $("tourPrev").disabled = step === 0;
    $("tourNext").textContent = step === tour.steps.length - 1 ? "마치기" : "다음";
    if (s.clim && App.setClimateVar) App.setClimateVar(s.clim);
    ALL.forEach(k => App.setLayer(k, s.show.includes(k)));
    App.highlight(s.hl);
    card.scrollTop = 0; // 새 단계는 카드 맨 위부터
    App.camTo(Object.assign({ duration: 2600 }, s.cam)); // 카드에 가리지 않는 곳을 가운데로
  }

  App.startTour = function (id, at) {
    if (App.endFollow) App.endFollow();
    tour = G.tours.find(t => t.id === id);
    step = Math.max(0, Math.min((at | 0), tour.steps.length - 1));
    App.hideInfo();
    card.classList.remove("hidden");
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    render();
  };
  App.endTour = function () {
    tour = null;
    card.classList.add("hidden");
    App.highlight([]);
  };
  $("tourPrev").onclick = () => { if (step > 0) { step--; render(); } };
  $("tourNext").onclick = () => {
    if (step < tour.steps.length - 1) { step++; render(); }
    else { if (App.progress) App.progress.tourDone(tour.id); App.endTour(); }
  };
  $("tourExit").onclick = App.endTour;
  document.addEventListener("keydown", e => {
    if (!tour || App.mode !== "tour") return;
    if (e.key === "ArrowRight") $("tourNext").click();
    if (e.key === "ArrowLeft") $("tourPrev").click();
  });
})();
