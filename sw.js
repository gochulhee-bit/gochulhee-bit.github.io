// 앱 설치에 필요한 최소한의 서비스 워커입니다.
// 화면을 따로 저장해 두지 않고 항상 인터넷에서 새로 받으므로, 홈페이지를 고치면 앱도 바로 최신이 됩니다.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});   // 아무것도 가로채지 않음 (브라우저가 평소대로 받음)
