(function(){
'use strict';
const B=window.Boti,L=window.BotiLan,$=id=>document.getElementById(id);
const names=['Tu','Rival 2','Company','Rival 1'], k='botifarra-game-v2', prefKey='botifarra-pref-v2';
const defaultPrefs={variant:'occidental',santBotifarra:false,speed:650,assist:true};
// Optional telemetry: the portal owns consent, session and transport. No game state is sent.
const stats=(()=>{try{return window.parent!==window?window.parent.RemenaTelemetry:null}catch{return null}})();
let statsGame=null;
function statStart(game,mode){stats?.abandon(statsGame);statsGame=stats?.start(game,mode)||null}
function statFinish(){if(statsGame!==null){stats?.finish(statsGame);statsGame=null}}
let recovered=false;
let prefs=Object.assign({},defaultPrefs,read(prefKey)||{}),g,blocked=false,timer=null,noticeTimer=null;
let lan={mode:'solo'},soloBackup=null;
const online=()=>lan.mode==='host'||lan.mode==='guest';
const recoveryId='botifarra-online';
const recovery=()=>window.RemenaRecovery;

const remoteSeat=()=>lan.mode==='host'?lan.seat:lan.mode==='guest'?(4-lan.seat)%4:-1;
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function save(){try{if(lan.mode==='solo')localStorage.setItem(k,JSON.stringify(g));localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}}
function restored(){let x=read(k);if(x&&x.version===2&&x.hands?.length===4&&['declare','double','play','trickEnd','handEnd','gameEnd'].includes(x.phase)){recovered=true;return B.ensureHistory(x)};return B.newGame({...prefs,dealer:0})}
g=restored();
const suitColors={oros:'#dba62b',copes:'#bd4535',espases:'#3a8596',bastos:'#54864c'};
function icon(s){
 const outline='#3b2b20';
 if(s==='oros')return '<circle cx="50" cy="50" r="36" fill="#dbad3c" stroke="'+outline+'" stroke-width="5"/><circle cx="50" cy="50" r="27" fill="#eac15a" stroke="#996728" stroke-width="3"/><path d="M56 29c-13 0-19 10-19 18l-6 7 9 2c1 10 5 10 13 12l2 9h15l-7-13c12-12 8-29-7-35Z" fill="#b27c30" stroke="#77501d" stroke-width="2"/><path d="M20 50h6m48 0h6M50 20v6m0 48v6" stroke="#966927" stroke-width="3"/>';
 if(s==='copes')return '<path d="M18 18h64l-7 24Q68 57 54 59V78l17 5v8H29v-8l17-5V59Q29 55 25 42Z" fill="#ac3931" stroke="'+outline+'" stroke-width="4"/><path d="M15 16Q50 9 85 16v8Q50 32 15 24Z" fill="#e9b64d" stroke="'+outline+'" stroke-width="3"/><path d="M30 33l7 14m13-12v20m20-22-7 14M34 84h32" stroke="#e9be64" stroke-width="4" stroke-linecap="round"/>';
 if(s==='espases')return '<path d="M50 5L69 60 50 73 31 60Z" fill="#dbe5e1" stroke="'+outline+'" stroke-width="4"/><path d="M50 9V65" stroke="#60989e" stroke-width="4"/><path d="M23 65Q50 57 77 65l-2 10H25Z" fill="#dfb54e" stroke="'+outline+'" stroke-width="3"/><path d="M44 74h12v17H44Z" fill="#a64037" stroke="'+outline+'" stroke-width="3"/><circle cx="50" cy="94" r="5" fill="#d8a53b" stroke="'+outline+'" stroke-width="2"/>';
 return '<path d="M48 91 40 56C19 42 21 18 42 8 64-1 80 20 72 38 68 48 58 54 59 65l8 24Z" fill="#568348" stroke="'+outline+'" stroke-width="4"/><path d="M43 18q-12 15 4 25m13-25q10 10-3 25m-2 19 6 22" stroke="#b1ba64" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M47 64q-19-3-19-18 17 2 19 18m10-25q15 0 17-11-15-1-17 11" fill="#997a35" stroke="'+outline+'" stroke-width="2"/>';
}
function suitSVG(s){
 const view={oros:'42 100 216 230',copes:'56 84 190 265',espases:'86 82 128 267',bastos:'100 82 100 267'}[s];
 const href=window.BOTI_CARD_DATA?.[s+'-1'];
 if(!view||!href)return '<span class="no-trump" aria-hidden="true">✦</span>';
 const [x,y,w,h]=view.split(' ');
 return '<svg class="trump-art" viewBox="'+view+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><clipPath id="botiCrop-'+s+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/></clipPath></defs><image clip-path="url(#botiCrop-'+s+')" href="'+href+'" x="0" y="0" width="300" height="432"/></svg>';
}
function face(c){
 const key=B.id(c),src=(window.BOTI_CARD_DATA&&window.BOTI_CARD_DATA[key])||('cards/'+key+'.png');
 return '<img class="card-art" src="'+src+'" alt="" draggable="false" decoding="async" />';
}
function cardHTML(c,cls='',button=false){
 const name=(c.n===9?'Manilla':c.n===1?'As':c.n===10?'Sota':c.n===11?'Cavall':c.n===12?'Rei':c.n)+' de '+B.LABEL[c.s].toLowerCase();
 return '<'+(button?'button type="button"':'div')+' class="card '+cls+'" '+(button?'data-card="'+B.id(c)+'" aria-label="'+name+'"':'aria-label="'+name+'"')+'>'+face(c)+'</'+(button?'button':'div')+'>';
}
function badge(c){return '<span class="back-count">'+c+'</span>'}
function render(){
 if(g.phase==='gameEnd')statFinish();
 $('wifi').classList.toggle('connected',online()&&lan.connected);$('wifi').title=online()?'Partida en línia':'Juga en línia';$('scoreUs').textContent=g.scores[0];$('scoreThem').textContent=g.scores[1];$('barUs').style.width=Math.min(100,g.scores[0]/101*100)+'%';$('barThem').style.width=Math.min(100,g.scores[1]/101*100)+'%';
 $('roundLabel').textContent='Mà '+g.round;$('trumpLabel').textContent=g.trump?B.LABEL[g.trump]:'Pendent';$('trumpIcon').innerHTML=g.trump?suitSVG(g.trump):'◇';$('multBadge').textContent='×'+g.mult;
 $('trickLabel').textContent='Basa '+g.trickNo+' de 12';$('variantLabel').textContent=g.variant==='occidental'?'Lliure':'Obligada';$('recent').disabled=!g.lastTrick.length;
 for(let p=1;p<4;p++){let elem=$('seat'+p),h=g.hands[p].length;let seatBadge=elem.querySelector('.ai-badge');seatBadge.textContent=p===remoteSeat()?'Amic':'Màquina';seatBadge.classList.toggle('human-badge',p===remoteSeat());elem.querySelector('.dealer').textContent=p===g.dealer?'R':'';elem.classList.toggle('turn',g.turn===p&&!['handEnd','gameEnd','trickEnd'].includes(g.phase));
  elem.querySelector('.back-hand').innerHTML=h?Array.from({length:Math.min(5,h)},()=>'<div class="back-card"></div>').join('')+badge(h):'';
  let call=g.callLog.filter(o=>o.p===p).at(-1);elem.querySelector('.seat-call').textContent=['declare','double'].includes(g.phase)?call?.label||'':''}
 for(let p=0;p<4;p++){let slot=$('slot'+p),t=g.trick.find(o=>o.p===p);slot.innerHTML=t?cardHTML(t.card):'';slot.classList.toggle('winner',g.phase==='trickEnd'&&g.turn===p)}
 $('tableBrand').classList.toggle('hidden',g.trick.length>0);
 let legalIds=new Set(g.phase==='play'&&g.turn===0?B.legal(g.hands[0],g.trick,g.trump,0,g.variant).map(B.id):[]);
 let hide=g.phase==='declare'&&g.bidder!==0&&g.dealer===2;
 $('hand').innerHTML=g.hands[0].map(c=>hide?'<div class="card hidden-card" aria-label="Carta tapada"></div>':cardHTML(c,g.phase==='play'&&g.turn===0?(legalIds.has(B.id(c))?'playable':(prefs.assist?'locked':'waiting')):'waiting',true)).join('');
 $('hand').querySelectorAll('button').forEach(btn=>{btn.addEventListener('click',()=>onCard(btn.dataset.card))});
 $('handLabel').textContent='TU · '+g.hands[0].length+' CARTES'+(g.dealer===0?' · REPARTEIXES':'');
 const a=$('humanActions');a.innerHTML='';
 const btn=(label,action,s,secondary=false)=>{let b=document.createElement('button');b.type='button';b.className='action-btn'+(secondary?' secondary':'');b.innerHTML=(s?suitSVG(s):'')+label;b.addEventListener('click',action);a.appendChild(b)};
 let msg='',help=online()?'En línia · 2 persones · 2 màquines':'Amb 3 màquines · a 101 punts';
 if(g.phase==='declare'){
  msg=g.turn===0?'Tria el triomf':names[g.turn]+' tria el triomf…';
  if(g.turn===0){B.SUITS.forEach(s=>btn(B.LABEL[s],()=>action('declare',s),s));btn('Botifarra',()=>action('declare','botifarra'),'botifarra');if(g.bidder===g.dealer)btn('Delego',()=>action('declare','delega'),null,true);help='Sense triomf: ×2'}
 } else if(g.phase==='double'){
  msg=g.turn===0?'Vols '+B.doubleName(g).toLowerCase()+'?':names[g.turn]+' decideix…';help='Valor de la mà ×'+g.mult;
  if(g.turn===0){btn(B.doubleName(g),()=>action('double',true));btn('Bé',()=>action('double',false),null,true)}
 }else if(g.phase==='play'){msg=g.turn===0?'Et toca jugar':names[g.turn]+' juga…';if(g.turn===0)help=prefs.assist?legalIds.size+' cartes permeses':'Tria una carta';}
 else if(g.phase==='trickEnd'){msg=g.turn===0?'Has guanyat la basa':names[g.turn]+' guanya la basa';help='+'+B.scoreTrick(g.trick)+' punts de mà'}
 else {msg=g.phase==='gameEnd'?'Partida acabada':'Mà acabada';help='Puntuació actualitzada'}
 if(online()&&!lan.connected)msg='Partida en pausa';else if(lan.mode==='guest'&&lan.pending)msg='Sincronitzant…';$('game').dataset.turnState=(online()&&!lan.connected)||(lan.mode==='guest'&&lan.pending)?'paused':['declare','double','play'].includes(g.phase)?(g.turn===0?'human':'other'):g.phase==='trickEnd'?(g.turn%2===0?'won':'resolved'):'neutral';$('game').dataset.phase=g.phase;$('turnText').textContent=msg;$('legalText').textContent=help;
 save();
}
function move(fn){
 if(blocked||(online()&&!lan.connected)||lan.mode==='guest')return;
 clearTimeout(timer);try{fn();changed()}catch(e){notice(e.message)}
}
function changed(){if(lan.mode==='host'){lan.rev++;publish()}render();schedule()}
function action(kind,value){
 if(blocked||(online()&&!lan.connected))return;
 if(lan.mode==='guest'){
  if(!lan.connected||lan.pending)return;
  if(g.turn!==0){notice('Espera el teu torn');return}
  lan.pending=true;pendingAction={type:'action',version:L.VERSION,rev:lan.rev,kind,value};persistOnline();
  if(!sendPending()){notice('Connexió no disponible. Reconnectant…');disconnected('Sense connexió. Jugada desada.');reconnect('guest')}
  render();return
 }
 move(()=>L.applyAction(g,0,kind,value))
}
function onCard(cid){if(blocked)return;if(g.phase!=='play'||g.turn!==0){notice('Espera el teu torn');return}action('play',cid)}
function notice(msg){let n=$('notice');n.textContent=msg;n.classList.remove('hidden');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.add('hidden'),1800)}
function schedule(){
 clearTimeout(timer);
 if(blocked||(online()&&!lan.connected))return;
 if(g.phase==='handEnd'||g.phase==='gameEnd'){showResult();return}
 if(lan.mode==='guest')return;
 if(g.phase==='trickEnd')timer=setTimeout(()=>move(()=>B.finishTrick(g)),Math.max(800,prefs.speed+250));
 else if(g.turn!==0&&(lan.mode!=='host'||g.turn!==lan.seat))timer=setTimeout(()=>move(()=>B.aiStep(g)),prefs.speed);
}
function showModal(html){clearTimeout(timer);blocked=true;$('modalContent').innerHTML=html;$('modal').classList.remove('hidden')}
function closeModal(){blocked=false;$('modal').classList.add('hidden');render();schedule()}
function newGame(){
 blocked=false;$('modal').classList.add('hidden');g=B.newGame({...prefs,dealer:0});statStart('botifarra',lan.mode==='host'?'online-host':'solo');changed()
}
function scoreBars(values,cap,cls=''){
 return '<div class="points-track '+cls+'" aria-hidden="true"><i style="width:'+Math.min(100,values[0]/cap*100)+'%"></i><i style="width:'+Math.min(100,values[1]/cap*100)+'%"></i></div>';
}
function showResult(){
 B.ensureHistory(g);
 const r=g.handResult,win=g.scores[0]>=101,final=g.phase==='gameEnd',t=r.earned[0]>0?0:r.earned[1]>0?1:-1;
 const title=final?(win?'Hem guanyat!':'Han guanyat els rivals'):t===0?'Hem guanyat la mà':t===1?'Els rivals guanyen la mà':'Empat a 36';
 const teamLabel=['Nosaltres','Rivals'];
 const teamCard=i=>'<div class="result-team '+(i?'opponents':'allies')+(t===i?' took-hand':'')+'"><div class="result-name">'+teamLabel[i]+' '+(t===i?'<span>✦</span>':'')+'</div><strong class="raw-total">'+r.total[i]+' <small>punts</small></strong><div class="score-breakdown"><span>Cartes <b>'+ (r.total[i]-r.counts[i])+'</b></span><span>Bases <b>+'+r.counts[i]+'</b></span></div><div class="hand-earned">+'+r.earned[i]+' al marcador</div></div>';
 const calculation=t===-1?'36 − 36 = 0 punts · cap parella suma': '('+r.total[t]+' − 36) × '+r.mult+' = '+r.earned[t]+' punts '+(t===0?'per a nosaltres':'per als rivals');
 showModal('<div class="result-head"><div class="result-kicker">'+(final?'FINAL DE PARTIDA · '+g.round+' MANS':'MÀ '+g.round+' · RECOMPTE')+'</div><h2 id="modalTitle">'+title+'</h2><div class="result-trump">'+suitSVG(g.trump)+' '+B.LABEL[g.trump]+' <b>×'+r.mult+'</b></div></div>'+
 '<div class="result-teams">'+teamCard(0)+teamCard(1)+'</div>'+scoreBars(r.total,72)+'<div class="result-total-label">72 punts totals · 12 bases</div>'+
 '<div class="result-equation">'+calculation+'</div>'+
 '<div class="cumulative"><div class="cum-title">Marcador de la partida <span>Objectiu 101</span></div><div class="cum-score">'+[0,1].map(i=>'<div class="'+(i?'opponents':'allies')+'"><div><small>'+teamLabel[i]+'</small><strong>'+g.scores[i]+'</strong></div><div class="progress-track"><i style="width:'+Math.min(100,g.scores[i]/101*100)+'%"></i></div><span>'+ (g.scores[i]-r.earned[i])+' + '+r.earned[i]+'</span></div>').join('')+'</div></div>'+
 '<div class="modal-actions result-actions"><button class="action-btn secondary" id="scoreHistory">Històric de mans</button>'+
 (online()?'<button class="action-btn secondary" id="leaveResult">Sortir</button>'+(final?'<button class="action-btn secondary" id="forgetLan">Oblida la partida</button>':''):'')+
 (lan.mode==='guest'?'<span class="waiting-host">Espera l’amfitrió</span>':'<button class="action-btn" id="nextHand">'+(final?'Nova partida':'Següent mà')+'</button>')+'</div>');
 addForget();$('scoreHistory').onclick=showHistory;
 if($('leaveResult'))$('leaveResult').onclick=confirmLeave;
 if($('nextHand'))$('nextHand').onclick=()=>{blocked=false;$('modal').classList.add('hidden');if(online()&&!lan.connected){disconnected();return}if(final)newGame();else move(()=>B.startHand(g))};
}
function showHistory(){
 B.ensureHistory(g);
 const rows=g.history.slice().reverse().map(h=>'<tr><td>'+h.round+'</td><td>'+B.LABEL[h.trump]+' ×'+h.mult+'</td><td>'+h.total.join(' – ')+'</td><td>+'+h.earned.join(' / +')+'</td><td><b>'+h.scores.join(' – ')+'</b></td></tr>').join('');
 const partial=g.historyStart.some(Boolean)||(g.history[0]?.round>1);
 showModal('<h2 id="modalTitle">Històric de mans</h2><div class="history-summary"><span>Nosaltres <b>'+g.scores[0]+'</b></span><span>Rivals <b>'+g.scores[1]+'</b></span></div><p>Nosaltres – Rivals · Objectiu 101 punts.</p>'+
 (partial?'<p>Marcador anterior a l’actualització: '+g.historyStart.join(' – ')+'. Només es mostren les mans recuperables.</p>':'')+
 (rows?'<div class="history-scroll"><table class="score-history"><thead><tr><th>Mà</th><th>Triomf</th><th>Recompte</th><th>Sumats</th><th>Total</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p>Encara no s’ha acabat cap mà.</p>')+
 '<div class="modal-actions"><button class="action-btn" id="closeHistory">Torna</button></div>');
 $('closeHistory').onclick=()=>['handEnd','gameEnd'].includes(g.phase)?showResult():closeModal();
}
function settings(){
 if(lan.mode!=='solo'){lanStatus();return}
 showModal('<span class="boti-menu-kicker">Botifarra · Taula de joc</span><h2 id="modalTitle">Configuració</h2><p class="boti-menu-intro">A 101 punts · tu i una màquina contra dues màquines.</p><div class="boti-options"><div class="boti-field"><label for="ruleSelect">Modalitat (propera partida)</label><select id="ruleSelect"><option value="occidental">Lliure / occidental</option><option value="oriental">Obligada / oriental</option><option value="oriental-carrega">Obligada amb excepció de càrrega</option></select></div><div class="boti-field"><label for="speedSelect">Ritme de joc</label><select id="speedSelect"><option value="350">Ràpid</option><option value="650">Normal</option><option value="1150">Tranquil</option></select></div><label class="boti-toggle"><input id="assistCheck" type="checkbox"> Ressaltar les cartes permeses</label><label class="boti-toggle"><input id="santCheck" type="checkbox"> Permetre Sant Vicenç també amb Botifarra (propera partida)</label></div><div class="modal-actions"><button id="localGame" class="action-btn secondary">Juga en línia</button><button id="portalHome" class="action-btn secondary">Menú principal</button><button id="ruleHelp" class="action-btn secondary">Com es juga</button><button id="restart" class="action-btn secondary">Nova partida</button><button id="close" class="action-btn">Continua</button></div>');
 $('ruleSelect').value=prefs.variant;$('speedSelect').value=String(prefs.speed);$('assistCheck').checked=prefs.assist;$('santCheck').checked=prefs.santBotifarra;
 function collect(){prefs.variant=$('ruleSelect').value;prefs.speed=Number($('speedSelect').value);prefs.assist=$('assistCheck').checked;prefs.santBotifarra=$('santCheck').checked;save()}
 $('portalHome').onclick=()=>window.LaTaula?.goHome();$('localGame').onclick=()=>{collect();lanMenu()};$('close').onclick=()=>{collect();closeModal()};$('ruleHelp').onclick=()=>{collect();help()};$('restart').onclick=()=>{collect();showModal('<h2>Començar de nou?</h2><p>Es perdrà el marcador de la partida actual.</p><div class="modal-actions"><button id="cancelRestart" class="action-btn secondary">Cancel·la</button><button id="confirmRestart" class="action-btn">Nova partida</button></div>');$('cancelRestart').onclick=settings;$('confirmRestart').onclick=newGame};
}
function help(fromMenu=false){
 const sample=(s,n,caption,win=false)=>'<figure class="bh-card'+(win?' bh-wins':'')+'">'+cardHTML({s,n})+'<figcaption>'+caption+'</figcaption></figure>';
 const step=(n,title,body)=>'<section class="bh-step"><h3><span>'+n+'</span>'+title+'</h3>'+body+'</section>';
 showModal('<div class="boti-help"><span class="boti-menu-kicker">Botifarra · Guia de taula</span><h2 id="modalTitle">Aprèn a jugar</h2><p class="bh-intro">Dos equips de dues persones. El teu company és el jugador del davant. Guanyareu quan arribeu a <strong>101 punts</strong>.</p>'+
 step(1,'Comença una mà','<div class="bh-metrics"><b>48<small>cartes</small></b><b>12<small>per jugador</small></b><b>12<small>bases per mà</small></b></div><p>Qui reparteix tria el triomf o delega al company. El jugador següent obre la primera basa.</p>')+
 step(2,'Tria el triomf','<div class="bh-suits">'+B.SUITS.map(s=>'<div>'+suitSVG(s)+'<span>'+B.LABEL[s]+'</span></div>').join('')+'</div><p>Qualsevol carta del pal de triomf guanya les dels altres pals. Si cantes <b>Botifarra</b>, no hi ha triomf i els punts de la mà es doblen.</p><p class="bh-tip"><b>Contro, Recontro i Sant Vicenç</b>: cada acceptació duplica el valor de la mà. En Botifarra, Sant Vicenç depèn de l’opció activada.</p>')+
 step(3,'Guanya una basa','<p>Una basa són quatre cartes, una de cada jugador. Si no surt cap triomf, guanya la més forta del pal que ha començat.</p><div class="bh-cards">'+sample('oros',7,'Sortida')+sample('oros',12,'Rei')+sample('oros',9,'Guanya',true)+sample('oros',1,'As')+'</div><p class="bh-example">La <b>manilla (9)</b> guanya el rei i l’as. El guanyador obre la basa següent.</p><div class="bh-cards">'+sample('oros',9,'Manilla')+sample('copes',2,'Triomf',true)+'</div><p>Si copes és triomf, el 2 de copes guanya fins i tot la manilla d’oros.</p>')+
 step(4,'Quina carta pots tirar?','<ol class="bh-rules"><li>Si tens el pal de sortida, l’has de seguir.</li><li>Si guanya un rival i pots superar-lo legalment, ho has de fer.</li><li>Si no tens el pal, i pots guanyar amb triomf contra el rival, l’has de tirar.</li><li>Si guanya el company, a la modalitat lliure no cal superar-lo; continua respectant el pal de sortida.</li></ol><p class="bh-tip">Les cartes permeses queden ressaltades. A la modalitat obligada hi ha normes extra de descart: jugar baix o carregar punts segons la situació.</p>')+
 step(5,'Força i valor de les cartes','<p>Aquest és l’ordre de més forta a més feble dins de cada pal:</p><div class="bh-cards bh-ranks">'+[[9,5],[1,4],[12,3],[11,2],[10,1]].map(([n,v])=>sample('oros',n,v+' p.')).join('')+'</div><div class="bh-order"><b>9 › 1 › 12 › 11 › 10</b><span>› 8 › 7 › 6 › 5 › 4 › 3 › 2</span></div><p>Del 8 al 2 valen 0 punts. Cada basa guanyada suma <b>1 punt extra</b>.</p>')+
 step(6,'Com s’apunten els punts?','<p>En una mà hi ha 72 punts: 60 de cartes i 12 de bases. Només s’apunten els punts que l’equip guanyador supera de 36.</p><div class="bh-score"><div><span>Nosaltres</span><strong>46</strong></div><div><span>Rivals</span><strong>26</strong></div></div><div class="bh-calc">46 − 36 = <strong>10 punts</strong><small>Amb Botifarra (×2): 20 punts al marcador.</small></div><p>Si quedeu 36–36, ningú suma. Es reparteix una altra mà fins que un equip arribi a 101 punts.</p>')+
 '<div class="modal-actions"><button id="backSettings" class="action-btn">'+(fromMenu?'Continua la partida':'Torna a configuració')+'</button></div></div>');$('backSettings').onclick=fromMenu?closeModal:settings;
}
window.showBotiHelp=()=>help(true);
function recent(){
 if(!g.lastTrick.length)return; let w=B.winner(g.lastTrick,g.trump);
 showModal('<h2>Darrera basa</h2><p>'+names[w.p]+' · '+B.scoreTrick(g.lastTrick)+' punts recollits</p><div class="last-grid">'+g.lastTrick.map(o=>'<div>'+names[o.p]+cardHTML(o.card)+'</div>').join('')+'</div><div class="modal-actions"><button id="closeRecent" class="action-btn">Continua</button></div>');$('closeRecent').onclick=closeModal;
}
// Internet mode: reuse the same authenticated, encrypted WebSocket relay as Brisca.
// All game rules and hidden hands remain on the host. A room is exclusive to Botifarra.
const hashParams=new URLSearchParams(location.hash.slice(1));
const valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const incoming=valid(hashParams.get('room'))&&valid(hashParams.get('key'))&&hashParams.get('game')==='botifarra';
let relay=null,room=null,key=null,secret=null,retryTimer=null,retries=0,hostSeat=2,stopped=false,pendingAction=null,pendingSentTo=null,forgotten=false;
const soloEntry=new URLSearchParams(location.search).get('mode')==='solo'&&!incoming;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function rememberSolo(){stats?.abandon(statsGame);statsGame=null;save();soloBackup=g;clearTimeout(timer)}
function clearOverlay(){blocked=false;$('modal').classList.add('hidden')}
function send(m){return relay?.send({...m,gameCode:'botifarra'})===true}
function persistOnline(){
 // Only the authoritative host retains all four hands. Guests only retain their received projection.
 if(forgotten||!room||!key||lan.mode==='solo')return;
 // A stale tab must never overwrite a different room chosen on this device.
 const existing=recovery()?.load(recoveryId);if(existing&&existing.room!==room)return;
 const game=online()?g:null;
 const snapshot={role:lan.mode.startsWith('host')?'host':'guest',room,key,secret,mode:lan.mode,seat:lan.seat??hostSeat,rev:lan.rev,game,prefs:{...prefs},pendingAction:lan.mode==='guest'?pendingAction:null,completed:game?.phase==='gameEnd'};
 try{recovery()?.save(recoveryId,snapshot)}catch{}
}
function publish(){if(lan.mode==='host'){persistOnline();if(lan.connected)send(L.state(g,lan.seat,lan.rev))}}
function sendPending(){
 if(!pendingAction||pendingSentTo===relay)return true;
 if(!send(pendingAction))return false;
 pendingSentTo=relay;return true
}
function snapshotValid(x){
 if(!x||!valid(x.room)||!valid(x.key)||!['host','guest'].includes(x.role)||!Number.isSafeInteger(x.rev))return false;
 if(x.role==='host'){
  if(!valid(x.secret)||![1,2].includes(x.seat))return false;
  if(x.mode==='hostLobby')return x.rev===0&&x.game===null;
  if(x.mode!=='host'||x.rev<1||!x.game||!Array.isArray(x.game.queue))return false;
  try{return x.game.hands.every(h=>h.every(cardValid))&&validGame(L.project(x.game,0))}catch{return false}
 }
 return x.mode==='guestLobby'&&x.rev===-1&&x.game===null||x.mode==='guest'&&[1,2].includes(x.seat)&&x.rev>=1&&validGame(x.game)
}
function savedOnline(){try{const x=recovery()?.load(recoveryId);return snapshotValid(x)?x:null}catch{return null}}
function restoreOnline(x){
 forgotten=false;rememberSolo();room=x.room;key=x.key;secret=x.role==='host'?x.secret:null;hostSeat=x.seat;stopped=false;retries=0;
 if(x.role==='host'&&x.prefs&&['occidental','oriental','oriental-carrega'].includes(x.prefs.variant)){
  prefs.variant=x.prefs.variant;prefs.santBotifarra=!!x.prefs.santBotifarra;
 }
 pendingAction=x.role==='guest'&&x.pendingAction?.type==='action'&&x.pendingAction.version===L.VERSION&&x.pendingAction.rev===x.rev?x.pendingAction:null;pendingSentTo=null;
 lan={mode:x.mode,seat:x.seat,rev:x.rev,connected:false,pending:!!pendingAction};
 if(x.game)g=x.game;render();
 if(x.role==='host')hostLobby('Recuperant la partida desada…');else guestLobby('Recuperant la partida desada…');
 connect(x.role)
}
function forgetOnline(expectedRoom=room){
 // Returning to Remena is a pause; only this separate confirmed action deletes the recovery.
 if(!window.confirm('Vols oblidar aquesta partida desada? No la podràs recuperar.'))return false;
 forgotten=true;stopped=true;stopSocket();clearTimeout(timer);
 try{recovery()?.clear(recoveryId,expectedRoom||undefined)}catch{}
 return true
}
function forgetCurrent(){if(forgetOnline())window.LaTaula?.goHome()}
function addForget(){const b=document.getElementById('forgetLan');if(b)b.onclick=forgetCurrent}
function recoveryMenu(x){
 showModal('<h2 id="modalTitle">Tens una partida desada</h2><p>Aquest enllaç és d’una altra partida. Pots continuar la que tenies o oblidar-la i entrar a la nova.</p><div class="modal-actions"><button class="action-btn" id="resumeSaved">Continua la partida</button><button class="action-btn secondary" id="forgetJoin">Oblida-la i uneix-te</button><a class="action-btn secondary portal-link" href="./">Menú de jocs</a></div>');
 $('resumeSaved').onclick=()=>restoreOnline(x);$('forgetJoin').onclick=()=>{if(forgetOnline(x.room))joinStart()};
}
function invitation(){const u=new URL(location.href);u.search='?v=3';u.hash=new URLSearchParams({game:'botifarra',room,key}).toString();return u.href}
function stopSocket(){clearTimeout(retryTimer);const old=relay;relay=null;pendingSentTo=null;old?.close()}
function leaveLan(){window.LaTaula?.goHome()}
window.RemenaExitHooks={pause(){const was=blocked;blocked=true;clearTimeout(timer);return was},resume(was){blocked=was;if(!blocked)schedule()},cleanup(){save();persistOnline();stats?.abandon(statsGame);statsGame=null;stopped=true;stopSocket();clearTimeout(timer)}}
async function lanMenu(){
 let x=savedOnline();if(!x){
  if(recovery()?.hasMetadata?.(recoveryId))showModal('<h2 id="modalTitle">Recuperant la partida…</h2><p>Buscant l’última còpia desada de forma segura.</p>');
  try{x=await recovery()?.restore(recoveryId);if(!snapshotValid(x))x=null}catch{x=null}
 }
 if(!x&&recovery()?.hasMetadata?.(recoveryId)){
  showModal('<h2 id="modalTitle">Encara no s’ha pogut recuperar</h2><p>La partida té una còpia desada. Revisa la connexió i torna-ho a provar abans d’iniciar-ne una altra.</p><div class="modal-actions"><button class="action-btn" id="retrySaved">Reintenta</button><button class="action-btn secondary" id="forgetSaved">Oblida la partida</button><a class="action-btn secondary portal-link" href="./">Menú de jocs</a></div>');
  $('retrySaved').onclick=lanMenu;$('forgetSaved').onclick=()=>{if(forgetOnline())lanMenu()};return
 }
 if(x){if(incoming&&(x.room!==hashParams.get('room')||x.key!==hashParams.get('key')))recoveryMenu(x);else if(x.completed&&!incoming){showModal('<h2 id="modalTitle">La partida anterior ha acabat</h2><p>Pots recuperar el resultat i jugar una revenja o crear una partida nova.</p><div class="modal-actions"><button class="action-btn" id="resumeSaved">Resultat i revenja</button><button class="action-btn secondary" id="newOnline">Nova partida</button><a class="action-btn secondary portal-link" href="./">Menú de jocs</a></div>');$('resumeSaved').onclick=()=>restoreOnline(x);$('newOnline').onclick=()=>{if(forgetOnline(x.room))lanMenu()}}else restoreOnline(x);return}
 showModal('<span class="boti-menu-kicker">Botifarra · Dos dispositius</span><h2 id="modalTitle">Juga en línia</h2><p class="boti-menu-intro">Dues persones i dues màquines. Comparteix l’enllaç privat amb l’altra persona.</p>'+
 (incoming?'<div class="lan-options"><button class="lan-choice" id="joinBtn"><b>Uneix-te a una partida</b><small>T’han convidat a jugar</small></button></div>':'<label>Modalitat<select id="onlineVariant"><option value="occidental">Lliure / occidental</option><option value="oriental">Obligada / oriental</option><option value="oriental-carrega">Obligada amb excepció de càrrega</option></select></label><h3 class="boti-create">Crea una partida</h3><div class="lan-options"><button class="lan-choice" id="sameTeam"><b>Junts</b><small>Vosaltres dos contra dues màquines</small></button><button class="lan-choice" id="rivalTeam"><b>Rivals</b><small>Cadascú amb una màquina al seu equip</small></button></div>')+
 '<p>Sense compte ni instal·lació. Connexió xifrada · a 101 punts.</p><div class="modal-actions"><a class="action-btn secondary portal-link" href="./">Menú de jocs</a>'+(!incoming?'<a class="action-btn secondary portal-link" href="botifarra.html?mode=solo">Contra la màquina</a>':'')+'</div>');
 if(incoming)$('joinBtn').onclick=joinStart;
 else{$('onlineVariant').value=prefs.variant;const start=seat=>{prefs.variant=$('onlineVariant').value;hostStart(seat)};$('sameTeam').onclick=()=>start(2);$('rivalTeam').onclick=()=>start(1)}
}
function hostStart(seat){
 forgotten=false;rememberSolo();hostSeat=seat;room=newKey();key=newKey();secret=newKey();stopped=false;retries=0;
 pendingAction=null;pendingSentTo=null;lan={mode:'hostLobby',seat,connected:false,rev:0};persistOnline();hostLobby('Creant la partida…');connect('host')
}
function hostLobby(message){
 const isReady=relay?.open===true;
 showModal('<h2 id="modalTitle">'+(lan.mode==='hostLobby'?'Convida un jugador':lan.connected?'Partida en línia':'Connexió en pausa')+'</h2><p>'+(hostSeat===2?'Junts contra dues màquines':'Equips rivals, cadascú amb una màquina')+'. Si es talla la connexió, podreu continuar la partida.</p><div class="lan-invite"><small>ENLLAÇ PRIVAT</small><textarea id="inviteLink" readonly rows="3" aria-label="Enllaç d’invitació"></textarea><div class="modal-actions"><button class="action-btn" id="copyLink">Copia l’enllaç</button><button class="action-btn secondary" id="shareLink">Comparteix</button></div></div><p id="onlineStatus" role="status"></p><div class="modal-actions"><button class="action-btn secondary" id="leaveLan">Sortir</button><button class="action-btn secondary" id="forgetLan">Oblida la partida</button>'+(lan.connected?'<button class="action-btn" id="resumeLan">Continua</button>':!isReady?'<button class="action-btn" id="retryLan">Reconnecta</button>':'')+'</div>');
 $('inviteLink').value=invitation();$('onlineStatus').textContent=message||'Esperant l’altre jugador…';
 for(const id of ['copyLink','shareLink'])$(id).disabled=!isReady;
 $('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(invitation());notice('Enllaç copiat')}catch{$('inviteLink').focus();$('inviteLink').select();notice('Selecciona i copia l’enllaç')}};
 $('shareLink').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'Partida de Botifarra',url:invitation()})}catch(e){if(e.name!=='AbortError')notice('No s’ha pogut compartir')}}else $('copyLink').click()};
 window.LaTaula?.mountInviteQR(invitation(),isReady);
 addForget();$('leaveLan').onclick=confirmLeave;if($('resumeLan'))$('resumeLan').onclick=closeModal;if($('retryLan'))$('retryLan').onclick=()=>{stopSocket();hostLobby('Reconnectant…');connect('host')}
}
function joinStart(){
 if(!incoming){lanMenu();return}
 forgotten=false;rememberSolo();room=hashParams.get('room');key=hashParams.get('key');secret=null;stopped=false;retries=0;
 pendingAction=null;pendingSentTo=null;lan={mode:'guestLobby',connected:false,rev:-1};persistOnline();guestLobby('Obrint la connexió segura…');connect('guest')
}
function guestLobby(message){
 showModal('<h2 id="modalTitle">'+(lan.mode==='guest'?'Connexió en pausa':'Uneix-te a la partida')+'</h2><p>La partida queda en pausa. Torna a connectar o recupera-la més tard des d’aquest dispositiu.</p><p id="onlineStatus" role="status"></p><div class="modal-actions"><button class="action-btn secondary" id="leaveLan">Sortir</button><button class="action-btn secondary" id="forgetLan">Oblida la partida</button><button class="action-btn" id="retryLan">Reconnecta</button></div>');
 $('onlineStatus').textContent=message||'Esperant l’amfitrió…';addForget();$('leaveLan').onclick=confirmLeave;$('retryLan').onclick=()=>{stopSocket();guestLobby('Reconnectant…');connect('guest')}
}
function disconnected(message){
 clearTimeout(timer);lan.connected=false;lan.pending=!!pendingAction;pendingSentTo=null;persistOnline();render();
 if(lan.mode.startsWith('host'))hostLobby(message||'Partida creada. Esperant l’altre jugador…');else guestLobby(message||'Esperant l’amfitrió…')
}
const errorText=c=>({'not-found':'Esperant que l’amfitrió recuperi la sala…','expired':'La sala ha caducat. Prova que l’amfitrió la recuperi.','occupied':'Aquesta plaça ja està ocupada.','forbidden':'L’enllaç no és vàlid.','timeout':'El servidor no ha respost. Reconnecta.','network':'No hi ha connexió amb el servidor.'})[c]||'Connexió interrompuda. Torna-ho a provar.';
function peer(present,role){
 if(!present){disconnected();return}
 lan.connected=true;lan.pending=!!pendingAction;
 if(role==='host'){
  if(lan.mode==='hostLobby'){lan.mode='host';g=B.newGame({...prefs,dealer:0});statStart('botifarra','online-host');lan.rev=1}
  clearOverlay();publish();render();schedule()
 }else guestLobby('Sincronitzant la partida…')
}
function reconnect(role){if(stopped)return;clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(!stopped){stopSocket();connect(role)}},Math.min(15000,1000*2**Math.min(retries++,4)))}
function connect(role){
 let instance;
 const failed=code=>{if(relay!==instance||stopped)return;disconnected(errorText(code));if(['network','timeout','not-found','expired','occupied'].includes(code))reconnect(role)};
 instance=relay=new window.BriscaRelay({role,room,key,hostSecret:secret,onReady:p=>{if(relay!==instance)return;retries=0;peer(p,role)},onPeer:p=>{if(relay===instance)peer(p,role)},onMessage:m=>{if(relay===instance)receive(m)},onError:failed,onClose:()=>{if(relay!==instance||stopped)return;disconnected('Connexió perduda. Reconnectant…');reconnect(role)}});
 instance.connect().catch(()=>failed('network'))
}
// Reject malformed projections before using any data in HTML.
const integer=(n,max=1e7)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const tuple=(x,max)=>Array.isArray(x)&&x.length===2&&x.every(n=>integer(n,max));
const cardValid=c=>c&&B.SUITS.includes(c.s)&&integer(c.n,12)&&c.n>=1;
const trickValid=x=>Array.isArray(x)&&x.length<=4&&x.every(t=>t&&integer(t.p,3)&&cardValid(t.card));
const resultValid=r=>r&&tuple(r.total,72)&&r.total[0]+r.total[1]===72&&tuple(r.earned,576)&&tuple(r.counts,12)&&[1,2,4,8,16].includes(r.mult);
function validGame(v){
 return v&&v.version===2&&['occidental','oriental','oriental-carrega'].includes(v.variant)&&['declare','double','play','trickEnd','handEnd','gameEnd'].includes(v.phase)&&integer(v.round)&&v.round>0&&integer(v.trickNo,12)&&[v.dealer,v.bidder,v.turn].every(x=>integer(x,3))&&[null,...B.SUITS,'botifarra'].includes(v.trump)&&[1,2,4,8,16].includes(v.mult)&&integer(v.doubles,3)&&tuple(v.scores)&&tuple(v.totals,72)&&tuple(v.counts,12)&&tuple(v.historyStart)&&Array.isArray(v.hands)&&v.hands.length===4&&v.hands.every((h,i)=>Array.isArray(h)&&h.length<=12&&h.every(c=>i===0?cardValid(c):c===null))&&trickValid(v.trick)&&trickValid(v.lastTrick)&&Array.isArray(v.callLog)&&v.callLog.length<=20&&v.callLog.every(t=>t&&integer(t.p,3)&&['Delego','Bé','Contro','Recontro','Sant Vicenç',...Object.values(B.LABEL)].includes(t.label))&&(['handEnd','gameEnd'].includes(v.phase)?resultValid(v.handResult):v.handResult===null)&&Array.isArray(v.history)&&v.history.length<=1000&&v.history.every(h=>resultValid(h)&&integer(h.round)&&[...B.SUITS,'botifarra'].includes(h.trump)&&tuple(h.scores))
}
function receive(msg){
 if(!msg||msg.gameCode!=='botifarra'||!lan.connected)return;
 if(lan.mode==='host'){
  try{L.accept(g,lan.seat,lan.rev,msg);changed()}catch(err){send({type:'reject',version:L.VERSION});publish()}
 }else if(lan.mode==='guest'||lan.mode==='guestLobby'){
  if(msg.type==='reject'&&msg.version===L.VERSION){pendingAction=null;pendingSentTo=null;lan.pending=false;persistOnline();notice('Jugada no vàlida. Torna-ho a provar.');render();return}
  if(msg.type!=='state'||msg.version!==L.VERSION||![1,2].includes(msg.seat)||!Number.isSafeInteger(msg.rev)||msg.rev<lan.rev||!validGame(msg.game))return;
  const newGuest=lan.mode==='guestLobby'||g.phase==='gameEnd';
   if(newGuest&&msg.game.phase==='declare'&&msg.game.round===1&&msg.game.trickNo===1&&msg.game.trick.length===0)statStart('botifarra','online-guest');
   lan.mode='guest';lan.seat=msg.seat;lan.rev=msg.rev;g=msg.game;
   // A higher host revision acknowledges the last action. If we were cut off before it arrived,
   // replay the same revision once on the current socket. The host rejects duplicate revisions.
   if(pendingAction&&pendingAction.rev<msg.rev){pendingAction=null;pendingSentTo=null}
   lan.pending=!!pendingAction;persistOnline();clearOverlay();render();schedule();if(pendingAction&&pendingAction.rev===msg.rev&&!sendPending()){disconnected();reconnect('guest')}
 }
}
function lanStatus(){
 if(lan.mode.startsWith('host')){hostLobby(lan.connected?'Rival connectat.':'Esperant l’altre jugador…');return}
 if(!lan.connected){guestLobby();return}
 showModal('<h2 id="modalTitle">Partida en línia</h2><p>Connectats · '+(lan.seat===2?'Som companys':'Som rivals')+'</p><div class="modal-actions"><button class="action-btn secondary" id="leaveLan">Sortir</button><button class="action-btn secondary" id="forgetLan">Oblida la partida</button><button class="action-btn" id="resumeLan">Continua</button></div>');addForget();$('leaveLan').onclick=confirmLeave;$('resumeLan').onclick=closeModal
}
function confirmLeave(){window.LaTaula?.goHome()}
$('settings').onclick=settings;$('recent').onclick=recent;$('scoreBoard').onclick=showHistory;$('wifi').onclick=()=>lan.mode==='solo'?lanMenu():lanStatus();
window.addEventListener('pagehide',()=>{save();persistOnline();stopped=true;stopSocket();clearTimeout(timer)});
function wakeOnline(){if(forgotten||lan.mode==='solo')return;const role=lan.mode.startsWith('host')?'host':'guest';if(stopped||!relay?.open){stopped=false;retries=0;stopSocket();connect(role)}}
window.addEventListener('online',wakeOnline);
window.addEventListener('offline',()=>{if(lan.mode!=='solo'&&!stopped){stopSocket();disconnected('Sense connexió. Partida desada.');reconnect(lan.mode.startsWith('host')?'host':'guest')}});
window.addEventListener('pageshow',e=>{if(e.persisted)wakeOnline()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!stopped)wakeOnline()});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(lan.mode!=='solo')lanStatus();else if(soloEntry&&blocked&&!['handEnd','gameEnd'].includes(g.phase))closeModal()}});
render();if(soloEntry){if(!recovered)statStart('botifarra','solo');schedule()}else lanMenu();
})();

