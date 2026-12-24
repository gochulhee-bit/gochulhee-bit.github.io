// 모든 페이지 맨 위 가운데와 맨 아래 가운데의 실시간 시계 (한국 시간)  예: 2026년 11월 28일 (토) 07:44  00초
(() => {
  const style = document.createElement("style");
  style.textContent = `#clock{position:absolute;z-index:24;top:calc(4px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);
white-space:pre;font:700 20px/28px "Pretendard","Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:var(--fg,#31333f);pointer-events:none}
@media (max-width:480px){#clock{font-size:min(16px,3.8vw)}}
@media screen and (max-width:900px){body:has(h1) h1:first-of-type{margin-top:36px!important}}
#clock2{position:fixed;z-index:19;bottom:calc(16px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);box-sizing:border-box;
white-space:pre;font:700 20px/28px "Pretendard","Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:var(--fg,#31333f);pointer-events:none;
padding:5px 14px;background:var(--bg,#fff);border:1px solid var(--line,#d6d6d9);border-radius:10px}
@media (max-width:480px){#clock2{font-size:min(16px,3.8vw)}}
@media screen and (max-width:1320px){#clock2{bottom:calc(72px + env(safe-area-inset-bottom,0px))}   /* 좁은 화면: 왼쪽 아래 페이지 버튼 위 */
body{padding-bottom:56px!important}}
#weather{position:absolute;z-index:19;top:calc(3px + env(safe-area-inset-top,0px));left:calc(50% + 190px);box-sizing:border-box;
white-space:nowrap;font:700 18px/28px "Pretendard","Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:var(--fg,#31333f);text-decoration:none;cursor:default;user-select:none;
padding:0 12px;background:var(--bg,#fff);border:1px solid var(--line,#d6d6d9);border-radius:10px}
#weather[hidden],#weather2[hidden]{display:none}
#weather2{position:fixed;z-index:19;bottom:calc(21px + env(safe-area-inset-bottom,0px));left:calc(50% + 190px);box-sizing:border-box;
white-space:nowrap;font:700 18px/28px "Pretendard","Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:var(--fg,#31333f);cursor:default;-webkit-tap-highlight-color:transparent;user-select:none;
padding:0 12px;background:var(--bg,#fff);border:1px solid var(--line,#d6d6d9);border-radius:10px}   /* 위쪽 날씨와 같은 모양·같은 자리(시계 오른쪽) */
@media screen and (max-width:1320px){#weather2{bottom:calc(77px + env(safe-area-inset-bottom,0px))}}
@media screen and (max-width:800px){#weather2{bottom:calc(122px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);font-size:16px;line-height:22px}}   /* 좁은 화면: 시계 위 */
@media screen and (max-width:1100px){body:has(#weather:not([hidden])) h1:first-of-type{margin-top:36px!important}}
@media screen and (max-width:800px){#weather{top:calc(34px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);font-size:16px;line-height:22px}   /* 좁은 화면: 시계 아래 */
body:has(#weather:not([hidden])) h1:first-of-type{margin-top:52px!important}
body:has(#weather:not([hidden])):not(:has(h1)){padding-top:26px}}
/* 모든 페이지 공통: 시계·날씨 글자 간격과 왼쪽 아래 페이지 버튼 모양을 한곳에서 정해 똑같이 보이게 합니다 */
#clock,#clock2,#weather,#weather2{letter-spacing:normal!important;word-spacing:normal!important}
html{scrollbar-gutter:stable}   /* 스크롤바가 있는 페이지와 없는 페이지에서 가운데 위치가 달라지지 않게 */
@media screen{
body nav:has(>a[href$="batch.html"]){position:fixed!important;z-index:20!important;left:max(16px,env(safe-area-inset-left,0px))!important;right:auto!important;top:auto!important;bottom:calc(16px + env(safe-area-inset-bottom,0px))!important;
display:flex;flex-wrap:nowrap!important;gap:6px!important;margin:0!important;padding:6px!important;box-sizing:border-box!important;
background:var(--bg,#fff)!important;border:1px solid var(--line,#d6d6d9)!important;border-radius:12px!important;box-shadow:0 2px 10px rgba(0,0,0,.12)!important}
body nav:has(>a[href$="batch.html"])>a[href]{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;
height:30px!important;min-width:0!important;margin:0!important;padding:0 14px!important;white-space:nowrap!important;
font:600 14px/1 "Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR",sans-serif!important;letter-spacing:normal!important;
color:var(--fg,#31333f)!important;background:transparent!important;text-decoration:none!important;
border:1px solid var(--line,#d6d6d9)!important;border-radius:8px!important}
body nav:has(>a[href$="batch.html"])>a[href]:hover{border-color:#ff4b4b!important}
body nav:has(>a[href$="batch.html"])>a[aria-current]{color:#e8343e!important;border-color:#ff4b4b!important;background:#fff0f0!important}
:root[data-theme="dark"] body nav:has(>a[href$="batch.html"])>a[aria-current]{color:#ff8a8f!important;border-color:#ff6b6b!important;background:#3d2224!important}}
@media screen and (max-width:480px){body nav:has(>a[href$="batch.html"]){left:max(8px,env(safe-area-inset-left,0px))!important;gap:3px!important;padding:5px!important}
body nav:has(>a[href$="batch.html"])>a[href]{padding:0 6px!important;font-size:13px!important}}   /* 휴대폰: 버튼 7개가 한 줄에 들어가게 */
@media screen and (max-width:350px){body nav:has(>a[href$="batch.html"])>a[href]{padding:0 4px!important;font-size:12px!important}}
@media print{#clock,#clock2,#weather,#weather2{display:none}}`;
  document.head.append(style);
  const clock = document.createElement("div");
  clock.id = "clock";
  const bottom = document.createElement("div");      // 맨 아래 시계
  bottom.id = "clock2";
  const bottomWeather = document.createElement("div");   // 맨 아래 날씨: 시계와 따로 떨어진 칸
  bottomWeather.id = "weather2"; bottomWeather.hidden = true;
  { let n = 0, t = 0;   // 아래쪽 날씨를 2초 안에 4번 누르면 메모 페이지로 이동
    bottomWeather.addEventListener("click", () => { const now = Date.now(); n = now - t < 2000 ? n + 1 : 1; t = now; if (n >= 4) { n = 0; location.href = "memo.html"; } }); }
  const two = n => String(n).padStart(2, "0");
  const weather = document.createElement("div");   // 위쪽 시계 옆 별도 칸 (누르는 링크 없음). 자료 출처(Open-Meteo, CC BY 4.0)는 마우스를 올리면 보입니다
  weather.id = "weather"; weather.hidden = true;
  // 서울 서대문구 연희동 날씨(그림)와 현재 기온: 10분마다 새로 받습니다. 30분 넘게 못 받으면 오래된 값은 숨깁니다.
  const API = "https://api.open-meteo.com/v1/forecast?latitude=37.5687&longitude=126.9300&current=temperature_2m,weather_code,is_day&timezone=Asia%2FSeoul";
  const SKY = [[0, "☀️", "맑음"], [1, "🌤️", "대체로 맑음"], [2, "⛅", "구름 조금"], [3, "☁️", "흐림"], [48, "🌫️", "안개"], [57, "🌦️", "이슬비"],
    [65, "🌧️", "비"], [67, "🌧️", "어는 비"], [77, "🌨️", "눈"], [82, "🌦️", "소나기"], [86, "🌨️", "소낙눈"], [99, "⛈️", "뇌우"]];
  let got = 0;
  async function load() {
    try {
      const res = await fetch(API, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const { current: now } = await res.json();
      let [, icon, name] = SKY.find(x => now.weather_code <= x[0]);
      if (!now.is_day && now.weather_code < 2) icon = "🌙";
      const t = now.temperature_2m;
      if (!Number.isFinite(t)) throw new Error("값 없음");
      weather.textContent = `${icon} ${t.toFixed(1)}°C`;
      weather.title = `연희동 ${name} · 자료: Open-Meteo.com`; weather.setAttribute("aria-label", `연희동 날씨 ${name}, 현재 ${t.toFixed(1)}도`);
      weather.hidden = false; got = Date.now(); bottomWeather.textContent = weather.textContent; bottomWeather.hidden = false;
    } catch { if (Date.now() - got > 1800000) { weather.hidden = true; bottomWeather.hidden = true; } }
    setTimeout(load, weather.hidden ? 60000 : 600000);
  }
  function tick() {
    const d = new Date(Date.now() + 9 * 3600000);        // UTC+9로 옮긴 뒤 UTC 값으로 읽습니다
    clock.textContent = bottom.textContent = `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${"일월화수목금토"[d.getUTCDay()]}) ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}  ${two(d.getUTCSeconds())}초`;
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);    // 초가 바뀌는 순간에 맞춰 갱신
  }
  addEventListener("DOMContentLoaded", () => { document.body.append(clock, bottom, weather, bottomWeather); tick(); load(); });
})();

// jachae.pages.dev(두 번째 홈페이지)에서는 '자체점검'과 '배치'만 보이도록, 나머지 메뉴 버튼을 숨깁니다.
if (/(^|\.)jachae\.pages\.dev$/.test(location.hostname)) {
  // 화면이 그려지기 전에 먼저 숨겨, 잠깐 나타났다 사라지는 일이 없게 함 (아래 a.remove()는 그다음에 실제로 지움)
  const st = document.createElement("style");
  st.textContent = ["calendar", "form", "postpone", "sms", "convert", "memo", "viewer"].map(p =>
    `html body nav:has(>a[href$="batch.html"])>a[href][href$="${p}.html"],html body nav>a[href][href$="${p}"]`).join(",") + "{display:none!important}";
  (document.head || document.documentElement).appendChild(st);
  const hide = () => document.querySelectorAll("nav a").forEach(a => {
    if (/\/(calendar|form|postpone|sms|convert|memo|viewer)(\.html)?$/.test(new URL(a.href, location.href).pathname)) a.remove();
  });
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", hide) : hide();
}
