'use strict';
const E=window.Flota,P=window.FlotaProtocol,$=id=>document.getElementById(id);
const art=['flota-ship-5.webp','flota-ship-4.webp','flota-ship-3a.webp','flota-ship-3b.webp','flota-ship-2.webp'];
const RIVAL_VIEW_MS=3500;let attackView=null,attackTimer=null,attackTick=null;
const roles=['host','guest'];let screen='menu',mode=null,level=2,fleet=E.board(),rival=null,selectedShip=1,vertical=false,aim=null,tab='enemy',mine={},theirs={},turn='me',timer=null,paused=false,over=false,tracking=null,toastTimer,readyPending=false,placementHistory=[],lastOwn=null,lastRival=null,rulesPause=false,rulesOpen=false,finalVerified=false,invalidRound=false;
let room=null,key=null,secret=null,role=null,relay=null,connected=false,round=null,commitment=null,remoteHashes=[],remoteReveal=[],seq=0,pending=null,transcript=[],results=new Map(),sentReveal=false,rematchMe=false,rematchPeer=false,retries=0,retryTimer=null,stopped=true,netChain=Promise.resolve(),generation=0;
const coord=n=>String.fromCharCode(65+n%10)+(Math.floor(n/10)+1);
const newElement=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
function show(id){if(id!=='setup'&&gesture)abortPlacementGesture();clearTimeout(toastTimer);$('toast').classList.remove('show');$('setupTip').classList.remove('flash');screen=id;for(const x of ['menu','difficulty','lobby','setup','play','end'])$(x).hidden=x!==id;requestAnimationFrame(adjustBoards)}
function adjustBoards(){for(const pane of [document.querySelector('.board-stage'),$('enemyPane'),$('ownPane')]){if(!pane||pane.clientWidth===0||pane.clientHeight===0)continue;const board=pane.querySelector('.board');const heading=pane.querySelector('h2');const extra=heading&&heading.offsetHeight?heading.offsetHeight+3:0;const side=Math.max(1,Math.min(pane.clientWidth,pane.clientHeight-extra,560));board.style.width=side+'px';board.style.height=side+'px'}}
new ResizeObserver(adjustBoards).observe($('app'));window.addEventListener('resize',adjustBoards);
function setupMessage(){return commitment?'Esperant que el rival acabi de col·locar la flota…':readyPending?'Preparant el tauler segur…':E.valid(fleet)?'Flota completa! Ajusta-la o prem Preparat.':'Arrossega o toca una casella · Toca l’actiu per girar.'}
function notify(msg){clearTimeout(toastTimer);if(screen==='setup'){const tip=$('setupTip');tip.textContent=msg;tip.classList.add('flash');toastTimer=setTimeout(()=>{if(screen==='setup'){tip.classList.remove('flash');tip.textContent=setupMessage()}},1800);return}$('toast').textContent=msg;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2100)}
function stat(event){try{const t=parent!==window?parent.RemenaTelemetry:null;if(event==='start'){if(tracking)t?.abandon(tracking);tracking=t?.start('flota',mode==='solo'?'solo':'online-'+role)||null}else if(tracking){event==='finish'?t?.finish(tracking):t?.abandon(tracking);tracking=null}}catch{}}
function snapshotPlacement(){return {fleet:fleet.slice(),selectedShip,vertical,anchor}}
function rememberPlacement(){placementHistory.push(snapshotPlacement());if(placementHistory.length>40)placementHistory.shift()}
function undoPlacement(){if(readyPending||commitment||!placementHistory.length)return;({fleet,selectedShip,vertical,anchor}=placementHistory.pop());renderSetup();notify('Últim canvi desfet.')}
let anchor=0,gesture=null,suppressClickUntil=0,ghost=null;
const editable=()=>screen==='setup'&&!readyPending&&!commitment&&!paused;
function clearPreview(){for(const c of $('setupBoard').querySelectorAll('.preview,.invalid'))c.classList.remove('preview','invalid')}
function anchorStart(target,offset,isVertical){if(!E.cell(target))return null;const x=target%10-(isVertical?0:offset),y=Math.floor(target/10)-(isVertical?offset:0);return x<0||y<0?null:y*10+x}
function placementCandidate(target,id=selectedShip,offset=anchor,isVertical=vertical){
 const start=anchorStart(target,offset,isVertical),len=E.LENGTHS[id-1];
 const cells=start===null?null:E.coords(start,len,isVertical);
 const next=cells?E.place(fleet,id,start,isVertical):null;
 return{target,start,cells:cells||[target].filter(E.cell),next,id,offset,isVertical}
}
function placementPreview(n){if(gesture?.dragging)return;clearPreview();if(!editable()||!E.cell(n)||fleet[n])return;paintPreview(placementCandidate(n))}
function paintPreview(p){clearPreview();for(const x of p.cells)$('setupBoard').querySelector('[data-cell="'+x+'"]')?.classList.add(p.next?'preview':'invalid')}
function updateActiveShip(){
 const name=E.LABELS[selectedShip-1],len=E.LENGTHS[selectedShip-1],dir=vertical?'Vertical':'Horitzontal';
 $('activeShipName').textContent=name+' · '+len;
 $('activeShipOrientation').textContent=vertical?'↕ '+dir:'↔ '+dir;
 $('activeShipOrientation').setAttribute('aria-label','Orientació: '+dir);
 $('fleetTray').classList.toggle('locked',!editable());
 document.querySelectorAll('#shipChoices button').forEach((btn,i)=>{const active=i===selectedShip-1;btn.setAttribute('aria-pressed',String(active));btn.setAttribute('aria-label',E.LABELS[i]+' · '+E.LENGTHS[i]+' caselles'+(fleet.includes(i+1)?', col·locat':'')+(active?', actiu, '+dir+'. Toca per girar':' . Toca per seleccionar'));btn.title=active?'Toca per girar · Arrossega per moure':'Toca per seleccionar · Arrossega per moure'});
 document.querySelectorAll('#setupBoard .boat').forEach(b=>b.classList.toggle('selected-boat',Number(b.dataset.ship)===selectedShip));
 document.querySelectorAll('#setupBoard .cell[data-ship]').forEach(c=>{const active=fleet[Number(c.dataset.cell)]===selectedShip;c.classList.toggle('active-ship-cell',active);c.classList.toggle('selected-cell',active)})
}
function selectShip(id,segment=0,rerender=true){selectedShip=id;const placed=pieces(fleet).find(p=>p.id===id);if(placed){vertical=placed.vertical;anchor=Math.max(0,Math.min(placed.len-1,segment))}else anchor=0;if(rerender)renderSetup();else updateActiveShip()}
function tapTray(id){if(!editable())return;if(id===selectedShip){rotate();return}selectShip(id,0)}
function positionGhost(e,p){const cell=$('setupBoard').querySelector('[data-cell="0"]'),r=cell.getBoundingClientRect(),len=E.LENGTHS[gesture.id-1],v=gesture.vertical;ghost.style.width=(v?r.width:r.width*len)+'px';ghost.style.height=(v?r.height*len:r.height)+'px';ghost.style.setProperty('--len',len);ghost.classList.toggle('vertical-ghost',v);ghost.classList.toggle('bad-ghost',!p?.next);ghost.style.left=(e.clientX-r.width*(v?.5:gesture.offset+.5))+'px';ghost.style.top=(e.clientY-r.height*(v?gesture.offset+.5:.5))+'px'}
function hitCell(x,y){const e=document.elementFromPoint(x,y)?.closest('#setupBoard [data-cell]');if(e)return Number(e.dataset.cell);const nodes=$('setupBoard').querySelectorAll('[data-cell]');const first=nodes[0]?.getBoundingClientRect(),last=nodes[99]?.getBoundingClientRect();if(!first||!last||x<first.left||x>=last.right||y<first.top||y>=last.bottom)return null;const c=Math.floor((x-first.left)/(last.right-first.left)*10),r=Math.floor((y-first.top)/(last.bottom-first.top)*10);return r*10+c}
function beginPointer(e){if(!editable()||gesture||e.button!==0)return;const tray=e.target.closest('#shipChoices [data-ship]'),c=e.target.closest('#setupBoard [data-cell]');if(!tray&&!c)return;
 const cell=c?Number(c.dataset.cell):null,id=tray?Number(tray.dataset.ship):fleet[cell]||null,placed=id?pieces(fleet).find(p=>p.id===id):null;
 const offset=tray?Math.floor((E.LENGTHS[id-1]-1)/2):placed?placed.cells.indexOf(cell):0;
 gesture={pointer:e.pointerId,x:e.clientX,y:e.clientY,id,cell,fromTray:!!tray,offset,vertical:placed?placed.vertical:vertical,dragging:false,before:snapshotPlacement()};
 $('setup').setPointerCapture(e.pointerId);e.preventDefault()
}
function movePointer(e){if(!gesture||gesture.pointer!==e.pointerId)return;if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5&&!gesture.dragging)return;if(!gesture.id){gesture.moved=true;return}
 if(!gesture.dragging){gesture.dragging=true;selectShip(gesture.id,gesture.offset,false);vertical=gesture.vertical;anchor=gesture.offset;updateActiveShip();$('setup').classList.add('ship-dragging');ghost=newElement('div','ship-ghost');const img=newElement('img');img.src=art[gesture.id-1];img.alt='';ghost.append(img);document.body.append(ghost);$('setupBoard').querySelector('.boat[data-ship="'+gesture.id+'"]')?.classList.add('drag-origin')}
 const target=hitCell(e.clientX,e.clientY),p=target===null?null:placementCandidate(target,gesture.id,gesture.offset,gesture.vertical);if(p)paintPreview(p);else clearPreview();positionGhost(e,p);e.preventDefault()
}
function abortPlacementGesture(){if(!gesture)return;const g=gesture;gesture=null;try{$('setup').releasePointerCapture(g.pointer)}catch{}ghost?.remove();ghost=null;$('setup').classList.remove('ship-dragging');({selectedShip,vertical,anchor}=g.before);clearPreview();if(screen==='setup')renderSetup()}
function endPointer(e,cancel=false){if(!gesture||gesture.pointer!==e.pointerId)return;const g=gesture;gesture=null;suppressClickUntil=Date.now()+420;try{$('setup').releasePointerCapture(e.pointerId)}catch{}ghost?.remove();ghost=null;$('setup').classList.remove('ship-dragging');clearPreview();e.preventDefault();
 if(cancel){({selectedShip,vertical,anchor}=g.before);renderSetup();return}
 if(g.dragging){const target=hitCell(e.clientX,e.clientY),p=target===null?null:placementCandidate(target,g.id,g.offset,g.vertical);
  if(p?.next){if(JSON.stringify(p.next)!==JSON.stringify(fleet)){placementHistory.push(g.before);if(placementHistory.length>40)placementHistory.shift();fleet=p.next}selectedShip=g.id;vertical=g.vertical;anchor=g.offset;renderSetup()}
  else{selectedShip=g.id;vertical=g.vertical;anchor=g.offset;renderSetup();notify('No hi cap aquí. Posició anterior conservada.')}return}
 if(g.moved)return;if(g.fromTray){tapTray(g.id);return}
 if(g.cell!==null)placeAt(g.cell)
}
$('setup').addEventListener('pointerdown',beginPointer);$('setup').addEventListener('pointermove',movePointer);$('setup').addEventListener('pointerup',e=>endPointer(e));$('setup').addEventListener('pointercancel',e=>endPointer(e,true));$('setup').addEventListener('lostpointercapture',e=>{if(gesture&&gesture.pointer===e.pointerId)endPointer(e,true)});
$('setup').addEventListener('click',e=>{if(e.detail!==0&&Date.now()<suppressClickUntil&&e.target.closest('#setupBoard,#shipChoices')){e.preventDefault();e.stopImmediatePropagation()}},true);
function pieces(b){return E.LENGTHS.flatMap((len,k)=>{const id=k+1,coords=b.flatMap((v,n)=>v===id?[n]:[]);if(!coords.length)return[];return[{id,len,start:coords[0],vertical:coords[1]-coords[0]===10,cells:coords}]})}
function drawBoard(id,b,shots,onClick,selection=null,preview=null,enabled=true){
 const node=$(id);const focused=node.contains(document.activeElement)?document.activeElement?.dataset?.cell:null;
 const fragment=document.createDocumentFragment(),corner=newElement('div','axis','⌖');corner.style.gridArea='1/1';fragment.append(corner);
 for(let i=0;i<10;i++){let c=newElement('div','axis',String.fromCharCode(65+i));c.style.gridArea='1/'+(i+2);fragment.append(c);let r=newElement('div','axis',String(i+1));r.style.gridArea=(i+2)+'/1';fragment.append(r)}
 for(let i=0;i<100;i++){const shot=Object.hasOwn(shots,i)?shots[i]:null,ship=b?.[i]||0;const button=newElement('button','cell');button.type='button';button.dataset.cell=i;if(id==='setupBoard'&&ship){button.dataset.ship=ship;if(ship===selectedShip)button.classList.add('selected-cell')}button.style.gridArea=(Math.floor(i/10)+2)+'/'+(i%10+2);button.disabled=!enabled||(id==='enemyBoard'&&shot!==null);button.classList.toggle('target',selection===i);if((id==='enemyBoard'&&lastOwn?.n===i)||(id==='ownBoard'&&lastRival?.n===i))button.classList.add('recent-shot');if(id==='enemyBoard'&&shot===null)button.setAttribute('aria-pressed',String(selection===i));let result=null;if(shot!==null){result=shot===0?'aigua':Object.values(shots).filter(v=>v===shot).length===E.LENGTHS[shot-1]?'enfonsat':'tocat';button.classList.add(result==='aigua'?'shot-miss':result==='tocat'?'shot-hit':'shot-sunk');button.append(newElement('span','mark',result==='aigua'?'💧':result==='tocat'?'✹':'✕'))}if(preview?.includes(i))button.classList.add('preview');
 button.setAttribute('aria-label',coord(i)+(shot!==null?(result==='aigua'?' · Aigua':result==='enfonsat'?' · Enfonsat '+E.LABELS[shot-1]:' · Tocat'):ship?' · '+E.LABELS[ship-1]:''));if(onClick)button.addEventListener('click',()=>onClick(i));if(id==='setupBoard'){button.addEventListener('pointerenter',()=>placementPreview(i));button.addEventListener('focus',()=>placementPreview(i));button.addEventListener('blur',clearPreview)}button.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-10,ArrowDown:10}[e.key];if(d===undefined)return;for(let j=i+d;E.cell(j);j+=d){if(Math.abs(d)===1&&Math.floor(j/10)!==Math.floor(i/10))break;const dest=node.querySelector('[data-cell="'+j+'"]');if(dest&&!dest.disabled){e.preventDefault();dest.focus();break}}});
 fragment.append(button)}
 if(b)for(const p of pieces(b)){const y=Math.floor(p.start/10)+2,x=p.start%10+2,boat=newElement('div','boat'+(p.vertical?' vertical':'')+(p.cells.every(n=>shots[n]>0)?' hit-all':'')),img=newElement('img');boat.dataset.ship=p.id;if(id==='setupBoard'&&p.id===selectedShip)boat.classList.add('selected-boat');boat.style.gridArea=y+'/'+x+'/span '+(p.vertical?p.len:1)+'/span '+(p.vertical?1:p.len);boat.style.setProperty('--len',p.len);img.src=art[p.id-1];img.alt='';boat.append(img);fragment.append(boat)}
 node.replaceChildren(fragment);if(focused!==null&&focused!==undefined)node.querySelector('[data-cell="'+focused+'"]')?.focus({preventScroll:true});
}
function setFleet(newFleet){fleet=newFleet;aim=null;const p=pieces(fleet).find(p=>p.id===selectedShip);if(p)vertical=p.vertical;anchor=0;renderSetup()}
function renderSetup(){drawBoard('setupBoard',fleet,{},placeAt,null,null,editable());$('shipChoices').replaceChildren(...E.LENGTHS.map((len,i)=>{const id=i+1,placed=fleet.includes(id),btn=newElement('button','ship-choice'+(placed?' placed':''));btn.disabled=!editable();btn.dataset.ship=id;btn.setAttribute('aria-label',E.LABELS[i]+' · '+len+' caselles'+(placed?', col·locat':''));btn.setAttribute('aria-pressed',String(selectedShip===id));const img=newElement('img');img.src=art[i];img.alt='';const indicator=newElement('span','ship-rotate-indicator','⟳');indicator.setAttribute('aria-hidden','true');btn.append(img,newElement('small',null,(placed?'✓ ':'')+len),indicator);btn.onclick=()=>tapTray(id);return btn}));updateActiveShip();$('ready').disabled=!E.valid(fleet)||readyPending||!!commitment||(mode==='online'&&!connected);$('rotate').disabled=$('random').disabled=!editable();$('undoSetup').disabled=!placementHistory.length||!editable();$('setupRetry').hidden=mode!=='online'||connected;$('setupTip').classList.remove('flash');$('setupTip').textContent=setupMessage();$('rotate').setAttribute('aria-pressed',String(vertical));requestAnimationFrame(adjustBoards)}
function placeAt(n){if(!editable())return;const id=fleet[n];if(id){const p=pieces(fleet).find(v=>v.id===id);if(id===selectedShip){rotate();return}selectShip(id,p.cells.indexOf(n));return}const p=placementCandidate(n);if(!p.next){paintPreview(p);notify('No hi cap aquí; tria una altra casella.');return}if(JSON.stringify(p.next)!==JSON.stringify(fleet))rememberPlacement();fleet=p.next;renderSetup()}
function setup(){fleet=E.board();selectedShip=1;vertical=false;anchor=0;aim=null;readyPending=false;placementHistory=[];show('setup');renderSetup()}
function rotate(){if(!editable())return;const p=pieces(fleet).find(p=>p.id===selectedShip),nextVertical=!vertical;if(p){const centerX=p.start%10+(!p.vertical?(p.len-1)/2:0),centerY=Math.floor(p.start/10)+(p.vertical?(p.len-1)/2:0);const x=Math.max(0,Math.min(nextVertical?9:10-p.len,Math.round(centerX-(nextVertical?0:(p.len-1)/2))));const y=Math.max(0,Math.min(nextVertical?10-p.len:9,Math.round(centerY-(nextVertical?(p.len-1)/2:0))));const next=E.place(fleet,selectedShip,y*10+x,nextVertical);if(!next){notify('No hi ha espai per girar-lo. Mou-lo primer.');return}rememberPlacement();fleet=next;anchor=Math.floor((p.len-1)/2)}vertical=nextVertical;renderSetup()}
function startSolo(l){clean();mode='solo';level=l;round=null;setup()}
function resetBattle(){clearAttackView();mine={};theirs={};aim=null;lastOwn=lastRival=null;finalVerified=invalidRound=false;tab='enemy';turn=mode==='solo'||role==='host'?'me':'rival';over=false;pending=null;seq=0;sentReveal=false;remoteReveal=[];rematchMe=rematchPeer=false;renderShotLog();$('verification').textContent=''}
function startBattle(){if(screen==='play'||screen==='end')return;if(mode==='solo')rival=E.random();resetBattle();stat('start');show('play');renderPlay();schedule()}
function canShoot(){return screen==='play'&&!over&&!paused&&!attackView&&turn==='me'&&!pending&&(mode==='solo'||connected)}
function renderPlay(){const me=E.remaining(theirs),opp=E.remaining(mine);$('myCount').textContent=me+' '+(me===1?'vaixell':'vaixells');$('rivalCount').textContent=opp+' '+(opp===1?'vaixell':'vaixells');const message=attackView?'Tret rival · '+coord(attackView.n)+' · '+(!attackView.id?'Aigua!':attackView.sunk?'Enfonsat!':'Tocat!'):mode==='online'&&!connected?'Connexió en pausa':paused?'Partida en pausa':pending?'Esperant el resultat…':turn==='me'?'És el teu torn!':mode==='solo'?'Torn del rival IA':'Torn del rival';$('turnText').textContent=message;$('turnBanner').classList.toggle('wait',!canShoot());$('turnBanner').classList.toggle('incoming-attack',!!attackView);$('turnBanner').classList.toggle('incoming-miss',!!attackView&&!attackView.id);$('attackMeter').hidden=!attackView;if(attackView)tab='own';$('enemyTab').disabled=!!attackView;$('ownPane').classList.toggle('under-attack',!!attackView);$('enemyPane').classList.toggle('hidden-pane',tab!=='enemy');$('ownPane').classList.toggle('hidden-pane',tab!=='own');$('enemyTab').setAttribute('aria-pressed',String(tab==='enemy'));$('ownTab').setAttribute('aria-pressed',String(tab==='own'));
 drawBoard('enemyBoard',null,mine,n=>{if(canShoot()){aim=n;renderPlay()}},aim,null,canShoot());drawBoard('ownBoard',fleet,theirs,null,null,null,false);if(attackView)$('ownBoard').querySelectorAll('[data-cell]')[attackView.n]?.classList.add('rival-impact');$('shoot').disabled=!canShoot()||aim===null||Object.hasOwn(mine,aim);$('shoot').textContent=attackView?'Observa el tret rival…':aim!==null&&canShoot()?'⌖ Dispara! · '+coord(aim):'⌖ Dispara!';$('playRetry').hidden=mode!=='online'||connected;requestAnimationFrame(adjustBoards)}
