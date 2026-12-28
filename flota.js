'use strict';
const E=window.Flota,P=window.FlotaProtocol,$=id=>document.getElementById(id);
const art=['flota-ship-5.webp','flota-ship-4.webp','flota-ship-3a.webp','flota-ship-3b.webp','flota-ship-2.webp'];
const RIVAL_VIEW_MS=2500;let attackView=null,attackTimer=null,renderedTab=null;
const roles=['host','guest'];let screen='menu',mode=null,level=2,fleet=E.board(),rival=null,selectedShip=1,vertical=false,aim=null,tab='enemy',mine={},theirs={},turn='me',timer=null,paused=false,over=false,tracking=null,toastTimer,readyPending=false,placementHistory=[],lastOwn=null,lastRival=null,rulesPause=false,rulesOpen=false,finalVerified=false,invalidRound=false;
let room=null,key=null,secret=null,role=null,relay=null,connected=false,round=null,commitment=null,remoteHashes=[],remoteReveal=[],seq=0,pending=null,transcript=[],results=new Map(),sentReveal=false,rematchMe=false,rematchPeer=false,retries=0,retryTimer=null,stopped=true,netChain=Promise.resolve(),generation=0,syncing=false,syncTimer=null,peerFinalVerified=false;
const recoveryId='flota-online',Recovery=window.RemenaRecovery;
const coord=n=>String.fromCharCode(65+n%10)+(Math.floor(n/10)+1);
// Cosmetic only: balls and cannon sprites do not affect the fleet, clocks, or relay.
const SHOT_FX_MS={own:340,rival:510},shotFX={own:null,rival:null};
const CANNON_ART=`<svg viewBox="0 0 96 72" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="woodgun" x2="0" y2="1">
   <stop stop-color="#ffe990"/><stop offset=".32" stop-color="#ed9a37"/><stop offset=".5" stop-color="#99471b"/><stop offset="1" stop-color="#441d13"/>
  </linearGradient>
  <linearGradient id="irongun">
   <stop stop-color="#092742"/><stop offset=".23" stop-color="#6188a4"/><stop offset=".34" stop-color="#c7e6f2"/><stop offset=".52" stop-color="#476785"/><stop offset=".85" stop-color="#12243f"/><stop offset="1" stop-color="#081a2c"/>
  </linearGradient>
 </defs>
 <ellipse cx="48" cy="62" rx="44" ry="8" fill="#071d33" opacity=".5"/>
 <g stroke="#48200e" stroke-width="2" stroke-linejoin="round">
  <path d="M3 40Q48 19 93 40L81 59Q48 72 15 59Z" fill="url(#woodgun)"/>
  <path d="M4 41Q48 26 92 41L86 51Q48 65 10 51Z" fill="#b93319"/>
  <path d="M6 42Q48 55 90 42M12 53Q48 65 84 53" stroke="#ffd978" stroke-width="3" fill="none"/>
  <path d="M24 53L31 29H65L72 53Q48 61 24 53Z" fill="url(#woodgun)"/>
  <g class="barrel">
  <path d="M29 42L35 10H61L67 42Q48 54 29 42Z" fill="url(#irongun)" stroke="#09192d"/>
  <path d="M32 28Q48 35 64 28M31 39Q48 46 65 39" stroke="#f7ac32" stroke-width="5" fill="none"/>
  <path d="M32 27Q48 34 64 27M31 38Q48 45 65 38" stroke="#fff3a5" fill="none"/>
  <ellipse cx="48" cy="12" rx="17" ry="9" fill="url(#irongun)" stroke="#13253a"/>
  <ellipse cx="48" cy="12" rx="12" ry="6" fill="#061726" stroke="#ffd274"/>
  </g>
  <g fill="url(#woodgun)"><circle cx="21" cy="50" r="10"/><circle cx="75" cy="50" r="10"/></g>
  <g fill="#1d4762" stroke="#ffe28e"><circle cx="21" cy="50" r="5"/><circle cx="75" cy="50" r="5"/></g>
 </g>
 <path d="M48 46L51 52L58 53L53 58L54 65L48 61L42 65L43 58L38 53L45 52Z" fill="#ffdf67" stroke="#804012" stroke-width="1.5"/>
</svg>`;
const visualLayer=side=>$(side==='own'?'ownShotLayer':'rivalShotLayer');
let focusAfterTurn=false;
const cannon=side=>$(side+'Cannon');
for(const side of ['own','rival']){
 cannon(side).innerHTML=CANNON_ART.replaceAll('woodgun','woodgun-'+side)
  .replaceAll('irongun','irongun-'+side);
}
const visualBoard=side=>$(side==='own'?'enemyBoard':'ownBoard');
function forgetShotFX(side,settle=false){
 const f=shotFX[side];if(!f)return;shotFX[side]=null;clearTimeout(f.timer);
 for(const a of f.animations)a.cancel();
 const layer=visualLayer(side);layer.hidden=true;layer.replaceChildren();
 if(settle&&screen==='play'){
  renderPlay();
  if(side==='rival')resumeAttackView();
 }
 if(settle&&f.after)f.after()
}
function clearShotFX(){forgetShotFX('own');forgetShotFX('rival')}
function beginShotFX(side,n){
 forgetShotFX(side,true);
 if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const f={side,n,started:performance.now(),duration:SHOT_FX_MS[side],previous:side==='own'?lastOwn:lastRival,animations:[],mounted:false,timer:null,after:null};
 shotFX[side]=f;f.timer=setTimeout(()=>{if(shotFX[side]===f)forgetShotFX(side,true)},f.duration)
}
function cannonAim(side,n){
 const gun=cannon(side),board=visualBoard(side);
 const cell=n===null?null:board.querySelector('[data-cell="'+n+'"]');
 const mount=gun.getBoundingClientRect();
 const x=mount.left+mount.width/2,y=mount.top+mount.height/2;
 const base=side==='own'?0:180;
 let angle=base,targetX=x,targetY=y;
 if(cell&&board.offsetParent&&mount.width){
  // Use layout coordinates so the turning board does not skew the destination.
  const pane=board.offsetParent.getBoundingClientRect();
  targetX=pane.left+board.offsetLeft+board.clientLeft+cell.offsetLeft+cell.offsetWidth/2;
  targetY=pane.top+board.offsetTop+board.clientTop+cell.offsetTop+cell.offsetHeight/2;
  const dx=targetX-x,dy=Math.max(1,Math.abs(targetY-y));
  const tilt=Math.atan2(dx,dy)*180/Math.PI*.48;
  angle=base+(side==='own'?tilt:-tilt);
 }
 gun.style.setProperty('--aim',angle+'deg');
 const radians=angle*Math.PI/180,reach=mount.height/3;
 return {fromX:x+Math.sin(radians)*reach,fromY:y-Math.cos(radians)*reach,toX:targetX,toY:targetY};
}
function mountShotFX(side){
 const f=shotFX[side];if(!f||f.mounted)return;
 const layer=visualLayer(side),board=visualBoard(side),cell=board.querySelector('[data-cell="'+f.n+'"]');
 if(!cell||!board.offsetWidth||!board.offsetHeight)return;
 const elapsed=performance.now()-f.started,remaining=f.duration-elapsed;if(remaining<=0){forgetShotFX(side,true);return}
 if(!cannon(side).offsetWidth)return;
 f.mounted=true;
 const {fromX,fromY,toX,toY}=cannonAim(side,f.n);
 const windup=Math.min(85,remaining/4);
 layer.className='shot-layer '+(side==='own'?'outgoing-shot':'incoming-shot');
 Object.assign(layer.dataset,{side,cell:f.n,startY:fromY,endY:toY});
 const spark=newElement('span','cannon-flash'),ball=newElement('span','cannon-ball');
 for(const particle of [spark,ball]){
  particle.style.left=fromX+'px';
  particle.style.top=fromY+'px';
 }
 layer.replaceChildren(spark,ball);
 layer.hidden=false;
 spark.style.animationDelay=windup+'ms';
 ball.style.opacity='0';
 const dx=toX-fromX,dy=toY-fromY,midX=dx*.53,midY=dy*.59;
 if(typeof ball.animate==='function'){
 f.animations.push(ball.animate([
 {transform:'translate(-50%,-50%) translate(0,0) scale(.83)',opacity:1,offset:0},
 {transform:'translate(-50%,-50%) translate('+midX+'px,'+midY+'px) scale(1.05)',opacity:1,offset:.49},
 {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.78)',opacity:1,offset:1}
 ],{duration:remaining-windup,delay:windup,easing:'linear',fill:'forwards'}));
 clearTimeout(f.timer);
 f.animations[0].onfinish=()=>forgetShotFX(side,true);
 }else{ball.style.opacity='1';ball.style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))'}
}
function showWinAfterVisual(){
 const showEnd=()=>{if(over&&screen==='play'&&!attackView){show('end');persist()}};
 if(shotFX.own)shotFX.own.after=showEnd;else showEnd()
}

