// 문자전송시스템 작성 화면에 입력하고 [즉시발송]을 눌러 '수신번호 확인' 창까지 띄웁니다.
// 실제 전송 단추인 [전송하기]는 절대 누르지 않습니다. 사용자가 확인하고 직접 누릅니다.
(async () => {
  if (window !== top) return;
  const $ = s => document.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const ask = take => chrome.runtime.sendMessage({ cmd: "get", take }).catch(() => null);
  const job = await ask(false);
  if (!job) return;

  const bar = document.createElement("div");
  function show(text, bad) {
    bar.textContent = text;
    bar.style.cssText = "position:fixed;z-index:2147483647;left:50%;top:12px;transform:translateX(-50%);max-width:min(760px,92vw);box-sizing:border-box;padding:12px 20px;border-radius:12px;" +
      "font:700 15px/1.5 'Malgun Gothic',sans-serif;color:#fff;white-space:pre-line;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.35);background:" + (bad ? "#d92d3c" : "#1b64da");
    if (!bar.isConnected) document.body.append(bar);
  }
  const link = (start, text) => [...document.querySelectorAll("a[onclick]")].find(a => a.getAttribute("onclick").replace(/\s/g, "").startsWith(start) && a.textContent.trim() === text);
  const ready = () => ["#msg_sj", "#msg_mssage", "#sender", "#receiver", "#direct_input_receiver_list", "#layer_pop_2"].every($) && link("fnAddReceiver()", "추가") && link("fnPopUpOpen(2)", "즉시발송");

  if (!ready()) {
    if ($("#direct_input_receiver_list")) return show("문자전송시스템 화면이 바뀌어 자동으로 입력하지 못했습니다. 직접 입력해 주세요.", true);
    if ([...document.querySelectorAll("a,button")].some(e => e.textContent.trim() === "로그아웃")) { if (!/sendSMSForm/.test(location.pathname)) location.href = "/sms/sms/sendSMSForm.do"; return; }
    return show("로그인하면 문자 내용이 자동으로 입력됩니다. (10분 안에)");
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
    show(`받는 사람 ${job.to.length.toLocaleString()}명 · 보내는 번호 ${job.from}\n번호를 확인하고 [전송하기]를 누르면 문자가 발송됩니다.`);
  } catch (e) { show((e && e.message) || "자동으로 입력하지 못했습니다.", true); }
})();
