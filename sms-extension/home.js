// 홈페이지 문자 탭 ↔ 확장프로그램 연결. 사용자가 [보낼 준비하기]를 눌렀을 때만 동작합니다.
document.documentElement.dataset.smsHelper = "1";
window.addEventListener("message", async e => {
  if (e.source !== window || e.origin !== location.origin || !e.data || e.data.type !== "sms-fill") return;
  let r;
  try { r = await chrome.runtime.sendMessage({ cmd: "open", job: { from: e.data.from, to: e.data.to, title: e.data.title, body: e.data.body } }); }
  catch (x) { r = { ok: false, message: "확장프로그램이 업데이트되었습니다. F5를 누른 뒤 다시 해 주세요." }; }
  window.postMessage({ type: "sms-fill-result", ok: !!(r && r.ok), message: (r && r.message) || "" }, location.origin);
});
