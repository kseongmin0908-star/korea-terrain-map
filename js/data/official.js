// 공식 하천 수치: 기후에너지환경부 '하천정보관리_하천일람 유역별' (공공데이터포털, 이용허락범위 제한 없음)
// 강마다 자료에 있는 가장 최근 일람년도 값. len = 유로연장(km), area = 유역면적(km²), natLen = 국가하천 구간 연장(km)
window.GEO = window.GEO || {};
GEO.officialSource = { name: "기후에너지환경부 하천일람(유역별)", url: "https://www.data.go.kr/data/15165644/fileData.do" };
GEO.official = {
 "hangang": {
  "year": 2022,
  "len": 489.7,
  "area": 26120.22,
  "areaSrc": { "name": "한강홍수통제소 표준유역 정보", "url": "https://www.data.go.kr/data/15169858/fileData.do" },
  "areaNote": "유역면적은 임진강이 합류하기 전까지의 한강 유역입니다. 임진강 유역까지 합친 한강 대권역은 34,415.73km²입니다. (하천일람의 57,344.5km²는 집계 범위가 달라 쓰지 않았습니다.)",
  "natLen": 402.96,
  "from": "강원 정선",
  "to": "경기 김포"
 },
 "bukhan": {
  "year": 2022,
  "len": 306.34,
  "area": 10739.33,
  "natLen": 158.82,
  "from": "강원 철원",
  "to": "경기  양평"
 },
 "imjin": {
  "year": 2022,
  "len": 273.5,
  "area": 8118,
  "areaSrc": { "name": "한국민족문화대백과사전 '임진강'", "url": "https://encykorea.aks.ac.kr/Article/E0047660", "lv": "literature" },
  "areaNote": "유역면적의 약 63%는 북한 땅입니다. (하천일람에는 11,324.5km²로 적혀 있지만, 공식 유역 경계로 계산한 약 8,130km²보다 훨씬 커서 쓰지 않았습니다.)",
  "natLen": 91.1,
  "from": "경기 연천",
  "to": "경기 파주"
 },
 "nakdong": {
  "year": 2022,
  "len": 510.36,
  "area": 23384.21,
  "natLen": 382.97,
  "from": "경북 안동",
  "to": "부산 강서"
 },
 "namgang": {
  "year": 2022,
  "len": 189.83,
  "area": 3467.52,
  "natLen": 144.59,
  "from": "경남 함양",
  "to": "경남 함안"
 },
 "hyeongsan": {
  "year": 2022,
  "len": 61.95,
  "area": 1140.0,
  "natLen": 36.0,
  "from": "경북 경주",
  "to": "경북 포항"
 },
 "geumgang": {
  "year": 2021,
  "len": 397.79,
  "area": 9912.15,
  "natLen": 360.7,
  "from": "전북 진안",
  "to": "충남 서천"
 },
 "mangyeong": {
  "year": 2022,
  "len": 78.08,
  "area": 1569.11,
  "natLen": 54.52,
  "from": "전북 완주",
  "to": "전북 김제"
 },
 "dongjin": {
  "year": 2022,
  "len": 51.03,
  "area": 1136.21,
  "natLen": 19.2,
  "from": "전북 정읍",
  "to": "전북 부안"
 },
 "seomjin": {
  "year": 2022,
  "len": 222.14,
  "area": 4913.22,
  "natLen": 173.3,
  "from": "전북 임실",
  "to": "경남 하동"
 },
 "yeongsan": {
  "year": 2022,
  "len": 129.5,
  "area": 3467.83,
  "natLen": 111.68,
  "from": "전남 담양",
  "to": "전남 영암"
 }
};
