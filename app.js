// 앱(PWA) 공통: 앱 설치 준비, 같은 화면이 다른 창에 이미 열려 있으면 알려 주기
(() => {
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));

  // 작업표시줄 아이콘의 바로가기(배치·달력 등)로 열면, 이미 열린 앱 창이 그 화면으로 바뀝니다
  if ("launchQueue" in window) {
    launchQueue.setConsumer(p => {
      if (!p.targetURL) return;
      const u = new URL(p.targetURL);
      if (u.searchParams.get("from") === "shortcut" && u.pathname !== location.pathname) location.href = u.pathname;
    });
  }
  if (new URLSearchParams(location.search).get("from") === "shortcut") history.replaceState(null, "", location.pathname + location.hash);

  // 같은 화면이 다른 창(탭)에 열려 있는지 확인
  if (!("BroadcastChannel" in window)) return;
  const ch = new BroadcastChannel("site-windows"), me = Math.random().toString(36).slice(2), path = location.pathname.replace(/index\.html$/, "") + (location.pathname.endsWith("viewer.html") ? location.search : "");   // 문서 보기 창은 파일마다 따로
  let shown = false;
  ch.onmessage = e => {
    const d = e.data || {};
    if (d.path !== path || d.id === me) return;
    if (d.t === "hello") ch.postMessage({ t: "here", path, id: me });           // 나중에 연 창에 "여기 있어요"
    else if (d.t === "here") warn();
    else if (d.t === "focus") { try { window.focus(); } catch {} }
  };
  ch.postMessage({ t: "hello", path, id: me });

  function warn() {
    if (shown) return; shown = true;
    const bar = document.createElement("div");
    bar.setAttribute("role", "alert");
    bar.style.cssText = "position:fixed;z-index:9999;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:calc(100% - 24px);display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;border-radius:10px;background:#31333f;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)";
    const t = document.createElement("span"); t.textContent = "이 화면은 이미 다른 창에 열려 있습니다.";
    const mk = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.style.cssText = "font:inherit;padding:4px 10px;border-radius:6px;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer"; b.onclick = fn; return b; };
    const close = mk("이 창 닫기", () => { ch.postMessage({ t: "focus", path, id: me }); window.close(); setTimeout(() => { t.textContent = "이 창은 직접 닫아 주세요 (Ctrl+W)."; }, 300); });
    const keep = mk("이 창도 쓰기", () => bar.remove());
    bar.append(t, close, keep); document.body.append(bar);
  }
})();
