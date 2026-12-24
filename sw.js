// 앱용 서비스 워커
// 항상 인터넷에서 새로 받으므로, 홈페이지를 고치면 앱도 바로 최신이 됩니다.
// 다만 회사 인터넷에서 이 주소(github.io) 연결이 가끔 끊기거나 너무 느리면(5초),
// 마지막으로 받아 둔 화면을 대신 보여 줍니다. (달력·메모 자료는 다른 서버라 그대로 동작)
// 저장하는 것은 이 홈페이지의 화면 파일(html·js·그림)뿐입니다. 자료·사진·협회 정보는 저장하지 않습니다.
const CACHE = "site-v1";
const PAGES = ["./", "index.html", "batch.html", "calendar.html", "form.html", "postpone.html", "sms.html", "convert.html", "memo.html",
  "manifest.webmanifest", "manifest-jachae.webmanifest", "app/icon-192.png", "app/icon-512.png", "app/apple-touch-icon.png"];
const WAIT = 5000;

self.addEventListener("install", e => {
  self.skipWaiting();
  // 각 화면과 화면이 쓰는 스크립트(theme.js?v=… 등)를 미리 받아 둠. 하나가 실패해도 나머지는 저장
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const p of PAGES) {
      try {
        const r = await fetch(p, { cache: "no-store" });
        if (!r.ok) continue;
        await c.put(p, r.clone());
        if (/\.html$|\/$/.test(p)) {
          const html = await r.text();
          for (const m of html.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css|png)(?:\?v=\d+)?)"/g)) {
            try { const a = await fetch(m[1], { cache: "no-store" }); if (a.ok) await c.put(m[1], a); } catch {}
          }
        }
      } catch {}
    }
  })());
});

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;              // 다른 서버(자료 서버·글꼴 등)는 건드리지 않음
  if (!/\.(html|js|css|png|webmanifest)$/.test(url.pathname) && !url.pathname.endsWith("/")) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()).catch(() => {}); return r; });
    const late = new Promise(res => setTimeout(res, WAIT, "late"));
    try {
      const r = await Promise.race([net, late]);
      if (r !== "late") return r;                                                    // 보통은 여기: 인터넷에서 받은 최신 화면
    } catch {}
    // 연결이 끊겼거나 5초가 넘으면 저장해 둔 화면
    const hit = await c.match(req) || await c.match(req, { ignoreSearch: true })
      || (req.mode === "navigate" ? await c.match(url.pathname.split("/").pop() || "index.html") || await c.match("index.html") : null);
    if (hit) return hit;
    return net;                                                                      // 저장된 것도 없으면 끝까지 인터넷을 기다림
  })());
});
