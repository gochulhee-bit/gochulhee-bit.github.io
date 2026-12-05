// 자체점검 페이지 ↔ 확장프로그램 연결. 날짜 형식만 받고, 다른 주소나 명령은 받지 않습니다.
document.documentElement.dataset.kfmaExt = "1";
window.addEventListener("message", e => {
  if (e.source !== window || e.origin !== location.origin) return;
  const d = e.data;
  if (!d || d.type !== "kfma-request") return;
  const send = m => window.postMessage(m, location.origin);
  const ok = /^\d{4}\.\d{2}\.\d{2}$/;
  if (!ok.test(d.from) || !ok.test(d.to) || !Array.isArray(d.days) || !d.days.length || d.days.length > 10 || !d.days.every(x => ok.test(x))) {
    send({ type: "kfma-error", message: "조회 날짜 형식이 올바르지 않습니다." }); return;
  }
  let finished = false;
  const port = chrome.runtime.connect({ name: "kfma" });
  port.onMessage.addListener(m => {
    if (m.type === "done" || m.type === "error" || m.type === "login") finished = true;
    send({ ...m, type: "kfma-" + m.type });
  });
  port.onDisconnect.addListener(() => { if (!finished) send({ type: "kfma-error", message: "확장프로그램 연결이 끊겼습니다. 다시 눌러 주세요." }); });
  port.postMessage({ cmd: "fetch", from: d.from, to: d.to, days: d.days });
});
