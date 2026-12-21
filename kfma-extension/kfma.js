// 협회 관리업종합정보시스템 화면에서 실행됩니다. 조회·읽기만 하며 자료를 바꾸거나 제출하지 않습니다.
(() => {
  if (window.__kfmaImporter) return;
  window.__kfmaImporter = true;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const progress = text => { try { chrome.runtime.sendMessage({ type: "progress", text }).catch(() => {}); } catch (e) {} };

  // 공지 팝업처럼 화면을 가리는 창만 닫습니다. 조회 화면과 자료는 건드리지 않습니다.
  const NAMED = /popup|pop-?up|modal|layer|dimm?(ed)?|overlay|notice|banner/i;
  function closePopups() {
    const keep = [document.querySelector(".slick-viewport"),
                  [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "검색")].filter(Boolean);
    let closed = 0;
    for (const el of document.querySelectorAll("div,section,aside,dialog,iframe")) {
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || +st.opacity === 0) continue;
      if (st.position !== "fixed" && st.position !== "absolute") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 100 || r.height < 60) continue;
      const z = parseInt(st.zIndex, 10) || 0;
      const named = NAMED.test(el.id + " " + String(el.className || ""));
      const covers = r.width * r.height > innerWidth * innerHeight * 0.3;
      if (!((named && z > 0) || (z >= 1000 && covers))) continue;
      if (keep.some(k => el.contains(k))) continue;               // 조회 화면을 감싼 요소는 그대로 둠
      if (el.querySelectorAll("input,select").length > 5) continue;
      const btn = [...el.querySelectorAll("button,a,img,span,input")]
        .find(b => /^(닫기|닫 기|close|×|✕|✖|x)$/i.test((b.textContent || b.alt || b.title || b.value || "").trim()));
      if (btn) { try { btn.click(); } catch (e) {} }
    if (el.tagName === "IFRAME") {          // 안내 창(배치신고 다운로드 기능 안내 등)은 iframe 안에 '팝업닫기'가 있음
      try {
        const d = el.contentDocument, c = d && [...d.querySelectorAll("a,button")].find(b => /^(팝업닫기|닫기|close)$/i.test(b.textContent.trim()) || /\bclose\b/.test(b.className));
        if (c) c.click();
      } catch (e) {}
    }
      if (el.isConnected && el.getBoundingClientRect().height > 0) el.style.setProperty("display", "none", "important");
      closed++;
    }
    if (closed) { document.documentElement.style.overflow = ""; document.body.style.overflow = ""; }
    return closed;
  }

  // '점검대상물 정보'에서 칸 하나를 읽습니다 (읽기만 합니다)
  function infoValue(label) {
    const lab = [...document.querySelectorAll("th,td,label,span,div,strong")]
      .find(e => !e.children.length && e.textContent.trim() === label);
    if (!lab) return "";
    for (let n = lab, hop = 0; n && hop < 5; hop++, n = n.parentElement) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
        const i = s.matches("input") ? s : s.querySelector("input");
        if (i) return (i.value || "").trim();
      }
    }
    return "";
  }

  // 점검 대상물 리스트(#grid1)에서 이름 칸을 찾습니다. 숨겨진 같은 이름의 목록(#grid3)은 건드리지 않습니다.
  function nameCell(name) {
    const row = [...document.querySelectorAll("#grid1 .slick-row")].find(r => {
      const c = r.querySelector(".slick-cell");
      return c && c.innerText.trim() === name;
    });
    return row ? row.querySelector(".slick-cell") : null;
  }

  // 대상물마다 한 번씩 눌러 도로명주소를 읽습니다. 못 읽으면 빈칸으로 둡니다.
  async function roadsFor(items, need) {
    const out = items.map(() => "");
    const vp = document.querySelector("#grid1 .slick-viewport");
    if (vp) await goto(vp, 0);
    for (let i = 0; i < items.length; i++) {
      if (need && !need[i]) continue;                    // 고른 관할구가 아닌 대상물은 도로명주소 확인을 건너뜀
      let cell = nameCell(items[i][0]);
      if (!cell && vp) {                                 // 줄이 많으면 화면에 보이는 것만 그려지므로, 지금 자리부터 이어서 내려가며 찾음
        const row = await findRow(vp, r => { const c = r.querySelector(".slick-cell"); return c && c.innerText.trim() === items[i][0]; });
        cell = row ? row.querySelector(".slick-cell") : null;
      }
      if (!cell) continue;
      try { cell.click(); } catch (e) { continue; }
      for (let k = 0; k < 20; k++) {
        await sleep(150);
        if (infoValue("대상물명칭") === items[i][0]) break;
      }
      out[i] = infoValue("도로명주소");
    }
    return out;
  }

  // 목록을 y 위치로 옮기고, 그 자리의 줄들이 실제로 그려질 때까지 기다립니다.
  // 창이 가려져 있으면 브라우저가 scroll 알림을 늦게 보내므로 직접 알려 줍니다.
  async function goto(vp, y) {
    vp.scrollTop = y;
    vp.dispatchEvent(new Event("scroll", { bubbles: true }));
    const top = vp.scrollTop, end = Math.min(top + vp.clientHeight, vp.scrollHeight);
    for (let k = 0; k < 25; k++) {
      await sleep(150);
      const rs = [...vp.querySelectorAll(".slick-row")];
      if (!rs.length) continue;
      const ts = rs.map(r => parseFloat(r.style.top) || 0), h = rs[0].offsetHeight || 40;
      if (ts.every(t => t === 0)) return;                    // 위치가 매겨지지 않은 목록이면 더 기다리지 않음
      if (Math.min(...ts) <= top + 1 && Math.max(...ts) + h >= end - 1) return;
    }
  }

  // 지금 보이는 자리부터 아래로 내려가며 찾고, 끝까지 없으면 맨 위에서 한 번만 다시 찾습니다.
  // 목록 순서대로 하나씩 열어 보므로 매번 맨 위로 돌아가지 않아 빠릅니다.
  async function findRow(vp, match) {
    for (let round = 0; round < 2; round++) {
      if (round === 1) await goto(vp, 0);
      for (let k = 0; k < 400; k++) {
        const r = [...vp.querySelectorAll(".slick-row")].find(match);
        if (r) return r;
        if (vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 2) break;
        await goto(vp, vp.scrollTop + Math.max(40, Math.floor(vp.clientHeight / 2)));
      }
      if (vp.scrollTop <= 1) break;            // 이미 맨 위부터 찾았으면 다시 찾지 않음
    }
    return null;
  }

  // 협회 '업체 및 기술자관리' 목록(조회만)에서 업체명·전화번호·영업상태·지역(시·구)만 골라 옴. 대표자·사업자번호 등은 가져오지 않음
  async function phoneBook() {
    try {
      const r = await fetch("/fire/comp/page.json?size=5000&entrpsNm=&ctrdCode=&signguCode=&levelAt=&pageNumber=1", { credentials: "same-origin", cache: "no-store" });
      const j = await r.json(), L = (j && j.data && Array.isArray(j.data.list)) ? j.data.list : [];
      return L.filter(x => x && x.entrpsNm && /^[\d-]{7,15}$/.test(String(x.tel || "").trim()))
        .map(x => [String(x.entrpsNm).trim(), String(x.tel).trim(), String(x.entrpsStat || ""), String(x.addressFull || "").trim().split(/\s+/).slice(0, 2).join(" ")]);
    } catch (e) { return []; }
  }

  // 빠른 방법: 협회 화면이 쓰는 조회용 자료(page.json, pstngreqbuldList.json)를 직접 받아 옴. 클릭이 필요 없어 몇 초면 끝남.
  // 조회 범위(우리 소방서 등)는 방금 '검색'을 눌렀을 때 화면이 보낸 요청을 그대로 따라 씀. 무엇이든 이상하면 null → 기존 클릭 방식으로 넘어감
  async function viaApi({ from, to, days, every, since }) {
    try {
      const ent = performance.getEntriesByType("resource").filter(e => e.startTime >= since && e.name.includes("/fire/batch/page.json"));
      if (!ent.length) return null;
      const u = new URL(ent[ent.length - 1].name, location.href);
      if (u.origin !== location.origin || !u.searchParams.get("wardId")) return null;      // 조회 범위가 없으면 쓰지 않음 (전국 자료가 나옴)
      const q = new URLSearchParams(u.search);
      q.set("sDate", from.replace(/\./g, "")); q.set("eDate", to.replace(/\./g, "")); q.set("size", "2000"); q.set("pageNumber", "1"); q.delete("v");
      const get = async url => { const r = await fetch(url, { credentials: "same-origin", cache: "no-store" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
      progress("조회 중… (신청일자 " + from + " ~ " + to + ")");
      const j = await get("/fire/batch/page.json?" + q);
      const L = j && j.data && Array.isArray(j.data.list) ? j.data.list : null, total = j && j.data ? +j.data.totalElements : -1;
      if (!L || total !== L.length) return null;
      const d8 = v => { const t = String(v || ""); return /^\d{8}$/.test(t) ? t.slice(0, 4) + "." + t.slice(4, 6) + "." + t.slice(6) : ""; };
      const all = L.filter(x => x && x.reqId && x.entrpsSn && /^\d{8}$/.test(String(x.postngEndDe8 || "")));
      if (all.length !== L.length) return null;
      const reports = every ? all : all.filter(x => days.includes(d8(x.postngEndDe8)));
      const records = [];
      for (let n = 0; n < reports.length; n++) {
        const x = reports[n];
        if (n % 5 === 0) progress("대상물 확인 중… " + (n + 1) + " / " + reports.length);
        const b = await get("/fire/batch/pstngreqbuldList.json?" + new URLSearchParams({ entrpsSn: x.entrpsSn, reqId: x.reqId }));
        const items = b && Array.isArray(b.data) ? b.data : null;
        if (!items || !items.length) return null;
        const want = (String(x.objNm || "").match(/외\s*(\d+)\s*건/) || [])[1];
        if (want && items.length !== +want + 1) return null;               // 신청서에 적힌 대상물 수와 다르면 믿지 않음
        const serial = String(x.reqId).slice(0, 8) + "-" + String(x.reqId).slice(8);
        for (const it of items) records.push({ end: d8(x.postngEndDe8).replace(/\./g, "-"), serial, company: String(x.entrpsNm || "").trim(),
          name: String(it.objNm || "").trim(), address: String(it.addresFull || "").trim(), road: String(it.roadAdres || "").trim(),
          use: String(it.mainPrposNm || "").trim(), kind: String(it.chckTypeNm || "").trim() });
      }
      return { total, reports: reports.length, records };
    } catch (e) { return null; }
  }

  // every: 신청일자 기간의 보고서를 모두 가져옴(배치 페이지). 아니면 배치종료가 days 인 것만(자체점검 페이지)
  async function scrape({ from, to, days, every, roads: wantRoads, gu }) {
    gu = typeof gu === "string" && /^[가-힣]{1,10}구$/.test(gu) ? gu : "";
    const guOf = s => String(s || "").split(/\s+/).find(t => /^[가-힣]+구$/.test(t)) || "";
    days = Array.isArray(days) ? days : [];
    // 로그인 확인 (화면 위쪽에 "님이 로그인하셨습니다"가 보여야 함)
    let logged = false;
    for (let k = 0; k < 20 && !logged; k++) {
      logged = /님이 로그인하셨습니다/.test(document.body.innerText);
      if (!logged) await sleep(400);
    }
    if (!logged) return { status: "login" };
    closePopups();
    let ins = [], vp = null, btn = null;
    for (let k = 0; k < 40; k++) {
      ins = [...document.querySelectorAll("input")].filter(i => /^\d{4}\.\d{2}\.\d{2}$/.test(i.value) && !i.disabled && i.offsetParent);
      vp = document.querySelector("#grid .slick-viewport") || document.querySelector(".slick-viewport");
      btn = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "검색" && b.offsetParent);
      if (ins.length >= 2 && vp && btn) break;
      closePopups();
      await sleep(400);
    }
    if (ins.length < 2 || !vp || !btn) throw new Error("'점검인력 배치신고 조회' 화면을 찾지 못했습니다.");
    const set = (el, v) => { el.value = v; ["input", "change"].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); };
    const is500 = o => o.value === "500" || o.text.trim() === "500";
    const cellsOf = row => [...row.querySelectorAll(".slick-cell")].map(c => c.innerText.trim());
    const countNow = () => { const m = document.body.innerText.match(/조회건수\s*:\s*(\d+)\s*건/); return m ? +m[1] : -1; };
    // 조회건수 + 목록 첫 줄로 '지금 화면에 보이는 결과'를 나타냄. 검색 전후가 같은지 비교하는 데 씀
    const stamp = () => { const r = vp.querySelector(".slick-row"); return countNow() + "/" + vp.querySelectorAll(".slick-row").length + "/" + (r ? cellsOf(r).join("|") : ""); };
    const datesOk = () => ins[0].isConnected && ins[1].isConnected && ins[0].value === from && ins[1].value === to;

    // 먼저 빠른 방법: 날짜를 넣고 '검색'을 한 번 눌러 화면의 조회 요청을 확인한 뒤, 자료를 직접 받음
    {
      set(ins[0], from); set(ins[1], to); await sleep(300);
      const since = performance.now();
      btn.click();
      for (let k = 0; k < 40 && !performance.getEntriesByType("resource").some(e => e.startTime >= since && e.name.includes("/fire/batch/page.json")); k++) await sleep(250);
      const fast = await viaApi({ from, to, days, every, since });
      if (fast) {
        progress("업체 연락처 확인 중…");
        const phones = await phoneBook();
        return { status: "ok", payload: { v: 1, ver: chrome.runtime.getManifest().version, via: "api", period: from + " ~ " + to, days, every: !!every, roads: true, gu: "", total: fast.total, reports: fast.reports, records: fast.records, phones } };
      }
      progress("빠른 방법이 안 되어 화면을 하나씩 읽는 방법으로 가져옵니다…");
      await sleep(2500);                      // 방금 누른 검색이 끝날 때까지 기다림
    }

    // 검색을 눌러도 협회 서버 응답이 늦으면, 검색 전 화면(조회건수 0건)을 결과로 잘못 읽는 일이 있었음.
    // 그래서 ① 화면이 바뀌는 것을 보거나 ② 충분히(8초) 기다린 뒤에야 결과로 인정하고,
    // 날짜가 바뀌어 있거나 고른 날짜의 보고서가 0건이면 자동으로 다시 검색함 (최대 3번)
    const TRIES = 3;
    let total = -1, all = new Map(), reports = [];
    for (let attempt = 1; attempt <= TRIES; attempt++) {
      progress((attempt === 1 ? "조회 중… " : "결과가 비어 다시 조회하는 중… (" + attempt + "/" + TRIES + ") ") + "(신청일자 " + from + " ~ " + to + ")");
      closePopups();
      const fresh = [...document.querySelectorAll("input")].filter(i => /^\d{4}\.\d{2}\.\d{2}$/.test(i.value) && !i.disabled && i.offsetParent);
      if (fresh.length >= 2) ins = fresh;      // 화면이 다시 그려졌으면 날짜 칸을 새로 찾음
      vp = document.querySelector("#grid .slick-viewport") || document.querySelector(".slick-viewport") || vp;
      btn = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "검색" && b.offsetParent) || btn;
      const sel = [...document.querySelectorAll("select")].find(s => [...s.options].some(is500));
      if (sel && !is500(sel.options[sel.selectedIndex] || {})) {
        sel.value = [...sel.options].find(is500).value; sel.dispatchEvent(new Event("change", { bubbles: true }));
        await sleep(1500);                     // 목록 개수를 바꾸면 협회 화면이 저절로 다시 검색하므로 끝날 때까지 기다림
      }
      set(ins[0], from); set(ins[1], to);
      await sleep(300);
      if (!datesOk()) { set(ins[0], from); set(ins[1], to); await sleep(300); }   // 화면이 날짜를 되돌린 경우 한 번 더
      const before = stamp(), t0 = Date.now();
      btn.click();
      await sleep(1500);
      closePopups();
      total = -1;
      let last = "", same = 0;
      for (let k = 0; k < 75; k++) {           // 최대 약 30초
        if (k % 5 === 4) closePopups();
        const n = countNow(), now = n >= 0 ? stamp() : "";
        same = now && now === last ? same + 1 : 0; last = now;
        const changed = now && now !== before, waited = Date.now() - t0 > 8000;
        const rowsOk = n === 0 || vp.querySelectorAll(".slick-row").length;
        if (n >= 0 && same >= 2 && rowsOk && (changed || waited)) { total = n; break; }
        await sleep(400);
      }
      if (total < 0) { if (attempt < TRIES) continue; throw new Error("조회 결과를 읽지 못했습니다."); }
      if (!datesOk()) { if (attempt < TRIES) continue; throw new Error("협회 화면의 조회 날짜가 바뀌어 있습니다. 다시 눌러 주세요."); }
      all = new Map();
      const harvest = () => vp.querySelectorAll(".slick-row").forEach(r => { const c = cellsOf(r); if (/^\d{8}-\d\d$/.test(c[0])) all.set(c.join("|"), c); });
      for (let pass = 0; pass < 4 && all.size < total; pass++) {   // 화면에 보이는 줄만 그려지므로 천천히 여러 번 훑음
        await goto(vp, 0);
        for (let k = 0; k < 400; k++) {
          harvest();
          if (vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 2) break;
          await goto(vp, vp.scrollTop + Math.max(40, Math.floor(vp.clientHeight / 2)));
        }
        await sleep(400); harvest();
      }
      if (all.size !== total) { if (attempt < TRIES) continue; throw new Error("조회 " + total + "건 중 " + all.size + "건만 읽혔습니다. 협회 탭에서 페이지당 목록이 500인지 확인하고 다시 눌러 주세요."); }
      reports = every ? [...all.values()] : [...all.values()].filter(c => days.includes(c[2]));
      if (reports.length || (every && total === 0 && attempt > 1)) break;   // 0건이면 정말 없는지 한 번 더 검색해 확인
    }
    const parse = () => {
      const t = document.body.innerText, a = t.indexOf("점검\n구분\n"), b = t.indexOf("※ 해당 대상물명을 클릭");
      if (a < 0 || b < a) return [];
      const L = t.slice(a + 6, b).split("\n").map(x => x.trim()).filter(Boolean), o = [];
      for (let i = 0; i + 9 < L.length; i += 10) o.push(L.slice(i, i + 10));
      return o;
    };
    const records = []; let prev = "";
    for (let n = 0; n < reports.length; n++) {
      const rep = reports[n];
      closePopups();
      progress("대상물 확인 중… " + (n + 1) + " / " + reports.length + " (" + rep[4] + ")");
      if (n === 0) await goto(vp, 0);         // 첫 신청서만 맨 위에서 시작, 그다음부터는 이어서 아래로
      const key = rep.join("|");
      const row = await findRow(vp, r => cellsOf(r).join("|") === key);
      if (!row) throw new Error(rep[0] + " 행을 찾지 못했습니다.");
      row.querySelector(".slick-cell").click();
      let items = [];
      for (let k = 0; k < 25; k++) { await sleep(150); items = parse(); if (items.length && JSON.stringify(items) !== prev) break; }
      if (!items.length) throw new Error(rep[0] + " 대상물 목록을 읽지 못했습니다.");
      prev = JSON.stringify(items);
      const want = (rep[4].match(/외\s*(\d+)\s*건/) || [])[1];
      if (want && items.length !== +want + 1) throw new Error(rep[0] + ": '" + rep[4] + "'인데 대상물 " + items.length + "개만 읽혔습니다.");
      const need = every && gu ? items.map(x => { const g = guOf(x[1]); return !g || g === gu; }) : null;   // 구를 알 수 없으면 확인함
      const roads = every && !wantRoads ? [] : need && !need.some(Boolean) ? [] : await roadsFor(items, need);   // 도로명주소가 필요 없을 때만 건너뛰어 빠르게
      items.forEach((x, i) => records.push({ end: rep[2].replace(/\./g, "-"), serial: rep[0], company: rep[6], name: x[0], address: x[1], road: roads[i] || "", use: x[2], kind: x[9] }));
    }
    progress("업체 연락처 확인 중…");
    const phones = await phoneBook();
    return { status: "ok", payload: { v: 1, ver: chrome.runtime.getManifest().version, period: from + " ~ " + to, days, every: !!every, roads: !every || !!wantRoads, gu: every ? gu : "", total, reports: reports.length, records, phones } };
  }

  // 로그인한 채로 협회 화면이 열리면 알려 줍니다 (로그인 기다리는 중에 씀)
  const hello = () => {
    try { chrome.runtime.sendMessage({ type: "hello", loggedIn: /로그인하셨습니다/.test(document.body.innerText) }).catch(() => {}); } catch (e) {}
  };
  hello(); setTimeout(hello, 2500); setTimeout(hello, 6000);

  chrome.runtime.onMessage.addListener((msg, _sender, send) => {
    if (!msg) return;
    if (msg.cmd === "ping") { send(true); return; }
    if (msg.cmd === "scrape") {
      scrape(msg).then(send).catch(e => send({ status: "error", message: String((e && e.message) || e) }));
      return true;
    }
  });
})();
