// Hors connexion : garde la dernière version de la page (données chiffrées) et les icônes.
const C='tarifs-cc-v8', FILES=['./','./index.html','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const U=new URL(e.request.url);
  if(e.request.method!=='GET'||U.origin!==location.origin||/\/factures\//.test(U.pathname))return;   // factures : jamais gardées en cache
  // 17/12/2026 : tarifs PDF (chiffrés) gardés une fois ouverts, pour les relire sans réseau ; réseau d'abord
  if(/\/tarifs\//.test(U.pathname)){e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));return}
  // 17/12/2026 : réseau d'abord, mais en requête conditionnelle (no-cache : 304 si rien n'a changé, au lieu de retélécharger 2,4 Mo) ;
  // si le réseau traîne plus de 4 s (4G faible), on ouvre la copie gardée et on prévient l'appli quand une version plus récente est arrivée
  const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r});
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(old=>{
    if(!old)return net.catch(()=>caches.match('./index.html'));
    let late=false;
    const slow=new Promise(ok=>setTimeout(()=>{late=true;ok(old)},4000));
    net.then(r=>{if(!late||!r.ok)return;const v=x=>x.headers.get('etag')||x.headers.get('last-modified')||'';if(v(r)&&v(r)!==v(old))self.clients.matchAll({type:'window'}).then(L=>L.forEach(c=>c.postMessage({stale:1})))}).catch(()=>{});
    return Promise.race([net.catch(()=>old),slow]);
  }));
});
// Notifications (Web Push) : message, agenda, planning transport, demandes admin, agents.
// 10/12/2026 : chaque notification est rangée dans la base locale cc_ntf, relue par l'appli (modules/ntf.js) : historique + bon écran,
// même quand l'iPhone relance l'appli sans transmettre l'adresse ou le message.
const ndb=()=>new Promise((ok,ko)=>{const r=indexedDB.open('cc_ntf',1);r.onupgradeneeded=()=>{r.result.createObjectStore('n',{keyPath:'id'});r.result.createObjectStore('k',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const nput=(st,o)=>ndb().then(db=>new Promise((ok,ko)=>{const t=db.transaction(st,'readwrite'),s=t.objectStore(st);s.put(o);
  if(st==='n'){const q=s.getAll();q.onsuccess=()=>q.result.sort((a,b)=>b.t-a.t).slice(100).forEach(x=>s.delete(x.id))}
  t.oncomplete=()=>{db.close();ok()};t.onerror=t.onabort=()=>{db.close();ko(t.error)}})).catch(()=>{});
const wins=()=>self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.filter(x=>x.url.startsWith(self.registration.scope)));
async function onPush(d){const x={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),t:Date.now(),title:d.title||'Côté Carrelage',body:d.body||'Nouvelle notification',url:d.url||'./',seen:0};
  await Promise.all([self.registration.showNotification(x.title,{body:x.body,tag:d.tag||undefined,icon:'./icon-192.png',badge:'./icon-192.png',data:{url:x.url,nid:x.id,title:x.title,body:x.body}}),nput('n',x)]);
  (await wins()).forEach(c=>c.postMessage({ntf:1}))}
async function onClick(D){const u=new URL(D.url||'./',self.registration.scope).href;
  const sv=nput('k',{id:'go',t:Date.now(),url:u,nid:D.nid||'',title:D.title||'',body:D.body||''});   // lancé avant, attendu après : focus/openWindow doivent suivre le toucher
  const L=await wins(),c=L.find(x=>x.focused)||L.find(x=>x.visibilityState==='visible')||L[0];let ok=false;
  if(c){try{await c.focus();ok=true}catch(x){}}
  if(!ok){try{await self.clients.openWindow(u)}catch(x){}}
  await sv;if(c){c.postMessage({nav:u});await new Promise(r=>setTimeout(r,1200));c.postMessage({nav:u})}}
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}e.waitUntil(onPush(d||{}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(onClick(e.notification.data||{}))});
