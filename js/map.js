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
  function addStdBasins() {
    const go = () => {
      if (map.getSource("basins-std")) return;
      map.addSource("basins-std", { type: "geojson", data: "data/basins_std.json" });
      map.addLayer({ id: "std-line", type: "line", source: "basins-std", minzoom: 8.5, layout: { "line-join": "round" },
        paint: { "line-color": "#24452c", "line-width": 0.7, "line-opacity": 0.45, "line-dasharray": [1, 2] } }, "subbasins-line");
    };
    App.ready ? go() : document.addEventListener("app:ready", go, { once: true });
  }
  // 공식 하천망: 국토교통부 하천망(브이월드 LT_C_WKMSTRM). 켤 때만 내려받는다.
  const STREAM_CLS = ["국가하천", "지방1급하천", "지방2급하천"];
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
        tip.setLngLat(e.lngLat).setHTML(`<b>${f.properties.n}</b> · ${STREAM_CLS[f.properties.c]}`).addTo(map);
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
        // 영공: 영토(시·도) + 내수 + 영해 위로 세운 반투명 하늘 기둥
        map.addLayer({ id: "air-sea", type: "fill-extrusion", source: "seas", layout: vis(App.layerOn.air),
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
  const DEM = {
    type: "raster-dem",
    tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
    encoding: "terrarium", tileSize: 256, maxzoom: 14,
    attribution: "고도: <a href='https://registry.opendata.aws/terrain-tiles/'>AWS Terrain Tiles</a>"
  };

  // 브이월드(국토교통부) 바탕 지도 · 항공사진. 지도용 인증키는 브라우저에서 쓰도록 공개되는 키다.
  // 브이월드 타일이 안 오거나 범위 밖이면 아래에 깔린 Esri 타일이 그대로 보인다.
  const VW_KEY = "94E32B5A-FA10-4A6C-8BF1-FE8F63209D1A";
  const vw = (layer, ext) => ({
    type: "raster", tileSize: 256, minzoom: 6, maxzoom: 18, bounds: [124, 32.8, 131.2, 43.1],
    tiles: [`https://api.vworld.kr/req/wmts/1.0.0/${VW_KEY}/${layer}/{z}/{y}/{x}.${ext}`],
    attribution: "바탕·항공사진: <a href='https://www.vworld.kr'>국토교통부 브이월드</a>"
  });

  const style = {
    version: 8,
    sources: {
      "base-map": {
        type: "raster", tileSize: 256, maxzoom: 8,
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}"],
        attribution: "바탕: Esri, USGS, NOAA"
      },
      "base-sat": {
        type: "raster", tileSize: 256, maxzoom: 18,
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        attribution: "위성: Esri, Maxar, Earthstar Geographics"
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
      "vw-base": vw("Base", "png"),
      "vw-sat": vw("Satellite", "jpeg"),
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
      { id: "vw-sat", type: "raster", source: "vw-sat", layout: { visibility: "none" }, paint: { "raster-fade-duration": 150 } },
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
  // 제주가 화면 아래로 잘리거나 아래 안내문에 가리지 않도록 가운데를 북위 35.9°에 둔다.
  // 폭이 좁은 화면(휴대폰)은 울릉도·독도 대신 본토와 제주를 크게 보이고, 그래도 넘치면 fitHome에서 조금씩 멀리 본다.
  const mapEl = document.getElementById("map");
  const WIDE = !mapEl || mapEl.clientWidth >= 600;
  const HOME = WIDE ? { center: [128.0, 35.9], zoom: 5.95, pitch: 50, bearing: 0 } : { center: [126.9, 35.3], zoom: 5.5, pitch: 50, bearing: 0 };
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
        center: HOME.center, zoom: HOME.zoom, pitch: HOME.pitch, bearing: HOME.bearing, maxPitch: 80,
        maxBounds: [[118, 30], [138, 45.5]],
        attributionControl: { compact: true }
      });
    } catch (err) {
      console.error("[지도 만들기 실패]", err);
      mapFailed(/webgl/i.test(String(err && err.message)) ? "webgl" : "error");
      return null;
    }
  }
  // 3D 지도를 열 수 없을 때: '불러오는 중' 자리에 까닭과 글로 읽는 설명(learn/) 링크를 보인다.
  // 지도가 있어야 쓰는 메뉴는 CSS(body.no-map)로 숨기고, 다른 모듈은 App.map이 없으면 시작하지 않는다.
  function mapFailed(why) {
    App.noMap = why;
    document.body.classList.add("no-map");
    const el = document.getElementById("mapStatus");
    if (!el) return;
    const reason = why === "webgl"
      ? "이 기기나 브라우저에서 3D 그래픽(WebGL)을 쓸 수 없어요. 브라우저 설정에서 '하드웨어 가속'을 켜거나, 브라우저를 최신으로 업데이트하거나, 다른 기기에서 열어 보세요."
      : why === "lib"
        ? (navigator.onLine === false
          ? "인터넷 연결이 끊겨 3D 지도 프로그램을 내려받지 못했어요. 인터넷에 연결한 뒤 '다시 시도'를 눌러 주세요."
          : "3D 지도 프로그램(MapLibre)을 내려받지 못했어요. 인터넷이 불안정하거나, 학교·회사 인터넷에서 지도 프로그램 주소(unpkg.com)를 막고 있을 수 있어요.")
        : "지도를 만드는 중에 문제가 생겼어요. '다시 시도'를 눌러 보세요.";
    el.className = "map-status fail";
    el.innerHTML = `<div class="map-fail">
        <h2>이 기기나 인터넷 환경에서는 3D 지도를 열 수 없어요</h2>
        <p>${reason}</p>
        <p>지도 없이도 강·산·지형 설명을 글과 표로 읽을 수 있어요.</p>
        <div class="map-fail-act"><a href="learn/">글로 읽는 설명 모아 보기</a><button type="button" class="ghost" data-retry>다시 시도</button></div>
      </div>`;
    const links = document.querySelector(".learn-links");
    if (links) el.firstElementChild.appendChild(links.cloneNode(true));
    el.querySelector("[data-retry]").onclick = () => location.reload();
  }

  const map = makeMap();
  if (!map) return;
  App.map = map;
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-left");
  map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
  fitHome();
  foldAttribution();

  // 화면이 예상보다 좁거나 낮으면(작은 노트북·휴대폰 가로 화면 등) HOME_PTS가 다 들어올 때까지 조금씩 멀리 본다.
  // 왼쪽 위 조작 버튼 줄(폭 약 40px, 높이 약 320px)과 아래쪽 안내문·휴대폰 아래 메뉴 자리는 비워 둔다.
  function fitHome() {
    const W = mapEl ? mapEl.clientWidth : 0, H = mapEl ? mapEl.clientHeight : 0, bottom = WIDE ? 70 : 46;
    // 왼쪽 아래 안내문(.disclaimer)이 보이면 그 상자에 가려지는 곳도 비운다(글이 길어 여러 줄이 되는 좁은 화면)
    const dis = document.querySelector(".map-wrap .disclaimer");
    const dr = dis && dis.offsetParent && mapEl ? dis.getBoundingClientRect() : null, mr = dr && mapEl.getBoundingClientRect();
    const under = q => dr && q.x >= dr.left - mr.left - 8 && q.x <= dr.right - mr.left + 8 && q.y >= dr.top - mr.top - 8;
    const fits = () => HOME_PTS.every(p => {
      const q = map.project(p);
      return q.y >= 10 && q.y <= H - bottom && q.x <= W - 10 && q.x >= (q.y < 330 ? 48 : 10) && !under(q);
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
    if (e.sourceId && e.sourceId.startsWith("vw-")) return; // 범위 밖·실패 타일: 아래 Esri 타일이 대신 보임
    console.error(e.error || e);
    if (!TILE_SRC.includes(e.sourceId)) return;
    const now = Date.now();
    tileErrs = tileErrs.filter(t => now - t < 30000).concat(now);
    if (tileErrs.length >= 4 && App.netNote) App.netNote("tiles");
  });
  map.on("load", () => {
    const st = document.getElementById("mapStatus");
    if (st) st.remove(); // '지도를 불러오는 중…' 안내 걷기
    addArrowImage();
    map.setTerrain({ source: "dem-terrain", exaggeration: App.exaggeration });
    map.setSky && map.setSky({ "sky-color": "#bcd3e6", "horizon-color": "#efe9da", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-color": "#efe9da", "fog-ground-blend": 0.2 });
    buildLabels();
    App.ready = true;
    document.dispatchEvent(new Event("app:ready"));
  });

  // ---- 이름표(HTML 마커) ----
  function addLabel(group, lngLat, html, cls, anchor) {
    const el = document.createElement("div");
    el.className = "lbl " + cls;
    el.innerHTML = html;
    const m = new maplibregl.Marker({ element: el, anchor: anchor || "center" }).setLngLat(lngLat).addTo(map);
    (App.markers[group] = App.markers[group] || []).push(m);
    return el;
  }
  const fmt = n => n.toLocaleString("ko-KR");
  const MAJOR_PEAKS = ["baekdu", "gwanmo", "geumgangsan", "seorak", "taebaeksan", "sobaeksan", "songni", "deogyu", "jiri", "halla", "bukhansan", "nangnimsan"];
  function buildLabels() {
    G.peaks.forEach(p => addLabel("peaks", p.c, `${p.name}<small>${fmt(p.h)}</small>`, "lbl-peak" + (MAJOR_PEAKS.includes(p.id) ? "" : " minor"), "bottom"));
    G.ranges.forEach(r => addLabel("ranges", r.label, r.name, "lbl-range" + (r.order === 2 ? " o2" : "")));
    G.rivers.forEach(r => addLabel("rivers", r.label, r.name, "lbl-river" + (r.kind === "trib" ? " trib minor" : "") + (["mangyeong", "dongjin", "hyeongsan", "cheongcheon"].includes(r.id) ? " minor" : "")));
    G.points.forEach(p => addLabel("points", p.c, p.name, "lbl-point" + (p.kind === "pass" ? "" : " src"), "bottom"));
    (G.sites || []).forEach(p => {
      const el = addLabel("sites", p.c, `${p.name}<small>${p.type}</small>`, "lbl-site", "top");
      el.style.color = G.siteCats[p.cat].color;
    });
    addLabel("baekdu", G.baekdu.label, "백두대간", "lbl-range lbl-baekdu").style.color = "#2f6b3a";
    addLabel("p38", [125.3, 38], "38선<small>북위 38°</small>", "lbl-p38", "bottom");
    if (G.mdl) {
      addLabel("mdl", [127.62, 38.37], "휴전선<small>군사 분계선</small>", "lbl-mdl", "bottom");
      addLabel("mdl", [126.677, 37.956], "판문점", "lbl-pmj", "bottom");
      addLabel("mdl", [128.33, 38.17], "38선 북쪽 → 지금 남한<small>속초 · 양양 · 철원 · 인제</small>", "lbl-gain");
      addLabel("mdl", [126.25, 37.9], "38선 남쪽 → 지금 북한<small>개성 · 옹진 · 연백</small>", "lbl-loss");
    }
    // 옛 도 이름표: 이름의 유래를 함께
    const DO_LBL = { gyeonggi: [127.25, 37.5], chungcheong: [127.25, 36.55], jeolla: [127.05, 35.3], gyeongsang: [128.65, 35.95], gangwon: [128.35, 37.75], jeju: [126.55, 33.36] };
    Object.entries(G.doGroups || {}).forEach(([k, d]) => {
      if (!DO_LBL[k]) return;
      const el = addLabel("sido", DO_LBL[k], `${d.name}<small>${d.origin.length < 12 ? d.origin : k === "jeju" ? "옛 이름 탐라" : "도읍 둘레의 땅"}</small>`, "lbl-do");
      el.style.borderColor = DO_COLOR[k];
    });
    (G.extremes || []).forEach(x => addLabel("seas", x.c, `${x.name}<small>${x.key}</small>`, "lbl-ext", "left"));
    [["seas", [130.6, 36.55], "동해 EEZ"], ["seas", [124.4, 35.6], "황해 EEZ"], ["seas", [127.3, 32.3], "남해·동중국해 EEZ"]].forEach(([g, c, t]) => addLabel(g, c, t, "lbl-zone"));
    (G.parks || []).forEach(p => addLabel("parks", p.label, `${p.short}<small>${p.year}${p.noShape ? " · 위치만 대략" : ""}</small>`, "lbl-park" + (p.noShape ? " lbl-approx" : "")));
    G.regions.forEach(r => {
      const el = addLabel("regions", r.c, `${r.name}<small>${r.sub}</small>`, "lbl-region");
      el.style.background = r.color + "e6";
      App.regionEls[r.id] = el;
    });
    Object.keys(App.markers).forEach(k => setLabelsVisible(k, App.layerOn[k] !== false));
    const zoomClass = () => map.getContainer().classList.toggle("z-low", map.getZoom() < 7);
    map.on("zoomend", zoomClass);
    zoomClass();
  }
  function setLabelsVisible(group, on) {
    (App.markers[group] || []).forEach(m => (m.getElement().style.display = on ? "" : "none"));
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
      // 기후 관측 지점(검은 점): 기후 지도가 켜져 있고 '관측 지점 표시'도 켜져 있을 때만 보인다
      if ((key === "climate" || key === "stations") && map.getLayer("climate-pt"))
        map.setLayoutProperty("climate-pt", "visibility", App.layerOn.climate && App.layerOn.stations !== false ? "visible" : "none");
    };
    App.ready ? apply() : document.addEventListener("app:ready", apply, { once: true });
    const cb = document.querySelector(`input[data-layer="${key}"]`);
    if (cb) cb.checked = on;
  };

  // ---- 강조 ----
  App.highlight = function (ids) {
    ids = ids || [];
    App.hlIds = ids;
    const f = ["in", ["get", "id"], ["literal", ids]];
    ["rivers-hl", "ranges-hl", "peaks-hl", "points-hl", "baekdu-hl", "sites-hl", "p38-hl", "mdl-hl", "sido-hl-fill", "sido-hl-line", "parks-hl-line", "seas-hl-line", "extremes-hl", "basins-hl-fill", "basins-hl-line", "subbasins-hl-fill", "subbasins-hl-line"].forEach(l => map.getLayer(l) && map.setFilter(l, f));
    Object.entries(App.regionEls).forEach(([id, el]) => {
      el.style.outline = ids.includes(id) ? "3px solid #ffd23f" : "";
      el.style.transform = ids.includes(id) ? "scale(1.12)" : "";
    });
  };

  // ---- 바탕 · 과장 ----
  App.setBase = function (b) {
    App.base = b;
    const vis = (id, on) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    vis("base-map", b === "map" || b === "vmap");
    vis("vw-base", b === "vmap");
    vis("base-sat", b === "sat");
    vis("vw-sat", b === "sat");
    map.setPaintProperty("hillshade", "hillshade-exaggeration", b === "sat" ? 0.25 : b === "vmap" ? 0.35 : b === "relief" ? 0.85 : 0.55);
    document.querySelectorAll("#baseSeg [data-base]").forEach(x => x.classList.toggle("active", x.dataset.base === b));
  };
  App.setExaggeration = function (v) {
    App.exaggeration = v;
    if (App.ready) map.setTerrain({ source: "dem-terrain", exaggeration: v });
  };

  // ---- 카메라 ----
  App.coordsOf = function (id) {
    const e = index[id];
    if (!e) return [];
    const it = e.item;
    if (it.mp && it.mp.length) return it.mp.flatMap(p => p[0]);
    return Array.isArray(it.c[0]) ? it.c : [it.c];
  };
  App.flyToIds = function (ids, opts) {
    const pts = ids.flatMap(App.coordsOf);
    if (!pts.length) return;
    opts = Object.assign({ pitch: 55, bearing: map.getBearing(), duration: 1600 }, opts);
    if (pts.length === 1) {
      map.flyTo({ center: pts[0], zoom: opts.zoom || 9.3, pitch: 62, bearing: opts.bearing, duration: opts.duration, essential: true });
      return;
    }
    const b = pts.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
    const card = window.innerWidth > 820 ? 380 : 0;
    map.fitBounds(b, { padding: { top: 80, bottom: 80, left: 60, right: 60 + card }, pitch: opts.pitch, bearing: opts.bearing, duration: opts.duration, maxZoom: 9.5 });
  };

  // ---- 클릭 · 호버 ----
  const HIT = ["climate-pt", "sites-pt", "points-pt", "peaks-pt", "rivers-hit", "ranges-hit", "baekdu-hit", "extremes-pt", "law-bp", "law-strait", "law-base", "law-hatch", "mdl-hit", "p38-hit", "sido-fill", "parks-fill", "subbasins-fill", "basins-fill", "seas-fill"];
  function pick(e, pad) {
    pad = pad || 6;
    const bbox = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
    const layers = HIT.filter(l => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
    const fs = map.queryRenderedFeatures(bbox, { layers });
    fs.sort((a, b) => HIT.indexOf(a.layer.id) - HIT.indexOf(b.layer.id));
    return fs;
  }
  App.pick = pick;
  map.on("mousemove", e => {
    if (App.mode === "quiz") { map.getCanvas().style.cursor = "crosshair"; return; }
    map.getCanvas().style.cursor = pick(e).length ? "pointer" : "";
  });
  map.on("click", e => {
    const fs = pick(e, App.mode === "quiz" ? 10 : 6);
    if (App.onMapClick) App.onMapClick(fs, e);
  });
})();
