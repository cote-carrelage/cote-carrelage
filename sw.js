// Hors connexion : garde la dernière version de la page (données chiffrées) et les icônes.
const C='tarifs-cc-v6', FILES=['./','./index.html','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const U=new URL(e.request.url);
  if(e.request.method!=='GET'||U.origin!==location.origin||U.pathname.includes('/tarifs/'))return;   // tarifs chiffrés : jamais gardés en cache
  // réseau d'abord (tarifs à jour), sinon la copie gardée
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
// Notifications (Web Push) : message, agenda, planning transport, demandes admin
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Côté Carrelage',{body:d.body||'Nouvelle notification',tag:d.tag||undefined,icon:'./icon-192.png',badge:'./icon-192.png',data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{const c=L.find(x=>new URL(x.url).origin===location.origin);
    if(c){try{await c.focus()}catch(x){}c.postMessage({nav:u});setTimeout(()=>c.postMessage({nav:u}),1200);return}return self.clients.openWindow(u)}))});
