const FP = "https://fpsm.kfma.kr/fire/batch/";
const LOGIN = "https://www.kfma.kr/user/login/?redirectUrl=" + encodeURIComponent("https://fpsm.kfma.kr/fire/batch/");   // 홈은 공지 팝업이 5개 떠서 쓰지 않음
const sleep = ms => new Promise(r => setTimeout(r, ms));
let active = null;        // 지금 진행 중인 요청의 연결
let workTabId = null;     // 협회 조회에 쓰는 탭
let sawLogin = false;     // 협회 화면이 "로그인됨"이라고 알려 준 적이 있는지

chrome.runtime.onMessage.addListener(msg => {
  if (!msg) return;
  if (msg.type === "progress" && active) { lastBeat = Date.now(); active.postMessage({ type: "progress", text: String(msg.text).slice(0, 200) }); }
  if (msg.type === "hello" && msg.loggedIn) sawLogin = true;      // 사용자가 직접 협회 화면을 열어 로그인한 경우
});

// 작업하는 동안 협회 사이트가 띄우는 공지 팝업 창/탭을 닫습니다 (홈 공지는 window.open 으로 5개 정도 뜸)
const isKfma = u => /^https:\/\/(www|fpsm)\.kfma\.kr\//.test(u || "");
async function closeIfPopup(t) {
  if (workTabId === null || t.id === workTabId) return;
  let popup = t.openerTabId === workTabId;
  if (!popup) {
    try { const w = await chrome.windows.get(t.windowId); popup = w.type === "popup" && (isKfma(t.pendingUrl) || isKfma(t.url)); } catch (e) {}
  }
  if (!popup) return;
  try { await chrome.tabs.remove(t.id); } catch (e) {}
  try { await chrome.tabs.update(workTabId, { active: true }); } catch (e) {}
}
chrome.tabs.onCreated.addListener(t => { setTimeout(() => closeIfPopup(t), 300); });
chrome.tabs.onUpdated.addListener((id, info, t) => {      // 주소가 늦게 정해지는 팝업 창도 확인
  if (info.url && workTabId !== null && id !== workTabId && isKfma(info.url)) closeIfPopup(t);
});

let lastBeat = 0;

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "kfma") return;
  port.onMessage.addListener(async msg => {
    if (!msg || msg.cmd !== "fetch") return;
    if (active) { port.postMessage({ type: "error", message: "이미 가져오는 중입니다. 잠시 뒤 다시 눌러 주세요." }); return; }
    active = port;
    sawLogin = false;
    let keep = false;
    const origin = port.sender && port.sender.tab ? port.sender.tab : null;
    const beat = setInterval(() => {      // 한참 아무 소식이 없으면 알림창(팝업)을 의심
      // Edge는 확장프로그램 백그라운드가 30초 동안 아무 일도 하지 않으면 꺼 버려 연결이 끊김.
      // 가져오는 동안에는 20초마다 가벼운 확인을 해서 끝날 때까지 꺼지지 않게 함
      chrome.runtime.getPlatformInfo().catch(() => {});
      if (lastBeat && Date.now() - lastBeat > 90000) {
        lastBeat = Date.now();
        try { port.postMessage({ type: "progress", text: "진행이 멈춘 것 같습니다. 협회 탭에 알림창이 떠 있으면 닫아 주세요." }); } catch (e) {}
      }
    }, 20000);
    try {
      port.postMessage({ type: "progress", text: "협회 시스템을 여는 중…" });
      lastBeat = Date.now();
      const tab = await chrome.tabs.create({ url: FP, active: true });   // 숨은 탭에서는 목록이 다 그려지지 않아 앞에서 실행
      try { await chrome.windows.update(tab.windowId, { focused: true }); } catch (e) {}   // 창이 뒤에 있어도 화면이 그려지도록 앞으로
      workTabId = tab.id;
      await settle(workTabId);
      let res = await run(workTabId, msg, port);
      if (res.status === "login") {                                     // 로그인 전이면 로그인 창을 띄우고 기다림
        await showLogin(workTabId);
        port.postMessage({ type: "progress", text: "협회 로그인을 기다리는 중… 열린 협회 창에서 로그인해 주세요." });
        const ok = await waitForLogin(workTabId, port);
        if (!ok) { keep = true; port.postMessage({ type: "login" }); return; }
        port.postMessage({ type: "progress", text: "로그인을 확인했습니다. 조회를 시작합니다…" });
        await chrome.tabs.update(workTabId, { url: FP, active: true });
        await settle(workTabId);
        res = await run(workTabId, msg, port);
        if (res.status === "login") { keep = true; port.postMessage({ type: "login" }); return; }
      }
      if (res.status !== "ok") throw new Error(res.message || "가져오지 못했습니다.");
      port.postMessage({ type: "done", payload: res.payload });
    } catch (e) {
      try { port.postMessage({ type: "error", message: String((e && e.message) || e) }); } catch (x) {}
    } finally {
      clearInterval(beat);
      active = null;
      const id = workTabId;
      workTabId = null;
      if (id !== null && !keep) {
        chrome.tabs.remove(id).catch(() => {});
        if (origin) chrome.tabs.update(origin.id, { active: true }).catch(() => {});   // 원래 보던 탭으로 돌아감
      }
    }
  });
  port.onDisconnect.addListener(() => { if (active === port) active = null; });
});

