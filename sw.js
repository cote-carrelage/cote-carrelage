// Hors connexion : garde la dernière version de la page (données chiffrées) et les icônes.
const C='tarifs-cc-v7', FILES=['./','./index.html','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const U=new URL(e.request.url);
  if(e.request.method!=='GET'||U.origin!==location.origin||/\/(tarifs|factures)\//.test(U.pathname))return;   // tarifs chiffrés : jamais gardés en cache
  // réseau d'abord (tarifs à jour), sinon la copie gardée
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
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
