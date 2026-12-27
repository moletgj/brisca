/* Recovery checkpoints are private to this browser and player. Cloudflare receives only ciphertext. */
(function(){
'use strict';
const GAMES=['brisca-online','botifarra-online','memory-online','flota-online','qui-online'];
const PREFIX='remena-recovery-v1:',TTL=24*60*60*1000,MAX=112000;
const enc=new TextEncoder(),dec=new TextDecoder(),hexRe=/^[0-9a-f]{32}$/,secretRe=/^[0-9a-f]{64}$/;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join(''),rand=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
const b64=b=>{let s='';for(let i=0;i<b.length;i+=4096)s+=String.fromCharCode(...b.subarray(i,i+4096));return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')};
const unb64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const unset=k=>{try{localStorage.removeItem(k)}catch{}};
const metadata=g=>PREFIX+g+':meta',record=g=>PREFIX+g,identity=(room,role)=>PREFIX+'identity:'+room+':'+role;
const pending=new Map(),chains=new Map(),recent=new Map();
const valid=(g,s)=>GAMES.includes(g)&&s&&['host','guest'].includes(s.role)&&hexRe.test(s.room||'')&&hexRe.test(s.key||'')&&(s.role==='guest'||hexRe.test(s.secret||''));
const same=(a,b)=>a&&b&&a.room===b.room&&a.role===b.role;
const rev=s=>Number.isSafeInteger(s?.rev)?s.rev:null;
function metaFor(g,s){
 const old=read(metadata(g));if(same(old,s)&&secretRe.test(old.recoverySecret||'')&&old.expires>Date.now())return old;
 return {room:s.room,key:s.key,secret:s.secret||null,role:s.role,recoverySecret:rand(32),seq:0,timestamp:Date.now(),expires:Date.now()+TTL};
}
function endpoint(m){const u=new URL(window.BRISCA_RELAY_CONFIG?.url||'https://brisca-relay.healthy-patient.workers.dev');if(u.protocol==='wss:')u.protocol='https:';else if(u.protocol==='ws:')u.protocol='http:';u.pathname='/room/'+m.room+'/checkpoint';u.search='';u.hash='';return u.href}
const aad=(g,m)=>enc.encode('remena-recovery-v1:'+g+':'+m.room+':'+m.role);
async function request(g,m,op,extra={}){
 const proof=await hash(m.role==='host'?'brisca-host:'+m.secret:'brisca-guest:'+m.key);
 const backupId=await hash('remena-recovery-id:'+m.recoverySecret);
 const body=JSON.stringify({op,role:m.role,proof,backupId,clientId:clientId(m.room,m.role),...extra});
 const r=await fetch(endpoint(m),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',body,keepalive:body.length<60000});
 if(!r.ok)throw Error('recovery '+r.status);return r.json();
}
function dispatch(g){
 const job=pending.get(g);if(!job)return;pending.delete(g);const previous=chains.get(g)||Promise.resolve();
 const chain=previous.catch(()=>{}).then(async()=>{
  if(job.op==='delete'){await request(g,job.meta,'delete');return}
  if(!same(read(metadata(g)),job.meta)||read(metadata(g))?.recoverySecret!==job.meta.recoverySecret)return;
  const {meta:m,state}=job;const key=await crypto.subtle.importKey('raw',bytes(m.recoverySecret),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));const payload=b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(g,m)},key,enc.encode(JSON.stringify(state)))));
  if(payload.length>MAX)return;
  await request(g,m,'put',{seq:m.seq,iv:b64(iv),payload});
 }).catch(()=>{if(job.op==='put'&&same(read(metadata(g)),job.meta)&&!pending.has(g))recent.set(g,job)}).finally(()=>{if(chains.get(g)===chain)chains.delete(g);if(pending.has(g))dispatch(g)});
 chains.set(g,chain);
}
function enqueue(g,job){recent.delete(g);pending.set(g,job);if(!chains.has(g))dispatch(g)}
function load(g){
 if(!GAMES.includes(g))return null;const item=read(record(g)),m=read(metadata(g));
 if(!m||m.expires<=Date.now()){unset(record(g));unset(metadata(g));return null}
 if(!item||item.expires<=Date.now()||!valid(g,item.state)||!same(m,item.state))return null;
 return item.state;
}
function save(g,s){
 if(!valid(g,s))return false;
 const old=load(g);if(same(old,s)&&rev(old)!==null&&rev(s)!==null&&rev(s)<rev(old))return false;
 let state;try{state=JSON.parse(JSON.stringify(s));if(old&&JSON.stringify(old)===JSON.stringify(state))return true}catch{return false}
 const m=metaFor(g,state);m.seq=Math.max(m.seq+1,Date.now()*1000);m.timestamp=Date.now();m.expires=m.timestamp+TTL;
 const ok=put(metadata(g),m)&&put(record(g),{expires:m.expires,seq:m.seq,state});
 if(ok)enqueue(g,{op:'put',meta:{...m},state});
 return ok;
}
async function restore(g){
 const local=load(g);if(local)return local;const m=read(metadata(g));if(!m||m.expires<=Date.now()||!secretRe.test(m.recoverySecret))return null;
 try{const r=await request(g,m,'get');if(!Number.isSafeInteger(r.seq)||r.seq<m.seq||typeof r.iv!=='string'||typeof r.payload!=='string')return null;
 const key=await crypto.subtle.importKey('raw',bytes(m.recoverySecret),'AES-GCM',false,['decrypt']);
 const state=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(r.iv),additionalData:aad(g,m)},key,unb64(r.payload))));
 if(!valid(g,state)||!same(state,m))return null;const current=read(metadata(g));if(!same(current,m)||current.recoverySecret!==m.recoverySecret||current.seq!==m.seq||load(g))return load(g);
 m.seq=r.seq;m.expires=Math.min(m.expires,r.expires||m.expires);put(metadata(g),m);put(record(g),{expires:m.expires,seq:m.seq,state});return state;
 }catch{return null}
}
function clear(g,room){if(!GAMES.includes(g))return;const m=read(metadata(g));if(room&&m?.room!==room)return;unset(record(g));unset(metadata(g));recent.delete(g);if(m&&secretRe.test(m.recoverySecret||''))enqueue(g,{op:'delete',meta:m})}
function clientId(room,role){if(!hexRe.test(room||'')||!['host','guest'].includes(role))return null;const k=identity(room,role);let v=read(k);if(!v||v.expires<=Date.now()||!hexRe.test(v.id)){v={id:rand(16),expires:Date.now()+TTL};put(k,v)}else{v.expires=Date.now()+TTL;put(k,v)}return v.id}
function hasMetadata(g){const m=read(metadata(g));return GAMES.includes(g)&&!!m&&m.expires>Date.now()&&secretRe.test(m.recoverySecret||'')}
function list(){return GAMES.flatMap(g=>{const s=load(g),m=read(metadata(g));return m&&hasMetadata(g)&&(!s||(!s.finished&&!s.completed&&!s.done))?[{game:g,updated:m.timestamp,expires:m.expires,role:m.role,remoteOnly:!s}]:[]})}
function retry(){for(const [g,j] of recent)if(same(read(metadata(g)),j.meta)&&!pending.has(g))enqueue(g,j)}
window.addEventListener('online',retry);
window.addEventListener('pageshow',retry);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)retry()});
window.RemenaRecovery=Object.freeze({save,load,restore,clear,list,clientId,hasMetadata});
})();
