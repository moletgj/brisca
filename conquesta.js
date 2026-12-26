'use strict';

const E = window.Conquesta, maps = window.ConquestaWorld;
let W=maps.terra;
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#399de4', '#e7a139', '#77b747', '#b86bd0'];
const LIGHT = ['#b2dfff', '#ffe4a0', '#e1ffa8', '#f3ccff'];
const SHADE = ['#195384', '#825115', '#3b651d', '#633780'];
const NAMES = ['Blau', 'Taronja', 'Verd', 'Lila'];
const ART = ['cq-blue.webp', 'cq-orange.webp', 'cq-green.webp', 'cq-purple.webp'];
const OLD='remena.conquesta.v1', KEY='remena.conquesta.v3';
const icons = { reinforce: 'Reparteix reforços', attack: 'Conquesta una frontera', move: 'Reagrupa les tropes', end: 'Torn complet' };
const dots = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const portrait = matchMedia('(orientation:portrait)');
const compactPortrait = matchMedia('(orientation:portrait) and (max-height:590px)');
const map = $('map');
let s = null, a = null, b = null, busy = false, token = 0, exitPending = false;
let noticeTimer, tracking = null, lastShown = null, announcedWin = false;
let MW=W.width,MH=W.height,regions=[],zoom=1,cx=MW/2,cy=MH/2,legacyBoard=null;
const points=new Map(), MAX_ZOOM=4, MIN_ZOOM=1, names=()=>E.namesFor(s), neighbors=i=>E.graphFor(s)[i];
let gesture=null, didGesture=false;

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
    pawns.append(hit,plaque,units,label,mini);
    group.append(surface,shade);
    // Pins stay above all land, but are still part of the same accessible selection.
    wireRegion(group,i);
    $('territories').append(group);
    const pinGroup=svg('g',{class:'region-pin','aria-hidden':'true','data-i':i});
    pinGroup.append(pawns);$('geography').append(pinGroup);
    return {i,px,py,path,group,surface,pawn,units,pinGroup,pawns,mini,label};
  });
  const lakes=svg('path',{d:W.lakes,class:'atlas-lakes'});
  $('geography').prepend(lakes);
  applyZoom();
}

