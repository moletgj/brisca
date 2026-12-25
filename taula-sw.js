/* Offline cache only for the public application files; no room data or network traffic. */
const CACHE='la-taula-v8';
const ASSETS=['index.html','solo.html','online.html','botifarra.html','impostor.html','impostor-icon.png','style.css','app.js','engine.js','deck.js','online.js','protocol.js','relay.js','relay-config.js','botifarra-style.css','botifarra-app.js','botifarra-engine.js','botifarra-protocol.js','botifarra-deck.js','taula-ui.css','taula-ui.js','taula-shell.js','taula-qrcode.js','taula.webmanifest','taula-icon-192.png','taula-icon-512.png'];
const scope=new URL(self.registration.scope),canonical=p=>new URL(p,scope).href,allowed=new Set(ASSETS.map(canonical));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(x=>new Request(canonical(x),{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('la-taula-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const u=new URL(event.request.url);if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 u.search='';u.hash='';if(u.href===scope.href)u.href=canonical('index.html');
 if(!allowed.has(u.href))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const result=await fetch(event.request,{cache:"no-cache"});if(result.ok&&result.type==='basic'){await cache.put(u.href,result.clone());return result}if(result.ok)return result;return await cache.match(u.href)||result}catch{return await cache.match(u.href)||Response.error()}})())
});
