// 효과음: 음원 파일 없이 Web Audio로 짧게 합성한다. 위쪽 🔊 버튼으로 끄고 켜며, 설정은 이 기기에 저장된다.
//  click  버튼 누름(톡)          toggle 레이어 켜기/끄기(딸깍, 켤 때 올라가고 끌 때 내려감)
//  page   탭·투어 단계 넘김(촤락)  snap   지도에서 대상 고르기(착)
//  ding   정답(띠링)              wrong  오답(뚱, 부드럽게)
//  fanfare 투어·퀴즈 마침(띠리링)  pop    효과음 다시 켬
(function () {
  const App = (window.App = window.App || {});
  const KEY = "sfx";
  let on = localStorage.getItem(KEY) !== "off";
  let ctx = null, master = null, noiseBuf = null;
  let lastGesture = 0, lastPlay = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // 부드럽게 올라갔다 사라지는 음량 곡선
  function env(g, t, a, v, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(f, t, d, o = {}) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), a = o.a || 0.004;
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    env(g, t, a, o.v || 0.12, d);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + a + d + 0.05);
  }
  function noise(t, d, o = {}) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.a || 0.003;
    src.buffer = noiseBuf;
    f.type = o.type || "bandpass";
    f.frequency.setValueAtTime(o.f || 2000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d);
    f.Q.value = o.q || 0.8;
    env(g, t, a, o.v || 0.1, d);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 0.4);
    src.stop(t + a + d + 0.05);
  }
  // 종소리: 기본음 + 살짝 어긋난 배음
  function bell(f, t, d, v) {
    tone(f, t, d, { v, a: 0.003 });
    tone(f * 2.01, t, d * 0.6, { v: v * 0.25, a: 0.003 });
  }

  const SOUNDS = {
    click(t) {
      tone(1900, t, 0.035, { v: 0.06 });
      noise(t, 0.012, { type: "highpass", f: 5000, v: 0.035 });
    },
    toggle(t, isOn) {
      if (isOn) tone(880, t, 0.06, { to: 1320, v: 0.08 });
      else tone(1100, t, 0.06, { to: 700, v: 0.07 });
      noise(t, 0.01, { type: "highpass", f: 4500, v: 0.03 });
    },
    page(t) {
      noise(t, 0.17, { f: 700, to: 3200, q: 0.7, v: 0.09, a: 0.02 });
      noise(t + 0.03, 0.05, { type: "highpass", f: 3000, v: 0.03 });
    },
    snap(t) {
      noise(t, 0.03, { type: "highpass", f: 2500, v: 0.14 });
      tone(1500, t, 0.045, { to: 750, type: "triangle", v: 0.06 });
    },
    ding(t) {
      bell(1318.5, t, 0.42, 0.11);
      bell(1975.5, t + 0.085, 0.5, 0.1);
    },
    wrong(t) {
      tone(392, t, 0.15, { to: 262, type: "triangle", v: 0.09 });
      tone(330, t + 0.12, 0.22, { to: 196, type: "triangle", v: 0.08 });
    },
    fanfare(t) {
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, t + i * 0.075, i === 3 ? 0.7 : 0.25, 0.09));
    },
    pop(t) {
      tone(520, t, 0.07, { to: 780, v: 0.09 });
    },
  };
  // 다른 효과음이 막 났으면 겹치지 않게 건너뛰는 가벼운 소리들
  const QUIET_GAP = { click: 90, toggle: 60, snap: 160 };

  function play(name, arg) {
    if (!on || !SOUNDS[name]) return;
    const now = performance.now();
    if (QUIET_GAP[name] && now - lastPlay < QUIET_GAP[name]) return;
    if (!ensure()) return;
    lastPlay = now;
    if (window.__sfxLog) window.__sfxLog.push(name); // 점검용 기록(평소에는 꺼져 있음)
    try { SOUNDS[name](ctx.currentTime + 0.005, arg); } catch (e) { /* 소리는 학습에 꼭 필요하지 않으므로 무시 */ }
  }
  App.sfx = play;

  // 브라우저는 사용자가 누른 뒤에만 소리를 낼 수 있다
  document.addEventListener("pointerdown", () => { lastGesture = performance.now(); if (on) ensure(); }, true);
  document.addEventListener("keydown", () => { lastGesture = performance.now(); }, true);

  // 다음·이전으로 넘기는 버튼: 원래 동작보다 먼저 상태를 읽는다(마지막 단계면 마침 소리)
  document.addEventListener("click", e => {
    const b = e.target.closest("#tourNext, #tourPrev, #flNext, #flPrev, #quizNext, .mode-btn");
    if (!b || b.disabled) return;
    if (b.id === "tourNext" && b.textContent.trim() === "마치기") play("fanfare");
    else if (b.classList.contains("mode-btn") && b.classList.contains("active")) return;
    else play("page");
  }, true);

  // 그 밖의 버튼은 가볍게 '톡'
  document.addEventListener("click", e => {
    const b = e.target.closest("button, [role=button], .chip, summary, .search-list [data-id]");
    if (!b || b.disabled || b.id === "sfxBtn") return;
    play("click");
  });

  // 레이어 켜기·끄기
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.matches && t.matches("input[type=checkbox]")) play("toggle", t.checked);
  });

  // 지도·검색에서 대상을 고르면 '착' (투어처럼 저절로 열릴 때는 조용히)
  function wrapShowInfo() {
    const orig = App.showInfo;
    if (!orig || orig.__sfx) return;
    const w = function () {
      if (performance.now() - lastGesture < 600) play("snap");
      return orig.apply(this, arguments);
    };
    w.__sfx = true;
    App.showInfo = w;
  }
  window.addEventListener("load", () => setTimeout(wrapShowInfo, 0));
  document.addEventListener("app:ready", () => setTimeout(wrapShowInfo, 0));

  // 위쪽 소리 켜기/끄기 버튼
  function addButton() {
    const guide = document.getElementById("guideBtn");
    if (!guide || document.getElementById("sfxBtn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sfxBtn";
    btn.className = "guide-btn sfx-btn";
    // 화면 읽기 프로그램에는 이름을 '효과음'으로 고정하고 켜짐·꺼짐은 aria-pressed로 알린다(보이는 그림만 바뀜)
    btn.setAttribute("aria-label", "효과음");
    const upd = () => {
      btn.textContent = on ? "🔊" : "🔇";
      btn.title = on ? "효과음 끄기" : "효과음 켜기";
      btn.setAttribute("aria-pressed", String(on));
    };
    btn.onclick = () => {
      on = !on;
      localStorage.setItem(KEY, on ? "on" : "off");
      upd();
      if (on) play("pop");
    };
    upd();
    guide.before(btn);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", addButton) : addButton();
})();
