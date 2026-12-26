(function(){
'use strict';
const B=window.Brisca,$=id=>document.getElementById(id), K='brisca-game-v1',P='brisca-pref-v1';
const defaults={players:2,target:1,difficulty:'normal',speed:650,allowSwap:true,visiblePoints:true};
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
// Optional telemetry: the portal owns consent, session and transport. No game state is sent.
const stats=(()=>{try{return window.parent!==window?window.parent.RemenaTelemetry:null}catch{return null}})();
let statsGame=null;
function statStart(game,mode){stats?.abandon(statsGame);statsGame=stats?.start(game,mode)||null}
function statFinish(){if(statsGame!==null){stats?.finish(statsGame);statsGame=null}}
let prefs=Object.assign({},defaults,read(P)||{}),g=read(K),blocked=false,timer,noticeTimer;
const first=!g||g.version!==1||![2,4].includes(g.players)||!Array.isArray(g.hands)||g.hands.length!==g.players||!['play','trickEnd','handEnd','gameEnd'].includes(g.phase);
if(first)g=B.newGame(prefs);
const names=p=>p===0?'Tu':g.players===2?'Rival':p===2?'Company':p===3?'Rival 1':'Rival 2';
const label=i=>g.players===2?['Tu','Rival'][i]:['Nosaltres','Rivals'][i];
const slot=p=>g.players===2&&p===1?2:p;
function save(){try{localStorage.setItem(K,JSON.stringify(g));localStorage.setItem(P,JSON.stringify(prefs))}catch{}}
function icon(s){
 const outline='#3b2b20';
 if(s==='oros')return '<circle cx="50" cy="50" r="36" fill="#dbad3c" stroke="'+outline+'" stroke-width="5"/><circle cx="50" cy="50" r="27" fill="#eac15a" stroke="#996728" stroke-width="3"/><path d="M56 29c-13 0-19 10-19 18l-6 7 9 2c1 10 5 10 13 12l2 9h15l-7-13c12-12 8-29-7-35Z" fill="#b27c30" stroke="#77501d" stroke-width="2"/><path d="M20 50h6m48 0h6M50 20v6m0 48v6" stroke="#966927" stroke-width="3"/>';
 if(s==='copes')return '<path d="M18 18h64l-7 24Q68 57 54 59V78l17 5v8H29v-8l17-5V59Q29 55 25 42Z" fill="#ac3931" stroke="'+outline+'" stroke-width="4"/><path d="M15 16Q50 9 85 16v8Q50 32 15 24Z" fill="#e9b64d" stroke="'+outline+'" stroke-width="3"/><path d="M30 33l7 14m13-12v20m20-22-7 14M34 84h32" stroke="#e9be64" stroke-width="4" stroke-linecap="round"/>';
 if(s==='espases')return '<path d="M50 5L69 60 50 73 31 60Z" fill="#dbe5e1" stroke="'+outline+'" stroke-width="4"/><path d="M50 9V65" stroke="#60989e" stroke-width="4"/><path d="M23 65Q50 57 77 65l-2 10H25Z" fill="#dfb54e" stroke="'+outline+'" stroke-width="3"/><path d="M44 74h12v17H44Z" fill="#a64037" stroke="'+outline+'" stroke-width="3"/><circle cx="50" cy="94" r="5" fill="#d8a53b" stroke="'+outline+'" stroke-width="2"/>';
 return '<path d="M48 91 40 56C19 42 21 18 42 8 64-1 80 20 72 38 68 48 58 54 59 65l8 24Z" fill="#568348" stroke="'+outline+'" stroke-width="4"/><path d="M43 18q-12 15 4 25m13-25q10 10-3 25m-2 19 6 22" stroke="#b1ba64" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M47 64q-19-3-19-18 17 2 19 18m10-25q15 0 17-11-15-1-17 11" fill="#997a35" stroke="'+outline+'" stroke-width="2"/>';
}
function trumpArtwork(s){
 const view={oros:'42 100 216 230',copes:'56 84 190 265',espases:'86 82 128 267',bastos:'100 82 100 267'}[s];
 const href=window.DECK_ART?.[s+'-1'];
 if(!view||!href)return '<span aria-hidden="true">✦</span>';
 const [x,y,w,h]=view.split(' ');
 return '<svg class="trump-art" viewBox="'+view+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><clipPath id="trumpCrop"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/></clipPath></defs><image clip-path="url(#trumpCrop)" href="'+href+'" x="0" y="0" width="300" height="432"/></svg>';
}
function cardName(c){return (c.n===1?'As':c.n===3?'Tres':c.n===10?'Sota':c.n===11?'Cavall':c.n===12?'Rei':c.n)+' de '+B.LABEL[c.s].toLowerCase()}
function card(c,cls='',button=false){const key=B.id(c),tag=button?'button':'div';return '<'+tag+' class="card '+cls+'" '+(button?'type="button" data-card="'+key+'"':'')+' aria-label="'+cardName(c)+'"><img class="card-art" src="'+window.DECK_ART[key]+'" alt="" draggable="false"></'+tag+'>'}
function render(){
 if(g.phase==='gameEnd')statFinish();
 $('table').classList.toggle('duel',g.players===2);$('usLabel').textContent=label(0).toUpperCase();$('themLabel').textContent=label(1).toUpperCase();
 for(let i=0;i<2;i++){let s=i===0?'Us':'Them';$('score'+s).textContent=prefs.visiblePoints?g.totals[i]:g.wins[i];$('bar'+s).style.width=Math.min(100,(prefs.visiblePoints?g.totals[i]/120:g.wins[i]/g.target)*100)+'%'}
 $('roundLabel').textContent='Mà '+g.round;$('trumpLabel').textContent=B.LABEL[g.trump];$('trumpIcon').innerHTML=trumpArtwork(g.trump);
 $('trickLabel').textContent='Basa '+g.trickNo+' de '+40/g.players;$('variantLabel').textContent=g.players===2?'Individual':'Parelles';$('recent').disabled=!g.lastTrick.length;
 for(let s=1;s<=3;s++){$('seat'+s).classList.add('hidden');$('slot'+s).innerHTML=''}
 for(let p=1;p<g.players;p++){let elem=$('seat'+slot(p));elem.classList.remove('hidden');elem.querySelector('.player-name').textContent=names(p);let n=g.hands[p].length;elem.querySelector('.back-hand').innerHTML=Array.from({length:n},()=>'<div class="back-card"></div>').join('');elem.classList.toggle('turn',g.turn===p&&g.phase==='play')}
 $('slot0').innerHTML='';
 for(let s=0;s<4;s++)$('slot'+s).classList.remove('winner');
 for(const t of g.trick){let elem=$('slot'+slot(t.p));elem.innerHTML=card(t.card);elem.classList.toggle('winner',g.phase==='trickEnd'&&g.turn===t.p)}
 $('tableBrand').classList.toggle('hidden',g.trick.length>0);
 let count=g.stock.length+(g.face?1:0);
 $('deckStack').innerHTML=g.face?card(g.face,'up-card')+(g.stock.length?'<div class="back-card stock-card"></div>':''):'<div class="empty-stock">✓</div>';
 $('deckMeta').innerHTML='<b>'+count+'</b> '+(count===1?'carta':'cartes')+'<small>'+ (count?'MALL I TRIOMF':'MALL BUIT')+'</small>';
 const playable=g.phase==='play'&&g.turn===0;
 $('game').dataset.turnState=g.phase==='play'?(playable?'human':'other'):g.phase==='trickEnd'?(g.turn===0?'won':'resolved'):'neutral';
 $('hand').innerHTML=g.hands[0].map(c=>card(c,playable?'playable':'waiting',true)).join('');
 $('hand').querySelectorAll('button').forEach(btn=>btn.onclick=()=>{if(playable)move(()=>B.play(g,0,btn.dataset.card));else notice('Espera el teu torn')});
 $('handLabel').textContent='TU · '+g.hands[0].length+' CARTES';
 $('legalText').textContent='Mans '+g.wins.join(' – ')+' · objectiu '+g.target;
 $('turnText').textContent=g.phase==='play'?(g.turn===0?'Et toca jugar':names(g.turn)+' juga…'):g.phase==='trickEnd'?(g.turn===0?'Has guanyat la basa':names(g.turn)+' guanya la basa')+(B.scoreTrick(g.trick)?' · +'+B.scoreTrick(g.trick):''): 'Recompte de punts';
 $('humanActions').innerHTML='';
 if(g.phase==='trickEnd'&&g.turn===0&&B.swapOptions(g,0).length){
  $('humanActions').innerHTML='<button id="swapTrump" class="action-btn">Canvia el triomf</button><button id="keepTrump" class="action-btn secondary">Roba carta</button>';
  $('swapTrump').onclick=()=>move(()=>{B.swap(g,0);B.finishTrick(g)});$('keepTrump').onclick=()=>move(()=>B.finishTrick(g))
 }
 save()
}
function move(fn){if(blocked)return;clearTimeout(timer);try{fn();render();schedule()}catch(e){notice(e.message)}}
function notice(msg){let n=$('notice');n.textContent=msg;n.classList.remove('hidden');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.add('hidden'),1800)}
function schedule(){
 clearTimeout(timer);if(blocked)return;
 if(['handEnd','gameEnd'].includes(g.phase)){result();return}
 if(g.phase==='trickEnd'){
  if(g.turn===0&&B.swapOptions(g,0).length)return;
  timer=setTimeout(()=>move(()=>g.turn===0?B.finishTrick(g):B.aiStep(g,prefs.difficulty)),Math.max(800,prefs.speed+250))
 }else if(g.turn!==0)timer=setTimeout(()=>move(()=>B.aiStep(g,prefs.difficulty)),prefs.speed)
}
function modal(html){clearTimeout(timer);blocked=true;$('modalContent').innerHTML=html;$('modal').classList.remove('hidden')}
function close(){blocked=false;$('modal').classList.add('hidden');render();schedule()}
function newGame(){g=B.newGame(prefs);statStart('brisca','solo');close()}
function settings(initial=false){
 modal('<h2 id="modalTitle">'+(initial?'Juguem a Brisca':'Configuració')+'</h2><p>Juga sense internet, al teu ritme.</p><div class="settings-grid"><div><label for="mode">Modalitat</label><select id="mode"><option value="2">Individual</option><option value="4">Per parelles</option></select><small class="mode-hint" id="modeHint"></small></div><div><label for="target">Mans per guanyar</label><select id="target"><option value="1">1 mà</option><option value="3">3 mans</option><option value="5">5 mans</option></select></div><div><label for="difficulty">Dificultat</label><select id="difficulty"><option value="easy">Fàcil</option><option value="normal">Normal</option><option value="hard">Difícil</option></select></div><div><label for="speed">Ritme</label><select id="speed"><option value="350">Ràpid</option><option value="650">Normal</option><option value="1150">Tranquil</option></select></div></div><label><input id="swapCheck" type="checkbox"> Permetre canviar la carta de triomf</label><label><input id="pointCheck" type="checkbox"> Mostrar punts durant la mà</label><div class="modal-actions"><a class="action-btn secondary" href="./">Menú principal</a><button class="action-btn secondary" id="help">Com es juga</button>'+(initial?'':'<button class="action-btn secondary" id="resume">Continua</button>')+'<button class="action-btn" id="start">'+(initial?'Comença a jugar':'Nova partida')+'</button></div>');
 $('mode').value=prefs.players;const modeHint=()=>{$('modeHint').textContent=$('mode').value==='4'?'Tu i una màquina contra dues.':'Tu contra la màquina.'};$('mode').onchange=modeHint;modeHint();$('target').value=prefs.target;$('difficulty').value=prefs.difficulty;$('speed').value=prefs.speed;$('swapCheck').checked=prefs.allowSwap;$('pointCheck').checked=prefs.visiblePoints;
 const collect=()=>({players:+$('mode').value,target:+$('target').value,difficulty:$('difficulty').value,speed:+$('speed').value,allowSwap:$('swapCheck').checked,visiblePoints:$('pointCheck').checked});
 $('help').onclick=()=>{prefs=collect();instructions(initial)};
 if(!initial)$('resume').onclick=()=>{const p=collect();Object.assign(prefs,{difficulty:p.difficulty,speed:p.speed,visiblePoints:p.visiblePoints});close()};
 $('start').onclick=()=>{const p=collect();if(initial){prefs=p;newGame();return}modal('<h2 id="modalTitle">Començar una nova partida?</h2><p>Es perdrà el marcador actual.</p><div class="modal-actions"><button class="action-btn secondary" id="cancel">Cancel·la</button><button class="action-btn" id="confirm">Comença</button></div>');$('cancel').onclick=()=>settings(false);$('confirm').onclick=()=>{prefs=p;newGame()}}
}
function instructions(initial){modal('<h2 id="modalTitle">Com es juga</h2><p>40 cartes, 3 per jugador. Es pot tirar qualsevol carta. El triomf guanya els altres pals; si no n’hi ha, guanya la carta més alta del primer pal.</p><p><b>Valors:</b> As 11, tres 10, rei 4, cavall 3, sota 2; les altres valen zero. El guanyador roba primer i surt a la basa següent. La carta descoberta és l’última a robar.</p><p>Hi ha 120 punts en total. Guanya qui en té més de 60; l’empat no compta. En parelles se sumen els punts del company.</p><div class="modal-actions"><button id="return" class="action-btn">Torna</button></div>');$('return').onclick=()=>settings(initial)}
function result(){
 const r=g.handResult,final=g.phase==='gameEnd',t=r.winner;
 const title=t<0?'Empat a 60':t===0?(final?'Victòria!':'Mà guanyada'):(final?'Han guanyat els rivals':'Mà dels rivals');
 const teamCard=i=>'<div class="result-team '+(i?'opponents':'allies')+(t===i?' took-hand':'')+'"><div class="result-name">'+label(i)+(t===i?' ✦':'')+'</div><strong class="raw-total">'+r.total[i]+' <small>punts</small></strong><div class="score-breakdown"><span>Bases <b>'+r.counts[i]+'</b></span><span>Cartes <b>'+r.captured[i].length+'</b></span></div><div class="hand-earned">'+(t===i?'+1 mà':t<0?'Empat':'+0 mans')+'</div></div>';
 modal('<div class="result-head"><div class="result-kicker">'+(final?'FINAL DE PARTIDA':'MÀ '+g.round+' · RECOMPTE')+'</div><h2 id="modalTitle">'+title+'</h2><div class="result-trump">Triomf: '+B.LABEL[g.trump]+'</div></div><div class="result-teams">'+teamCard(0)+teamCard(1)+'</div><div class="points-track"><i style="width:'+r.total[0]/120*100+'%"></i><i style="width:'+r.total[1]/120*100+'%"></i></div><div class="result-total-label">120 punts totals · '+40/g.players+' bases</div><div class="br-pip-counts">'+[1,3,12,11,10].map(n=>'<div><b>'+r.captured[0].filter(c=>c.n===n).length+'</b><span>'+({1:'As',3:'Tres',12:'Rei',11:'Cavall',10:'Sota'}[n])+' · '+B.VALUES[n]+'</span><b>'+r.captured[1].filter(c=>c.n===n).length+'</b></div>').join('')+'</div><div class="cumulative"><div class="cum-title">Mans guanyades <span>Objectiu '+g.target+'</span></div><div class="cum-score">'+[0,1].map(i=>'<div class="'+(i?'opponents':'allies')+'"><div><small>'+label(i)+'</small><strong>'+g.wins[i]+'</strong></div><div class="progress-track"><i style="width:'+g.wins[i]/g.target*100+'%"></i></div></div>').join('')+'</div></div><div class="modal-actions result-actions"><button class="action-btn secondary" id="history">Històric</button><button class="action-btn" id="nextHand">'+(final?'Nova partida':'Següent mà')+'</button></div>');
 $('history').onclick=history;$('nextHand').onclick=()=>{if(final)settings(true);else{B.startHand(g);close()}}
}
function history(){
 modal('<h2 id="modalTitle">Històric de mans</h2><div class="history-summary"><span>'+label(0)+' <b>'+g.wins[0]+'</b></span><span>'+label(1)+' <b>'+g.wins[1]+'</b></span></div>'+(g.history.length?'<div class="history-scroll"><table class="score-history"><thead><tr><th>Mà</th><th>Triomf</th><th>Punts</th><th>Mans</th></tr></thead><tbody>'+g.history.slice().reverse().map(h=>'<tr><td>'+h.round+'</td><td>'+B.LABEL[h.trump]+'</td><td>'+h.total.join(' – ')+'</td><td>'+h.wins.join(' – ')+'</td></tr>').join('')+'</tbody></table></div>':'<p>Encara no s’ha acabat cap mà.</p>')+'<div class="modal-actions"><button id="return" class="action-btn">Torna</button></div>');$('return').onclick=()=>['handEnd','gameEnd'].includes(g.phase)?result():close()
}
function recent(){if(!g.lastTrick.length)return;modal('<h2 id="modalTitle">Darrera basa</h2><p>'+names(B.winner(g.lastTrick,g.trump).p)+' · '+B.scoreTrick(g.lastTrick)+' punts</p><div class="last-grid">'+g.lastTrick.map(o=>'<div>'+names(o.p)+card(o.card)+'</div>').join('')+'</div><div class="modal-actions"><button id="return" class="action-btn">Torna</button></div>');$('return').onclick=close}
$('settings').onclick=()=>settings(false);$('recent').onclick=recent;$('scoreBoard').onclick=history;
window.RemenaExitHooks={pause(){const was=blocked;blocked=true;clearTimeout(timer);return was},resume(was){blocked=was;if(!blocked)schedule()},cleanup(){clearTimeout(timer);save();stats?.abandon(statsGame);statsGame=null}};window.addEventListener('pagehide',save);window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(blocked){if(['handEnd','gameEnd'].includes(g.phase))result();else close()}else settings(false)}});
render();if(first)settings(true);else schedule()
})();

