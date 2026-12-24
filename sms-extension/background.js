// 홈페이지에서 받은 내용을 새 탭의 문자전송시스템에 넘깁니다. 내용은 메모리(storage.session)에만 잠깐 두고, 입력하면 바로 지웁니다.
const FORM = "https://sms.eseoul.go.kr/sms/sms/sendSMSForm.do";
const HOME = /^https:\/\/(gochulhee-bit\.github\.io\/sms\.html|toorang2\.pages\.dev\/sms(\.html)?)([?#]|$)/;
const KEEP = 10 * 60 * 1000;                               // 로그인하는 동안 최대 10분 기다림
const key = id => "job" + id;

// 로그인 정보는 이 확장프로그램 저장소(이 PC)에만 두고, 홈페이지 문자 탭과 문자전송시스템 로그인 화면에만 넘김.
// 5번 연속 틀리면 계정이 정지되므로 자동 로그인은 한 번만 시도함: 시도 전에 stop을 켜고, 로그인이 확인돼야 끔
const LOGIN = "login";
try { chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }); } catch (e) {}
const getLogin = async () => (await chrome.storage.local.get(LOGIN))[LOGIN] || { id: "", email: "", code: "", stop: false };
const setLogin = v => chrome.storage.local.set({ [LOGIN]: v });
const view = v => ({ id: v.id, email: v.email, code: v.code, stop: !!v.stop });
const line = v => typeof v === "string" && v.length <= 100 && !/[\r\n]/.test(v);

async function login(m) {
  let v = await getLogin();
  if (m.act === "save" && line(m.id) && line(m.email) && line(m.code)) {
    const next = { id: m.id.trim(), email: m.email.trim(), code: m.code.trim(), stop: v.stop };
    if (next.id !== v.id || next.email !== v.email || next.code !== v.code) next.stop = false;     // 고쳤으면 다시 시도할 수 있음
    await setLogin(v = next);
  }
  if (m.act === "retry") await setLogin(v = { ...v, stop: false });
  if (m.act === "clear") { await chrome.storage.local.remove(LOGIN); v = await getLogin(); }
  return view(v);
}

function clean(j) {
  if (!j || !/^\d{8,11}$/.test(j.from) || !Array.isArray(j.to) || !j.to.length || j.to.length > 1000) return null;
  if (!j.to.every(n => /^01[016789]\d{7,8}$/.test(n)) || new Set(j.to).size !== j.to.length) return null;
  if (typeof j.title !== "string" || !j.title.trim() || j.title.length > 22) return null;
  if (typeof j.body !== "string" || !j.body.trim() || j.body.length > 2000) return null;
  return { from: j.from, to: j.to, title: j.title, body: j.body, at: Date.now() };
}

let opening = Promise.resolve();                           // 창 번호에 내용을 붙이는 중이면, 그 창의 물음은 끝날 때까지 기다림
async function open(job) {
  let tab;
  try {                                                     // 홈페이지를 앱 창으로 쓸 때도 보통 브라우저 창에 열기
    const w = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
    if (!w || w.type !== "normal") throw 0;
    tab = await chrome.tabs.create({ windowId: w.id, url: FORM, active: true });
  } catch (e) { tab = (await chrome.windows.create({ url: FORM, focused: true })).tabs[0]; }
  await chrome.storage.session.set({ [key(tab.id)]: job });
  chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const url = sender.url || "", id = sender.tab && sender.tab.id;
  if (!m || id == null || sender.frameId !== 0) return;
  if (m.cmd === "open" && HOME.test(url)) {
    const job = clean(m.job);
    if (!job) { reply({ ok: false, message: "번호나 내용을 다시 확인해 주세요." }); return; }
    job.home = id;
    opening = open(job);
    opening.then(() => reply({ ok: true }), () => reply({ ok: false, message: "문자전송시스템을 열지 못했습니다." }));
    return true;
  }
  if (m.cmd === "login" && HOME.test(url)) { login(m).then(reply, () => reply(null)); return true; }
  if (m.cmd === "signin" && url.startsWith("https://sms.eseoul.go.kr/")) {      // 보낼 문자가 있는 창의 로그인 화면에서만
    (async () => {
      const j = (await chrome.storage.session.get(key(id)))[key(id)], v = await getLogin();
      if (!j || j.taken) return null;
      const tell = message => { chrome.tabs.sendMessage(j.home, { cmd: "sent", ok: false, message }).catch(() => {}); return { message }; };
      if (j.tried) return tell("자동 로그인이 되지 않았습니다. 로그인 정보를 확인해 주세요.");
      if (!v.id || !v.email || !v.code) return null;
      if (v.stop) return tell("지난번 자동 로그인이 되지 않아 멈춰 두었습니다. 로그인 정보를 확인해 주세요.");
      await setLogin({ ...v, stop: true });
      await chrome.storage.session.set({ [key(id)]: { ...j, tried: true } });
      return { id: v.id, email: v.email, code: v.code };
    })().then(reply, () => reply(null));
    return true;
  }
  if (m.cmd === "get" && url.startsWith("https://sms.eseoul.go.kr/")) {
    opening.catch(() => {}).then(() => chrome.storage.session.get(key(id))).then(async o => {
      const j = o[key(id)] || null;
      if (j && Date.now() - j.at > KEEP) { await chrome.storage.session.remove(key(id)); reply(null); return; }
      // 한 번만 입력·발송: 내용은 꺼내는 즉시 지우고, 결과를 알릴 때 필요한 것만 남김
      if (j && m.take) await chrome.storage.session.set({ [key(id)]: { taken: true, home: j.home, count: j.to.length, at: Date.now() } });
      if (j && m.take && j.tried) { const v = await getLogin(); if (v.id) await setLogin({ ...v, stop: false }); }   // 로그인 성공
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
