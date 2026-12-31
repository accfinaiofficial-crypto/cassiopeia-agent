/* Keeps only the offline cat page. Everything else always comes from the internet. */
const C='cass-offline-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['/offline.html','/cat.js'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.mode==='navigate')e.respondWith(fetch(r).catch(()=>caches.match('/offline.html')));
 else if(new URL(r.url).pathname==='/cat.js')e.respondWith(fetch(r).catch(()=>caches.match('/cat.js')));
});
