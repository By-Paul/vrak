/* hors ligne : le réseau d'abord (donc toujours le dernier lexique), la copie gardée si le réseau manque ou traîne */
const C='traduire-1',F=['./','app.css','app.js','mots.js','archivo.woff2','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('traduire-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
  const net=fetch(r.mode==='navigate'?r.url:r,{cache:'no-cache'}).then(async a=>{if(a.ok){const c=await caches.open(C);await c.put(r.mode==='navigate'?'./':r,a.clone())}return a});
  e.waitUntil(net.catch(()=>{}));
  const kept=()=>caches.open(C).then(c=>c.match(r.mode==='navigate'?'./':r));
  e.respondWith(Promise.race([net,new Promise((_,no)=>setTimeout(no,3000))]).catch(async()=>await kept()||net))});
