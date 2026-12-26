// 자료 출처·정확도·기준 시점 안내 창
(function () {
  const G = window.GEO;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CLS = { "공식 자료": "official", "문헌값": "literature", "근사": "approx", "참고용": "reference", "공개 자료": "official" };
  const ov = document.createElement("div");
  ov.className = "src-ov hidden";
  ov.innerHTML = `<div class="src-box" role="dialog" aria-modal="true" aria-labelledby="srcTitle">
    <button type="button" class="src-x" aria-label="닫기">×</button>
    <h2 id="srcTitle">자료 출처 · 정확도 · 기준 시점</h2>
    <p>이 사이트는 <b>정확도</b>를 가장 중요하게 여깁니다. 모든 설명 카드 아래에 그 자료가 얼마나 정확한지 적어 두었고, 바뀔 수 있는 자료에는 언제 기준인지도 적었습니다. 자료는 <b>${esc(G.checkedAt)}</b>에 마지막으로 점검했습니다.</p>
    <div class="src-levels">${Object.entries(G.accLevels).map(([k, v]) => `<div><span class="acc-badge acc-${k}">${esc(v.name)}</span> ${esc(v.desc)}</div>`).join("")}<div><span class="acc-badge acc-official">공개 자료</span> 누구나 볼 수 있게 공개된 지도 자료를 썼습니다. 얼마나 자세한지, 언제 것인지는 곳마다 다릅니다.</div></div>
    <div class="src-scroll"><table class="src-table"><thead><tr><th>자료</th><th>출처</th><th>정확도</th><th>얼마나 자주 바뀌나</th><th>참고</th></tr></thead><tbody>
    ${G.datasets.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${G.datasetUrl && G.datasetUrl(r) ? `<a href="${esc(G.datasetUrl(r))}" target="_blank" rel="noopener">${esc(r[1])}</a>` : esc(r[1])}</td><td><span class="acc-badge acc-${CLS[r[2]] || "approx"}">${esc(r[2])}</span></td><td>${esc(r[3])}</td><td>${esc(r[4])}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="src-foot">잘 바뀌는 자료(행정 구역·국립공원·바다 경계·기후 평년값)는 바뀌면 고칩니다. 산·강의 모양처럼 거의 바뀌지 않는 자료는 기준 시점을 따로 적지 않았습니다. 틀린 곳을 발견하면 <a href="learn/board.html">게시판</a>에 알려 주세요.</p>${G.feedback ? `
    <p class="src-foot src-maker">만든 사람: ${esc(G.feedback.author)}</p>` : ""}
  </div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector(".src-box"), xBtn = ov.querySelector(".src-x");
  const isOpen = () => !ov.classList.contains("hidden");
  let back = null; // 창을 열기 전에 포커스가 있던 곳(닫으면 그리로 돌려준다)
  function open() {
    if (isOpen()) return;
    back = document.activeElement;
    ov.classList.remove("hidden");
    xBtn.focus();
  }
  function close() {
    if (!isOpen()) return;
    ov.classList.add("hidden");
    if (back && back !== document.body && back.isConnected) back.focus({ preventScroll: true });
    back = null;
  }
  xBtn.onclick = close;
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  document.addEventListener("keydown", e => {
    if (!isOpen()) return;
    if (e.key === "Escape") { close(); return; }
    if (e.key !== "Tab") return;
    // 창이 열려 있는 동안 Tab은 창 안에서만 돈다
    const f = [...box.querySelectorAll("a[href], button")].filter(el => el.getClientRects().length);
    if (!f.length) return;
    const a = document.activeElement, inside = box.contains(a), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !inside)) { e.preventDefault(); first.focus(); }
  });
  document.addEventListener("click", e => { if (e.target.closest("[data-open-sources]")) open(); });
  window.App.showSources = open;
})();
