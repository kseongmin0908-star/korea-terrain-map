// 게시판(틀린 곳 알려 주기): GitHub 이슈 가운데 '오류신고' 라벨이 붙은 글을 읽어 보여 준다. 글쓰기는 GitHub 신고 양식으로 한다.
// 학생이 보는 사이트라 아무나 쓴 제목을 바로 싣지 않는다: 확인 중인 글은 개수만 보이고, 만든 사람이 고치고 '완료'로 닫은 글만 제목을 보인다.
// '반영 안 함(not planned)'이나 '중복'으로 닫은 글(장난 글, 확인해 보니 틀리지 않은 신고)은 세지도 않는다.
// 읽을 주소(data-api)와 GitHub 목록 주소(data-list)는 설명 페이지를 만들 때 js/data/accuracy.js 의 GEO.feedback 으로 채운다.
(function () {
  const box = document.getElementById("board");
  if (!box) return;
  const API = box.dataset.api, LIST = box.dataset.list;
  // 로그인 없이 읽으면 한 곳(IP)에서 1시간에 60번까지라, 받은 목록을 이 브라우저에 1분 동안 다시 쓰고, 못 받을 때는 지난 목록이라도 보여 준다
  const KEY = "board:" + API, FRESH = KEY + ":fresh", TTL = 60 * 1000;
  const st = (kind, fn) => { try { return fn(kind === "s" ? window.sessionStorage : window.localStorage); } catch (e) { return null; } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const link = (text, href) => { const a = el("a", "", text); a.href = href; return a; };
  const day = s => { const d = new Date(s); return !s || isNaN(d) ? "" : d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" }); };
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "방금" : m < 60 ? m + "분 전에" : m < 1440 ? Math.round(m / 60) + "시간 전에" : day(new Date(t).toISOString()) + "에"; };
  function show(nodes) { box.textContent = ""; nodes.forEach(n => box.append(n)); box.setAttribute("aria-busy", "false"); }

  function render(data, note) {
    const items = (data.items || []).filter(x => x && !x.pull_request && /^https:\/\/github\.com\//.test(x.html_url || ""));
    const open = items.filter(x => x.state === "open");
    const done = items.filter(x => x.state === "closed" && x.state_reason !== "not_planned" && x.state_reason !== "duplicate")
      .sort((a, b) => String(b.closed_at || "").localeCompare(String(a.closed_at || "")));
    const out = [];
    if (note) out.push(el("p", "board-note", note));
    if (open.length) {
      const p = el("p", "board-pending");
      p.append("확인 중인 글 ", el("b", "", open.length + (data.more ? "개 이상" : "개")), " · ", link("GitHub에서 보기", LIST));
      out.push(p);
    }
    if (done.length) {
      const ol = el("ol", "board-list");
      for (const x of done) {
        const li = el("li"), when = day(x.closed_at || x.created_at);
        li.append(el("span", "board-state is-done", "처리됨"), link(String(x.title || "").replace(/^\s*\[틀린 곳\]\s*/, "") || "(제목 없음)", x.html_url),
          el("span", "board-meta", [when && when + " 처리", x.comments ? "댓글 " + x.comments : ""].filter(Boolean).join(" · ")));
        ol.append(li);
      }
      out.push(ol);
    } else if (open.length) out.push(el("p", "board-msg", "아직 고친 글은 없어요."));
    else out.push(el("p", "board-msg", items.length || data.more ? "지금 보여 줄 글이 없어요." : "아직 올라온 글이 없어요. 틀린 곳을 발견하면 첫 글을 남겨 주세요."));
    if (data.more) { const p = el("p", "board-note", "최근 글 100개까지만 셌어요. "); p.append(link("GitHub에서 전체 보기", LIST)); out.push(p); }
    show(out);
  }

  function fail(err, cached) {
    const limited = err && (err.status === 403 || err.status === 429) && (err.left === "0" || err.retry > 0);
    let msg = "글 목록을 불러오지 못했어요. 인터넷 연결을 확인하거나 잠시 뒤에 다시 열어 주세요.";
    if (limited) {
      const at = err.retry > 0 ? new Date(Date.now() + err.retry * 1000) : err.reset > 0 ? new Date(err.reset * 1000) : null;
      msg = "GitHub에서 목록을 읽는 횟수 한도(한 곳에서 1시간에 60번)에 걸렸어요. " +
        (at ? at.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }) + "쯤 " : "잠시 뒤에 ") + "다시 열어 주세요.";
    }
    if (cached) { render(cached, msg + " 아래는 " + ago(cached.t) + " 받아 둔 목록이에요."); return; }
    const p = el("p", "board-msg", msg + " ");
    p.append(link("GitHub에서 글 목록 보기", LIST));
    show([p]);
  }

  function load() {
    let cached = null;
    try { cached = JSON.parse(st("l", s => s.getItem(KEY)) || "null"); } catch (e) { cached = null; }
    if (!(cached && Array.isArray(cached.items) && typeof cached.t === "number")) cached = null;
    const fresh = st("s", s => s.getItem(FRESH)) === "1";
    if (fresh) st("s", s => s.removeItem(FRESH));
    if (!fresh && cached && Date.now() - cached.t < TTL) { render(cached); return; }
    box.setAttribute("aria-busy", "true");
    fetch(API, fresh ? { cache: "no-cache" } : {})
      .then(r => {
        if (!r.ok) {
          const e = new Error("HTTP " + r.status);
          e.status = r.status; e.left = r.headers.get("x-ratelimit-remaining");
          e.reset = Number(r.headers.get("x-ratelimit-reset")) || 0; e.retry = Number(r.headers.get("retry-after")) || 0;
          throw e;
        }
        return r.json().then(list => {
          if (!Array.isArray(list)) throw new Error("목록이 아님");
          const data = { t: Date.now(), more: /rel="next"/.test(r.headers.get("link") || ""),
            items: list.map(x => ({ title: x.title, html_url: x.html_url, state: x.state, state_reason: x.state_reason, created_at: x.created_at, closed_at: x.closed_at, comments: x.comments, pull_request: !!x.pull_request })) };
          st("l", s => s.setItem(KEY, JSON.stringify(data)));
          render(data);
        });
      })
      .catch(e => fail(e, cached));
  }

  // 글쓰기(GitHub 신고 양식)로 갔다가 돌아오면 저장해 둔 목록 대신 새로 읽는다
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest('a[href*="/issues/new"]')) st("s", s => s.setItem(FRESH, "1")); });
  // 뒤로 가기로 돌아와 예전 화면이 그대로 되살아난 경우에도 다시 읽는다
  window.addEventListener("pageshow", e => { if (e.persisted) load(); });
  load();
})();
