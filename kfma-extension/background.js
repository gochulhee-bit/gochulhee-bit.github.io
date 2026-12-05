const FP = "https://fpsm.kfma.kr/fire/batch/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let active = null;      // 지금 진행 중인 요청의 연결

chrome.runtime.onMessage.addListener(msg => {
  if (msg && msg.type === "progress" && active) active.postMessage({ type: "progress", text: String(msg.text).slice(0, 200) });
});

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "kfma") return;
  port.onMessage.addListener(async msg => {
    if (!msg || msg.cmd !== "fetch") return;
    if (active) { port.postMessage({ type: "error", message: "이미 가져오는 중입니다. 잠시 뒤 다시 눌러 주세요." }); return; }
    active = port;
    let tabId = null, keep = false;
    const origin = port.sender && port.sender.tab ? port.sender.tab : null;
    try {
      port.postMessage({ type: "progress", text: "협회 시스템을 여는 중…" });
      const tab = await chrome.tabs.create({ url: FP, active: true })   // 숨은 탭에서는 목록이 다 그려지지 않아 앞에서 실행;
      tabId = tab.id;
      let cur = null;
      for (let k = 0; k < 100; k++) {
        cur = await chrome.tabs.get(tabId);
        if (cur.status === "complete" && cur.url && cur.url !== "about:blank") break;
        await sleep(300);
      }
      if (!cur || !cur.url || !cur.url.startsWith(FP)) { keep = await askLogin(tabId, port); return; }
      let ready = false;
      for (let k = 0; k < 20 && !ready; k++) {
        try { ready = !!(await chrome.tabs.sendMessage(tabId, { cmd: "ping" })); } catch (e) { await sleep(500); }
      }
      if (!ready) throw new Error("협회 화면을 읽지 못했습니다. 협회 시스템이 열리는지 확인해 주세요.");
      const res = await chrome.tabs.sendMessage(tabId, { cmd: "scrape", from: msg.from, to: msg.to, days: msg.days });
      if (!res) throw new Error("협회 화면에서 응답이 없습니다.");
      if (res.status === "login") { keep = await askLogin(tabId, port); return; }
      if (res.status !== "ok") throw new Error(res.message || "가져오지 못했습니다.");
      port.postMessage({ type: "done", payload: res.payload });
    } catch (e) {
      try { port.postMessage({ type: "error", message: String((e && e.message) || e) }); } catch (x) {}
    } finally {
      active = null;
      if (tabId !== null && !keep) {
        chrome.tabs.remove(tabId).catch(() => {});
        if (origin) chrome.tabs.update(origin.id, { active: true }).catch(() => {});   // 원래 보던 탭으로 돌아감
      }
    }
  });
  port.onDisconnect.addListener(() => { if (active === port) active = null; });
});

// 로그인이 안 되어 있으면 협회 첫 화면을 앞으로 띄우고 알림
async function askLogin(tabId, port) {
  try {
    const t = await chrome.tabs.update(tabId, { url: "https://www.kfma.kr/", active: true });
    if (t && t.windowId !== undefined) await chrome.windows.update(t.windowId, { focused: true });
  } catch (e) {}
  port.postMessage({ type: "login" });
  return true;
}
