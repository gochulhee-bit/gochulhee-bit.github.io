// 홈페이지에서 [문자 보내기]를 누른 내용을 작성 화면에 입력하고, 모두 맞을 때만 [즉시발송] → [전송하기]를 한 번 누릅니다.
// 하나라도 다르면 보내지 않고 멈춥니다. 넘어간 화면에서 접수가 확인되면 창을 닫고, 확실하지 않으면 창을 남겨 둡니다.
(async () => {
  if (window !== top) return;
  const $ = s => document.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const tellBack = (cmd, x) => chrome.runtime.sendMessage({ cmd, ...x }).catch(() => false);
  const ask = take => chrome.runtime.sendMessage({ cmd: "get", take }).catch(() => null);
  const job = await ask(false);
  if (!job) return;

  const bar = document.createElement("div");
  function show(text, bad) {
    bar.textContent = text;
    bar.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;left:50%;top:12px;transform:translateX(-50%);max-width:min(760px,92vw);box-sizing:border-box;padding:12px 20px;border-radius:12px;" +
      "font:700 15px/1.5 'Malgun Gothic',sans-serif;color:#fff;white-space:pre-line;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.35);background:" + (bad ? "#d92d3c" : "#1b64da");
    if (!bar.isConnected) document.body.append(bar);
  }
  const link = (start, text) => [...document.querySelectorAll("a[onclick]")].find(a => a.getAttribute("onclick").replace(/\s/g, "").startsWith(start) && a.textContent.trim() === text);
  const ready = () => ["#msg_sj", "#msg_mssage", "#sender", "#receiver", "#direct_input_receiver_list", "#layer_pop_2"].every($) && link("fnAddReceiver()", "추가") && link("fnPopUpOpen(2)", "즉시발송");

  if (job.taken) {
    if (!job.sending) return;                               // 입력만 하고 멈춘 뒤 새로고침한 경우: 아무것도 하지 않음
    await sleep(1500);
    const said = document.documentElement.dataset.smsHelperAlert || "", bad = /실패|오류|에러|초과|불가|없습니다|않았|않습니다|중단|제한|취소|거부|부족|만료/.test(said);
    const login = /\/main\/main\.do|\/login\//.test(location.pathname);
    const good = !bad && !login && (/\/smsresult\//.test(location.pathname) || /(발송|전송|접수)/.test(said) && /(완료|성공|되었습니다|하였습니다|했습니다)/.test(said));
    try { sessionStorage.removeItem("smsHelperSent"); } catch (e) {}
    if (good) { show(`${job.count.toLocaleString()}명에게 발송했습니다. 창을 닫습니다.`); await sleep(1200); await tellBack("end", { ok: true, message: `${job.count.toLocaleString()}명에게 발송했습니다.` }); return; }
    show((said ? `문자전송시스템 알림: ${said}\n` : "") + (login ? "로그인이 풀려 발송되지 않았을 수 있습니다." : "발송 단추는 눌렀지만 접수됐는지 확실하지 않습니다.") + `\n다시 보내기 전에 [발송 결과]를 확인해 주세요. (화면: ${location.pathname})`, true);
    await tellBack("end", { ok: false, message: "접수됐는지 확실하지 않습니다. 다시 보내기 전에 문자전송시스템의 [발송 결과]를 확인하세요." });
    return;
  }
  if (!ready()) {
    if ($("#direct_input_receiver_list")) return show("문자전송시스템 화면이 바뀌어 자동으로 입력하지 못했습니다. 직접 입력해 주세요.", true);
    if ([...document.querySelectorAll("a,button")].some(e => e.textContent.trim() === "로그아웃")) { if (!/sendSMSForm/.test(location.pathname)) location.href = "/sms/sms/sendSMSForm.do"; return; }
    const wait = `로그인하면 ${job.to.length.toLocaleString()}명에게 문자가 바로 발송됩니다. (10분 안에) 보내지 않으려면 이 창을 닫으세요.`;
    const lf = $('form[action*="/login/login.do"]'), box = lf && ["id", "email", "crtfc"].map(n => lf.querySelector(`input[name="${n}"], #${n}`));
    const btn = lf && [...lf.querySelectorAll("button,a")].find(b => b.textContent.trim() === "로그인");
    if (!lf || !box.every(Boolean) || !btn) return show(wait);
    if (job.tried) { show("로그인을 확인하는 중입니다…"); await sleep(3000); }      // 로그인된 뒤 잠깐 거쳐 가는 화면이면 그 사이에 넘어감
    const v = await tellBack("signin");
    if (!v) return show(wait);
    if (v.message) return show(v.message + "\n" + wait + "\n5번 연속 틀리면 계정이 정지되니 직접 확인하고 로그인해 주세요.", true);
    show("저장한 정보로 로그인하는 중입니다…");
    [v.id, v.email, v.code].forEach((t, k) => { box[k].value = t; for (const n of ["input", "change"]) box[k].dispatchEvent(new Event(n, { bubbles: true })); });
    btn.click();                                            // 딱 한 번만 시도
    return;
  }
  if (!await ask(true)) return;                             // 여기서 꺼내 쓰고 지움
  const put = (el, v) => { el.value = v; for (const t of ["input", "keyup", "change"]) el.dispatchEvent(new Event(t, { bubbles: true })); };
  const same = s => String(s).replace(/\r\n?/g, "\n");
  try {
    show("문자 내용을 입력하는 중입니다…");
    const all = link("fnDeleteAllReciver()", "전체삭제"); if (all) all.click();
    put($("#msg_sj"), job.title); put($("#msg_mssage"), job.body); put($("#sender"), job.from);
    const add = link("fnAddReceiver()", "추가");
    for (let i = 0; i < job.to.length; i++) { $("#receiver").value = job.to[i]; add.click(); if (i % 50 === 49) await sleep(0); }
    const got = [...document.querySelectorAll("#direct_input_receiver_list li .phone")].map(e => e.textContent.trim());
    if (got.join() !== job.to.join() || same($("#msg_mssage").value) !== same(job.body) || $("#sender").value !== job.from || $("#msg_sj").value !== job.title) throw new Error("입력한 내용이 서로 달라 멈췄습니다.");
    link("fnPopUpOpen(2)", "즉시발송").click();              // 이 단추는 확인창만 띄움
    const pop = $("#layer_pop_2");
    for (let k = 0; k < 30 && getComputedStyle(pop).display === "none"; k++) await sleep(100);
    if (getComputedStyle(pop).display === "none") throw new Error("확인창이 뜨지 않았습니다. 화면 내용을 확인해 주세요.");
    // '수신번호 확인' 표의 모든 번호가 "성공"이고 사람 수가 맞을 때만 보냄
    const n = job.to.length, want = new Set(job.to);
    let fine = false;
    for (let k = 0; k < 30 && !fine; k++) {
      const rows = [...pop.querySelectorAll("tbody tr")].map(r => [...r.cells].map(c => c.textContent.trim())).filter(c => c.length > 1);
      const cnt = $("#success_receiver_cnt"), all = rows.length > 0 && rows.every(c => c.includes("성공") && c.some(v => want.has(v.replace(/\D/g, ""))));
      fine = all && (rows.length === n || !!cnt && Number(cnt.value) === n);
      if (!fine) await sleep(100);
    }
    if (!fine) throw new Error("수신번호 확인이 모두 성공이 아니어서 보내지 않았습니다. 화면을 확인해 주세요.");
    const send = [...pop.querySelectorAll("a[onclick]")].find(a => /^fnSendSMS\(\)/.test(a.getAttribute("onclick").replace(/\s/g, "")) && a.textContent.trim() === "전송하기");
    if (!send) throw new Error("[전송하기] 단추를 찾지 못해 보내지 않았습니다. 직접 눌러 주세요.");
    try { sessionStorage.removeItem("smsHelperSent"); } catch (e) {}
    if (!await tellBack("sending")) throw new Error("확장프로그램 연결이 끊겨 보내지 않았습니다. 직접 [전송하기]를 눌러 주세요.");
    show(`${n.toLocaleString()}명에게 발송하는 중입니다…`);
    document.dispatchEvent(new Event("sms-helper-arm")); send.click();       // 딱 한 번만 누름
    if (!sessionStorage.getItem("smsHelperSent")) throw new Error("발송 확인창이 평소와 달라 자동 발송을 멈췄습니다. 화면을 확인해 주세요.");
    await sleep(20000);
    show("20초가 지나도 화면이 넘어가지 않습니다. 다시 누르기 전에 [발송 결과]를 확인해 주세요.", true);
    await tellBack("end", { ok: false, message: "접수됐는지 확실하지 않습니다. 문자전송시스템의 [발송 결과]를 확인하세요." });
  } catch (e) { const t = (e && e.message) || "자동으로 입력하지 못했습니다."; show(t, true); tellBack("end", { ok: false, message: t }); }
})();
