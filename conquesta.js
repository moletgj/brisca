'use strict';

const E = window.Conquesta, maps = window.ConquestaWorld;
let W=maps.classic;
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#399de4', '#e7a139', '#77b747', '#b86bd0','#d95f51','#20a99f'];
const LIGHT = ['#b2dfff', '#ffe4a0', '#e1ffa8', '#f3ccff','#ffc1b7','#8dffe8'];
const SHADE = ['#195384', '#825115', '#3b651d', '#633780','#7b2936','#195667'];
const NAMES = ['Blau', 'Taronja', 'Verd', 'Lila','Roig','Turquesa'];
const ART = ['cq-blue.webp', 'cq-orange.webp', 'cq-green.webp', 'cq-purple.webp','cq-red.svg','cq-teal.svg'];
const OLD='remena.conquesta.v1', KEY='remena.conquesta.v3';
const icons = { reinforce: 'Reforça', attack: 'Ataca', move: 'Mou tropes', end: 'Torn complet' };
const dots = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const portrait = matchMedia('(orientation:portrait)');
const compactPortrait = matchMedia('(orientation:portrait) and (max-height:590px)');
const map = $('map');
let s = null, a = null, b = null, busy = false, token = 0, exitPending = false, roomUI=null;
const online=()=>!!roomUI?.active, playerName=i=>s?.roomPlayers?.[i]?.alias||NAMES[i];
let noticeTimer, tracking = null, lastShown = null, announcedWin = false;
let MW=W.width,MH=W.height,regions=[],zoom=1,cx=MW/2,cy=MH/2,legacyBoard=null;
const points=new Map(), MAX_ZOOM=4, MIN_ZOOM=1, names=()=>E.namesFor(s), neighbors=i=>E.graphFor(s)[i];
let gesture=null, didGesture=false;
let aiSpeed='normal',aiSkip=false,aiFocus=[],aiMessage='',humanCamera=null;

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
function buildLegacyMap() {
  const vertical = portrait.matches&&!compactPortrait.matches;
  MW = vertical ? 760 : 1200;
  MH = vertical ? 1160 : compactPortrait.matches ? 820 : 680;
  map.classList.toggle('compact-portrait',compactPortrait.matches);
  cx = MW / 2; cy = MH / 2; zoom = 1;
  for (const id of ['water','land','territories','outlines','route']) $(id).replaceChildren();
  map.querySelectorAll('.sea').forEach(rect => {rect.setAttribute('x',-MW*2);rect.setAttribute('y',-MH*2);rect.setAttribute('width',MW*5); rect.setAttribute('height',MH*5)});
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
  regions = names().map((name,i) => {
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
    wireRegion(group,i);
    $('territories').append(group);
    return {i,px,py,path,group,surface,pawn,units};
  });
  applyZoom();
}

