// 기후 레이어: 평년값 색칠 지도 + 관측 지점 + 기후 그래프 카드
(function () {
  const G = window.GEO, App = window.App, map = App.map;
  if (!map) return; // 3D 지도를 열 수 없는 환경(js/map.js의 안내 참고)
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const V = G.climateVars;
  let cur = "pa";

  // 지점 자료 펼치기 + 색인 등록
  const ST = G.climate.map(([id, n, r, c, el, t, pa, tm, pm]) => {
    const tr = Math.max(...tm) - Math.min(...tm);
    const ps = (100 * (pm[5] + pm[6] + pm[7] + pm[8])) / pm.reduce((a, b) => a + b, 0);
    return { id: "st-" + id, no: id, name: n, north: r === "N", c, el, t, pa, tm, pm, tr, ps };
  });
  ST.forEach(s => (App.index[s.id] = { type: "station", item: s }));
  const SEOUL = ST.find(s => s.name === "서울");
  const valOf = (s, k) => (k === "pa" ? s.pa : k === "t1" ? s.tm[0] : k === "t8" ? s.tm[7] : k === "tr" ? s.tr : s.ps);
  const fmt1 = v => (Math.round(v * 10) / 10).toLocaleString("ko-KR");

  // ---------- 사이드바 ----------
  const box = document.createElement("div");
  box.innerHTML = `
    <h2>기후 <small class="muted">1991~2020 평년값</small></h2>
    <label class="clim-toggle"><input type="checkbox" data-layer="climate"><span class="sw sw-clim"></span>기후 지도 색칠하기</label>
    <label class="clim-toggle sub"><input type="checkbox" data-layer="stations" checked><span class="sw-dot"></span>관측 지점 표시 (검은 점)</label>
    <div class="seg clim-seg" id="climSeg">${Object.entries(V).map(([k, v]) =>
      `<button data-cv="${k}" class="${k === cur ? "active" : ""}">${esc(v.name.replace(" (6~9월)", ""))}</button>`).join("")}</div>
    <div class="clim-legend" id="climLegend"></div>
    <p class="hint" id="climDesc"></p>
    <p class="hint">점을 누르면 그 지점의 기후 그래프가 나와요. 출처: <a href="${G.climateSource.url}" target="_blank" rel="noopener">${esc(G.climateSource.name)}</a></p>`;
  const anchor = document.querySelector("#panel-explore .toggles");
  anchor.after(...box.children);

  $("climSeg").addEventListener("click", e => {
    const b = e.target.closest("[data-cv]");
    if (!b) return;
    setVar(b.dataset.cv);
    if (!App.layerOn.climate) App.setLayer("climate", true);
  });

  function legend() {
    const v = V[cur], p = v.pal, lo = p[0][0], hi = p[p.length - 1][0];
    const stops = p.map(([x, c]) => `${c} ${((x - lo) / (hi - lo)) * 100}%`).join(",");
    $("climLegend").innerHTML = `<div class="cl-bar" style="background:linear-gradient(90deg,${stops})"></div>
      <div class="cl-ticks">${p.map(([x]) => `<span style="left:${((x - lo) / (hi - lo)) * 100}%">${x.toLocaleString("ko-KR")}</span>`).join("")}</div>
      <div class="cl-unit">${esc(v.name)} (${v.unit}) · 지점 값 ${fmt1(v.range[0])} ~ ${fmt1(v.range[1])}</div>`;
    $("climDesc").textContent = v.desc;
  }

  App.getClimateVar = () => cur;
  function setVar(k) {
    cur = k;
    document.querySelectorAll("#climSeg [data-cv]").forEach(b => b.classList.toggle("active", b.dataset.cv === k));
    legend();
    const src = map.getSource("climate-img");
    if (src) src.updateImage({ url: V[k].img, coordinates: G.climateBounds });
  }

  // ---------- 지도 레이어 ----------
  function addLayers() {
    if (map.getSource("climate-img")) return;
    map.addSource("climate-img", { type: "image", url: V[cur].img, coordinates: G.climateBounds });
    const before = map.getLayer("basins-fill") ? "basins-fill" : undefined;
    map.addLayer({ id: "climate-ras", type: "raster", source: "climate-img", layout: { visibility: "none" },
      paint: { "raster-opacity": 0.72, "raster-resampling": "linear", "raster-fade-duration": 0 } }, before);
    map.addSource("climate-st", { type: "geojson", data: { type: "FeatureCollection", features: ST.map(s => ({
      type: "Feature", properties: { id: s.id, name: s.name }, geometry: { type: "Point", coordinates: s.c } })) } });
    map.addLayer({ id: "climate-hl", type: "circle", source: "climate-st", filter: ["in", ["get", "id"], ["literal", []]],
      paint: { "circle-radius": 11, "circle-color": "#ffd23f", "circle-opacity": 0.85, "circle-blur": 0.3, "circle-pitch-alignment": "viewport" } });
    map.addLayer({ id: "climate-pt", type: "circle", source: "climate-st", layout: { visibility: "none" },
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2.2, 9, 4.5], "circle-color": "#24303a",
        "circle-stroke-color": "#fff", "circle-stroke-width": 1, "circle-pitch-alignment": "viewport" } });
    App.groups.climate = ["climate-ras"];
    App.setLayer("climate", !!App.layerOn.climate);
  }
  App.groups.climate = [];
  App.layerOn.climate = false;
  App.layerOn.stations = true;
  App.ready ? addLayers() : document.addEventListener("app:ready", addLayers, { once: true });
  map.on("styledata", () => { if (App.ready && !map.getSource("climate-img")) addLayers(); });
  legend();

  // 강조: 지점도 노란 원으로
  const hl = App.highlight;
  App.highlight = function (ids) {
    hl.apply(this, arguments);
    if (map.getLayer("climate-hl")) map.setFilter("climate-hl", ["in", ["get", "id"], ["literal", (ids || []).filter(i => /^st-/.test(i))]]);
  };

  // ---------- 기후 그래프 카드 ----------
  function graph(s, label) { // label: 이름을 밝히지 않을 때(퀴즈) 화면 읽기 프로그램용 이름
    const W = 300, H = 170, L = 34, R = 30, T = 10, B = 22, w = W - L - R, h = H - T - B;
    const pmax = Math.max(300, Math.ceil(Math.max(...s.pm, ...(SEOUL ? SEOUL.pm : [])) / 150) * 150);
    const tmin = Math.min(-10, Math.floor(Math.min(...s.tm) / 10) * 10), tmax = 30;
    const x = i => L + (w / 12) * (i + 0.5), yp = v => T + h - (v / pmax) * h, yt = v => T + h - ((v - tmin) / (tmax - tmin)) * h;
    let g = "";
    for (let v = tmin; v <= tmax; v += 10) g += `<line x1="${L}" x2="${L + w}" y1="${yt(v)}" y2="${yt(v)}" class="cg-grid"/><text x="${L + w + 4}" y="${yt(v) + 3}" class="cg-t">${v}</text>`;
    for (let v = 0; v <= pmax; v += pmax / 3) g += `<text x="${L - 4}" y="${yp(v) + 3}" class="cg-p" text-anchor="end">${Math.round(v)}</text>`;
    s.pm.forEach((p, i) => (g += `<rect x="${x(i) - w / 30}" y="${yp(p)}" width="${w / 15}" height="${T + h - yp(p)}" class="cg-bar"><title>${i + 1}월 강수 ${p}mm</title></rect>`));
    if (SEOUL && SEOUL !== s) g += `<polyline points="${SEOUL.tm.map((t, i) => `${x(i)},${yt(t)}`).join(" ")}" class="cg-ref"/>`;
    g += `<polyline points="${s.tm.map((t, i) => `${x(i)},${yt(t)}`).join(" ")}" class="cg-line"/>`;
    s.tm.forEach((t, i) => (g += `<circle cx="${x(i)}" cy="${yt(t)}" r="2.4" class="cg-dot"><title>${i + 1}월 ${t}℃</title></circle>`));
    for (let i = 0; i < 12; i++) g += `<text x="${x(i)}" y="${H - 6}" class="cg-m" text-anchor="middle">${i + 1}</text>`;
    g += `<text x="4" y="${T + 6}" class="cg-p">mm</text><text x="${W - 4}" y="${T + 6}" class="cg-t" text-anchor="end">℃</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="climograph" role="img" aria-label="${esc(label || `${s.name} 월별 기온과 강수량`)}">${g}</svg>
      <div class="cg-key"><span class="k-bar"></span>월 강수량 <span class="k-line"></span>월 평균기온${SEOUL && SEOUL !== s ? ` <span class="k-ref"></span>서울 기온(비교)` : ""}</div>`;
  }
  App.climateGraph = (id, label) => (App.index[id] ? graph(App.index[id].item, label) : "");
  App.setClimateVar = setVar;
  App.climateCard = function (s) {
    let h = `<div class="kind">기후 관측 지점 · ${s.north ? "북한" : "남한"} · 1991~2020 평년값</div><h3>${esc(s.name)}<small>해발 ${s.el.toLocaleString("ko-KR")}m</small></h3>`;
    h += graph(s);
    h += `<dl class="facts"><dt>연평균기온</dt><dd>${fmt1(s.t)}℃</dd><dt>연강수량</dt><dd>${fmt1(s.pa)}mm</dd>
      <dt>1월 / 8월</dt><dd>${fmt1(s.tm[0])}℃ / ${fmt1(s.tm[7])}℃</dd><dt>기온의 연교차</dt><dd>${fmt1(s.tr)}℃</dd>
      <dt>여름(6~9월) 강수</dt><dd>${fmt1(s.ps)}%</dd></dl>`;
    const notes = [];
    if (s.tr >= 30) notes.push("연교차가 커서 대륙성 기후의 특징이 뚜렷해요.");
    if (s.tr <= 22) notes.push("연교차가 작아 해양성 기후의 특징이 나타나요.");
    if (s.tm[0] >= 0) notes.push("1월 평균기온이 0℃ 이상이에요(남부 해안·제주형).");
    if (s.pa >= 1600) notes.push("비가 많은 다우지예요.");
    if (s.pa < 1100 && !s.north) notes.push("남한에서 비가 적은 소우지예요.");
    if (s.el >= 600) notes.push("해발 고도가 높아 같은 위도의 다른 곳보다 서늘해요.");
    if (notes.length) h += `<div class="exam"><b>읽는 법</b><ul>${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>`;
    h += `<p class="src-note">출처: <a href="${G.climateSource.url}" target="_blank" rel="noopener">${esc(G.climateSource.name)}</a> · 지점번호 ${s.no}</p>`;
    return h;
  };
})();
