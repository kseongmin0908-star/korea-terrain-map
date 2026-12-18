// 앱처럼 설치: 서비스 워커 등록과 설치 버튼
(function () {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  // 인터넷 연결 알림 띠(지도 위 #netNote): 연결이 끊기면 띄우고, 다시 연결되면 걷는다.
  // 바탕 지도·높이 타일을 계속 못 받으면 js/map.js가 App.netNote("tiles")를 부른다(한 번만 알림).
  const note = document.getElementById("netNote");
  const NOTE = {
    offline: "인터넷 연결이 끊겼어요. 이미 본 곳은 볼 수 있지만, 처음 보는 곳은 지도가 비어 보일 수 있어요.",
    back: "인터넷이 다시 연결됐어요. 지도에 빈 곳이 있으면 새로고침해 주세요.",
    tiles: "지도·높이 자료 일부를 받지 못했어요. 지도가 비거나 평평해 보이면 인터넷 연결을 확인하고 새로고침해 주세요."
  };
  let shown = "", tilesSaid = false, missed = false;
  function netNote(kind) {
    if (!note) return;
    if (kind === "tiles") {
      if (navigator.onLine === false) { missed = true; return; } // 끊긴 동안의 실패는 연결 알림으로 설명된다
      if (tilesSaid) return;
      tilesSaid = true;
    }
    shown = kind || "";
    if (!kind) {
      const refocus = note.contains(document.activeElement);
      note.innerHTML = "";
      if (refocus && window.App && window.App.map) window.App.map.getCanvas().focus({ preventScroll: true });
      return;
    }
    note.innerHTML = `<div class="net-note"><span>${NOTE[kind]}</span><button type="button" class="net-note-x" aria-label="알림 닫기">×</button></div>`;
    note.querySelector("button").onclick = () => netNote("");
  }
  if (window.App) window.App.netNote = netNote;
  window.addEventListener("offline", () => netNote("offline"));
  window.addEventListener("online", () => {
    if (missed) { missed = false; netNote("back"); }
    else if (shown === "offline") netNote("");
  });
  if (navigator.onLine === false) netNote("offline");

  const btn = document.getElementById("installBtn");
  let ev = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); ev = e; btn.classList.remove("hidden"); });
  btn.addEventListener("click", async () => {
    if (!ev) return;
    ev.prompt();
    await ev.userChoice.catch(() => {});
    ev = null; btn.classList.add("hidden");
  });
  window.addEventListener("appinstalled", () => btn.classList.add("hidden"));
})();
