// 정확도와 기준 시점. 이 사이트는 정확도를 가장 중요하게 여긴다.
// 모든 설명 카드에 '얼마나 정확한 자료인지'와 '언제 기준인지'를 함께 보여 준다.
window.GEO = window.GEO || {};
GEO.checkedAt = "2026년 12월 16일";
GEO.accLevels = {
  official: { name: "공식 자료", desc: "정부·공공기관이 낸 자료를 그대로 썼습니다(화면에 맞게 선을 조금 단순화한 경우 포함)." },
  literature: { name: "문헌값", desc: "직접 측량·공식 확인이 어려워 교과서·백과사전에 실린 값을 썼습니다. 자료마다 조금씩 다를 수 있습니다." },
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
      rows.push(["높이", NORTH_PEAKS.includes(it.id) ? "literature" : "official",
        NORTH_PEAKS.includes(it.id) ? "북한 지역이라 직접 측량 자료를 쓸 수 없어 문헌값입니다." + (it.id === "baekdu" ? " 백두산은 자료에 따라 2,744m(우리 교과서) 또는 2,750m(북한)로 다릅니다." : "")
          : "국토지리정보원 표고를 반올림한 값입니다. 정상 표지석 값과 1m쯤 다를 수 있습니다."]);
      rows.push(["위치", "official", "OpenStreetMap에 기록된 정상 지점입니다."]);
      break;
    case "range": case "baekdu":
      rows.push(["선", "approx", type === "baekdu" ? "산경표의 산줄기를 고도 자료의 능선에 맞춰 대략 그렸습니다." : "고도 자료의 능선에 맞춰 대략 그린 선입니다. 산맥을 어떻게 나누고 어디까지로 보는지는 학설·교과서마다 다릅니다."]);
      break;
    case "river": {
      const off = (G.official || {})[it.id];
      rows.push(["물줄기 선", "approx", "OpenStreetMap 물길을 학습용으로 단순화한 선입니다. 정확한 물길은 '공식 하천망'을 켜서 보세요."]);
      if (off) { rows.push(["길이·유역 면적", "official", `기후에너지환경부 하천일람(${off.year}년) 값입니다.`]); asOf = `하천일람 ${off.year}년`; }
      else if (NORTH_RIVERS.includes(it.id)) rows.push(["길이 등 수치", "literature", "북한·국경 하천이라 공식 자료를 쓸 수 없어 문헌값입니다."]);
      else rows.push(["수치", "literature", "교과서·백과사전 값입니다."]);
      break;
    }
    case "point": rows.push(["위치", "approx", "OpenStreetMap 기록 등을 따른 점 위치로, 대략입니다."]); break;
    case "site": rows.push(["위치", "approx", "지형이 있는 곳의 대략 위치(점)입니다. 지형의 실제 범위는 더 넓습니다."]); break;
    case "region": rows.push(["색칠 범위", "approx", "전통 지역 이름은 원래 뚜렷한 경계선이 없는 말이라, 색칠은 대략의 범위입니다. 나뉜 기준(고개·강·저수지)은 널리 알려진 풀이를 따랐습니다."]); break;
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
    case "zone": rows.push(["경계", "reference", "국제 공개 자료(Marine Regions)를 단순화한 참고용 그림입니다. 법령의 영해 기점 좌표로 그린 것이 아니며, 대한 해협 3해리 특례가 빠져 있고 EEZ 바깥 경계는 확정되지 않은 중간선입니다."]); asOf = "Marine Regions v12"; break;
    case "extreme": rows.push(["좌표", "official", "국토교통부(국토지리정보원) 자료의 기준 좌표입니다."], ["지도의 점", "approx", "점의 위치는 대략입니다."]); break;
    case "term": rows.push(["뜻풀이", "literature", "중·고등학교 한국지리 교과서의 일반적인 뜻풀이를 따랐습니다."]); break;
  }
  return { rows, asOf };
};
// 자료 목록 (출처·정확도 안내 화면)
GEO.datasets = [
  ["강 물줄기 선", "OpenStreetMap 물길(ODbL)을 단순화", "근사", "거의 바뀌지 않음", ""],
  ["강 길이·유역 면적", "기후에너지환경부 하천일람(유역별), 공공데이터포털", "공식 자료", "몇 년마다 갱신", "강마다 자료의 가장 최근 일람년도 값"],
  ["공식 하천망", "국토교통부 하천망(브이월드 LT_C_WKMSTRM)", "공식 자료", "가끔 갱신", "2026년 12월 내려받음"],
  ["유역 경계", "국토교통부 수자원단위지도(브이월드)", "공식 자료", "거의 바뀌지 않음", "대동강·청천강 유역은 고도 자료로 계산한 근사"],
  ["산 높이", "국토지리정보원 표고(백과사전 대조)", "공식 자료", "거의 바뀌지 않음", "북한 지역 산은 문헌값"],
  ["산맥 선", "고도 자료 능선에 맞춰 직접 그림", "근사", "—", "산맥 구분은 학설마다 다름"],
  ["고개·발원지·합류점 위치", "OpenStreetMap 기록 등", "근사", "거의 바뀌지 않음", "점 위치"],
  ["지형 사례 위치", "교과서·지도 자료를 보고 직접 찍음", "근사", "—", "지형의 실제 범위는 더 넓음"],
  ["전통 지역 범위", "직접 그림", "근사", "—", "원래 뚜렷한 경계가 없는 이름"],
  ["시·도 경계", "행정안전부 행정 경계(브이월드 LT_C_ADSIDO_INFO)", "공식 자료", "바뀔 수 있음", "전남광주통합특별시(2026.7.1 출범) 반영"],
  ["국립공원", "국립공원공단 경계(브이월드 LT_C_WGISNPGUG)", "공식 자료", "바뀔 수 있음", "24호 금정산(2025.11 지정)은 경계 자료가 아직 없어 위치만 대략 표시"],
  ["기후", "기상청 기후평년값 1991~2020", "공식 자료", "10년마다 새 평년값", "현재 최신 평년값"],
  ["휴전선", "OpenStreetMap 기여자의 남북 경계선(ODbL)", "근사", "—", ""],
  ["바다 영역(내수·영해·접속 수역·EEZ)", "Marine Regions v12 (CC BY 4.0)", "참고용", "가끔 갱신", "법령 좌표 아님, 대한 해협 3해리 특례 미반영, EEZ 경계 미확정"],
  ["4극 좌표", "국토교통부(국토지리정보원)", "공식 자료", "거의 바뀌지 않음", "지도 위 점은 대략 위치"],
  ["고도·지형", "AWS Terrain Tiles", "공개 자료", "거의 바뀌지 않음", "여러 나라의 고도 자료를 합친 공개 자료(해상도 한계로 작은 지형은 뭉개짐)"],
  ["설명·시험 포인트", "중·고등학교 한국지리 교과서의 일반적 서술", "문헌값", "교육과정에 따라 바뀜", "교과서마다 표현이 다를 수 있음"]
];
