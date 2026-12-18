// 강 따라가기: 카메라가 발원지에서 하구까지 물길을 따라 날아가며 정류장마다 멈춘다
(function () {
  const G = window.GEO, App = window.App;
  if (!App.map) return; // 3D 지도를 열 수 없는 환경(js/map.js의 안내 참고)
  const $ = id => document.getElementById(id);
  const card = $("followCard");

  const KX = lat => 111.32 * Math.cos(lat * Math.PI / 180), KY = 110.57;
  const km = (a, b) => Math.hypot((b[0] - a[0]) * KX((a[1] + b[1]) / 2), (b[1] - a[1]) * KY);
  const bearingOf = (a, b) => (Math.atan2((b[0] - a[0]) * KX(a[1]), (b[1] - a[1]) * KY) * 180) / Math.PI;

  // 하천을 이어 붙여 하나의 경로로
  function buildPath(ids) {
    const pts = [];
    ids.forEach(id => {
      const c = G.rivers.find(r => r.id === id).c;
      c.forEach((p, i) => { if (!(pts.length && i === 0 && km(pts[pts.length - 1], p) < 0.05)) pts.push(p); });
    });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + km(pts[i - 1], pts[i]));
    return { pts, cum, L: cum[cum.length - 1] };
  }
  function pointAt(P, d) {
    d = Math.max(0, Math.min(P.L, d));
    let lo = 0, hi = P.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.cum[m] <= d) lo = m; else hi = m; }
    const seg = P.cum[hi] - P.cum[lo] || 1, t = (d - P.cum[lo]) / seg;
    return [P.pts[lo][0] + (P.pts[hi][0] - P.pts[lo][0]) * t, P.pts[lo][1] + (P.pts[hi][1] - P.pts[lo][1]) * t];
  }
  function distOf(P, c) {
    let best = 1e9, bd = 0;
    for (let i = 0; i < P.pts.length - 1; i++) {
      const a = P.pts[i], b = P.pts[i + 1], k = KX(a[1]);
      const bx = (b[0] - a[0]) * k, by = (b[1] - a[1]) * KY, px = (c[0] - a[0]) * k, py = (c[1] - a[1]) * KY;
      const L2 = bx * bx + by * by || 1, t = Math.max(0, Math.min(1, (px * bx + py * by) / L2));
      const dd = Math.hypot(px - t * bx, py - t * by);
      if (dd < best) { best = dd; bd = P.cum[i] + t * Math.sqrt(L2); }
    }
    return bd;
  }

  // 지나온 물길 표시 + 물방울
  const dropEl = document.createElement("div");
  dropEl.className = "fl-drop";
  const drop = new maplibregl.Marker({ element: dropEl });
  document.addEventListener("app:ready", () => {
    App.map.addSource("follow", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    App.map.addLayer({ id: "follow-trail", type: "line", source: "follow", layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#36c2ff", "line-width": ["interpolate", ["linear"], ["zoom"], 6, 4, 11, 9], "line-opacity": 0.85, "line-blur": 1 } }, "rivers-flow");
  }, { once: true });
  function setTrail(d) {
    const src = App.map.getSource("follow");
    if (!src) return;
    if (d === null) { src.setData({ type: "FeatureCollection", features: [] }); return; }
    const c = [];
    for (let i = 0; i < S.P.pts.length && S.P.cum[i] < d; i++) c.push(S.P.pts[i]);
    c.push(pointAt(S.P, d));
    src.setData({ type: "FeatureCollection", features: c.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: c } }] : [] });
  }

  // 상태
  const S = { f: null, P: null, d: 0, stops: [], next: 0, playing: false, speed: 1, bearing: 0, raf: 0, last: 0, trailT: 0 };
  const BASE_KMPS = 7; // 1배속: 초당 7km

  function camera(jump) {
    const p = pointAt(S.P, S.d);
    const ahead = pointAt(S.P, S.d + 6), behind = pointAt(S.P, S.d - 2);
    let target = bearingOf(behind, ahead);
    let diff = ((target - S.bearing + 540) % 360) - 180;
    S.bearing = jump ? target : S.bearing + diff * 0.04;
    App.camTo({ center: p, bearing: S.bearing, pitch: 62, zoom: 9.4 }, "jump");
    drop.setLngLat(p);
  }
  function frame(t) {
    if (!S.playing) return;
    const dt = Math.min(0.1, (t - (S.last || t)) / 1000);
    S.last = t;
    let nd = S.d + BASE_KMPS * S.speed * dt;
    const stop = S.stops[S.next];
    if (stop && nd >= stop.d) { nd = stop.d; S.d = nd; camera(false); setTrail(S.d); arrive(S.next); return; }
    if (nd >= S.P.L) { S.d = S.P.L; camera(false); setTrail(S.d); finish(); return; }
    S.d = nd;
    camera(false);
    if (t - S.trailT > 120) { setTrail(S.d); S.trailT = t; }
    updateBar();
    S.raf = requestAnimationFrame(frame);
  }
  function play() {
    if (S.d >= S.P.L) return;
    S.playing = true; S.last = 0;
    $("flPlay").textContent = "일시정지";
    $("flStopBody").classList.add("dim");
    S.raf = requestAnimationFrame(frame);
  }
  function pause() {
    S.playing = false;
    cancelAnimationFrame(S.raf);
    $("flPlay").textContent = "계속 ▶";
  }
  function arrive(i) {
    pause();
    S.next = i + 1;
    const st = S.stops[i];
    $("flStopTitle").textContent = st.title;
    $("flStopBody").innerHTML = st.text;
    $("flStopBody").classList.remove("dim");
    $("flStopNo").textContent = `정류장 ${i + 1} / ${S.stops.length}`;
    App.highlight(S.f.hl.concat(st.ids || []));
    updateBar();
  }
  function finish() {
    pause();
    if (App.progress) App.progress.followDone(S.f.id);
    $("flPlay").textContent = "처음부터";
    $("flStopTitle").textContent = "도착!";
    $("flStopBody").innerHTML = `<b>${S.f.name}</b> 물길 약 ${Math.round(S.P.L)}km를 따라왔습니다. 지도를 자유롭게 돌려 보거나 다른 강을 골라 보세요.`;
    $("flStopBody").classList.remove("dim");
    updateBar();
  }
  function updateBar() {
    $("flBarFill").style.width = (100 * S.d / S.P.L).toFixed(1) + "%";
    $("flKm").textContent = `${Math.round(S.d)} / ${Math.round(S.P.L)}km`;
  }

  App.startFollow = function (id) {
    App.endFollow();
    if (App.endTour) App.endTour();
    App.hideInfo();
    const f = G.follow.find(x => x.id === id);
    S.f = f; S.P = buildPath(f.path); S.d = 0; S.speed = S.speed || 1;
    S.stops = f.stops.map(st => Object.assign({ d: st.at === "start" ? 0 : distOf(S.P, st.c) }, st)).sort((a, b) => a.d - b.d);
    S.next = 0;
    ["rivers", "points", "peaks"].forEach(k => App.setLayer(k, true));
    App.setLayer("regions", false);
    $("flTitle").textContent = f.name + " 따라가기";
    $("flSub").textContent = f.sub;
    $("flBar").innerHTML = `<div id="flBarFill" class="fl-fill"></div>` +
      S.stops.map((st, i) => `<button class="fl-tick" data-i="${i}" style="left:${(100 * st.d / S.P.L).toFixed(1)}%" title="${st.title}"></button>`).join("");
    card.classList.remove("hidden");
    if (window.innerWidth <= 820) $("sidebar").classList.add("collapsed");
    drop.setLngLat(S.P.pts[0]).addTo(App.map);
    setTrail(0);
    App.camTo({ center: S.P.pts[0], zoom: 9.4, pitch: 62, bearing: bearingOf(S.P.pts[0], pointAt(S.P, 8)), duration: 2200 });
    S.bearing = bearingOf(S.P.pts[0], pointAt(S.P, 8));
    // '동작 줄이기'를 켜면 날지 않고 바로 옮겨지므로, 그때는 moveend를 기다리지 않고 곧바로 첫 정류장에 도착한다
    const flying = App.map.isMoving();
    if (flying) App.map.once("moveend", () => { if (S.f === f) arrive(0); });
    App.highlight(f.hl);
    updateBar();
    if (!flying) arrive(0);
  };
  App.endFollow = function () {
    if (!S.f) return;
    pause();
    S.f = null;
    card.classList.add("hidden");
    drop.remove();
    setTrail(null);
    App.highlight([]);
  };
  // 정류장으로 건너뛰기
  function jumpTo(i) {
    pause();
    S.d = S.stops[i].d;
    camera(true);
    setTrail(S.d);
    arrive(i);
  }

  $("flPlay").onclick = () => {
    if (!S.f) return;
    if (S.d >= S.P.L) { jumpTo(0); return; }
    S.playing ? pause() : play();
  };
  $("flPrev").onclick = () => {
    if (!S.f) return;
    const cur = Math.max(0, S.next - 2);
    jumpTo(S.playing || S.next === 0 ? Math.max(0, S.next - 1) : cur);
  };
  $("flNext").onclick = () => {
    if (!S.f) return;
    if (S.next < S.stops.length) jumpTo(S.next); else { S.d = S.P.L; camera(true); setTrail(S.d); finish(); }
  };
  $("flExit").onclick = App.endFollow;
  $("flBar").addEventListener("click", e => {
    const b = e.target.closest("[data-i]");
    if (b) jumpTo(+b.dataset.i);
  });
  $("flSpeed").addEventListener("click", e => {
    const b = e.target.closest("[data-sp]");
    if (!b) return;
    S.speed = +b.dataset.sp;
    $("flSpeed").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
  });
  // 사용자가 지도를 직접 움직이면 일시정지
  ["mousedown", "touchstart", "wheel"].forEach(ev =>
    document.getElementById("map").addEventListener(ev, () => { if (S.playing) pause(); }, { passive: true }));
  document.addEventListener("keydown", e => {
    if (!S.f || ["INPUT", "BUTTON", "TEXTAREA"].includes(e.target.tagName)) return;
    if (e.key === " ") { e.preventDefault(); $("flPlay").click(); }
  });

  // 목록
  $("followList").innerHTML = G.follow.map(f =>
    `<button class="tour-item" data-follow="${f.id}"><b>${f.name}</b><span>${f.sub}</span><em>정류장 ${f.stops.length}곳</em></button>`).join("");
  $("followList").addEventListener("click", e => {
    const b = e.target.closest("[data-follow]");
    if (b) App.startFollow(b.dataset.follow);
  });
})();
