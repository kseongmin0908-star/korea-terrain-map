// 장면 공유: 지금 보는 위치·각도·켠 층·열린 설명 카드를 주소(#...)에 담는다
(function () {
  const App = window.App, map = App.map;
  const $ = id => document.getElementById(id);
  const KEYS = ["rivers", "flow", "ranges", "peaks", "points", "sites", "basins", "regions", "baekdu", "climate", "stations", "p38", "sido", "mdl", "streams", "parks", "seas", "air"];
  const DEF_EXAG = 1.8;

  // 열려 있는 설명 카드 기억
  const show = App.showInfo, hide = App.hideInfo;
  App.showInfo = function (id) { App.currentInfo = id; return show.apply(this, arguments); };
  App.hideInfo = function () { App.currentInfo = null; return hide.apply(this, arguments); };
  // 카드 닫기 버튼은 예전 함수에 묶여 있으므로 다시 묶는다
  $("infoClose").onclick = App.hideInfo;

  function sceneUrl() {
    const c = map.getCenter();
    const p = new URLSearchParams();
    p.set("v", [c.lng.toFixed(4), c.lat.toFixed(4), map.getZoom().toFixed(2), Math.round(map.getPitch()), Math.round(map.getBearing())].join(","));
    p.set("l", KEYS.filter(k => App.layerOn[k]).join(","));
    if (App.base && App.base !== "map") p.set("b", App.base);
    const x = App.exaggeration || DEF_EXAG;
    if (Math.abs(x - DEF_EXAG) > 0.01) p.set("x", x.toFixed(1));
    if (App.layerOn.climate && App.getClimateVar) p.set("c", App.getClimateVar());
    const card = $("infoCard");
    if (App.mode === "explore" && App.currentInfo && card && !card.classList.contains("hidden")) p.set("s", App.currentInfo);
    const q = [...p].map(([k, v]) => k + "=" + encodeURIComponent(v).replace(/%2C/g, ",")).join("&");
    return location.origin + location.pathname + "#" + q;
  }

  // 알림 띠
  const toast = document.createElement("div");
  toast.className = "toast hidden";
  toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  let tt = 0;
  function say(html, ms) {
    toast.innerHTML = html;
    toast.classList.remove("hidden");
    clearTimeout(tt);
    tt = setTimeout(() => toast.classList.add("hidden"), ms || 2600);
  }
  // 휴대폰에서는 알림이 위쪽 탭과 검색 칸을 덮으므로, 알림의 단추·주소 칸이 아닌 곳을 누르면 바로 닫는다
  // (먼저 받는 단계(true)에서 닫아야 같은 누름으로 새로 띄운 알림이 도로 닫히지 않는다)
  document.addEventListener("click", e => {
    if (!(e.target.closest && e.target.closest(".toast-btn, .toast-url"))) toast.classList.add("hidden");
  }, true);

  App.shareScene = async function () {
    const url = sceneUrl();
    const name = App.currentInfo && App.index[App.currentInfo] ? App.index[App.currentInfo].item.name : "";
    // 휴대폰에서는 알림에 카카오톡 같은 앱으로 바로 보내는 단추를 함께 둔다
    const phone = !!navigator.share && matchMedia("(pointer: coarse)").matches;
    const send = phone ? `<button type="button" class="toast-btn">다른 앱으로 보내기</button>` : "";
    try {
      await navigator.clipboard.writeText(url);
      say(`<b>링크를 복사했어요.</b> 붙여 넣으면 지금 이 장면이 그대로 열려요.${send}`, phone ? 7000 : 0);
    } catch (e) {
      // 클립보드를 못 쓰면 직접 복사하도록 보여 준다
      say(`<b>아래 링크를 복사하세요</b><input class="toast-url" readonly value="${url.replace(/"/g, "&quot;")}">${send}`, 9000);
      const inp = toast.querySelector("input");
      inp.focus(); inp.select();
    }
    if (phone) toast.querySelector(".toast-btn").onclick = () => {
      toast.classList.add("hidden");
      navigator.share({ title: "한반도 지형 학습 지도", text: name ? `${name} 함께 봐요` : "이 장면 함께 봐요", url }).catch(() => {}); // 고르지 않고 닫은 것은 오류가 아니다
    };
  };

  // 설명 카드 아래 공유 버튼
  $("infoCard").addEventListener("click", e => { if (e.target.closest("[data-share]")) App.shareScene(); });
  const show2 = App.showInfo;
  App.showInfo = function () {
    const r = show2.apply(this, arguments);
    const body = $("infoBody");
    if (body && !body.querySelector("[data-share]"))
      body.insertAdjacentHTML("beforeend", `<div class="share-row"><button type="button" class="chip share-chip" data-share>🔗 이 장면 링크 복사</button></div>`);
    return r;
  };

  // 이미 열린 탭에 공유 링크를 붙여 넣으면 #만 바뀌므로 새로 연다
  window.addEventListener("hashchange", () => { if (/(^|[#&])(v|s|tour|quiz|blank)=/.test(location.hash)) location.reload(); });

  // 주소에 장면이 담겨 있으면 그대로 연다
  const hp = new URLSearchParams(location.hash.slice(1));
  // 설명 페이지(learn/)에서 오는 짧은 주소: #s=<항목> 그 설명 카드 열기, #tour=<투어>&step=<n> 투어 n단계부터,
  // #quiz=<범위> 그 범위에서 10문제(all·river·mount·region·landform·climate·suneung), #blank=<종류> 백지도 연습(rivers·ranges·peaks·points)
  const tours = (window.GEO && window.GEO.tours) || [];
  const qs = hp.get("s"), qt = tours.find(t => t.id === hp.get("tour"));
  const one = (k, list) => (list.includes(hp.get(k)) ? hp.get(k) : "");
  const qz = one("quiz", ["all", "river", "mount", "region", "landform", "climate", "suneung"]), bl = one("blank", ["rivers", "ranges", "peaks", "points"]);
  const quick = !hp.has("v") && (qt || (qs && App.index[qs]) || qz || bl);
  App.sharedScene = hp.has("v") || !!quick; // 처음 온 사람 안내 창이 장면을 가리지 않게
  if (quick) {
    const go = () => {
      if (qt) {
        const n = Math.max(1, parseInt(hp.get("step"), 10) || 1);
        App.setMode("tour"); App.startTour(qt.id, Math.min(n, qt.steps.length) - 1);
      } else if (qz) {
        App.setMode("quiz"); App.startQuiz(qz);
      } else if (bl) {
        App.setMode("quiz");
        if (App.startBlank) App.startBlank(bl); else App.wantBlank = bl; // js/blank.js가 아직 안 왔으면 오는 대로 연다
      } else {
        App.setMode("explore"); App.showInfo(qs, true);
      }
      history.replaceState(null, "", location.pathname + location.search);
      say("처음이라면 오른쪽 위 <b>?</b> 버튼으로 사용 안내를 볼 수 있어요.", 4500);
    };
    App.ready ? go() : document.addEventListener("app:ready", go, { once: true });
    return;
  }
  if (!App.sharedScene) return;
  function apply() {
    const v = hp.get("v").split(",").map(Number);
    if (hp.has("l")) {
      const on = hp.get("l").split(",");
      KEYS.forEach(k => App.setLayer(k, on.includes(k)));
    }
    const b = hp.get("b");
    if (["map", "vmap", "sat", "relief"].includes(b)) App.setBase(b);
    const x = parseFloat(hp.get("x"));
    if (x >= 1 && x <= 3.5) App.setExaggeration(x);
    if (hp.get("c") && App.setClimateVar) App.setClimateVar(hp.get("c"));
    const cf = $("climateFold");
    if (App.layerOn.climate && cf) { cf.open = true; if (App.revealFold) App.revealFold(cf); } // 색의 뜻(눈금)이 바로 보이게
    if (v.length >= 3 && v.every(n => isFinite(n)))
      map.jumpTo({ center: [v[0], v[1]], zoom: v[2], pitch: v[3] || 0, bearing: v[4] || 0 });
    const s = hp.get("s");
    if (s && App.index[s]) App.showInfo(s, false);
    history.replaceState(null, "", location.pathname + location.search);
    say("<b>공유받은 장면이에요.</b> 처음이라면 오른쪽 위 <b>?</b> 버튼으로 사용 안내를 볼 수 있어요.", 5000);
  }
  App.ready ? apply() : document.addEventListener("app:ready", apply, { once: true });
})();