const newElement=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
function show(id){if(id!=='play')clearShotFX();if(id!=='setup'&&gesture)abortPlacementGesture();clearTimeout(toastTimer);$('toast').classList.remove('show');$('setupTip').classList.remove('flash');screen=id;for(const x of ['menu','difficulty','lobby','setup','play','end'])$(x).hidden=x!==id;requestAnimationFrame(adjustBoards)}
function adjustBoards(){for(const pane of [document.querySelector('.board-stage'),$('enemyPane'),$('ownPane')]){if(!pane||pane.clientWidth===0||pane.clientHeight===0)continue;const board=pane.querySelector('.board');const heading=pane.querySelector('h2');const extra=heading&&heading.offsetHeight?heading.offsetHeight+3:0;const side=Math.max(1,Math.min(pane.clientWidth,pane.clientHeight-extra,560));board.style.width=side+'px';board.style.height=side+'px'}}
new ResizeObserver(adjustBoards).observe($('app'));window.addEventListener('resize',adjustBoards);
function setupMessage(){return mode==='online'&&(!connected||syncing)?'Connexió en pausa · Esperant el rival…':commitment?'Esperant que el rival acabi de col·locar la flota…':readyPending?'Preparant el tauler segur…':E.valid(fleet)?'Flota a punt! Prem Preparat per començar.':
 fleet.includes(selectedShip)?'Arrossega per moure · Toca el vaixell per girar':
 'Arrossega el vaixell o toca la primera casella'}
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
 const count=E.LENGTHS.filter((_,i)=>fleet.includes(i+1)).length;
 $('deployed').textContent=count+' / 5';
 $('setup').classList.toggle('complete',count===5);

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
 const target=hitCell(e.clientX,e.clientY),p=target===null?null:placementCandidate(target,gesture.id,gesture.offset,gesture.vertical);if(p)paintPreview(p);else clearPreview();positionGhost(e,p);
 const tip=$('setupTip');
 const message=!p?'Porta el vaixell al tauler':p.next?'Deixa’l anar per col·locar-lo':'No hi cap. Prova una altra posició';
 if(tip.textContent!==message)tip.textContent=message;
 tip.classList.toggle('flash',!!p&&!p.next);
 e.preventDefault()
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
// Keep a fast fleet drag from starting a scroll fling that consumes the next tap.
$('setup').addEventListener('touchmove',event=>{
 if(gesture?.id&&event.cancelable)event.preventDefault();
},{passive:false});
$('setup').addEventListener('pointerdown',beginPointer);$('setup').addEventListener('pointermove',movePointer);$('setup').addEventListener('pointerup',e=>endPointer(e));$('setup').addEventListener('pointercancel',e=>endPointer(e,true));$('setup').addEventListener('lostpointercapture',e=>{if(gesture&&gesture.pointer===e.pointerId)endPointer(e,true)});
$('setup').addEventListener('click',e=>{if(e.detail!==0&&Date.now()<suppressClickUntil&&e.target.closest('#setupBoard,#shipChoices')){e.preventDefault();e.stopImmediatePropagation()}},true);
function pieces(b){return E.LENGTHS.flatMap((len,k)=>{const id=k+1,coords=b.flatMap((v,n)=>v===id?[n]:[]);if(!coords.length)return[];return[{id,len,start:coords[0],vertical:coords[1]-coords[0]===10,cells:coords}]})}
// Keep the effects mounted while the board's interactive cells are redrawn.
function updateShotEffects(board,shots){
 let layer=board.querySelector('.shot-effects');
 if(!layer){
  layer=newElement('div','shot-effects');
  layer.setAttribute('aria-hidden','true');
  board.append(layer);
 }
 const existing=new Map([...layer.children].map(el=>[el.dataset.impact,el]));
 for(const [key,shot] of Object.entries(shots)){
  const type=shot===0?'wake':'embers';
  let effect=existing.get(key);
  existing.delete(key);
  if(effect?.classList.contains(type))continue;
  effect?.remove();
  effect=newElement('span','shot-ambient '+type);
  const cell=Number(key);
  effect.dataset.impact=key;
  effect.style.gridArea=(Math.floor(cell/10)+2)+'/'+(cell%10+2);
  effect.style.setProperty('--phase',-(cell%11)*.173+'s');
  layer.append(effect);
 }
 for(const effect of existing.values())effect.remove();
 return layer;
}
function drawBoard(id,b,shots,onClick,selection=null,preview=null,enabled=true){
 const node=$(id);const focused=node.contains(document.activeElement)?document.activeElement?.dataset?.cell:null;
 const battle=id==='enemyBoard';
 const focusCell=Number(focused??node.dataset.focusCell??selection??0);
 const available=i=>enabled&&(!battle||!Object.hasOwn(shots,i));
 const tabCell=available(focusCell)?focusCell:Array.from({length:100},(_,i)=>i).find(available);
 const sameRow=i=>selection!==null&&Math.floor(i/10)===Math.floor(selection/10);
 const sameColumn=i=>selection!==null&&i%10===selection%10;
 const fragment=document.createDocumentFragment(),corner=newElement('div','axis','⌖');corner.style.gridArea='1/1';fragment.append(corner);
 for(let i=0;i<10;i++){let c=newElement('div','axis',String.fromCharCode(65+i));c.classList.toggle('aim-axis',sameColumn(i));c.style.gridArea='1/'+(i+2);fragment.append(c);let r=newElement('div','axis',String(i+1));r.classList.toggle('aim-axis',sameRow(i*10));r.style.gridArea=(i+2)+'/1';fragment.append(r)}
 for(let i=0;i<100;i++){const shot=Object.hasOwn(shots,i)?shots[i]:null,ship=b?.[i]||0;const button=newElement('button','cell');button.type='button';button.dataset.cell=i;if(id==='setupBoard'&&ship){button.dataset.ship=ship;if(ship===selectedShip)button.classList.add('selected-cell')}button.style.gridArea=(Math.floor(i/10)+2)+'/'+(i%10+2);button.disabled=!available(i);
 button.tabIndex=i===tabCell?0:-1;
 if(onClick)button.addEventListener('focus',()=>{
  node.querySelector('.cell[tabindex="0"]')?.setAttribute('tabindex','-1');
  button.tabIndex=0;
  node.dataset.focusCell=i;
 });
 button.classList.toggle('aim-line',shot===null&&(sameRow(i)||sameColumn(i)));
 button.classList.toggle('target',selection===i);if(shot!==null&&((id==='enemyBoard'&&lastOwn?.n===i)||(id==='ownBoard'&&lastRival?.n===i)))button.classList.add('recent-shot');if(id==='enemyBoard'&&shot===null)button.setAttribute('aria-pressed',String(selection===i));let result=null;if(shot!==null){result=shot===0?'aigua':Object.values(shots).filter(v=>v===shot).length===E.LENGTHS[shot-1]?'enfonsat':'tocat';button.classList.add(result==='aigua'?'shot-miss':result==='tocat'?'shot-hit':'shot-sunk');button.append(newElement('span','mark',result==='aigua'?'💧':result==='tocat'?'✹':'✕'));
 const fresh=id==='ownBoard'&&attackView?.n===i||id==='enemyBoard'&&lastOwn?.n===i&&turn==='rival';
 if(fresh){const fx=newElement('span','shot-fx '+(shot===0?'water-fx':'fire-fx'));fx.setAttribute('aria-hidden','true');
 for(let k=0;k<(shot===0?6:3);k++){const particle=newElement('i');particle.style.setProperty('--particle',k);fx.append(particle)}button.append(fx)}}if(preview?.includes(i))button.classList.add('preview');const visual=id==='enemyBoard'?shotFX.own:id==='ownBoard'?shotFX.rival:null;if(visual?.n===i)button.classList.add('flight-pending');
 button.setAttribute('aria-label',coord(i)+(shot!==null?(result==='aigua'?' · Aigua':result==='enfonsat'?' · Enfonsat '+E.LABELS[shot-1]:' · Tocat'):ship?' · '+E.LABELS[ship-1]:''));if(onClick)button.addEventListener('click',()=>onClick(i));if(id==='setupBoard'){button.addEventListener('pointerenter',()=>placementPreview(i));button.addEventListener('focus',()=>placementPreview(i));button.addEventListener('blur',clearPreview)}button.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-10,ArrowDown:10}[e.key];if(d===undefined)return;e.preventDefault();for(let j=i+d;E.cell(j);j+=d){if(Math.abs(d)===1&&Math.floor(j/10)!==Math.floor(i/10))break;const dest=node.querySelector('[data-cell="'+j+'"]');if(dest&&!dest.disabled){e.preventDefault();dest.focus();break}}});
 fragment.append(button)}
 if(b)for(const p of pieces(b)){const y=Math.floor(p.start/10)+2,x=p.start%10+2,boat=newElement('div','boat'+(p.vertical?' vertical':'')+(p.cells.every(n=>shots[n]>0)?' hit-all':'')),img=newElement('img');boat.dataset.ship=p.id;if(id==='setupBoard'&&p.id===selectedShip)boat.classList.add('selected-boat');boat.style.gridArea=y+'/'+x+'/span '+(p.vertical?p.len:1)+'/span '+(p.vertical?1:p.len);boat.style.setProperty('--len',p.len);img.src=art[p.id-1];img.alt='';boat.append(img);if(id==='setupBoard'&&enabled){if(!p.vertical&&y===11)boat.classList.add('turn-edge-bottom');if(p.vertical&&x===11)boat.classList.add('turn-edge-right');for(const side of ['first','second']){const arrow=newElement('span','boat-turn-arrow '+side);arrow.setAttribute('aria-hidden','true');boat.append(arrow)}}fragment.append(boat)}
 if(id==='setupBoard')node.replaceChildren(fragment);
 else{
  const effects=updateShotEffects(node,shots);
  for(const child of [...node.children])if(child!==effects)child.remove();
  node.append(fragment);
 }
 if(focused!==null&&focused!==undefined)node.querySelector('[data-cell="'+focused+'"]')?.focus({preventScroll:true});
}
function setFleet(newFleet){fleet=newFleet;aim=null;const p=pieces(fleet).find(p=>p.id===selectedShip);if(p)vertical=p.vertical;anchor=0;renderSetup()}
function renderSetup(){persist();drawBoard('setupBoard',fleet,{},placeAt,null,null,editable());$('shipChoices').replaceChildren(...E.LENGTHS.map((len,i)=>{const id=i+1,placed=fleet.includes(id),btn=newElement('button','ship-choice'+(placed?' placed':''));btn.disabled=!editable();btn.dataset.ship=id;btn.setAttribute('aria-label',E.LABELS[i]+' · '+len+' caselles'+(placed?', col·locat':''));btn.setAttribute('aria-pressed',String(selectedShip===id));const img=newElement('img');img.src=art[i];img.alt='';const indicator=newElement('span','ship-rotate-indicator','⟳');indicator.setAttribute('aria-hidden','true');btn.append(img,newElement('small',null,(placed?'✓ ':'')+len),indicator);btn.onclick=()=>tapTray(id);return btn}));updateActiveShip();$('ready').disabled=!E.valid(fleet)||readyPending||!!commitment||(mode==='online'&&(!connected||syncing));$('rotate').disabled=$('random').disabled=!editable();$('undoSetup').disabled=!placementHistory.length||!editable();$('setupRetry').hidden=mode!=='online'||connected;$('setupTip').classList.remove('flash');$('setupTip').textContent=setupMessage();$('rotate').setAttribute('aria-pressed',String(vertical));requestAnimationFrame(adjustBoards)}
function placeAt(n){if(!editable())return;const id=fleet[n];if(id){const p=pieces(fleet).find(v=>v.id===id);if(id===selectedShip){rotate();return}selectShip(id,p.cells.indexOf(n));return}const p=placementCandidate(n);if(!p.next){paintPreview(p);notify('No hi cap aquí; tria una altra casella.');return}if(JSON.stringify(p.next)!==JSON.stringify(fleet))rememberPlacement();fleet=p.next;renderSetup()}
function setup(){fleet=E.board();selectedShip=1;vertical=false;anchor=0;aim=null;readyPending=false;placementHistory=[];show('setup');renderSetup()}
function rotate(){if(!editable())return;const p=pieces(fleet).find(p=>p.id===selectedShip),nextVertical=!vertical;if(p){const centerX=p.start%10+(!p.vertical?(p.len-1)/2:0),centerY=Math.floor(p.start/10)+(p.vertical?(p.len-1)/2:0);const x=Math.max(0,Math.min(nextVertical?9:10-p.len,Math.round(centerX-(nextVertical?0:(p.len-1)/2))));const y=Math.max(0,Math.min(nextVertical?10-p.len:9,Math.round(centerY-(nextVertical?(p.len-1)/2:0))));const next=E.place(fleet,selectedShip,y*10+x,nextVertical);if(!next){notify('No hi ha espai per girar-lo. Mou-lo primer.');return}rememberPlacement();fleet=next;anchor=Math.floor((p.len-1)/2)}vertical=nextVertical;renderSetup()}
function startSolo(l){persist();clean();mode='solo';level=l;round=null;setup()}
function resetBattle(){focusAfterTurn=false;clearShotFX();renderedTab=null;clearAttackView();mine={};theirs={};aim=null;lastOwn=lastRival=null;finalVerified=invalidRound=peerFinalVerified=false;tab='enemy';turn=mode==='solo'||role==='host'?'me':'rival';over=false;pending=null;seq=0;sentReveal=false;remoteReveal=[];rematchMe=rematchPeer=false;renderShotLog();$('verification').textContent=''}
function startBattle(){if(screen==='play'||screen==='end')return;if(mode==='solo')rival=E.random();resetBattle();stat('start');show('play');renderPlay();schedule()}
function canShoot(){return screen==='play'&&!over&&!paused&&!attackView&&turn==='me'&&!pending&&(mode==='solo'||(connected&&!syncing))}
function playMessage(){
 if(mode==='online'&&!connected)return 'Connexió en pausa';
 if(mode==='online'&&syncing)return 'Sincronitzant partida…';
 if(attackView)return 'Tret rival · '+coord(attackView.n)+(shotFX.rival?'':' · '+(!attackView.id?'Aigua!':attackView.sunk?'Enfonsat!':'Tocat!'));
 if(paused)return 'Partida en pausa';
 if(shotFX.own)return 'El teu tret · '+coord(shotFX.own.n);
 if(over)return 'Victòria, capità!';
 if(pending)return 'Esperant el resultat…';
 if(mode==='solo'&&turn==='rival'&&lastOwn)return 'El teu tret · '+resultText(lastOwn.n,lastOwn.id,lastOwn.sunk,false);
 return turn==='me'?'És el teu torn!':mode==='solo'?'Torn del rival IA':'Torn del rival'
}
function visibleShots(shots,side){
 const flight=shotFX[side];
 if(!flight||!Object.hasOwn(shots,flight.n))return shots;
 const visible={...shots};
 delete visible[flight.n];
 return visible;
}
function renderPlay(){persist();
 const enemyShots=visibleShots(mine,'own'),ownShots=visibleShots(theirs,'rival');
 const me=E.remaining(ownShots),opp=E.remaining(enemyShots);
 renderShotLog();$('myCount').textContent=me+' '+(me===1?'vaixell':'vaixells');$('rivalCount').textContent=opp+' '+(opp===1?'vaixell':'vaixells');$('turnText').textContent=playMessage();$('turnBanner').classList.toggle('wait',!canShoot());$('turnBanner').classList.toggle('incoming-attack',!!attackView);$('turnBanner').classList.toggle('incoming-miss',!!attackView&&!shotFX.rival&&!attackView.id);if(attackView)tab='own';
 const switched=renderedTab!==null&&renderedTab!==tab;renderedTab=tab;
 $('enemyTab').disabled=!!attackView;$('ownTab').disabled=!!shotFX.own;$('ownPane').classList.toggle('under-attack',!!attackView);$('enemyPane').classList.toggle('hidden-pane',tab!=='enemy');$('ownPane').classList.toggle('hidden-pane',tab!=='own');$('enemyTab').setAttribute('aria-pressed',String(tab==='enemy'));$('ownTab').setAttribute('aria-pressed',String(tab==='own'));
 for(const [name,id] of [['enemy','enemyPane'],['own','ownPane']]){
 const pane=$(id);pane.classList.toggle('is-active',name===tab);
 if(switched){
  pane.classList.remove('board-enter');
  if(name===tab){void pane.offsetWidth;pane.classList.add('board-enter')}
 }
 }
 drawBoard('enemyBoard',null,enemyShots,n=>{if(canShoot()){aim=n;renderPlay()}},aim,null,canShoot());drawBoard('ownBoard',fleet,ownShots,null,null,null,false);if(attackView&&!shotFX.rival)$('ownBoard').querySelectorAll('[data-cell]')[attackView.n]?.classList.add('rival-impact');$('shoot').disabled=!canShoot()||aim===null||Object.hasOwn(mine,aim);$('shoot').textContent=attackView?'Observa el tret rival…':aim!==null&&canShoot()?'Dispara! · '+coord(aim):canShoot()?(tab==='enemy'?'Tria una casella':'Tria el tauler rival'):pending?'En vol…':'Torn rival';$('playRetry').hidden=mode!=='online'||connected;requestAnimationFrame(()=>{adjustBoards();
 if(!shotFX.own)cannonAim('own',aim);
 if(!shotFX.rival)cannonAim('rival',attackView?.n??null);
 mountShotFX('own');mountShotFX('rival')})}
