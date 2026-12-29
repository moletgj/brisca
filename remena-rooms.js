(function(global){
'use strict';
const limits={botifarra:4,conquesta:6}, C=global.crypto, enc=new TextEncoder(),dec=new TextDecoder(),STORE='remena-game-room-v1:',TTL=86400000;
const random=n=>C.getRandomValues(new Uint8Array(n)), hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join(''), b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
const hash=async s=>hex(new Uint8Array(await C.subtle.digest('SHA-256',enc.encode(s))));
const err=(code)=>Object.assign(new Error(code),{code});
const save=(game,data)=>localStorage.setItem(STORE+game,JSON.stringify(data));
const get=game=>{try{let d=JSON.parse(localStorage.getItem(STORE+game)||'null');return d&&d.expires>Date.now()?d:null}catch{return null}};
function endpoint(value){let u;try{u=new URL(value||global.REMENA_ROOMS_ENDPOINT||'')}catch{throw err('unavailable')}if(u.username||u.password||u.search||u.hash||!['wss:','ws:'].includes(u.protocol)||u.protocol==='ws:'&&!['localhost','127.0.0.1'].includes(u.hostname))throw err('unavailable');return u.href.replace(/\/$/,'')}
function invite(x){if(typeof x==='string'){let u=new URL(x,location.href);let f=new URLSearchParams(u.hash.slice(1));x={roomId:f.get('room'),key:f.get('key')}}if(!x||!(/^[a-f0-9]{24}$/).test(x.roomId)||!(/^[a-f0-9]{64}$/).test(x.key))throw err('invalid-invite');return x}
function inviteUrl(data,option){let u=new URL(option||'./',location.href);if(u.origin!==location.origin)throw err('invalid-entry');if(!option)u.searchParams.set('joc',data.game);u.hash=new URLSearchParams({room:data.roomId,key:data.key}).toString();return u.href}
class Connection{
 constructor(d,base,key,priv,pub){this.data=d;this.game=d.game;this.roomId=d.roomId;this.inviteUrl=d.inviteUrl;this.capacity=d.capacity;this.phase='lobby';this.epoch=1;this.peers=[];this.online=false;this.slot=-1;this.isHost=d.role==='host';this.latestCheckpoint=null;this.base=base;this.selfKey=key;this.privateKey=priv;this.pub=pub;this.seq=0;this.next=0;this.handlers=new Map();this.pending=new Map();this.queue=Promise.resolve();this.receiveQueue=Promise.resolve();this.peerKeys=new Map();this.closed=false;this.retry=0;this.generation=0;this.lastMessage=Date.now();this.heartbeat=null}
 on(type,fn){if(!this.handlers.has(type))this.handlers.set(type,new Set());this.handlers.get(type).add(fn);queueMicrotask(()=>{if(!this.handlers.get(type)?.has(fn))return;if(type==='state')fn(this.snapshot());if(type==='checkpoint'&&this.latestCheckpoint)fn(this.latestCheckpoint)});return ()=>this.handlers.get(type)?.delete(fn)}
 emit(t,x){for(const f of this.handlers.get(t)||[])try{f(x)}catch(e){if(t!=='error')this.emit('error',err('listener-error'))}}
 snapshot(){return {slot:this.slot,isHost:this.isHost,capacity:this.capacity,peers:this.peers.map(p=>({slot:p.slot,alias:p.alias,online:p.online,left:!!p.left})),phase:this.phase,epoch:this.epoch,online:this.online}}
 async keyFor(to){if(to===this.slot&&this.isHost)return this.selfKey;const peer=this.peers.find(p=>p.slot===to);if(!peer)throw err('bad-seat');if(this.peerKeys.has(peer.pub))return this.peerKeys.get(peer.pub);const publicKey=await C.subtle.importKey('raw',un64(peer.pub),{name:'ECDH',namedCurve:'P-256'},false,[]),bits=await C.subtle.deriveBits({name:'ECDH',public:publicKey},this.privateKey,256),material=await C.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']);const key=await C.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(this.game+':'+this.roomId),info:enc.encode('remena-private-seat-v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);this.peerKeys.set(peer.pub,key);return key}
 aad(m){return enc.encode(JSON.stringify([this.game,this.roomId,m.t,m.epoch,m.from,m.to,m.seq,m.kind]))}
 beat(generation){clearTimeout(this.heartbeat);if(this.closed||generation!==this.generation||!this.online)return;this.heartbeat=setTimeout(()=>{if(this.closed||generation!==this.generation||!this.online)return;if(Date.now()-this.lastMessage>45000){try{this.ws.close(4000,'heartbeat-timeout')}catch{};return}try{this.ws.send(JSON.stringify({t:'ping'}))}catch{};this.beat(generation)},15000)}
 async open(){
  let generation=++this.generation;this.closed=false;const ws=new WebSocket(this.base+'/rooms/'+this.game+'/'+this.roomId);this.ws=ws;
  return new Promise((resolve,reject)=>{
   let ready=false,done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve(this)};
   const timer=setTimeout(()=>{if(!ready){finish(err('connection-timeout'));ws.close()}},30000);
   ws.onopen=async()=>{try{let proof=await hash(this.data.key),token=await hash(this.data.token);if(ws!==this.ws)return;ws.send(JSON.stringify({t:'register',v:1,role:this.data.role,proof,token,alias:this.data.alias,pub:this.pub,capacity:this.data.capacity}))}catch{finish(err('connection-error'));ws.close()}};
   ws.onmessage=e=>{this.receiveQueue=this.receiveQueue.then(async()=>{
    if(generation!==this.generation)return;this.lastMessage=Date.now();let m=JSON.parse(e.data);
    if(m.t==='ready'||m.t==='state'){
      if(m.t==='ready'){this.slot=m.slot;this.seq=Math.max(this.seq,m.seq);this.online=true;this.retry=0;ready=true;this.beat(generation)}
      if(m.epoch!==this.epoch)this.latestCheckpoint=null;
      this.epoch=m.epoch;this.phase=m.phase;this.capacity=m.capacity;this.peers=m.peers;this.data.expires=m.expires;save(this.game,this.data);
      this.emit('state',this.snapshot());if(ready)finish();return
    }
    if(m.t==='ack'||m.t==='error'){
     let p=this.pending.get(m.id);if(p){clearTimeout(p.timer);this.pending.delete(m.id);m.t==='ack'?p.resolve():p.reject(err(m.code))}
     if(m.t==='error'){if(!ready){finish(err(m.code));this.closed=true}else this.emit('error',err(m.code))}
     return;
    }
    if(['message','checkpoint'].includes(m.t)&&m.to===this.slot&&m.epoch===this.epoch){
     if(m.from!==0&&!this.isHost)return;let key=await this.keyFor(m.from),plain=await C.subtle.decrypt({name:'AES-GCM',iv:un64(m.iv),additionalData:this.aad(m)},key,un64(m.cipher)),body=JSON.parse(dec.decode(plain));
     let x={from:m.from,kind:m.kind,body,epoch:m.epoch};if(m.t==='checkpoint')this.latestCheckpoint=x;this.emit(m.t,x)
    }
   }).catch(()=>this.emit('error',err('invalid-message')))};
   ws.onerror=()=>{if(!ready)finish(err('connection-error'))};
   ws.onclose=e=>{if(generation!==this.generation)return;clearTimeout(this.heartbeat);this.online=false;this.emit('state',this.snapshot());for(let p of this.pending.values()){clearTimeout(p.timer);p.reject(err('offline'))}this.pending.clear();if(!ready)finish(err(e.code===4003&&e.reason?e.reason:'connection-error'));if(!this.closed&&e.code!==4009&&e.code!==4003&&this.slot>=0&&Date.now()<this.data.expires){let delay=Math.min(10000,500*2**Math.min(5,this.retry++));this.retryTimer=setTimeout(()=>this.open().catch(()=>{}),delay)}};
  })
 }
 request(m){return new Promise((resolve,reject)=>{if(!this.online||this.ws.readyState!==1){reject(err('offline'));return}let id=++this.next;let timer=setTimeout(()=>{this.pending.delete(id);reject(err('ack-timeout'));try{this.ws.close(4000,'ack-timeout')}catch{}},15000);this.pending.set(id,{resolve,reject,timer});try{this.ws.send(JSON.stringify({...m,id}))}catch{clearTimeout(timer);this.pending.delete(id);reject(err('offline'))}})}
 packet(t,to,kind,body){let job=this.queue.then(async()=>{if(!this.online)throw err('offline');if(!this.isHost&&to!==0||t==='checkpoint'&&!this.isHost)throw err('forbidden-target');if(!Number.isInteger(to)||!(/^[a-zA-Z0-9_-]{1,32}$/).test(kind))throw err('invalid-packet');let plain=enc.encode(JSON.stringify(body));if(plain.length>(t==='checkpoint'?63000:8900))throw err('too-large');let m={t,to,from:this.slot,kind,epoch:this.epoch,seq:++this.seq},iv=random(12),key=await this.keyFor(to),cipher=await C.subtle.encrypt({name:'AES-GCM',iv,additionalData:this.aad(m)},key,plain);let {from,...wire}=m;await this.request({...wire,iv:b64(iv),cipher:b64(cipher)})});this.queue=job.catch(()=>{});return job}
 send(to,kind,body){return this.packet('message',to,kind,body)}
 checkpoint(to,body){return this.packet('checkpoint',to,'state',body)}
 control(t){return this.request({t,epoch:this.epoch})}
 removeSeat(slot){return this.request({t:'remove-seat',slot,epoch:this.epoch})}start(){return this.control('start')}finish(){return this.control('finish')}rematch(){return this.control('rematch')}
 async leave(){try{if(this.online)await this.control('leave')}finally{this.disconnect();let old=get(this.game);if(old?.roomId===this.roomId&&old?.token===this.data.token)localStorage.removeItem(STORE+this.game)}}
 disconnect(){this.closed=true;clearTimeout(this.retryTimer);clearTimeout(this.heartbeat);this.ws?.close();this.online=false;this.emit('state',this.snapshot())}
}
async function fresh(o,role){
 const game=o.game;if(!limits[game])throw err('invalid-game');let base=endpoint(o.endpoint),alias=String(o.alias||'').trim();if(!alias||alias.length>24||/[\x00-\x1f\x7f]/.test(alias))throw err('invalid-alias');
 let d={game,role,alias,capacity:o.capacity||limits[game],expires:Date.now()+TTL,token:hex(random(32)),...(role==='host'?{roomId:hex(random(12)),key:hex(random(32))}:invite(o.invite))};
 if(!Number.isInteger(d.capacity)||d.capacity<2||d.capacity>limits[game])throw err('invalid-capacity');
 let existing=get(game);if(role==='guest'&&existing?.roomId===d.roomId&&existing?.key===d.key)return restore({game,endpoint:o.endpoint});
 let pair=await C.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);d.privateJwk=await C.subtle.exportKey('jwk',pair.privateKey);d.pub=b64(await C.subtle.exportKey('raw',pair.publicKey));d.self=b64(random(32));d.inviteUrl=inviteUrl(d,o.entryUrl);d.endpoint=base;return connect(d,base)
}
async function connect(d,base){let priv=await C.subtle.importKey('jwk',d.privateJwk,{name:'ECDH',namedCurve:'P-256'},false,['deriveBits']),self=await C.subtle.importKey('raw',un64(d.self),{name:'AES-GCM'},false,['encrypt','decrypt']);let c=new Connection(d,base,self,priv,d.pub);await c.open();return c}
async function restore({game,endpoint:override}){let d=get(game);if(!d)throw err('no-resume');let base=endpoint(override||global.REMENA_ROOMS_ENDPOINT||d.endpoint);if(base!==d.endpoint)throw err('endpoint-mismatch');return connect(d,base)}
global.RemenaRooms={create:o=>fresh(o,'host'),join:o=>fresh(o,'guest'),resume:restore,available:()=>{try{endpoint();return true}catch{return false}},hasResume:game=>!!get(game),parseInvite:invite};
})(window);
