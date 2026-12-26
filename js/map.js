// 지도 초기화, 지형, 학습 레이어, 이름표, 강조
(function () {
  const G = window.GEO;
  const App = (window.App = { mode: "explore", layerOn: {}, markers: {}, regionEls: {} });

  // ---- 색인 ----
  const index = {};
  G.peaks.forEach(p => (index[p.id] = { type: "peak", item: p }));
  G.ranges.forEach(r => (index[r.id] = { type: "range", item: r }));
  index[G.baekdu.id] = { type: "baekdu", item: G.baekdu };
  // 38선: 북위 38°. 옹진반도 앞바다 ~ 양양 앞바다
  const P38 = { id: "p38", name: "38선", c: [[124.55, 38], [128.95, 38]] };
  index.p38 = { type: "parallel", item: P38 };
  if (G.mdl) index.mdl = { type: "mdl", item: G.mdl };
  (G.sites || []).forEach(p => (index[p.id] = { type: "site", item: p }));
  (G.basins || []).forEach(b => (index[b.id] = { type: "basin", item: b }));
  (G.subbasins || []).forEach(b => (index[b.id] = { type: "subbasin", item: b }));
  (G.sido || []).forEach(b => (index[b.id] = { type: "sido", item: b }));
  (G.parks || []).forEach(b => (index[b.id] = { type: "park", item: b }));
  (G.zones || []).forEach(b => (index[b.id] = { type: "zone", item: b }));
  (G.extremes || []).forEach(b => (index[b.id] = { type: "extreme", item: b }));
  (G.terms || []).forEach(t => (index[t.id] = { type: "term", item: t }));
  // 하천 id → 유역 id
  App.basinOf = {};
  (G.basins || []).forEach(b => b.rivers.forEach(r => (App.basinOf[r] = b.id)));
  G.rivers.forEach(r => (index[r.id] = { type: "river", item: r }));
  G.points.forEach(p => (index[p.id] = { type: "point", item: p }));
  G.regions.forEach(r => (index[r.id] = { type: "region", item: r }));
  App.index = index;

  // ---- GeoJSON ----
  const line = (props, c) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: c } });
  const pt = (props, c) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: c } });
  const fc = f => ({ type: "FeatureCollection", features: f });

  const data = {
    rivers: fc(G.rivers.map(r => line({ id: r.id, name: r.name, kind: r.kind, group: r.group }, r.c))),
    ranges: fc(G.ranges.map(r => line({ id: r.id, name: r.name, order: r.order }, r.c))),
    baekdu: fc([line({ id: G.baekdu.id, name: G.baekdu.name }, G.baekdu.c)]),
    peaks: fc(G.peaks.map(p => pt({ id: p.id, name: p.name, h: p.h }, p.c))),
    points: fc(G.points.map(p => pt({ id: p.id, name: p.name, kind: p.kind }, p.c))),
    sites: fc((G.sites || []).map(p => pt({ id: p.id, name: p.name, cat: p.cat, color: G.siteCats[p.cat].color }, p.c)))
  };

  // 대권역 번호 첫 자리(1 한강, 2 낙동강, 3 금강, 4 섬진강, 5 영산강, 6 제주)로 색을 정한다
  const DO_COLOR = { gyeonggi: "#4f7fc2", chungcheong: "#3f9a5a", jeolla: "#c8503c", gyeongsang: "#d9822b", gangwon: "#8e5bb5", jeju: "#1f9aa0" };
  const HUE = { 1: "#3b82c4", 2: "#d9822b", 3: "#3f9a5a", 4: "#9a5bb5", 5: "#c8503c", 6: "#1f9aa0" };
  function basinColor(b) {
    if (b.code) return HUE[b.code[0]] || "#888";
    return { "b-daedong": "#6f7fd1", "b-cheongcheon": "#a8745a" }[b.id] || "#888";
  }
  // 표준유역(약 850개)은 처음 유역을 켤 때 따로 불러온다
  const basinInk = () => (App.base === "sat" ? "#f4f1d8" : "#24452c"); // 어두운 사진 위에서는 유역 경계를 밝은 선으로
  function addStdBasins() {
    const go = () => {
      if (map.getSource("basins-std")) return;
      map.addSource("basins-std", { type: "geojson", data: "data/basins_std.json" });
      map.addLayer({ id: "std-line", type: "line", source: "basins-std", minzoom: 8.5, layout: { "line-join": "round" },
        paint: { "line-color": basinInk(), "line-width": 0.7, "line-opacity": 0.45, "line-dasharray": [1, 2] } }, "subbasins-line");
    };
    App.ready ? go() : document.addEventListener("app:ready", go, { once: true });
  }
  // 공식 하천망: 국토교통부 하천망(브이월드 LT_C_WKMSTRM). 켤 때만 내려받는다.
  // 자료의 등급(c: 0 국가하천, 1·2 지방1·2급)은 2020년 이전 것이다. 지방1·2급은 2008년에 '지방하천' 하나로 합쳐졌고, 그 뒤 국가하천이 된 곳도 있어서(한탄강 등)
  // 말풍선에는 지금도 맞는 '국가하천'만 적는다.
  function addStreams() {
    const go = () => {
      if (map.getSource("streams")) return;
      map.addSource("streams", { type: "geojson", data: "data/streams.json", tolerance: 0.2, attribution: "하천망: 국토교통부 하천망도(브이월드)" });
      const vis = App.layerOn.streams ? "visible" : "none";
      map.addLayer({ id: "streams-fill", type: "fill", source: "streams", layout: { visibility: vis },
        filter: ["any", ["<", ["get", "c"], 2], [">=", ["zoom"], 8.5]],
        paint: { "fill-color": ["match", ["get", "c"], 0, "#1f5fa8", 1, "#2f86c8", "#5aa9dc"], "fill-opacity": 0.85 } }, "rivers-hl");
      map.addLayer({ id: "streams-line", type: "line", source: "streams", layout: { visibility: vis },
        filter: ["any", ["<", ["get", "c"], 2], [">=", ["zoom"], 8.5]],
        paint: { "line-color": ["match", ["get", "c"], 0, "#1f5fa8", 1, "#2f86c8", "#5aa9dc"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, ["match", ["get", "c"], 0, 1.4, 1, 1, 0.6], 10, ["match", ["get", "c"], 0, 2, 1, 1.5, 1]] } }, "rivers-hl");
      const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "stream-tip", offset: 8 });
      const show = e => {
        const f = e.features && e.features[0];
        if (!f) return;
        tip.setLngLat(e.lngLat).setHTML(`<b>${f.properties.n}</b>${f.properties.c === 0 ? " · 국가하천" : ""}`).addTo(map);
      };
      map.on("mousemove", "streams-fill", show);
      map.on("mouseleave", "streams-fill", () => tip.remove());
      map.on("click", "streams-fill", show);
    };
    App.ready ? go() : document.addEventListener("app:ready", go, { once: true });
  }
  // 바다의 영역(내수·영해·접속 수역·EEZ)과 영공. 켤 때만 내려받는다.
  const ZONE_ORDER = ["eez", "joint", "cz24", "ts12", "dokdo12", "inner"];
  // 법령 좌표로 그린 직선 기선·기점과 대한 해협 영해 한계 (공식 자료)
  function addSeaLaw(before) {
    const F = (id, kind, geometry, props) => ({ type: "Feature", properties: Object.assign({ id, kind }, props || {}), geometry });
    const feats = [
      F("sea-strait", "hatch", { type: "Polygon", coordinates: [G.straitHatch] }),
      F("sea-strait", "strait", { type: "LineString", coordinates: G.straitLimit }),
      F("sea-baseline", "base", { type: "MultiLineString", coordinates: G.baselines }),
      ...G.basepoints.map(p => F("sea-baseline", "bp", { type: "Point", coordinates: p.c }, { n: p.n }))
    ];
    map.addSource("seaLaw", { type: "geojson", data: fc(feats), attribution: "기선·대한 해협: 영해 및 접속수역법 시행령" });
    if (!map.hasImage("hatch")) {
      const c = document.createElement("canvas"); c.width = c.height = 12;
      const x = c.getContext("2d"); x.strokeStyle = "rgba(192,57,43,.75)"; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(0, 12); x.lineTo(12, 0); x.moveTo(-6, 6); x.lineTo(6, -6); x.moveTo(6, 18); x.lineTo(18, 6); x.stroke();
      map.addImage("hatch", x.getImageData(0, 0, 12, 12));
    }
    const vis = { visibility: App.layerOn.seas ? "visible" : "none" };
    map.addLayer({ id: "law-hatch", type: "fill", source: "seaLaw", layout: vis, filter: ["==", ["get", "kind"], "hatch"],
      paint: { "fill-pattern": "hatch", "fill-opacity": 0.9 } }, before);
    map.addLayer({ id: "law-base", type: "line", source: "seaLaw", layout: Object.assign({ "line-join": "round" }, vis), filter: ["==", ["get", "kind"], "base"],
      paint: { "line-color": "#0b2f5c", "line-width": 1.6 } }, before);
    map.addLayer({ id: "law-strait", type: "line", source: "seaLaw", layout: Object.assign({ "line-join": "round" }, vis), filter: ["==", ["get", "kind"], "strait"],
      paint: { "line-color": "#c0392b", "line-width": 2.6 } }, before);
    map.addLayer({ id: "law-bp", type: "circle", source: "seaLaw", layout: vis, filter: ["==", ["get", "kind"], "bp"],
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2.2, 9, 4.5], "circle-color": "#fff", "circle-stroke-color": "#0b2f5c", "circle-stroke-width": 1.6 } });
    groups.seas.push("law-hatch", "law-base", "law-strait", "law-bp");
  }
  // 영공 기둥을 세울 바다: 내수·영해·독도 영해. 대한 해협은 영해가 3해리뿐이라, 영해는 빗금 친 바다를 뺀 모양(빨간 선까지)을 쓴다
  function airSeaFeatures(features) {
    return features.filter(f => ["ts12", "inner", "dokdo12"].includes(f.properties.z)).map(f => {
      if (f.properties.z !== "ts12") return f;
      let cut = null;
      try { cut = G.cutStraitBand ? G.cutStraitBand(f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) : null; }
      catch (err) { console.error(err); }
      if (!cut) { console.warn("영공: 대한 해협의 빗금 친 바다를 빼지 못해 영해 그림을 그대로 씁니다."); return f; }
      return { type: "Feature", properties: f.properties, geometry: { type: "MultiPolygon", coordinates: cut } };
    });
  }
  function addSeas() {
    const go = () => {
      if (map.getSource("seas") || App.seasLoading) return;
      App.seasLoading = true;
      fetch("data/seas.json").then(r => r.json()).then(fc0 => {
        fc0.features.sort((a, b) => ZONE_ORDER.indexOf(a.properties.z) - ZONE_ORDER.indexOf(b.properties.z));
        map.addSource("seas", { type: "geojson", data: fc0, attribution: "해양 경계: Marine Regions(CC BY 4.0)" });
        const color = ["match", ["get", "z"], "eez", "#3aa0d8", "cz24", "#1a9fb0", "ts12", "#1f6fd1", "dokdo12", "#1f6fd1", "inner", "#6a5acd", "joint", "#d9822b", "#888"];
        const vis = v => ({ visibility: v ? "visible" : "none" });
        const before = map.getLayer("rivers-hl") ? "rivers-hl" : undefined;
        map.addLayer({ id: "seas-fill", type: "fill", source: "seas", layout: vis(App.layerOn.seas),
          paint: { "fill-color": color, "fill-opacity": ["match", ["get", "z"], "eez", 0.16, "joint", 0.12, "cz24", 0.28, "inner", 0.42, 0.38] } }, before);
        map.addLayer({ id: "seas-line", type: "line", source: "seas", layout: Object.assign(vis(App.layerOn.seas), { "line-join": "round" }),
          filter: ["!", ["in", ["get", "z"], ["literal", ["eez", "joint"]]]], paint: { "line-color": color, "line-width": 1.1 } }, before);
        map.addLayer({ id: "seas-dash", type: "line", source: "seas", layout: Object.assign(vis(App.layerOn.seas), { "line-join": "round" }),
          filter: ["in", ["get", "z"], ["literal", ["eez", "joint"]]], paint: { "line-color": color, "line-width": 2, "line-dasharray": [4, 2] } }, before);
        map.addLayer({ id: "seas-hl-line", type: "line", source: "seas", filter: ["in", ["get", "id"], ["literal", App.hlIds || []]],
          paint: { "line-color": "#0b2f5c", "line-width": 3.2 } }, before);
        // 영공: 영토(시·도) + 내수 + 영해 위로 세운 반투명 하늘 기둥. 대한 해협은 빨간 선(3해리)까지만 (airSeaFeatures)
        map.addSource("airSea", { type: "geojson", data: fc(airSeaFeatures(fc0.features)), attribution: "해양 경계: Marine Regions(CC BY 4.0)" });
        map.addLayer({ id: "air-sea", type: "fill-extrusion", source: "airSea", layout: vis(App.layerOn.air),
          filter: ["in", ["get", "z"], ["literal", ["ts12", "inner", "dokdo12"]]],
          paint: { "fill-extrusion-color": "#7fb8e6", "fill-extrusion-height": 90000, "fill-extrusion-opacity": 0.38 } });
        map.addLayer({ id: "air-land", type: "fill-extrusion", source: "sido", layout: vis(App.layerOn.air),
          paint: { "fill-extrusion-color": "#7fb8e6", "fill-extrusion-height": 90000, "fill-extrusion-opacity": 0.38 } });
        addSeaLaw(before);
        if (App.hlIds) App.highlight(App.hlIds);
      });
    };
    App.ready ? go() : document.addEventListener("app:ready", go, { once: true });
  }
  const BASIN_COLORS = ["#3b82c4", "#d9822b", "#4f9d5b", "#b55aa8", "#c9a227", "#2aa3a3", "#d0574a", "#6f7fd1", "#8c9b3a", "#a8745a", "#5aa0c8", "#cc6f99", "#7aa874"];
  // ---- 고도 타일 받기 (3D 지형·음영, js/profile.js의 단면도, tools/build-pages.js의 위치 그림이 함께 쓴다) ----
  // 이 공개 자료에는 바닷가를 따라 실제로 없는 봉우리와 구덩이(크게는 ±수천 m)가 몇 칸씩 섞여 있다(예: 남해도 북동쪽 바닷가에 5,007m).
  // 그래서 둘레 5×5칸의 가운데 값과 너무 다른 칸을 그 가운데 값으로 바꾼다. 2026-12에 한반도 둘레 7~12단계 타일을 깨끗한 13단계와 견주어
  // 200m 넘게 틀린 칸의 약 90%가 고쳐지고 산봉우리·섬처럼 맞는 칸은 거의 그대로인 기준을 골랐다. 14단계는 틀린 값이 많고 더 자세하지도 않아(원자료가 약 30m 간격) 받지 않는다.
  const DEM_JUMP = { 7: 700, 8: 450, 9: 320, 10: 240, 11: 200, 12: 160, 13: 140 }; // 단계마다 이만큼(m) 넘게 튀면 틀린 값. 칸이 클수록(약 1km~16m) 이웃과의 차이도 커서 기준이 다르다
  const demUrl = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
  const demCv = document.createElement("canvas");
  demCv.width = demCv.height = 256;
  const demCx = demCv.getContext("2d", { willReadFrequently: true });
  function cleanDem(h, lim) {
    const N = 256, out = new Map(), near = new Set(), win = []; // near: 고친 칸의 둘레 2칸. 덜 튄 틀린 값이 붙어 있어 기준을 절반으로 낮춘다
    const jump = (p, q) => {
      const x = p % N, v = h[p];
      return (x > 0 && Math.abs(v - h[p - 1]) > q) || (x < N - 1 && Math.abs(v - h[p + 1]) > q) || (p >= N && Math.abs(v - h[p - N]) > q) || (p < N * N - N && Math.abs(v - h[p + N]) > q);
    };
    const around = (p, fn) => {
      const x = p % N, y = (p - x) / N;
      for (let b = Math.max(0, y - 2); b <= Math.min(N - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(N - 1, x + 2); a++) fn(b * N + a);
    };
    const kin = (p, q) => { // 맞닿은 여덟 칸 가운데 높이가 비슷한 칸의 수
      let n = -1;
      const x = p % N, y = (p - x) / N;
      for (let b = Math.max(0, y - 1); b <= Math.min(N - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(N - 1, x + 1); a++) if (Math.abs(h[b * N + a] - h[p]) <= q) n++;
      return n;
    };
    let todo = [];
    for (let p = 0; p < N * N; p++) if (jump(p, lim / 2)) todo.push(p);
    for (let k = 0; todo.length && k < 6; k++) {
      const fix = [];
      for (const p of todo) {
        const v = h[p], L = near.has(p) ? lim / 2 : lim;
        if (!jump(p, L / 2)) continue;
        win.length = 0;
        around(p, q => win.push(h[q]));
        let far = 0;
        for (const w of win) if (Math.abs(v - w) > L) far++;
        if (far * 2 < win.length) continue; // 둘레의 절반과 비슷하면 맞는 값
        win.sort((a, b) => a - b);
        const m = win[win.length >> 1];
        const d = v > m ? v - Math.max(m, 0) : m - v; // 깊은 바다에 솟은 작은 섬은 해수면부터 잰다
        if (d <= L || (d <= lim && kin(p, lim / 4) > 1)) continue; // 덜 튄 칸은 비슷한 높이의 이웃이 둘 이상이면 진짜 산·섬이다
        const s = win.findIndex(w => w >= 0), land = s < 0 ? 0 : win.length - s;
        const to = v > 0 && m < 0 && land > 3 ? win[s + (land >> 1)] : m; // 작은 섬(독도 등)이면 바다 깊이가 아니라 땅끼리의 가운데 값
        if (Math.abs(to - v) > L / 2) fix.push([p, to]);
      }
      const next = new Set();
      for (const [p, to] of fix) { h[p] = to; out.set(p, to); around(p, q => { near.add(q); next.add(q); }); }
      todo = [...next];
    }
    return out;
  }
  // 타일 하나를 받아 틀린 칸을 고친 { data: 화소(RGBA), img: 그림 }
  App.demTile = async function (z, x, y, signal) {
    const r = await fetch(demUrl(z, x, y), { signal });
    if (!r.ok) throw new Error("고도 타일 " + r.status);
    const raw = await createImageBitmap(await r.blob());
    demCx.drawImage(raw, 0, 0);
    const data = demCx.getImageData(0, 0, 256, 256).data, lim = DEM_JUMP[z];
    if (!lim) return { data, img: raw };
    const h = new Float32Array(65536);
    for (let p = 0, i = 0; p < 65536; p++, i += 4) h[p] = data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
    const fix = cleanDem(h, lim);
    // 거의 모든 칸이 튀면 브라우저가 화소 읽기를 일부러 흐린 것(추적 방지 설정)이므로 받은 그대로 쓴다
    if (!fix.size || fix.size > 26000) return { data, img: raw };
    fix.forEach((to, p) => {
      const v = Math.round((to + 32768) * 256), c = [v >> 16, (v >> 8) & 255, v & 255];
      data.set(c, p * 4);
      demCx.fillStyle = `rgb(${c})`;
      demCx.fillRect(p % 256, p >> 8, 1, 1);
    });
    return { data, img: await createImageBitmap(demCv) };
  };
  if (window.maplibregl) maplibregl.addProtocol("dem", async (rq, abort) => {
    const [z, x, y] = rq.url.slice(6).split("/").map(Number);
    return { data: (await App.demTile(z, x, y, abort.signal)).img };
  });
  const DEM = {
    type: "raster-dem",
    tiles: [window.createImageBitmap ? "dem://{z}/{x}/{y}" : demUrl("{z}", "{x}", "{y}")], // 아주 오래된 브라우저는 고치지 않은 타일을 바로 받는다
    encoding: "terrarium", tileSize: 256, maxzoom: 13,
    attribution: "고도: <a href='https://registry.opendata.aws/terrain-tiles/'>AWS Terrain Tiles</a>"
  };

  // 브이월드(국토교통부) 바탕 지도 · 항공사진. 지도용 인증키는 브라우저에서 쓰도록 공개되는 키다.
  // 브이월드 타일이 안 오거나 범위 밖이면 아래에 깔린 Esri 타일이 그대로 보인다.
  const VW_KEY = "94E32B5A-FA10-4A6C-8BF1-FE8F63209D1A";
  const vwUrl = (layer, ext) => `https://api.vworld.kr/req/wmts/1.0.0/${VW_KEY}/${layer}/{z}/{y}/{x}.${ext}`;
  const VW_BY = "바탕·항공사진: <a href='https://www.vworld.kr'>국토교통부 브이월드</a>";
  const SAT_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const SAT_BY = "위성: Esri, Vantor, Earthstar Geographics, GIS User Community (<a href='https://www.esri.com'>Powered by Esri</a>)";

  // ---- 항공사진은 네 겹 ----
  // ① base-sat: Esri 위성 사진을 11단계(한 점 약 60m)까지만. 멀리서 본 모습과 바다를 맡고, 더 가까이 가면 늘려서 쓴다(단계가 섞이지 않게 하는 일은 아래 evenSat).
  // ② sat-south: 남한에서 브이월드에 자세한 사진이 없는 곳(휴전선 바로 아래·강화도 대부분·서해 5도 등)과 비무장지대에 쓰는 Esri 12단계(한 점 약 30m).
  //    브이월드 이용약관(제6·14조)은 군사 시설이 담긴 다른 지도와 함께 쓰는 것을 막으므로, 남한에서는 Esri의 더 자세한 사진을 쓰지 않는다.
  // ③ sat-land: 그 밖의 땅에 쓰는 Esri 자세한 사진. 바다는 조각마다 색이 달라서 땅과 바로 앞바다에만 쓴다.
  // ④ vw-sat: 브이월드 항공사진. 남한과, 북한에서 이 사진이 더 고르게 보이는 네 곳(백두산·압록강 하구·두만강 하구·원산만)에만 쓴다.
  //    브이월드는 사진이 없는 바다를 보랏빛 그림으로, 휴전선 둘레를 옛 위성 그림으로 채워 보내므로 그대로 깔면 네모·계단 모양 경계가 생긴다.
  // ②③④는 가림판(img/photo_*.png)으로 보일 곳만 오려서, 확대 10.5~11.2에서 서서히 나타나게 한다.
  // 가림판은 보일 곳이 불투명한 그림으로, 8단계 타일 x 216~221 · y 94~103 자리이며 한 칸이 약 0.5km다. 보일 곳이 없는 타일은 사진을 받지 않는다.
  const CUT = {
    south: { layer: "sat-south", mask: "img/photo_south.png", url: SAT_URL, tone: true },
    land: { layer: "sat-land", mask: "img/photo_land.png", url: SAT_URL, tone: true, wide: true }, // wide: 가림판 바깥(일본·중국·러시아)은 오리지 않고 다 보인다
    kr: { layer: "vw-sat", mask: "img/photo_kr.png", url: vwUrl("Satellite", "jpeg") }
  };
  const cutCv = document.createElement("canvas");
  cutCv.width = cutCv.height = 256;
  const cutCx = cutCv.getContext("2d");
  // 사진 한 장 받기. 없는 사진이면 오류에 404를 달아 둔다. 브이월드는 없는 사진에도 200으로 답하면서 그림 대신 FileNotFound라고 적힌 글을 보낸다
  // 브이월드(vw: true)와 가림판(vw 없음)은 8초 동안 아무 타일도 오지 않으면 그만 기다리고 오류에 408을 단다(느린 인터넷에서는 무엇이든 하나씩 오므로 끊지 않는다).
  // 브이월드를 그만 기다린 뒤 30초 동안은 4초만 기다린다. 시계 대신 0.5초마다 횟수를 세는 것은 휴대폰 화면이 꺼져 있던 동안을 빼려는 것이다
  let heard = 0, vwMute = 0; // 타일이 온 횟수(지도의 다른 타일까지. 브이월드 대신 받은 Esri 사진은 빼고), 브이월드를 기다리다 그만둔 때(다시 답하면 0)
  const getPic = async (url, signal, vw) => {
    const stop = new AbortController(), off = () => stop.abort(), max = vw && Date.now() - vwMute < 30000 ? 8 : 16;
    const own = vw !== false; // 그만 기다릴 수 있는 요청(브이월드·가림판)
    let late = false, seen = heard, n = 0, r;
    const tick = own && setInterval(() => {
      if (seen !== heard) { seen = heard; n = 0; }
      if (++n < max) return;
      if (vw && max > 8) vwMute = Date.now();
      late = true;
      off();
    }, 500);
    if (signal) signal.aborted ? off() : signal.addEventListener("abort", off);
    try {
      r = await fetch(url, { signal: stop.signal });
      if (own) heard++;
      if (vw) vwMute = 0;
    } catch (err) {
      throw late ? Object.assign(new Error("답이 없음"), { status: 408 }) : err;
    } finally { clearInterval(tick); }
    const b = await r.blob();
    if (own) heard++;
    const bad = !r.ok ? r.status : !/xml|text/.test(b.type) ? 0 : (await b.text()).includes("FileNotFound") ? 404 : 403;
    if (bad) throw Object.assign(new Error("사진 타일 " + bad), { status: bad });
    return createImageBitmap(b);
  };
  // 가림판을 읽고, 16칸씩 묶은 자리마다 보일 곳이 있는지 적어 둔다(보일 곳이 없는 사진은 아예 받지 않으려고)
  const readMask = async url => {
    const pic = await getPic(url), w = pic.width, h = pic.height, cv = document.createElement("canvas"), has = new Uint8Array(w * h / 256);
    cv.width = w; cv.height = 16;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    for (let y = 0; y < h; y += 16) {
      cx.clearRect(0, 0, w, 16);
      cx.drawImage(pic, 0, -y);
      const d = cx.getImageData(0, 0, w, 16).data;
      for (let r = 0; r < 16; r++) for (let x = 0; x < w; x++) if (d[(r * w + x) * 4 + 3]) has[(y * w / 16 + x) >> 4] = 1;
    }
    return { pic, w, h, has };
  };
  // 타일 z/x/y가 덮는 가림판 칸: n = 한 변의 칸 수, off = 가림판 바깥
  const cutAt = (z, x, y, m) => { const n = 2 ** (16 - z), sx = x * n - 216 * 256, sy = y * n - 94 * 256; return { n, sx, sy, off: sx < 0 || sy < 0 || sx >= m.w || sy >= m.h }; };
  // 이 타일에 보일 곳이 있나(둘레 2칸까지 본다). 가림판을 아직 못 읽었으면 있다고 본다
  const cutNeed = (c, z, x, y) => {
    const m = c.now;
    if (!m) return true;
    const { n, sx, sy, off } = cutAt(z, x, y, m);
    if (off) return !!c.wide;
    for (let v = Math.max(0, (sy - 2) >> 4); v <= Math.min(m.h - 1, sy + n + 2) >> 4; v++)
      for (let u = Math.max(0, (sx - 2) >> 4); u <= Math.min(m.w - 1, sx + n + 2) >> 4; u++) if (m.has[v * m.w / 16 + u]) return true;
    return false;
  };
  // 가림판은 처음 쓸 때 한 번 받는다. 못 받으면 1초 뒤 한 번 더 받고, 그래도 안 되면 5초 뒤부터 다시 받는다. 타일은 가림판을 8초까지만 기다린다.
  // 그동안은(내 컴퓨터의 파일을 두 번 눌러 열었을 때는 내내) 브이월드 사진을 오리지 않고 그대로 보인다
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const cutMask = c => c.got || (c.got = Promise.race([wait(8000), readMask(c.mask)
    .catch(() => wait(1000).then(() => readMask(c.mask)))
    .then(m => (c.now = m), () => { setTimeout(() => { c.got = null; }, 5000); })]));
  // 타일을 얼마 뒤에 다시 받을지 라이브러리에 알려 준다. 브이월드 대신 Esri로 채웠거나 가림판 없이 만든 타일(ok가 거짓)은 15초 뒤, 그래도 안 되면 두 배씩 늘려 5분까지.
  // 제대로 된 타일은 23일로 적는다(시간을 안 적으면 한 번 다시 받은 타일을 라이브러리가 쉬지 않고 또 받는다. 라이브러리의 시계는 24일까지만 잰다)
  const redo = new Map(); // 타일 주소 → 다음에 기다릴 초
  let healed = false; // 다시 받아서 제대로 된 타일이 있는가
  const keep = (url, ok) => {
    const s = ok ? 2e6 : redo.get(url) || 15;
    if (ok) healed = redo.delete(url) || healed; else redo.set(url, Math.min(300, s * 2));
    return { cacheControl: "max-age=" + s, expires: new Date(Date.now() + s * 1000).toUTCString() };
  };
  let blank = null; // 빈 타일(투명한 점 하나)
  if (window.maplibregl) maplibregl.addProtocol("cut", async (rq, abort) => {
    const [name, ...zxy] = rq.url.slice(6).split("/"), [z, x, y] = zxy.map(Number), c = CUT[name], m = c.now || await cutMask(c);
    const { n, sx, sy, off } = m ? cutAt(z, x, y, m) : { off: true }, k = 256 / n; // k: 가림판 한 칸이 이 타일에서 차지하는 화소
    let ok = !!m || location.protocol === "file:"; // 제대로 된 타일인가. 내 컴퓨터의 파일로 열면 가림판을 끝내 못 읽으니 그대로 둔다
    if (m ? !cutNeed(c, z, x, y) : c.tone) return { data: await (blank || (blank = createImageBitmap(new ImageData(1, 1)))), ...keep(rq.url, ok) };
    let pic, esri = c.tone, d = 0, again = 1; // d: 몇 단계 낮은 사진을 잘라 쓰는지, again: 잠깐 끊겼을 때 더 물어볼 횟수
    while (!pic) {
      try {
        pic = await getPic((esri ? SAT_URL : c.url).replace("{z}", z - d).replace("{x}", x >> d).replace("{y}", y >> d), abort.signal, !esri);
      } catch (err) {
        if (esri || abort.signal.aborted) throw err;
        if (err.status === 404 && z - d > 11) d++; // 브이월드에 그 단계 사진이 없는 곳(먼바다 바위섬, 북한을 아주 크게 볼 때): 한 단계씩 낮춰 있는 사진을 늘려 쓴다
        else if (again-- > 0 && !(err.status < 500)) await wait(400); // 연결이 잠깐 끊긴 것일 수 있다: 한 번 더
        else { esri = true; d = Math.max(0, z - 12); ok = ok && err.status === 404; } // 브이월드가 통째로 안 될 때(점검·인증키 만료): Esri 12단계 사진
      }
    }
    const part = 256 >> d;
    cutCx.globalCompositeOperation = "copy";
    cutCx.drawImage(pic, x % 2 ** d * part, y % 2 ** d * part, part, part, 0, 0, 256, 256);
    pic.close();
    if (esri && z < 12) { // Esri는 11단계까지 풀빛이 짙고 12단계부터 잿빛이 돈다. 기울여 볼 때 먼 타일만 색이 튀지 않게 옅은 회색을 덧칠한다
      cutCx.globalCompositeOperation = "source-over";
      cutCx.fillStyle = "rgba(121,121,121,.38)";
      cutCx.fillRect(0, 0, 256, 256);
    }
    if (!off) {
      cutCx.globalCompositeOperation = "destination-in"; // 가림판이 불투명한 만큼만 남긴다
      cutCx.drawImage(m.pic, sx - 2, sy - 2, n + 4, n + 4, -2 * k, -2 * k, 256 + 4 * k, 256 + 4 * k); // 둘레 2칸까지 함께 늘려야 이웃 타일과 매끈하게 이어진다
    }
    return { data: await createImageBitmap(cutCv), ...keep(rq.url, ok) };
  });
  const cut = (name, o) => Object.assign({
    type: "raster", tileSize: 256, minzoom: 9, maxzoom: 18,
    tiles: [window.createImageBitmap ? `cut://${name}/{z}/{x}/{y}` : CUT[name].url] // 아주 오래된 브라우저는 오리지 않은 타일을 바로 받는다
  }, o);
  const CUT_IN = [10.5, 11.2]; // 자세한 사진이 나타나기 시작하는 확대와 다 나타나는 확대
  const cutLayer = id => ({ id, type: "raster", source: id, minzoom: CUT_IN[0], layout: { visibility: "none" },
    paint: { "raster-fade-duration": 150, "raster-opacity": ["interpolate", ["linear"], ["zoom"], CUT_IN[0], 0, CUT_IN[1], 1] } });

  const style = {
    version: 8,
    sources: {
      "base-map": {
        type: "raster", tileSize: 256, maxzoom: 8,
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}"],
        attribution: "바탕: Esri, USGS, NOAA"
      },
      "base-sat": {
        type: "raster", tileSize: 256, maxzoom: 11,
        tiles: [SAT_URL],
        attribution: SAT_BY
      },
      mdl: { type: "geojson", data: fc(G.mdl ? [{ type: "Feature", properties: { id: "mdl" }, geometry: { type: "LineString", coordinates: G.mdl.c } }] : []) },
      p38: { type: "geojson", data: fc([{ type: "Feature", properties: { id: "p38" }, geometry: { type: "LineString", coordinates: P38.c } }]) },
      sido: { type: "geojson", attribution: "시·도 경계: 행정안전부(브이월드)",
        data: fc((G.sido || []).map(b => ({ type: "Feature", properties: { id: b.id, name: b.name, color: DO_COLOR[b.group] || "#888" },
          geometry: { type: "MultiPolygon", coordinates: b.mp } }))) },
      parks: { type: "geojson", attribution: "국립공원: 국립공원공단(브이월드)",
        data: fc((G.parks || []).filter(b => !b.noShape).map(b => ({ type: "Feature", properties: { id: b.id, name: b.name, sea: b.kind === "해상·해안형" ? 1 : 0 },
          geometry: { type: "MultiPolygon", coordinates: b.mp } }))) },
      extremes: { type: "geojson", data: fc((G.extremes || []).map(x => ({ type: "Feature", properties: { id: x.id, ieodo: x.id === "ex-ieodo" ? 1 : 0 }, geometry: { type: "Point", coordinates: x.c } }))) },
      "vw-base": { type: "raster", tileSize: 256, minzoom: 6, maxzoom: 18, bounds: [124, 32.8, 131.2, 43.1], tiles: [vwUrl("Base", "png")], attribution: VW_BY },
      "sat-south": cut("south", { maxzoom: 12, bounds: [124.1, 33, 132, 38.8], attribution: SAT_BY }),
      "sat-land": cut("land", { attribution: SAT_BY }),
      "vw-sat": cut("kr", { bounds: [124.1, 33, 132, 42.7], attribution: VW_BY }),
      "dem-terrain": DEM,
      "dem-hill": DEM,
      rivers: { type: "geojson", data: data.rivers, attribution: "하천·산 정상·고개: © <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> 기여자 (ODbL)" },
      ranges: { type: "geojson", data: data.ranges },
      baekdu: { type: "geojson", data: data.baekdu },
      peaks: { type: "geojson", data: data.peaks },
      points: { type: "geojson", data: data.points },
      sites: { type: "geojson", data: data.sites },
      basins: { type: "geojson", attribution: "유역: 국토교통부 수자원단위지도(브이월드)",
        data: fc((G.basins || []).map(b => ({ type: "Feature",
          properties: { id: b.id, name: b.name, color: basinColor(b), main: !b.code || b.code.endsWith("0") },
          geometry: { type: "MultiPolygon", coordinates: b.mp } }))) },
      subbasins: { type: "geojson",
        data: fc((G.subbasins || []).map(b => ({ type: "Feature",
          properties: { id: b.id, name: b.name, color: basinColor(App.index[b.parent] ? App.index[b.parent].item : {}) },
          geometry: { type: "MultiPolygon", coordinates: b.mp } }))) }
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#e8e4d8" } },
      { id: "base-map", type: "raster", source: "base-map", paint: { "raster-saturation": -0.1 } },
      { id: "base-sat", type: "raster", source: "base-sat", layout: { visibility: "none" } },
      { id: "vw-base", type: "raster", source: "vw-base", layout: { visibility: "none" }, paint: { "raster-fade-duration": 150 } },
      cutLayer("sat-south"),
      cutLayer("sat-land"),
      cutLayer("vw-sat"),
      { id: "hillshade", type: "hillshade", source: "dem-hill",
        paint: { "hillshade-exaggeration": 0.55, "hillshade-shadow-color": "#4a3a28", "hillshade-highlight-color": "#fffaf0", "hillshade-accent-color": "#6b5a40" } },

      // 유역 · 분수계
      // 시·도 경계 (옛 도별 색)
      { id: "parks-fill", type: "fill", source: "parks", layout: { visibility: "none" },
        paint: { "fill-color": ["match", ["get", "sea"], 1, "#2a9a9a", "#3f8a4a"], "fill-opacity": 0.28 } },
      { id: "parks-line", type: "line", source: "parks", layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": ["match", ["get", "sea"], 1, "#1d7272", "#2f6b38"], "line-width": 1.6, "line-dasharray": [3, 1.5] } },
      { id: "parks-hl-line", type: "line", source: "parks", filter: ["in", ["get", "id"], ["literal", []]], paint: { "line-color": "#1f4d27", "line-width": 3.2 } },
      { id: "extremes-hl", type: "circle", source: "extremes", filter: ["in", ["get", "id"], ["literal", []]], paint: { "circle-radius": 13, "circle-color": "#ffd23f", "circle-opacity": 0.7 } },
      { id: "extremes-pt", type: "circle", source: "extremes", layout: { visibility: "none" },
        paint: { "circle-radius": 6, "circle-color": ["match", ["get", "ieodo"], 1, "#ffffff", "#0b2f5c"], "circle-stroke-color": ["match", ["get", "ieodo"], 1, "#0b2f5c", "#ffffff"], "circle-stroke-width": 2 } },
      { id: "sido-fill", type: "fill", source: "sido", layout: { visibility: "none" }, paint: { "fill-color": ["get", "color"], "fill-opacity": 0.22 } },
      { id: "sido-line", type: "line", source: "sido", layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#5a4632", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 10, 2], "line-opacity": 0.8 } },
      { id: "sido-hl-fill", type: "fill", source: "sido", filter: ["in", ["get", "id"], ["literal", []]], paint: { "fill-color": ["get", "color"], "fill-opacity": 0.45 } },
      { id: "sido-hl-line", type: "line", source: "sido", filter: ["in", ["get", "id"], ["literal", []]], paint: { "line-color": "#3a2a1a", "line-width": 2.5 } },
      { id: "basins-fill", type: "fill", source: "basins", layout: { visibility: "none" },
        paint: { "fill-color": ["get", "color"], "fill-opacity": ["case", ["get", "main"], 0.34, 0.14] } },
      { id: "subbasins-fill", type: "fill", source: "subbasins", minzoom: 7.5, layout: { visibility: "none" },
        paint: { "fill-color": "#000", "fill-opacity": 0 } },
      { id: "subbasins-line", type: "line", source: "subbasins", minzoom: 6.3, layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#24452c", "line-width": ["interpolate", ["linear"], ["zoom"], 6.3, 0.5, 10, 1.4], "line-opacity": ["interpolate", ["linear"], ["zoom"], 6.3, 0, 7, 0.55] } },
      { id: "subbasins-hl-fill", type: "fill", source: "subbasins", filter: ["in", ["get", "id"], ["literal", []]],
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.45 } },
      { id: "subbasins-hl-line", type: "line", source: "subbasins", filter: ["in", ["get", "id"], ["literal", []]], layout: { "line-join": "round" },
        paint: { "line-color": "#1d3a24", "line-width": 2.5 } },
      { id: "basins-line", type: "line", source: "basins", layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#24452c", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 1.2, 10, 2.5], "line-opacity": 0.75, "line-dasharray": [3, 2] } },
      { id: "basins-hl-fill", type: "fill", source: "basins", filter: ["in", ["get", "id"], ["literal", []]],
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.5 } },
      { id: "basins-hl-line", type: "line", source: "basins", filter: ["in", ["get", "id"], ["literal", []]], layout: { "line-join": "round" },
        paint: { "line-color": "#1d3a24", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.5, 10, 4] } },

      // 백두대간
      { id: "baekdu-hl", type: "line", source: "baekdu", filter: ["in", ["get", "id"], ["literal", []]],
        layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
        paint: { "line-color": "#ffd23f", "line-width": 14, "line-opacity": 0.7, "line-blur": 3 } },
      { id: "baekdu-line", type: "line", source: "baekdu", layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
        paint: { "line-color": "#2f6b3a", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 3, 9, 6], "line-dasharray": [2, 1] } },
      { id: "p38-hl", type: "line", source: "p38", filter: ["in", ["get", "id"], ["literal", []]], layout: { visibility: "none" },
        paint: { "line-color": "#ffd23f", "line-width": 12, "line-opacity": 0.7, "line-blur": 3 } },
      { id: "p38-line", type: "line", source: "p38", layout: { visibility: "none" },
        paint: { "line-color": "#8a1c2b", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2, 10, 3.5], "line-dasharray": [4, 2] } },
      { id: "mdl-hl", type: "line", source: "mdl", filter: ["in", ["get", "id"], ["literal", []]], layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#ffd23f", "line-width": 12, "line-opacity": 0.7, "line-blur": 3 } },
      { id: "mdl-casing", type: "line", source: "mdl", layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 5, 10, 8], "line-opacity": 0.85 } },
      { id: "mdl-line", type: "line", source: "mdl", layout: { visibility: "none", "line-join": "round" },
        paint: { "line-color": "#1a1a1a", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.6, 10, 4.5] } },
      { id: "mdl-hit", type: "line", source: "mdl", layout: { visibility: "none" }, paint: { "line-color": "#000", "line-opacity": 0, "line-width": 16 } },
      { id: "p38-hit", type: "line", source: "p38", layout: { visibility: "none" }, paint: { "line-color": "#000", "line-opacity": 0, "line-width": 16 } },
      { id: "baekdu-hit", type: "line", source: "baekdu", layout: { visibility: "none" }, paint: { "line-color": "#000", "line-opacity": 0, "line-width": 18 } },

      // 산맥
      { id: "ranges-hl", type: "line", source: "ranges", filter: ["in", ["get", "id"], ["literal", []]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffd23f", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 12, 9, 22], "line-opacity": 0.75, "line-blur": 3 } },
      { id: "ranges-2", type: "line", source: "ranges", filter: ["==", ["get", "order"], 2],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#c9803a", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.5, 9, 5], "line-dasharray": [2.5, 1.5], "line-opacity": 0.95 } },
      { id: "ranges-1", type: "line", source: "ranges", filter: ["==", ["get", "order"], 1],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#8f2f17", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 3.5, 9, 8], "line-opacity": 0.9 } },
      { id: "ranges-hit", type: "line", source: "ranges", paint: { "line-color": "#000", "line-opacity": 0, "line-width": 18 } },

      // 강
      { id: "rivers-hl", type: "line", source: "rivers", filter: ["in", ["get", "id"], ["literal", []]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffd23f", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 9, 10, 18], "line-opacity": 0.85, "line-blur": 2 } },
      { id: "rivers-casing", type: "line", source: "rivers", layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffffff", "line-opacity": 0.7, "line-width": ["interpolate", ["linear"], ["zoom"], 5, ["match", ["get", "kind"], "trib", 2.5, 4], 10, ["match", ["get", "kind"], "trib", 5, 8]] } },
      { id: "rivers-line", type: "line", source: "rivers", layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["match", ["get", "kind"], "trib", "#5a9bd0", "#1b6fb0"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, ["match", ["get", "kind"], "trib", 1.2, 2.2], 10, ["match", ["get", "kind"], "trib", 3, 5]] } },
      { id: "rivers-flow", type: "symbol", source: "rivers",
        layout: { "symbol-placement": "line", "symbol-spacing": ["interpolate", ["linear"], ["zoom"], 5, 60, 10, 90],
          "icon-image": "flow-arrow", "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.55, 8, 0.75, 11, 0.95],
          "icon-rotation-alignment": "map", "icon-pitch-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true } },
      { id: "rivers-hit", type: "line", source: "rivers", paint: { "line-color": "#000", "line-opacity": 0, "line-width": 16 } },

      // 산·기준점
      { id: "peaks-hl", type: "circle", source: "peaks", filter: ["in", ["get", "id"], ["literal", []]],
        paint: { "circle-radius": 13, "circle-color": "#ffd23f", "circle-opacity": 0.8, "circle-blur": 0.3, "circle-pitch-alignment": "viewport" } },
      { id: "peaks-pt", type: "circle", source: "peaks",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3.5, 10, 6], "circle-color": "#2a2320", "circle-stroke-color": "#fff", "circle-stroke-width": 1.5, "circle-pitch-alignment": "viewport" } },
      { id: "points-hl", type: "circle", source: "points", filter: ["in", ["get", "id"], ["literal", []]],
        paint: { "circle-radius": 13, "circle-color": "#ffd23f", "circle-opacity": 0.8, "circle-blur": 0.3, "circle-pitch-alignment": "viewport" } },
      { id: "points-pt", type: "circle", source: "points",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 4, 10, 6.5],
          "circle-color": ["match", ["get", "kind"], "pass", "#b0402a", "reservoir", "#2a8a8a", "#ffffff"],
          "circle-stroke-color": ["match", ["get", "kind"], "pass", "#ffffff", "reservoir", "#ffffff", "#1b6fb0"],
          "circle-stroke-width": 2, "circle-pitch-alignment": "viewport" } },
      { id: "sites-hl", type: "circle", source: "sites", filter: ["in", ["get", "id"], ["literal", []]],
        paint: { "circle-radius": 17, "circle-color": "#ffd23f", "circle-opacity": 0.85, "circle-blur": 0.3, "circle-pitch-alignment": "viewport" } },
      { id: "sites-ring", type: "circle", source: "sites",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 8, 10, 13], "circle-color": ["get", "color"], "circle-opacity": 0.22, "circle-pitch-alignment": "viewport" } },
      { id: "sites-pt", type: "circle", source: "sites",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 4.5, 10, 7], "circle-color": ["get", "color"], "circle-stroke-color": "#fff", "circle-stroke-width": 2, "circle-pitch-alignment": "viewport" } }
    ]
  };

  // ---- 첫 화면 카메라 ----
  // 한반도 전체와 남한의 섬(제주·백령도·울릉도·독도)이 한눈에 들어오게 한다. 1280×800·1024×768(왼쪽 메뉴를 편 상태)에서
  // 제주가 화면 아래로 잘리지 않도록 가운데를 북위 35.9°에 둔다.
  // 폭이 좁은 화면(휴대폰)은 울릉도·독도 대신 본토와 제주를 크게 보이고, 그래도 넘치면 fitHome에서 조금씩 멀리 본다.
  const mapEl = document.getElementById("map");
  const WIDE = !mapEl || mapEl.clientWidth >= 600;
  const HOME = WIDE ? { center: [128.0, 35.9], zoom: 5.95, pitch: 50, bearing: 0 } : { center: [126.9, 35.3], zoom: 5.5, pitch: 50, bearing: 0 };
  const PITCH_MAX = 70; // 최대 기울기(여백이 없을 때)
  // 첫 화면에 꼭 들어와야 할 곳: 국토의 끝(비단섬·풍서리·마라도), 제주 서·동쪽 끝, 백령도 +
  // 넓은 화면은 독도·울릉도, 좁은 화면은 본토 동해안 끝(두만강 하구·호미곶)
  const HOME_PTS = [[124.18, 39.79], [129.95, 43.0], [126.27, 33.11], [126.16, 33.3], [126.95, 33.46], [124.71, 37.97]]
    .concat(WIDE ? [[131.87, 37.24], [130.87, 37.5]] : [[130.7, 42.29], [129.57, 36.08]]);

  // 지도 만들기. 지도 프로그램(MapLibre)을 못 받았거나(학교망 차단·끊긴 인터넷) WebGL을 쓸 수 없으면 안내를 띄우고 null
  function makeMap() {
    const why = !window.maplibregl ? "lib" : !window.WebGLRenderingContext ? "webgl" : "";
    if (why) { mapFailed(why); return null; }
    try {
      return new maplibregl.Map({
        container: "map", style,
        center: HOME.center, zoom: HOME.zoom, pitch: HOME.pitch, bearing: HOME.bearing,
        // 더 기울이면 화면 위쪽에 하늘(지평선 너머)이 들어오는데, 그때부터 MapLibre 4가 지도 위 점·선을 하나도 찾지 못해 누르기·퀴즈가 먹통이 된다(72°에서 확인).
        // 카드 여백이 위에 있으면 이보다 더 낮춘다(pitchCap)
        maxPitch: PITCH_MAX,
        // 지도를 옮길 수 있는 범위. 폰에서 위쪽 카드가 화면의 절반 가까이 덮을 때도 압록강·두만강까지 카드 아래로 내려 보일 수 있게 북쪽·남쪽을 넉넉히 둔다
        maxBounds: [[112, 24], [146, 54]],
        attributionControl: { compact: true },
        locale: { "NavigationControl.ZoomIn": "확대", "NavigationControl.ZoomOut": "축소", "NavigationControl.ResetBearing": "북쪽을 위로, 평면으로 보기",
          "AttributionControl.ToggleAttribution": "지도 자료 출처 보기", "Map.Title": "한반도 3D 지형 지도" }
      });
    } catch (err) {
      console.error("[지도 만들기 실패]", err);
      mapFailed(/webgl/i.test(String(err && err.message)) ? "webgl" : "error");
      return null;
    }
  }
  // 3D 지도를 열 수 없을 때: 첫 소개(#start)를 그대로 두고 까닭과 글로 읽는 설명(learn/) 링크를 덧붙인다.
  // 검색 로봇도 3D(WebGL)를 못 쓰거나 파일을 덜 받으면 이 화면을 보므로, 오류 글이 소개보다 커 보이지 않게 한다.
  // 지도가 있어야 쓰는 메뉴는 CSS(body.no-map)로 숨기고, 다른 모듈은 App.map이 없으면 시작하지 않는다.
  function mapFailed(why) {
    App.noMap = why;
    document.body.classList.add("no-map");
    const box = document.getElementById("start"), el = document.getElementById("mapStatus");
    if (!box || !el) return;
    const reason = why === "webgl"
      ? "이 기기나 브라우저에서 3D 그래픽(WebGL)을 쓸 수 없어요. 브라우저 설정에서 '하드웨어 가속'을 켜거나, 브라우저를 최신으로 업데이트하거나, 다른 기기에서 열어 보세요."
      : why === "lib"
        ? (navigator.onLine === false
          ? "인터넷 연결이 끊겨 3D 지도 프로그램을 내려받지 못했어요. 인터넷에 연결한 뒤 '다시 시도'를 눌러 주세요."
          : "3D 지도 프로그램(MapLibre)을 내려받지 못했어요. 인터넷이 불안정하거나, 학교·회사 인터넷에서 지도 프로그램 주소(unpkg.com)를 막고 있을 수 있어요.")
        : "지도를 만드는 중에 문제가 생겼어요. '다시 시도'를 눌러 보세요.";
    box.classList.add("fail");
    el.className = "map-fail";
    el.innerHTML = `<p><b>지금은 3D 지도를 열 수 없어요.</b> ${reason}</p><button type="button" class="ghost" data-retry>다시 시도</button>`;
    const links = document.querySelector(".learn-links");
    if (links) {
      const more = document.createElement("div");
      more.className = "start-more";
      more.innerHTML = "<p>지도 없이도 글과 그림으로 볼 수 있어요.</p>";
      more.appendChild(links.cloneNode(true));
      el.after(more);
    }
    el.querySelector("[data-retry]").onclick = () => location.reload();
  }

  const map = makeMap();
  if (!map) return;
  App.map = map;
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-left");
  const scaleBar = new maplibregl.ScaleControl({ unit: "metric" });
  map.addControl(scaleBar, "bottom-right");
  // 한 번에 멀리 옮긴 직후에는 그 자리의 땅 그림이 아직 없어 길이가 0으로 재져 'NaN'이 뜬다 → 비워 두면 아래 idle에서 다시 잰다
  const scaleEl = map.getContainer().querySelector(".maplibregl-ctrl-scale");
  map.on("move", () => { if (scaleEl && /NaN/.test(scaleEl.textContent)) scaleEl.textContent = "\u00a0"; });
  fitHome();
  foldAttribution();

  // 창을 배율이 다른 화면(교실 TV·보조 모니터 등)으로 옮기면 창 크기는 그대로라 지도 라이브러리가 배율이 바뀐 걸 모른다.
  // 그대로 두면 이름표가 '지형에 가린 것'으로 잘못 계산돼 흐려지고 누른 곳도 어긋나므로, 배율이 바뀌면 지도를 다시 맞춘다.
  (function watchRatio() {
    const mq = window.matchMedia && matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    if (mq && mq.addEventListener) mq.addEventListener("change", () => { map.resize(); map.redraw(); watchRatio(); }, { once: true });
  })();

  // 화면이 예상보다 좁거나 낮으면(작은 노트북·휴대폰 가로 화면 등) HOME_PTS가 다 들어올 때까지 조금씩 멀리 본다.
  // 조작 버튼 자리는 비워 둔다. 넓은 화면은 왼쪽 위 한 줄(폭 약 75px, 높이 약 265px), 휴대폰 배치는 왼쪽 위 그림 버튼과 왼쪽 맨 아래 글자 버튼 줄(css .view-txt).
  function fitHome() {
    const W = mapEl ? mapEl.clientWidth : 0, H = mapEl ? mapEl.clientHeight : 0, bottom = WIDE ? 70 : 46;
    const phone = window.innerWidth <= 820;
    const free = q => phone ? q.x >= (q.y < 175 ? 48 : 10) && !(q.x < 215 && q.y > H - 100) : q.x >= (q.y < 270 ? 76 : 10);
    const fits = () => HOME_PTS.every(p => {
      const q = map.project(p);
      return q.y >= 10 && q.y <= H - bottom && q.x <= W - 10 && free(q);
    });
    for (let i = 0; W && H && i < 30 && !fits(); i++) map.setZoom(map.getZoom() - 0.05);
    App.homeView = { center: HOME.center.slice(), zoom: map.getZoom(), pitch: HOME.pitch, bearing: HOME.bearing }; // '처음 화면으로' 같은 버튼이 쓸 값
  }
  // 출처 표기(ⓘ)는 처음부터 접어 둔다. MapLibre의 compact 표기는 처음에 한 번 펼쳐졌다가 지도를 끌어야 접히는데,
  // 펼친 상자가 지도 아래 안내문과 제주를 가린다. 저절로 펼쳐지는 첫 순간만 접고, 그 뒤로는 ⓘ 버튼으로 펼친다.
  function foldAttribution() {
    const el = map.getContainer().querySelector(".maplibregl-ctrl-attrib");
    if (!el) return;
    const fold = () => {
      if (!el.classList.contains("maplibregl-compact-show")) return false;
      el.classList.remove("maplibregl-compact-show"); // MapLibre가 지도를 끌 때 접는 방식과 같다
      return true;
    };
    if (fold() || !window.MutationObserver) return;
    const mo = new MutationObserver(() => { if (fold()) mo.disconnect(); });
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    el.addEventListener("click", () => mo.disconnect(), { capture: true, once: true }); // 학생이 먼저 ⓘ를 누르면 그대로 둔다
  }

  // 흐름 방향 화살표 아이콘(선 방향 = 발원지 → 하구)
  function addArrowImage() {
    if (map.hasImage("flow-arrow")) return;
    const W = 28, H = 20, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d");
    g.lineCap = "round"; g.lineJoin = "round";
    const path = () => { g.beginPath(); g.moveTo(8, 4); g.lineTo(20, 10); g.lineTo(8, 16); };
    path(); g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.stroke();
    path(); g.strokeStyle = "#0d4f8a"; g.lineWidth = 3.5; g.stroke();
    map.addImage("flow-arrow", g.getImageData(0, 0, W, H), { pixelRatio: 1 });
  }
  map.on("styleimagemissing", e => { if (e.id === "flow-arrow") addArrowImage(); });

  // 안전장치: 그리기 중 오류가 한 번 나도 지도가 멈추지 않게 하고, 오류를 콘솔에 남긴다
  const rq = map._renderTaskQueue;
  if (rq && typeof rq.run === "function") {
    const run = rq.run.bind(rq);
    rq.run = function (t) {
      try { return run(t); }
      catch (err) { rq._currentlyRunning = false; console.error("[지도 그리기 오류]", err); map.triggerRepaint(); }
    };
  }

  App.exaggeration = 1.8;
  // 바탕 지도·높이(지형) 타일을 30초 안에 4번 이상 못 받으면 '자료 일부를 받지 못했어요' 알림을 한 번 띄운다(js/pwa.js의 App.netNote)
  const TILE_SRC = ["base-map", "base-sat", "dem-terrain", "dem-hill"];
  let tileErrs = [];
  map.on("error", e => {
    if (/^(vw|sat)-/.test(e.sourceId || "")) return; // 범위 밖·실패 타일: 아래 깔린 Esri 타일이 대신 보임
    console.error(e.error || e);
    if (!TILE_SRC.includes(e.sourceId)) return;
    const now = Date.now();
    tileErrs = tileErrs.filter(t => now - t < 30000).concat(now);
    if (tileErrs.length >= 4 && App.netNote) App.netNote("tiles");
  });
  // 이름표 자리 바로잡기: 지도 라이브러리(4.7.1)는 화면이 움직이는 순간에만 이름표·퀴즈 기호의 자리(땅 높이만큼 올라간 곳)와 산에 가렸는지를 따진다.
  // 공유 링크나 '동작 줄이기'처럼 한 번에 옮기면 그곳의 땅 높이가 반영되기 전에 따지고 끝나서, 이름표가 어긋나거나 흐린 채로 남는다.
  // 그래서 움직임이 멈추고 다 그려지면 한 번 더 따지게 한다. 자동 회전·강 따라가기처럼 계속 움직이는 동안은 다음 움직임이 취소하므로 느려지지 않는다.
  const pins = new Set(); // 지금 지도에 올라가 있는 표시(이름표·퀴즈 기호·단면도 점 등)
  const MK = maplibregl.Marker.prototype, mkAdd = MK.addTo, mkRemove = MK.remove;
  MK.addTo = function (m) {
    // 라이브러리의 addTo는 모든 표시의 이름(aria-label)을 같은 말로 덮어쓴다. 따로 붙인 이름(A 지점 고르기)은 되돌리고, 없으면 지워서 표시에 적힌 글자(백두산 2,744 · 백지도 번호)를 읽게 한다
    const el = this.getElement(), own = el.getAttribute("aria-label");
    mkAdd.call(this, m);
    if (own === null) el.removeAttribute("aria-label"); else el.setAttribute("aria-label", own);
    pins.add(this); // 라이브러리의 addTo가 remove를 먼저 부르므로 나중에 넣는다
    return this;
  };
  MK.remove = function () { pins.delete(this); return mkRemove.call(this); };
  let pinStale = false, pinTimer = 0;
  map.on("movestart", () => clearTimeout(pinTimer));
  map.on("moveend", () => { pinStale = true; });
  map.on("terrain", () => { pinStale = true; }); // '산 높이'를 바꾸면 라이브러리의 깊이 그림이 잠깐 비어서 모두 가려진 것으로 읽힌다
  map.on("data", e => { if (e.sourceId === "dem-terrain" && e.tile) pinStale = true; });
  map.on("idle", () => {
    if (!pinStale) return;
    clearTimeout(pinTimer);
    pinTimer = setTimeout(() => {
      pinStale = false;
      pins.forEach(m => m.setLngLat(m.getLngLat()).setOpacity());
      scaleBar.setUnit("metric"); // 축척 막대도 움직일 때만 다시 재므로, 땅 높이가 늦게 오면 틀린 길이로 남는다 → 다시 재게 한다
      scheduleCull();
    }, 60);
  });
  // 먼 사진 타일도 가까운 타일과 같은 단계로 받는다. 지도 라이브러리는 3D 지형이 켜져 있으면 먼 곳을 낮은 단계로 받는데,
  // Esri 사진은 단계마다 바다 색이 달라서 단계가 섞이면 바다 한가운데를 가로지르는 줄이 생긴다.
  // 큰 화면에서 타일이 너무 많아지면 모두 한 단계 낮춰 받고(조금 흐려도 줄은 없다), 60도 넘게 눕혀 아주 멀리까지 보일 때는 라이브러리 방식대로 둔다.
  function evenSat() {
    const sc = map.style && map.style.sourceCaches && map.style.sourceCaches["base-sat"], update = sc && sc.update, MANY = 200;
    if (!update) return;
    let many = false;
    sc.update = function (tr, terrain) {
      const cover = tr && tr.coveringTiles;
      if (!cover || !tr.coveringZoomLevel) return update.call(this, tr, terrain);
      tr.coveringTiles = o => {
        const only = z => cover.call(tr, Object.assign({}, o, { minzoom: z, maxzoom: z })), z = Math.min(o.maxzoom, tr.coveringZoomLevel(o));
        let list = only(z);
        many = list.length > (many ? MANY * 0.8 : MANY); // 경계에서 왔다 갔다 하며 깜박이지 않게 돌아올 때는 더 줄어야 돌아온다
        if (many) list = tr.pitch > 60 ? null : only(z - 1);
        return list && list.length <= MANY ? list : cover.call(tr, o);
      };
      try { return update.call(this, tr, terrain); } finally { delete tr.coveringTiles; }
    };
  }
  // 자세한 사진이 서서히 짙어지는 동안에는 땅에 그려 둔 그림을 버리고 다시 그리게 한다.
  // 라이브러리(4.7.1)는 확대만 바뀌면 그려 둔 그림을 그대로 써서, 덜 짙은 사진이 네모로 남는다.
  let cutSeen = -1;
  map.on("zoom", () => {
    const k = App.base === "sat" ? Math.min(1, Math.max(0, (map.getZoom() - CUT_IN[0]) / (CUT_IN[1] - CUT_IN[0]))) : -1;
    if (k !== cutSeen && map.terrain) map.terrain.sourceCache.freeRtt();
    cutSeen = k;
  });
  map.on("data", e => { if (e.tile && e.sourceId !== "vw-sat") heard++; }); // getPic이 느린 인터넷인지 답이 없는 것인지 가릴 때 쓴다
  // 가림판이 늦게 와서 빠진 타일 자리는 라이브러리가 땅 그림을 다시 그리지 않아 옛 사진이 남는다. 다 받은 뒤 한 번 새로 그리게 한다
  map.on("idle", () => {
    if (!healed) return;
    healed = false;
    if (map.terrain) map.terrain.sourceCache.freeRtt();
    map.triggerRepaint();
  });
  // 보일 곳이 없는 사진 타일은 만들지도 않게 한다(라이브러리가 '없는 타일인지' 물을 때 쓰는 hasTile)
  function skipEmpty() {
    Object.values(CUT).forEach(c => {
      const s = map.getSource(c.layer), has = s && s.hasTile;
      if (has) s.hasTile = t => has.call(s, t) && cutNeed(c, t.canonical.z, t.canonical.x, t.canonical.y);
    });
  }
  // 독도 둘레처럼 바다가 갑자기 깊어지는 곳에서 지도가 네모나게 비지 않게 한다. 라이브러리(4.7.1)는 화면 가운데 타일의 가장 낮은 곳까지만 그리므로,
  // 동경 128도 동쪽과 제주 남쪽 먼바다에서는 화면에 들어올 만한 깊은 바다까지 그리게 한다(동해의 최저는 약 3,700m, 해안과 울릉도·독도에서 80km 안은 2,700m보다 얕음).
  // 깊게 잡으면 먼 곳까지 그리느라 느려지므로, 크게 볼수록 얕게 잡고 육지를 가까이 볼 때(확대 13부터)는 더하지 않는다.
  // '산 높이'를 바꾸면 지형이 새로 만들어지므로 낱개가 아니라 틀을 고친다.
  function deepSea() {
    const T = map.terrain && Object.getPrototypeOf(map.terrain), low = T && T.getMinTileElevationForLngLatZoom;
    if (low) T.getMinTileElevationForLngLatZoom = function (c, z) {
      const v = low.call(this, c, z), isle = c.lng > 130.3 || c.lat < 32.5; // isle: 울릉도·독도 둘레와 제주 남쪽 먼바다
      if (c.lng <= 128 && !isle) return v;
      const deep = z < 10 ? 3700 : z < (isle ? 13 : 12) ? 2700 : z < 13 ? 1500 : isle || v < 0 ? 500 : 0;
      return Math.min(v, -deep * this.exaggeration);
    };
  }
  // 첫 소개는 지도가 다 준비되면(load) 걷는다. 그 전이라도 소개 밖을 누르거나(Enter 포함) 검색창에 글을 쓰거나 8초가 지나면
  // 소개만 걷고 '불러오는 중' 알림을 남긴다(답이 없는 타일 하나 때문에 이미 그려진 지도를 가리지 않게)
  // 소개가 지도를 덮고 있는 동안에는 가려진 지도 단추로 Tab이 들어가지 않게 막아 둔다(inert)
  const pane = map.getContainer(), PEEK = ["pointerdown", "click", "input"];
  const endPeek = () => { clearTimeout(peekT); PEEK.forEach(t => document.removeEventListener(t, peek, true)); pane.inert = false; };
  const peek = e => { if (e && e.target.closest && e.target.closest("#start")) return; document.documentElement.classList.add("seen"); endPeek(); };
  const peekT = setTimeout(peek, 8000);
  PEEK.forEach(t => document.addEventListener(t, peek, true));
  pane.inert = !document.documentElement.classList.contains("seen");
  map.on("load", () => {
    const st = document.getElementById("start"), wait = document.getElementById("mapStatus"); // 첫 소개와 '지도를 불러오는 중…' 걷기
    endPeek();
    // 소개는 지우지 않고 숨긴다: 구글은 지도가 다 뜬 뒤의 화면 코드에 남아 있는 글을 읽는다. 다 쓴 '불러오는 중' 알림만 지운다
    if (st) { st.classList.add("done"); setTimeout(() => { st.hidden = true; if (wait) wait.remove(); }, 350); }
    addArrowImage();
    // 지도가 준비되기 전에 투어나 목록을 눌러 벌써 날아가는 중이면 도착한 뒤에 3D 땅을 켠다.
    // 나는 도중에 켜면 라이브러리(4.7.1)가 목적지의 땅 높이를 몰라 오류를 내고 화면이 그 자리에서 멈춘다
    (function land() {
      if (map.isEasing()) { map.once("moveend", land); return; } // 도착하자마자 다시 날면 그다음 도착을 기다린다
      map.setTerrain({ source: "dem-terrain", exaggeration: App.exaggeration });
      deepSea();
    })();
    evenSat();
    skipEmpty();
    map.setSky && map.setSky({ "sky-color": "#bcd3e6", "horizon-color": "#efe9da", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-color": "#efe9da", "fog-ground-blend": 0.2 });
    buildLabels();
    App.ready = true;
    document.dispatchEvent(new Event("app:ready"));
  });

  // ---- 이름표(HTML 마커) ----
  // o.id: 설명 카드가 있는 이름표는 마우스·터치로 누를 수 있다(lbl-hit). 누르면 지도에서 그 항목을 누른 것과 같은 길(App.onMapClick)로 열린다.
  //       Tab 순서에는 넣지 않는다(키보드는 검색·목록에서 찾기로).
  // o.offset: 점과 이름표 사이 간격(px). 이름표 바깥 상자의 transform은 MapLibre가 화면 위치를 넣는 자리라 CSS로 주면 덮어써진다.
  // o.tier: 겹칠 때 남길 순서(작을수록 먼저, cullLabels. 안 주면 1 = 켜 둔 층의 이름 상자로 늘 보임).
  // o.ids: 이 항목들이 강조(App.hlIds)되면 늘 보이게 할 id(기본: o.id)
  const LBLS = [];
  function addLabel(group, lngLat, html, cls, anchor, o) {
    o = o || {};
    const el = document.createElement("div");
    el.className = "lbl " + cls + (o.id ? " lbl-hit" : "");
    el.innerHTML = html;
    if (o.id) el.dataset.id = o.id;
    const m = new maplibregl.Marker({ element: el, anchor: anchor || "center", offset: o.offset || [0, 0] }).setLngLat(lngLat).addTo(map);
    (App.markers[group] = App.markers[group] || []).push(m);
    LBLS.push({ el, ids: o.ids || (o.id ? [o.id] : []), tier: o.tier == null ? 1 : o.tier, sub: o.sub || 0, n: LBLS.length });
    return el;
  }
  const fmt = n => n.toLocaleString("ko-KR");
  const MAJOR_PEAKS = ["baekdu", "gwanmo", "geumgangsan", "seorak", "taebaeksan", "sobaeksan", "songni", "deogyu", "jiri", "halla", "bukhansan", "nangnimsan"];
  // 겹칠 때 남길 순서(tier, cullLabels): 고른 것(강조)과 1 켜 둔 층의 이름 상자(지역 구분·옛 도·국립공원·바다·휴전선·38선)는 늘 보인다.
  //   나머지는 2 1차 산맥·큰 강 → 3 주요 산 → 4 2차 산맥·작은 강 → 5 지형 사례 → 6 고개·발원지·합류점·저수지와 작은 산 순서로 남긴다.
  //   (이름 상자는 사용자가 일부러 켠 층의 이름이라 숨기지 않는다. 첫 화면에서 지역 구분을 켜면 기본 이름표에 밀려 10개 중 9개가 숨는 것을 막음)
  const MINOR_RIVERS = ["mangyeong", "dongjin", "hyeongsan", "cheongcheon"];
  // 해안 지형 분류색(#0f9a9a)은 흰 바탕과 대비가 약 3.4:1이라 이름표 글자만 진하게(약 6:1). 지도 위 점은 분류색 그대로
  const SITE_INK = { coast: "#0b6e6e" };
  function buildLabels() {
    G.peaks.forEach(p => {
      const major = MAJOR_PEAKS.includes(p.id);
      addLabel("peaks", p.c, `${p.name}<small>${fmt(p.h)}</small>`, "lbl-peak" + (major ? "" : " minor"), "bottom", { id: p.id, offset: [0, -12], tier: major ? 3 : 6, sub: -p.h });
    });
    G.ranges.forEach(r => addLabel("ranges", r.label, r.name, "lbl-range" + (r.order === 2 ? " o2" : ""), null, { id: r.id, tier: r.order === 2 ? 4 : 2 }));
    G.rivers.forEach(r => addLabel("rivers", r.label, r.name, "lbl-river" + (r.kind === "trib" ? " trib minor" : "") + (MINOR_RIVERS.includes(r.id) ? " minor" : ""), null,
      { id: r.id, tier: r.kind === "trib" || MINOR_RIVERS.includes(r.id) ? 4 : 2 }));
    // 고개·발원지는 같은 순서(6)의 작은 산보다 먼저 남긴다(고개는 지역을 나누는 기준, 발원지는 강 문제에 자주 나옴)
    G.points.forEach(p => addLabel("points", p.c, p.name, "lbl-point" + (p.kind === "pass" ? "" : " src"), "bottom", { id: p.id, offset: [0, -11], tier: 6, sub: -1e4 }));
    (G.sites || []).forEach(p => {
      const el = addLabel("sites", p.c, `${p.name}<small>${p.type}</small>`, "lbl-site", "top", { id: p.id, offset: [0, 10], tier: 5 });
      el.style.color = SITE_INK[p.cat] || G.siteCats[p.cat].color;
    });
    addLabel("baekdu", G.baekdu.label, "백두대간", "lbl-range lbl-baekdu", null, { id: G.baekdu.id, tier: 2 }).style.color = "#2f6b3a";
    addLabel("p38", [125.3, 38], "38선<small>북위 38°</small>", "lbl-p38", "bottom", { id: "p38" });
    if (G.mdl) {
      addLabel("mdl", [127.62, 38.37], "휴전선<small>군사 분계선</small>", "lbl-mdl", "bottom", { id: "mdl" });
      addLabel("mdl", [126.677, 37.956], "판문점", "lbl-pmj", "bottom", { id: "mdl" }); // 판문점은 휴전선 위에 있어 지도에서 눌러도 휴전선 카드가 열린다
      // 38선·휴전선 비교 메모는 따로 설명 카드가 없어 누르지 않는다(누르면 그 자리의 지도를 누른 것과 같다)
      addLabel("mdl", [128.33, 38.17], "38선 북쪽 → 지금 남한<small>속초 · 양양 · 철원 · 인제</small>", "lbl-gain", null, { ids: ["mdl", "p38"] });
      addLabel("mdl", [126.25, 37.9], "38선 남쪽 → 지금 북한<small>개성 · 옹진 · 연백</small>", "lbl-loss", null, { ids: ["mdl", "p38"] });
    }
    // 옛 도 이름표: 이름의 유래를 함께
    const DO_LBL = { gyeonggi: [127.25, 37.5], chungcheong: [127.25, 36.55], jeolla: [127.05, 35.3], gyeongsang: [128.65, 35.95], gangwon: [128.35, 37.75], jeju: [126.55, 33.36] };
    // 옛 도 이름표는 여러 시·도를 묶은 이름이라 누르지 않는다(누르면 그 자리의 시·도가 열린다)
    Object.entries(G.doGroups || {}).forEach(([k, d]) => {
      if (!DO_LBL[k]) return;
      const el = addLabel("sido", DO_LBL[k], `${d.name}<small>${d.origin.length < 12 ? d.origin : k === "jeju" ? "옛 이름 탐라" : "도읍 둘레의 땅"}</small>`, "lbl-do", null,
        { ids: (G.sido || []).filter(s => s.group === k).map(s => s.id) });
      el.style.borderColor = DO_COLOR[k];
    });
    (G.extremes || []).forEach(x => addLabel("seas", x.c, `${x.name}<small>${x.key}</small>`, "lbl-ext", "left", { id: x.id }));
    [["seas", [130.6, 36.55], "동해 EEZ"], ["seas", [124.4, 35.6], "황해 EEZ"], ["seas", [127.3, 32.3], "남해·동중국해 EEZ"]].forEach(([g, c, t]) => addLabel(g, c, t, "lbl-zone", null, { ids: ["sea-eez"] }));
    (G.parks || []).forEach(p => addLabel("parks", p.label, `${p.short}<small>${p.year}년<span> 지정</span>${p.noShape ? " · 위치만 대략" : ""}</small>`, "lbl-park" + (p.noShape ? " lbl-approx" : ""), null, { id: p.id }));
    G.regions.forEach(r => {
      const el = addLabel("regions", r.c, `${r.name}<small>${r.sub}</small>`, "lbl-region", null, { id: r.id });
      el.style.background = r.color + "e6";
      App.regionEls[r.id] = el;
    });
    Object.keys(App.markers).forEach(k => setLabelsVisible(k, App.layerOn[k] !== false));
    const zoomClass = () => map.getContainer().classList.toggle("z-low", map.getZoom() < 7);
    map.on("zoomend", zoomClass);
    zoomClass();
    // 겹침 정리: 지도를 옮기거나 확대·축소한 뒤(확대·축소는 작은 이름 숨김 z-low가 바뀌므로 바로), 크기가 바뀐 뒤, 글꼴을 다 불러온 뒤
    ["moveend", "resize"].forEach(ev => map.on(ev, () => scheduleCull(90)));
    map.on("zoomend", () => scheduleCull());
    map.on("idle", () => scheduleCull());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scheduleCull());
    scheduleCull();
  }
  function setLabelsVisible(group, on) {
    (App.markers[group] || []).forEach(m => (m.getElement().style.display = on ? "" : "none"));
    scheduleCull();
  }

  // ---- 이름표 겹침 정리 ----
  // 겹치는 이름표는 순서(tier)가 앞선 것만 남기고 나머지는 잠시 숨긴다(lbl-cull: 투명하게, 누를 수 없게).
  // 지도를 옮기거나 확대해 자리가 나면 다시 보인다. .minor·z-low·퀴즈 숨김·레이어 끄기(display:none)로
  // 이미 안 보이는 이름표는 건너뛰므로 그 규칙들과 부딪히지 않는다. 지형에 가려 흐린 이름표는 맨 뒤로 한다.
  // 위치를 모두 먼저 읽고 그다음에 class를 쓴다(읽기·쓰기를 섞으면 브라우저가 화면 배치를 여러 번 다시 계산한다).
  const isQuiet = () => App.mode === "quiz" || document.body.classList.contains("quiz-mode"); // 퀴즈·백지도: 이름표는 누를 수 없고 미리보기도 없다
  let cullRaf = 0, cullTimer = 0, cullWait = 0;
  function scheduleCull(delay) {
    clearTimeout(cullTimer);
    if (delay) {
      // 강 따라가기·회전처럼 화면이 계속 움직이면 moveend가 매 프레임 오므로, 그래도 0.4초에 한 번은 정리한다
      const now = performance.now();
      if (!cullWait) cullWait = now;
      if (now - cullWait < 400) { cullTimer = setTimeout(() => scheduleCull(0), delay); return; }
    }
    cullWait = 0;
    if (!cullRaf) cullRaf = requestAnimationFrame(cullLabels);
  }
  function cullLabels() {
    cullRaf = 0;
    const box = map.getContainer();
    box.classList.toggle("lbl-quiet", isQuiet());
    const cr = box.getBoundingClientRect();
    const hl = new Set(App.hlIds || []);
    const live = [], off = [];
    // 읽기
    LBLS.forEach(L => {
      const el = L.el;
      let r = null;
      if (el.style.display !== "none") {
        const cs = getComputedStyle(el);
        if (cs.display !== "none" && cs.visibility !== "hidden") {
          r = el.getBoundingClientRect();
          if (!r.width || !r.height || r.right < cr.left || r.left > cr.right || r.bottom < cr.top || r.top > cr.bottom) r = null;
        }
      }
      if (!r) { off.push(el); return; }
      // 고른 것(강조) → tier 순 → 지형에 가려 흐린 이름표(MapLibre가 opacity 0.2로 둠)는 맨 뒤
      const chosen = L.ids.some(id => hl.has(id)), faint = parseFloat(el.style.opacity) < 0.5;
      live.push({ el, r, rank: chosen ? 0 : L.tier + (faint ? 100 : 0), pin: chosen || (L.tier === 1 && !faint), sub: L.sub, n: L.n });
    });
    live.sort((a, b) => a.rank - b.rank || a.sub - b.sub || a.n - b.n);
    // 늘 보이는 것(pin)부터 자리를 잡고, 나머지는 앞선 이름표와 겹치면 숨긴다
    const kept = [], P = 2;
    live.forEach(x => {
      const r = x.r;
      x.cull = !x.pin && kept.some(k => r.left < k.right + P && r.right > k.left - P && r.top < k.bottom + P && r.bottom > k.top - P);
      if (!x.cull) kept.push(r);
    });
    // 쓰기
    off.forEach(el => el.classList.remove("lbl-cull"));
    live.forEach(x => x.el.classList.toggle("lbl-cull", x.cull));
  }

  // ---- 레이어 켜고 끄기 ----
  const groups = {
    rivers: ["rivers-hl", "rivers-casing", "rivers-line", "rivers-hit"],
    flow: [],
    ranges: ["ranges-hl", "ranges-1", "ranges-2", "ranges-hit"],
    peaks: ["peaks-hl", "peaks-pt"],
    points: ["points-hl", "points-pt"],
    sites: ["sites-hl", "sites-ring", "sites-pt"],
    streams: ["streams-fill", "streams-line"],
    basins: ["basins-fill", "basins-line", "subbasins-fill", "subbasins-line", "std-line"],
    baekdu: ["baekdu-hl", "baekdu-line", "baekdu-hit"],
    p38: ["p38-hl", "p38-line", "p38-hit"],
    sido: ["sido-fill", "sido-line"],
    parks: ["parks-fill", "parks-line"],
    seas: ["seas-fill", "seas-line", "seas-dash", "extremes-pt"],
    air: ["air-sea", "air-land"],
    mdl: ["mdl-hl", "mdl-casing", "mdl-line", "mdl-hit"],
    regions: []
  };
  App.layerOn = { flow: true, rivers: true, ranges: true, peaks: true, points: true, sites: true, basins: false, baekdu: false, regions: false, p38: false, sido: false, mdl: false, streams: false, parks: false, seas: false, air: false };
  App.groups = groups;
  App.setLayer = function (key, on) {
    App.layerOn[key] = on;
    if (key === "basins" && on) addStdBasins();
    if (key === "streams" && on) addStreams();
    if ((key === "seas" || key === "air") && on) addSeas();
    const apply = () => {
      (groups[key] || []).forEach(id => map.getLayer(id) && map.setLayoutProperty(id, "visibility", on ? "visible" : "none"));
      setLabelsVisible(key, on);
      if (key === "rivers" || key === "flow")
        map.setLayoutProperty("rivers-flow", "visibility", App.layerOn.rivers && App.layerOn.flow ? "visible" : "none");
      // 기후 관측 지점(흰 네모): 기후 지도가 켜져 있고 '관측 지점'도 켜져 있을 때만 보인다
      if ((key === "climate" || key === "stations") && map.getLayer("climate-pt"))
        map.setLayoutProperty("climate-pt", "visibility", App.layerOn.climate && App.layerOn.stations !== false ? "visible" : "none");
    };
    App.ready ? apply() : document.addEventListener("app:ready", apply, { once: true });
    const cb = document.querySelector(`input[data-layer="${key}"]`);
    if (cb) cb.checked = on;
    if (key === "rivers") { // '흐르는 방향'은 강 선 위에 그리므로 강을 켰을 때만 고를 수 있다
      const flow = document.querySelector('input[data-layer="flow"]');
      if (flow) flow.disabled = !on;
    }
  };

  // ---- 강조 ----
  App.highlight = function (ids) {
    ids = ids || [];
    App.hlIds = ids;
    const f = ["in", ["get", "id"], ["literal", ids]];
    ["rivers-hl", "ranges-hl", "peaks-hl", "points-hl", "baekdu-hl", "sites-hl", "p38-hl", "mdl-hl", "sido-hl-fill", "sido-hl-line", "parks-hl-line", "seas-hl-line", "extremes-hl", "basins-hl-fill", "basins-hl-line", "subbasins-hl-fill", "subbasins-hl-line"].forEach(l => map.getLayer(l) && map.setFilter(l, f));
    // 지역 이름표는 class로 강조한다. 이름표 바깥 상자의 transform·위치는 MapLibre가 화면 자리를 넣는 곳이라 건드리면 이름표가 엉뚱한 곳으로 튄다
    Object.entries(App.regionEls).forEach(([id, el]) => el.classList.toggle("lbl-hl", ids.includes(id)));
    hideTip();
    scheduleCull(); // 고른 것의 이름표를 겹침 정리에서 맨 먼저 남긴다
  };

  // ---- 바탕 · 과장 ----
  App.setBase = function (b) {
    App.base = b;
    const vis = (id, on) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    vis("base-map", b === "map" || b === "vmap");
    vis("vw-base", b === "vmap");
    ["base-sat", "sat-south", "sat-land", "vw-sat"].forEach(id => vis(id, b === "sat"));
    ["subbasins-line", "std-line"].forEach(id => map.getLayer(id) && map.setPaintProperty(id, "line-color", basinInk()));
    map.setPaintProperty("basins-line", "line-color", b === "sat" ? ["step", ["zoom"], "#24452c", 7, "#f4f1d8"] : "#24452c"); // 멀리서 본 사진은 밝아서 짙은 선이 더 잘 보인다
    map.getContainer().classList.toggle("on-photo", b === "sat"); // 어두운 사진 위에서는 이름표의 흰 테를 두껍게(css)
    map.setPaintProperty("hillshade", "hillshade-exaggeration", b === "sat" ? 0.25 : b === "vmap" ? 0.35 : b === "relief" ? 0.85 : 0.55);
    document.querySelectorAll("#baseSeg [data-base]").forEach(x => {
      x.classList.toggle("active", x.dataset.base === b);
      x.setAttribute("aria-pressed", String(x.dataset.base === b));
    });
  };
  App.setExaggeration = function (v) {
    App.exaggeration = v;
    if (map.getTerrain()) map.setTerrain({ source: "dem-terrain", exaggeration: v }); // 아직 3D 땅이 없으면 켤 때(load) 이 값을 쓴다
    // 메뉴의 '산 높이' 막대와 글자를 맞춘다(공유 링크로 열 때도)
    const bar = document.getElementById("exag"), out = document.getElementById("exagOut");
    const say = v > 1 ? `실제의 ${v.toFixed(1)}배` : "실제 그대로";
    if (bar) { if (+bar.value !== v) bar.value = v; bar.setAttribute("aria-valuetext", say); }
    if (out) out.textContent = say;
  };

  // ---- 카메라 ----
  App.coordsOf = function (id) {
    const e = index[id];
    if (!e) return [];
    const it = e.item;
    if (it.mp && it.mp.length) return it.mp.flatMap(p => p[0]);
    return Array.isArray(it.c[0]) ? it.c : [it.c];
  };

  // 카드가 지도를 가리는 만큼 카메라에 여백(padding)을 둔다. 정해 둔 숫자 대신 지금 떠 있는 카드를 직접 잰다.
  // 폰(폭 820px 이하)은 위쪽 카드 → 위 여백(+ 아래 메뉴 시트), 넓은 화면은 오른쪽 카드 → 오른쪽 여백,
  // 단면도처럼 가로로 넓은 띠 카드 → 아래 여백. 떠 있는 카드가 없으면 0.
  const CARD_IDS = ["infoCard", "tourCard", "followCard", "quizCard", "blankCard", "profileCard"];
  const GAP = 12, SHEET_PEEK = 45; // 접힌 아래 메뉴 띠: 위 테두리 1px + 손잡이 44px (css .sidebar.collapsed)
  const isNarrow = () => window.innerWidth <= 820;
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const toLL = p => {
    if (!p) return null;
    const a = Array.isArray(p) ? [+p[0], +p[1]] : [+p.lng, +p.lat];
    return isFinite(a[0]) && isFinite(a[1]) ? a : null;
  };
  // 값이 빈 키는 뺀다(MapLibre에 undefined가 들어가면 NaN이 됨). essential도 빼서 '동작 줄이기' 설정을 따르게 한다
  const clean = o => {
    const r = {};
    Object.keys(o || {}).forEach(k => { if (o[k] != null && k !== "essential") r[k] = o[k]; });
    return r;
  };
  // 폰: 아래 메뉴 시트가 지도를 덮는 높이(접혀 있으면 손잡이 띠만). 넓은 화면은 0
  function sheetCover() {
    if (!isNarrow()) return 0;
    const sb = document.getElementById("sidebar");
    return sb && !sb.classList.contains("collapsed") ? sb.offsetHeight : SHEET_PEEK;
  }
  function cardBoxes() {
    const out = [];
    CARD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el || el.classList.contains("hidden")) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push(r);
    });
    return out;
  }
  App.cardPadding = function () {
    const p = { top: 0, bottom: 0, left: 0, right: 0 };
    const box = map.getContainer().getBoundingClientRect(), W = box.width, H = box.height;
    const cards = cardBoxes();
    if (!W || !H || !cards.length) return p;
    cards.forEach(r => {
      const l = Math.max(r.left, box.left) - box.left, rt = Math.min(r.right, box.right) - box.left;
      const t = Math.max(r.top, box.top) - box.top, b = Math.min(r.bottom, box.bottom) - box.top;
      if (rt <= l || b <= t) return;
      const w = rt - l, h = b - t;
      if (w >= W * 0.6 || (w >= 600 && w >= h * 2.5)) { // 가로로 넓은 카드: 위 또는 아래
        if (t + b < H) p.top = Math.max(p.top, b + GAP);
        else p.bottom = Math.max(p.bottom, H - t + GAP);
      } else if (l + rt > W) p.right = Math.max(p.right, W - l + GAP); // 옆 카드
      else p.left = Math.max(p.left, rt + GAP);
    });
    if (isNarrow()) p.bottom = Math.max(p.bottom, sheetCover() + GAP); // 폰: 아래 메뉴 시트
    // 지도는 가로·세로로 적어도 35%씩 남긴다
    [["top", "bottom", H], ["left", "right", W]].forEach(([a, z, size]) => {
      const s = p[a] + p[z], max = size * 0.65;
      if (s > max) { p[a] *= max / s; p[z] *= max / s; }
    });
    Object.keys(p).forEach(k => (p[k] = Math.round(p[k])));
    return p;
  };
  // 지점이 카드·화면 밖·(폰) 아래 메뉴 시트에 가려 안 보이는지 판정하는 함수
  function coverTest() {
    const box = map.getContainer().getBoundingClientRect(), W = box.width, H = box.height;
    const rs = cardBoxes().map(r => [r.left - box.left - 6, r.right - box.left + 6, r.top - box.top - 6, r.bottom - box.top + 6]);
    const bottom = H - Math.max(6, rs.length ? sheetCover() : 0);
    return p => {
      const q = map.project(p);
      if (!isFinite(q.x) || !isFinite(q.y)) return false;
      if (q.x < 6 || q.y < 6 || q.x > W - 6 || q.y > bottom) return true;
      return rs.some(r => q.x >= r[0] && q.x <= r[1] && q.y >= r[2] && q.y <= r[3]);
    };
  }
  // 최대 기울기: 화면 위쪽에 하늘이 들어오기 직전까지. 폰의 위쪽 카드처럼 위 여백이 있으면 원근의 중심이 아래로 내려가
  // 더 낮은 기울기에서도 하늘이 들어오고, 그러면 MapLibre 4가 점·선을 하나도 찾지 못한다(누르기·퀴즈 먹통).
  // 원근 중심에서 화면 맨 위까지의 각도 = atan(중심 높이 ÷ 카메라 거리 1.5H)  (MapLibre 기본 시야각 36.87°)
  function pitchCap(pd) {
    const H = map.getContainer().clientHeight;
    if (!H || !pd) return PITCH_MAX;
    const cy = ((pd.top || 0) + H - (pd.bottom || 0)) / 2;
    return Math.max(45, Math.min(PITCH_MAX, Math.floor(90 - Math.atan(cy / (1.5 * H)) * 180 / Math.PI - 1.5)));
  }
  // 움직임이 끝나면 지금 여백에 맞춰 최대 기울기를 다시 건다(낮출 때는 끝난 뒤에: 움직이는 중에 낮추면 기울기가 툭 꺾인다).
  // 새 움직임이 앞 움직임을 끊을 때도 moveend가 오므로, 한 박자 뒤에 아직 멈춰 있을 때만 건다(그 새 움직임이 끝날 때 다시 온다)
  let capTimer = 0;
  map.on("moveend", () => {
    clearTimeout(capTimer);
    capTimer = setTimeout(() => {
      if (map.isMoving()) return;
      const c = pitchCap(map.getPadding());
      if (c === map.getMaxPitch()) return;
      // 상한만 낮추면 MapLibre가 기울기를 소리 없이 꺾어(움직임 이벤트 없음) 이름표·핀(HTML)이 옛 자리에 남는다. 먼저 옮겨 이벤트가 나게 한다
      if (map.getPitch() > c) map.setPitch(c);
      map.setMaxPitch(c);
    }, 0);
  });
  // '동작 줄이기'면 날지 않고 바로 옮긴다(MapLibre flyTo는 이때 여백을 빼고 옮기므로 jumpTo를 직접 쓴다)
  function moveCam(o, how) {
    const cap = pitchCap(o.padding || map.getPadding());
    if (cap > map.getMaxPitch()) map.setMaxPitch(cap); // 높일 때는 먼저 풀어 두어야 목표 기울기까지 간다
    if ((o.pitch != null ? o.pitch : map.getPitch()) > cap) o.pitch = cap; // 새 여백에서 하늘이 들어올 기울기면 그만큼만 기울인다
    if (how === "jump" || o.animate === false || reduceMotion()) map.jumpTo(o);
    else if (how === "ease") map.easeTo(o);
    else map.flyTo(o);
  }
  // 지금 보여야 할 곳: 앱이 마지막으로 보여 준 지점들. 처음엔 지도 가운데("center"), 사용자가 지도를 직접 움직이면 없음(null)
  let focus = "center", clickAt = null;

  // 카메라 이동은 모두 여기나 App.fitCam을 거친다: 카드 여백을 붙이고 '동작 줄이기'를 따른다.
  // how: "fly"(기본)·"ease"·"jump". o.fit = [[서, 남], [동, 북]]이면 그 범위가 카드 밖에 다 들어오게, 필요할 때만 더 멀리서 본다
  App.camTo = function (o, how) {
    o = clean(o);
    if (o.fit) {
      const box = o.fit;
      delete o.fit;
      return App.fitCam(box, Object.assign(o, { maxZoom: o.zoom, padding: 20 }), how);
    }
    const c = toLL(o.center);
    if (c) o.center = c; else delete o.center;
    o.padding = App.cardPadding();
    focus = c ? [c] : "center";
    clickAt = null;
    moveCam(o, how);
  };
  // 여러 지점이 카드에 가리지 않는 곳에 모두 들어오게. o.padding은 그 안에서 더 띄울 바깥 여백(px), o.maxZoom은 최대 확대
  App.fitCam = function (pts, o, how) {
    const ll = (pts || []).map(toLL).filter(Boolean);
    if (!ll.length) return;
    o = clean(o);
    const m0 = o.padding == null ? 40 : o.padding, maxZoom = o.maxZoom;
    delete o.padding; delete o.maxZoom;
    const m = typeof m0 === "number" ? { top: m0, bottom: m0, left: m0, right: m0 } : m0;
    const b = ll.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(ll[0], ll[0]));
    const el = map.getContainer(), pc = App.cardPadding(), ps = map.getPadding();
    const fw = Math.max(0, el.clientWidth - pc.left - pc.right) / 4, fh = Math.max(0, el.clientHeight - pc.top - pc.bottom) / 4;
    const f = { top: Math.min(m.top || 0, fh), bottom: Math.min(m.bottom || 0, fh), left: Math.min(m.left || 0, fw), right: Math.min(m.right || 0, fw) };
    // cameraForBounds는 지금 걸린 여백(ps)에 주어진 여백을 더해 계산하므로, 새 카드 여백(pc) 기준이 되게 차이만큼 보정한다
    const dx = (pc.left + pc.right - (ps.left || 0) - (ps.right || 0)) / 2, dy = (pc.top + pc.bottom - (ps.top || 0) - (ps.bottom || 0)) / 2;
    const cam = map.cameraForBounds(b, clean({ bearing: o.bearing != null ? o.bearing : map.getBearing(), maxZoom,
      padding: { top: f.top + dy, bottom: f.bottom + dy, left: f.left + dx, right: f.right + dx } }));
    if (!cam || !isFinite(cam.zoom)) return App.camTo(Object.assign(o, { center: b.getCenter() }), how); // 너무 좁으면 가운데로만
    Object.assign(o, { center: toLL(cam.center), zoom: cam.zoom, bearing: cam.bearing, padding: pc });
    focus = ll;
    clickAt = null;
    moveCam(o, how);
  };
  // 지점들이 카드에 가려 있을 때만 카메라를 옮긴다(다 보이면 그대로 둔다)
  App.keepInView = function (pts) {
    const ll = (pts || []).map(toLL).filter(Boolean);
    if (!ll.length) return;
    focus = ll;
    clickAt = null;
    if (ll.some(coverTest())) reveal(ll);
  };
  function reveal(ll) {
    if (ll.length === 1) App.camTo({ center: ll[0], duration: 700 }, "ease");
    else App.fitCam(ll, { padding: 40, maxZoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), duration: 900 }, "ease");
  }
  // 지금 '위에서 (평면)'로 보고 있는지. 평면으로 보던 사람은 검색·목록에서 골라도 평면 그대로 간다
  App.isFlat = () => map.getPitch() < 12;
  App.flyToIds = function (ids, opts) {
    const pts = ids.flatMap(App.coordsOf);
    if (!pts.length) return;
    opts = Object.assign({ pitch: 55, bearing: map.getBearing(), duration: 1600 }, opts);
    const flat = App.isFlat();
    if (flat) opts.pitch = 0;
    // 공유 줄·용어 연결처럼 카드에 뒤이어 붙는 내용까지 들어간 뒤에 카드를 재도록 한 박자 늦춘다
    Promise.resolve().then(() => {
      if (pts.length === 1) App.camTo({ center: pts[0], zoom: opts.zoom || 9.3, pitch: flat ? 0 : 62, bearing: opts.bearing, duration: opts.duration });
      else App.fitCam(pts, { padding: isNarrow() ? 30 : { top: 80, bottom: 80, left: 60, right: 60 }, pitch: opts.pitch, bearing: opts.bearing, duration: opts.duration, maxZoom: opts.maxZoom || 9.5 });
    });
  };

  // 카드가 열리고 닫히거나 크기가 바뀔 때, 화면 크기가 바뀔 때: 여백을 다시 맞추고, 보여야 할 곳이 가려졌으면 꺼낸다.
  // 지도를 눌러 카드를 연 경우에는 누른 곳이 가렸을 때만 옮긴다(보이면 지도를 움직이지 않음).
  map.on("click", e => { clickAt = { ll: e.lngLat, t: Date.now() }; });
  map.on("movestart", e => { if (e.originalEvent) { focus = null; clickAt = null; } }); // 사용자가 직접 움직이면 그대로 둔다
  let syncTimer = 0, syncResized = false;
  function queueSync(resized) {
    if (resized) syncResized = true;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncCards, resized ? 160 : 40);
  }
  function syncCards() {
    if (map.isMoving() || (App.isOrbiting && App.isOrbiting())) { syncTimer = setTimeout(syncCards, 250); return; } // 움직이거나 자동 회전 중이면 끝난 뒤에(카드를 닫았다고 회전이 멈추지 않게)
    const resized = syncResized;
    syncResized = false;
    watchCards();
    const pc = App.cardPadding(), cur = map.getPadding();
    const same = ["top", "bottom", "left", "right"].every(k => Math.abs((cur[k] || 0) - pc[k]) < 2);
    const click = clickAt && Date.now() - clickAt.t < 1500 ? toLL(clickAt.ll) : null;
    clickAt = null;
    if (!cardBoxes().length) { if (!same) moveCam({ padding: pc, duration: 450 }, "ease"); return; } // 카드가 없으면 여백 0으로
    if (resized && !same) moveCam({ padding: pc }, "jump");
    if (click) focus = [click];
    if (!focus || (same && !resized && !click)) return;
    const covered = coverTest();
    if (focus === "center") { if (covered(map.getCenter())) moveCam({ padding: pc, duration: 500 }, "ease"); return; }
    if (focus.some(covered)) reveal(focus);
  }
  const watched = new Set();
  let cardObserver = null;
  function watchCards() {
    if (!window.ResizeObserver) return;
    if (!cardObserver) cardObserver = new ResizeObserver(es => queueSync(es.some(en => en.target === map.getContainer())));
    [map.getContainer()].concat(CARD_IDS.map(id => document.getElementById(id))).forEach(el => {
      if (el && !watched.has(el)) { watched.add(el); cardObserver.observe(el); }
    });
  }
  watchCards();
  document.addEventListener("app:ready", watchCards);
  window.addEventListener("resize", () => queueSync(true));
  window.addEventListener("orientationchange", () => queueSync(true));

  // 퀴즈: 답한 뒤에는 해설과 '다음 문제'가 카드 안에서 보이게 내려 주고, 새 문제는 맨 위부터 보여 준다(폰처럼 카드가 작을 때)
  const qCard = document.getElementById("quizCard"), qFb = document.getElementById("quizFeedback");
  if (qCard && qFb && window.MutationObserver) new MutationObserver(() => {
    if (!qFb.childNodes.length) { qCard.scrollTop = 0; return; }
    requestAnimationFrame(() => {
      if (qCard.classList.contains("hidden") || !qFb.offsetHeight) return;
      const nav = qCard.querySelector(".tour-nav");
      const navH = nav && getComputedStyle(nav).position === "sticky" ? nav.offsetHeight : 0;
      const view = qCard.clientHeight - navH, top = qFb.offsetTop - 8, bottom = qFb.offsetTop + qFb.offsetHeight + 8;
      if (top >= qCard.scrollTop && bottom <= qCard.scrollTop + view) return; // 이미 다 보임
      const y = Math.max(0, Math.min(top, bottom - view));
      if (qCard.scrollTo) qCard.scrollTo({ top: y, behavior: reduceMotion() ? "auto" : "smooth" });
      else qCard.scrollTop = y;
    });
  }).observe(qFb, { childList: true });

  // ---- 클릭 · 호버 ----
  const HIT = ["climate-pt", "sites-pt", "points-pt", "peaks-pt", "rivers-hit", "ranges-hit", "baekdu-hit", "extremes-pt", "law-bp", "law-strait", "law-base", "law-hatch", "mdl-hit", "p38-hit", "sido-fill", "parks-fill", "subbasins-fill", "basins-fill", "seas-fill"];
  // 누른 자리에서 화면상(px) 가장 가까운 것부터 돌려준다(예전에는 종류 순서로만 골라, 산 점 옆의 강을 눌러도 산이 먼저 열렸다).
  //  · 점: 화면에 찍힌 중심까지 거리 − 그려진 반지름(테두리 포함, 기후 관측 지점 네모는 그 크기의 절반)
  //  · 선: 화면에 그려진 가장 가까운 선분까지 거리
  //  · 면(시·도·국립공원·유역·바다): 누른 자리가 그 안일 때만, 허용 범위 안의 점·선보다 뒤에
  //  누른 자리가 그려진 점 안이면 그 자리에서 맨 위에 그려진 것, 아니면 가장 가까운 것(2px 안쪽 차이는 위 HIT 순서)을 앞에 둔다(pick 참고).
  //  기후 관측 지점이 HIT 맨 앞인 까닭: 이름표가 없어 네모를 눌러야만 열리고, 네모가 산·고개 점 위에 그려진다.
  //  돌려주는 값은 예전과 같은 지도 feature 배열이고, 저마다 누른 자리까지의 거리(pickDist)가 붙는다.
  const POLY = 1e6, FAR = 1e5;
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    let t = L ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function inPoly(g, ll) {
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : null;
    if (!polys || !ll) return true; // 모양을 알 수 없으면 예전처럼 남긴다
    const x = ll.lng, y = ll.lat;
    let inside = false;
    polys.forEach(rings => rings.forEach(ring => {
      for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
        const xi = ring[k][0], yi = ring[k][1], xj = ring[j][0], yj = ring[j][1];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }));
    return inside;
  }
  // 화면 거리(px). 면인데 누른 자리가 밖이면 null(빼기)
  // 줌에 따라 바뀌는 크기(["interpolate", ["linear"], ["zoom"], 줌, 값, …])를 지금 줌의 값으로 푼다. 그 밖의 식이면 dflt
  function zoomNum(v, dflt) {
    if (typeof v === "number") return v;
    if (!Array.isArray(v) || v[0] !== "interpolate" || !Array.isArray(v[2]) || v[2][0] !== "zoom") return dflt;
    const z = map.getZoom(), st = v.slice(3);
    for (let k = 0; k < st.length; k += 2) {
      if (typeof st[k] !== "number" || typeof st[k + 1] !== "number") return dflt;
      if (z <= st[k]) return k ? st[k - 1] + (st[k + 1] - st[k - 1]) * (z - st[k - 2]) / (st[k] - st[k - 2]) : st[1];
    }
    return st.length ? st[st.length - 1] : dflt;
  }
  function hitDist(f, p, ll) {
    const g = f.geometry, type = f.layer && f.layer.type;
    if (!g || !g.coordinates) return FAR;
    if (type === "fill" || type === "fill-extrusion") return inPoly(g, ll) ? POLY : null;
    const c = g.coordinates;
    // 점: 원(산·고개·사례 등)과 아이콘(기후 관측 지점 흰 네모, js/climate.js)
    if (type === "circle" || type === "symbol") {
      const pts = g.type === "Point" ? [c] : g.type === "MultiPoint" ? c : [];
      const paint = f.layer.paint || {}, lay = f.layer.layout || {};
      // 그려진 반지름: 원은 반지름+테두리, 네모 아이콘은 14px 그림에 icon-size를 곱한 크기의 절반
      const r = type === "circle" ? zoomNum(paint["circle-radius"], 5) + zoomNum(paint["circle-stroke-width"], 0) : 7 * zoomNum(lay["icon-size"], 1);
      let d = Infinity;
      pts.forEach(q => { const s = map.project(q); d = Math.min(d, Math.hypot(s.x - p.x, s.y - p.y)); });
      return isFinite(d) ? d - r : FAR;
    }
    // 선(면의 테두리를 선으로 그린 층이면 그 테두리). 지형 위에 걸친 선이라 꼭짓점 사이는 화면의 곧은 선분으로 어림한다
    const lines = g.type === "LineString" ? [c] : g.type === "MultiLineString" || g.type === "Polygon" ? c : g.type === "MultiPolygon" ? c.flat() : [];
    let d = Infinity;
    lines.forEach(ln => {
      let a = null;
      ln.forEach(q => {
        const b = map.project(q);
        d = Math.min(d, a ? segDist(p, a, b) : Math.hypot(b.x - p.x, b.y - p.y));
        a = b;
      });
    });
    return isFinite(d) ? d : FAR;
  }
  // 기후 관측 지점(심벌)을 MapLibre에 물으면 마지막 '배치' 때의 자리로 답한다. 움직이는 중과 멈춘 직후(배치가 다시 도는 약 0.3초)에는
  // 옛 자리이므로, 그동안은 심벌에 한해 반지름 셈(hitDist)을 쓴다. 원(circle) 점은 언제나 지금 자리로 답한다
  let movedAt = 0;
  map.on("move", () => { movedAt = performance.now(); });
  function pick(e, pad) {
    pad = pad || 6;
    const p = e.point;
    const bbox = [[p.x - pad, p.y - pad], [p.x + pad, p.y + pad]];
    const layers = HIT.filter(l => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
    const fs = map.queryRenderedFeatures(bbox, { layers });
    if (!fs.length) return fs;
    const ll = e.lngLat || map.unproject(p);
    // 누른 바로 그 자리에 그려진 점(원·네모). 기울인 지도에서는 가까운 쪽 점이 더 크게 그려지므로, 반지름 셈 대신 MapLibre의 판정으로 안인지 본다
    const isPt = l => /^(circle|symbol)$/.test(map.getLayer(l).type);
    const key = f => f.layer.id + "|" + (f.properties || {}).id;
    const ptLayers = layers.filter(isPt);
    const under = new Set(ptLayers.length ? map.queryRenderedFeatures([p.x, p.y], { layers: ptLayers }).map(key) : []);
    const order = map.getLayersOrder ? map.getLayersOrder() : HIT.slice().reverse(); // 아래에서 위로 그리는 순서
    const settled = !map.isMoving() && performance.now() - movedAt > 400;
    const items = [];
    fs.forEach((f, i) => {
      let d = hitDist(f, p, ll);
      if (d === null) return;
      const pt = isPt(f.layer.id);
      // 점은 '그려진 모양 안인지'를 MapLibre 판정으로 정한다(가까운 쪽은 크게·먼 쪽은 작게 그려지고, 관측 지점은 원이 아닌 네모).
      // 안이면 0 이하(더 깊을수록 작게), 밖이면 반지름 셈이 안이라고 해도 '바로 바깥'(0.5px)으로 본다. 단, 심벌은 멈춰 있을 때만(위 movedAt)
      if (pt && (settled || map.getLayer(f.layer.id).type !== "symbol")) d = under.has(key(f)) ? Math.min(d, 0) : Math.max(d, 0.5);
      items.push({ f, d, i, t: HIT.indexOf(f.layer.id), z: -order.indexOf(f.layer.id), pt });
    });
    // · 누른 자리가 그려진 점 안이면(d ≤ 0) 그 자리에서 맨 위에 그려진 층이 이긴다(보이는 대로). 같은 층이면 더 깊이(중심 가까이) 누른 것.
    //   예) 기후 관측 지점 네모는 맨 위에 그려지므로, 그 아래 큰 점(태백–황지, 단양–도담삼봉)보다 네모를 누른 것으로 본다
    // · 점 밖이면 가장 가까운 것과 2px 안쪽끼리 종류 순서(HIT)로, 그다음 거리, 그다음 원래 순서
    const out = [];
    while (items.length) {
      let dmin = Infinity, best = null;
      items.forEach(x => { if (x.d < dmin) dmin = x.d; });
      const inPt = items.some(x => x.pt && x.d <= 0);
      const rank = x => (inPt ? x.z : x.t);
      items.forEach(x => {
        if (inPt ? x.d > 0 : x.d > dmin + 2) return;
        if (!best || rank(x) < rank(best) || (rank(x) === rank(best) && (x.d < best.d || (x.d === best.d && x.i < best.i)))) best = x;
      });
      best.f.pickDist = best.d; // 누른 자리까지의 화면 거리(px). 퀴즈 채점이 '가장 가까운 것'과 견줄 때 쓴다(js/quiz.js gradeClick)
      out.push(best.f);
      items.splice(items.indexOf(best), 1);
    }
    return out;
  }
  App.pick = pick;

  // 손가락·펜으로 누를 때는 허용 범위를 넓힌다(지도 위에서 마지막으로 쓴 포인터 종류 기준)
  let lastPointer = "mouse";
  ["pointerdown", "pointermove"].forEach(t => map.getContainer().addEventListener(t, ev => { lastPointer = ev.pointerType || "mouse"; }, true));
  const coarse = () => lastPointer === "touch" || lastPointer === "pen";
  const clickPad = () => (App.mode === "quiz" ? (coarse() ? 22 : 10) : coarse() ? 12 : 6);

  // 이름표를 누르면(마우스·터치) 지도에서 그 항목을 누른 것과 같은 길로 연다. 퀴즈·백지도에서는 이름표를 쓰지 않는다(정답이 드러나지 않게)
  function labelAt(ev) {
    const t = ev && ev.target;
    const el = t && t.closest ? t.closest(".lbl-hit") : null;
    if (!el || isQuiet() || el.classList.contains("lbl-cull") || !map.getContainer().contains(el)) return null;
    const id = el.dataset.id;
    return id && App.index[id] ? id : null;
  }
  const labelFeature = id => ({ type: "Feature", properties: { id }, geometry: null, layer: { id: "label" }, source: "label" });

  // ---- 마우스 미리보기(데스크톱) ----
  // 마우스를 올리면 커서 옆에 '이름 · 종류'를 보여 준다. 터치·펜, 퀴즈·백지도, 단면도 고르기 중에는 보이지 않는다.
  const fineHover = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
  const tip = document.createElement("div");
  tip.className = "map-tip hidden";
  tip.setAttribute("aria-hidden", "true"); // 화면 읽기 프로그램에는 이름표·설명 카드가 같은 내용을 전한다
  tip.innerHTML = "<b></b><span></span>";
  map.getContainer().appendChild(tip);
  let tipOn = false, autoMoveAt = 0;
  function hideTip() {
    if (!tipOn) return;
    tipOn = false;
    tip.classList.add("hidden");
  }
  const TIP_KIND = { peak: "산", baekdu: "산줄기", river: "강", region: "지역 이름", basin: "유역", subbasin: "중권역", station: "기후 관측 지점", sido: "시·도",
    park: "국립공원", zone: "우리 바다·하늘", extreme: "영토의 끝", parallel: "경계선", mdl: "경계선", term: "용어" };
  const TIP_PKIND = { pass: "고개", source: "발원지", confluence: "합류점", reservoir: "저수지" };
  function tipText(id) {
    const e = App.index[id], it = e && e.item;
    if (!it || !it.name) return null;
    let kind = e.type === "range" ? (it.order === 2 ? "2차 산맥" : "1차 산맥")
      : e.type === "point" ? TIP_PKIND[it.kind]
      : e.type === "site" ? (G.siteCats[it.cat] || {}).name
      : it.kindName || TIP_KIND[e.type];
    if (kind && (it.name === kind || it.name.endsWith(" " + kind))) kind = ""; // 예: '금정산 국립공원'
    return [it.name, kind || ""];
  }
  function showTip(id, pt) {
    const txt = id && fineHover && fineHover.matches && lastPointer === "mouse" ? tipText(id) : null;
    if (!txt) { hideTip(); return; }
    tip.firstChild.textContent = txt[0];
    tip.lastChild.textContent = txt[1] ? " · " + txt[1] : "";
    tip.classList.remove("hidden");
    tipOn = true;
    const box = map.getContainer(), W = box.clientWidth, H = box.clientHeight, w = tip.offsetWidth, h = tip.offsetHeight;
    let x = pt.x + 14, y = pt.y + 18;
    if (x + w > W - 4) x = pt.x - 14 - w; // 오른쪽·아래 끝에서는 커서 반대편으로
    if (y + h > H - 4) y = pt.y - 12 - h;
    tip.style.left = Math.max(4, x) + "px";
    tip.style.top = Math.max(4, y) + "px";
  }
  // mousemove는 한 프레임에 한 번만 처리한다
  let hoverEv = null, hoverRaf = 0;
  function hover() {
    hoverRaf = 0;
    const e = hoverEv;
    hoverEv = null;
    if (!e) return;
    const cv = map.getCanvas();
    if (isQuiet()) { cv.style.cursor = "crosshair"; hideTip(); return; }
    if (App.profile && App.profile.armed) { hideTip(); return; } // 단면도 고르기: 십자 커서는 CSS가 맡는다
    const lid = labelAt(e.originalEvent);
    const fs = lid ? [] : pick(e, clickPad());
    const id = lid || (fs.length && fs[0].properties ? fs[0].properties.id : null);
    cv.style.cursor = lid || fs.length ? "pointer" : "";
    if (performance.now() - autoMoveAt < 300) { hideTip(); return; } // 투어·강 따라가기처럼 지도가 스스로 움직이는 동안은 미리보기를 쉰다
    if (map.getContainer().querySelector(".stream-tip")) { hideTip(); return; } // 공식 하천망 위에서는 하천망 이름 풍선이 따로 뜨므로 겹쳐 띄우지 않는다
    showTip(id, e.point);
  }
  map.on("mousemove", e => {
    hoverEv = e;
    if (!hoverRaf) hoverRaf = requestAnimationFrame(hover);
  });
  map.on("movestart", hideTip);
  map.on("move", e => { if (!e.originalEvent) { autoMoveAt = performance.now(); hideTip(); } });
  map.getContainer().addEventListener("mouseleave", () => { hoverEv = null; hideTip(); });
  // 퀴즈·백지도 시작과 끝(body.quiz-mode), 단면도 고르기(pf-armed)처럼 화면 상태가 바뀌면 미리보기를 닫고 이름표를 다시 정리한다
  if (window.MutationObserver) new MutationObserver(() => { hideTip(); scheduleCull(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  map.on("click", e => {
    hideTip();
    const id = labelAt(e.originalEvent);
    const fs = id ? [labelFeature(id)] : pick(e, clickPad());
    if (App.onMapClick) App.onMapClick(fs, e);
  });
})();
