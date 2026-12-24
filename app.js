// 앱(PWA) 공통: 앱 설치 준비, 같은 화면이 다른 창에 이미 열려 있으면 알려 주기
(() => {
  // jachae.pages.dev 는 자체점검·배치만 있는 별도 앱
  if (/(^|\.)jachae\.pages\.dev$/.test(location.hostname)) {   // (toorang2.pages.dev 등 다른 주소는 모든 페이지가 있는 기본 홈페이지)
    const l = document.querySelector('link[rel="manifest"]'); if (l) l.href = "manifest-jachae.webmanifest";
    document.title = "자체점검 업무";   // jachae.pages.dev 홈페이지·앱 창 이름
  }
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));

  // 작업표시줄 아이콘의 바로가기(배치·달력 등)로 열면, 이미 열린 앱 창이 그 화면으로 바뀝니다
  if ("launchQueue" in window) {
    // 링크·즐겨찾기·바로가기로 다른 화면을 열면, 이미 열린 앱 창이 앞으로 오면서 그 화면으로 바뀝니다
    launchQueue.setConsumer(p => {
      if (!p.targetURL) return;
      const u = new URL(p.targetURL);
      if (u.origin !== location.origin) return;
      u.searchParams.delete("from");
      const norm = x => x.replace(/\/index\.html$/, "/");
      if (norm(u.pathname) !== norm(location.pathname) || (u.search && u.search !== location.search)) location.href = u.pathname + u.search + u.hash;
    });
  }
  if (new URLSearchParams(location.search).get("from") === "shortcut") history.replaceState(null, "", location.pathname + location.hash);

  // ---- 앱이 설치돼 있으면 인터넷 창 대신 앱으로 열기 ----
  const PROTO = /(^|\.)jachae\.pages\.dev$/.test(location.hostname) ? "web+jachae" : "web+selfcheck";
  const PAGES = ["", "index.html", "batch.html", "calendar.html", "form.html", "postpone.html", "sms.html", "convert.html", "memo.html"];
  const inApp = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches;
  // (앱 쪽) web+selfcheck:/batch.html 로 열리면 그 화면으로. 알려진 화면 이름만 받습니다.
  const opened = new URLSearchParams(location.search).get("open");
  if (opened != null) {
    let to = "";
    try { const m = decodeURIComponent(opened).match(/^web\+(?:selfcheck|jachae):\/*([\w.-]*)$/i); if (m && PAGES.includes(m[1])) to = m[1]; } catch {}
    const here = location.pathname.split("/").pop();
    if (to !== here && !(to === "" && here === "index.html")) location.replace("./" + to);
    else history.replaceState(null, "", location.pathname + location.hash);
  }
  // (인터넷 창 쪽) 같은 앱이 설치돼 있으면 앱으로 엽니다. 이 탭에서 한 번만 시도.
  if (!inApp() && opened == null && "getInstalledRelatedApps" in navigator) {
    navigator.getInstalledRelatedApps().then(apps => {
      if (!apps || !apps.length) return;
      let stay = false; try { stay = sessionStorage.getItem("app.stayInTab") === "1"; } catch {}
      const page = location.pathname.split("/").pop();
      const target = `${PROTO}:/${PAGES.includes(page) ? page : ""}`;
      const launch = () => { location.href = target; };
      const show = () => {
        const bar = document.createElement("div"); bar.setAttribute("role", "status");
        bar.style.cssText = "position:fixed;z-index:9999;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:calc(100% - 24px);display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;border-radius:10px;background:#31333f;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)";
        const t = document.createElement("span"); t.textContent = stay ? "이 홈페이지는 앱으로 설치되어 있습니다." : "설치된 앱으로 열었습니다. 이 탭은 닫아도 됩니다.";
        const mk = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.style.cssText = "font:inherit;padding:4px 10px;border-radius:6px;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer"; b.onclick = fn; return b; };
        const again = mk("앱으로 열기", () => { try { sessionStorage.removeItem("app.stayInTab"); } catch {} launch(); });
        const here = mk("이 탭에서 계속", () => { try { sessionStorage.setItem("app.stayInTab", "1"); } catch {} bar.remove(); });
        bar.append(t, again, here); document.body.append(bar);
      };
      if (!stay) {
        // 앱 창이 뜨면 이 창이 포커스를 잃음 → 그때 이 탭을 닫아 봅니다 (바깥 링크·바로가기로 연 탭만 닫힘)
        let left = false; const onBlur = () => { left = true; };
        addEventListener("blur", onBlur, { once: true });
        launch();
        setTimeout(() => { removeEventListener("blur", onBlur); if (left || document.visibilityState === "hidden") { try { window.close(); } catch {} } }, 1500);
      }
      document.body ? show() : addEventListener("DOMContentLoaded", show);
    }).catch(() => {});
  }

  // ---- "앱으로 설치" 버튼: 설치할 수 있는 브라우저(크롬·엣지)이고 아직 설치 안 했을 때만 보임 ----
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const HIDE = "app.install.hidden";
  let promptEv = null, btnBox = null;
  const hidden = () => { try { return Date.now() < +(localStorage.getItem(HIDE) || 0); } catch { return false; } };
  const removeBtn = () => { if (btnBox) { btnBox.remove(); btnBox = null; } if (ask && ask.open) ask.close(); };
  const ASKED = "app.install.asked", todayKST = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let ask = null;
  async function install() {
    if (!promptEv) return removeBtn();
    const ev = promptEv; promptEv = null;
    try { ev.prompt(); const r = await ev.userChoice; if (r && r.outcome === "accepted") removeBtn(); } catch { removeBtn(); }
  }
  // "앱으로 설치하겠습니까?" 창: 하루에 한 번만
  function askOnce() {
    let last = ""; try { last = localStorage.getItem(ASKED) || ""; } catch {}
    if (last === todayKST()) return;
    try { localStorage.setItem(ASKED, todayKST()); } catch {}
    ask = document.createElement("dialog");
    ask.setAttribute("aria-labelledby", "appAskT");
    ask.style.cssText = "border:0;border-radius:14px;padding:22px 22px 18px;max-width:min(360px,calc(100% - 32px));box-shadow:0 10px 40px rgba(0,0,0,.3);font:15px/1.5 system-ui,sans-serif;color:#1f2024;background:#fff";
    ask.innerHTML = '<div style="display:flex;gap:12px;align-items:center"><img src="app/icon-192.png" alt="" width="48" height="48" style="border-radius:10px"><b id="appAskT" style="font-size:17px">' + (/(^|\.)jachae\.pages\.dev$/.test(location.hostname) ? "'자체점검 업무' 앱으로 설치하겠습니까?" : "앱으로 설치하겠습니까?") + '</b></div>'
      + '<p style="margin:12px 0 16px;color:#55575f">설치하면 인터넷 창이 아닌 별도 프로그램 창으로 열리고, 작업표시줄 아이콘으로 바로 열 수 있습니다.</p>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-a="later" style="font:inherit;padding:8px 14px;border-radius:9px;border:1px solid #c9cad1;background:#fff;color:#1f2024;cursor:pointer">나중에</button>'
      + '<button type="button" data-a="go" style="font:inherit;font-weight:700;padding:8px 16px;border-radius:9px;border:0;background:#e8343e;color:#fff;cursor:pointer">설치</button></div>';
    ask.addEventListener("click", e => { const a = e.target.closest("button")?.dataset.a; if (a === "later") ask.close(); if (a === "go") { ask.close(); install(); } });
    document.body.append(ask); ask.showModal(); ask.querySelector('[data-a="go"]').focus();
  }
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); promptEv = e;                       // 브라우저 기본 안내 대신 우리 버튼으로
    if (standalone() || btnBox || ask) return;
    const show = () => {
      askOnce();
      if (hidden()) return;
      btnBox = document.createElement("div");
      btnBox.style.cssText = "position:fixed;z-index:9998;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:2px;padding:4px;border-radius:12px;background:#e8343e;box-shadow:0 3px 12px rgba(0,0,0,.25);font:600 14px/1.2 system-ui,sans-serif";
      const go = document.createElement("button"); go.type = "button"; go.textContent = "📥 앱으로 설치";
      go.title = "이 홈페이지를 프로그램처럼 따로 창으로 쓰기";
      go.style.cssText = "font:inherit;color:#fff;background:transparent;border:0;padding:8px 12px;cursor:pointer;border-radius:9px";
      const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "일주일 동안 숨기기"); x.title = "일주일 동안 숨기기";
      x.style.cssText = "font:700 18px/1 system-ui,sans-serif;color:#fff;background:transparent;border:0;padding:6px 9px;cursor:pointer;border-radius:9px";
      go.onclick = install;
      x.onclick = () => { try { localStorage.setItem(HIDE, String(Date.now() + 7 * 864e5)); } catch {} removeBtn(); };
      btnBox.append(go, x); document.body.append(btnBox);
    };
    document.body ? show() : addEventListener("DOMContentLoaded", show);
  });
  addEventListener("appinstalled", () => { promptEv = null; removeBtn(); });

  // 같은 화면이 다른 창(탭)에 열려 있는지 확인
  if (!("BroadcastChannel" in window)) return;
  const ch = new BroadcastChannel("site-windows"), me = Math.random().toString(36).slice(2), path = location.pathname.replace(/index\.html$/, "") + (location.pathname.endsWith("viewer.html") ? location.search : "");   // 문서 보기 창은 파일마다 따로
  let shown = false; const kind = inApp() ? "app" : "tab";
  ch.onmessage = e => {
    const d = e.data || {};
    if (d.path !== path || d.id === me || d.k !== kind) return;               // 앱 창과 인터넷 탭은 서로 따로 셈
    if (d.t === "hello") ch.postMessage({ t: "here", path, id: me, k: kind });           // 나중에 연 창에 "여기 있어요"
    else if (d.t === "here") warn();
    else if (d.t === "focus") { try { window.focus(); } catch {} }
  };
  ch.postMessage({ t: "hello", path, id: me, k: kind });

  function warn() {
    if (shown) return; shown = true;
    const bar = document.createElement("div");
    bar.setAttribute("role", "alert");
    bar.style.cssText = "position:fixed;z-index:9999;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:calc(100% - 24px);display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;border-radius:10px;background:#31333f;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)";
    const t = document.createElement("span"); t.textContent = "이 화면은 이미 다른 창에 열려 있습니다.";
    const mk = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.style.cssText = "font:inherit;padding:4px 10px;border-radius:6px;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer"; b.onclick = fn; return b; };
    const close = mk("이 창 닫기", () => { ch.postMessage({ t: "focus", path, id: me, k: kind }); window.close(); setTimeout(() => { t.textContent = "이 창은 직접 닫아 주세요 (Ctrl+W)."; }, 300); });
    const keep = mk("이 창도 쓰기", () => bar.remove());
    bar.append(t, close, keep); document.body.append(bar);
  }
})();
