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
@media screen and (max-width:1000px){#clock2{bottom:calc(72px + env(safe-area-inset-bottom,0px))}   /* 좁은 화면: 왼쪽 아래 페이지 버튼 위 */
body{padding-bottom:56px!important}}
#weather{font-size:16px;margin-left:18px}
#weather[hidden]{display:none}
#weather a{margin-left:6px;font-size:10px;font-weight:400;color:inherit;opacity:.6;pointer-events:auto}
@media screen and (max-width:1200px){#clock{text-align:center}
#weather{display:block;margin:0;font-size:min(15px,3.4vw);line-height:20px}
body:has(#weather:not([hidden])) h1:first-of-type{margin-top:48px!important}
body:has(#weather:not([hidden])):not(:has(h1)){padding-top:20px}}
@media print{#clock,#clock2{display:none}}`;
  document.head.append(style);
  const clock = document.createElement("div");
  clock.id = "clock";
  const bottom = document.createElement("div");      // 맨 아래 시계
  bottom.id = "clock2";
  const two = n => String(n).padStart(2, "0");
  const time = document.createElement("span"), weather = document.createElement("span"), sky = document.createElement("span");
  weather.id = "weather"; weather.hidden = true;
  const source = document.createElement("a");          // 데이터 출처 표시 (CC BY 4.0)
  source.href = "https://open-meteo.com/"; source.target = "_blank"; source.rel = "noopener"; source.textContent = "Open-Meteo";
  weather.append(sky, source); clock.append(time, weather);
  // 서울 날씨: 10분마다 새로 받습니다. 30분 넘게 못 받으면 오래된 값은 숨깁니다.
  const API = "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=Asia%2FSeoul";
  const SKY = [[0, "☀️", "맑음"], [1, "🌤️", "대체로 맑음"], [2, "⛅", "구름 조금"], [3, "☁️", "흐림"], [48, "🌫️", "안개"], [57, "🌦️", "이슬비"],
    [65, "🌧️", "비"], [67, "🌧️", "어는 비"], [77, "🌨️", "눈"], [82, "🌦️", "소나기"], [86, "🌨️", "소낙눈"], [99, "⛈️", "뇌우"]];
  let got = 0;
  async function load() {
    try {
      const res = await fetch(API, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const { current: now, daily } = await res.json();
      let [, icon, name] = SKY.find(x => now.weather_code <= x[0]);
      if (!now.is_day && now.weather_code < 2) icon = "🌙";
      const t = now.temperature_2m, low = daily.temperature_2m_min[0], high = daily.temperature_2m_max[0];
      if (![t, low, high].every(Number.isFinite)) throw new Error("값 없음");
      sky.textContent = `서울 ${icon} ${name} ${t.toFixed(1)}°C (최저 ${Math.round(low)}° / 최고 ${Math.round(high)}°)`;
      weather.hidden = false; got = Date.now();
    } catch { if (Date.now() - got > 1800000) weather.hidden = true; }
    setTimeout(load, weather.hidden ? 60000 : 600000);
  }
  function tick() {
    const d = new Date(Date.now() + 9 * 3600000);        // UTC+9로 옮긴 뒤 UTC 값으로 읽습니다
    time.textContent = bottom.textContent = `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${"일월화수목금토"[d.getUTCDay()]}) ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}  ${two(d.getUTCSeconds())}초`;
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);    // 초가 바뀌는 순간에 맞춰 갱신
  }
  addEventListener("DOMContentLoaded", () => { document.body.append(clock, bottom); tick(); load(); });
})();
