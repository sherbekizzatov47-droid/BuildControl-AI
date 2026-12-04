const CACHE='buildcontrol-offline-1';
const SHELL=['/offline.html','/favicon.svg','/icon-192.png','/icon-512.png','/icon-maskable.png'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('buildcontrol-offline-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request, url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||request.mode!=='navigate')return;
 if(url.pathname!=='/'&&url.pathname!=='/pricing')return;
 event.respondWith(fetch(request).catch(()=>caches.match('/offline.html')));
});
