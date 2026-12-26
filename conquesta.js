'use strict';

const E = window.Conquesta;
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#52a0cf', '#dc964b', '#93b366', '#ad82c2'];
const LIGHT = ['#aee2ff', '#ffd49a', '#d2e7a5', '#f0d0ff'];
const SHADE = ['#2a5b82', '#946035', '#4b7049', '#694683'];
const NAMES = ['Blau', 'Taronja', 'Verd', 'Lila'];
const ART = ['cq-blue.webp', 'cq-orange.webp', 'cq-green.webp', 'cq-purple.webp'];
const KEY = 'remena.conquesta.v1';
const icons = { reinforce: 'Reparteix reforços', attack: 'Conquesta una frontera', move: 'Reagrupa les tropes', end: 'Torn complet' };
const dots = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const portrait = matchMedia('(orientation:portrait)');
const compactPortrait = matchMedia('(orientation:portrait) and (max-height:590px)');
const map = $('map');
let s = null, a = null, b = null, busy = false, token = 0, exitPending = false;
let noticeTimer, tracking = null, lastShown = null, announcedWin = false;
let MW = 1200, MH = 690, regions = [], zoom = 1, cx = 600, cy = 345;
let pan = null, ignoreClickBefore = 0;

function svg(tag, attrs, content) {
  const node = document.createElementNS(NS, tag);
  for (const [k,v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  if (content !== undefined) node.textContent = content;
  return node;
}
function el(tag, cls, txt) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (txt !== undefined) node.textContent = txt;
  return node;
}
function addGradients() {
  const defs = map.querySelector('defs');
  ART.forEach((_, i) => {
    const grad = svg('linearGradient', {id:'landColor'+i, x1:'9%', y1:'4%', x2:'86%', y2:'100%'});
    grad.append(svg('stop',{offset:'0%', 'stop-color':LIGHT[i]}), svg('stop',{offset:'39%','stop-color':COLORS[i]}), svg('stop',{offset:'100%', 'stop-color':SHADE[i]}));
    defs.append(grad);
  });
}
function buildMap() {
  const vertical = portrait.matches&&!compactPortrait.matches;
  MW = vertical ? 760 : 1200;
  MH = vertical ? 1160 : compactPortrait.matches ? 820 : 680;
  map.classList.toggle('compact-portrait',compactPortrait.matches);
  cx = MW / 2; cy = MH / 2; zoom = 1;
  for (const id of ['water','land','territories','outlines','route']) $(id).replaceChildren();
  map.querySelectorAll('.sea').forEach(rect => {rect.setAttribute('width',MW); rect.setAttribute('height',MH)});
  const nCol = vertical ? 4 : 6, nRow = vertical ? 6 : 4;
  const w = (MW - 91) / nCol, h = (MH - 65) / nRow;
  const xStart = 44, yStart = 32;
  let seed = 164273;
  const rnd = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const vertices = [];
  for (let y = 0; y <= nRow; y++) {
    vertices[y] = [];
    for (let x = 0; x <= nCol; x++) {
      const fx = (rnd()-.5) * w * .42, fy = (rnd()-.5) * h * .37;
      const coastalX = (y===0||y===nRow) && (x===0||x===nCol) ? (x===0?36:-36) : 0;
      const coastalY = (x===0||x===nCol) && (y===0||y===nRow) ? (y===0?28:-28) : 0;
      vertices[y][x] = [Math.round(xStart + x*w + fx + coastalX),Math.round(yStart + y*h + fy + coastalY)];
    }
  }
  const boundaries = new Map();
  function border(u,v,coast) {
    const key = u.join(',')+'|'+v.join(','), back = v.join(',')+'|'+u.join(',');
    if (boundaries.has(key)) return boundaries.get(key);
    if (boundaries.has(back)) return [...boundaries.get(back)].reverse();
    const dx = v[0]-u[0], dy = v[1]-u[1], length = Math.hypot(dx,dy);
    const pts = [u];
    for (let j = 1; j < 8; j++) {
      const t = j/8, zig = (rnd()-.5) * (coast ? 25 : 35);
      pts.push([Math.round(u[0]+t*dx - zig*dy/length),Math.round(u[1]+t*dy + zig*dx/length)]);
    }
    pts.push(v); boundaries.set(key,pts);
    return pts;
  }
  const shape = points => 'M'+points.map(p=>p.join(',')).join('L')+'Z';
  const rim = [];
  const append = (u,v) => rim.push(...border(u,v,true).slice(0,-1));
  for (let x=0; x<nCol; x++) append(vertices[0][x],vertices[0][x+1]);
  for (let y=0; y<nRow; y++) append(vertices[y][nCol],vertices[y+1][nCol]);
  for (let x=nCol; x>0; x--) append(vertices[nRow][x],vertices[nRow][x-1]);
  for (let y=nRow; y>0; y--) append(vertices[y][0],vertices[y-1][0]);
  const coast = shape(rim);
  $('water').append(
    svg('path',{d:coast,fill:'#164f5a',stroke:'#3d9290','stroke-width':20,opacity:.66,transform:'translate(0 4)'}),
    svg('path',{d:coast,fill:'none',stroke:'#aadecc','stroke-width':2,opacity:.65,transform:'translate(0 5)'}),
    svg('use',{href:'#compass',x:vertical?55:48,y:MH-51,color:'#edce8c',opacity:.86})
  );
  $('land').append(
    svg('path',{d:coast,fill:'#4b5441',stroke:'#946e47','stroke-width':8,transform:'translate(0 10)',filter:'url(#islandShadow)'}),
    svg('path',{d:coast,fill:'#a4825c',stroke:'#d5b484','stroke-width':7,'stroke-linejoin':'round'})
  );
  regions = E.names.map((name,i) => {
    const x = vertical ? 3 - Math.floor(i/6) : i%6;
    const y = vertical ? i%6 : Math.floor(i/6);
    const corners = [vertices[y][x],vertices[y][x+1],vertices[y+1][x+1],vertices[y+1][x]];
    const path = shape(corners.flatMap((p,j)=>border(p,corners[(j+1)%4],false).slice(0,-1)));
    const px = Math.round(corners.reduce((sum,p)=>sum+p[0],0)/4);
    const py = Math.round(corners.reduce((sum,p)=>sum+p[1],0)/4);
    const group = svg('g',{class:'region',tabindex:0,role:'button','data-i':i,'aria-label':name});
    const surface = svg('path',{d:path,class:'surface',fill:'url(#landColor'+(i%4)+')'});
    group.append(surface,svg('path',{d:path,class:'province-shade'}));
    const terrain = svg('g',{class:'terrain','aria-hidden':'true'});
    if (i%5===1 || i%5===3) {
      terrain.append(svg('use',{href:'#mount',transform:'translate('+(px-46)+' '+(py-36)+') scale(.72)'}));
      terrain.append(svg('use',{href:'#mount',transform:'translate('+(px-23)+' '+(py-29)+') scale(.48)'}));
    } else {
      terrain.append(svg('image',{href:'cq-trees.webp',x:px-73,y:py-67,width:61,height:57}));
      if (i%4===0) terrain.append(svg('image',{href:'cq-castle.webp',x:px+30,y:py-64,width:52,height:56}));
    }
    if (i%5!==3) terrain.append(svg('path',{class:'terrain-etch',d:'M'+(px-69)+' '+(py+49)+'q 24 -14 48 -4 t42 5',fill:'none',stroke:'#f9edb7','stroke-width':2,'stroke-dasharray':'4 5'}));
    const pawn = svg('image',{class:'pawn',href:ART[i%4],x:px-51,y:py-40,width:62,height:71});
    const units = svg('text',{class:'units',x:px+29,y:py+6},'3');
    const medal = svg('circle',{class:'medal',cx:px+29,cy:py+7,r:23,fill:'url(#gold)',stroke:'#482f20','stroke-width':3});
    group.append(terrain,pawn,medal,units,svg('text',{class:'name',x:px,y:py+48},name));
    group.addEventListener('click',()=>pick(i));
    group.addEventListener('keydown',ev=>{
      if (ev.key==='Enter'||ev.key===' ') { ev.preventDefault(); pick(i); }
      const dir = {ArrowUp:vertical?-1:-6, ArrowDown:vertical?1:6, ArrowLeft:vertical?6:-1, ArrowRight:vertical?-6:1}[ev.key];
      if(dir && E.graph[i].includes(i+dir)){ev.preventDefault();regions[i+dir].group.focus();}
    });
    $('territories').append(group);
    return {i,px,py,path,group,surface,pawn,units};
  });
  applyZoom();
}

function load() {
  try {
    const x = JSON.parse(localStorage.getItem(KEY));
    if (!E.valid(x)) return null;
    if (x.winner!==null && (!Number.isInteger(x.winner)||x.winner<0||x.winner>=x.n)) return null;
    if (x.last && (!Number.isInteger(x.last.a)||!Number.isInteger(x.last.b)||!E.names[x.last.a]||!E.names[x.last.b]||!Array.isArray(x.last.ad)||!Array.isArray(x.last.dd))) x.last=null;
    if (!Array.isArray(x.history)) x.history=[];
    return x;
  } catch { return null; }
}
function save() { try { if(s) localStorage.setItem(KEY,JSON.stringify(s)); } catch {} }
function telemetry(event) {
  try {
    if (parent===window||parent.location.origin!==location.origin) return;
    const t = parent.RemenaTelemetry;
    if(event==='start'){
      if(tracking) t?.abandon(tracking);
      tracking = t?.start('conquesta',s.humans===1?'solo':'local') || null;
    } else if (tracking) {
      if(event==='finish') t?.finish(tracking); else t?.abandon(tracking);
      tracking = null;
    }
  } catch {}
}
function info(txt) {
  $('toast').textContent=txt;
  $('toast').classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('toast').classList.remove('show'),2100);
}
function playable() { return !!(s && !busy && !exitPending && s.turn<s.humans && s.winner===null); }
function canTarget(origin,i) {
  return origin!==null && (s.phase==='attack'?E.legalAttack(s,origin,i):s.phase==='move'?E.legalMove(s,origin,i):false);
}
function canOrigin(i) {
  if(s.board[i]?.owner!==s.turn) return false;
  return s.phase==='reinforce' || E.graph[i].some(j=>canTarget(i,j));
}
function currentDestinations() { return a===null?[]:E.graph[a].filter(i=>canTarget(a,i)); }
function pick(i) {
  if (Date.now()<ignoreClickBefore || !playable()) return;
  if (i===a) { a=b=null; render(); return; }
  if (canTarget(a,i)) { b=i===b?null:i; render(); return; }
  if (canOrigin(i)) { a=i; b=null; render(); return; }
  if (s.phase==='end') return;
  const t=s.board[i];
  info(t.owner!==s.turn?(a===null?'Tria primer una regió teva.':'Aquesta regió no és un destí vàlid.'):(t.units<=1?'Cal deixar una tropa a la regió.':'Aquesta regió no té cap destí vàlid.'));
}
function paintMap() {
  const human = playable(), targets = new Set(human?currentDestinations():[]);
  $('outlines').replaceChildren(); $('route').replaceChildren();
  regions.forEach((r,i)=>{
    const t = s.board[i]; const isOrigin=a===i, isDest=b===i, isTarget=targets.has(i), eligible=human&&(canOrigin(i)||isTarget);
    r.surface.setAttribute('fill','url(#landColor'+t.owner+')');
    r.pawn.setAttribute('href',ART[t.owner]);
    r.units.textContent=t.units;
    r.group.classList.toggle('quiet',human&&!eligible);
    r.group.classList.toggle('empty',t.units===1);
    r.group.setAttribute('aria-disabled',String(!eligible));
    r.group.setAttribute('aria-pressed',String(isOrigin||isDest));
    r.group.setAttribute('aria-label',E.names[i]+', '+NAMES[t.owner]+', '+t.units+(t.units===1?' tropa':' tropes')+(isDest?', destí seleccionat':isOrigin?', origen seleccionat':isTarget?', destí disponible':''));
    if(isTarget&&!isDest) $('outlines').append(svg('path',{d:r.path,class:'target-outline'}));
  });
  if(a!==null) $('outlines').append(svg('path',{d:regions[a].path,class:'outline-shadow'}),svg('path',{d:regions[a].path,class:'origin-outline'}));
  if(b!==null){
    $('outlines').append(svg('path',{d:regions[b].path,class:'outline-shadow'}),svg('path',{d:regions[b].path,class:'destination-outline'}));
    const start=regions[a], end=regions[b], dx=end.px-start.px, dy=end.py-start.py, l=Math.hypot(dx,dy)||1;
    const x1=start.px+dx/l*51, y1=start.py+dy/l*51, x2=end.px-dx/l*47, y2=end.py-dy/l*47;
    const d='M'+x1+' '+y1+'Q'+((x1+x2)/2-dy/l*19)+' '+((y1+y2)/2+dx/l*19)+' '+x2+' '+y2;
    $('route').append(svg('path',{d,class:'route-under'}),svg('path',{d,class:'route-line'}));
  }
}
function paintPlayers() {
  const leader=s.winner===null?s.turn:s.winner;
  document.documentElement.style.setProperty('--accent',LIGHT[leader]);
  $('turn').hidden=false;
  $('turnLabel').textContent=(s.winner===null?'Torn ':'Guanya ')+NAMES[leader];
  $('round').textContent='· R'+s.round;
  $('round').setAttribute('aria-label','Ronda '+s.round);
  $('players').replaceChildren(...Array.from({length:s.n},(_,i)=>{
    const count=E.count(s,i), troopCount=E.troops(s,i);
    const card=el('div','player'+(i===leader?' current':'')+(count===0?' eliminated':''));
    card.style.setProperty('--team',LIGHT[i]);
    card.setAttribute('aria-label',NAMES[i]+': '+count+' de 18 regions, '+troopCount+' tropes'+(i>=s.humans?', màquina':''));
    const img=el('img','player-pawn');img.src=ART[i];img.alt='';
    const name=el('strong',null,NAMES[i]);if(i>=s.humans) name.append(el('i',null,'IA'));
    const stats=el('small');stats.append(el('b',null,count+'/18'),document.createTextNode(' · ♟ '+troopCount));
    card.append(img,name,stats);return card;
  }));
}
function paintActions() {
  const human = playable(), phase=s.phase, end=phase==='end', won=s.winner!==null;
  const attack=phase==='attack', move=phase==='move', reinforce=phase==='reinforce';
  const hasAttack=attack&&s.board.some((_,i)=>canOrigin(i));
  for(const [idx,id] of ['reinforce','attack','move'].entries()){
    const n=$(id), phaseIndex=['reinforce','attack','move','end','won'].indexOf(phase);
    n.classList.toggle('active',phase===id);
    n.classList.toggle('done',idx<phaseIndex);
    if(phase===id) n.setAttribute('aria-current','step'); else n.removeAttribute('aria-current');
  }
  $('phaseTitle').textContent=won?'Conquesta completa':!human?'Juga el '+NAMES[s.turn].toLowerCase():icons[phase];
  $('pool').hidden=!reinforce || won;
  $('pool').textContent=s.pool+' '+(s.pool===1?'tropa':'tropes');
  const help = won?'El '+NAMES[s.winner].toLowerCase()+' domina el mapa.':!human?'La màquina està jugant. El teu torn arribarà de seguida.':
    reinforce?(a===null?'Toca una regió teva per posar-hi tropes.':'Afegeix una tropa o posa-hi tots els reforços.'):
    attack?(b!==null?'Llança els daus per atacar '+E.names[b]+'.':a!==null?'Toca una de les regions amb el contorn discontinu.':hasAttack?'Tria una regió teva que tingui una frontera rival.':'No hi ha cap atac disponible. Pots moure tropes o acabar.'):
    move?(b!==null?'Tria quantes tropes vols traslladar.':a!==null?'Tria una regió pròpia veïna, amb el contorn discontinu.':'Tria una regió teva per moure tropes a una veïna.'):
    'La reagrupació ja està feta. Passa el torn al següent jugador.';
  if($('maphelp').textContent!==help) $('maphelp').textContent=help;
  $('selection').hidden=a===null||won;
  $('originName').textContent=a===null?'':E.names[a]+' · '+s.board[a].units;
  $('targetName').textContent=b===null?'':E.names[b]+' · '+s.board[b].units;
  $('targetName').hidden=$('selectionArrow').hidden=b===null;
  $('all').hidden=!human||!reinforce||a===null||s.pool<2;
  $('all').textContent='Posa-n\'hi '+s.pool;
  $('action').hidden=won||end||!human;
  $('action').disabled=!human||a===null||(!reinforce&&b===null);
  $('action').textContent=reinforce?(a===null?'Tria una regió':'Afegeix 1 tropa'):attack?(b===null?'Tria un objectiu':'⚄ Llança els daus'):move?(b===null?'Tria un destí':'⇄ Mou tropes'):'Continua';
  $('beginMove').hidden=!human||!attack;
  $('end').hidden=!human||reinforce;
  $('end').classList.toggle('finish',end);
}
function makeDie(d, defender) {
  const die=el('span','die'+(defender?' defender':''));
  die.setAttribute('aria-label','Dau: '+d);
  die.setAttribute('role','img');
  for(let i=0;i<9;i++) die.append(el('i',dots[d]?.includes(i)?'pip':''));
  return die;
}
function paintCombat() {
  const f=s.last; $('combat').hidden=!f;
  if(f===lastShown) return;
  lastShown=f;
  $('combat').classList.remove('fresh');
  if(!f) return;
  $('combat').classList.toggle('taken',f.taken===true);
  $('combatTitle').textContent=f.taken?'Conquerida: '+E.names[f.b]:E.names[f.a]+' → '+E.names[f.b];
  $('combatLoss').textContent='Pèrdues: '+f.al+' atac · '+f.dl+' defensa';
  const attack=el('div','dice-group'),defend=el('div','dice-group');
  attack.setAttribute('aria-label','Daus de l’atac'); defend.setAttribute('aria-label','Daus de la defensa');
  const ad=el('div','dice-row'), dd=el('div','dice-row');
  ad.append(...f.ad.map(d=>makeDie(d,false)));
  dd.append(...f.dd.map(d=>makeDie(d,true)));
  attack.append(el('span','dice-label','Atac'),ad);
  defend.append(el('span','dice-label','Defensa'),dd);
  $('dice').replaceChildren(attack,defend);
  requestAnimationFrame(()=>$('combat').classList.add('fresh'));
}
function render() {
  if(!s) return;
  if(s.winner!==null&&!s.doneTelemetry) {s.doneTelemetry=true;telemetry('finish');}
  save();paintPlayers();paintMap();paintActions();paintCombat();
  if(s.winner!==null&&!announcedWin){
    announcedWin=true;
    $('winPawn').src=ART[s.winner];
    $('victoryTitle').textContent='Guanya el '+NAMES[s.winner].toLowerCase()+'!';
    $('victoryStats').textContent=E.count(s,s.winner)+' regions dominades · '+s.round+(s.round===1?' ronda':' rondes');
    $('victory').showModal();
  }
}
function addUnits(num) {
  if(!playable() || s.phase!=='reinforce' || a===null) return;
  if(E.deploy(s,a,num) && s.phase!=='reinforce'){if(!canOrigin(a))a=null;b=null;}
  render();
}
$('all').onclick=()=>addUnits(s.pool);
$('clear').onclick=()=>{a=b=null;render();};
$('action').onclick=()=>{
  if (!playable()||a===null) return;
  if(s.phase==='reinforce') return addUnits(1);
  if(!canTarget(a,b)) return;
  if(s.phase==='attack'){
    const result=E.attack(s,a,b);
    if(!result) return;
    if(result.taken) { a=s.winner===null&&canOrigin(b)?b:null;b=null; }
    else if(!canOrigin(a)){a=b=null;}
    render();
  } else if(s.phase==='move'){
    const max=s.board[a].units-1;
    $('moveLabel').textContent=E.names[a]+' → '+E.names[b];
    $('moveNum').max=max;
    $('moveNum').value=max;
    updateMove();
    $('moveDialog').showModal();
  }
};
$('beginMove').onclick=()=>{if(playable()&&E.beginMove(s)){a=b=null;render();}};
$('end').onclick=()=>{if(playable()&&E.end(s)){a=b=null;auto();}};
function updateMove() {
  const num=$('moveNum').valueAsNumber, max=Number($('moveNum').max);
  const valid=Number.isInteger(num)&&num>=1&&num<=max;
  $('moveConfirm').disabled=!valid;
  $('moveMinus').disabled=!(num>1);
  $('movePlus').disabled=!(num<max);
  $('moveRemaining').textContent=valid?'A l’origen hi quedaran '+(max+1-num)+((max+1-num)===1?' tropa.':' tropes.'):'Tria entre 1 i '+max+' tropes.';
}
$('moveNum').oninput=updateMove;
$('moveMinus').onclick=()=>{$('moveNum').stepDown();updateMove();};
$('movePlus').onclick=()=>{$('moveNum').stepUp();updateMove();};
$('moveConfirm').onclick=()=>{
  if(!playable()||!E.move(s,a,b,$('moveNum').valueAsNumber)) return;
  $('moveDialog').close(); a=b=null; render();
};
$('moveCancel').onclick=()=>$('moveDialog').close();

