/* عامل الخدمة لنسخة الويب: يحفظ الصفحة وملفاتها للعمل دون إنترنت، ويجلب من مستودع المحتوى ما لم يُبنَ معها
   (مثل التطبيق: data/ img/ wallpapers/ …)، ويعرض إشعارات الأذان التي يرسلها الخادم (Web Push). */
const V = 'mrcal-web-569b';
const RAW = 'https://raw.githubusercontent.com/tenyekat-design/rimcalendar-content/calendar-content/';
const SHELL = ['./', 'index.html', 'shim.js', 'noble.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// the repository serves scripts as text/plain with nosniff, which Safari refuses to run: say what they are
const typed = rel => async x => x.ok && /\.js$/.test(rel) ? new Response(await x.blob(), { headers: { 'content-type': 'text/javascript; charset=utf-8' } }) : x;
const scope = () => new URL(self.registration.scope);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), base = scope();
  if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const rel = u.pathname.slice(base.pathname.length);
  // the page itself: the network first (a new build shows at once), the cache when offline
  if (rel === '' || rel === 'index.html') {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; }
    // not built with the page: the content repository has it (as the app's Content.intercept)
    if (res.status === 404 && /^(data|img|wallpapers|depth|nmg|nmx)\//.test(rel))
      return fetch(RAW + rel).then(typed(rel)).then(x => { if (x.ok) { const c = x.clone(); caches.open(V).then(y => y.put(r, c)); } return x; });
    return res;
  })));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { ti: e.data && e.data.text() }; }
  const title = d.ti || 'التقويم الموريتاني';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.b || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'adhan', renotify: true, lang: 'ar', dir: 'rtl',
    data: { url: d.url || ('./#adhan=' + (d.k || (d.f ? 'fajr' : 'x'))) }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.navigate(url); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
