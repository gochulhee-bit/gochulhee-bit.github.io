// 홈페이지에서 받은 내용을 새 탭의 문자전송시스템에 넘깁니다. 내용은 메모리(storage.session)에만 잠깐 두고, 입력하면 바로 지웁니다.
const FORM = "https://sms.eseoul.go.kr/sms/sms/sendSMSForm.do";
const HOME = /^https:\/\/(gochulhee-bit\.github\.io\/sms\.html|toorang2\.pages\.dev\/sms(\.html)?)([?#]|$)/;
const KEEP = 10 * 60 * 1000;                               // 로그인하는 동안 최대 10분 기다림
const key = id => "job" + id;

function clean(j) {
  if (!j || !/^\d{8,11}$/.test(j.from) || !Array.isArray(j.to) || !j.to.length || j.to.length > 1000) return null;
  if (!j.to.every(n => /^01[016789]\d{7,8}$/.test(n)) || new Set(j.to).size !== j.to.length) return null;
  if (typeof j.title !== "string" || !j.title.trim() || j.title.length > 22) return null;
  if (typeof j.body !== "string" || !j.body.trim() || j.body.length > 2000) return null;
  return { from: j.from, to: j.to, title: j.title, body: j.body, at: Date.now() };
}

async function open(job) {
  let tab;
  try {                                                     // 홈페이지를 앱 창으로 쓸 때도 보통 브라우저 창에 열기
    const w = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    if (!w || w.type !== "normal") throw 0;
    tab = await chrome.tabs.create({ windowId: w.id, url: "about:blank", active: true });
    await chrome.windows.update(w.id, { focused: true });
  } catch (e) { tab = (await chrome.windows.create({ url: "about:blank", focused: true })).tabs[0]; }
  await chrome.storage.session.set({ [key(tab.id)]: job });
  await chrome.tabs.update(tab.id, { url: FORM });
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const url = sender.url || "", id = sender.tab && sender.tab.id;
  if (!m || id == null || sender.frameId !== 0) return;
  if (m.cmd === "open" && HOME.test(url)) {
    const job = clean(m.job);
    if (!job) { reply({ ok: false, message: "번호나 내용을 다시 확인해 주세요." }); return; }
    job.home = id;
    open(job).then(() => reply({ ok: true }), () => reply({ ok: false, message: "문자전송시스템을 열지 못했습니다." }));
    return true;
  }
  if (m.cmd === "get" && url.startsWith("https://sms.eseoul.go.kr/")) {
    chrome.storage.session.get(key(id)).then(async o => {
      const j = o[key(id)] || null;
      if (j && Date.now() - j.at > KEEP) { await chrome.storage.session.remove(key(id)); reply(null); return; }
      // 한 번만 입력·발송: 내용은 꺼내는 즉시 지우고, 결과를 알릴 때 필요한 것만 남김
      if (j && m.take) await chrome.storage.session.set({ [key(id)]: { taken: true, home: j.home, count: j.to.length, at: Date.now() } });
      reply(j);
    }, () => reply(null));
    return true;
  }
  if ((m.cmd === "sending" || m.cmd === "end") && url.startsWith("https://sms.eseoul.go.kr/")) {
    chrome.storage.session.get(key(id)).then(async o => {
      const j = o[key(id)];
      if (!j || !j.taken) return reply(false);
      if (m.cmd === "sending") { await chrome.storage.session.set({ [key(id)]: { ...j, sending: true } }); return reply(true); }
      await chrome.storage.session.remove(key(id)); reply(true);
      chrome.tabs.sendMessage(j.home, { cmd: "sent", ok: m.ok, message: m.message }).catch(() => {});
      if (m.ok) { await chrome.tabs.update(j.home, { active: true }).catch(() => {}); await chrome.tabs.remove(id).catch(() => {}); }
    }).catch(() => reply(false));
    return true;
  }
});
chrome.tabs.onRemoved.addListener(id => { chrome.storage.session.remove(key(id)); });
