/* Offline cache only for the public application files; no room data or network traffic. */
const CACHE='la-taula-v21';
const ASSETS=['paraula.html','paraula-game.js','pirata-mascota.webp','stats-config.js','telemetry.js','botifarra-polish.css','brisca-polish.css','index.html','solo.html','online.html','botifarra.html','impostor.html','impostor-icon.png','style.css','app.js','engine.js','deck.js','online.js','protocol.js','relay.js','relay-config.js','botifarra-style.css','botifarra-app.js','botifarra-engine.js','botifarra-protocol.js','botifarra-deck.js','taula-ui.css','taula-ui.js','taula-shell.js','taula-qrcode.js','taula.webmanifest','taula-icon-192.png','taula-icon-512.png','veu-icon.png','remena-botifarra-3d.png','remena-brisca-3d.png','remena-impostor-3d.png','remena-veu-3d.png','mena-display.woff2','mena-text.woff2','veu.html'];
const LAZY=['veu.html','veu-assets.js','veu-bank-1.js','veu-bank-2.js'];
const scope=new URL(self.registration.scope),canonical=p=>new URL(p,scope).href,allowed=new Set([...ASSETS,...LAZY].map(canonical));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(x=>new Request(canonical(x),{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);for(const k of await caches.keys())if(k.startsWith('la-taula-')&&k!==CACHE){const previous=await caches.open(k);for(const key of LAZY.filter(x=>x!=='veu.html')){const old=await previous.match(canonical(key));if(old&&!await cache.match(canonical(key)))await cache.put(canonical(key),old)}await caches.delete(k)};await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const u=new URL(event.request.url);if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 u.search='';u.hash='';if(u.href===scope.href)u.href=canonical('index.html');
 if(!allowed.has(u.href))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);async function fallback(){if(u.href===canonical('veu.html')){for(const asset of LAZY)if(!await cache.match(canonical(asset)))return new Response('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><html lang="ca"><body style="font:18px system-ui;background:#102e28;color:#fff4d5;padding:30px"><h1>La Veu al Revés</h1><p>La primera vegada cal obrir aquest joc amb connexió a internet per descarregar les veus. Després ja hi podràs jugar sense connexió.</p><a href="./?v=18" style="color:#ffe0a2">Torna a Remena!</a></body></html>',{headers:{'content-type':'text/html;charset=utf-8'}})}return await cache.match(u.href)||Response.error()}try{const result=await fetch(event.request,{cache:"no-cache"});if(result.ok&&result.type==='basic'){await cache.put(u.href,result.clone());return result}if(result.ok)return result;return await fallback()}catch{return await fallback()}})())
});

