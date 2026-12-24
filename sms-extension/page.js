// 문자전송시스템 페이지 안에서 돌며, 확장프로그램이 [전송하기]를 누른 바로 그때 뜨는 발송 확인창 하나만 대신 [확인]합니다.
// 로그인 화면에서 "로그인하셔야 합니다" 알림도 띄우지 않습니다(이 창이 떠 있으면 화면이 멈춰 자동 로그인을 못 함).
// 다른 확인창과 알림창은 건드리지 않습니다.
(() => {
  const ask = window.confirm, tell = window.alert, KEY = "smsHelperSent";
  let armed = 0;
  document.addEventListener("sms-helper-arm", () => { armed = Date.now(); });
  window.confirm = function (text) {
    const now = armed && Date.now() - armed < 3000; armed = 0;
    if (now && String(text).includes("발송하시겠습니까")) { try { sessionStorage.setItem(KEY, String(Date.now())); return true; } catch (e) {} }
    return ask.call(window, text);
  };
  // 발송 직후 넘어간 화면의 알림은 창으로 띄우지 않고 결과 판단에 씀
  window.alert = function (text) {
    let at = 0; try { at = Number(sessionStorage.getItem(KEY)); } catch (e) {}
    if (at && at < performance.timeOrigin && Date.now() - at < 60000) { document.documentElement.dataset.smsHelperAlert = String(text); return; }
    if (/^\s*로그인\s*하셔야\s*합니다[.!]?\s*$/.test(String(text))) return;
    return tell.call(window, text);
  };
})();