function renderShotLog(){const vals=[['El teu tret',lastOwn],['Tret rival',lastRival]];$('last').replaceChildren(...vals.map(([label,shot])=>{const d=newElement('div','shot-log'+(shot?(shot.id?' hit':' miss'):'')+(shot?.sunk?' sunk':''));d.append(newElement('small',null,label),newElement('strong',null,shot?resultText(shot.n,shot.id,shot.sunk,false):'—'));if(shot)d.title=resultText(shot.n,shot.id,shot.sunk,false);return d}))}
function recordShot(n,id,sunk,own){const shot={n,id,sunk:!!sunk};if(own)lastRival=shot;else lastOwn=shot;renderShotLog()}
function resultText(n,id,sunk,own){return (own?'Rival · ':'')+coord(n)+' · '+(!id?'Aigua!':sunk?'Enfonsat! '+E.LABELS[id-1]:'Tocat!')}
function finish(won,observe=false){if(over)return;over=true;clearTimeout(timer);if(mode!=='online')stat('finish');$('winner').textContent=won?'Victòria, capità!':'El rival ha guanyat';$('endSummary').textContent=(5-E.remaining(mine))+' de 5 vaixells rivals enfonsats';const stats=[['Tu',mine],['Rival',theirs]];$('endTally').replaceChildren(...stats.map(([label,shots])=>{const values=Object.values(shots),hit=values.filter(x=>x>0).length,panel=newElement('div','tally-card');panel.append(newElement('b',null,label),newElement('span',null,values.length+' trets · '+hit+' encerts'),newElement('strong',null,values.length?Math.round(hit/values.length*100)+'% precisió':'0% precisió'));return panel}));$('verification').textContent=mode==='online'?'Verificant les flotes…':'';$('rematch').disabled=mode==='online';if(!observe)show('end');if(mode==='online'){reveal();verifyFinal()}}
function clearAttackTimers(){clearTimeout(attackTimer);clearInterval(attackTick);attackTimer=attackTick=null}
function clearAttackView(){clearAttackTimers();attackView=null;const m=$('attackMeter');if(m)m.hidden=true}
function freezeAttackView(){if(!attackView)return;if(attackView.deadline!==null){attackView.remaining=Math.max(0,attackView.deadline-performance.now());attackView.deadline=null}clearAttackTimers();updateAttackMeter()}
function updateAttackMeter(){if(!attackView)return;const ms=attackView.deadline===null?attackView.remaining:Math.max(0,attackView.deadline-performance.now());$('attackFill').style.transform='scaleX('+Math.min(1,ms/RIVAL_VIEW_MS)+')'}
function resumeAttackView(){if(!attackView||paused||document.hidden||screen!=='play'||attackView.deadline!==null)return;const a=attackView;a.deadline=performance.now()+a.remaining;updateAttackMeter();attackTick=setInterval(updateAttackMeter,80);attackTimer=setTimeout(()=>{if(attackView!==a)return;if(paused||document.hidden){freezeAttackView();return}const lost=a.won;clearAttackView();if(lost){show('end');return}tab='enemy';renderPlay()},a.remaining)}
function observeRivalShot(n,r){clearAttackView();attackView={n,id:r.id,sunk:r.sunk,won:r.won,remaining:RIVAL_VIEW_MS,deadline:null};tab='own';aim=null;turn='me';if(r.won)finish(false,true);renderPlay();resumeAttackView()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)freezeAttackView();else resumeAttackView()});
function localFire(){if(!canShoot()||aim===null)return;const n=aim;if(mode==='online'){pending={seq,n};emit({type:'shot',seq,n});renderPlay();return}const result=E.fire(rival,mine,n);if(!result)return;mine=result.shots;aim=null;recordShot(n,result.id,result.sunk,false);if(result.won){finish(true);return}turn='rival';tab='own';renderPlay();schedule()}
function schedule(){clearTimeout(timer);if(mode!=='solo'||over||paused||screen!=='play'||turn!=='rival')return;timer=setTimeout(()=>{if(paused||over)return;const n=E.choose(theirs,level),r=E.fire(fleet,theirs,n);if(!r)return;theirs=r.shots;recordShot(n,r.id,r.sunk,true);observeRivalShot(n,r)},750)}
function clean(){clearAttackView();generation++;clearTimeout(timer);clearTimeout(retryTimer);stopped=true;paused=false;relay?.close();relay=null;connected=false;commitment=null;remoteHashes=[];remoteReveal=[];round=null;transcript=[];results.clear();pending=null;seq=0;role=null;room=null;key=null;secret=null;over=false;readyPending=false;stat('abandon')}
const hash=new URLSearchParams(location.hash.slice(1));const invited=hash.get('game')==='flota'&&P.key(hash.get('room'))&&P.key(hash.get('key'));
const peerRole=()=>role==='host'?'guest':'host';
function invitation(){const u=new URL('./',location.href);u.searchParams.set('v','39');u.searchParams.set('joc','flota-online');u.hash=new URLSearchParams({game:'flota',room,key}).toString();return u.href}
function send(m){return !!(connected&&relay?.send({gameCode:'flota',version:1,round,...m}))}
function emit(m){transcript.push(m);send(m)}
function sync(){if(!connected||!round)return;if(role==='host')send({type:'start'});for(const m of transcript)send(m)}
function loadRound(id){generation++;round=id;commitment=null;remoteHashes=[];remoteReveal=[];transcript=[];results.clear();readyPending=false;resetBattle();setup()}
function hostRound(){loadRound(P.salt());send({type:'start'})}
let qrInviteLink='';
function renderInviteQR(link){
 const target=$('inviteQR'),graphic=$('inviteQRGraphic'),status=$('qrStatus');
 if(!link||!relay?.open){target.hidden=true;return}
 if(qrInviteLink===link&&graphic.firstElementChild){target.hidden=false;return}
 qrInviteLink='';graphic.replaceChildren();
 try{
  if(typeof window.qrcode!=='function')throw Error('QR unavailable');
  const qr=window.qrcode(0,'M');qr.addData(link,'Byte');qr.make();
  const n=qr.getModuleCount(),pad=4,scale=5,canvas=document.createElement('canvas');
  canvas.width=canvas.height=(n+2*pad)*scale;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Codi QR de la invitació privada');
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect((c+pad)*scale,(r+pad)*scale,scale,scale);
  graphic.append(canvas);qrInviteLink=link;target.hidden=false;status.hidden=true;
 }catch{target.hidden=true;status.textContent='No s’ha pogut generar el QR. Pots copiar l’enllaç igualment.';status.hidden=false}
}
function inviteControls(){const host=role==='host',ready=host&&!!relay?.open;
 $('inviteBox').hidden=!host;$('copy').disabled=!ready;$('shareInvite').disabled=!ready;
 $('inviteLink').value=host?invitation():'';
 renderInviteQR(ready?invitation():'');
}
function lobby(){show('lobby');$('retry').hidden=true;$('lobbyStatus').textContent=connected?'Rival connectat!':'Esperant el rival…';inviteControls();if(role!=='host')$('lobbyHint').textContent='Estem connectant amb l’amfitrió. Mantén aquesta pantalla oberta.';else $('lobbyHint').textContent='Envia l’enllaç privat o escaneja el QR amb l’altre mòbil. Mantén aquesta pantalla oberta.'}
function status(msg){if(screen==='lobby'){$('lobbyStatus').textContent=msg;$('retry').hidden=!!relay?.open;inviteControls()}else if(screen==='setup'){renderSetup();if(!connected)$('setupTip').textContent=msg}else if(screen==='play')renderPlay();else if(screen==='end'){$('rematch').disabled=!connected||!finalVerified||rematchMe||invalidRound;if(!invalidRound)$('verification').textContent=finalVerified?(connected?'Flotes verificades ✓':'Flotes verificades ✓ · Connexió en pausa'):msg}}
function onlineStart(as){clean();mode='online';role=as;stopped=false;retries=0;if(as==='host'){room=P.salt();key=P.salt();secret=P.salt()}else{room=hash.get('room');key=hash.get('key')}lobby();connect()}
function connect(){if(stopped)return;relay?.close();let instance;const failure=msg=>{if(relay!==instance||stopped)return;connected=false;status(msg);if((msg.includes('interrompuda')||msg.includes('perduda'))&&retries<5){clearTimeout(retryTimer);retryTimer=setTimeout(connect,Math.min(8000,900*2**retries++))}};
 const onPeer=p=>{if(relay!==instance||stopped)return;connected=p;retries=0;if(!p){status('Esperant el rival. Mantén la pàgina oberta.');return}if(role==='host'&&!round)hostRound();else if(round)sync();status('Rival connectat!')};
 instance=relay=new window.BriscaRelay({role,room,key,hostSecret:secret,onReady:onPeer,onPeer,onMessage:m=>{netChain=netChain.then(()=>receive(m)).catch(()=>protocolError('Missatge no vàlid'))},onError:c=>failure(['network','timeout'].includes(c)?'Connexió interrompuda. Reconnectant…':'No s’ha pogut obrir aquesta partida.'),onClose:()=>failure('Connexió perduda. Reconnectant…')});instance.connect().catch(()=>failure('Connexió interrompuda. Reconnectant…'))}