function auto() {
  const id=++token;
  busy=!!(s&&s.winner===null&&s.turn>=s.humans);
  render();
  if(!busy||exitPending||$('setup').open) return;
  function step(){
    if(id!==token||!s||exitPending||$('setup').open) return;
    if(s.winner!==null||s.turn<s.humans){busy=false;render();return;}
    E.ai(s);
    busy=s.winner===null&&s.turn>=s.humans;
    render();
    if(busy) setTimeout(step,390);
  }
  setTimeout(step,390);
}
function setup() {
  const old=load();
  if(busy) token++;
  $('resume').hidden=!old;
  $('resumeDetails').textContent=old?NAMES[old.turn]+' · Ronda '+old.round+' · '+(old.humans===1?'Contra la màquina':'Mateix dispositiu'):'';
  $('cancel').hidden=!s;
  if(!$('setup').open) $('setup').showModal();
}
function newGame(){
  const n=Number(document.querySelector('input[name=num]:checked').value);
  const local=document.querySelector('input[name=mode]:checked').value==='local';
  token++;s=E.create(n,local?n:1);a=b=null;busy=false;announcedWin=false;
  if($('replaceDialog').open) $('replaceDialog').close();
  $('setup').close();
  telemetry('start');
  auto();
}
$('new').onclick=()=>{if(load())$('replaceDialog').showModal();else newGame();};
$('replaceNo').onclick=()=>$('replaceDialog').close();
$('replaceYes').onclick=newGame;
$('resume').onclick=()=>{
  const existing=load(); if(!existing)return;
  s=existing;a=b=null;announcedWin=false;$('setup').close();auto();
};
$('cancel').onclick=()=>$('setup').close();
$('setup').addEventListener('close',()=>{if(busy&&s)auto();});
$('setup').addEventListener('cancel',e=>{if(!s)e.preventDefault();});
$('reset').onclick=setup;
$('rules').onclick=()=>$('ruleDialog').showModal();
$('closeRules').onclick=()=>$('ruleDialog').close();
$('victoryMap').onclick=()=>$('victory').close();
$('victoryNew').onclick=()=>{$('victory').close();setup();};

