(function(){
'use strict';
const R=window.ConquestaRoomRules,E=window.Conquesta,by=id=>document.getElementById(id);
const aliasKey='remena-player-alias-v1',game='conquesta';
const aliasDefault=()=>{try{return (localStorage.getItem(aliasKey)||'').trim().slice(0,24)}catch{return ''}};
const copy=x=>R.clone(x);
const safeAlias=x=>String(x||'').trim().slice(0,24);
function inviteFrom(value){
 if(!value)return null;
 try{const u=new URL(value,location.href),p=new URLSearchParams(u.hash.slice(1)),id=p.get('room'),key=p.get('key');return id&&key?{roomId:id,key}:null}catch{return null}
}
function inviteEntry(){const u=new URL('./',location.href);u.searchParams.set('joc','conquesta-online');return u.href}
function show(dialog){if(!dialog.open)dialog.showModal()}
function hide(dialog){if(dialog.open)dialog.close()}
class ConquestaRoomsUI{
 constructor(view){
 this.view=view;this.room=null;this.state=null;this.pending=false;this.pendingTimer=null;this.aiTimer=null;this.chain=Promise.resolve();this.disposers=[];this.connecting=false;this.closed=false;this.active=false;this.camera=null;this.lastEpoch=null;this.committing=false;this.stagedInitial=null;this.fanoutKey='';this.mapId='classic';this.lobbyVisited=false;
 this.d=by('cqRoom');this.input=by('cqRoomAlias');this.input.value=aliasDefault();
 this.invite=inviteFrom(location.href);
 by('cqRoomJoinUrl').value=this.invite?location.href:'';
 by('cqRoomCreate').onclick=()=>this.connect('create');
 by('cqRoomJoin').onclick=()=>this.connect('join');
 by('cqRoomResume').onclick=()=>this.connect('resume');
 by('cqRoomRetry').onclick=()=>this.connect('resume');
 by('cqRoomCopy').onclick=()=>this.copyInvite();
 by('cqRoomShare').onclick=()=>this.shareInvite();
 by('cqRoomStart').onclick=()=>this.start();
 by('cqRoomRematch').onclick=()=>this.rematch();
 by('cqRoomClose').onclick=()=>this.back();
 by('cqRoomLeave').onclick=()=>this.leave();
 by('cqRoomContinue').onclick=()=>this.closeLobby();
 by('cqRoomMap').onchange=()=>{this.mapId=by('cqRoomMap').value;this.renderLobby();this.queue(()=>this.sendSettings());};
 by('cqRoomCapacity').onchange=()=>this.renderLobby();
 by('cqRoomScan').onclick=()=>this.scan();
 by('cqRoomStopScan').onclick=()=>this.stopScan();
 this.d.addEventListener('cancel',e=>{e.preventDefault();this.back()});
 this.d.addEventListener('close',()=>this.stopScan());
 window.addEventListener('pagehide',()=>{this.stopScan();this.room?.disconnect()});
 }
 canAct(){return !!(this.active&&this.room?.online&&this.room.phase==='playing'&&this.state&&this.room.peers.some(p=>p.slot===0&&p.online)&&this.state.turn<this.state.humans&&this.state.roomPlayers[this.state.turn].slot===this.room.slot&&!this.pending&&!this.connecting);}
 isBot(){return !!(this.state&&this.state.turn>=this.state.humans);}
 status(){
 if(!this.room)return 'Crea o obre una sala.';
 if(!this.room.online)return 'Reconnectant a la sala…';
 if(!this.room.peers.some(p=>p.slot===0&&p.online))return 'L’amfitrió s’ha desconnectat. Esperant que torni…';
 if(this.room.phase==='lobby'){const ready=this.room.peers.filter(p=>!p.left);return this.room.isHost?(ready.length>=2&&ready.every(p=>p.online)?'Sala preparada. Comença quan vulguis.':'Esperant que arribin els jugadors…'):'Esperant que l’amfitrió comenci.';}
 if(this.pending)return 'Sincronitzant la jugada…';
 if(!this.state)return 'Preparant la partida…';
 if(this.state.winner!==null&&!this.state.pendingBattle&&!this.state.pendingOccupation)return 'Partida acabada.';
 if(this.canAct())return 'És el teu torn.';
 const player=this.state.roomPlayers[this.state.turn];
 if(player?.slot>=0&&!this.room.peers.some(p=>p.slot===player.slot&&p.online))return 'Esperant que es reconnecti '+player.alias+'…';
 return 'Torn de '+(player?.alias||'rival')+'.';
 }
 open(){
 this.active=true;this.lobbyVisited=true;
 this.view.prepare();
 show(this.d);this.renderLobby();
 if(this.invite&&!this.room&&!this.connecting&&safeAlias(this.input.value))this.connect('join');
 }
 goBackToGame(){if(this.room?.phase==='playing'||this.room?.phase==='finished'){this.closeLobby();return;}this.open();}
 closeLobby(){if(!this.state)return;hide(this.d);this.view.update();this.scheduleAI()}
 back(){
 if(this.room){if(this.state){this.closeLobby();return;}this.disconnect();return}
 hide(this.d);this.active=false;this.view.back();
 }
 disconnect(){
 const room=this.room;this.clearTimers();this.room=null;this.state=null;this.active=false;
 this.disposers.splice(0).forEach(fn=>fn());
 room?.disconnect();hide(this.d);this.view.back();
 }
 async leave(){
 if(!this.room)return this.back();
 if(!window.confirm(this.room.isHost?'Si abandones la sala, la resta de jugadors no podran continuar. Vols abandonar-la?':'Vols abandonar aquesta sala? No podràs reprendre aquesta plaça.'))return;
 const room=this.room;try{await room.leave()}catch(e){this.error(e);return}this.disconnect();
 }
 cleanup(){this.clearTimers();this.stopScan();this.room?.disconnect()}
 clearTimers(){clearTimeout(this.pendingTimer);clearTimeout(this.aiTimer);this.pending=false;}
 error(e){
 const codes={'room-full':'La sala és plena.','room-started':'La partida ja ha començat.','no-resume':'No hi ha cap sala desada.','invalid-alias':'Àlies no vàlid (màxim 24 caràcters).','invalid-invite':'Invitació no vàlida.','offline':'S’ha perdut la connexió. Espera que es recuperi.','connection-timeout':'El servidor no ha respost. Torna-ho a provar.','connection-error':'No s’ha pogut connectar.','unavailable':'El servei de sales no està disponible.','room-not-found':'La sala no existeix o ha caducat.'};
 const msg=codes[e?.code]||e?.message||String(e||'No s’ha pogut connectar');
 by('cqRoomError').textContent=msg;by('cqRoomError').hidden=false;
 if(this.state)this.view.info(msg);
 this.renderLobby();this.view.update();
 }
 clearError(){by('cqRoomError').hidden=true;by('cqRoomError').textContent=''}
 async connect(kind){
 if(this.connecting||this.room)return;
 if(!window.RemenaRooms?.available()){this.error(Error('El servei de sales encara no està disponible.'));return;}
 const alias=safeAlias(this.input.value);
 if(kind!=='resume'&&!alias){this.input.focus();this.error(Error('Escriu el teu àlies.'));return;}
 if(kind==='join'&&!this.invite&&!inviteFrom(by('cqRoomJoinUrl').value.trim())){this.error(Error('Enganxa una invitació vàlida de Conquesta.'));return}
 this.connecting=true;this.clearError();this.renderLobby();
 try{
 const opts={game,alias,entryUrl:inviteEntry()};
 const room=await (kind==='create'?RemenaRooms.create({...opts,capacity:Number(by('cqRoomCapacity').value)})
 :kind==='join'?RemenaRooms.join({...opts,invite:this.invite||inviteFrom(by('cqRoomJoinUrl').value.trim())}):RemenaRooms.resume({game,entryUrl:inviteEntry()}));
 if(alias)try{localStorage.setItem(aliasKey,alias)}catch{}
 this.bind(room);this.invite=null;
 if(location.hash){try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
 }catch(e){this.error(e)}finally{this.connecting=false;this.renderLobby();this.view.update();this.scheduleAI()}
 }
 bind(room){
 this.room=room;this.active=true;this.state=null;this.lastEpoch=room.epoch;this.fanoutKey='';this.closed=false;
 this.disposers.push(room.on('state',state=>this.onState(state)),room.on('checkpoint',packet=>this.onCheckpoint(packet)),room.on('message',message=>this.onMessage(message)),room.on('error',e=>this.error(e)));
 this.onState(room);if(room.latestCheckpoint)this.onCheckpoint(room.latestCheckpoint);
 if(room.isHost&&room.phase==='lobby')this.queue(()=>this.sendSettings());
 }
 queue(fn){const run=this.chain.then(fn);this.chain=run.catch(e=>this.error(e));return run;}
 onState(){
 const room=this.room;if(!room)return;
 if(room.epoch!==this.lastEpoch){
 this.lastEpoch=room.epoch;this.state=null;this.stagedInitial=null;this.clearTimers();this.fanoutKey='';this.view.reset();show(this.d);
 }
 if(room.phase==='lobby'){
 if(this.state){this.state=null;this.clearTimers();this.view.reset()}
 show(this.d);
 if(room.isHost&&room.online)this.queue(()=>this.sendSettings());
 }else if(room.isHost&&this.stagedInitial&&!this.state){this.accept(this.stagedInitial);this.stagedInitial=null;}else if(!room.isHost&&room.online&&room.peers.some(p=>p.slot===0&&p.online)&&!this.state){
 const key=room.epoch+':'+room.peers.filter(p=>p.online).map(p=>p.slot).join(',');
 if(this.fanoutKey!==key){this.fanoutKey=key;room.send(0,'sync',{epoch:room.epoch}).catch(()=>{});}
 }
 if(room.isHost&&room.online&&this.state){
 const key=room.epoch+':'+room.peers.filter(p=>p.online).map(p=>p.slot).join(',');
 if(key!==this.fanoutKey){this.fanoutKey=key;this.queue(()=>this.fanout(this.state));}
 }
 this.renderLobby();this.view.update();this.scheduleAI();
 }
 onCheckpoint(packet){
 const room=this.room,x=packet?.body;
 if(!room||packet.from!==0||packet.epoch!==room.epoch||!R.valid(x,room.epoch,room.capacity))return;
 if(room.phase==='lobby'){if(room.isHost)this.stagedInitial=copy(x);return;}
 if(this.state&&x.roomRevision<=this.state.roomRevision)return;
 this.accept(x);
 if(room.isHost&&room.online&&!this.committing)this.queue(()=>this.fanout(this.state));
 }
 accept(x){
 this.state=copy(x);this.pending=false;clearTimeout(this.pendingTimer);
 if(this.d.open&&this.room?.phase!=='lobby')hide(this.d);
 this.view.apply(copy(x));
 this.renderLobby();this.scheduleAI();
 }
 onMessage(p){
 const room=this.room;if(!room||p.epoch!==room.epoch)return;
 if(room.isHost){
 if(!room.peers.some(x=>x.slot===p.from&&!x.left))return;
 if(p.kind==='sync')this.queue(()=>this.state?this.fanout(this.state,[p.from]):this.sendSettings([p.from]));
 if(p.kind==='action')this.queue(()=>this.hostAction(p.from,p.body));
 }else if(p.from===0){
 if(p.kind==='reject'){this.pending=false;clearTimeout(this.pendingTimer);this.error(Error('Aquesta jugada ja no és vàlida. Espera la sincronització.'));this.view.update();}
 if(p.kind==='settings'&&['classic','terra','estels'].includes(p.body?.mapId)){this.mapId=p.body.mapId;this.renderLobby();}
 }
 }
 async sendSettings(slots){
 if(!this.room?.isHost||this.room.phase!=='lobby'||!this.room.online)return;
 const room=this.room;for(const p of room.peers)if(p.slot!==0&&!p.left&&p.online&&(!slots||slots.includes(p.slot)))await room.send(p.slot,'settings',{mapId:this.mapId}).catch(()=>{});
 }
 async fanout(x,slots){
 const room=this.room;if(!x||!room?.isHost||room.epoch!==x.roomEpoch||!room.online)return;
 for(const p of room.peers)if(p.slot!==0&&!p.left&&(!slots||slots.includes(p.slot)))await room.checkpoint(p.slot,copy(x)).catch(e=>{if(p.online)this.view.info('S’ha interromput la sincronització amb '+p.alias+'.')});
 }
 async commit(x){
 const room=this.room;if(!room?.isHost||!room.online||room.epoch!==x.roomEpoch)return;
 // Persist the authoritative result first: no local roll or turn can be repeated after reload.
 this.committing=true;try{await room.checkpoint(0,copy(x));}finally{this.committing=false;}
 if(room!==this.room||room.epoch!==x.roomEpoch)return;
 if(!this.state||this.state.roomRevision<x.roomRevision)this.accept(x);
 await this.fanout(x);
 if(x.winner!==null&&!x.pendingBattle&&!x.pendingOccupation&&room.phase==='playing')await room.finish().catch(e=>this.error(e));
 }
 async hostAction(slot,request){
 const room=this.room;if(!room?.isHost||!room.online||room.phase!=='playing'||!this.state)return;
 const next=R.action(this.state,slot,request);
 if(!next){
 if(slot===0){this.pending=false;this.view.info('Jugada no vàlida.');this.view.update();}
 else{await room.send(slot,'reject',{rev:this.state.roomRevision}).catch(()=>{});await this.fanout(this.state,[slot]);}
 return;
 }
 await this.commit(next);
 }
 act(type,data={}){
 if(!this.canAct())return false;
 this.clearError();this.pending=true;this.view.update();
 const room=this.room,q={type,data,rev:this.state.roomRevision,epoch:room.epoch};
 this.pendingTimer=setTimeout(()=>{if(!this.pending||room!==this.room)return;this.pending=false;this.view.info('Torna a provar quan es recuperi la connexió.');this.view.update();if(!room.isHost)room.send(0,'sync',{epoch:room.epoch}).catch(()=>{});},12000);
 if(room.isHost)this.queue(()=>this.hostAction(0,q)).catch(()=>{this.pending=false;this.view.update()});
 else room.send(0,'action',q).catch(e=>{if(room===this.room){this.pending=false;clearTimeout(this.pendingTimer);this.error(e)}});
 return true;
 }
 scheduleAI(){
 clearTimeout(this.aiTimer);const room=this.room;
 if(!room?.isHost||!room.online||room.phase!=='playing'||!this.state||!this.isBot()||this.state.winner!==null||this.pending)return;
 this.aiTimer=setTimeout(()=>this.queue(async()=>{if(room!==this.room||room.phase!=='playing'||!room.online)return;const next=R.ai(this.state);if(next)await this.commit(next);}),700);
 }
 async start(){
 if(this.connecting||!this.room?.isHost||this.room.phase!=='lobby')return;
 const room=this.room,peers=room.peers.filter(x=>!x.left);
 if(peers.length<2||peers.some(x=>!x.online)){this.error(Error('Calen almenys dos jugadors humans connectats.'));return}
 this.connecting=true;this.renderLobby();
 try{
 const state=R.create(peers,room.capacity,this.mapId,room.epoch);
 // Checkpoint the initial board before opening play. A crash at the start boundary preserves the only generated board.
 this.stagedInitial=copy(state);await room.checkpoint(0,copy(state));
 await room.start();
 if(!this.state)this.accept(state);
 this.stagedInitial=null;await this.queue(()=>this.fanout(state));
 }catch(e){this.error(e)}finally{this.connecting=false;this.renderLobby();this.view.update();this.scheduleAI()}
 }
 async rematch(){
 if(!this.room?.isHost||this.room.phase!=='finished'||this.connecting)return;
 this.connecting=true;this.renderLobby();
 try{await this.room.rematch();show(this.d)}catch(e){this.error(e)}finally{this.connecting=false;this.renderLobby()}
 }
 renderLobby(){
 const room=this.room,peers=room?.peers?.filter(p=>!p.left)||[];
 by('cqRoomTitle').textContent=room?'Sala de conquesta':'Juga en línia';
 by('cqRoomEntry').hidden=!!room;by('cqRoomLobby').hidden=!room;
 by('cqRoomCreate').disabled=this.connecting;by('cqRoomJoin').disabled=this.connecting;by('cqRoomResume').disabled=this.connecting;by('cqRoomResume').hidden=!!room||!window.RemenaRooms?.hasResume(game);
 by('cqRoomClose').textContent=room?(this.state?'Torna a la partida':'Desconnecta (pots reprendre)'):'Enrere';
 by('cqRoomStatus').textContent=room?this.status():(this.connecting?'Connectant…':'Juga amb amics i rivals IA.');
 if(!room){by('cqRoomCountPreview').textContent=by('cqRoomCapacity').value+' places totals · almenys 2 humans';return;}
 by('cqRoomCode').textContent=room.roomId.slice(0,8).toUpperCase();
 by('cqRoomCount').textContent=peers.length+'/'+room.capacity+' humans · '+Math.max(0,room.capacity-peers.length)+' rivals IA';
 by('cqRoomMap').hidden=!room.isHost||room.phase!=='lobby';
 by('cqRoomMap').value=this.mapId;
 by('cqRoomMapLabel').hidden=!room.isHost||room.phase!=='lobby';
 by('cqRoomMapName').textContent=({'classic':'Món clàssic','terra':'Mapamundi','estels':'Arxipèlag'})[this.state?.mapId||this.mapId];
 by('cqRoomStart').hidden=!room.isHost||room.phase!=='lobby';
 by('cqRoomStart').disabled=this.connecting||!room.online||peers.length<2||peers.some(p=>!p.online);
 by('cqRoomContinue').hidden=!this.state;
 by('cqRoomRematch').hidden=!room.isHost||room.phase!=='finished';
 by('cqRoomRetry').hidden=true;
 by('cqRoomLeave').hidden=false;
 const list=by('cqRoomPlayers');list.replaceChildren();
 const colors=['#b2dfff','#ffe4a0','#e1ffa8','#f3ccff','#ffc1b7','#8dffe8'];
 for(let i=0;i<room.capacity;i++){
 const p=peers.find(x=>x.slot===i),li=document.createElement('li'),icon=document.createElement('span'),txt=document.createElement('strong'),meta=document.createElement('small');
 li.style.setProperty('--seat',colors[i]);icon.textContent=p?'♟':'♜';
 txt.textContent=p?p.alias:(room.phase==='lobby'?'Plaça lliure / IA':'Rival IA');
 meta.textContent=p?(p.slot===room.slot?'Tu · ':'')+(p.slot===0?'Amfitrió · ':'')+(p.online?'Connectat':'Reconnectant'):'Plaça '+(i+1);
 li.append(icon,txt,meta);
 if(p&&room.isHost&&p.slot!==0&&!p.online&&room.phase==='lobby'&&typeof room.removeSeat==='function'){
 const btn=document.createElement('button');btn.textContent='Allibera';btn.type='button';btn.onclick=()=>room.removeSeat(p.slot).catch(e=>this.error(e));li.append(btn);
 }
 list.append(li);
 }
 const invite=room.inviteUrl;
 if(invite&&by('cqRoomLink').value!==invite){by('cqRoomLink').value=invite;this.drawQR(invite)}
 by('cqRoomShare').hidden=!navigator.share;
 }
 drawQR(url){
 const canvas=by('cqRoomQR'),ctx=canvas.getContext('2d');
 try{
 const qr=qrcode(0,'M');qr.addData(url);qr.make();const count=qr.getModuleCount(),side=(count+8)*4;canvas.width=canvas.height=side;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);ctx.fillStyle='#151b20';
 for(let y=0;y<count;y++)for(let x=0;x<count;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*4,(y+4)*4,4,4);
 }catch(e){this.error(Error('No s’ha pogut generar el QR. Copia l’enllaç.'))}
 }
 async copyInvite(){
 const field=by('cqRoomLink');if(!field.value)return;
 try{await navigator.clipboard.writeText(field.value);this.view.info('Enllaç copiat!')}
 catch{field.focus();field.select();try{document.execCommand('copy')}catch{}}
 }
 async shareInvite(){try{await navigator.share({title:'Conquesta · Remena!',url:by('cqRoomLink').value})}catch(e){if(e.name!=='AbortError')this.copyInvite()}}
 async scan(){
 if(this.camera||!navigator.mediaDevices?.getUserMedia||typeof jsQR!=='function'){this.error(Error('No es pot obrir la càmera. Enganxa l’enllaç de la invitació.'));return;}
 try{
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
 if(!this.d.open){stream.getTracks().forEach(x=>x.stop());return}
 const video=by('cqRoomVideo');this.camera={stream,frame:0};video.srcObject=stream;by('cqRoomScanPanel').hidden=false;await video.play();
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
 const tick=()=>{if(!this.camera)return;if(video.readyState>=2){
 c.width=video.videoWidth;c.height=video.videoHeight;ctx.drawImage(video,0,0);
 const im=ctx.getImageData(0,0,c.width,c.height),code=jsQR(im.data,im.width,im.height);
 if(code){const invite=inviteFrom(code.data);if(invite){by('cqRoomJoinUrl').value=code.data;this.stopScan();this.clearError();if(safeAlias(this.input.value))this.connect('join');return}}
 }this.camera.frame=requestAnimationFrame(tick)};
 tick();
 }catch(e){this.stopScan();this.error(Error('No s’ha pogut accedir a la càmera. Pots enganxar l’enllaç.'))}
 }
 stopScan(){if(this.camera){cancelAnimationFrame(this.camera.frame);this.camera.stream.getTracks().forEach(t=>t.stop());this.camera=null}by('cqRoomVideo').srcObject=null;by('cqRoomScanPanel').hidden=true}
}
window.ConquestaRoomsUI=ConquestaRoomsUI;
})();