for(const id of ['enemyPane','ownPane'])$(id).addEventListener('animationend',e=>{if(e.animationName==='board-turn')$(id).classList.remove('board-enter')});
function renderShotLog(){const vals=[['El teu tret',shotFX.own?shotFX.own.previous:lastOwn],
 ['Tret rival',shotFX.rival?shotFX.rival.previous:lastRival]];
 const key=JSON.stringify(vals);
 if($('last').dataset.results===key)return;
 $('last').dataset.results=key;$('last').replaceChildren(...vals.map(([label,shot])=>{const d=newElement('div','shot-log'+(shot?(shot.id?' hit':' miss'):'')+(shot?.sunk?' sunk':''));d.append(newElement('small',null,label),newElement('strong',null,shot?resultText(shot.n,shot.id,shot.sunk,false):'—'));if(shot)d.title=resultText(shot.n,shot.id,shot.sunk,false);return d}))}
function recordShot(n,id,sunk,own){const shot={n,id,sunk:!!sunk};if(own)lastRival=shot;else lastOwn=shot}
function resultText(n,id,sunk,own){return (own?'Rival · ':'')+coord(n)+' · '+(!id?'Aigua!':sunk?'Enfonsat! '+E.LABELS[id-1]:'Tocat!')}
function paintEnd(won){$('end').classList.toggle('victory',won);$('winner').textContent=won?'Victòria, capità!':'El rival ha guanyat';$('endSummary').textContent=(5-E.remaining(mine))+' de 5 vaixells rivals enfonsats';const stats=[['Tu',mine],['Rival',theirs]];$('endTally').replaceChildren(...stats.map(([label,shots])=>{const values=Object.values(shots),hit=values.filter(x=>x>0).length,panel=newElement('div','tally-card');panel.append(newElement('b',null,label),newElement('span',null,values.length+' trets · '+hit+' encerts'),newElement('strong',null,values.length?Math.round(hit/values.length*100)+'% precisió':'0% precisió'));return panel}));$('verification').textContent=mode==='online'?'Verificant les flotes…':'';$('rematch').disabled=mode==='online';}
function finish(won,observe=false,beforeReveal=null){if(over)return;over=true;clearTimeout(timer);if(mode!=='online')stat('finish');paintEnd(won);if(!observe)show('end');persist();beforeReveal?.();if(mode==='online'){reveal();verifyFinal()}}
function clearAttackTimer(){clearTimeout(attackTimer);attackTimer=null}
function clearAttackView(){clearAttackTimer();attackView=null}
function freezeAttackView(){if(!attackView)return;if(attackView.deadline!==null){attackView.remaining=Math.max(0,attackView.deadline-performance.now());attackView.deadline=null}clearAttackTimer()}
function resumeAttackView(){if(!attackView||shotFX.rival||paused||document.hidden||screen!=='play'||attackView.deadline!==null||(mode==='online'&&(!connected||syncing)))return;const a=attackView;a.deadline=performance.now()+a.remaining;attackTimer=setTimeout(()=>{if(attackView!==a)return;if(paused||document.hidden||(mode==='online'&&(!connected||syncing))){freezeAttackView();persist();return}const lost=a.won;clearAttackView();if(lost){show('end');persist();return}tab='enemy';renderPlay();
 if(focusAfterTurn&&document.activeElement===document.body)
  $('enemyBoard').querySelector('.cell[tabindex="0"]')?.focus({preventScroll:true});
 focusAfterTurn=false;
 },a.remaining)}