function applyZoom(){
  const w=MW/zoom,h=MH/zoom;
  const x=Math.max(0,Math.min(MW-w,cx-w/2)),y=Math.max(0,Math.min(MH-h,cy-h/2));
  cx=x+w/2;cy=y+h/2;
  map.setAttribute('viewBox',[x,y,w,h].join(' '));
  map.classList.toggle('zoomed',zoom>1);
  $('zoomout').disabled=$('zoomreset').disabled=zoom<=1;
  $('zoomin').disabled=zoom>=2.4;
}
$('zoomin').onclick=()=>{
  if(zoom===1&&a!==null){cx=regions[a].px;cy=regions[a].py;}
  zoom=Math.min(2.4,zoom+.35);applyZoom();
};
$('zoomout').onclick=()=>{zoom=Math.max(1,zoom-.35);applyZoom();};
$('zoomreset').onclick=()=>{zoom=1;cx=MW/2;cy=MH/2;applyZoom();};
map.addEventListener('pointerdown',e=>{if(zoom>1&&e.button===0)pan={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
map.addEventListener('pointermove',ev=>{
  if(!pan||ev.pointerId!==pan.id)return;
  if(!pan.moved&&Math.hypot(ev.clientX-pan.x,ev.clientY-pan.y)<5)return;
  if(!pan.moved){pan.moved=true;map.setPointerCapture(ev.pointerId);map.classList.add('dragging');}
  const matrix=map.getScreenCTM();
  const scale=matrix?Math.abs(matrix.a):1;
  cx-=(ev.clientX-pan.x)/scale;cy-=(ev.clientY-pan.y)/scale;applyZoom();pan.x=ev.clientX;pan.y=ev.clientY;
});
function stopPan(e){
  if(!pan||e.pointerId!==pan.id)return;
  if(pan.moved)ignoreClickBefore=Date.now()+240;
  pan=null;map.classList.remove('dragging');
}
window.addEventListener('pointerup',stopPan);
window.addEventListener('pointercancel',stopPan);
let mapFrame;
function relayout(){cancelAnimationFrame(mapFrame);mapFrame=requestAnimationFrame(()=>{buildMap();if(s)paintMap();});}
portrait.addEventListener('change',relayout);
compactPortrait.addEventListener('change',relayout);

function requestPortalExit(e){
  try {
    if(parent!==window&&typeof parent.LaTaula?.requestExit==='function'){
      e.preventDefault();parent.LaTaula.requestExit();return;
    }
  } catch {}
  e.preventDefault();
  ownExitState=window.RemenaExitHooks.pause();
  if(!$('ownExit').open) $('ownExit').showModal();
}
document.querySelectorAll('.remena-link').forEach(button=>button.addEventListener('click',requestPortalExit));
let ownExitState=false;
$('ownStay').onclick=()=>$('ownExit').close();
$('ownExit').addEventListener('close',()=>window.RemenaExitHooks.resume(ownExitState));
$('ownLeave').onclick=()=>{window.RemenaExitHooks.cleanup();location.assign($('return').href);};
window.RemenaExitHooks = {
  pause(){const was=busy;exitPending=true;token++;return was;},
  resume(was){exitPending=false;if(was&&s)auto();},
  cleanup(){token++;save();telemetry('abandon');}
};
addGradients();buildMap();setup();
