// 홈페이지 문자 탭 ↔ 확장프로그램 연결. 사용자가 [문자 보내기]를 눌렀을 때만 동작합니다.
document.documentElement.dataset.smsHelper = "3";      // 2: 발송까지, 3: 자동 로그인까지
window.addEventListener("message", async e => {
  if (e.source === window && e.origin === location.origin && e.data && e.data.type === "sms-login") {
    const { act, id, email, code } = e.data;
    const r = await chrome.runtime.sendMessage({ cmd: "login", act, id, email, code }).catch(() => null);
    window.postMessage({ type: "sms-login-state", state: r }, location.origin);
    return;
  }
  if (e.source !== window || e.origin !== location.origin || !e.data || e.data.type !== "sms-fill") return;
  if (!navigator.userActivation || !navigator.userActivation.isActive) return;   // 사람이 방금 누른 경우에만
  let r;
  try { r = await chrome.runtime.sendMessage({ cmd: "open", job: { from: e.data.from, to: e.data.to, title: e.data.title, body: e.data.body } }); }
  catch (x) { r = { ok: false, message: "확장프로그램이 업데이트되었습니다. F5를 누른 뒤 다시 해 주세요." }; }
  window.postMessage({ type: "sms-fill-result", ok: !!(r && r.ok), message: (r && r.message) || "" }, location.origin);
});
chrome.runtime.onMessage.addListener(m => {
  if (m && m.cmd === "sent") window.postMessage({ type: "sms-sent", ok: !!m.ok, message: String(m.message || "") }, location.origin);
});
