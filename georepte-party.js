/* GeoRepte 2–6 humans. Separate encrypted room, local monotonic scoring, no public ranking. */
(()=>{'use strict';
const KEY='remena-georepte-party-v1', LIMIT=15000, REVEAL=1550, COUNTDOWN=3500, CAP=6, MAX_SEQ=1000000, enc=new TextEncoder(),dec=new TextDecoder();
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join(''), bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const b64=b=>{let s='';const a=new Uint8Array(b);for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')};
const un64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const roomRE=/^[a-f0-9]{24}$/,keyRE=/^[a-f0-9]{64}$/,slotOK=x=>Number.isInteger(x)&&x>=0&&x<CAP, num=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const cleanName=s=>(String(s||'Pilot').normalize('NFC').replace(/[\x00-\x1f\x7f<>]/g,'').trim().slice(0,20)||'Pilot');
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||null}catch{return null}};
const save=x=>{try{localStorage.setItem(KEY,JSON.stringify(x))}catch{}};
const erase=()=>{try{localStorage.removeItem(KEY)}catch{}};
const joinInfo=x=>{const m=String(x||'').trim().match(/(?:#geo-party=|^)([a-f0-9]{24})\.([a-f0-9]{64})$/i);return m?{room:m[1].toLowerCase(),key:m[2].toLowerCase()}:null};
const DEFAULT_CONFIG=Object.freeze({difficulty:'easy',category:'mixed',region:''});
const CATEGORIES=['mixed','flag','capital','map','shape','river','mountain','monument','border'],REGIONS=['','Europa','Àfrica','Àsia','Amèrica del Nord','Amèrica del Sud','Oceania'];
function normalizeConfig(c){return c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===3&&['easy','normal','hard'].includes(c.difficulty)&&CATEGORIES.includes(c.category)&&REGIONS.includes(c.region)?{difficulty:c.difficulty,category:c.category,region:c.region}:null}
function baseQuestion(q){return q&&!q.advanced&&typeof q.id==='string'&&q.id.length<=24&&['flag','capital','map','shape'].includes(q.type)&&Array.isArray(q.choices)&&q.choices.length===4&&new Set(q.choices).size===4&&q.choices.includes(q.id)&&q.choices.every(x=>typeof x==='string'&&x.length<=24)}
function fullQuestion(q){if(baseQuestion(q))return true;return !!q&&q.advanced===true&&typeof q.id==='string'&&q.id.length>0&&q.id.length<=24&&['river','mountain','monument','border'].includes(q.type)&&Array.isArray(q.choices)&&q.choices.length===4&&new Set(q.choices).size===4&&typeof q.correct==='string'&&q.choices.includes(q.correct)&&q.choices.every(x=>typeof x==='string'&&x.length>0&&x.length<=65)}
const correctId=q=>q.advanced?q.correct:q.id;
function safeProgress(p,n){return p&&num(p.round,0,n)&&num(p.pos,0,n*115)&&num(p.correct,0,p.round)&&num(p.streak,0,p.correct)&&typeof p.done==='boolean'&&p.done===(p.round===n)&&['none','correct','wrong'].includes(p.last)&&p.pos>=p.correct*75&&p.pos<=p.correct*115}
const gain=(correct,ms,streak)=>correct?75+Math.round(25*Math.max(0,1-ms/LIMIT))+(streak>0&&streak%3===0?15:0):0;
const blank=()=>({round:0,pos:0,correct:0,streak:0,done:false,last:'none'});
function safeLocal(x,plan){
 if(!x||!safeProgress(x,plan.questions.length)||!['countdown','ask','reveal','waiting'].includes(x.phase)||!num(x.started,0,9e15))return false;
 if(x.phase==='countdown'&&(!plan.configured||x.round!==0||x.done||x.answer!=null||x.pos!==0||x.correct!==0))return false;
 if(x.phase==='ask'&&(x.done||x.answer!=null))return false;
 if(x.phase==='reveal'&&(!x.round||!num(x.revealAt,0,9e15)||!num(x.gain,0,115)||!(x.answer===null||plan.questions[x.round-1].choices.includes(x.answer))))return false;
 if(x.phase==='waiting'&&!x.done)return false;
 return true
}
class Party{
 constructor(session,opts={}){
  this.session=session;this.name=cleanName(opts.name||session.name);this.opts=opts;this.members=new Map();this.progress=new Map();this.presence=new Map();this.slots=null;this.plan=null;this.local=null;this.slot=null;this.ws=null;this.seq=0;this.closed=false;this.connected=false;this.phase='connecting';this.listeners=new Set();this.in=Promise.resolve();this.out=Promise.resolve();this.attempt=0;this.seen=new Map();this.localResult=false;this.reported=false;this.raceId=num(session.raceId,1,1000000)?session.raceId:1;this.tryV2=true;this.tryConfigure=typeof opts.validPartyPlan==='function';this.serverConfigure=false;this.protocol=1;this.lobbyConfig=normalizeConfig(session.lobbyConfig)||{...DEFAULT_CONFIG};this.info={};this.botSchedule=[];this.serverOffset=0;this.doneSent=false;
  if(opts.onUpdate)this.listeners.add(opts.onUpdate)
 }
 async connect(){
  if(this.closed)return this;
  const url=new URL(this.opts.url||window.GEO_PARTY_CONFIG?.url||'');
  if(url.protocol!=='wss:'&&!(url.protocol==='ws:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw Error('Adreça del servei no segura');
  url.pathname='/geo-room/'+this.session.room;url.search='';url.hash='';
  this.aes=await crypto.subtle.importKey('raw',bytes(this.session.key),{name:'AES-GCM'},false,['encrypt','decrypt']);
  this.guestProof=await digest('geo-party-guest-v1:'+this.session.key);
  this.tokenProof=await digest('geo-party-seat-v1:'+this.session.token);
  this.keep();this.socket(url.href);return this
 }
 keep(){this.session.name=this.name;this.session.raceId=this.raceId;this.session.lobbyConfig=this.lobbyConfig;this.session.local=this.local||this.session.local;save(this.session)}
 socket(url){
  if(this.closed)return;
  clearTimeout(this.retry);let ws=this.ws=new WebSocket(url);this.err='';this.registerMode=this.tryV2?(this.tryConfigure?'configure':'v2'):'v1';this.fallbackDone=false;
  ws.onopen=()=>{if(ws!==this.ws||this.closed)return;ws.send(JSON.stringify({t:'register',role:this.session.role,guestProof:this.guestProof,tokenProof:this.tokenProof,...(this.tryV2?{v:2,bots:!!window.GeoPartyBots,...(this.tryConfigure?{configure:true}:{})}:{})}))};
  ws.onmessage=e=>{this.in=this.in.then(async()=>{if(ws===this.ws&&!this.closed)await this.receive(e.data)}).catch(()=>this.warn('Missatge de sala no vàlid'))};
  ws.onerror=()=>{this.warn('Connexió no disponible. Reconnectant…')};
  ws.onclose=e=>{
   if(ws!==this.ws||this.closed)return;clearInterval(this.ping);clearTimeout(this.handshake);this.connected=false;this.notify();
   if(e.code===4009){this.terminal=true;this.warn('Aquesta partida és oberta en una altra pestanya.');return}
   if(e.code===4003&&e.reason==='bad-register')this.fallbackRegister();
   if(this.terminal)return;
   this.retry=setTimeout(()=>this.socket(url),Math.min(8000,1000*2**Math.min(3,this.attempt++)))
  };
  this.handshake=setTimeout(()=>{if(!this.connected&&ws===this.ws)try{ws.close()}catch{}},30000)
 }
 fallbackRegister(){
  if(this.fallbackDone)return true;
  if(this.registerMode==='configure'){this.tryConfigure=false;this.serverConfigure=false}
  else if(this.registerMode==='v2'){this.tryV2=false;this.protocol=1}
  else return false;
  this.fallbackDone=true;this.terminal=false;return true
 }
 warn(message){this.err=message;this.opts.onError?.(message);this.notify()}
 subscribe(cb){this.listeners.add(cb);cb(this.snapshot());return()=>this.listeners.delete(cb)}
 notify(){let v=this.snapshot();for(const f of this.listeners)try{f(v)}catch(e){console.error(e)}}
 send(kind,value){
  if(!this.connected||this.closed||!slotOK(this.slot))return false;
  const ws=this.ws,seq=++this.seq,slot=this.slot,race=this.raceId,protocol=this.protocol;
  this.out=this.out.then(async()=>{
   if(!this.connected||this.closed||ws!==this.ws||race!==this.raceId)return;
   let iv=crypto.getRandomValues(new Uint8Array(12));
   const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('geo-party-v1:'+this.session.room+':'+slot+':'+kind+':'+seq)},this.aes,enc.encode(JSON.stringify(value)));
   if(this.connected&&ws===this.ws&&race===this.raceId)ws.send(JSON.stringify({t:'data',kind,seq,iv:b64(iv),payload:b64(payload),...(protocol===2?{race,...(kind==='plan'?{bots:value.bots?.count||0,...(value.config?{configured:true}:{})}:{})}:{})}))
  }).catch(()=>this.warn('Error de connexió'));return true
 }
 raw(kind){
  if(this.protocol!==2||!this.connected||this.closed)return false;
  const ws=this.ws,race=this.raceId;
  this.out=this.out.then(()=>{if(this.connected&&this.ws===ws&&this.raceId===race)ws.send(JSON.stringify({t:kind,race}))}).catch(()=>this.warn('Error de connexió'));return true
 }
 resetRace(race){
  if(!num(race,1,1000000)||race<=this.raceId)return false;
  clearInterval(this.timer);this.raceId=race;this.plan=null;this.local=null;this.slots=null;this.progress.clear();this.botSchedule=[];this.localResult=false;this.doneSent=false;this.info={};this.deadline=0;this.phase='lobby';this.err='';
  this.session.local=null;delete this.session.deadline;delete this.session.rewardRecorded;delete this.session.telemetryFinished;delete this.session.raceRecorded;
  for(const key of this.seen.keys())if(!key.endsWith(':member'))this.seen.delete(key);this.keep();return true
 }
 setInfo(m){
  if(this.protocol!==2||m.race!==this.raceId)return;
  if(num(m.now,0,9e15))this.serverOffset=m.now-Date.now();
  this.info={allConfigure:m.allConfigure===true,configured:m.configured===true,startedAt:num(m.startedAt,0,9e15)?m.startedAt:0,deadline:num(m.deadline,0,9e15)?m.deadline:0,botCount:num(m.botCount,0,4)?m.botCount:0,allV2:m.allV2===true,allBots:m.allBots===true,canRematch:m.canRematch===true,timedOut:m.timedOut===true,completed:Array.isArray(m.completed)?m.completed.filter(slotOK).slice(0,6):[]}
 }
 currentBots(){
  if(!this.botSchedule.length||!window.GeoPartyBots)return [];
  const elapsed=Date.now()+this.serverOffset-(this.info.startedAt||this.plan?.startedAt||Date.now());
  return window.GeoPartyBots.snapshot(this.botSchedule,elapsed).map(b=>({...b,virtual:true}));
 }
 async receive(raw){
  if(typeof raw!=='string'||raw.length>330000)return;let m=JSON.parse(raw);
  if(m.t==='ready'&&m.v===1&&slotOK(m.slot)&&num(m.seq,0,MAX_SEQ)){
   this.connected=true;this.terminal=false;this.err='';this.attempt=0;this.slot=m.slot;this.seq=m.seq;clearTimeout(this.handshake);clearInterval(this.ping);
   this.protocol=m.protocol===2&&this.tryV2?2:1;this.serverConfigure=this.protocol===2&&this.tryConfigure&&m.capabilities?.configure===true;
   if(this.protocol===2){if(num(m.race,1,1000000)&&m.race>this.raceId)this.resetRace(m.race);else if(m.race!==this.raceId){this.warn('Generació de cursa no vàlida');return}this.setInfo(m)}
   else if(this.raceId>1){this.terminal=true;this.warn('El servei necessita una actualització.');this.ws?.close();return}
   this.doneSent=false;this.session.slot=this.slot;this.keep();this.ping=setInterval(()=>{if(this.connected)this.ws?.send('{"t":"ping"}')},30000);return
  }
  if(m.t==='error'){
   if(m.code==='bad-register'&&!this.connected&&this.fallbackRegister()){try{this.ws?.close()}catch{}return}
   const errors={'upgrade-required':'Actualitza Remena per entrar a aquesta cursa.','rematch-not-ready':'Cal esperar que acabin els pilots.','invalid-race':'La cursa ha canviat.','invalid-configure':'Cal que tots els pilots actualitzin Remena per triar les proves.','invalid-bots':'Calen clients actualitzats i places lliures per als pilots virtuals.','room-full':'La sala és plena (màxim 6 pilots).','race-started':'La cursa ja ha començat.','room-not-found':'Aquesta sala no existeix.','expired':'La partida ha caducat.','invalid-room-key':'Invitació no vàlida.','need-players':'Calen almenys dos pilots connectats.','not-in-race':'No tens plaça en aquesta cursa.'};
   if(!this.connected||['room-full','room-not-found','expired','invalid-room-key','upgrade-required'].includes(m.code)){this.terminal=true;this.connected=false}
   this.warn(errors[m.code]||'El servei no ha pogut completar l’acció.');return
  }
  if(!this.connected)return;
  if(m.t==='reset'){
   if(this.protocol!==2||!this.resetRace(m.race))return;this.setPresence(m.players);this.setInfo(m);this.sendMember();this.notify();return
  }
  if(m.t==='race-state'){this.setInfo(m);this.finishIfReady();this.notify();return}
  if(m.t==='snapshot'){
   if(this.protocol===2){if(m.race>this.raceId)this.resetRace(m.race);if(m.race!==this.raceId)return;this.setInfo(m)}
   this.setPresence(m.players);if(m.roster)this.setRoster(m.roster);
   for(const p of (Array.isArray(m.packets)?m.packets:[]).slice(0,CAP*2))if(p.kind==='member')await this.packet(p);
   if(m.plan)await this.packet(m.plan);
   for(const p of (Array.isArray(m.packets)?m.packets:[]).slice(0,CAP*2))if(p.kind==='progress')await this.packet(p);
   if(!this.plan){this.phase='lobby';this.sendMember()}else if(this.local)this.publish();
   this.notify();return
  }
  if(m.t==='presence')this.setPresence(m.players);
  if(m.t==='roster'){this.setInfo(m);this.setRoster(m.slots)}
  if(m.t==='data')await this.packet(m);
  this.notify()
 }
 setPresence(list){
  if(!Array.isArray(list)||list.length>CAP||list.some(p=>!slotOK(p.slot)||typeof p.online!=='boolean'))return;
  const next=new Map(list.filter(p=>!p.left).map(p=>[p.slot,p.online]));if(!this.slots)for(const slot of this.presence.keys())if(!next.has(slot)){this.members.delete(slot);this.progress.delete(slot);this.seen.delete(slot+':member');this.seen.delete(slot+':progress')}this.presence=next
 }
 setRoster(list){
  if(!Array.isArray(list)||list.length<2||list.length>CAP||list[0]!==0||new Set(list).size!==list.length||!list.every(slotOK))return;
  if(!this.slots)this.slots=[...list]
 }
 async packet(m){
  if(!m||!slotOK(m.slot)||!['member','plan','progress'].includes(m.kind)||!num(m.seq,1,MAX_SEQ)||typeof m.iv!=='string'||m.iv.length!==16||typeof m.payload!=='string'||m.payload.length>44000)return;
  if(m.kind!=='member'&&this.protocol===2&&m.race!==this.raceId)return;
  const id=m.slot+':'+m.kind;if((this.seen.get(id)||0)>=m.seq)return;
  let p;
  try{p=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(m.iv),additionalData:enc.encode('geo-party-v1:'+this.session.room+':'+m.slot+':'+m.kind+':'+m.seq)},this.aes,un64(m.payload))))}catch{return}
  if(m.kind==='member'){
   if(!p||typeof p.name!=='string'||p.name.length>20)return;this.members.set(m.slot,cleanName(p.name));
   if(m.slot===0){const c=normalizeConfig(p.config);if(c){this.lobbyConfig=c;this.keep()}}
  }else if(m.kind==='plan'){
   if(m.slot!==0||this.plan||!p||!Array.isArray(p.questions)||p.questions.length!==10||!num(p.startedAt,0,9e15)||!this.slots?.includes(this.slot))return;
   const configured=m.configured===true,c=configured?normalizeConfig(p.config):null;
   if(configured&&(!this.serverConfigure||!this.info.configured||!c||typeof this.opts.validPartyPlan!=='function'||!this.opts.validPartyPlan(p.questions,c))||!p.questions.every(q=>(configured?fullQuestion(q):baseQuestion(q))&&(!this.opts.validQuestion||this.opts.validQuestion(q)))){this.warn('Pla de preguntes no vàlid. Actualitza Remena.');return}
   const bots=num(m.bots,0,4)?m.bots:0;
   if(bots){if(this.protocol!==2||bots!==p.bots?.count||!window.GeoPartyBots?.validatePlan(p.bots,p.questions,this.slots.length)){this.warn('Pla de pilots virtuals no vàlid. Actualitza Remena.');return}this.botSchedule=window.GeoPartyBots.compile(p.bots,p.questions)}
   else if(p.bots?.count){this.warn('Pla de pilots virtuals inconsistent.');return}
   this.plan={questions:p.questions,startedAt:p.startedAt,bots:p.bots||null,configured,config:c};
   this.deadline=this.protocol===2&&this.info.deadline?this.info.deadline-this.serverOffset:Number.isFinite(this.session.deadline)?this.session.deadline:Date.now()+10*(LIMIT+REVEAL)+45000;this.session.deadline=this.deadline;
   let stored=this.session.local;
   const countdown=this.countdownRemaining();
   this.local=safeLocal(stored,this.plan)?stored:{...blank(),phase:countdown>0?'countdown':'ask',started:Date.now()+countdown,answer:null,revealAt:0,gain:0};
   if(this.local.phase==='countdown'&&countdown<=0){this.local.phase='ask';this.local.started=Date.now()}
   this.phase=this.local.phase;this.progress.set(this.slot,this.ownProgress());this.keep();this.publish();this.run();this.tick();
  }else{
   if(!this.plan||!this.slots?.includes(m.slot)||!safeProgress(p,this.plan.questions.length))return;
   const prev=this.progress.get(m.slot);
   if(prev&&(p.round<prev.round||p.pos<prev.pos||p.correct<prev.correct||(prev.done&&!p.done)))return;
   if(m.slot!==this.slot)this.progress.set(m.slot,p);
   this.finishIfReady()
  }
  this.seen.set(id,m.seq)
 }
 sendMember(){const config=this.session.role==='host'&&this.serverConfigure?normalizeConfig(this.lobbyConfig):null;return this.send('member',{name:this.name,...(config?{config}:{})})}
 configure(c){
  const config=normalizeConfig(c);if(!config||this.session.role!=='host'||!this.serverConfigure||this.plan||this.phase!=='lobby')return false;
  this.lobbyConfig=config;this.keep();this.notify();return this.sendMember()
 }
 countdownRemaining(){return this.plan?.configured&&this.info.startedAt?Math.max(0,Math.min(COUNTDOWN,this.info.startedAt-Date.now()-this.serverOffset)):0}
 start(questions,options=0){
  if(!this.connected||this.session.role!=='host'||this.plan||!Array.isArray(questions)||questions.length!==10)return false;
  const configured=this.serverConfigure&&this.info.allConfigure,config=configured?normalizeConfig(typeof options==='object'&&options!==null&&options.config!==undefined?options.config:this.lobbyConfig):null;
  if(configured&&(!config||!this.opts.validPartyPlan?.(questions,config))||!questions.every(q=>(configured?fullQuestion(q):baseQuestion(q))&&(!this.opts.validQuestion||this.opts.validQuestion(q)))){this.warn('Les proves seleccionades no són compatibles amb aquesta sala.');return false}
  if([...this.presence].filter(([s,on])=>on&&this.members.has(s)).length<2){this.warn('Calen almenys dos pilots connectats.');return false}
  const count=typeof options==='object'&&options!==null?options.bots||0:options;
  if(!num(count,0,4)||count+this.presence.size>CAP||(count&&(!this.info.allBots||this.protocol!==2||!window.GeoPartyBots))){this.warn('No hi ha prou places o cal actualitzar els pilots.');return false}
  const bots=count?window.GeoPartyBots.createPlan(questions,hex(32),count):null;
  return this.send('plan',{questions,startedAt:Date.now(),...(bots?{bots}:{}),...(configured?{config}:{})})
 }
 rematch(){
  const v=this.snapshot();if(v.role!=='host'||!v.canRematch||!v.done)return false;
  return this.raw('rematch')
 }
 ownProgress(){const x=this.local;return x?{round:x.round,pos:x.pos,correct:x.correct,streak:x.streak,done:x.done,last:x.last}:blank()}
 publish(){if(!this.local)return;this.progress.set(this.slot,this.ownProgress());const sent=this.send('progress',this.ownProgress());if(sent&&this.protocol===2&&this.local.done&&!this.doneSent){this.doneSent=this.raw('race-done')}}
 answer(id,now=Date.now()){
  const x=this.local;if(!x||x.phase!=='ask'||x.done)return false;
  const q=this.plan.questions[x.round];if(id!==null&&!q.choices.includes(id))return false;
  const ms=Math.max(0,Math.min(LIMIT,now-x.started));if(ms>=LIMIT)id=null;
  const ok=id===correctId(q);x.streak=ok?x.streak+1:0;x.correct+=ok?1:0;x.gain=gain(ok,ms,x.streak);x.pos+=x.gain;x.round++;x.done=x.round===this.plan.questions.length;x.last=ok?'correct':'wrong';x.phase='reveal';x.answer=id;x.revealAt=now;this.phase='reveal';
  this.keep();this.publish();this.notify();return true
 }
 tick(){
  if(this.closed||!this.local)return;
  const x=this.local,now=Date.now();
  if(x.phase==='countdown'){
   if(this.countdownRemaining()<=0){x.phase='ask';x.started=now;this.phase='ask';this.keep()}
   this.notify();return
  }
  if(x.phase==='ask'&&now>=x.started+LIMIT)this.answer(null,now);
  else if(x.phase==='reveal'&&now>=x.revealAt+REVEAL){
   x.phase=x.done?'waiting':'ask';x.started=now;x.answer=null;this.phase=x.phase;this.keep();this.finishIfReady();this.notify()
  }else if(x.phase==='waiting'){this.finishIfReady();this.notify()}else this.notify()
 }
 run(){clearInterval(this.timer);this.timer=setInterval(()=>this.tick(),150)}
 finishIfReady(){
  if(this.local?.phase!=='waiting')return;
  const allDone=this.slots.every(s=>this.progress.get(s)?.done)&&this.currentBots().every(b=>b.done),expired=this.protocol===2&&this.info.deadline?Date.now()+this.serverOffset>=this.info.deadline:Date.now()>=this.deadline;
  if(this.localResult||allDone||expired){this.phase='finished';this.localResult=true;if(allDone||expired)clearInterval(this.timer)}
 }
 recordOnce(fn){if(!this.session.rewardRecorded){this.session.rewardRecorded=true;this.keep();fn()} }
 finishLocally(){if(this.local?.phase==='waiting'){this.localResult=true;this.finishIfReady();this.notify();return true}return false}
 snapshot(){
  const slots=this.slots||[...this.presence.keys()].sort((a,b)=>a-b),x=this.local;
  const roster=slots.map(slot=>({slot,name:this.members.get(slot)||(slot===this.slot?this.name:'Pilot '+(slot+1)),online:!!this.presence.get(slot),...(slot===this.slot?this.ownProgress():(this.progress.get(slot)||blank()))}));
  const virtual=this.plan?this.currentBots():[];roster.push(...virtual);
  const capabilities={rematch:this.protocol===2,bots:this.protocol===2&&!!window.GeoPartyBots,configure:this.serverConfigure};
  const countdownMs=this.phase==='countdown'?this.countdownRemaining():0,countdownLabel=this.phase==='countdown'?(countdownMs<=500?'GO':String(Math.min(3,Math.max(1,Math.ceil((countdownMs-500)/1000))))):'';
  const timedOut=!!this.plan&&(this.info.timedOut||this.protocol===2&&this.info.deadline&&Date.now()+this.serverOffset>=this.info.deadline);
  const canRematch=capabilities.rematch&&this.connected&&this.session.role==='host'&&!!this.plan&&(this.info.canRematch||timedOut&&this.info.allV2)&&(virtual.every(b=>b.done)||timedOut);
  const humanCount=slots.length,canStart=this.connected&&this.session.role==='host'&&!this.plan&&[...this.presence].filter(([s,on])=>on&&this.members.has(s)).length>=2;
  const ranking=[...roster].sort((a,b)=>Number(b.done)-Number(a.done)||b.pos-a.pos||b.correct-a.correct||a.slot-b.slot);
  return {raceId:this.raceId,protocol:this.protocol,capabilities,allConfigure:this.info.allConfigure===true,lobbyConfig:{...this.lobbyConfig},raceConfig:this.plan?.config?{...this.plan.config}:null,countdownMs,countdownLabel,allV2:this.info.allV2===true,allBots:this.info.allBots===true,humanCount,canStart,canRematch,botCount:virtual.length,maxBots:capabilities.bots&&this.info.allBots?Math.max(0,Math.min(4,CAP-this.presence.size)):0,raceTimedOut:!!timedOut,phase:this.phase,connected:this.connected,error:this.err||'',role:this.session.role,room:this.session.room,slot:this.slot,roster,questions:this.plan?.questions||[],round:x?(x.phase==='reveal'?x.round-1:Math.min(9,x.round)):0,started:x?.started||Date.now(),limit:LIMIT,answer:x?.answer??null,gain:x?.gain||0,revealAt:x?.revealAt||0,deadline:this.deadline||0,ranking,done:x?.done||false,correct:x?.correct||0,pos:x?.pos||0,streak:x?.streak||0,invite:this.inviteURL(location.href)}
 }
 inviteURL(base,version){let u=new URL(base);if(u.pathname.endsWith('georepte.html'))u.pathname=u.pathname.replace(/georepte\.html$/,'');const v=version||u.searchParams.get('v');u.search='';u.searchParams.set('joc','geo-online');if(v)u.searchParams.set('v',String(v));u.hash='geo-party='+this.session.room+'.'+this.session.key;return u.href}
 close(){if(this.closed)return;this.keep();this.closed=true;this.connected=false;clearInterval(this.timer);clearInterval(this.ping);clearTimeout(this.retry);clearTimeout(this.handshake);try{this.ws?.close()}catch{}}
 leave(){if(this.connected)try{this.ws.send('{"t":"leave"}')}catch{}this.close();erase()}
}
async function create(opts={}){
 const s={room:hex(12),key:hex(32),token:hex(32),role:'host',name:cleanName(opts.name),local:null};
 return new Party(s,opts).connect()
}
async function join({room,key,...opts}){
 if(!roomRE.test(room)||!keyRE.test(key))throw Error('Invitació no vàlida');
 const old=load(),s=old?.room===room&&old?.key===key&&keyRE.test(old.token)?old:{room,key,token:hex(32),role:'guest',name:cleanName(opts.name),local:null};
 return new Party(s,opts).connect()
}
async function resume(opts={}){
 const s=load();if(!s||!roomRE.test(s.room)||!keyRE.test(s.key)||!keyRE.test(s.token)||!['host','guest'].includes(s.role))throw Error('No hi ha partida per recuperar');
 return new Party(s,opts).connect()
}
window.GeoParty={create,join,resume,joinInfo,normalizeConfig,hasSaved:()=>{const v=load();return !!v&&!v.rewardRecorded},clearSaved:erase};
})();
