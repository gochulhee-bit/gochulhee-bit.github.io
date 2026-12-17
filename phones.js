// 협회 업체 연락처 수첩
// 확장프로그램이 협회 '업체 및 기술자관리' 목록에서 업체명·전화번호만 받아 오면 이 브라우저에 기억해 두고,
// 자체점검·배치 페이지에서 업체 연락처 칸을 채우는 데 씁니다. 서버로 보내지 않습니다.
(() => {
  const KEY = "kfma.phones.v1";
  const norm = s => String(s || "").replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|\(합\)|합자회사|\(사\)|사단법인|[\s()[\]·.,\-]/g, "").toLowerCase();
  const area = a => String(a || "").trim().split(/\s+/).slice(0, 2).join(" ");      // 시·도 + 시·군·구
  let map = null, at = 0;
  function index(list) {
    map = new Map();
    for (const [name, tel, stat, where] of list) {
      const k = norm(name); if (!k) continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push({ tel, active: stat === "01", where });
    }
  }
  function load() {
    if (map) return map;
    map = new Map();
    try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && Array.isArray(d.list)) { index(d.list); at = +d.at || 0; } } catch {}
    return map;
  }
  window.kfmaPhones = {
    // [업체명, 전화번호, 상태코드, 지역] 목록을 기억함
    save(list) {
      if (!Array.isArray(list) || !list.length || list.length > 20000) return 0;
      const clean = list.filter(x => Array.isArray(x) && typeof x[0] === "string" && x[0].trim() && /^[\d-]{7,15}$/.test(String(x[1] || "").trim()))
        .map(x => [x[0].trim().slice(0, 100), String(x[1]).trim(), String(x[2] || "").slice(0, 4), String(x[3] || "").slice(0, 40)]);
      if (!clean.length) return 0;
      index(clean); at = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify({ at, list: clean })); } catch {}
      return clean.length;
    },
    // 업체명으로 전화번호를 찾음. 이름이 같은 업체가 여럿이면 영업 중인 곳 → 대상물과 같은 구 → 같은 시·도 순으로 고름
    of(company, address) {
      const all = load().get(norm(company));
      if (!all) return "";
      let c = all.filter(x => x.active); if (!c.length) c = all;
      const tels = l => [...new Set(l.map(x => x.tel))];
      if (tels(c).length === 1) return c[0].tel;
      const a = area(address), sido = a.split(" ")[0].slice(0, 2);
      for (const f of [x => x.where === a, x => x.where.slice(0, 2) === sido]) {
        const b = c.filter(f);
        if (b.length && tels(b).length === 1) return b[0].tel;
      }
      return tels(c).join(" / ");
    },
    count() { return load().size; },
    savedAt() { load(); return at; }
  };
})();
