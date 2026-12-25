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
    <div class="lay-grid">
      <label class="lay"><input type="checkbox" title="근사: 관측 지점의 1991~2020년 평년값 사이를 이어 계산해서 색칠한 지도예요." data-layer="climate"><span class="lay-f"><span class="lay-s"><span class="sw sw-clim"></span></span><span class="lay-n">기후 지도 <em>근사</em></span></span></label>
      <label class="lay"><input type="checkbox" title="날씨를 재는 곳을 흰 네모로 보여 줘요." data-layer="stations" checked aria-describedby="climStNote"><span class="lay-f"><span class="lay-s"><span class="sw-station" aria-hidden="true"></span></span><span class="lay-n">관측 지점</span></span></label>
    </div>
    <p class="clim-st-note" id="climStNote">관측 지점은 기후 지도를 켜면 고를 수 있어요.</p>
    <div class="seg clim-seg" id="climSeg">${Object.entries(V).map(([k, v]) =>
      `<button data-cv="${k}" class="${k === cur ? "active" : ""}">${esc(v.name.replace(" (6~9월)", ""))}</button>`).join("")}</div>
    <div class="clim-legend" id="climLegend"></div>
    <p class="hint" id="climDesc"></p>
    <p class="hint">흰 네모(관측 지점)의 값은 공식 평년값이고, 그 사이의 색은 이어서 계산한 근사예요(기온은 땅 높이도 반영). 흰 네모를 누르면 그 지점의 기후 그래프가 나와요. 출처: <a href="${G.climateSource.url}" target="_blank" rel="noopener">${esc(G.climateSource.name)}</a></p>`;
  // 탐색 메뉴의 '기후 지도' 묶음 속(index.html #climateSlot)
  ($("climateSlot") || $("panel-explore")).append(...box.children);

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
    syncSummary();
    const src = map.getSource("climate-img");
    if (src) src.updateImage({ url: V[k].img, coordinates: G.climateBounds });
  }

  // ---------- 지도 레이어 ----------
  // 관측 지점 기호: 흰 네모 + 진한 테두리 + 바깥 흰 테. 산(흰 테두리 검은 점)·발원지(파란 테 흰 점)와 모양으로 구별된다
  const ST_ICON = "station-sq";
  function addStationIcon() {
    if (map.hasImage(ST_ICON)) return true;
    const R = 2, S = 14 * R; // 화면 14px 네모를 2배 해상도로 그린다
    const cv = document.createElement("canvas");
    cv.width = cv.height = S;
    const g = cv.getContext("2d");
    if (!g) return false;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S); // 바깥 흰 테 1px: 진한 색 바탕에서도 보이게
    g.fillStyle = "#24303a"; g.fillRect(R, R, S - 2 * R, S - 2 * R); // 진한 테두리 2.5px
    g.fillStyle = "#ffffff"; g.fillRect(3.5 * R, 3.5 * R, S - 7 * R, S - 7 * R); // 흰 속 7px
    map.addImage(ST_ICON, g.getImageData(0, 0, S, S), { pixelRatio: R });
    return true;
  }
  map.on("styleimagemissing", e => { if (e.id === ST_ICON) addStationIcon(); });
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
    let icon = false;
    try { icon = addStationIcon(); } catch (err) { console.error(err); }
    if (icon) map.addLayer({ id: "climate-pt", type: "symbol", source: "climate-st",
      layout: { visibility: "none", "icon-image": ST_ICON, "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 9, 0.9],
        "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-pitch-alignment": "viewport", "icon-rotation-alignment": "viewport",
        // 누르기 판정(MapLibre의 충돌 상자)을 그려진 네모 크기에 맞춘다. 기본 여유 2px가 있으면 바로 아래 큰 점(황지·도담삼봉)의 보이는 테두리까지 네모가 가져간다
        "icon-padding": 0 } });
    // 네모 그림(또는 그 층)을 못 만들었으면 흰 속 + 진한 테두리의 작은 원으로 대신한다(누르기·켜고 끄기는 같음)
    if (!map.getLayer("climate-pt")) map.addLayer({ id: "climate-pt", type: "circle", source: "climate-st", layout: { visibility: "none" },
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 1.8, 9, 3.5], "circle-color": "#ffffff",
        "circle-stroke-color": "#24303a", "circle-stroke-width": 2, "circle-pitch-alignment": "viewport" } });
    App.groups.climate = ["climate-ras"];
    App.setLayer("climate", !!App.layerOn.climate);
  }
  App.groups.climate = [];
  App.layerOn.climate = false;
  App.layerOn.stations = true;

  // 묶음을 접어 두어도 기후 지도가 켜져 있는지 제목 줄에서 알 수 있게 한다
  function syncSummary() {
    const s = $("climSum"), on = !!App.layerOn.climate;
    if (!s) return;
    s.textContent = on ? `켜짐: ${V[cur].name}` : "기온과 강수량 보기";
    s.classList.toggle("on", on);
  }

  // '관측 지점'은 기후 지도를 켰을 때만 고를 수 있다(꺼져 있으면 흐리게 + 까닭 한 줄).
  // 기후 지도는 체크·기후 버튼·투어·퀴즈·공유 링크 어디서든 App.setLayer로 켜고 끄므로 그 뒤에 맞춘다
  function syncStations() {
    const cb = document.querySelector('#panel-explore input[data-layer="stations"]');
    if (!cb) return;
    const on = !!App.layerOn.climate;
    cb.disabled = !on;
    // 숨긴 풀이도 aria-describedby로 이어져 있으면 화면 읽기 프로그램이 읽으므로, 꺼져 있을 때만 잇는다
    if (on) cb.removeAttribute("aria-describedby");
    else cb.setAttribute("aria-describedby", "climStNote");
    const note = $("climStNote");
    if (note) note.hidden = on;
  }
  const setLayer0 = App.setLayer;
  App.setLayer = function (key) {
    const r = setLayer0.apply(this, arguments);
    if (key === "climate") { syncStations(); syncSummary(); }
    return r;
  };
  syncStations();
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
