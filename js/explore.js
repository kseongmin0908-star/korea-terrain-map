// 탐색 모드: 정보 카드와 목록
(function () {
  const G = window.GEO, App = window.App;
  const card = document.getElementById("infoCard");
  const body = document.getElementById("infoBody");
  const fmt = n => n.toLocaleString("ko-KR");
  const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  const KIND = { zone: "우리 바다·하늘", extreme: "영토의 끝", park: "국립공원", term: "용어", mdl: "경계선", sido: "시·도", parallel: "경계선", subbasin: "중권역", peak: "산", range: "산맥", baekdu: "산줄기", river: "하천", point: "", region: "지역 구분" };
  const PKIND = { pass: "고개", source: "발원지", confluence: "합류점", reservoir: "저수지" };
  const RKIND = { main: "본류", part: "본류 구간", trib: "지류" };

  function chip(id) {
    const e = App.index[id];
    return e ? `<button class="chip" data-goto="${id}">${esc(e.item.name)}</button>` : "";
  }
  const fmtD = n => n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
  function srcNote(year, extra, alt) {
    const s = G.officialSource;
    const a = alt ? `, 유역면적: <a href="${alt.url}" target="_blank" rel="noopener">${esc(alt.name)}</a>` : "";
    return `<p class="src-note">출처: <a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a> ${year}년 일람${a} · 자료마다 유역을 잡는 범위가 달라 교과서 수치와 다를 수 있어요.${extra ? " " + esc(extra) : ""}</p>`;
  }
  // 정확도·기준 시점 상자. extra: 정확도 줄 아래에 붙일 출처 문장(강·유역 카드). 상자를 못 만들어도 출처 문장은 남긴다
  function accBox(type, it, extra) {
    extra = extra || "";
    if (!G.accuracyOf) return extra;
    const { rows, asOf } = G.accuracyOf(type, it);
    if (!rows.length) return extra;
    const L = G.accLevels;
    return `<div class="acc"><div class="acc-head">이 자료의 정확도${asOf ? `<span class="acc-asof">기준: ${esc(asOf)}</span>` : ""}</div>` +
      rows.map(([what, lv, note]) => `<div class="acc-row"><span class="acc-badge acc-${lv}" title="${esc(L[lv].desc)}">${esc(L[lv].name)}</span><b>${esc(what)}</b> ${esc(note)}</div>`).join("") +
      extra + `<button type="button" class="acc-more" data-open-sources>자료 출처·정확도 전체 보기</button></div>`;
  }
  // 쉬운 설명(js/data/easy.js): 제목 바로 아래 맨 먼저 읽는 칸. 교과서 말로 쓴 설명과 시험 포인트는 그 아래에 이어진다
  function easyBox(type, it) {
    const t = G.easyOf ? G.easyOf(type, it) : "";
    return t ? `<div class="easy"><b>쉽게 말하면</b> ${esc(t)}</div>` : "";
  }
  function examBox(list) {
    return list && list.length ? `<div class="exam"><b>시험 포인트</b><ul>${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
  }

  // 관련 항목 찾기
  function related(type, it) {
    if (type === "peak") return it.range ? [it.range] : [];
    if (type === "range") return G.peaks.filter(p => p.range === it.id).map(p => p.id);
    if (type === "river") return G.rivers.filter(r => r.group === it.group && r.id !== it.id).map(r => r.id)
      .concat(G.points.filter(p => (it.naming + it.desc + JSON.stringify(it.facts || {})).includes(p.name.split("(")[0])).map(p => p.id));
    if (type === "point") return G.regions.filter(r => r.basis.includes(it.id)).map(r => r.id);
    if (type === "region") return it.basis.concat(it.lines);
    if (type === "basin") return it.rivers.slice();
    if (type === "parallel") return ["mdl", "seorak", "imjin", "bukhan"];
    if (type === "mdl") return ["p38", "imjin", "s-cheorwon", "s-punchbowl"];
    if (type === "subbasin") return [it.parent].concat(Object.keys(G.riverMids || {}).filter(r => G.riverMids[r].includes(it.id)));
    if (type === "site") return G.sites.filter(x => x.cat === it.cat && x.id !== it.id).map(x => x.id);
    if (type === "baekdu") return ["baekdu", "geumgangsan", "seorak", "odae", "taebaeksan", "sobaeksan", "songni", "deogyu", "jiri"].filter(id => App.index[id]);
    return [];
  }

  // 더 큰 강의 유역에 들어 있는 강(남한강·남강 등)은 그 강으로 물이 모이는 중권역만 칠한다. 한강은 한강 유역 전체
  const ownMids = id => (id === "hangang" ? null : (G.riverMids || {})[id]);

  // 강조할 대상: 강은 같은 물줄기 묶음 전체
  function highlightSet(type, it) {
    if (type === "river") {
      const ids = G.rivers.filter(r => r.group === it.group).map(r => r.id);
      const own = ownMids(it.id), b = App.basinOf[it.id];
      return own ? ids.concat(own) : b ? ids.concat(b) : ids;
    }
    if (type === "basin") return [it.id].concat(it.rivers);
    if (type === "subbasin") return [it.id];
    if (type === "region") return [it.id].concat(it.basis, it.lines);
    if (type === "term") return (it.see || []).filter(id => App.index[id]);
    if (type === "sido") return (G.sido || []).filter(x => x.group === it.group).map(x => x.id);
    return [it.id];
  }

  // 조선 시대의 도와 지금의 시·도가 다른 곳(나머지는 옛 도 이름 그대로)
  const OLD_DO = { "sd-11": "한성부(도읍). 강남·노원 같은 바깥쪽은 경기도", "sd-28": "경기도 (백령도·연평도 등 일부 섬은 황해도)", "sd-44": "충청도 (금산은 전라도)", "sd-47": "경상도 (울진과 울릉도는 강원도)" };

  // 게시판(learn/board.html)에 넘길 항목 이름. 이름이 같은 것(대관령: 고개·기후 관측 지점)이 섞이지 않게 종류를 붙이되,
  // 이름에 이미 드러나 있으면(한라산, 지리산 국립공원, 독도 (극동)) 붙이지 않는다. 설명 페이지(tools/build-pages.js)도 이 이름을 쓴다
  const ASK_KIND = Object.assign({}, KIND, { zone: "", extreme: "", station: "기후 관측 지점" });
  App.askName = function (id) {
    const e = App.index[id];
    if (!e) return "";
    const name = e.item.name || id, kind = ASK_KIND[e.type] || PKIND[e.item.kind] || "";
    return !kind || name.endsWith(kind) || /\)$/.test(name) ? name : `${name} (${kind})`;
  };

  // 설명 페이지(learn/) 주소. 관측소처럼 따로 페이지가 없는 것은 null
  const LEARN_EX = { "ex-east": "end-east", "ex-west": "end-west", "ex-south": "end-south", "ex-north": "end-north", "ex-ieodo": "ieodo" };
  App.learnPath = function (id) {
    const e = App.index[id];
    if (!e) return null;
    const t = e.type, it = e.item;
    switch (t) {
      case "river": case "peak": case "point": return `learn/${t}/${id}.html`;
      case "range": case "baekdu": return `learn/range/${id}.html`;
      case "site": return `learn/landform/${id.replace(/^s-/, "")}.html`;
      case "zone": return `learn/territory/${id.replace(/^sea-/, "")}.html`;
      case "extreme": return `learn/territory/${LEARN_EX[id] || id}.html`;
      case "parallel": return "learn/border/p38.html";
      case "mdl": return "learn/border/mdl.html";
      case "region": return `learn/regions.html#${id}`;
      case "sido": return `learn/sido.html#${id}`;
      case "basin": return `learn/basins.html#${id}`;
      case "subbasin": return it.parent ? `learn/basins.html#${it.parent}` : null;
      case "park": return `learn/parks.html#${id}`;
      case "term": return `learn/terms.html#${id}`;
    }
    return null;
  };

  // 설명 카드의 HTML만 만든다(지도는 건드리지 않음). 설명 페이지 생성기(tools/build-pages.js)도 이 함수를 쓴다.
  App.cardHTML = function (id) {
    const e = App.index[id];
    if (!e) return "";
    const { type, item: it } = e;
    let h = "";
    let accExtra = ""; // 긴 출처 문장: 설명·시험 포인트를 먼저 읽도록 맨 아래 정확도 상자 안에 둔다
    if (type === "peak") {
      h += `<div class="kind">${KIND.peak}${it.rock ? " · " + esc(it.rock) : ""}</div><h3>${esc(it.name)}<small>${fmt(it.h)}m</small></h3>`;
      h += `<dl class="facts"><dt>높이</dt><dd>${fmt(it.h)}m</dd>${it.range ? `<dt>산맥</dt><dd>${esc(App.index[it.range].item.name)}</dd>` : ""}</dl>`;
      h += `<p>${esc(it.desc)}</p>` + examBox(it.exam);
    } else if (type === "range" || type === "baekdu") {
      const ord = type === "baekdu" ? "산줄기 (산경표)" : it.order === 1 ? "1차 산맥" : "2차 산맥";
      h += `<div class="kind">${ord}</div><h3>${esc(it.name)}</h3>`;
      const ps = G.peaks.filter(p => p.range === it.id).sort((a, b) => b.h - a.h);
      if (ps.length) h += `<dl class="facts"><dt>주요 산</dt><dd>${ps.map(p => `${esc(p.name)} ${fmt(p.h)}m`).join(" · ")}</dd></dl>`;
      h += `<p>${esc(it.desc)}</p>` + examBox(it.exam);
    } else if (type === "river") {
      h += `<div class="kind">${KIND.river} · ${RKIND[it.kind]} · ${esc(it.sea)}로 흐름</div><h3>${esc(it.name)}</h3>`;
      const off = (G.official || {})[it.id];
      // 공식 수치가 있으면 대략적인 '길이' 대신 공식 유로연장·유역면적을 보여 준다
      const facts = Object.entries(it.facts || {}).filter(([k]) => !(off && k === "길이"));
      if (off) facts.unshift(["유로연장", `${fmtD(off.len)}km`], ...(off.area ? [["유역면적", `${fmtD(off.area)}km²`]] : []));
      if (facts.length) h += `<dl class="facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
      if (off) accExtra = srcNote(off.year, off.areaNote, off.areaSrc);
      h += `<p>${esc(it.desc)}</p>`;
      if (it.naming) h += `<div class="naming"><b>이름은 어디서, 어떻게 나뉘나</b>${esc(it.naming)}</div>`;
      const bid = App.basinOf[it.id];
      if (bid) {
        const big = ownMids(it.id) ? esc(App.index[bid].item.name) : "";
        h += `<p class="basin-note">지도에 색칠된 곳이 이 강의 <b>유역</b>(빗물이 모여 이 강으로 흘러드는 범위)입니다.${big ? ` 이 유역은 ${big}의 한 부분입니다.` : ""}${bid === "b-mangyeong" ? '<span class="on-map"> 하구 쪽 새만금 둘레는 따로 나눈 구역이라 색칠하지 않았습니다.</span>' : ""} <button class="chip" data-goto="${bid}">${big || "유역"} 자세히</button></p>`;
      }
      h += examBox(it.exam);
    } else if (type === "point") {
      h += `<div class="kind">${PKIND[it.kind]}</div><h3>${esc(it.name)}${it.h ? `<small>${fmt(it.h)}m</small>` : ""}</h3>`;
      h += `<p>${esc(it.desc)}</p>` + examBox(it.exam);
    } else if (type === "station") {
      h += App.climateCard(it);
    } else if (type === "site") {
      const cat = G.siteCats[it.cat];
      h += `<div class="kind"><span class="site-cat" style="background:${cat.color}">${cat.name}</span></div><h3>${esc(it.name)}<small>${esc(it.type)}</small></h3>`;
      h += `<dl class="facts"><dt>위치</dt><dd>${esc(it.place)}</dd><dt>지형</dt><dd>${esc(it.type)}</dd></dl>`;
      h += `<p>${esc(it.desc)}</p><div class="how"><b>어떻게 생겼나</b>${esc(it.how)}</div>` + examBox(it.exam);
    } else if (type === "basin") {
      const names = it.rivers.map(r => App.index[r] ? App.index[r].item.name : r).join(" · ");
      const off = (G.official || {})[it.main];
      h += `<div class="kind">유역 · ${it.computed ? "분수계" : "대권역"}</div><h3>${esc(it.name)}</h3><dl class="facts">`;
      if (it.computed) h += `<dt>지도 범위 면적</dt><dd>약 ${fmt(it.area)}km² <small class="muted">(고도 자료로 계산)</small></dd>`;
      else h += `<dt>권역 면적</dt><dd>${fmtD(it.area)}km² <small class="muted">(공식 경계로 계산)</small></dd>`;
      if (off && off.area) h += `<dt>본류 유역면적</dt><dd>${fmtD(off.area)}km² <small class="muted">(하천일람 등)</small></dd>`;
      if (names) h += `<dt>포함 하천</dt><dd>${esc(names)}</dd>`;
      h += `</dl>`;
      if (it.computed) accExtra = `<p class="src-note">북한 지역은 공식 경계 자료가 없어, 지도에 칠한 범위는 고도 자료로 계산한 근사 범위입니다.</p>`;
      else accExtra = `<p class="src-note">경계: ${esc(G.basinSource.name)}. 화면용으로 경계선을 조금 단순화했습니다.${off && off.area ? " 권역에는 본류로 들지 않고 바다로 곧장 가는 주변 하천이나 북한 지역이 함께 들어 있어 본류 유역면적과 다를 수 있습니다." : ""}</p>`;
      if (it.coast) h += `<p>${esc(it.coast)}</p>`;
      const mids = (G.subbasins || []).filter(m => m.parent === it.id);
      // 바닷가 권역·제주도·회야수영·만경동진은 하천마다 따로 바다로 나가서 '같은 물줄기'라고 할 수 없다. 중권역 경계는 북한의 두 유역에 없다
      // (이 문단은 유역 페이지에서 뺀다: tools/build-pages.js의 '이 범위에')
      const apart = it.coast || ["b-60", "b-23", "b-mangyeong"].includes(it.id);
      h += `<p>${apart ? "이 범위에는 저마다 바다로 흘러드는 여러 하천이 묶여 있어, 빗물이 한 물줄기로 모이지는 않습니다." : "이 범위에 떨어진 빗물은 거의 모두 같은 물줄기로 모여 빠져나갑니다."} 경계선(점선)이 물을 가르는 <b>분수계</b>이며, 대부분 산줄기의 능선을 따라갑니다.${mids.length ? " 지도를 확대하면 더 작게 나눈 <b>중권역</b>과 <b>표준유역</b> 경계도 보입니다." : ""}</p>`;
      if (it.note) h += `<p>${esc(it.note)}</p>`;
      if (mids.length) h += `<details class="mids"><summary>중권역 ${mids.length}개</summary><div class="related">${mids.map(m => chip(m.id)).join("")}</div></details>`;
      h += examBox(["유역: 하천에 물이 모여드는 범위 / 분수계: 유역과 유역의 경계", "큰 산맥·산줄기 = 큰 유역의 경계 (예: 태백산맥 → 동해·황해 유역 구분)", "같은 유역 = 같은 생활권이 되기 쉬움 (예: 영남 ≈ 낙동강 유역)"]);
    } else if (type === "term") {
      h += `<div class="kind">용어 사전</div><h3>${esc(it.name)}</h3><p class="term-def">${esc(it.def)}</p>`;
      const ex = (it.see || []).filter(id => App.index[id]);
      if (ex.length) h += `<div class="kind" style="margin-top:10px">지도에서 예시 보기</div><div class="related">${ex.map(chip).join("")}</div>`;
      const rel = (G.terms || []).filter(t => t.id !== it.id && t.see.some(id => ex.includes(id))).slice(0, 5);
      if (rel.length) h += `<div class="kind" style="margin-top:10px">함께 알아 둘 용어</div><div class="related">${rel.map(t => chip(t.id)).join("")}</div>`;
    } else if (type === "mdl") {
      h += `<div class="kind">경계선 · 휴전선</div><h3>휴전선<small>군사 분계선</small></h3>`;
      h += `<div class="naming"><b>그어진 기준</b>1953년 정전 협정을 맺을 때 양쪽 군대가 마주하고 있던 전선을 따라 그었습니다. 38선처럼 위도를 따른 직선이 아닙니다.</div>`;
      h += `<dl class="facts"><dt>정해진 때</dt><dd>1953년 7월 27일 정전 협정</dd><dt>길이</dt><dd>약 248km (155마일) <small class="muted">· 지도 선 ${fmt(it.km)}km</small></dd><dt>비무장 지대</dt><dd>휴전선에서 남북으로 각각 2km</dd><dt>정전 협정 조인</dt><dd>판문점</dd></dl>`;
      h += `<p><b>38선과 비교하면</b> 휴전선은 서쪽에서는 38선보다 남쪽, 동쪽에서는 38선보다 북쪽을 비스듬히 지납니다.</p>`;
      h += `<dl class="facts"><dt>38선 남쪽 → 지금 북한</dt><dd>개성, 옹진반도, 연백</dd><dt>38선 북쪽 → 지금 남한</dt><dd>속초, 양양, 인제, 철원 등</dd></dl>`;
      h += `<p>서쪽 끝은 임진강·한강 하구로 이어지고(한강 하구 중립 수역), 바다에는 정전 협정에서 경계가 정해지지 않아 서해·동해의 <b>북방 한계선(NLL)</b>이 실질적인 해상 경계 역할을 해 왔습니다.</p>`;
      h += `<p class="src-note">선: © OpenStreetMap 기여자의 남북 경계선(ODbL)을 학습용으로 단순화. 실제 군사 분계선 표지와는 다를 수 있습니다.</p>`;
      h += examBox(["38선: 1945년, 위도 기준의 직선 / 휴전선: 1953년, 정전 당시 전선", "서쪽은 38선 남쪽(개성·옹진 → 북한), 동쪽은 38선 북쪽(속초·양양 → 남한)", "비무장 지대(DMZ): 휴전선 남북 각 2km, 생태계 보전 지역으로도 주목"]);
    } else if (type === "zone") {
      h += `<div class="kind">영역 · 우리 바다와 하늘</div><h3>${esc(it.name)}<small>${esc(it.sub)}</small></h3>`;
      h += `<dl class="facts">${it.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
      h += `<p>${esc(it.desc)}</p>`;
      if (it.id === "sea-baseline") h += `<div class="bp-wrap"><table class="cmp bp-table"><thead><tr><th>번호</th><th>수역</th><th>기점</th><th>위도</th><th>경도</th></tr></thead><tbody>${G.basepoints.map(p => `<tr><td>${p.n}</td><td>${esc(p.sea)}</td><td>${esc(p.name)}</td><td>${esc(p.lat)}</td><td>${esc(p.lon)}</td></tr>`).join("")}</tbody></table></div>`;
      h += `<div class="zone-ladder">${["sea-inner", "sea-ts12", "sea-cz24", "sea-eez"].map(z => `<button type="button" data-goto="${z}" class="${z === it.id ? "on" : ""}">${esc(App.index[z].item.name.replace(/ \(.*\)/, ""))}</button>`).join('<span>→</span>')}</div>`;
      if (it.note) h += `<p class="src-note">${esc(it.note)}</p>`;
      h += it.z === "baseline" || it.z === "strait"
        ? `<p class="src-note">근거: <a href="${esc(G.lawSource.url)}" target="_blank" rel="noopener">${esc(G.lawSource.name)}</a></p>`
        : `<p class="src-note">경계: ${esc(G.seaSource.name)}를 학습용으로 단순화. 법적 효력이 있는 공식 경계가 아닌 참고용 그림입니다.</p>`;
      h += examBox(it.exam);
    } else if (type === "extreme") {
      h += `<div class="kind">${esc(it.kindName || "우리 영토의 끝")}</div><h3>${esc(it.name)}<small>${esc(it.key)}</small></h3>`;
      h += `<dl class="facts"><dt>위치</dt><dd>${esc(it.place)}</dd></dl><p>${esc(it.desc)}</p>`;
      if (it.id !== "ex-ieodo") h += `<p>우리나라 영토는 대략 <b>북위 33°~43°, 동경 124°~132°</b> 사이에 있습니다. 남북으로 약 10°, 동서로 약 8° 펼쳐져 있어 남북 사이의 기온 차이가 큽니다.</p>`;
      h += `<p class="src-note">${it.id === "ex-ieodo" ? "위치: 국토교통부 이어도 해양과학기지 자료." : "좌표: 국토교통부(국토지리정보원) 자료."} 지도의 점 위치는 대략입니다.</p>`;
      h += examBox(it.id === "ex-ieodo" ? ["이어도는 섬이 아닌 수중 암초 → 영토·영해가 될 수 없다", "이어도 해양 과학 기지(2003): 기상·해양 관측", "2013년 방공 식별 구역(KADIZ)을 이어도 상공까지 넓힘"] : ["4극: 극동 독도, 극서 비단섬(마안도), 극남 마라도, 극북 풍서리(유원진)", "위도 차 약 10° → 남북의 기후 차이", "경도 차 약 8° → 동서 일출·일몰 시각 차이 약 30분"]);
      const rel = (it.see || []).filter(id => App.index[id]);
      if (rel.length) h += `<div class="kind" style="margin-top:10px">함께 보기</div><div class="related">${rel.map(chip).join("")}</div>`;
    } else if (type === "park") {
      const order = G.parks.slice().sort((a, b) => a.year - b.year).findIndex(x => x.id === it.id) + 1;
      h += `<div class="kind">국립공원 · ${esc(it.kind)}</div><h3>${esc(it.name)}<small>${it.year}년 지정</small></h3>`;
      h += `<dl class="facts"><dt>지정</dt><dd>${it.year}년 (${order}번째로 지정)</dd><dt>유형</dt><dd>${esc(it.kind)}</dd><dt>${it.areaOfficial ? "면적 (지정 고시)" : "경계 안 넓이"}</dt><dd>${it.areaOfficial ? "" : "약 "}${fmtD(it.area)}km²${it.kind === "해상·해안형" ? " (바다 포함)" : ""}</dd></dl>`;
      h += `<p>${esc(it.desc)}</p>`;
      h += it.noShape
        ? `<p class="src-note">${esc(it.noShape)}, 지도에는 가장 높은 봉우리 부근에 위치만 대략 표시했습니다. 면적은 국립공원으로 지정할 때 발표한 값입니다.</p>`
        : `<p class="src-note">경계: ${esc(G.parkSource.name)}. 화면용으로 단순화했으며, 넓이는 경계선으로 계산한 값이라 공식 면적과 조금 다를 수 있습니다.</p>`;
      h += examBox([it.exam, "국립공원 24곳(2026년 기준): 산악형 19 · 해상·해안형 4(한려해상·태안해안·다도해해상·변산반도) · 사적형 1(경주)"]);
      const rel = (it.see || []).filter(id => App.index[id]);
      if (rel.length) h += `<div class="kind" style="margin-top:10px">함께 보기</div><div class="related">${rel.map(chip).join("")}</div>`;
    } else if (type === "sido") {
      const d = G.doGroups[it.group];
      const same = (G.sido || []).filter(x => x.group === it.group && x.id !== it.id);
      // '같은 옛 도' 칸에만 쓴다: 지금의 서울은 바깥쪽만 경기도였고(도읍은 한성부), 제주는 조선 시대에 전라도였다
      const oldGroup = x => (x.group === "jeju" ? "jeolla" : x.group);
      const mates = (G.sido || []).filter(x => x.id !== it.id && oldGroup(x) === oldGroup(it)).map(x => (x.id === "sd-11" ? "서울특별시 일부(강남·노원 등)" : x.name));
      h += `<div class="kind">시·도 경계 · 옛 도</div><h3>${esc(it.name)}<small>${fmt(it.area)}km²</small></h3>`;
      h += `<div class="naming"><b>${esc(d.name)}${it.group === "jeju" || it.group === "gyeonggi" ? "" : "도"}라는 이름</b>${esc(d.origin)}</div>`;
      h += `<dl class="facts"><dt>조선 시대</dt><dd>${esc(OLD_DO[it.id] || d.old)}</dd><dt>전통 지역 이름</dt><dd>${esc(d.trad)}</dd>${mates.length ? `<dt>${it.id === "sd-11" ? "둘레의 옛 경기도" : "같은 옛 도"}</dt><dd>${mates.map(esc).join(" · ")}</dd>` : ""}</dl>`;
      h += `<p>${esc(d.basis)}</p>`;
      h += `<p>지금의 시·도 경계도 상당 부분 옛 도의 경계를 이어받았고, 옛 도의 경계는 산줄기·고개·강을 따라 그어진 곳이 많습니다. 경계선을 따라가며 어떤 산줄기나 강과 겹치는지 찾아보세요.</p>`;
      h += `<p class="src-note">경계: ${esc(G.sidoSource.name)}. 이름과 경계는 자료 기준이며, 화면용으로 조금 단순화했습니다.</p>`;
      h += examBox(["도 이름 = 그 도의 큰 고을 두 곳의 첫 글자: 충청(충주+청주), 전라(전주+나주), 경상(경주+상주), 강원(강릉+원주), 황해(황주+해주), 평안(평양+안주), 함경(함흥+경성)", "전통 지역 이름은 고개·저수지·강 기준(여러 설이 있는 이름도 있음): 영남(조령·죽령의 남쪽), 호남(금강=호강 또는 벽골제의 남쪽), 호서(의림지 또는 호강의 서쪽), 관동·관서·관북(교과서 풀이: 철령관의 동·서·북쪽)"]);
      h += `<div class="kind" style="margin-top:10px">함께 보기</div><div class="related">${[d.region].concat(same.map(x => x.id)).map(chip).join("")}</div>`;
    } else if (type === "parallel") {
      h += `<div class="kind">경계선 · 위선</div><h3>38선<small>북위 38°</small></h3>`;
      h += `<div class="naming"><b>그어진 기준</b>산이나 강이 아니라 위도(북위 38°)를 따라 곧게 그은 선입니다.</div>`;
      h += `<p>1945년 광복 직후 미국과 소련이 한반도의 일본군 무장 해제를 나누어 맡으면서 그은 선입니다. 북쪽은 소련군, 남쪽은 미군이 맡았고, 1948년 남북에 각각 정부가 들어서며 사실상의 경계가 되었습니다. 6·25 전쟁 뒤 1953년 정전 협정으로 지금의 <b>군사 분계선(휴전선)</b>이 새 경계가 되었습니다.</p>`;
      h += `<p>지형을 따르지 않은 직선이라 산줄기와 강을 그대로 가로지릅니다. 그래서 같은 생활권이 둘로 갈렸습니다.</p>`;
      h += `<dl class="facts"><dt>38선 남쪽이었지만 지금은 북한</dt><dd>개성, 옹진반도</dd><dt>38선 북쪽이었지만 지금은 남한</dt><dd>철원, 속초, 양양, 설악산</dd></dl>`;
      h += `<p class="src-note">휴전선은 서쪽에서는 38선보다 남쪽(임진강 하구·개성 아래), 동쪽에서는 38선보다 북쪽(강원 고성 부근)으로 비스듬히 지나갑니다.</p>`;
      h += examBox(["38선은 위도를 기준으로 그은 인위적 경계, 휴전선(군사 분계선)은 1953년 정전 당시의 전선", "산줄기·강을 따라 나뉜 전통 지역 구분(관북·관동·호남 등)과 달리 지형을 무시한 경계"]);
    } else if (type === "subbasin") {
      const par = App.index[it.parent] ? App.index[it.parent].item : null;
      const riv = Object.keys(G.riverMids || {}).find(r => G.riverMids[r].includes(it.id));
      h += `<div class="kind">유역 · 중권역</div><h3>${esc(it.name)}</h3><dl class="facts"><dt>면적</dt><dd>${fmtD(it.area)}km²</dd>`;
      if (par) h += `<dt>대권역</dt><dd>${esc(par.name)}</dd>`;
      if (riv && App.index[riv]) h += `<dt>물이 모이는 강</dt><dd>${esc(App.index[riv].item.name)}</dd>`;
      h += `</dl><p>중권역은 대권역을 큰 지류나 댐을 기준으로 나눈 단위입니다. 이름에 '댐'이 붙은 곳은 그 댐으로 물이 모이는 범위입니다.</p>`;
      h += `<p class="src-note">경계: ${esc(G.basinSource.name)} 중권역 (코드 ${esc(it.code)})</p>`;
    } else if (type === "region") {
      h += `<div class="kind">${KIND.region}</div><h3>${esc(it.name)}<small>${esc(it.sub)}</small></h3>`;
      h += `<div class="naming"><b>나뉜 기준</b>${esc(it.rule)}</div><p>${esc(it.desc)}</p>`;
    }
    h = h.replace("</h3>", () => "</h3>" + easyBox(type, it));
    h += accBox(type, it, accExtra);
    const rel = related(type, it).filter((v, i, a) => a.indexOf(v) === i && v !== it.id);
    if (rel.length) h += `<div class="kind" style="margin-top:10px">${type === "site" ? "같은 종류의 지형" : "함께 보기"}</div><div class="related">${rel.map(chip).join("")}</div>`;
    // 틀린 곳 알려 주기: 게시판(패들렛)을 새 창으로 연다. 패들렛 글쓰기 칸은 밖에서 채울 수 없어서,
    // 주소 끝에 #q=항목 이름 을 붙여 게시판 페이지가 이름을 보여 주고 복사할 수 있게 한다
    if (G.boardUrl) {
      h += `<p class="report-line"><a href="${esc(G.boardUrl(App.askName(id)))}" target="_blank" rel="noopener">틀린 곳 알려 주기<span aria-hidden="true"> ↗</span><span class="sr-only">(새 창)</span></a></p>`;
    }
    return h;
  };

  App.showInfo = function (id, fly) {
    const e = App.index[id];
    if (!e) return;
    const { type, item: it } = e;
    body.innerHTML = App.cardHTML(id);
    card.classList.remove("hidden");
    if (App.progress) App.progress.seen(id);
    card.scrollTop = 0;

    const hl = highlightSet(type, it);
    App.highlight(hl);
    if (type === "region" && !App.layerOn.regions) App.setLayer("regions", true);
    if (type === "site" && !App.layerOn.sites) App.setLayer("sites", true);
    if (type === "baekdu" && !App.layerOn.baekdu) App.setLayer("baekdu", true);
    if (type === "parallel" || type === "mdl") { App.setLayer("p38", true); if (G.mdl) App.setLayer("mdl", true); }
    if (type === "sido" && !App.layerOn.sido) App.setLayer("sido", true);
    if (type === "park" && !App.layerOn.parks) App.setLayer("parks", true);
    if ((type === "zone" || type === "extreme") && !App.layerOn.seas) App.setLayer("seas", true);
    if (it.id === "sea-air") App.setLayer("air", true);
    if (type === "term") (it.see || []).forEach(id => { const t = App.index[id] && App.index[id].type;
      if (t === "site") App.setLayer("sites", true); if (t === "station") { App.setLayer("climate", true); App.setLayer("stations", true); }
      if (t === "basin") App.setLayer("basins", true); if (t === "baekdu") App.setLayer("baekdu", true);
      if (t === "region") App.setLayer("regions", true); if (t === "mdl") App.setLayer("mdl", true); });
    if (fly) App.flyToIds(type === "river" || type === "term" ? hl : type === "region" ? [it.id].concat(it.basis) : [it.id]);
  };

  App.hideInfo = function () { card.classList.add("hidden"); App.highlight([]); };
  document.getElementById("infoClose").onclick = App.hideInfo;
  card.addEventListener("click", e => {
    const b = e.target.closest("[data-goto]");
    if (b) App.showInfo(b.dataset.goto, true);
  });

  // ---------- 포커스: 키보드로 카드를 열면 제목으로 옮기고, 닫으면 연 자리로 돌려준다 ----------
  // 마지막 조작이 키보드(또는 화면 읽기 프로그램의 누르기)였는지 기억한다. 마우스·터치로 열고 닫을 때는 포커스를 옮기지 않는다
  let viaKeys = false, opener = null;
  document.addEventListener("keydown", () => (viaKeys = true), true);
  document.addEventListener("pointerdown", () => (viaKeys = false), true);
  document.addEventListener("click", e => { if (e.detail === 0) viaKeys = true; }, true);
  function focusTitle() {
    if (card.classList.contains("hidden")) return;
    const t = body.querySelector("h3") || card;
    t.setAttribute("tabindex", "-1");
    t.focus({ preventScroll: true });
  }
  // from: 카드를 연 요소(검색창·목록 버튼 등). 카드 속 버튼으로 다른 카드를 열 때는 처음 연 요소를 계속 기억한다
  App.focusInfo = function (from) {
    if (card.classList.contains("hidden")) return;
    if (from && from !== document.body && !card.contains(from)) opener = from;
    focusTitle();
  };
  const showInfo0 = App.showInfo, hideInfo0 = App.hideInfo;
  App.showInfo = function () {
    const from = document.activeElement, inCard = card.contains(from);
    const r = showInfo0.apply(this, arguments);
    if (viaKeys) App.focusInfo(inCard ? null : from);
    return r;
  };
  App.hideInfo = function () {
    const back = viaKeys && !card.classList.contains("hidden") && card.contains(document.activeElement);
    const to = opener;
    opener = null;
    const r = hideInfo0.apply(this, arguments);
    // 포커스가 카드 안에 있었으면 연 자리로 돌려준다. 그곳이 없어졌거나 접힌 메뉴 속이면 메뉴 손잡이, 그다음 지도로
    if (back) [to, document.getElementById("sheetHandle"), App.map && App.map.getCanvas()].some(el => {
      if (!el || !el.isConnected || !el.getClientRects().length) return false;
      el.focus({ preventScroll: true });
      return document.activeElement === el;
    });
    return r;
  };
  document.getElementById("infoClose").onclick = App.hideInfo;
  card.addEventListener("keydown", e => { if (e.key === "Escape" && !card.classList.contains("hidden")) App.hideInfo(); });
  // 카드 속 버튼으로 다른 카드를 열면 누른 버튼이 사라지므로, 마우스로 눌렀어도 새 카드 제목에 포커스를 둔다
  card.addEventListener("click", e => { if (e.target.closest("[data-goto]")) focusTitle(); });

  // 목록
  const list = document.getElementById("featureList");
  const sections = [
    ["강", G.rivers.map(r => r.id)],
    ["산맥 · 산줄기", G.ranges.map(r => r.id).concat(G.baekdu.id)],
    ["산 (높은 순)", G.peaks.slice().sort((a, b) => b.h - a.h).map(p => p.id)],
    ["고개 · 발원지 · 합류점", G.points.map(p => p.id)],
    ["대표 지형 사례", G.sites.map(p => p.id)],
    ["강의 유역", (G.basins || []).map(b => b.id)],
    ["지역 이름 · 경계선", G.regions.map(r => r.id).concat("p38", "mdl")],
    ["시·도 (도 이름 유래)", (G.sido || []).map(x => x.id)],
    ["국립공원 (지정 순)", (G.parks || []).map(x => x.id)],
    ["우리 바다와 하늘 (영역)", (G.zones || []).map(x => x.id).concat((G.extremes || []).map(x => x.id))]
  ];
  // 모두 접어 두어 메뉴를 짧게 한다(필요한 묶음만 펼쳐 보기)
  list.innerHTML = sections.map(([t, ids]) =>
    `<details><summary>${t} <small>(${ids.length})</small></summary><div class="chips">${ids.map(chip).join("")}</div></details>`).join("");
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-goto]");
    if (!b) return;
    App.showInfo(b.dataset.goto, true);
    if (window.innerWidth <= 820) document.getElementById("sidebar").classList.add("collapsed");
  });

  // 범례: 지형 사례 다섯 가지(지도 점과 같은 색 + 옅은 둘레 + 첫 글자, 색만으로 구분하지 않게)
  const lgSites = document.getElementById("legendSites");
  if (lgSites && G.siteCats) lgSites.innerHTML = Object.values(G.siteCats).map(c => {
    const ring = /^#[0-9a-f]{6}$/i.test(c.color) ? c.color + "38" : "transparent"; // 지도의 둘레 원처럼 22% 투명도
    return `<span class="lg-site"><i class="site-dot" style="--c:${c.color};--r:${ring}" aria-hidden="true">${esc(c.name.charAt(0))}</i>${esc(c.name)}</span>`;
  }).join("");

  App.exploreClick = function (fs) {
    if (!fs.length) { App.hideInfo(); return; }
    App.showInfo(fs[0].properties.id, false);
  };
})();
