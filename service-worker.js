// Service Worker: เก็บไฟล์แอปไว้ในเครื่อง เพื่อให้เปิดได้แม้ไม่มีอินเทอร์เน็ต
// ถ้าเพิ่มไฟล์ใหม่ ให้ใส่ชื่อใน APP_FILES และเปลี่ยนเลขเวอร์ชันของ CACHE_NAME
// ไฟล์เสียงแยกแคชไว้ ชื่อไฟล์เปลี่ยนตามเนื้อหา จึงไม่ต้องเปลี่ยนเลข AUDIO_CACHE เมื่ออัปเดตแอป
const CACHE_PREFIX = 'small-win-';
const CACHE_NAME = `${CACHE_PREFIX}v7`;
const AUDIO_CACHE = `${CACHE_PREFIX}audio-v1`;
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Mali:wght@400;600;700&display=swap';

const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/messages.js',
  './js/storage.js',
  './js/cheer-audio.js',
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

const AUDIO_FILES = [
  // เสียงคำชม: เริ่ม
  './assets/audio/study-01-d0cae8.mp3',
  './assets/audio/study-02-034f76.mp3',
  './assets/audio/study-03-cdc4d9.mp3',
  './assets/audio/study-04-f2478a.mp3',
  './assets/audio/study-05-c8641b.mp3',
  './assets/audio/study-06-b45d61.mp3',
  './assets/audio/study-07-d68428.mp3',
  './assets/audio/study-08-9153a1.mp3',
  './assets/audio/study-09-d78300.mp3',
  './assets/audio/study-10-c2fc74.mp3',
  './assets/audio/self-01-4a3144.mp3',
  './assets/audio/self-02-2915e0.mp3',
  './assets/audio/self-03-80823c.mp3',
  './assets/audio/self-04-87f0f2.mp3',
  './assets/audio/self-05-9d052b.mp3',
  './assets/audio/self-06-78e557.mp3',
  './assets/audio/self-07-2b460a.mp3',
  './assets/audio/self-08-807022.mp3',
  './assets/audio/self-09-8e028a.mp3',
  './assets/audio/self-10-31b1cd.mp3',
  './assets/audio/kind-01-3451bf.mp3',
  './assets/audio/kind-02-121179.mp3',
  './assets/audio/kind-03-805be7.mp3',
  './assets/audio/kind-04-4d357c.mp3',
  './assets/audio/kind-05-a67b09.mp3',
  './assets/audio/kind-06-885742.mp3',
  './assets/audio/kind-07-db23fa.mp3',
  './assets/audio/kind-08-fb77a1.mp3',
  './assets/audio/kind-09-12bd9e.mp3',
  './assets/audio/kind-10-003ff7.mp3',
  './assets/audio/rest-01-803c38.mp3',
  './assets/audio/rest-02-e6b6f3.mp3',
  './assets/audio/rest-03-93770b.mp3',
  './assets/audio/rest-04-858598.mp3',
  './assets/audio/rest-05-f6429b.mp3',
  './assets/audio/rest-06-d1b0f6.mp3',
  './assets/audio/rest-07-d56393.mp3',
  './assets/audio/rest-08-80b29f.mp3',
  './assets/audio/rest-09-34c01d.mp3',
  './assets/audio/rest-10-b750cf.mp3',
  // เสียงคำชม: จบ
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

// เก็บเฉพาะไฟล์เสียงที่ยังไม่มี ถ้ามีในแคชเก่าอยู่แล้วก็คัดลอกมา ไม่ต้องโหลดใหม่
async function cacheAudio() {
  const cache = await caches.open(AUDIO_CACHE);
  await Promise.all(AUDIO_FILES.map(async (file) => {
    if (await cache.match(file)) return;
    const old = await caches.match(file);
    if (old) await cache.put(file, old);
    else await cache.add(new Request(file, { cache: 'reload' }));
  }));
}

// ติดตั้ง: ดาวน์โหลดไฟล์ทั้งหมดมาเก็บไว้
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map((file) => new Request(file, { cache: 'reload' })));
    await cacheFonts(cache);
    await cacheAudio();
    await self.skipWaiting();
  })());
});

// เปิดใช้งาน: ลบแคชเวอร์ชันเก่าของแอปนี้ (ไม่แตะแคชของเว็บอื่น)
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME && name !== AUDIO_CACHE)
      .map((name) => caches.delete(name)));
    // ลบไฟล์เสียงที่ไม่ใช้แล้ว
    const audio = await caches.open(AUDIO_CACHE);
    const wanted = new Set(AUDIO_FILES.map((file) => new URL(file, self.location).href));
    const saved = await audio.keys();
    await Promise.all(saved.filter((r) => !wanted.has(r.url)).map((r) => audio.delete(r)));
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

// ฟอนต์และไฟล์เสียงไม่ค่อยเปลี่ยน: ใช้แคชก่อน จะได้เล่นได้ทันที
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') await cache.put(request.url, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname.includes('/assets/audio/')) {
    event.respondWith(cacheFirst(event.request, AUDIO_CACHE));
  } else if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(event.request));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(event.request, CACHE_NAME));
  }
});
