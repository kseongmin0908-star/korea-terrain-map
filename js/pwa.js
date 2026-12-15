// 앱처럼 설치: 서비스 워커 등록과 설치 버튼
(function () {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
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
