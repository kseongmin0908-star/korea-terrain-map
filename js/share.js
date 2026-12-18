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

  App.shareScene = async function () {
    const url = sceneUrl();
    const name = App.currentInfo && App.index[App.currentInfo] ? App.index[App.currentInfo].item.name : "";
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: "한반도 지형 학습 지도", text: name ? `${name} 함께 봐요` : "이 장면 함께 봐요", url }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      say("<b>링크를 복사했어요.</b> 붙여 넣으면 지금 이 장면이 그대로 열려요.");
    } catch (e) {
      // 클립보드를 못 쓰면 직접 복사하도록 보여 준다
      say(`<b>아래 링크를 복사하세요</b><input class="toast-url" readonly value="${url.replace(/"/g, "&quot;")}">`, 9000);
      const inp = toast.querySelector("input");
      inp.focus(); inp.select();
    }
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
  window.addEventListener("hashchange", () => { if (/(^|[#&])(v|s|tour)=/.test(location.hash)) location.reload(); });

  // 주소에 장면이 담겨 있으면 그대로 연다
  const hp = new URLSearchParams(location.hash.slice(1));
  // 설명 페이지(learn/)에서 오는 짧은 주소: #s=<항목> 그 설명 카드 열기, #tour=<투어>&step=<n> 투어 n단계부터
  const tours = (window.GEO && window.GEO.tours) || [];
  const qs = hp.get("s"), qt = tours.find(t => t.id === hp.get("tour"));
  const quick = !hp.has("v") && (qt || (qs && App.index[qs]));
  App.sharedScene = hp.has("v") || !!quick; // 처음 온 사람 안내 창이 장면을 가리지 않게
  if (quick) {
    const go = () => {
      if (qt) {
        const n = Math.max(1, parseInt(hp.get("step"), 10) || 1);
        App.setMode("tour"); App.startTour(qt.id, Math.min(n, qt.steps.length) - 1);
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
    if (x >= 1 && x <= 3.5) {
      App.setExaggeration(x);
      $("exag").value = x; $("exagOut").textContent = x.toFixed(1) + "배";
    }
    if (hp.get("c") && App.setClimateVar) App.setClimateVar(hp.get("c"));
    if (v.length >= 3 && v.every(n => isFinite(n)))
      map.jumpTo({ center: [v[0], v[1]], zoom: v[2], pitch: v[3] || 0, bearing: v[4] || 0 });
    const s = hp.get("s");
    if (s && App.index[s]) App.showInfo(s, false);
    history.replaceState(null, "", location.pathname + location.search);
    say("<b>공유받은 장면이에요.</b> 처음이라면 오른쪽 위 <b>?</b> 버튼으로 사용 안내를 볼 수 있어요.", 5000);
  }
  App.ready ? apply() : document.addEventListener("app:ready", apply, { once: true });
})();
