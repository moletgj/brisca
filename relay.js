/* WSS transport with encrypted end-to-end game messages. No player data stored on relay. */
(function(){
'use strict';
const cfg=window.BRISCA_RELAY_CONFIG;
const enc=new TextEncoder(),dec=new TextDecoder();
const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
const b64=b=>{let s='';const a=new Uint8Array(b);for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')};
const unb64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
class Relay {
 constructor({room,key,role,hostSecret,onReady,onPeer,onMessage,onError,onClose}){
  Object.assign(this,{room,key,role,hostSecret,onReady,onPeer,onMessage,onError,onClose});
  this.open=false;this.closed=false;this.out=Promise.resolve();this.input=Promise.resolve();
 }
 async connect(){
  if(!cfg?.url)throw Error('El relé encara no està configurat.');
  this.aes=await crypto.subtle.importKey('raw',bytes(this.key),{name:'AES-GCM'},false,['encrypt','decrypt']);
  this.guestProof=await hash('brisca-guest:'+this.key);if(this.role==='host')this.hostProof=await hash('brisca-host:'+this.hostSecret);
  if(this.closed)return;
  const u=new URL(cfg.url);if(u.protocol!=='wss:'&&!(u.protocol==='ws:'&&['127.0.0.1','localhost'].includes(u.hostname)))throw Error('Adreça de connexió no segura');
  u.pathname='/room/'+this.room;
  let ws=this.ws=new WebSocket(u);
  ws.onopen=()=>{if(this.closed)return;ws.send(JSON.stringify({t:'register',role:this.role,guestProof:this.guestProof,clientId:window.RemenaRecovery?.clientId(this.room,this.role)||undefined,...(this.hostProof?{hostProof:this.hostProof}:{})}))};
  ws.onmessage=e=>{this.input=this.input.then(()=>this.receive(e.data)).catch(()=>this.onError?.('missatge-no-vàlid'))};
  ws.onerror=()=>{if(!this.closed)this.onError?.('network')};
  ws.onclose=()=>{this.open=false;clearTimeout(this.deadline);clearInterval(this.ping);if(!this.closed&&!this.terminalError)this.onClose?.()};
  this.deadline=setTimeout(()=>{if(!this.open&&!this.closed){this.onError?.('timeout');this.close()}},12000)
 }
 async receive(raw){
  if(this.closed)return;let m=JSON.parse(raw);
  if(m.t==='ready'){clearTimeout(this.deadline);this.open=true;this.ping=setInterval(()=>{if(this.open)this.ws.send('{"t":"ping"}')},30000);this.onReady?.(!!m.peer);return}
  if(m.t==='peer-online'||m.t==='peer-offline'){this.onPeer?.(m.t==='peer-online');return}
  if(m.t==='error'){if(!this.open)this.terminalError=true;this.onError?.(m.code);return}
  if(m.t==='data'&&this.open){let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(m.iv),additionalData:enc.encode('brisca-v1:'+this.room+':'+(this.role==='host'?'guest':'host'))},this.aes,unb64(m.payload));this.onMessage?.(JSON.parse(dec.decode(plain)))}
 }
 send(m){
  if(!this.open||this.closed)return false;
  this.out=this.out.then(async()=>{if(this.closed||!this.open)return;const iv=crypto.getRandomValues(new Uint8Array(12));let payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('brisca-v1:'+this.room+':'+this.role)},this.aes,enc.encode(JSON.stringify(m)));if(this.open&&!this.closed)this.ws.send(JSON.stringify({t:'data',iv:b64(iv),payload:b64(payload)}))}).catch(()=>this.onError?.('network'));
  return true
 }
 close(){this.closed=true;this.open=false;clearTimeout(this.deadline);clearInterval(this.ping);try{this.ws?.close()}catch{}}
}
window.BriscaRelay=Relay;
})();