function routeKeyboard(event,i,group){
  if(event.key==='Enter'||event.key===' '){event.preventDefault();pick(i);return}
  const heading={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
  if(!heading)return;
  const from=regions[i], choices=E.graphFor(s)[i].map(j=>{
    const to=regions[j],dx=to.px-from.px,dy=to.py-from.py;
    return {to,direction:(heading[0]*dx+heading[1]*dy)/Math.max(1,Math.hypot(dx,dy))};
  }).filter(v=>v.direction>.17).sort((a,b)=>b.direction-a.direction);
  if(!choices.length)return;
  event.preventDefault();
  const target=choices[0].to,v=map.viewBox.baseVal;
  if(zoom>1&&(target.px<v.x+20||target.px>v.x+v.width-20||target.py<v.y+20||target.py>v.y+v.height-20)){
    cx=target.px;cy=target.py;applyZoom();
  }
  target.group.focus();
}
function wireRegion(group,i){
  group.addEventListener('click',ev=>{if(ev.detail===0&&!points.size)pick(i)});
  group.addEventListener('keydown',ev=>routeKeyboard(ev,i,group));
}
function syncBoard(){
  if(legacyBoard===(s?.version===1)&&W===E.mapFor(s))return;
  W=E.mapFor(s);clearGestures();
  buildMap();
}
function buildMap(){
  legacyBoard=s?.version===1;
  map.classList.toggle('world-map',!legacyBoard);
  document.querySelector('.atlas-inlay strong').textContent=W.title.toUpperCase();
  document.querySelector('.atlas-inlay small').textContent=W.id==='estels'?'ALBADA · BRUMA · CORAL · DUNA · ESCUMA · FOC':'AMÈRICA · EUROPA · ÀFRICA · ÀSIA · OCEANIA';
  $('mapwrap').classList.toggle('legacy',legacyBoard);
  $('mapTitle').textContent=legacyBoard?'Mapa clàssic':W.title;
  $('mapSub').textContent=legacyBoard?'PARTIDA DESADA · 24 REGIONS':W.regions.length+' REGIONS · 6 CONTINENTS';
  clearGestures();
  for(const id of ['water','land','seaRoutes','territories','geography','outlines','route'])$(id).replaceChildren();
  if(legacyBoard){
    $('seaTexture').setAttribute('fill','url(#waves)');
    buildLegacyMap();return;
  }
  $('seaTexture').setAttribute('fill','url(#worldWaves)');
  map.classList.remove('compact-portrait');
  MW=W.width;MH=W.height;cx=MW/2;cy=MH/2;zoom=1;
  map.querySelectorAll('.sea').forEach(rect=>{rect.setAttribute('x',-MW*2);rect.setAttribute('y',-MH*2);rect.setAttribute('width',MW*5);rect.setAttribute('height',MH*5)});
  $('water').append(svg('path',{d:W.grid,class:'atlas-grid'}));
  for (const pos of W.seas) $('water').append(svg('text',{x:pos.x,y:pos.y,class:'ocean-label'},pos.name));
  $('water').append(
    svg('use',{href:'#compass',x:78,y:480,color:'#e6c984',class:'atlas-compass'}),
    svg('path',{class:'atlas-frame',d:'M24 96V27h72m1048 0h72v69M24 547v61h72m1048 0h72v-61'})
  );
  $('land').append(svg('path',{d:W.land,class:'continental-halo'}),svg('path',{d:W.land,class:'continental-coast'}));
  for(const lane of W.lanes) $('seaRoutes').append(svg('path',{d:lane.d,class:'sea-lane','data-a':lane.a,'data-b':lane.b}));
  regions=W.regions.map(({id:i,name,abr,x:px,y:py,d:path})=>{
    const group=svg('g',{class:'region world-region',tabindex:0,role:'button','data-i':i,'aria-label':name});
    const surface=svg('path',{d:path,class:'surface',fill:'url(#landColor'+(i%4)+')'});
    const shade=svg('path',{d:path,class:'province-shade'});
    const pawns=svg('g',{class:'map-pin',transform:'translate('+px+' '+py+')'});
    const hit=svg('circle',{class:'pin-hit',r:16});
    const plaque=svg('circle',{class:'pin-base',r:12});
    const pawn=svg('image',{class:'pawn'});
    const units=svg('text',{class:'units',x:0,y:1},'3');
    const [labelX,labelY,anchor]=[0,28,'middle'];
    const label=svg('text',{class:'name',x:labelX,y:labelY,'text-anchor':anchor},name);
    const mini=svg('text',{class:'abbr',x:labelX,y:labelY,'text-anchor':anchor},abr);
    const marker=svg('g',{class:'selection-marker',transform:'translate(12 -11)'});
    const markerIcon=svg('path',{class:'marker-icon',d:''});
    marker.append(svg('circle',{r:6.5,class:'marker-disc'}),markerIcon);
    pawns.append(hit,plaque,units,label,mini,marker);
    group.append(surface,shade);
    // Pins stay above all land, but are still part of the same accessible selection.
    wireRegion(group,i);
    $('territories').append(group);
    const pinGroup=svg('g',{class:'region-pin','aria-hidden':'true','data-i':i});
    pinGroup.append(pawns);$('geography').append(pinGroup);
    return {i,px,py,path,group,surface,pawn,units,pinGroup,pawns,mini,label,markerIcon};
  });
  const lakes=svg('path',{d:W.lakes,class:'atlas-lakes'});
  $('geography').prepend(lakes);
  applyZoom();
}

function load(key=KEY) {
  try {
    const x = JSON.parse(localStorage.getItem(key));
    if (!E.valid(x)||x.roomPlayers) return null;
    if (x.winner!==null && (!Number.isInteger(x.winner)||x.winner<0||x.winner>=x.n)) return null;
    if (x.last && (!Number.isInteger(x.last.a)||!Number.isInteger(x.last.b)||!E.namesFor(x)[x.last.a]||!E.namesFor(x)[x.last.b]||!Array.isArray(x.last.ad)||!Array.isArray(x.last.dd))) x.last=null;
    if (!Array.isArray(x.history)) x.history=[];
    return x;
  } catch { return null; }
}
function save(){
  if(!s||online())return;
  try {localStorage.setItem(s.version===3?KEY:OLD,JSON.stringify(s));$('saveWarning').hidden=true;}
  catch {$('saveWarning').hidden=false;}
}
function telemetry(event) {
  try {
    if (parent===window||parent.location.origin!==location.origin) return;
    const t = parent.RemenaTelemetry;
    if(event==='start'){
      if(tracking) t?.abandon(tracking);
      tracking = t?.start('conquesta',online()?'online':s.humans===1?'solo':'local') || null;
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
function playable() { return !!(s && !busy && !exitPending && !$('occupationDialog').open && !$('battleDialog').open && !s.pendingBattle && !s.pendingOccupation && (online()?roomUI.canAct():s.turn<s.humans) && s.winner===null); }
function canTarget(origin,i) {
  return origin!==null && (s.phase==='attack'?E.legalAttack(s,origin,i):s.phase==='move'?E.legalMove(s,origin,i):false);
}
function canOrigin(i) {
  if(s.board[i]?.owner!==s.turn) return false;
  return s.phase==='reinforce' || neighbors(i).some(j=>canTarget(i,j));
}
function currentDestinations() { return a===null?[]:neighbors(a).filter(i=>canTarget(a,i)); }
function pick(i) {
  if (!playable()) return;
  if (i===a) { a=b=null; render(); return; }
  if (canTarget(a,i)) { b=i===b?null:i; render(); return; }
  if (canOrigin(i)) { a=i; b=null; render(); return; }
  if (s.phase==='end') return;
  const t=s.board[i];
  if(s.phase==='move'&&t.owner!==s.turn){info('Per fortificar, tria una regió teva veïna. No pots moure tropes a una regió enemiga.');return;}
  info(t.owner!==s.turn?(a===null?'Tria primer una regió teva.':'Aquesta regió no és un destí vàlid.'):(t.units<=1?'Cal deixar una tropa a la regió.':'Aquesta regió no té cap destí vàlid.'));
}
function paintMap() {
  const human = playable(), targets = new Set(human?currentDestinations():[]);
  $('outlines').replaceChildren(); $('route').replaceChildren();
  map.classList.toggle('select-attack',s.phase==='attack');
  map.classList.toggle('select-move',s.phase==='move');
  regions.forEach((r,i)=>{
    const t = s.board[i]; const isOrigin=a===i, isDest=b===i, isTarget=targets.has(i), eligible=human&&(canOrigin(i)||isTarget);
    r.surface.setAttribute('fill','url(#landColor'+t.owner+')');
    r.pawn.setAttribute('href',ART[t.owner]);
    if(r.pinGroup){
      r.pinGroup.style.setProperty('--pin-team',COLORS[t.owner]);
      r.pinGroup.style.setProperty('--pin-light',LIGHT[t.owner]);
      r.pinGroup.style.setProperty('--pin-shade',SHADE[t.owner]);
      r.pinGroup.classList.toggle('pin-selected',isOrigin||isDest);
      r.pinGroup.classList.toggle('pin-origin',isOrigin);
      r.pinGroup.classList.toggle('pin-destination',isDest);
      r.pinGroup.classList.toggle('pin-target',isTarget&&!isDest);
      r.markerIcon.setAttribute('d',isOrigin?'M0 -3.2L3.2 0L0 3.2L-3.2 0Z':s.phase==='move'?'M-3.5 0H3.5M.3 -3.2L3.5 0L.3 3.2':'M-3 -3L3 3M3 -3L-3 3');
    }
    r.units.textContent=t.units;
    if(r.pinGroup)r.units.style.fontSize=(t.units>=100?9:t.units>=10?13:16)+'px';
    r.group.classList.toggle('quiet',human&&!eligible);
    r.group.classList.toggle('empty',t.units===1);
    r.group.setAttribute('aria-disabled',String(!eligible));
    r.group.setAttribute('aria-pressed',String(isOrigin||isDest));
    r.group.setAttribute('aria-label',names()[i]+', '+playerName(t.owner)+', '+t.units+(t.units===1?' tropa':' tropes')+(isDest?', destí seleccionat':isOrigin?', origen seleccionat':isTarget?', destí disponible':''));
    if(isTarget&&!isDest) $('outlines').append(svg('path',{d:r.path,class:'target-under'}),svg('path',{d:r.path,class:'target-outline'}));
  });
  for(const line of $('seaRoutes').children){
    const from=Number(line.dataset.a),to=Number(line.dataset.b);
    line.classList.toggle('available',a===from&&targets.has(to)||a===to&&targets.has(from));
    line.classList.toggle('chosen',a===from&&b===to||a===to&&b===from);
  }
  if(busy&&!aiSkip)for(const i of aiFocus){
    if(regions[i])$('outlines').append(svg('path',{d:regions[i].path,class:'ai-outline'}));
  }
  if(a!==null) $('outlines').append(svg('path',{d:regions[a].path,class:'outline-shadow'}),svg('path',{d:regions[a].path,class:'origin-outline'}));
  if(b!==null){
    $('outlines').append(svg('path',{d:regions[b].path,class:'outline-shadow'}),svg('path',{d:regions[b].path,class:'destination-outline'}));
    if(!legacyBoard&&W.lanes.some(l=>l.a===a&&l.b===b||l.a===b&&l.b===a))return;
    const start=regions[a], end=regions[b], dx=end.px-start.px, dy=end.py-start.py, l=Math.hypot(dx,dy)||1;
    const inset=Math.min(.29*l, legacyBoard?51:16), x1=start.px+dx/l*inset, y1=start.py+dy/l*inset, x2=end.px-dx/l*inset, y2=end.py-dy/l*inset;
    const d='M'+x1+' '+y1+'Q'+((x1+x2)/2-dy/l*19)+' '+((y1+y2)/2+dx/l*19)+' '+x2+' '+y2;
    $('route').append(svg('path',{d,class:'route-under'}),svg('path',{d,class:'route-line'}));
  }
}
function paintPlayers() {
  const leader=s.winner===null?s.turn:s.winner;
  document.documentElement.style.setProperty('--accent',LIGHT[leader]);
  $('turn').hidden=false;
  $('turnLabel').textContent=(s.winner===null?'Torn ':'Guanya ')+playerName(leader);
  $('round').textContent='· R'+s.round;
  $('round').setAttribute('aria-label','Ronda '+s.round);
  const controlled=E.count(s,leader);
  document.querySelectorAll('.goal').forEach(el=>el.textContent=E.goal(s));
  $('bonus').hidden=s.version!==3;
  $('missionCount').textContent=controlled+'/'+E.goal(s);
  $('missionFill').style.width=Math.min(100,controlled/E.goal(s)*100)+'%';
  $('players').replaceChildren(...Array.from({length:s.n},(_,i)=>{
    const count=E.count(s,i), troopCount=E.troops(s,i);
    const peer=online()?roomUI.room?.peers?.find(x=>x.slot===s.roomPlayers[i].slot):null;
    const card=el('div','player'+(i===leader?' current':'')+(count===0?' eliminated':'')+(online()&&peer?.slot===roomUI.room.slot?' room-me':'')+(online()&&i<s.humans&&!peer?.online?' room-offline':''));
    card.style.setProperty('--team',LIGHT[i]);
    card.setAttribute('aria-label',playerName(i)+': '+count+' de '+E.goal(s)+' regions, '+troopCount+' tropes'+(i>=s.humans?', màquina':peer&&!peer.online?', desconnectat':peer?.slot===roomUI?.room?.slot&&online()?', tu':''));
    const img=el('img','player-pawn');img.src=ART[i];img.alt='';
    const name=el('strong',null,playerName(i));name.title=playerName(i);if(i>=s.humans&&!online())name.append(el('i',null,'IA'));else if(online()&&peer?.slot===roomUI.room.slot)name.append(el('i',null,'TU'));
    const stats=el('small');stats.append(el('b',null,count+'/'+E.goal(s)),document.createTextNode(' · ♟ '+troopCount));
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
  $('phaseTitle').textContent=won?'Conquesta completa':!human?(online()?'Torn de '+playerName(s.turn):'Juga el '+playerName(s.turn).toLowerCase()):icons[phase];
  const preview=human&&attack&&a!==null&&b!==null;
  const previewLabel=$('combatPreview');
  previewLabel.hidden=!preview;
  if(preview){
    const atac=Math.min(3,s.board[a].units-1), defensa=Math.min(2,s.board[b].units);
    previewLabel.textContent='⚄ Fins a '+atac+' '+(atac===1?'dau':'daus')+' contra '+defensa+' · Empats: defensa';
  }
  $('pool').hidden=!reinforce || won;
  $('pool').textContent=s.pool+' '+(s.pool===1?'tropa':'tropes');
  $('aiControls').hidden=!busy||won;
  $('aiSkip').disabled=aiSkip;
  const help = won?(online()?playerName(s.winner):'El '+playerName(s.winner).toLowerCase())+' domina el mapa.':!human?(online()?roomUI.status():aiSkip?'Resolent els torns rivals…':aiMessage||'La màquina està jugant.'):
    reinforce?(a===null?'Toca una regió teva per posar-hi tropes.':'Afegeix una tropa o posa-hi tots els reforços.'):
    attack?(b!==null?'Llança els daus per atacar '+names()[b]+'.':a!==null?'◆ Origen daurat. Toca un rival amb × coral.':hasAttack?'Tria una regió teva amb frontera rival.':'Cap atac disponible. Mou tropes o acaba.'):
    move?(b!==null?'Tria quantes tropes vols traslladar.':a!==null?'◆ Origen daurat. Toca un aliat amb → verd.':'Tria una regió teva per moure tropes.'):
    'La reagrupació ja està feta. Passa el torn al següent jugador.';
  if($('maphelp').textContent!==help) $('maphelp').textContent=help;
  $('selection').hidden=a===null||won;
  $('selection').dataset.phase=phase;
  $('originName').textContent=a===null?'':names()[a]+' · '+s.board[a].units;
  $('targetName').textContent=b===null?'':names()[b]+' · '+s.board[b].units;
  $('targetName').hidden=$('selectionArrow').hidden=b===null;
  $('all').hidden=!human||!reinforce||a===null||s.pool<2;
  $('all').textContent='Posa-n\'hi '+s.pool;
  const ready=human&&a!==null&&(reinforce||b!==null);
  $('action').hidden=won||end||!ready;
  $('action').disabled=!ready;
  $('action').textContent=reinforce?(a===null?'Tria una regió':'Afegeix 1 tropa'):attack?(b===null?'Tria un objectiu':'⚄ Llança els daus'):move?(b===null?'Tria un destí':'⇄ Mou tropes'):'Continua';
  $('beginMove').hidden=!human||!attack;
  $('beginMove').textContent='Fortifica';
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
  $('combatTitle').textContent=f.taken?'Conquerida: '+names()[f.b]:names()[f.a]+' → '+names()[f.b];
  $('combatLoss').textContent='Baixes: atac −'+f.al+' · defensa −'+f.dl;
  $('dice').replaceChildren(el('span','dice-axis','Atac / Defensa'),...compareDice(f));
  requestAnimationFrame(()=>$('combat').classList.add('fresh'));
}
function compareDice(f){
  const ad=[...f.ad].sort((a,b)=>b-a),dd=[...f.dd].sort((a,b)=>b-a);
  const pairs=[];
  for(let i=0;i<Math.max(ad.length,dd.length);i++){
    const av=ad[i],dv=dd[i],pair=el('div','dice-pair');
    const compared=av!==undefined&&dv!==undefined,attackWins=compared&&av>dv;
    pair.setAttribute('aria-label',compared?'Atac '+av+' contra defensa '+dv+'. '+(attackWins?'Guanya l’atac; perd una tropa la defensa.':'Guanya la defensa; perd una tropa l’atac.'+(av===dv?' Empat.':'')):'Dau d’atac '+av+' no comparat.');
    const at=av===undefined?el('span','empty-die','—'):makeDie(av,false);
    const df=dv===undefined?el('span','empty-die','—'):makeDie(dv,true);
    if(compared)(attackWins?at:df).classList.add('dice-win');
    pair.append(at,el('span','dice-comparison',!compared?'·':attackWins?'>':av===dv?'=':'<'),df);
    pairs.push(pair);
  }
  return pairs;
}
function render() {
  if(!s) return;
  if(s.winner!==null&&!s.pendingBattle&&!s.pendingOccupation&&!s.doneTelemetry) {s.doneTelemetry=true;telemetry('finish');}
  syncBoard();save();paintPlayers();paintMap();paintActions();paintCombat();
  if(s.winner!==null&&!announcedWin&&!s.pendingBattle&&!s.pendingOccupation&&!$('battleDialog').open&&!$('occupationDialog').open){
    announcedWin=true;
    $('winPawn').src=ART[s.winner];
    $('victoryTitle').textContent=online()?'Guanya '+playerName(s.winner)+'!':'Guanya el '+playerName(s.winner).toLowerCase()+'!';
    $('victoryNew').textContent=online()?'Sala i revenja':'Nova partida';
    $('victoryStats').textContent=E.count(s,s.winner)+' regions dominades · '+s.round+(s.round===1?' ronda':' rondes');
    $('victory').showModal();
  }
}
function addUnits(num) {
  if(!playable() || s.phase!=='reinforce' || a===null) return;
  if(online()){roomUI.act('deploy',{at:a,num});return;}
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
    const available=s.board[a].units-1;
    $('attackNum').max=available;$('attackNum').value=Math.min(3,available);
    allAttack=false;
    $('attackLabel').textContent=names()[a]+' ('+s.board[a].units+') → '+names()[b]+' ('+s.board[b].units+')';
    updateAttack();$('attackDialog').showModal();warmBattle3D();
  } else if(s.phase==='move'){
    const max=s.board[a].units-1;
    $('moveLabel').textContent=names()[a]+' → '+names()[b];
    $('moveNum').max=max;
    $('moveNum').value=max;
    updateMove();
    $('moveDialog').showModal();
  }
};
$('beginMove').onclick=()=>{if(online()){if(playable())roomUI.act('beginMove');return;}if(playable()&&E.beginMove(s)){a=b=null;render();}};
$('end').onclick=()=>{if(online()){if(playable())roomUI.act('end');return;}if(playable()&&E.end(s)){a=b=null;auto();}};
let allAttack=false;
function updateAttack(){
  const n=$('attackNum').valueAsNumber,max=Number($('attackNum').max);
  const valid=Number.isInteger(n)&&n>=1&&n<=max;
  $('attackConfirm').disabled=!valid;
  $('attackMinus').disabled=!(n>1);
  $('attackPlus').disabled=!(n<max);
  $('attackAll').textContent='Totes ('+max+')';
  $('attackAll').setAttribute('aria-pressed',String(allAttack));
  $('attackPlan').textContent=valid?'Compromets '+n+(n===1?' tropa':' tropes')+'. Fins a 3 daus per tirada; després decideixes si continues o pares. Sempre en queda almenys una a l’origen.':'Tria entre 1 i '+max+' tropes.';
}
$('attackNum').oninput=()=>{allAttack=false;updateAttack();};
$('attackMinus').onclick=()=>{$('attackNum').stepDown();allAttack=false;updateAttack();};
$('attackPlus').onclick=()=>{$('attackNum').stepUp();allAttack=false;updateAttack();};
$('attackAll').onclick=()=>{$('attackNum').value=$('attackNum').max;allAttack=true;updateAttack();};
$('attackCancel').onclick=()=>$('attackDialog').close();
$('attackConfirm').onclick=()=>{
  const n=$('attackNum').valueAsNumber,from=a,to=b;
  if(!playable()||!canTarget(from,to)||!Number.isInteger(n)||n<1||n>=s.board[from].units)return;
  $('attackDialog').close();
  if(online()){roomUI.act('attack',{from,to,num:n});return;}
  const p=battlePlayback={game:s,from,to,turn:s.turn,committed:n,left:n,lossA:0,lossD:0,number:0,result:null,rolling:false,timer:null,stopVisual:null};
  $('battleHeading').textContent='Combat a la frontera';
  $('battleSummary').textContent=names()[from]+' → '+names()[to];
  battleLosses(0,0);
  $('battleDialog').showModal();
  rollBattle(p);
};
let battlePlayback=null;
const reducedBattleMotion=matchMedia('(prefers-reduced-motion: reduce)');
let battle3D=null,battle3DLoading=null;
function warmBattle3D(){
  if(reducedBattleMotion.matches||battle3D||battle3DLoading)return;
  battle3DLoading=import('./conquesta-dice3d.js?v=75').then(m=>battle3D=m).catch(()=>null);
}
function battleLosses(al,dl){
  $('battleLosses').replaceChildren(
    el('strong','loss-attacker','Atac −'+al+(al===1?' tropa':' tropes')),
    el('strong','loss-defender','Defensa −'+dl+(dl===1?' tropa':' tropes'))
  );
}
function drawBattleDuel(p,settled){
  const f=p.result,ad=[...f.ad].sort((a,b)=>b-a),dd=[...f.dd].sort((a,b)=>b-a);
  const attackRow=[el('b','roll-side','Atac')],defenceRow=[el('b','roll-side','Defensa')],compareRow=[el('span','roll-side','')];
  for(let i=0;i<3;i++){
    const av=ad[i],dv=dd[i],paired=av!==undefined&&dv!==undefined;
    const at=av===undefined?el('span','empty-die','—'):makeDie(settled?av:1+(p.number+i*2)%6,false);
    const df=dv===undefined?el('span','empty-die','—'):makeDie(settled?dv:1+(p.number+i*3+2)%6,true);
    if(!settled){
      for(const [j,d] of [at,df].entries())if(d.classList.contains('die')){
        d.classList.add('rolling-die');d.style.animationDelay=(i*35+j*26)+'ms';
        d.dataset.face=String(j===0?av:dv);
        d.setAttribute('aria-label','Dau rodant');
      }
    }
    if(settled&&paired){
      const win=av>dv?at:df;
      win.classList.add('dice-win');
      win.setAttribute('aria-label',win.getAttribute('aria-label')+' · Guanyador'+(av===dv?' (empat)':''));
    }
    attackRow.push(at);defenceRow.push(df);
    const sign=el('span','dice-comparison',settled?(paired?(av>dv?'✓ Atac':av===dv?'✓ Def. =':'✓ Def.'):'·'):'');
    if(settled&&paired){sign.classList.add('pair-result');sign.setAttribute('aria-label',av>dv?'Guanya l’atac':'Guanya la defensa'+(av===dv?' per empat':''));}
    compareRow.push(sign);
  }
  $('battleRollGrid').replaceChildren(...attackRow,...compareRow,...defenceRow);
  $('battleStage').classList.toggle('is-rolling',!settled);
  $('battleStage').classList.toggle('is-settled',settled);
  $('battleProgress').textContent='Tirada '+p.number;
  $('battleStatus').textContent=settled?'Daus comparats':'Llançant els daus…';
  $('battleRoundLoss').textContent=settled?'Aquesta tirada: atac −'+f.al+' · defensa −'+f.dl:'';
}
function currentBattle(p){return battlePlayback===p&&p.game===s&&$('battleDialog').open;}
function canReroll(p){
  return currentBattle(p)&&!p.rolling&&p.result&&!p.result.taken&&p.left>0&&s.turn===p.turn&&E.legalAttack(s,p.from,p.to);
}
function storeBattle(p){
  // Persist the committed round before it is revealed. A reload resumes the decision, never rerolls.
  s.pendingBattle={from:p.from,to:p.to,turn:p.turn,committed:p.committed,left:p.left,lossA:p.lossA,lossD:p.lossD,number:p.number};
}
function battleButtons(rolling,repeat=false){
  $('battleSkip').hidden=!rolling;
  $('battleStop').hidden=rolling||!repeat;
  $('battleReroll').hidden=rolling||!repeat;
  $('battleContinue').hidden=rolling||repeat;
}
function stopBattleVisual(p){
  clearTimeout(p.timer);p.timer=null;
  if(p.stopVisual){p.stopVisual();p.stopVisual=null;}
}
function revealBattle(p){
  if(!currentBattle(p)||!p.rolling)return;
  stopBattleVisual(p);p.rolling=false;
  drawBattleDuel(p,true);
  battleLosses(p.lossA,p.lossD);
  const repeat=canReroll(p);
  $('battleHeading').textContent=p.result.taken?'Regió conquerida!':repeat?'Decideix el següent pas':'Resultat de l’atac';
  $('battleStatus').textContent=repeat?'Tria si continues':'Combat complet';
  $('battleRemaining').textContent=p.result.taken?'Has conquerit '+names()[p.to]+'.':repeat
    ?p.left+(p.left===1?' tropa compromesa disponible':' tropes compromeses disponibles')+' · Fins a '+Math.min(3,p.left,s.board[p.from].units-1)+' daus a la propera tirada.'
    :p.left===0?'Has esgotat les tropes compromeses.':'No hi ha cap altra tirada possible.';
  battleButtons(false,repeat);
  $('battleContinue').textContent=p.result.taken?'Distribueix les tropes':'Continua';
  // Focus the result rather than the next action: Enter must not accidentally reroll.
  $('battleStatus').setAttribute('tabindex','-1');$('battleStatus').focus({preventScroll:true});
}
function rollBattle(p){
  if(!currentBattle(p)||p.rolling||s.turn!==p.turn||!E.legalAttack(s,p.from,p.to)||p.left<1)return;
  p.rolling=true;
  const result=E.attack(s,p.from,p.to,Math.random,Math.min(p.left,s.board[p.from].units-1));
  if(!result){p.rolling=false;$('battleDialog').close();return;}
  p.result=result;p.number++;p.lossA+=result.al;p.lossD+=result.dl;p.left-=result.al;
  if(result.taken){a=s.winner===null&&canOrigin(p.to)?p.to:null;b=null;}
  else if(!canOrigin(p.from)){a=b=null;}
  storeBattle(p);render();
  $('battleHeading').textContent='Combat a la frontera';$('battleRemaining').textContent='Espera el resultat d’aquesta tirada.';
  battleButtons(true);
  drawBattleDuel(p,false);
  const duration=reducedBattleMotion.matches?0:1050,started=performance.now();
  if(duration){
    warmBattle3D();
    const launch=()=>{
      if(currentBattle(p)&&p.rolling&&performance.now()-started<350&&battle3D){
        p.stopVisual=battle3D.play($('battleRollGrid'),started,duration);
      }
    };
    if(battle3D)launch();else battle3DLoading?.then(launch);
  }
  p.timer=setTimeout(()=>revealBattle(p),duration);
}
function restoreBattle(){
  const q=s?.pendingBattle, f=s?.last;
  if(!q)return;
  const ints=['from','to','turn','committed','left','lossA','lossD','number'];
  if(!f||!ints.every(k=>Number.isSafeInteger(q[k]))||q.from!==f.a||q.to!==f.b||q.turn!==s.turn||q.committed<1||q.left<0||q.lossA<0||q.lossD<0||q.left!==q.committed-q.lossA||q.number<1||!s.board[q.from]||!s.board[q.to]||!['attack','won'].includes(s.phase)||s.turn>=s.humans){
    delete s.pendingBattle;return;
  }
  const p=battlePlayback={...q,game:s,result:f,rolling:true,timer:null,stopVisual:null};
  if(f.taken){a=s.winner===null&&canOrigin(q.to)?q.to:null;b=null;}
  else if(canOrigin(q.from)){a=q.from;b=canTarget(a,q.to)?q.to:null;}
  $('battleSummary').textContent=names()[q.from]+' → '+names()[q.to];
  $('battleDialog').showModal();revealBattle(p);
}
$('battleSkip').onclick=()=>{if(battlePlayback)revealBattle(battlePlayback);};
$('battleReroll').onclick=()=>{const p=battlePlayback;if(p&&canReroll(p)){if(online())roomUI.act('reroll');else rollBattle(p);}};
$('battleStop').onclick=()=>{const p=battlePlayback;if(p&&canReroll(p)){if(online())roomUI.act('dismissBattle');else $('battleDialog').close();}};
$('battleContinue').onclick=()=>{const p=battlePlayback;if(p&&!p.rolling&&!canReroll(p)){if(online())roomUI.act('dismissBattle');else $('battleDialog').close();}};
$('battleDialog').addEventListener('cancel',e=>{
  if(online()){e.preventDefault();if(battlePlayback?.rolling)revealBattle(battlePlayback);return;}
  if(battlePlayback?.rolling){e.preventDefault();revealBattle(battlePlayback);}
});
$('battleDialog').addEventListener('close',()=>{
  if(online())return;
  const completed=battlePlayback;
  if(completed){stopBattleVisual(completed);if(completed.game===s){delete s.pendingBattle;save();}}
  battlePlayback=null;
  if(completed?.result?.taken&&openOccupation(completed.from,completed.to))return;
  if(s)render();
});
let occupation=null;
function openOccupation(from,to){
  // The engine has already placed its legal minimum and saved the conquest.
  // This adjustment is optional redistribution, not a second move or attack.
  if(!s||s.turn>=s.humans||!s.last?.taken||s.last.a!==from||s.last.b!==to)return false;
  const x=s.board[from],y=s.board[to];
  if(!x||!y||x.owner!==s.turn||y.owner!==s.turn||x.units<1||y.units<1)return false;
  const min=y.units,total=x.units+y.units,max=total-1;
  occupation={from,to,min,max,total,source:x,target:y};
  $('occupationLabel').textContent=names()[from]+' → '+names()[to];
  $('occupationOrigin').textContent=names()[from];$('occupationTarget').textContent=names()[to];
  const input=$('occupationNum');
  input.min=min;input.max=max;input.value=min;
  $('occupationMin').textContent='Mínim ('+min+')';
  $('occupationAll').textContent='Totes disponibles ('+max+')';
  updateOccupation();$('occupationDialog').showModal();return true;
}
function updateOccupation(){
  if(!occupation)return;
  const {min,max,total}=occupation,n=$('occupationNum').valueAsNumber;
  const valid=Number.isInteger(n)&&n>=min&&n<=max;
  $('occupationConfirm').disabled=!valid||(online()&&!roomUI.canAct());
  $('occupationMinus').disabled=!(n>min);
  $('occupationPlus').disabled=!(n<max);
  $('occupationMin').setAttribute('aria-pressed',String(valid&&n===min));
  $('occupationAll').setAttribute('aria-pressed',String(valid&&n===max));
  $('occupationOriginCount').textContent=valid?total-n:'—';
  $('occupationTargetCount').textContent=valid?n:'—';
  $('occupationHint').textContent=min===max?'No pots moure més tropes: a l’origen n’hi ha de quedar una.':'Tria entre '+min+' i '+max+' tropes. A l’origen n’hi ha de quedar almenys una.';
}
$('occupationNum').oninput=updateOccupation;
$('occupationMinus').onclick=()=>{$('occupationNum').stepDown();updateOccupation();};
$('occupationPlus').onclick=()=>{$('occupationNum').stepUp();updateOccupation();};
$('occupationMin').onclick=()=>{if(occupation){$('occupationNum').value=occupation.min;updateOccupation();}};
$('occupationAll').onclick=()=>{if(occupation){$('occupationNum').value=occupation.max;updateOccupation();}};
$('occupationConfirm').onclick=()=>{
  const plan=occupation,n=$('occupationNum').valueAsNumber;
  if(!plan||!Number.isInteger(n)||n<plan.min||n>plan.max)return;
  if(online()){roomUI.act('occupy',{num:n});return;}
  const {from,to,total,source,target}=plan;
  if(s.board[from]===source&&s.board[to]===target&&source.owner===s.turn&&target.owner===s.turn&&source.units+target.units===total&&s.last?.taken&&s.last.a===from&&s.last.b===to){
    source.units=total-n;target.units=n;
  }
  occupation=null;$('occupationDialog').close();
  a=s.winner===null&&canOrigin(to)?to:null;b=null;
  render();
};
$('occupationDialog').addEventListener('cancel',e=>e.preventDefault());
$('occupationDialog').addEventListener('close',()=>{
  // Reload/exit retains the engine's already-saved minimum garrison.
  if(online())return;
  if(occupation){occupation=null;render();}
});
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
  if(online()){if(playable()&&roomUI.act('move',{from:a,to:b,num:$('moveNum').valueAsNumber}))$('moveDialog').close();return;}
  if(!playable()||!E.move(s,a,b,$('moveNum').valueAsNumber)) return;
  $('moveDialog').close(); a=b=null; render();
};
$('moveCancel').onclick=()=>$('moveDialog').close();

function auto() {
  if(online()){busy=false;render();return;}
  const id=++token;
  busy=!!(s&&s.winner===null&&s.turn>=s.humans);
  render();
  if(!busy||exitPending||$('setup').open) return;
  if(!humanCamera){
    humanCamera={cx,cy,zoom};
    resetCamera();
  }
  function delay(){return aiSkip?0:{slow:1100,normal:650,fast:180}[aiSpeed];}
  function step(){
    if(id!==token||!s||exitPending||$('setup').open) return;
    if(s.winner!==null||s.turn<s.humans){busy=false;aiSkip=false;aiFocus=[];aiMessage='';render();return;}
    if(aiSkip){
      for(let n=0;n<20&&s.winner===null&&s.turn>=s.humans;n++)E.ai(s);
    }else{
      const before=s.board.map(x=>({...x})),phase=s.phase,player=playerName(s.turn);
      const result=E.ai(s);
      aiFocus=s.board.map((r,i)=>r.owner!==before[i].owner||r.units!==before[i].units?i:-1).filter(i=>i>=0);
      if(phase==='attack'&&result&&typeof result==='object'){
        aiFocus=[result.a,result.b];
        aiMessage=player+' ataca '+names()[result.b]+(result.taken?' i la conquereix.':'.');
      }else if(phase==='reinforce'&&aiFocus.length){
        aiMessage=player+' reforça '+names()[aiFocus[0]]+' amb '+(s.board[aiFocus[0]].units-before[aiFocus[0]].units)+' tropes.';
      }else if(phase==='move'&&aiFocus.length){
        const to=aiFocus.find(i=>s.board[i].units>before[i].units);
        aiMessage=to===undefined?player+' reagrupa les tropes.':player+' mou tropes a '+names()[to]+'.';
      }else aiMessage=player+' continua el torn.';
    }
    busy=s.winner===null&&s.turn>=s.humans;
    if(!busy){
      aiSkip=false;aiFocus=[];aiMessage='';
      if(humanCamera){({cx,cy,zoom}=humanCamera);humanCamera=null;applyZoom();}
    }
    render();
    if(busy)setTimeout(step,delay());
  }
  setTimeout(step,delay());
}
for(const button of document.querySelectorAll('[data-speed]'))button.addEventListener('click',()=>{
  aiSpeed=button.dataset.speed;aiSkip=false;
  for(const b of document.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(b===button));
  if(busy)auto();
});
$('aiSkip').onclick=()=>{if(busy){aiSkip=true;auto();}};
function setup() {
  const old=load()||load(OLD);
  $('archive').hidden=!(load()&&load(OLD));
  if(busy) token++;
  $('resume').hidden=!old;
  $('resumeDetails').textContent=old?NAMES[old.turn]+' · Ronda '+old.round+' · '+(old.humans===1?'En solitari':'Mateix dispositiu')+' · '+(old.version===1?'Mapa clàssic':E.mapFor(old).title):'';
  $('cancel').hidden=!s;
  if(!$('setup').open) $('setup').showModal();
}
function newGame(){
  const n=Number(document.querySelector('input[name=num]:checked').value);
  const local=document.querySelector('input[name=mode]:checked').value==='local';
  token++;humanCamera=null;aiFocus=[];aiMessage='';aiSkip=false;s=E.create(n,local?n:1,Math.random,$('atlas').value);a=b=null;busy=false;announcedWin=false;
  if($('replaceDialog').open) $('replaceDialog').close();
  $('setup').close();
  telemetry('start');
  auto();
}
$('new').onclick=()=>{if(load())$('replaceDialog').showModal();else newGame();};
$('replaceNo').onclick=()=>$('replaceDialog').close();
$('replaceYes').onclick=newGame;
$('resume').onclick=()=>resume(load()||load(OLD));
$('archive').onclick=()=>resume(load(OLD));
function resume(existing){ if(!existing)return;
  humanCamera=null;aiFocus=[];aiMessage='';aiSkip=false;s=existing;a=b=null;announcedWin=false;$('setup').close();restoreBattle();auto();
};
$('cancel').onclick=()=>$('setup').close();
$('setup').addEventListener('close',()=>{if(busy&&s)auto();});
$('setup').addEventListener('cancel',e=>{if(!s)e.preventDefault();});
let menuPause=false,menuTransition=false,rulePause=null;
$('gameMenu').onclick=()=>{
  if($('menuDialog').open)return;
  menuPause=window.RemenaExitHooks.pause();menuTransition=false;
  $('menuDialog').showModal();
};
$('menuContinue').onclick=()=>$('menuDialog').close();
$('menuDialog').addEventListener('close',()=>{
  if(!menuTransition)window.RemenaExitHooks.resume(menuPause);
  menuTransition=false;
});
$('menuRules').onclick=()=>{
  menuTransition=true;rulePause=menuPause;$('menuDialog').close();$('ruleDialog').showModal();
};
$('ruleDialog').addEventListener('close',()=>{
  if(rulePause!==null){window.RemenaExitHooks.resume(rulePause);rulePause=null;}
});
$('menuZoom').onclick=()=>{resetCamera();$('menuDialog').close();};
$('menuFull').onclick=()=>window.LaTaula?.toggleFullscreen();
$('menuSetup').onclick=()=>{
  menuTransition=true;exitPending=false;save();$('menuDialog').close();if(online())roomUI.open();else setup();
};
$('menuPortal').addEventListener('click',()=>{
  menuTransition=true;$('menuDialog').close();window.RemenaExitHooks.resume(menuPause);
});

$('closeRules').onclick=()=>$('ruleDialog').close();
$('victoryMap').onclick=()=>$('victory').close();
$('victoryNew').onclick=()=>{$('victory').close();if(online())roomUI.open();else setup();};

const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
function viewSize(z=zoom){
  const sw=map.clientWidth||MW, sh=map.clientHeight||MH;
  const scale=Math.min(sw/MW,sh/MH)*z;
  return {w:sw/scale,h:sh/scale,scale};
}
function applyZoom(){
  const {w,h,scale}=viewSize();
  cx=w>=MW?MW/2:limit(cx,w/2,MW-w/2);
  cy=h>=MH?MH/2:limit(cy,h/2,MH-h/2);
  map.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));
  map.classList.toggle('zoomed',zoom>1.003);
  if(!legacyBoard){
    const k=Math.min(1.78,Math.max(.36,Math.min(22,Math.max(13,scale*23))/(24*scale)));
    const occupied=regions.map(r=>[r.px-14*k,r.py-14*k,r.px+14*k,r.py+14*k]);
    for(const r of regions){
      r.pawns.setAttribute('transform','translate('+r.px+' '+r.py+') scale('+k+')');
      r.label.style.display=r.mini.style.display='none';
      if(scale<.52)continue;
      for(const text of (scale>=.85?[r.label,r.mini]:[r.mini])){
        text.style.display='block';
        const w=text.getComputedTextLength()*k/2+3*k;
        const rect=[r.px-w,r.py+16*k,r.px+w,r.py+34*k];
        if(rect[0]>0&&rect[2]<MW&&rect[3]<MH&&!occupied.some(q=>q[0]<rect[2]&&q[2]>rect[0]&&q[1]<rect[3]&&q[3]>rect[1])){
          occupied.push(rect);break;
        }
        text.style.display='none';
      }
    }
  }
  $('mapwrap').classList.toggle('is-zoomed',zoom>1.003);
  const guidance=zoom>1.003?'Arrossega per navegar':'Pessiga per ampliar';
  if($('gestureText').textContent!==guidance)$('gestureText').textContent=guidance;
  map.classList.toggle('show-oceans',scale>=.32&&scale<.52);
  $('zoomReadout').textContent=Math.round(zoom*100)+'%';
  $('zoomout').disabled=$('zoomreset').disabled=zoom<=MIN_ZOOM+.003;
  $('zoomin').disabled=zoom>=MAX_ZOOM-.003;
}
function worldAt(clientX,clientY){
  const ctm=map.getScreenCTM();
  if(!ctm)return {x:cx,y:cy};
  return new DOMPoint(clientX,clientY).matrixTransform(ctm.inverse());
}
function focusAt(anchor,x,y,z){
  zoom=limit(z,MIN_ZOOM,MAX_ZOOM);
  const r=map.getBoundingClientRect(),{w,h}=viewSize();
  cx=anchor.x+(.5-(x-r.left)/Math.max(1,r.width))*w;
  cy=anchor.y+(.5-(y-r.top)/Math.max(1,r.height))*h;
  applyZoom();
}
function resetCamera(){
  zoom=1;cx=MW/2;cy=MH/2;applyZoom();
}
$('zoomin').onclick=()=>{
  if(zoom===1&&a!==null){cx=regions[a].px;cy=regions[a].py;}
  zoom=limit(zoom*1.35,MIN_ZOOM,MAX_ZOOM);applyZoom();
};
$('zoomout').onclick=()=>{zoom=limit(zoom/1.35,MIN_ZOOM,MAX_ZOOM);applyZoom();};
$('zoomreset').onclick=resetCamera;
map.addEventListener('wheel',e=>{
  if(points.size)return;
  const factor=Math.exp(-e.deltaY*(e.deltaMode===1?.037:e.deltaMode===2?.71:.002));
  if(!Number.isFinite(factor)||factor===1)return;
  e.preventDefault();
  focusAt(worldAt(e.clientX,e.clientY),e.clientX,e.clientY,zoom*factor);
},{passive:false});
function samplePair(){
  const [u,v]=points.values();
  return {x:(u.x+v.x)/2,y:(u.y+v.y)/2,d:Math.max(8,Math.hypot(u.x-v.x,u.y-v.y))};
}
function beginGesture(){
  if(points.size>1){
    const p=samplePair();
    gesture={kind:'pinch',z:zoom,d:p.d,anchor:worldAt(p.x,p.y)};
    didGesture=true;
    map.classList.add('dragging');
  }else if(points.size===1){
    const p=points.values().next().value;
    gesture={kind:'pan',x:p.x,y:p.y,anchor:worldAt(p.x,p.y)};
  }else gesture=null;
}
function clearGestures(){
  for(const id of points.keys()) if(map.hasPointerCapture(id)) map.releasePointerCapture(id);
  points.clear();gesture=null;didGesture=false;map.classList.remove('dragging');
}
map.addEventListener('pointerdown',e=>{
  if(e.button!==0||points.size>=2)return;
  if(!points.size)didGesture=false;
  const region=e.target.closest?.('[data-i]');
  let i=region?Number(region.dataset.i):null;
  if(!legacyBoard&&(i===null||region.classList.contains('region-pin'))){
    const p=worldAt(e.clientX,e.clientY);
    let best=12/viewSize().scale;
    for(const r of regions){
      const d=Math.hypot(r.px-p.x,r.py-p.y);
      if(d<best){best=d;i=r.i;}
    }
  }
  points.set(e.pointerId,{x:e.clientX,y:e.clientY,i});
  try {map.setPointerCapture(e.pointerId);} catch {}
  beginGesture();
});
map.addEventListener('pointermove',e=>{
  const active=points.get(e.pointerId);
  if(!active||!gesture)return;
  active.x=e.clientX;active.y=e.clientY;
  if(gesture.kind==='pinch'){
    const p=samplePair();
    focusAt(gesture.anchor,p.x,p.y,gesture.z*p.d/gesture.d);
  }else{
    if(!didGesture&&Math.hypot(active.x-gesture.x,active.y-gesture.y)<7)return;
    didGesture=true;
    map.classList.add('dragging');
    focusAt(gesture.anchor,active.x,active.y,zoom);
  }
});
function stopGesture(e){
  const p=points.get(e.pointerId);if(!p)return;
  const inside=map.getBoundingClientRect();
  const tap=e.type==='pointerup'&&points.size===1&&!didGesture&&p.i!==null
    && e.clientX>=inside.left&&e.clientX<=inside.right&&e.clientY>=inside.top&&e.clientY<=inside.bottom;
  points.delete(e.pointerId);
  if(points.size){
    didGesture=true;beginGesture(); // Keep panning naturally after lifting one of two fingers.
  }else{
    didGesture=false;gesture=null;map.classList.remove('dragging');
    if(tap)pick(p.i);
  }
}
map.addEventListener('pointerup',stopGesture);
map.addEventListener('pointercancel',stopGesture);
map.addEventListener('lostpointercapture',stopGesture);
let mapFrame;
function relayout(){
  cancelAnimationFrame(mapFrame);
  mapFrame=requestAnimationFrame(()=>{
    if(legacyBoard){buildMap();if(s)paintMap();}
    else applyZoom();
  });
}
if('ResizeObserver' in window)new ResizeObserver(applyZoom).observe(map);
else window.addEventListener('resize',applyZoom);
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
  cleanup(){token++;save();roomUI?.cleanup();telemetry('abandon');}
};
$('setupGrid').setAttribute('d',W.grid);
$('setupLand').setAttribute('d',W.land);
addGradients();buildMap();

document.querySelectorAll('.expand').forEach(btn=>btn.onclick=()=>window.LaTaula.toggleFullscreen());
window.LaTaula?.syncFullscreen();
$('atlas').onchange=()=>{
 const next=maps[$('atlas').value];
 $('setupLand').setAttribute('d',next.land);
 $('previewGoal').textContent=next.goal+' de les '+next.regions.length+' regions';
};

// The picker previews the very same geometry used by all playable maps.
for(const [id,key] of [['miniClassic','classic'],['miniTerra','terra'],['miniEstels','estels']]){
 const mini=$(id), world=maps[key], colors=['#f5c35f','#67c862','#643aa2','#f39455','#eeda8b','#63bce9'];
 mini.setAttribute('viewBox','0 25 '+world.width+' '+(world.height-47));
 mini.append(svg('path',{d:world.land,fill:'#f2db99',stroke:'#c4f7e5','stroke-width':12,'stroke-linejoin':'round'}));
 if(key==='estels'||key==='classic') {const continents=[...new Set(world.regions.map(r=>r.continent))];for(const r of world.regions)mini.append(svg('path',{d:r.d,fill:colors[continents.indexOf(r.continent)%colors.length],stroke:'#f8e0a0cc','stroke-width':2.8}));}
 for(const lane of world.lanes)mini.append(svg('path',{d:lane.d,fill:'none',stroke:'#fff8d0','stroke-width':4,'stroke-dasharray':'9 8',opacity:'.72'}));
}
const atlasInput=$('atlas');
const applyAtlasPreview=atlasInput.onchange;
atlasInput.onchange=()=>{
 for(const radio of document.querySelectorAll('input[name="map-choice"]')) radio.checked=radio.value===atlasInput.value;
 applyAtlasPreview();
};
for(const radio of document.querySelectorAll('input[name="map-choice"]'))radio.addEventListener('change',()=>{
 if(!radio.checked)return;
 atlasInput.value=radio.value;
 atlasInput.onchange();
});
atlasInput.onchange();

// Online clients render only the authenticated host's revision; all rule changes use roomUI.act.
function stopOnlineDialogs(){
 if(battlePlayback){stopBattleVisual(battlePlayback);battlePlayback=null;}
 occupation=null;
 for(const id of ['attackDialog','battleDialog','occupationDialog','moveDialog','victory'])if($(id).open)$(id).close();
}
function updateOnlineButtons(){
 if(!online())return;
 for(const id of ['battleReroll','battleStop','battleContinue','occupationConfirm'])$(id).disabled=!roomUI.canAct()|| (id==='occupationConfirm'&&occupation&&(!Number.isInteger($('occupationNum').valueAsNumber)||$('occupationNum').valueAsNumber<occupation.min||$('occupationNum').valueAsNumber>occupation.max));
}
function syncOnlineDialogs(previous){
 const own=online()&&roomUI.room&&s?.roomPlayers?.[s.turn]?.slot===roomUI.room.slot;
 const q=s?.pendingBattle;
 if(!own||!q){
 if(battlePlayback){stopBattleVisual(battlePlayback);battlePlayback=null}
 if($('battleDialog').open)$('battleDialog').close();
 }else{
 const was=battlePlayback;const animate=!previous||previous.roomEpoch!==s.roomEpoch||previous.pendingBattle?.number!==q.number||previous.pendingBattle?.from!==q.from||previous.pendingBattle?.to!==q.to;
 if(was)stopBattleVisual(was);
 const p=battlePlayback={...q,game:s,result:s.last,rolling:true,timer:null,stopVisual:null};
 $('battleSummary').textContent=names()[q.from]+' → '+names()[q.to];
 if(!$('battleDialog').open)$('battleDialog').showModal();
 if(animate&&!reducedBattleMotion.matches){
 $('battleHeading').textContent='Combat a la frontera';$('battleRemaining').textContent='Espera el resultat d’aquesta tirada.';
 battleButtons(true);drawBattleDuel(p,false);
 const started=performance.now(),duration=1050;warmBattle3D();
 const launch=()=>{if(currentBattle(p)&&p.rolling&&performance.now()-started<350&&battle3D)p.stopVisual=battle3D.play($('battleRollGrid'),started,duration)};
 if(battle3D)launch();else battle3DLoading?.then(launch);
 p.timer=setTimeout(()=>{revealBattle(p);updateOnlineButtons()},duration);
 }else revealBattle(p);
 }
 const occ=s?.pendingOccupation;
 if(own&&occ){occupation=null;if($('occupationDialog').open)$('occupationDialog').close();openOccupation(occ.from,occ.to);}
 else{occupation=null;if($('occupationDialog').open)$('occupationDialog').close();}
 updateOnlineButtons();
}
if(window.ConquestaRoomsUI){
 roomUI=new ConquestaRoomsUI({
 prepare(){
 if(!s?.roomPlayers){save();token++;telemetry('abandon');s=null;a=b=null;busy=false;announcedWin=false;exitPending=false;}
 if($('setup').open)$('setup').close();
 document.body.classList.add('cq-online');
 },
 back(){
 stopOnlineDialogs();s=null;a=b=null;busy=false;announcedWin=false;exitPending=false;document.body.classList.remove('cq-online');setup();
 },
 reset(){stopOnlineDialogs();s=null;a=b=null;busy=false;announcedWin=false;exitPending=false;lastShown=null;},
 apply(next){
 const previous=s;
 const changedGame=!previous?.roomPlayers||previous.roomEpoch!==next.roomEpoch;
 if(changedGame){stopOnlineDialogs();announcedWin=false;lastShown=null;document.body.classList.add('cq-online')}
 s=next;document.body.dataset.cqPlayers=String(s.n);busy=false;token++;exitPending=false;
 if(changedGame)telemetry('start');
 if(previous?.turn!==s.turn||previous?.phase!==s.phase||a!==null&&!canOrigin(a)){a=b=null}
 if(a!==null&&b!==null&&!canTarget(a,b))b=null;
 // Hide setup and lobby before showing native battle dialogs.
 if($('setup').open)$('setup').close();
 syncBoard();syncOnlineDialogs(previous);render();updateOnlineButtons();
 },
 update(){if(s){render();updateOnlineButtons()}},
 info
 });
 $('cqOpenOnline').onclick=()=>roomUI.open();
 const params=new URLSearchParams(location.search);
 if(params.get('mode')==='online'||new URLSearchParams(location.hash.slice(1)).has('room'))roomUI.open();else setup();
}else {$('cqOpenOnline').hidden=true;setup();}
