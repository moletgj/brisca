(function(){
'use strict';
const B=window.Brisca,P=window.BriscaProtocol,$=id=>document.getElementById(id);
let role=null,peer=null,conn=null,connected=false,g=null,rev=0,token=null,room=null,waiting=false,closed=false,timer=null,noticeTimer=null,modalMode=null,target=3,lastActionId=0;
const chars=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
const urlHash=new URLSearchParams(location.hash.slice(1)),incomingRoom=urlHash.get('room'),incomingKey=urlHash.get('key');
const guestLink=valid(incomingRoom)&&valid(incomingKey);
function peerOptions(){const o={debug:0,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478','turn:eu-0.turn.peerjs.com:3478?transport=tcp','turn:us-0.turn.peerjs.com:3478?transport=tcp'],username:'peerjs',credential:'peerjsp'}],sdpSemantics:'unified-plan'}};if(location.hostname==='127.0.0.1'||location.hostname==='localhost'){
 const t=new URLSearchParams(location.search);if(t.get('testPeer')==='1')Object.assign(o,{host:location.hostname,port:9000,path:'/brisca',secure:false,debug:3,config:{iceServers:[]}});
 }return o}
function name(p){return p===0?'Tu':'Rival'}
function imagePath(c){return window.DECK_ART[B.id(c)]}
function card(c,cls='',button=false){const e=document.createElement(button?'button':'div');e.className='card '+cls;if(button)e.type='button';const img=document.createElement('img');img.className='card-art';img.src=imagePath(c);img.alt='';img.draggable=false;e.append(img);e.setAttribute('aria-label',c.n+' de '+B.LABEL[c.s].toLowerCase());return e}
function text(id,str){$(id).textContent=str}
function state(){return g}
function net(label,good=false){text('netBadge',label);$('netBadge').classList.toggle('connected',good);$('netBadge').classList.toggle('disconnected',!good)}
function notice(msg){const n=$('notice');n.textContent=msg;n.classList.remove('hidden');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.add('hidden'),3000)}
function show(html,mode){modalMode=mode;$('modalContent').innerHTML=html;$('modal').classList.remove('hidden')}
function hide(){modalMode=null;$('modal').classList.add('hidden')}
function send(m){if(!conn?.open)return false;try{conn.send(m);return true}catch{return false}}
function publish(){if(role==='host'&&g&&connected)send({t:'state',rev,g:P.project(g)});render()}
function setStatus(s){const el=$('onlineStatus');if(el)el.textContent=s}
function action(action){
 if(!connected||!g||waiting)return;
 if(role==='host'){
  try{P.move(g,0,action);rev++;publish();advance()}catch(e){notice(e.message)}
 }else{
  waiting=true;if(!send({t:'move',rev,id:++lastActionId,action})){waiting=false;notice('Connexió no disponible')}render();
 }
}
function advance(){
 clearTimeout(timer);
 if(!connected||role!=='host'||!g||g.phase!=='trickEnd')return;
 if(B.swapOptions(g,g.turn).length)return;
 timer=setTimeout(()=>{if(connected&&g.phase==='trickEnd'){B.finishTrick(g);rev++;publish()}},950);
}
function lobby(){
 const intro=guestLink?'T’han convidat a jugar una partida.':'Crea una partida i comparteix-ne l’enllaç amb qui vulguis. Tots dos jugareu amb el vostre dispositiu.';
 show('<h2 id="modalTitle">Brisca en línia</h2><p>'+intro+'</p><div class="online-mode-buttons">'+(guestLink?'<button id="joinBtn" class="action-btn">Uneix-te a la partida</button>':'<label>Partida a <select id="target"><option value="1">1 mà guanyada</option><option value="3" selected>3 mans guanyades</option><option value="5">5 mans guanyades</option></select></label><button id="hostBtn" class="action-btn">Crea una partida</button>')+'<a class="action-btn secondary" href="./">Menú principal</a></div><p class="online-note">Sense comptes. La connexió utilitza WebRTC i el servei públic PeerJS per trobar el rival (pot fer de relé en algunes xarxes). No es demana càmera ni micròfon.</p><div class="online-status" id="onlineStatus">A punt.</div>','lobby');
 if(guestLink)$('joinBtn').onclick=join;else $('hostBtn').onclick=()=>{target=+$('target').value;host()};
}
function invite(){
 let u=new URL(location.href);u.hash=new URLSearchParams({room,key:token}).toString();
 return u.href
}
function hostDialog(message){
 const link=invite();
 show('<h2 id="modalTitle">'+(g?'Partida en pausa':'Convida el teu rival')+'</h2><p>Envia aquest enllaç. Mantén aquesta pàgina oberta mentre l’altra persona entra.</p><label for="connCode">Enllaç privat de la partida</label><textarea id="connCode" readonly rows="3"></textarea><div class="link-actions"><button class="action-btn" id="copyLink">Copia l’enllaç</button><button class="action-btn secondary" id="shareLink">Comparteix</button></div><div class="online-status" id="onlineStatus"></div><div class="modal-actions"><button class="action-btn secondary" id="exitBtn">Surt</button>'+(connected?'<button id="resumeBtn" class="action-btn">Continua</button>':'')+'</div>','connection');
 $('connCode').value=link;setStatus(message);$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(link);notice('Enllaç copiat')}catch{$('connCode').focus();$('connCode').select();notice('Selecciona i copia l’enllaç')}};
 $('shareLink').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'Partida de Brisca',url:link})}catch(e){if(e.name!=='AbortError')notice('No s’ha pogut compartir')}}else $('copyLink').click()};
 $('exitBtn').onclick=leave;if(connected)$('resumeBtn').onclick=hide;
}
function guestDialog(message){
 show('<h2 id="modalTitle">'+(g?'Partida en pausa':'Connectant amb el rival')+'</h2><p>La partida s’atura si es perd la connexió. Si l’amfitrió continua a la pàgina, pots tornar-hi.</p><div class="online-status" id="onlineStatus"></div><div class="modal-actions"><button id="exitBtn" class="action-btn secondary">Surt</button><button id="retryBtn" class="action-btn">Torna a connectar</button></div>','connection');
 setStatus(message);$('exitBtn').onclick=leave;$('retryBtn').onclick=()=>{cleanupPeer();join()};
}
function cleanupPeer(){if(conn){const c=conn;conn=null;try{c.close()}catch{}}if(peer){const p=peer;peer=null;try{p.destroy()}catch{}}connected=false;waiting=false;clearTimeout(timer)}
function leave(){closed=true;cleanupPeer();location.href='./'}
function disconnected(c,message){
 if(c!==conn||closed)return;conn=null;connected=false;waiting=false;clearTimeout(timer);net('Connexió perduda');
 if(role==='host'){if(peer?.disconnected){try{peer.reconnect()}catch{}}hostDialog(message||'Esperant que el rival torni…')}
 else guestDialog(message||'Connexió perduda. Torna a connectar.');
 render(false)
}
function errorMessage(e){return e?.type==='peer-unavailable'?'La partida no es troba. Comprova que l’amfitrió tingui la pàgina oberta.':e?.type==='browser-incompatible'?'Aquest navegador no permet WebRTC. Prova Chrome o Firefox.':'No s’ha pogut establir la connexió. Torna-ho a provar o canvia de xarxa.'}
function host(){
 if(!window.Peer){setStatus('No s’ha carregat el servei de connexió.');return}
 role='host';room=chars();token=chars();hostDialog('Creant la partida…');net('Creant partida');closed=false;
 const instance=peer=new Peer('brisca-'+room,peerOptions());
 instance.on('open',()=>{if(peer===instance)setStatus('Esperant el teu rival…')});
 instance.on('connection',c=>{
  if(peer!==instance||conn?.open){c.close();return}
  let authed=false;
  let authTimer=setTimeout(()=>{if(!authed)c.close()},40000);
  c.on('open',()=>{clearTimeout(authTimer);authTimer=setTimeout(()=>{if(!authed)c.close()},10000)});
  c.on('data',m=>{
   if(!authed){
    if(!m||m.t!=='hello'||m.token!==token||m.v!==1||conn?.open){c.close();return}
    authed=true;clearTimeout(authTimer);conn=c;connected=true;waiting=false;
    if(!g){g=B.newGame({players:2,target,allowSwap:true});rev=1}
    net('En línia · 2 jugadors',true);hide();publish();advance();return
   }
   if(c!==conn||!connected||!m||m.t!=='move')return;
   if(m.rev!==rev){send({t:'state',rev,g:P.project(g)});return}
   try{P.move(g,1,m.action);rev++;publish();advance()}catch(e){send({t:'error',message:'Jugada no vàlida',rev,g:P.project(g)})}
  });
  c.on('close',()=>{clearTimeout(authTimer);disconnected(c)});
  c.on('error',()=>{clearTimeout(authTimer);disconnected(c,'Connexió interrompuda.')});
 });
 instance.on('error',e=>{if(peer!==instance)return;setStatus(errorMessage(e));if(!connected){net('Error de connexió');if(!g){const retry=document.createElement('button');retry.className='action-btn secondary';retry.textContent='Torna-ho a provar';retry.onclick=()=>{cleanupPeer();host()};$('onlineStatus')?.append(document.createElement('br'),retry)}}});
 instance.on('disconnected',()=>{if(peer===instance&&!closed){try{instance.reconnect()}catch{}if(!connected)setStatus('Reconnectant al servei de connexió…')}});
}
function join(){
 if(!guestLink||!window.Peer){setStatus('Enllaç no vàlid o servei no disponible.');return}
 role='guest';room=incomingRoom;token=incomingKey;guestDialog('Obrint la connexió…');net('Connectant');closed=false;
 const instance=peer=new Peer('brisca-guest-'+chars(),peerOptions());
 const openTimer=setTimeout(()=>{if(peer===instance&&!connected)setStatus('El servei de connexió no respon. Torna-ho a provar.')},20000);
 instance.on('open',()=>{clearTimeout(openTimer);if(peer!==instance)return;
  setStatus('Buscant el rival per internet…');
  const c=conn=instance.connect('brisca-'+room,{reliable:true,serialization:'json'});
  let authTimer=setTimeout(()=>{if(!connected&&conn===c){c.close();disconnected(c,'No hi ha resposta de l’amfitrió. Torna a connectar.')}},40000);
  c.on('open',()=>{if(conn!==c)return;setStatus('Sincronitzant la partida…');send({t:'hello',v:1,token})});
  c.on('data',m=>{if(conn!==c||!m||!['state','error'].includes(m.t)||!Number.isInteger(m.rev)||m.rev<rev||!P.validate(m.g))return;clearTimeout(authTimer);g=m.g;rev=m.rev;waiting=false;connected=true;net('En línia · 2 jugadors',true);if(modalMode==='connection'||modalMode==='lobby'||modalMode==='result')hide();if(m.t==='error')notice('Jugada no vàlida');render()});
  c.on('close',()=>{clearTimeout(authTimer);disconnected(c)});
  c.on('error',()=>{clearTimeout(authTimer);disconnected(c,'Connexió interrompuda.')});
 });
 instance.on('error',e=>{if(peer!==instance)return;if(!connected){setStatus(errorMessage(e));net('Error de connexió')}})
}
function render(showResult=true){
 $('table').classList.add('duel','online-table');$('seat1').classList.add('hidden');$('seat3').classList.add('hidden');
 if(!g)return;
 text('usLabel','TU');text('themLabel','RIVAL');text('scoreUs',g.totals[0]);text('scoreThem',g.totals[1]);$('barUs').style.width=g.totals[0]/120*100+'%';$('barThem').style.width=g.totals[1]/120*100+'%';
 text('roundLabel','Mà '+g.round);text('trumpLabel',B.LABEL[g.trump]);$('trumpIcon').replaceChildren();const ti=document.createElement('img');ti.src=imagePath({s:g.trump,n:1});ti.alt='';$('trumpIcon').append(ti);
 text('trickLabel','Basa '+g.trickNo+' de 20');text('variantLabel','En línia');$('recent').disabled=!g.lastTrick.length;
 $('seat2').querySelector('.player-name').textContent='Rival';$('seat2').classList.toggle('turn',g.turn===1&&g.phase==='play');
 const backs=$('seat2').querySelector('.back-hand');backs.replaceChildren();for(let i=0;i<g.hands[1].length;i++){let b=document.createElement('div');b.className='back-card';backs.append(b)}
 for(let i=0;i<4;i++){$('slot'+i).replaceChildren();$('slot'+i).classList.remove('winner')}
 for(const t of g.trick){const slot=$('slot'+(t.p===1?2:0));slot.append(card(t.card));slot.classList.toggle('winner',g.phase==='trickEnd'&&g.turn===t.p)}
 $('tableBrand').classList.toggle('hidden',g.trick.length>0);
 const stack=$('deckStack');stack.replaceChildren();if(g.face){stack.append(card(g.face,'up-card'));if(g.stock.length){let b=document.createElement('div');b.className='back-card stock-card';stack.append(b)}}else{let b=document.createElement('div');b.className='empty-stock';b.textContent='✓';stack.append(b)}
 const count=g.stock.length+(g.face?1:0);$('deckMeta').innerHTML='<b>'+count+'</b> '+(count===1?'carta':'cartes')+'<small>'+ (count?'MALL I TRIOMF':'MALL BUIT')+'</small>';
 const playable=connected&&!waiting&&g.phase==='play'&&g.turn===0;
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
 if(role==='host')$('nextHand').onclick=()=>{if(!connected)return;if(final)g=B.newGame({players:2,target,allowSwap:true});else B.startHand(g);rev++;hide();publish()};
}
function history(){
 if(!g)return;show('<h2 id="modalTitle">Històric de mans</h2><div class="history-summary"><span>Tu <b>'+g.wins[0]+'</b></span><span>Rival <b>'+g.wins[1]+'</b></span></div>'+(g.history.length?'<div class="history-scroll"><table class="score-history"><thead><tr><th>Mà</th><th>Triomf</th><th>Punts</th><th>Mans</th></tr></thead><tbody>'+g.history.slice().reverse().map(h=>'<tr><td>'+h.round+'</td><td>'+B.LABEL[h.trump]+'</td><td>'+h.total.join(' – ')+'</td><td>'+h.wins.join(' – ')+'</td></tr>').join('')+'</tbody></table></div>':'<p>Encara no s’ha acabat cap mà.</p>')+'<div class="modal-actions"><button id="returnBtn" class="action-btn">Torna</button></div>','history');$('returnBtn').onclick=()=>{hide();render()}
}
function recent(){if(!g?.lastTrick.length)return;show('<h2 id="modalTitle">Darrera basa</h2><div id="recentCards" class="last-grid"></div><div class="modal-actions"><button id="returnBtn" class="action-btn">Torna</button></div>','recent');for(const t of g.lastTrick){let row=document.createElement('div');row.textContent=name(t.p);row.append(card(t.card));$('recentCards').append(row)}$('returnBtn').onclick=()=>{hide();render()}}
$('recent').onclick=recent;$('scoreBoard').onclick=history;$('settings').onclick=()=>{if(role==='host')hostDialog(connected?'Rival connectat.':'Esperant el rival');else if(role==='guest'&&connected){show('<h2 id="modalTitle">Connexió</h2><div class="online-status">Rival connectat. Partida en línia.</div><div class="modal-actions"><button id="exitBtn" class="action-btn secondary">Surt</button><button id="returnBtn" class="action-btn">Continua</button></div>','options');$('exitBtn').onclick=leave;$('returnBtn').onclick=()=>{hide();render()}}else lobby()};
window.addEventListener('pagehide',()=>{closed=true;cleanupPeer()});
render();lobby();
})();
