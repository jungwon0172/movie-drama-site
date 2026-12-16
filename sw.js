/* 오늘의 상영표 — 서비스 워커 (홈 화면 설치·오프라인 열람)
   VERSION 은 _tools/build.mjs 가 실행될 때마다 자동으로 바뀝니다. */
const VERSION = 'v2026-12-16-mxpmwvxi';
const CACHE = 'sang-' + VERSION;
const CORE = ['/', '/style.css', '/js/boot.js', '/js/card.js', '/js/app.js', '/data/titles.json', '/data/moods.json', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-512.png', '/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('sang-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 광고·폰트·유튜브 등 외부 요청은 건드리지 않음
  // 페이지와 작품 데이터: 네트워크 우선(최신), 실패 시 캐시
  if (req.mode === 'navigate' || url.pathname.startsWith('/data/')) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('/'))));
    return;
  }
  // 그 밖의 정적 파일: 캐시 우선, 없으면 받아서 저장
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
