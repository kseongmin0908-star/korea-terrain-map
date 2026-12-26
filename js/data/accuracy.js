// 정확도와 기준 시점. 이 사이트는 정확도를 가장 중요하게 여긴다.
// 모든 설명 카드에 '얼마나 정확한 자료인지'와 '언제 기준인지'를 함께 보여 준다.
window.GEO = window.GEO || {};
GEO.checkedAt = "2026년 12월 16일";
GEO.accLevels = {
  official: { name: "공식 자료", desc: "정부·공공기관이 낸 자료를 그대로 썼습니다(화면에 맞게 선을 조금 단순화한 경우 포함)." },
  literature: { name: "문헌값", desc: "교과서·백과사전에 실린 값을 썼습니다(직접 측량·공식 확인이 어렵거나, 자료마다 값이 달라 흔히 쓰는 값을 따른 경우). 자료마다 조금씩 다를 수 있습니다." },
  approx: { name: "근사", desc: "위치나 모양을 학습용으로 대략 그렸습니다. 실제와 어긋날 수 있으니 정확한 위치·경계로 쓰면 안 됩니다." },
  reference: { name: "참고용", desc: "법적으로 확정된 공식 경계가 아니라 공개 자료·추정으로 그린 그림입니다." }
};
const NORTH_PEAKS = ["baekdu", "gwanmo", "nangnimsan", "myohyangsan", "geumgangsan"];
const NORTH_RIVERS = ["amnok", "duman", "daedong", "cheongcheon"];
// 카드에 보일 항목: [무엇, 수준, 설명], 기준 시점(바뀔 수 있는 자료만)
GEO.accuracyOf = function (type, it) {
  const G = window.GEO, rows = [];
  let asOf = "";
  switch (type) {
    case "peak":
      rows.push(["높이", NORTH_PEAKS.includes(it.id) || it.hSrc ? "literature" : "official", // hSrc: 공식 값 대신 흔히 쓰는 값을 쓴 산(예: 북한산)
        NORTH_PEAKS.includes(it.id) ? "북한 지역이라 직접 측량 자료를 쓸 수 없어 문헌값입니다." + (it.id === "baekdu" ? " 백두산은 자료에 따라 2,744m(우리 교과서) 또는 2,750m(북한)로 다릅니다." : "")
          : it.hSrc || "국토지리정보원 표고를 반올림한 값입니다. 정상 표지석 값과 1m쯤 다를 수 있습니다." + (it.hNote ? " " + it.hNote : "")]);
      rows.push(["위치", "approx", "OpenStreetMap에 기록된 정상 지점을 따른 점 위치로, 대략입니다(2026년 12월 점검: 대부분 0.3km 안)."]);
      break;
    case "range": case "baekdu":
      rows.push(["선", "approx", type === "baekdu" ? "산자분수령 원리대로 그렸습니다. 백두산~피재(삼수령)는 고도 자료로 계산한 동해·황해 물 갈림선, 피재~지리산은 공식 유역 경계(낙동강 대권역)를 따랐습니다. 부전령·황초령·철령·육십령 같은 대간 위 고개와 대부분 0.3km 안으로 맞습니다." : "고도 자료의 능선에 맞춰 대략 그린 선입니다. 산맥을 어떻게 나누고 어디까지로 보는지는 학설·교과서마다 다릅니다."]);
      break;
    case "river": {
      const off = (G.official || {})[it.id];
      rows.push(["물줄기 선", "approx", "OpenStreetMap 물길을 학습용으로 단순화한 선입니다. 정확한 물길은 '공식 하천망'을 켜서 보세요."]);
      if (off && off.areaSrc) { rows.push(["길이", "official", `기후에너지환경부 하천일람(${off.year}년) 값입니다.`], ["유역 면적", "official", `${off.areaSrc.name} 값입니다.`]); asOf = `하천일람 ${off.year}년`; }
      else if (off) { rows.push(["길이·유역 면적", "official", `기후에너지환경부 하천일람(${off.year}년) 값입니다.`]); asOf = `하천일람 ${off.year}년`; }
      else if (NORTH_RIVERS.includes(it.id)) rows.push(["길이 등 수치", "literature", "북한·국경 하천이라 공식 자료를 쓸 수 없어 문헌값입니다."]);
      else rows.push(["수치", "literature", "교과서·백과사전 값입니다."]);
      break;
    }
    case "point": rows.push(["위치", "approx", "OpenStreetMap 기록 등을 따른 점 위치로, 대략입니다."]);
      if (it.h) rows.push(["높이", "literature", "교과서·백과사전에 실린 값입니다. 자료에 따라 다르며, 추풍령(200m·221m)처럼 수십 m 차이가 나기도 합니다."]);
      break;
    case "site": rows.push(["위치", "approx", "지형이 있는 곳의 대략 위치(점)입니다. 지형의 실제 범위는 더 넓습니다."]); break;
    case "region": rows.push(["이름표 위치", "approx", "전통 지역 이름은 원래 뚜렷한 경계선이 없는 말이라, 지도에는 범위를 칠하지 않고 이름만 대략의 자리에 적었습니다. 나뉜 기준(고개·강·저수지)은 널리 알려진 풀이를 따랐습니다."]); break;
    case "basin": case "subbasin":
      if (it.computed) rows.push(["경계", "approx", "북한 지역은 공식 자료가 없어 고도 자료로 계산한 근사 유역입니다."]);
      else rows.push(["경계", "official", "국토교통부 수자원단위지도(브이월드)를 화면용으로 단순화했습니다."]);
      break;
    case "station": rows.push(["기후 값", "official", "기상청 기후평년값(1991~2020년, 30년 평균)입니다. 평년값은 10년마다 새로 계산하며, 이것이 지금 쓰이는 최신 평년값입니다."]); asOf = "1991~2020 평년값"; break;
    case "sido": rows.push(["경계·이름", "official", "행정안전부 행정 경계(브이월드)입니다. 2026년 7월 1일 출범한 전남광주통합특별시(광주광역시·전라남도 통합)가 반영되어 있습니다."]);
      rows.push(["도 이름 유래", "literature", "교과서·백과사전의 일반적인 풀이입니다."]); asOf = "행정 구역 2026년 7월 기준"; break;
    case "parallel": rows.push(["선", "official", "북위 38° 위선 그대로입니다."]); break;
    case "mdl": rows.push(["선", "approx", "OpenStreetMap 기여자가 그린 남북 경계선을 단순화했습니다. 실제 군사 분계선 표지와 다를 수 있습니다."]); break;
    case "park":
      if (it.noShape) rows.push(["경계", "approx", "공식 경계 자료가 아직 공개 지도 자료(브이월드)에 없어 주봉 부근 위치만 대략 표시했습니다. 넓이는 지정 고시 값입니다."]);
      else rows.push(["경계", "official", "국립공원공단 경계(브이월드)를 단순화했습니다. 넓이는 그 경계로 계산해 공식 면적과 조금 다를 수 있습니다."]);
      asOf = "국립공원 24곳 (2026년 12월 기준)"; break;
    case "zone":
      if (it.z === "baseline") { rows.push(["기점·직선 기선", "official", "영해 및 접속수역법 시행령 별표 1의 좌표(세계측지계)를 그대로 이었습니다."]); asOf = "시행령 2026.10.27 시행본"; break; }
      if (it.z === "strait") { rows.push(["빨간 한계선", "official", "시행령 별표 2의 규정(3해리선, 127°·93°·120°·172° 방향선)대로 계산했습니다. 계산 오차는 수십 m 이내입니다."], ["12해리선과 만나는 점", "reference", "12해리선은 Marine Regions 영해 그림의 경계를 썼습니다."]); asOf = "시행령 2026.10.27 시행본"; break; }
      rows.push(["경계", "reference", "국제 공개 자료(Marine Regions)를 단순화한 참고용 그림입니다. 법령 좌표로 직접 그린 것이 아니고, EEZ 바깥 경계는 확정되지 않은 중간선입니다." + (it.z === "ts12" ? " 대한 해협은 그림과 달리 3해리이며, 법령대로 그린 빨간 선을 보세요." : "")]);
      if (it.z === "air") rows.push(["영공 범위", "reference", "휴전선 남쪽의 시·도 경계와 내수·영해 그림(참고용)을 합친 범위이고, 대한 해협은 빨간 한계선(3해리)까지만 넣었습니다. 3D 지도의 기둥 높이는 보기 쉽게 정한 것으로 실제 영공의 높이가 아닙니다."]);
      rows.push(["기선·대한 해협", "official", "검은 직선 기선과 점(기점 23개), 대한 해협의 빨간 한계선은 법령 좌표·규정대로 그렸습니다."]);
      asOf = "Marine Regions v12 · 시행령 2026.10.27"; break;
    case "extreme":
      if (it.id === "ex-ieodo") { rows.push(["위치", "official", "국토교통부 이어도 해양과학기지 자료입니다(기지 위치 북위 32°07′23″·동경 125°10′57″, 마라도 남서쪽 149km, 암초 정상 수심 4.6m)."], ["지도의 점", "approx", "점의 위치는 대략입니다."]); break; }
      rows.push(["좌표", "official", "국토교통부(국토지리정보원) 자료의 기준 좌표입니다. 1:50,000 지형도에서 읽은 값이라 ±5″ 정도의 오차가 있고, 교과서에 따라 초 단위가 조금 다를 수 있습니다."], ["지도의 점", "approx", "점의 위치는 대략입니다."]); break;
    case "term": rows.push(["뜻풀이", "literature", "중·고등학교 한국지리 교과서의 일반적인 뜻풀이를 따랐습니다."]); break;
  }
  return { rows, asOf };
};
// 자료 목록 (출처·정확도 안내 화면). 6번째 칸은 출처 링크 이름표(GEO.datasetUrl)
GEO.datasets = [
  ["강 물줄기 선", "OpenStreetMap 물길(ODbL)을 단순화", "근사", "거의 바뀌지 않음", "2026.12 점검: 남한 강은 공식 하천망과 중앙값 0.1km 차이, 북한·국경 강은 고도 자료로 물이 거꾸로 오르는 구간을 찾아 고침", "osm"],
  ["강 길이·유역 면적", "기후에너지환경부 하천일람(유역별), 공공데이터포털", "공식 자료", "해마다 갱신(약 2년 늦게 공개)", "공공데이터포털 최신 파일(2026.10.7 수정, 다음 갱신 예정 2027.10) 기준, 강마다 가장 최근 일람년도 값", "official"],
  ["공식 하천망", "국토교통부 하천망(브이월드 LT_C_WKMSTRM)", "공식 자료", "가끔 갱신", "2026년 12월 내려받음. 하천 등급은 2020년 이전 구분이라, 그 뒤 국가하천이 된 곳(한탄강 등)은 반영되지 않음", "vworld"],
  ["유역 경계", "국토교통부 수자원단위지도(브이월드)", "공식 자료", "거의 바뀌지 않음", "대동강·청천강 유역은 고도 자료로 계산한 근사", "basin"],
  ["산 높이", "국토지리정보원 표고(백과사전 대조)", "공식 자료", "거의 바뀌지 않음", "북한 지역 산과 북한산(흔히 쓰는 836m)은 문헌값, 2026.12 남한 주요 산 20곳 대조"],
  ["산 정상 위치", "OpenStreetMap 정상 기록(ODbL)", "근사", "거의 바뀌지 않음", "2026.12 대조: 대부분 0.3km 이내", "osm"],
  ["산맥 선", "고도 자료 능선에 맞춰 직접 그림", "근사", "—", "산맥 구분은 학설마다 다름. 2026.12 고도 자료로 점검: 골짜기에 놓인 꼭짓점 27개를 가까운 능선으로 옮기고, 멸악산맥은 백과사전 설명대로 장산곶까지 다시 그림"],
  ["백두대간 선", "고도 자료(AWS Terrain Tiles)로 계산한 분수계 + 공식 대권역 유역 경계(낙동강)", "근사", "거의 바뀌지 않음", "2026.12 다시 그림: 북한 구간이 실제 대간 고개(부전령·황초령·철령)와 17~80km 어긋나 있던 것을 바로잡음"],
  ["고개·발원지·합류점 위치", "OpenStreetMap 기록 등", "근사", "거의 바뀌지 않음", "점 위치. 2026.12 OpenStreetMap과 대조(합류점은 하천 자료의 물줄기가 만나는 점에 맞춤)", "osm"],
  ["고개 높이", "교과서·백과사전", "문헌값", "거의 바뀌지 않음", "자료에 따라 수 m~수십 m 다를 수 있음"],
  ["지형 사례 위치", "교과서·지도 자료를 보고 직접 찍음", "근사", "—", "지형의 실제 범위는 더 넓음"],
  ["전통 지역 이름 위치", "직접 정함", "근사", "—", "원래 뚜렷한 경계가 없는 이름이라, 범위는 그리지 않고 이름만 대략의 자리에 적음"],
  ["시·도 경계", "행정안전부 행정 경계(브이월드 LT_C_ADSIDO_INFO)", "공식 자료", "바뀔 수 있음", "전남광주통합특별시(2026.7.1 출범) 반영", "sido"],
  ["국립공원", "국립공원공단 경계(브이월드 LT_C_WGISNPGUG)", "공식 자료", "바뀔 수 있음", "24호 금정산(2025.11 지정)은 경계 자료가 아직 없어 위치만 대략 표시", "park"],
  ["기후", "기상청 기후평년값 1991~2020", "공식 자료", "10년마다 새 평년값", "현재 최신 평년값. 지도에서 관측 지점 사이의 색은 지점 값을 이어 계산한 근사(기온은 땅 높이도 반영)", "climate"],
  ["휴전선", "OpenStreetMap 기여자의 남북 경계선(ODbL)", "근사", "—", "", "osm"],
  ["바다 영역(내수·영해·접속 수역·EEZ)", "Marine Regions v12 (CC BY 4.0)", "참고용", "가끔 갱신", "법령 좌표로 그린 것 아님, EEZ 경계 미확정", "sea"],
  ["직선 기선 기점 23개", "영해 및 접속수역법 시행령 별표 1 (국가법령정보센터)", "공식 자료", "법령 개정 때", "2026.10.27 시행본 확인", "law"],
  ["대한 해협 영해 한계(3해리)", "영해 및 접속수역법 시행령 별표 2 규정대로 계산", "공식 자료", "법령 개정 때", "12해리선과 만나는 끝점만 참고용 그림 기준", "law"],
  ["영공(하늘 기둥)", "시·도 경계와 바다 영역(내수·영해) 그림을 합침", "참고용", "가끔 갱신", "대한 해협은 3해리 한계선까지만 세움, 기둥 높이는 보기 쉽게 정한 값(실제 영공의 높이 아님)"],
  ["4극 좌표", "국토교통부(국토지리정보원)", "공식 자료", "거의 바뀌지 않음", "지도 위 점은 대략 위치"],
  ["고도·지형", "AWS Terrain Tiles", "공개 자료", "거의 바뀌지 않음", "여러 나라의 고도 자료를 합친 공개 자료(해상도 한계로 작은 지형은 뭉개짐). 2026.12 점검: 바닷가와 섬을 중심으로 곳곳에 섞여 있던 틀린 값(실제로 없는 봉우리·구덩이)은 둘레 높이로 고쳐서 보여 줌. 작은 것은 남아 있을 수 있음", "aws"],
  ["항공사진: 남한을 가까이 볼 때", "국토교통부 브이월드 항공사진", "공개 자료", "가끔 갱신", "남한 땅의 약 96%와 백두산·압록강 하구·두만강 하구·원산만(이 네 곳은 위성 사진)에 씀. 찍은 때가 다른 사진을 이어 붙인 것이라 이음매에서 색이 달라 보이고, 지금 모습과 다를 수 있음", "vworldPhoto"],
  ["항공사진: 그 밖의 곳", "Esri World Imagery 위성 사진", "공개 자료", "가끔 갱신", "멀리서 본 모습, 먼바다, 북한 대부분, 그리고 브이월드에 자세한 사진이 없는 휴전선 가까운 곳·강화도 대부분·서해 5도에 씀. 이 가운데 남한 쪽과 비무장지대는 일부러 덜 자세한 사진(한 점이 약 30m)으로 보여 줌. 지금 모습과 다를 수 있음", "esri"],
  ["설명·시험 포인트", "중·고등학교 한국지리 교과서의 일반적 서술", "문헌값", "교육과정에 따라 바뀜", "교과서마다 표현이 다를 수 있음"]
];
// 자료 목록의 출처 링크. 자료 파일(하천일람·유역·국립공원 등)에 적힌 주소를 쓴다(이 파일보다 늦게 읽히므로 부를 때 찾는다)
GEO.datasetUrl = function (row) {
  const G = window.GEO, k = row && row[5];
  const U = { official: G.officialSource, basin: G.basinSource, park: G.parkSource, sido: G.sidoSource, climate: G.climateSource, sea: G.seaSource, law: G.lawSource,
    vworld: { url: "https://www.vworld.kr/dtna/dtna_apiSvcFc_s001.do" }, vworldPhoto: { url: "https://www.vworld.kr/dev/v4dv_wmtsguide_s001.do" },
    esri: { url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" }, osm: { url: "https://www.openstreetmap.org/copyright" }, aws: { url: "https://registry.opendata.aws/terrain-tiles/" } };
  return k && U[k] && U[k].url ? U[k].url : "";
};

// 게시판(궁금한 점과 틀린 곳)과 만든 사람. 게시판은 패들렛(Padlet) 담벼락을 learn/board.html 에 끼워 넣은 것이다(글은 패들렛에 저장된다).
// padlet 은 담벼락의 보통 주소(새 창으로 크게 열기), padletEmbed 는 끼워 넣는 주소(패들렛 '공유 → 블로그나 웹사이트에 삽입'의 iframe 주소).
// 둘 다 https://padlet.com/ 으로 시작해야 쓴다. 주소를 바꾸면 tools/build-pages.js 로 설명 페이지를 다시 만든다
GEO.feedback = {
  author: "KFreeThinker",
  padlet: "https://padlet.com/kfreethinker/padlet-s026pmdqlrlhw6zbhkis",
  padletEmbed: "https://padlet.com/embed/s026pmdqlrlhw6zbhkis"
};
// 게시판 주소(지도 화면 기준). name 을 주면 끝에 #q=이름 을 붙여, 게시판 페이지가 '이 이름을 글 제목에 넣어 주세요' 안내를 띄운다(js/board.js)
GEO.boardUrl = function (name) {
  return "learn/board.html" + (name ? "#q=" + encodeURIComponent(name) : "");
};
