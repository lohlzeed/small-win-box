// Service Worker: เก็บไฟล์แอปไว้ในเครื่อง เพื่อให้เปิดได้แม้ไม่มีอินเทอร์เน็ต
// ถ้าเพิ่มไฟล์ใหม่ ให้ใส่ชื่อใน APP_FILES และเปลี่ยนเลขเวอร์ชันของ CACHE_NAME
const CACHE_PREFIX = 'small-win-';
const CACHE_NAME = `${CACHE_PREFIX}v4`;
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Mali:wght@400;600;700&display=swap';

const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/messages.js',
  './js/storage.js',
  './js/sound.js',
  './js/jar.js',
  './js/summary.js',
  './js/app.js',
  './js/backup.js',
  './js/pwa.js',
  './assets/star.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/github-pages-qr.png'
];

// เก็บฟอนต์ไว้ด้วย ถ้าโหลดไม่ได้ก็ไม่เป็นไร แอปจะใช้ฟอนต์ของเครื่องแทน
async function cacheFonts(cache) {
  try {
    const response = await fetch(FONT_CSS);
    if (!response.ok) return;
    const css = await response.clone().text();
    await cache.put(FONT_CSS, response);
    const files = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((match) => match[1]);
    await cache.addAll(files);
  } catch (error) {
    // ข้ามไป
  }
}

// ติดตั้ง: ดาวน์โหลดไฟล์ทั้งหมดมาเก็บไว้
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map((file) => new Request(file, { cache: 'reload' })));
    await cacheFonts(cache);
    await self.skipWaiting();
  })());
});

// เปิดใช้งาน: ลบแคชเวอร์ชันเก่าของแอปนี้ (ไม่แตะแคชของเว็บอื่น)
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// ไฟล์ของแอป: ลองโหลดจากเน็ตก่อน (จะได้เวอร์ชันล่าสุด) ถ้าไม่ได้ค่อยใช้แคช
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    if (response.ok) {
      await cache.put(request, response.clone());
      return response;
    }
    return (await cache.match(request, { ignoreSearch: true })) || response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    return saved || Response.error();
  }
}

// ฟอนต์ไม่ค่อยเปลี่ยน: ใช้แคชก่อน
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') await cache.put(request.url, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(event.request));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(event.request));
  }
});