function protocolError(message){clearAttackView();over=true;invalidRound=true;finalVerified=false;$('endTally').replaceChildren();clearTimeout(timer);stat('abandon');$('winner').textContent='Partida no vàlida';$('endSummary').textContent=message;$('verification').textContent='No s’ha pogut verificar la jugada.';$('rematch').disabled=true;show('end');notify(message)}
function tryStart(){if(commitment&&P.complete(remoteHashes)&&screen==='setup'){startBattle()}}
async function setReady(){if(!E.valid(fleet)||readyPending||commitment)return;if(mode==='solo'){startBattle();return}if(!connected){notify('Espera que el rival es connecti.');return}const g=generation;readyPending=true;renderSetup();try{const c=await P.commit(round,role,fleet);if(g!==generation)return;commitment=c;for(const m of P.packCommit(c))emit(m);readyPending=false;renderSetup();tryStart()}catch{readyPending=false;renderSetup();notify('No s’ha pogut preparar la flota.')}}
function reveal(){if(sentReveal||!commitment)return;sentReveal=true;for(const m of P.packReveal(commitment))emit(m)}
function verifyFinal(){if(!over||invalidRound||!P.complete(remoteReveal))return;if(!E.valid(remoteReveal)){protocolError('El rival no tenia una flota vàlida.');return}finalVerified=true;stat('finish');$('verification').textContent=rematchPeer?'Flotes verificades ✓ · El rival vol tornar a jugar.':'Flotes verificades ✓';$('rematch').disabled=!connected||rematchMe;nextRound()}
function nextRound(){if(!over||!finalVerified||invalidRound||!connected||!rematchMe||!rematchPeer||role!=='host')return;hostRound()}
async function receive(m){if(!m||m.gameCode!=='flota'||m.version!==1||!P.key(m.round)||!connected)return;
 if(m.type==='start'){if(role!=='guest')return;if(round===m.round)return;if(round&&!(over&&rematchMe))return;loadRound(m.round);return}
 if(m.round!==round)return;const g=generation;
 if(m.type==='commit'){if(!P.acceptCommit(remoteHashes,m)){protocolError('Compromís de flota incorrecte.');return}tryStart();return}
 if(m.type==='reveal'){if(!over)return;const proof=await P.acceptReveal(round,peerRole(),remoteReveal,remoteHashes,m);if(g!==generation)return;if(!proof){protocolError('No coincideixen les proves de la flota.');return}verifyFinal();return}
 if(m.type==='rematch'){if(!over||invalidRound)return;rematchPeer=true;if(rematchMe)nextRound();else $('verification').textContent='El rival vol tornar a jugar.';return}
 if(!commitment||!P.complete(remoteHashes))return;
 if(m.type==='shot'){
  if(!Number.isInteger(m.seq)||m.seq<0||m.seq>200||!E.cell(m.n))return;
  if(results.has(m.seq)){const old=results.get(m.seq);if(old.n===m.n)send(old);else protocolError('S’ha modificat un tret anterior.');return}
  if(over||screen!=='play'||turn!=='rival'||m.seq!==seq||Object.hasOwn(theirs,m.n)){protocolError('Tret fora de torn o repetit.');return}
  const r=E.fire(fleet,theirs,m.n);if(!r)return;theirs=r.shots;const result={type:'result',seq,n:m.n,id:r.id,salt:commitment.salts[m.n]};results.set(seq,result);emit(result);seq++;recordShot(m.n,r.id,r.sunk,true);observeRivalShot(m.n,r);return
 }
 if(m.type==='result'){
  if(Number.isInteger(m.seq)&&m.seq<seq)return;
  if(!pending||turn!=='me'||m.seq!==seq||m.n!==pending.n||Object.hasOwn(mine,m.n)){protocolError('Resposta fora de torn.');return}
  const proof=await P.verify(round,peerRole(),m.n,m.id,m.salt,remoteHashes);if(g!==generation)return;if(!proof){protocolError('El resultat del tret no coincideix amb la flota assegurada.');return}
  if(pending?.seq!==m.seq)return;mine[m.n]=m.id;const hits=m.id?Object.values(mine).filter(v=>v===m.id).length:0;if(m.id&&hits>E.LENGTHS[m.id-1]){protocolError('Nombre d’impactes no vàlid.');return}
  seq++;pending=null;aim=null;recordShot(m.n,m.id,m.id>0&&hits===E.LENGTHS[m.id-1],false);if(E.remaining(mine)===0){finish(true);return}turn='rival';tab='own';renderPlay()
 }
}
function back(){clean();mode=null;show('menu')}
function openRules(){if(rulesOpen)return;rulesOpen=true;rulesPause=window.RemenaExitHooks.pause();$('rules').showModal()}
function resumeRules(){if(!rulesOpen)return;rulesOpen=false;window.RemenaExitHooks.resume(rulesPause)}
$('rules').addEventListener('close',resumeRules);$('ruleBtn').onclick=$('menuRules').onclick=openRules;$('ruleClose').onclick=()=>{$('rules').close();resumeRules()};
$('solo').onclick=()=>show('difficulty');$('online').onclick=()=>onlineStart('host');document.querySelectorAll('[data-level]').forEach(x=>x.onclick=()=>startSolo(Number(x.dataset.level)));$('backMenu').onclick=back;$('lobbyBack').onclick=back;
$('retry').onclick=$('playRetry').onclick=$('setupRetry').onclick=()=>connect();$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(invitation());notify('Enllaç copiat!')}catch{$('inviteLink').focus();$('inviteLink').select();notify('Selecciona i copia l’enllaç.')}};$('shareInvite').onclick=async()=>{if(!relay?.open||role!=='host')return;const link=invitation();if(navigator.share){try{await navigator.share({title:'Enfonsa la flota! · Remena',url:link})}catch(e){if(e.name!=='AbortError')notify('No s’ha pogut compartir. Copia l’enllaç.')}}else $('copy').click()};
$('rotate').onclick=rotate;$('random').onclick=()=>{rememberPlacement();setFleet(E.random())};$('undoSetup').onclick=undoPlacement;$('setupBoard').addEventListener('pointerleave',()=>{if(!gesture?.dragging)clearPreview()});$('ready').onclick=setReady;$('enemyTab').onclick=()=>{if(attackView)return;tab='enemy';renderPlay()};$('ownTab').onclick=()=>{tab='own';aim=null;renderPlay()};$('shoot').onclick=localFire;
$('rematch').onclick=()=>{if(mode==='solo'){setup();return}if(connected&&over&&finalVerified&&!invalidRound&&!rematchMe){rematchMe=true;emit({type:'rematch'});$('rematch').disabled=true;$('verification').textContent='Esperant el rival…';nextRound()}};
$('endMenu').onclick=back;
window.RemenaExitHooks={pause(){const was=paused;abortPlacementGesture();paused=true;clearTimeout(timer);freezeAttackView();return was},resume(was){paused=!!was;if(screen==='play')renderPlay();if(screen==='setup')renderSetup();if(!paused){resumeAttackView();schedule()}},cleanup(){abortPlacementGesture();clean()}};
let exitState=false;function exitClick(e){e.preventDefault();try{if(parent!==window&&parent.LaTaula?.requestExit){parent.LaTaula.requestExit();return}}catch{}exitState=window.RemenaExitHooks.pause();$('exit').showModal()}document.querySelectorAll('[data-flota-return]').forEach(x=>x.onclick=exitClick);$('stay').onclick=()=>$('exit').close();$('exit').addEventListener('close',()=>window.RemenaExitHooks.resume(exitState));$('leave').onclick=()=>{clean();location.href='./'};
window.addEventListener('pagehide',clean);if(invited)onlineStart('guest');else show('menu');