function observeRivalShot(n,r,beforeReveal=null){clearAttackView();beginShotFX('rival',n);recordShot(n,r.id,r.sunk,true);attackView={n,id:r.id,sunk:r.sunk,won:r.won,remaining:RIVAL_VIEW_MS,deadline:null};tab='own';aim=null;turn='me';if(r.won)finish(false,true,beforeReveal);else{persist();beforeReveal?.()}renderPlay();resumeAttackView()}
function syncEffectVisibility(){
 $('play').classList.toggle('effects-paused',document.hidden);
}
syncEffectVisibility();
document.addEventListener('visibilitychange',()=>{syncEffectVisibility();if(document.hidden){forgetShotFX('own',true);forgetShotFX('rival',true);freezeAttackView();persist()}else{if(mode==='online'&&!stopped&&!connected&&!relay?.open)connect();resumeAttackView()}});
window.addEventListener('offline',()=>{if(mode==='online'&&!stopped){connected=false;syncing=true;relay?.close();freezeAttackView();persist();status('Sense connexió · Esperant que torni internet…')}});
window.addEventListener('online',()=>{if(mode==='online'&&!stopped&&!connected)connect()});
function localFire(){if(!canShoot()||aim===null)return;focusAfterTurn=document.activeElement===$('shoot')&&$('shoot').matches(':focus-visible');const n=aim;if(mode==='online'){beginShotFX('own',n);pending={seq,n};emit({type:'shot',seq,n});renderPlay();return}const result=E.fire(rival,mine,n);if(!result)return;beginShotFX('own',n);mine=result.shots;aim=null;recordShot(n,result.id,result.sunk,false);turn='rival';tab='enemy';if(result.won){finish(true,true);renderPlay();showWinAfterVisual();return}renderPlay();schedule()}
function schedule(){clearTimeout(timer);if(mode!=='solo'||over||paused||screen!=='play'||turn!=='rival')return;timer=setTimeout(()=>{if(paused||over)return;const n=E.choose(theirs,level),r=E.fire(fleet,theirs,n);if(!r)return;theirs=r.shots;observeRivalShot(n,r)},matchMedia('(prefers-reduced-motion: reduce)').matches?400:850)}
function clean(){clearShotFX();renderedTab=null;clearAttackView();generation++;clearTimeout(timer);clearTimeout(retryTimer);clearTimeout(syncTimer);syncing=false;stopped=true;paused=false;relay?.close();relay=null;connected=false;commitment=null;remoteHashes=[];remoteReveal=[];round=null;transcript=[];results.clear();pending=null;seq=0;role=null;room=null;key=null;secret=null;over=false;readyPending=false;stat('abandon')}
const hash=new URLSearchParams(location.hash.slice(1));const invited=hash.get('game')==='flota'&&P.key(hash.get('room'))&&P.key(hash.get('key'));
const peerRole=()=>role==='host'?'guest':'host';
function invitation(){const u=new URL('./',location.href);u.searchParams.set('v','56');u.searchParams.set('joc','flota-online');u.hash=new URLSearchParams({game:'flota',room,key}).toString();return u.href}
function send(m){return !!(connected&&relay?.send({gameCode:'flota',version:1,round,...m}))}
function emit(m){transcript.push(m);persist();send(m)}
function emitBatch(messages){transcript.push(...messages);persist();for(const m of messages)send(m)}
function sync(){if(!connected||!round)return;if(role==='host')send({type:'start'});for(const m of transcript)send(m);send({type:'sync-done'})}
function synced(){if(!syncing)return;syncing=false;clearTimeout(syncTimer);status('Rival connectat!');resumeAttackView()}
function awaitSync(){syncing=true;clearTimeout(syncTimer);syncTimer=setTimeout(()=>{if(connected)synced()},8000)}
function loadRound(id){generation++;round=id;commitment=null;remoteHashes=[];remoteReveal=[];transcript=[];results.clear();readyPending=false;resetBattle();setup()}
function hostRound(){loadRound(P.salt());sync()}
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
function lobby(){show('lobby');$('retry').hidden=true;$('lobbyStatus').textContent=connected?'Rival connectat!':'Esperant el rival…';inviteControls();if(role!=='host')$('lobbyHint').textContent='Estem connectant amb l’amfitrió. Pots recuperar la partida si es talla.';else $('lobbyHint').textContent='Envia l’enllaç privat o escaneja el QR amb l’altre mòbil. La partida es desa automàticament.';persist()}
function status(msg){if(screen==='lobby'){$('lobbyStatus').textContent=msg;$('retry').hidden=!!relay?.open;inviteControls()}else if(screen==='setup'){renderSetup();if(!connected)$('setupTip').textContent=msg}else if(screen==='play')renderPlay();else if(screen==='end'){$('rematch').disabled=!connected||syncing||!finalVerified||rematchMe||invalidRound;if(!invalidRound)$('verification').textContent=finalVerified?(connected?'Flotes verificades ✓':'Flotes verificades ✓ · Connexió en pausa'):msg}}
function saved(){try{const d=Recovery?.load(recoveryId);if(!d||d.version!==1||!roles.includes(d.role)||!P.key(d.room)||!P.key(d.key)||(d.role==='host'&&!P.key(d.secret))||!['lobby','setup','play','end'].includes(d.screen)||!Array.isArray(d.fleet)||d.fleet.length!==100)return null;return d}catch{return null}}
function persist(){if(mode!=='online'||!role||!room||!key||invalidRound||!['lobby','setup','play','end'].includes(screen))return;const view=attackView?{...attackView,remaining:attackView.deadline===null?attackView.remaining:Math.max(0,attackView.deadline-performance.now()),deadline:null}:null;try{Recovery?.save(recoveryId,{version:1,role,room,key,secret,round,screen,fleet,selectedShip,vertical,anchor,placementHistory,aim,tab,mine,theirs,turn,over,commitment,remoteHashes,remoteReveal,seq,pending,transcript,results:[...results],sentReveal,rematchMe,rematchPeer,finalVerified,peerFinalVerified,finished:over&&finalVerified&&peerFinalVerified,attackView:view,lastOwn,lastRival})}catch{}}
function restore(d){clean();mode='online';({role,room,key,secret,round,fleet,selectedShip,vertical,anchor,placementHistory,aim,tab,mine,theirs,turn,over,commitment,seq,pending,transcript,sentReveal,rematchMe,rematchPeer,finalVerified,peerFinalVerified,attackView,lastOwn,lastRival}=d);if(attackView)attackView.remaining=Math.min(RIVAL_VIEW_MS,Math.max(0,Number(attackView.remaining)||0));remoteHashes=(d.remoteHashes||[]).map(x=>x===null?undefined:x);remoteReveal=(d.remoteReveal||[]).map(x=>x===null?undefined:x);results=new Map(d.results||[]);stopped=false;connected=false;readyPending=false;paused=false;syncing=true;retries=0;invalidRound=false;renderShotLog();if(d.screen==='lobby'||!round){lobby()}else if(d.screen==='setup'){show('setup');renderSetup()}else{if(over)paintEnd(E.remaining(mine)===0);show(d.screen==='play'&&over&&!attackView?'end':d.screen);if(screen==='play'){renderPlay()}else status('Partida recuperada · Reconnectant…')}connect()}
function menuState(){const d=saved(),meta=Recovery?.hasMetadata?.(recoveryId);$('forgetSaved').hidden=!d&&!meta;$('online').querySelector('b').textContent=d?'Continua la partida':meta?'Recupera la partida':'Juga en línia';$('online').querySelector('small').textContent=d?'Partida desada · Reconnexió automàtica':meta?'Torna a provar la recuperació':'En línia · Enllaç o QR'}
function failedRestore(){show('menu');menuState();notify('No s’ha pogut recuperar la còpia. Torna-ho a provar o oblida-la.')}
async function onlineStart(as){let d=saved();if(!d&&Recovery?.hasMetadata?.(recoveryId)){$('online').disabled=true;try{await Recovery.restore(recoveryId);d=saved()}catch{}$('online').disabled=false;if(!d){failedRestore();return}}if(d){if(as==='host'||(d.role==='guest'&&d.room===hash.get('room')&&d.key===hash.get('key'))){restore(d);return}if(!confirm('Tens una partida desada. Vols oblidar-la i entrar a la nova invitació?')){restore(d);return}Recovery?.clear(recoveryId)}clean();mode='online';role=as;stopped=false;retries=0;if(as==='host'){room=P.salt();key=P.salt();secret=P.salt()}else{room=hash.get('room');key=hash.get('key')}lobby();connect()}
function connect(){if(stopped)return;clearTimeout(retryTimer);clearTimeout(syncTimer);relay?.close();connected=false;syncing=true;freezeAttackView();let instance;const failure=(msg,retry=true)=>{if(relay!==instance||stopped)return;connected=false;syncing=true;freezeAttackView();persist();status(msg);clearTimeout(retryTimer);if(retry&&navigator.onLine!==false)retryTimer=setTimeout(connect,Math.min(20000,900*2**Math.min(retries++,5)))};
 const onPeer=p=>{if(relay!==instance||stopped)return;const was=connected;connected=p;retries=0;clearTimeout(retryTimer);if(!p){syncing=true;clearTimeout(syncTimer);freezeAttackView();persist();status('Esperant que el rival torni…');return}if(was)return;awaitSync();if(role==='host'&&!round)hostRound();else if(round){sync();if(over){reveal();verifyFinal()}}status('Rival connectat · Sincronitzant partida…')};
 instance=relay=new window.BriscaRelay({role,room,key,hostSecret:secret,onReady:onPeer,onPeer,onMessage:m=>{netChain=netChain.then(()=>{if(relay===instance&&!stopped)return receive(m)}).catch(()=>{if(relay===instance&&!stopped)protocolError('Missatge no vàlid')})},onError:c=>{const retry=['network','timeout','not-found','occupied','expired'].includes(c);failure(retry?'Connexió interrompuda. Reconnectant…':'No s’ha pogut obrir aquesta partida.',retry)},onClose:()=>failure('Connexió perduda. Reconnectant…')});instance.connect().catch(()=>failure('Connexió interrompuda. Reconnectant…'))}