function load(key=KEY) {
  try {
    const x = JSON.parse(localStorage.getItem(key));
    if (!E.valid(x)) return null;
    if (x.winner!==null && (!Number.isInteger(x.winner)||x.winner<0||x.winner>=x.n)) return null;
    if (x.last && (!Number.isInteger(x.last.a)||!Number.isInteger(x.last.b)||!E.namesFor(x)[x.last.a]||!E.namesFor(x)[x.last.b]||!Array.isArray(x.last.ad)||!Array.isArray(x.last.dd))) x.last=null;
    if (!Array.isArray(x.history)) x.history=[];
    return x;
  } catch { return null; }
}
function save(){
  if(!s)return;
  try {localStorage.setItem(s.version===3?KEY:OLD,JSON.stringify(s));$('saveWarning').hidden=true;}
  catch {$('saveWarning').hidden=false;}
}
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
  info(t.owner!==s.turn?(a===null?'Tria primer una regió teva.':'Aquesta regió no és un destí vàlid.'):(t.units<=1?'Cal deixar una tropa a la regió.':'Aquesta regió no té cap destí vàlid.'));
}
function paintMap() {
  const human = playable(), targets = new Set(human?currentDestinations():[]);
  $('outlines').replaceChildren(); $('route').replaceChildren();
  regions.forEach((r,i)=>{
    const t = s.board[i]; const isOrigin=a===i, isDest=b===i, isTarget=targets.has(i), eligible=human&&(canOrigin(i)||isTarget);
    r.surface.setAttribute('fill','url(#landColor'+t.owner+')');
    r.pawn.setAttribute('href',ART[t.owner]);
    if(r.pinGroup){
      r.pinGroup.style.setProperty('--pin-team',COLORS[t.owner]);
      r.pinGroup.style.setProperty('--pin-light',LIGHT[t.owner]);
      r.pinGroup.style.setProperty('--pin-shade',SHADE[t.owner]);
      r.pinGroup.classList.toggle('pin-selected',isOrigin||isDest);
      r.pinGroup.classList.toggle('pin-target',isTarget&&!isDest);
    }
    r.units.textContent=t.units;
    if(r.pinGroup)r.units.style.fontSize=(t.units>=100?9:t.units>=10?13:16)+'px';
    r.group.classList.toggle('quiet',human&&!eligible);
    r.group.classList.toggle('empty',t.units===1);
    r.group.setAttribute('aria-disabled',String(!eligible));
    r.group.setAttribute('aria-pressed',String(isOrigin||isDest));
    r.group.setAttribute('aria-label',names()[i]+', '+NAMES[t.owner]+', '+t.units+(t.units===1?' tropa':' tropes')+(isDest?', destí seleccionat':isOrigin?', origen seleccionat':isTarget?', destí disponible':''));
    if(isTarget&&!isDest) $('outlines').append(svg('path',{d:r.path,class:'target-outline'}));
  });
  for(const line of $('seaRoutes').children){
    const from=Number(line.dataset.a),to=Number(line.dataset.b);
    line.classList.toggle('available',a===from&&targets.has(to)||a===to&&targets.has(from));
    line.classList.toggle('chosen',a===from&&b===to||a===to&&b===from);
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
  $('turnLabel').textContent=(s.winner===null?'Torn ':'Guanya ')+NAMES[leader];
  $('round').textContent='· R'+s.round;
  $('round').setAttribute('aria-label','Ronda '+s.round);
  const controlled=E.count(s,leader);
  document.querySelectorAll('.goal').forEach(el=>el.textContent=E.goal(s));
  $('bonus').hidden=s.version!==3;
  $('missionCount').textContent=controlled+'/'+E.goal(s);
  $('missionFill').style.width=Math.min(100,controlled/E.goal(s)*100)+'%';
  $('players').replaceChildren(...Array.from({length:s.n},(_,i)=>{
    const count=E.count(s,i), troopCount=E.troops(s,i);
    const card=el('div','player'+(i===leader?' current':'')+(count===0?' eliminated':''));
    card.style.setProperty('--team',LIGHT[i]);
    card.setAttribute('aria-label',NAMES[i]+': '+count+' de '+E.goal(s)+' regions, '+troopCount+' tropes'+(i>=s.humans?', màquina':''));
    const img=el('img','player-pawn');img.src=ART[i];img.alt='';
    const name=el('strong',null,NAMES[i]);if(i>=s.humans) name.append(el('i',null,'IA'));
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
  $('phaseTitle').textContent=won?'Conquesta completa':!human?'Juga el '+NAMES[s.turn].toLowerCase():icons[phase];
  const preview=human&&attack&&a!==null&&b!==null;
  const previewLabel=$('combatPreview');
  previewLabel.hidden=!preview;
  if(preview){
    const atac=Math.min(3,s.board[a].units-1), defensa=Math.min(2,s.board[b].units);
    previewLabel.textContent='⚄ '+atac+' '+(atac===1?'dau':'daus')+' contra '+defensa+' · Empats: defensa';
  }
  $('pool').hidden=!reinforce || won;
  $('pool').textContent=s.pool+' '+(s.pool===1?'tropa':'tropes');
  const help = won?'El '+NAMES[s.winner].toLowerCase()+' domina el mapa.':!human?'La màquina està jugant. El teu torn arribarà de seguida.':
    reinforce?(a===null?'Toca una regió teva per posar-hi tropes.':'Afegeix una tropa o posa-hi tots els reforços.'):
    attack?(b!==null?'Llança els daus per atacar '+names()[b]+'.':a!==null?'Toca una de les regions amb el contorn discontinu.':hasAttack?'Tria una regió teva que tingui una frontera rival.':'No hi ha cap atac disponible. Pots moure tropes o acabar.'):
    move?(b!==null?'Tria quantes tropes vols traslladar.':a!==null?'Tria una regió pròpia veïna, amb el contorn discontinu.':'Tria una regió teva per moure tropes a una veïna.'):
    'La reagrupació ja està feta. Passa el torn al següent jugador.';
  if($('maphelp').textContent!==help) $('maphelp').textContent=help;
  $('selection').hidden=a===null||won;
  $('originName').textContent=a===null?'':names()[a]+' · '+s.board[a].units;
  $('targetName').textContent=b===null?'':names()[b]+' · '+s.board[b].units;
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
  $('combatTitle').textContent=f.taken?'Conquerida: '+names()[f.b]:names()[f.a]+' → '+names()[f.b];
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
  syncBoard();save();paintPlayers();paintMap();paintActions();paintCombat();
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
    $('moveLabel').textContent=names()[a]+' → '+names()[b];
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
  const old=load()||load(OLD);
  $('archive').hidden=!(load()&&load(OLD));
  if(busy) token++;
  $('resume').hidden=!old;
  $('resumeDetails').textContent=old?NAMES[old.turn]+' · Ronda '+old.round+' · '+(old.humans===1?'Contra la màquina':'Mateix dispositiu')+' · '+(old.version===1?'Mapa clàssic':E.mapFor(old).title):'';
  $('cancel').hidden=!s;
  if(!$('setup').open) $('setup').showModal();
}
function newGame(){
  const n=Number(document.querySelector('input[name=num]:checked').value);
  const local=document.querySelector('input[name=mode]:checked').value==='local';
  token++;s=E.create(n,local?n:1,Math.random,$('atlas').value);a=b=null;busy=false;announcedWin=false;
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
  cleanup(){token++;save();telemetry('abandon');}
};
$('setupGrid').setAttribute('d',W.grid);
$('setupLand').setAttribute('d',W.land);
addGradients();buildMap();setup();

document.querySelectorAll('.expand').forEach(btn=>btn.onclick=()=>window.LaTaula.toggleFullscreen());
window.LaTaula?.syncFullscreen();
$('atlas').onchange=()=>{
 const next=maps[$('atlas').value];
 $('setupLand').setAttribute('d',next.land);
 $('previewGoal').textContent=next.goal+' de les '+next.regions.length+' regions';
};

// The picker previews the very same geometry used by both playable maps.
for(const [id,key] of [['miniTerra','terra'],['miniEstels','estels']]){
 const mini=$(id), world=maps[key], colors=['#f5c35f','#67c862','#643aa2','#f39455','#eeda8b','#63bce9'];
 mini.setAttribute('viewBox','0 25 '+world.width+' '+(world.height-47));
 mini.append(svg('path',{d:world.land,fill:'#f2db99',stroke:'#c4f7e5','stroke-width':12,'stroke-linejoin':'round'}));
 if(key==='estels')for(const [i,r] of world.regions.entries())mini.append(svg('path',{d:r.d,fill:colors[Math.floor(i/7)%colors.length],stroke:'#f8e0a099','stroke-width':3}));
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
