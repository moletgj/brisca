(function(){
'use strict';
const B=window.Brisca,P=window.BriscaProtocol,$=id=>document.getElementById(id);
// Optional telemetry: the portal owns consent, session and transport. No game state is sent.
const stats=(()=>{try{return window.parent!==window?window.parent.RemenaTelemetry:null}catch{return null}})();
let statsGame=null;
function statStart(game,mode){stats?.abandon(statsGame);statsGame=stats?.start(game,mode)||null}
function statFinish(){if(statsGame!==null){stats?.finish(statsGame);statsGame=null}}
let role=null,relay=null,connected=false,g=null,rev=0,token=null,room=null,hostSecret=null,waiting=false,closed=false,timer=null,noticeTimer=null,modalMode=null,target=3,lastActionId=0,reconnectTimer=null,retries=0,pendingMove=null,finalAcknowledged=false;
const recoveryGame='brisca-online',recovery=window.RemenaRecovery;
function sameSession(v){return v&&v.role===role&&v.room===room&&v.key===token}
function clearSaved(force=false){try{const current=recovery?.load(recoveryGame);if(force||!role||!current||sameSession(current))recovery?.clear(recoveryGame,force||!role?undefined:room)}catch{}}
function save(){
 if(!role||!room||!token)return;
 // A final result is kept by the host until the rival confirms receipt.
 if(g?.phase==='gameEnd'&&(role==='guest'||finalAcknowledged))return;
 try{const current=recovery?.load(recoveryGame);if(current&&!sameSession(current))return;recovery?.save(recoveryGame,{role,room,key:token,secret:hostSecret,g,rev,target,lastActionId,pendingMove,finished:g?.phase==='gameEnd'})}catch{}
}
function readSaved(){
 try{
  const v=recovery?.load(recoveryGame); if(!v||!['host','guest'].includes(v.role)||!valid(v.room)||!valid(v.key)||v.role==='host'&&!valid(v.secret)||!Number.isSafeInteger(v.rev)||v.rev<0||![1,3,5].includes(v.target))return null;
  if(v.g){
   if(v.role==='host'){
    const c=x=>x&&B.SUITS.includes(x.s)&&B.ORDER.includes(x.n);
    if(!v.g.hands?.every(a=>Array.isArray(a)&&a.every(c))||!v.g.stock?.every(c)||!P.validate(P.project(v.g)))return null;
   }else if(!P.validate(v.g))return null;
  }
  return v
 }catch{return null}
}
function restore(v){
 cleanupRelay();role=v.role;room=v.room;token=v.key;hostSecret=v.role==='host'?v.secret:null;g=v.g||null;rev=v.rev;target=v.target;lastActionId=Number.isSafeInteger(v.lastActionId)?v.lastActionId:0;pendingMove=v.role==='guest'&&v.pendingMove?.rev===v.rev?v.pendingMove:null;finalAcknowledged=false;closed=false;retries=0;
 paused('Recuperant la partida desada…');relayConnect()
}
function canRestore(v){return v&&(!guestLink||v.room===incomingRoom&&v.key===incomingKey)}
function forget(){
 if(!confirm('Segur que vols oblidar aquesta partida desada? No la podràs recuperar.'))return;
 clearSaved();closed=true;cleanupRelay();stats?.abandon(statsGame);statsGame=null;role=null;room=null;token=null;hostSecret=null;g=null;rev=0;pendingMove=null;finalAcknowledged=false;net('Sense connexió');$('hand').replaceChildren();for(let i=0;i<4;i++)$('slot'+i).replaceChildren();lobby()
}
function forgetButton(){return '<button id="forgetGame" class="action-btn secondary">Oblida la partida</button>'}
function bindForget(){const b=$('forgetGame');if(b)b.onclick=forget}
const chars=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
const urlHash=new URLSearchParams(location.hash.slice(1)),incomingRoom=urlHash.get('room'),incomingKey=urlHash.get('key');
const guestLink=valid(incomingRoom)&&valid(incomingKey);
function name(p){return p===0?'Tu':'Rival'}
function imagePath(c){return window.DECK_ART[B.id(c)]}
function trumpArtwork(s){
 const view={oros:'42 100 216 230',copes:'56 84 190 265',espases:'86 82 128 267',bastos:'100 82 100 267'}[s];
 const href=window.DECK_ART?.[s+'-1'];
 if(!view||!href)return '<span aria-hidden="true">✦</span>';
 const [x,y,w,h]=view.split(' ');
 return '<svg class="trump-art" viewBox="'+view+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><clipPath id="trumpCrop"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/></clipPath></defs><image clip-path="url(#trumpCrop)" href="'+href+'" x="0" y="0" width="300" height="432"/></svg>';
}
function card(c,cls='',button=false){const e=document.createElement(button?'button':'div');e.className='card '+cls;if(button)e.type='button';const img=document.createElement('img');img.className='card-art';img.src=imagePath(c);img.alt='';img.draggable=false;e.append(img);e.setAttribute('aria-label',c.n+' de '+B.LABEL[c.s].toLowerCase());return e}
function text(id,str){$(id).textContent=str}
function state(){return g}
function net(label,good=false){text('netBadge',label);$('netBadge').classList.toggle('connected',good);$('netBadge').classList.toggle('disconnected',!good)}
function notice(msg){const n=$('notice');n.textContent=msg;n.classList.remove('hidden');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.add('hidden'),3000)}
function show(html,mode){modalMode=mode;$('modalContent').innerHTML=html;$('modal').classList.remove('hidden')}
function hide(){modalMode=null;$('modal').classList.add('hidden')}
function send(m){return relay?.send(m)===true}
function publish(){save();if(role==='host'&&g&&connected)send({t:'state',rev,g:P.project(g)});render()}
function setStatus(s){const el=$('onlineStatus');if(el)el.textContent=s}
function action(action){
 if(!connected||!g||waiting)return;
 if(role==='host'){
  try{P.move(g,0,action);rev++;publish();advance()}catch(e){notice(e.message)}
 }else{
  waiting=true;pendingMove={t:'move',rev,id:++lastActionId,action};save();if(!send(pendingMove)){paused('Connexió interrompuda. La jugada es recuperarà.');scheduleReconnect()}render();
 }
}
function advance(){
 clearTimeout(timer);
 if(!connected||role!=='host'||!g||g.phase!=='trickEnd')return;
 if(B.swapOptions(g,g.turn).length)return;
 timer=setTimeout(()=>{if(connected&&g.phase==='trickEnd'){B.finishTrick(g);rev++;publish()}},950);
}
function lobby(){
 const saved=readSaved();const intro=guestLink?'T’han convidat a jugar una partida.':'Crea una partida i comparteix-ne l’enllaç amb qui vulguis. Tots dos jugareu amb el vostre dispositiu.';
 show('<h2 id="modalTitle">Brisca en línia</h2><p>'+intro+'</p><div class="online-mode-buttons">'+(guestLink?'<button id="joinBtn" class="action-btn">Uneix-te a una partida</button>':'<label>Mans per guanyar <select id="target"><option value="1">1 mà</option><option value="3" selected>3 mans</option><option value="5">5 mans</option></select></label><button id="hostBtn" class="action-btn">Crea una partida</button>')+(saved?'<button id="recoverBtn" class="action-btn">Continua la partida desada</button>'+forgetButton():'')+'<a class="action-btn secondary" href="./">Menú principal</a></div><p class="online-note">Sense comptes. Connexió segura mitjançant un relé de partides. La partida es desa de manera privada i la pots recuperar durant 24 hores.</p><div class="online-status" id="onlineStatus">A punt.</div>','lobby');
 if(guestLink)$('joinBtn').onclick=join;else $('hostBtn').onclick=()=>{const t=+$('target').value;if(saved&&!confirm('Tens una partida desada. Vols substituir-la per una partida nova?'))return;target=t;host()};if(saved){$('recoverBtn').onclick=()=>restore(saved);bindForget()}
}
function invite(){
 let u=new URL(location.href);u.search='?v=41';u.hash=new URLSearchParams({room,key:token}).toString();
 return u.href
}
function hostDialog(message){
 const link=invite();
 show('<h2 id="modalTitle">'+(g?'Partida en pausa':'Convida el teu rival')+'</h2><p>Envia aquest enllaç. Si tanques el joc, podràs tornar a obrir la mateixa partida durant 24 hores.</p><label for="connCode">Enllaç privat de la partida</label><textarea id="connCode" readonly rows="3"></textarea><div class="link-actions"><button class="action-btn" id="copyLink">Copia l’enllaç</button><button class="action-btn secondary" id="shareLink">Comparteix</button></div><div class="online-status" id="onlineStatus"></div><div class="modal-actions"><button class="action-btn secondary" id="exitBtn">Surt</button>'+forgetButton()+(connected?'<button id="resumeBtn" class="action-btn">Continua</button>':'')+'</div>','connection');
 $('connCode').value=link;setStatus(message);$('copyLink').disabled=!relay?.open;$('shareLink').disabled=!relay?.open;$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(link);notice('Enllaç copiat')}catch{$('connCode').focus();$('connCode').select();notice('Selecciona i copia l’enllaç')}};
 $('shareLink').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'Partida de Brisca',url:link})}catch(e){if(e.name!=='AbortError')notice('No s’ha pogut compartir')}}else $('copyLink').click()};
 window.LaTaula?.mountInviteQR(link,relay?.open===true);
 $('exitBtn').onclick=leave;bindForget();if(connected)$('resumeBtn').onclick=hide;else if(!relay?.open){const retry=document.createElement('button');retry.className='action-btn secondary';retry.textContent='Torna-ho a provar';retry.onclick=()=>{cleanupRelay();relayConnect();hostDialog('Reconnectant…')};$('onlineStatus').append(document.createElement('br'),retry)}
}
function guestDialog(message){
 show('<h2 id="modalTitle">'+(g?'Partida en pausa':'Connectant amb el rival')+'</h2><p>La partida queda en pausa fins que el rival torni. La pots recuperar durant 24 hores.</p><div class="online-status" id="onlineStatus"></div><div class="modal-actions"><button id="exitBtn" class="action-btn secondary">Surt</button><button id="retryBtn" class="action-btn">Torna a connectar</button>'+forgetButton()+'</div>','connection');
 setStatus(message);$('exitBtn').onclick=leave;bindForget();$('retryBtn').onclick=()=>{cleanupRelay();retries=0;closed=false;relayConnect()};
}
function cleanupRelay(){const old=relay;relay=null;old?.close();connected=false;waiting=false;clearTimeout(timer);clearTimeout(reconnectTimer)}
function leave(){window.LaTaula?.goHome()}
window.RemenaExitHooks={cleanup(){save();stats?.abandon(statsGame);statsGame=null;closed=true;cleanupRelay()}}
function messageFor(code){return ({'not-found':'Esperant que l’amfitrió recuperi la partida…','expired':'Esperant que es recuperi la sala…','occupied':'Esperant que s’alliberi la connexió anterior…','rate-limit':'Massa missatges. Espera un moment i torna-ho a provar.','forbidden':'L’enllaç no és vàlid.','timeout':'El servidor no ha respost. Torna-ho a provar.','network':'No hi ha connexió amb el servidor.'})[code]||'Connexió interrompuda. Torna-ho a provar.'}
function paused(message){
 connected=false;waiting=false;clearTimeout(timer);net('Partida en pausa');
 if(role==='host')hostDialog(message||'Esperant que el rival torni…');else guestDialog(message||'Esperant l’amfitrió…');
 render(false)
}
function peerReady(present){
 if(!present){paused(role==='host'?'Partida creada. Esperant el teu rival…':'Esperant que l’amfitrió es connecti…');return}
 if(role==='host'){
  connected=true;waiting=false;
  if(!g){g=B.newGame({players:2,target,allowSwap:true});statStart('brisca','online-host');rev=1;finalAcknowledged=false}
  net('En línia · 2 jugadors',true);hide();publish();advance()
 }else{
  net('Sincronitzant…');if(!g)setStatus('Sincronitzant la partida…')
 }
}
function receive(m){
 if(!m)return;
 if(role==='host'){
  if(m.t==='final-ack'&&g?.phase==='gameEnd'&&m.rev===rev){finalAcknowledged=true;clearSaved();return}
  if(!connected||m.t!=='move')return;
  if(m.rev!==rev){publish();return}
  try{P.move(g,1,m.action);rev++;publish();advance()}catch(e){send({t:'error',message:'Jugada no vàlida',rev,g:P.project(g)})}
 }else{
  if(!['state','error'].includes(m.t)||!Number.isSafeInteger(m.rev)||!P.validate(m.g))return;
  if(m.rev<rev){paused('La còpia del rival és antiga. Esperant que recuperi la partida correcta…');return}
  // Count only a genuine start projection or observed final->new transition, not resumed middle games.
   const newGuest=!g||g.phase==='gameEnd';
   if(newGuest&&m.g.phase==='play'&&m.g.round===1&&m.g.trickNo===1&&m.g.trick.length===0)statStart('brisca','online-guest');
   g=m.g;rev=m.rev;waiting=false;connected=true;net('En línia · 2 jugadors',true);
  // A move with this same revision was not applied; retry with the same id.
  // Once the host advances its revision, a retransmission cannot be applied twice.
  if(pendingMove){
   if(pendingMove.rev<rev||m.t==='error')pendingMove=null;
   else if(pendingMove.rev===rev){waiting=true;if(!send(pendingMove)){paused('Reconnectant la jugada…');scheduleReconnect();return}}
  }
  if(g.phase==='gameEnd'){pendingMove=null;clearSaved();send({t:'final-ack',rev})}else save();
  if(['connection','lobby','result'].includes(modalMode))hide();
  if(m.t==='error')notice('Jugada no vàlida');render()
 }
}
function relayConnect(){
 clearTimeout(reconnectTimer);let instance;
 const failed=code=>{if(relay!==instance||closed)return;const msg=messageFor(code);paused(msg);if(['network','timeout','not-found','expired','occupied','rate-limit'].includes(code))scheduleReconnect();};
 instance=relay=new window.BriscaRelay({role,room,key:token,hostSecret,onReady:present=>{if(relay!==instance)return;retries=0;peerReady(present)},onPeer:present=>{if(relay!==instance)return;peerReady(present)},onMessage:m=>{if(relay===instance)receive(m)},onError:failed,onClose:()=>{if(relay!==instance||closed)return;paused('Connexió perduda.');scheduleReconnect()}});
 instance.connect().catch(()=>failed('network'))
}
function scheduleReconnect(){
 if(closed||!role||navigator.onLine===false)return;clearTimeout(reconnectTimer);const delay=Math.min(30000,1000*2**Math.min(retries++,5));
 reconnectTimer=setTimeout(()=>{if(!closed){relay?.close();relayConnect()}},delay)
}
function host(){
 clearSaved(true);cleanupRelay();stats?.abandon(statsGame);statsGame=null;role='host';room=chars();token=chars();hostSecret=chars();g=null;rev=0;lastActionId=0;pendingMove=null;finalAcknowledged=false;retries=0;closed=false;save();
 hostDialog('Creant la partida al servidor…');net('Creant partida');relayConnect()
}
function join(){
 if(!guestLink){setStatus('Enllaç no vàlid.');return}
 const saved=readSaved();if(saved){if(canRestore(saved)){restore(saved);return}if(!confirm('Tens una altra partida desada. Vols substituir-la per aquesta invitació?'))return;}
 clearSaved(true);cleanupRelay();role='guest';room=incomingRoom;token=incomingKey;hostSecret=null;g=null;rev=0;lastActionId=0;pendingMove=null;finalAcknowledged=false;retries=0;closed=false;save();relayConnect();guestDialog('Obrint la connexió segura…');net('Connectant')
}
function render(showResult=true){
 if(g?.phase==='gameEnd')statFinish();
 $('table').classList.add('duel','online-table');$('seat1').classList.add('hidden');$('seat3').classList.add('hidden');
 if(!g)return;
 text('usLabel','TU');text('themLabel','RIVAL');text('scoreUs',g.totals[0]);text('scoreThem',g.totals[1]);$('barUs').style.width=g.totals[0]/120*100+'%';$('barThem').style.width=g.totals[1]/120*100+'%';
 text('roundLabel','Mà '+g.round);text('trumpLabel',B.LABEL[g.trump]);$('trumpIcon').innerHTML=trumpArtwork(g.trump);
 text('trickLabel','Basa '+g.trickNo+' de 20');text('variantLabel','En línia');$('recent').disabled=!g.lastTrick.length;
 $('seat2').querySelector('.player-name').textContent='Rival';$('seat2').classList.toggle('turn',g.turn===1&&g.phase==='play');
 const backs=$('seat2').querySelector('.back-hand');backs.replaceChildren();for(let i=0;i<g.hands[1].length;i++){let b=document.createElement('div');b.className='back-card';backs.append(b)}
 for(let i=0;i<4;i++){$('slot'+i).replaceChildren();$('slot'+i).classList.remove('winner')}
 for(const t of g.trick){const slot=$('slot'+(t.p===1?2:0));slot.append(card(t.card));slot.classList.toggle('winner',g.phase==='trickEnd'&&g.turn===t.p)}
 $('tableBrand').classList.toggle('hidden',g.trick.length>0);
 const stack=$('deckStack');stack.replaceChildren();if(g.face){stack.append(card(g.face,'up-card'));if(g.stock.length){let b=document.createElement('div');b.className='back-card stock-card';stack.append(b)}}else{let b=document.createElement('div');b.className='empty-stock';b.textContent='✓';stack.append(b)}
 const count=g.stock.length+(g.face?1:0);$('deckMeta').innerHTML='<b>'+count+'</b> '+(count===1?'carta':'cartes')+'<small>'+ (count?'MALL I TRIOMF':'MALL BUIT')+'</small>';
 const playable=connected&&!waiting&&g.phase==='play'&&g.turn===0;
 $('game').dataset.turnState=!connected||waiting?'paused':g.phase==='play'?(playable?'human':'other'):g.phase==='trickEnd'?(g.turn===0?'won':'resolved'):'neutral';
 $('hand').replaceChildren();g.hands[0].forEach(c=>{const el=card(c,playable?'playable':'waiting',true);el.disabled=!playable;el.onclick=()=>action({type:'play',card:B.id(c)});$('hand').append(el)});
 text('handLabel','TU · '+g.hands[0].length+' CARTES');text('legalText','Mans '+g.wins.join(' – ')+' · objectiu '+g.target);
 text('turnText',!connected?'Partida en pausa':waiting?'Sincronitzant…':g.phase==='play'?(g.turn===0?'Et toca jugar':'Juga el rival…'):g.phase==='trickEnd'?(g.turn===0?'Has guanyat la basa':'Guanya el rival')+(B.scoreTrick(g.trick)?' · +'+B.scoreTrick(g.trick):''):'Recompte de punts');
 $('humanActions').replaceChildren();if(connected&&!waiting&&g.phase==='trickEnd'&&g.turn===0&&B.swapOptions(g,0).length){
 const s=document.createElement('button');s.id='swapTrump';s.className='action-btn';s.textContent='Canvia el triomf';s.onclick=()=>action({type:'swap'});const d=document.createElement('button');d.id='keepTrump';d.className='action-btn secondary';d.textContent='Roba carta';d.onclick=()=>action({type:'draw'});$('humanActions').append(s,d)}
 if(showResult&&connected&&['handEnd','gameEnd'].includes(g.phase)&&(!modalMode||modalMode==='result'))result();
}
function result(){
 const r=g.handResult,final=g.phase==='gameEnd',w=r.winner,title=w<0?'Empat a 60':w===0?(final?'Victòria!':'Mà guanyada'):(final?'Ha guanyat el rival':'Mà del rival');
 const tc=i=>'<div class="result-team '+(i?'opponents':'allies')+(w===i?' took-hand':'')+'"><div class="result-name">'+name(i)+(w===i?' ✦':'')+'</div><strong class="raw-total">'+r.total[i]+' <small>punts</small></strong><div class="score-breakdown"><span>Bases <b>'+r.counts[i]+'</b></span><span>Cartes <b>'+r.captured[i].length+'</b></span></div><div class="hand-earned">'+(w===i?'+1 mà':w<0?'Empat':'+0 mans')+'</div></div>';
 show('<div class="result-head"><div class="result-kicker">'+(final?'FINAL DE PARTIDA':'MÀ '+g.round+' · RECOMPTE')+'</div><h2 id="modalTitle">'+title+'</h2><div class="result-trump">Triomf: '+B.LABEL[g.trump]+'</div></div><div class="result-teams">'+tc(0)+tc(1)+'</div><div class="points-track"><i style="width:'+r.total[0]/120*100+'%"></i><i style="width:'+r.total[1]/120*100+'%"></i></div><div class="result-total-label">120 punts totals · 20 bases</div><div class="br-pip-counts">'+[1,3,12,11,10].map(n=>'<div><b>'+r.captured[0].filter(c=>c.n===n).length+'</b><span>'+({1:'As',3:'Tres',12:'Rei',11:'Cavall',10:'Sota'}[n])+' · '+B.VALUES[n]+'</span><b>'+r.captured[1].filter(c=>c.n===n).length+'</b></div>').join('')+'</div><div class="cumulative"><div class="cum-title">Mans guanyades <span>Objectiu '+g.target+'</span></div><div class="cum-score">'+[0,1].map(i=>'<div class="'+(i?'opponents':'allies')+'"><div><small>'+name(i)+'</small><strong>'+g.wins[i]+'</strong></div><div class="progress-track"><i style="width:'+g.wins[i]/g.target*100+'%"></i></div></div>').join('')+'</div></div><div class="modal-actions result-actions"><button id="historyBtn" class="action-btn secondary">Històric</button>'+(role==='host'?'<button class="action-btn" id="nextHand">'+(final?'Revenja':'Següent mà')+'</button>':'<span class="online-note">Esperant l’amfitrió…</span>')+'<button id="exitBtn" class="action-btn secondary">Surt</button></div>','result');
 $('historyBtn').onclick=history;$('exitBtn').onclick=leave;
 if(role==='host')$('nextHand').onclick=()=>{if(!connected)return;if(final){g=B.newGame({players:2,target,allowSwap:true});finalAcknowledged=false;statStart('brisca','online-host')}else B.startHand(g);rev++;hide();publish()};
}
function history(){
 if(!g)return;show('<h2 id="modalTitle">Històric de mans</h2><div class="history-summary"><span>Tu <b>'+g.wins[0]+'</b></span><span>Rival <b>'+g.wins[1]+'</b></span></div>'+(g.history.length?'<div class="history-scroll"><table class="score-history"><thead><tr><th>Mà</th><th>Triomf</th><th>Punts</th><th>Mans</th></tr></thead><tbody>'+g.history.slice().reverse().map(h=>'<tr><td>'+h.round+'</td><td>'+B.LABEL[h.trump]+'</td><td>'+h.total.join(' – ')+'</td><td>'+h.wins.join(' – ')+'</td></tr>').join('')+'</tbody></table></div>':'<p>Encara no s’ha acabat cap mà.</p>')+'<div class="modal-actions"><button id="returnBtn" class="action-btn">Torna</button></div>','history');$('returnBtn').onclick=()=>{hide();render()}
}
function recent(){if(!g?.lastTrick.length)return;show('<h2 id="modalTitle">Darrera basa</h2><div id="recentCards" class="last-grid"></div><div class="modal-actions"><button id="returnBtn" class="action-btn">Torna</button></div>','recent');for(const t of g.lastTrick){let row=document.createElement('div');row.textContent=name(t.p);row.append(card(t.card));$('recentCards').append(row)}$('returnBtn').onclick=()=>{hide();render()}}
$('recent').onclick=recent;$('scoreBoard').onclick=history;$('settings').onclick=()=>{if(role==='host')hostDialog(connected?'Rival connectat.':'Esperant el rival');else if(role==='guest'&&connected){show('<h2 id="modalTitle">Connexió</h2><div class="online-status">Rival connectat. Partida en línia.</div><div class="modal-actions"><button id="exitBtn" class="action-btn secondary">Surt</button><button id="returnBtn" class="action-btn">Continua</button>'+forgetButton()+'</div>','options');$('exitBtn').onclick=leave;bindForget();$('returnBtn').onclick=()=>{hide();render()}}else lobby()};
function retryNow(){
 if(closed||!role)return;cleanupRelay();retries=0;paused('Reconnectant la partida…');relayConnect()
}
window.addEventListener('offline',()=>{if(!closed&&role){cleanupRelay();paused('Sense xarxa. La partida està desada.')}});
window.addEventListener('online',retryNow);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!closed&&role&&!relay?.open)retryNow()});
window.addEventListener('pageshow',e=>{if(e.persisted&&role){closed=false;retryNow()}});
window.addEventListener('pagehide',()=>{save();closed=true;cleanupRelay()});
const initial=readSaved();render();
if(canRestore(initial))restore(initial);
else {
 lobby();
 if(!initial&&recovery?.restore)Promise.resolve(recovery.restore(recoveryGame)).then(()=>{
  // Do not interrupt a new game opened while the private checkpoint is fetched.
  if(role||closed||modalMode!=='lobby')return;
  const recovered=readSaved();if(canRestore(recovered))restore(recovered);else if(recovered)lobby()
 }).catch(()=>{});
}
})();