function protocolError(message){clearAttackView();Recovery?.clear(recoveryId);over=true;invalidRound=true;finalVerified=false;$('endTally').replaceChildren();clearTimeout(timer);stat('abandon');$('winner').textContent='Partida no vàlida';$('endSummary').textContent=message;$('verification').textContent='No s’ha pogut verificar la jugada.';$('rematch').disabled=true;show('end');notify(message)}
function tryStart(){if(commitment&&P.complete(remoteHashes)&&screen==='setup'){startBattle()}}
async function setReady(){if(!E.valid(fleet)||readyPending||commitment)return;if(mode==='solo'){startBattle();return}if(!connected||syncing){notify('Espera que el rival es connecti.');return}const g=generation;readyPending=true;renderSetup();try{const c=await P.commit(round,role,fleet);if(g!==generation)return;commitment=c;readyPending=false;emitBatch(P.packCommit(c));renderSetup();tryStart()}catch{readyPending=false;renderSetup();notify('No s’ha pogut preparar la flota.')}}
function reveal(){if(sentReveal||!commitment)return;sentReveal=true;emitBatch(P.packReveal(commitment))}
function verifyFinal(){if(!over||invalidRound||!P.complete(remoteReveal))return;if(!E.valid(remoteReveal)){protocolError('El rival no tenia una flota vàlida.');return}if(!finalVerified){finalVerified=true;stat('finish');emit({type:'final-ack'})}persist();$('verification').textContent=rematchPeer?'Flotes verificades ✓ · El rival vol tornar a jugar.':'Flotes verificades ✓';$('rematch').disabled=!connected||syncing||rematchMe;nextRound()}
function nextRound(){if(!over||!finalVerified||invalidRound||!connected||!rematchMe||!rematchPeer||role!=='host')return;hostRound()}
async function receive(m){if(!m||m.gameCode!=='flota'||m.version!==1||!P.key(m.round)||!connected)return;
 if(m.type==='start'){if(role!=='guest')return;if(round===m.round)return;if(round&&!(over&&rematchMe))return;loadRound(m.round);sync();return}
 if(m.round!==round)return;const g=generation;
 if(m.type==='sync-done'){synced();return}
 if(m.type==='final-ack'){if(over){peerFinalVerified=true;persist()}return}
 if(m.type==='commit'){if(!P.acceptCommit(remoteHashes,m)){protocolError('Compromís de flota incorrecte.');return}persist();tryStart();return}
 if(m.type==='reveal'){if(!over)return;const proof=await P.acceptReveal(round,peerRole(),remoteReveal,remoteHashes,m);if(g!==generation)return;if(!proof){protocolError('No coincideixen les proves de la flota.');return}persist();verifyFinal();return}
 if(m.type==='rematch'){if(!over||invalidRound)return;rematchPeer=true;persist();if(rematchMe)nextRound();else $('verification').textContent='El rival vol tornar a jugar.';return}
 if(!commitment||!P.complete(remoteHashes))return;
 if(m.type==='shot'){
  if(!Number.isInteger(m.seq)||m.seq<0||m.seq>200||!E.cell(m.n))return;
  if(results.has(m.seq)){const old=results.get(m.seq);if(old.n===m.n)send(old);else protocolError('S’ha modificat un tret anterior.');return}
  if(over||screen!=='play'||turn!=='rival'||m.seq!==seq||Object.hasOwn(theirs,m.n)){protocolError('Tret fora de torn o repetit.');return}
  const r=E.fire(fleet,theirs,m.n);if(!r)return;theirs=r.shots;const result={type:'result',seq,n:m.n,id:r.id,salt:commitment.salts[m.n]};results.set(seq,result);transcript.push(result);seq++;observeRivalShot(m.n,r,()=>send(result));return
 }
 if(m.type==='result'){
  if(Number.isInteger(m.seq)&&m.seq<seq)return;
  if(!pending||turn!=='me'||m.seq!==seq||m.n!==pending.n||Object.hasOwn(mine,m.n)){protocolError('Resposta fora de torn.');return}
  const proof=await P.verify(round,peerRole(),m.n,m.id,m.salt,remoteHashes);if(g!==generation)return;if(!proof){protocolError('El resultat del tret no coincideix amb la flota assegurada.');return}
  if(pending?.seq!==m.seq)return;mine[m.n]=m.id;const hits=m.id?Object.values(mine).filter(v=>v===m.id).length:0;if(m.id&&hits>E.LENGTHS[m.id-1]){protocolError('Nombre d’impactes no vàlid.');return}
  seq++;pending=null;aim=null;recordShot(m.n,m.id,m.id>0&&hits===E.LENGTHS[m.id-1],false);turn='rival';tab='enemy';if(E.remaining(mine)===0){finish(true,true);renderPlay();showWinAfterVisual();return}renderPlay()
 }
}
function back(){if(mode==='online'&&over&&finalVerified&&peerFinalVerified)Recovery?.clear(recoveryId);else persist();clean();mode=null;show('menu');menuState()}
function openRules(){if(rulesOpen)return;rulesOpen=true;rulesPause=window.RemenaExitHooks.pause();$('rules').showModal()}
function resumeRules(){if(!rulesOpen)return;rulesOpen=false;window.RemenaExitHooks.resume(rulesPause)}
$('flotaFullscreen').onclick=()=>window.LaTaula?.toggleFullscreen();
$('rules').addEventListener('close',resumeRules);$('ruleBtn').onclick=$('menuRules').onclick=openRules;$('ruleClose').onclick=()=>{$('rules').close();resumeRules()};
$('solo').onclick=()=>show('difficulty');$('online').onclick=()=>onlineStart(invited?'guest':'host');$('forgetSaved').onclick=()=>{if(confirm('Vols oblidar aquesta partida desada?')){Recovery?.clear(recoveryId);menuState()}};document.querySelectorAll('[data-level]').forEach(x=>x.onclick=()=>startSolo(Number(x.dataset.level)));$('backMenu').onclick=back;$('lobbyBack').onclick=back;
$('inviteLink').onclick=()=> $('inviteLink').select();
$('retry').onclick=$('playRetry').onclick=$('setupRetry').onclick=()=>connect();$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(invitation());notify('Enllaç copiat!')}catch{$('inviteLink').focus();$('inviteLink').select();notify('Selecciona i copia l’enllaç.')}};$('shareInvite').onclick=async()=>{if(!relay?.open||role!=='host')return;const link=invitation();if(navigator.share){try{await navigator.share({title:'Enfonsa la flota! · Remena',url:link})}catch(e){if(e.name!=='AbortError')notify('No s’ha pogut compartir. Copia l’enllaç.')}}else $('copy').click()};
$('rotate').onclick=rotate;$('random').onclick=()=>{rememberPlacement();setFleet(E.random())};$('undoSetup').onclick=undoPlacement;$('setupBoard').addEventListener('pointerleave',()=>{if(!gesture?.dragging)clearPreview()});$('ready').onclick=setReady;$('enemyTab').onclick=()=>{if(attackView)return;tab='enemy';renderPlay()};$('ownTab').onclick=()=>{tab='own';aim=null;renderPlay()};$('shoot').onclick=localFire;
$('rematch').onclick=()=>{if(mode==='solo'){setup();return}if(connected&&!syncing&&over&&finalVerified&&!invalidRound&&!rematchMe){rematchMe=true;emit({type:'rematch'});$('rematch').disabled=true;$('verification').textContent='Esperant el rival…';nextRound()}};
$('endMenu').onclick=back;
window.RemenaExitHooks={pause(){const was=paused;abortPlacementGesture();paused=true;clearTimeout(timer);freezeAttackView();return was},resume(was){paused=!!was;if(screen==='play')renderPlay();if(screen==='setup')renderSetup();if(!paused){resumeAttackView();schedule()}},cleanup(){abortPlacementGesture();freezeAttackView();persist();clean()}};
let exitState=false;function exitClick(e){e.preventDefault();try{if(parent!==window&&parent.LaTaula?.requestExit){parent.LaTaula.requestExit();return}}catch{}exitState=window.RemenaExitHooks.pause();$('exit').showModal()}document.querySelectorAll('[data-flota-return]').forEach(x=>x.onclick=exitClick);$('stay').onclick=()=>$('exit').close();$('exit').addEventListener('close',()=>window.RemenaExitHooks.resume(exitState));$('leave').onclick=()=>{freezeAttackView();persist();clean();location.href='./'};
window.addEventListener('pagehide',()=>{freezeAttackView();persist();clean()});async function boot(){try{if(!saved())await Recovery?.restore?.(recoveryId)}catch{}$('online').disabled=false;const d=saved();if(!d&&Recovery?.hasMetadata?.(recoveryId)){failedRestore();return}if(invited)onlineStart('guest');else if(d&&!d.finished)restore(d);else{show('menu');menuState()}};$('online').disabled=true;boot();
