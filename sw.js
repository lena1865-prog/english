// 앱 파일은 처음 설치할 때만 받아 둡니다. 그 뒤로는 앱이 Wi-Fi 확인 후에만 새로 받습니다.
const C='english-app2',F=['./','index.html','lessons.json','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.has(C).then(h=>h||caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))).catch(x=>caches.delete(C).then(()=>{throw x})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('english-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.searchParams.has('update')||e.request.cache==='reload')return;
  e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
