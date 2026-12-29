const V='dailyfit-14',LIB='dailylib-1',F=['./','index.html','style.css','app.js','looks.js','taste.js','shoes.js','feet.js','me.js','clean.js','manifest.webmanifest','icon-180.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('dailyfit-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// the cut-out model is large, so it is fetched on first use and then kept for offline use
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(async r=>{if(r)return r;const n=await fetch(e.request);if(n.ok&&u.pathname.includes('/lib/')){const c=await caches.open(LIB);await c.put(e.request,n.clone())}return n}))});