// 탭이 다 열릴 때까지 기다림
async function settle(tabId) {
  for (let k = 0; k < 120; k++) {
    let cur = null;
    try { cur = await chrome.tabs.get(tabId); } catch (e) { throw new Error("협회 창이 닫혀 중단했습니다."); }
    if (cur.status === "complete" && cur.url && cur.url !== "about:blank") return cur;
    await sleep(300);
  }
  throw new Error("협회 화면이 열리지 않았습니다. 잠시 뒤 다시 눌러 주세요.");
}

// 협회 화면에 조회를 맡김. 로그인 전이면 {status:"login"}
async function run(tabId, msg, port) {
  const cur = await chrome.tabs.get(tabId);
  if (!cur.url || !cur.url.startsWith("https://fpsm.kfma.kr/")) return { status: "login" };   // 로그인 화면으로 넘어간 경우
  let ready = false;
  for (let k = 0; k < 20 && !ready; k++) {
    try { ready = !!(await ask(tabId, { cmd: "ping" }, 3000)); } catch (e) { await sleep(500); }
  }
  if (!ready) throw new Error("협회 화면을 읽지 못했습니다. 협회 탭에 알림창(팝업)이 떠 있으면 닫고 다시 눌러 주세요.");
  lastBeat = Date.now();
  const res = await chrome.tabs.sendMessage(tabId, { cmd: "scrape", from: msg.from, to: msg.to, days: msg.days, every: !!msg.every, roads: msg.roads === true, gu: typeof msg.gu === "string" ? msg.gu.slice(0, 10) : "" });
  if (!res) throw new Error("협회 화면에서 응답이 없습니다.");
  return res;
}

// 응답이 없으면(알림창 등으로 화면이 멈추면) 기다리지 않고 넘어감
function ask(tabId, message, ms) {
  return Promise.race([
    chrome.tabs.sendMessage(tabId, message),
    new Promise((_, bad) => setTimeout(() => bad(new Error("timeout")), ms))
  ]);
}

// 로그인 화면을 앞으로 띄움
async function showLogin(tabId) {
  try {
    const cur = await chrome.tabs.get(tabId);
    if (!cur.url || cur.url.startsWith(FP)) await chrome.tabs.update(tabId, { url: LOGIN });
    await chrome.tabs.update(tabId, { active: true });
    const t = await chrome.tabs.get(tabId);
    if (t && t.windowId !== undefined) await chrome.windows.update(t.windowId, { focused: true });
  } catch (e) {}
}

// 로그인이 끝날 때까지 기다림 (최대 10분). 창을 닫으면 중단
async function waitForLogin(tabId, port) {
  for (let k = 0; k < 300; k++) {
    await sleep(2000);
    try { await chrome.tabs.get(tabId); } catch (e) { throw new Error("협회 창이 닫혀 중단했습니다."); }
    if (sawLogin || await loggedIn()) return true;
    if (k % 15 === 14) {
      lastBeat = Date.now();
      port.postMessage({ type: "progress", text: `협회 로그인을 기다리는 중… (${Math.round((k + 1) * 2 / 60)}분 경과) 열린 협회 창에서 로그인해 주세요.` });
    }
  }
  return false;
}

// 조회 화면을 읽어(가져오기만 함) 로그인 상태인지 확인
async function loggedIn() {
  try {
    const r = await fetch(FP, { credentials: "include", cache: "no-store" });
    if (!r.ok || !r.url.startsWith("https://fpsm.kfma.kr/")) return false;
    return /로그인하셨습니다/.test(await r.text());
  } catch (e) { return false; }
}
