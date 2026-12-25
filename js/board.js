// 게시판(궁금한 점과 틀린 곳): 이 페이지는 패들렛(Padlet) 담벼락을 끼워 넣어 보여 준다.
// 지도 카드나 설명 페이지의 '틀린 곳 알려 주기'로 오면 주소 끝에 #q=항목 이름 이 붙어 온다.
// 패들렛 글쓰기 칸은 밖에서 채울 수 없어서, 그 이름을 보여 주고 '항목 이름 복사하기' 단추로 글 제목에 붙여 넣게 돕는다.
// 이름은 글자로만 넣는다(textContent): 주소에 무엇이 붙어 와도 HTML로 읽지 않는다.
(function () {
  const box = document.getElementById("board-q");
  if (!box) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function nameFromHash() {
    const m = /(?:^#|&)q=([^&]*)/.exec(location.hash || "");
    if (!m) return "";
    let q = "";
    try { q = decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (e) { return ""; }
    return q.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 아래 방법으로 */ }
    const t = el("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.top = "0"; t.style.opacity = "0";
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    t.remove();
    return ok;
  }

  function show() {
    const q = nameFromHash();
    box.textContent = "";
    if (!q) { box.hidden = true; return; }
    const p = el("p");
    p.append("‘", el("b", "", q), "’에 대한 글이면 글 제목에 이 항목 이름을 넣어 주세요.");
    const btn = el("button", "board-copy", "항목 이름 복사하기");
    btn.type = "button";
    const msg = el("span", "board-copy-msg");
    msg.setAttribute("aria-live", "polite");
    btn.addEventListener("click", async () => {
      const ok = await copy(q);
      msg.textContent = ok ? " 복사했어요. 글 제목 칸에 붙여 넣으세요." : ` 복사하지 못했어요. 글 제목 칸에 ‘${q}’라고 직접 적어 주세요.`;
    });
    box.append(p, btn, msg);
    box.hidden = false;
  }

  show();
  // 이 페이지 안의 #posts 링크를 눌러도 안내가 사라지지 않게, 새 이름(#q=)이 왔을 때만 다시 그린다
  window.addEventListener("hashchange", () => { if (/(?:^#|&)q=/.test(location.hash)) show(); });
})();
