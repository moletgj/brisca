(()=>{
'use strict';
const E=window.FruitSudoku,el=document.getElementById('island'),dlg=document.getElementById('sd-dialog');
const names=['Poma','Plàtan','Taronja','Maduixa','Pera','Nabius','Raïm','Síndria','Pinya'];
const KEY='remena-sudoku-fruites-v1';
const empty=()=>({levels:{},days:{},runs:{},recent:null,theme:'sand',palettes:['sand'],spent:0});
const read=()=>{try{const p=JSON.parse(localStorage.getItem(KEY));return p&&typeof p==='object'?{...empty(),...p,levels:p.levels||{},days:p.days||{},runs:p.runs||{},palettes:Array.isArray(p.palettes)?p.palettes:['sand'],spent:Number.isFinite(p.spent)?p.spent:0}:empty()}catch{return empty()}};
let p=read(),page='home',game=null,run=null,sel=-1,notice='',hint=null,freeN=4,freeD=0,lastFocus=null;
const telemetry=()=>{try{return window.parent.RemenaTelemetry||window.RemenaTelemetry}catch{return null}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(p))}catch{}};
const stars=()=>Object.values(p.levels).reduce((a,b)=>a+(b.stars||0),0);
const shells=()=>Object.values(p.levels).reduce((a,b)=>a+10+5*(b.stars||0),0)+Object.keys(p.days).length*20-p.spent;
const unlocked=()=>{let i=0;while(i<23&&p.levels['l'+i])i++;return i};
const today=()=>E.dates(new Date());
const defs={back:'M19 12H5m7-7-7 7 7 7',play:'m8 5 12 7-12 7V5Z',compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6 6-2Z',grid:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm-1 6h18M3 15h18M9 3v18m6-18v18',calendar:'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4m-8 9 2 2 5-5',help:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2.5 7a2.5 2.5 0 1 1 4.2 1.8c-1.1.9-1.7 1.1-1.7 2.7m0 3v.1',menu:'M4 6h16M4 12h16M4 18h16',full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',undo:'m9 6-5 5 5 5m-5-5h10a5 5 0 0 1 0 10',erase:'m4 14 9-9a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-8 8H8Zm5-5 7 7m-6 4h11',hint:'M8 18v-2a6 6 0 1 1 8 0v2m-8 0h8m-7 3h6',lock:'M6 10h12v10H6zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2',bag:'M4 8h16l-1 13H5Zm4 0V6a4 4 0 0 1 8 0v2'};
const icon=(k,s=22)=>`<svg width="${s}" height="${s}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${defs[k]}"/></svg>`;
const star=()=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.3 2.9 6 6.7.9-4.9 4.7 1.2 6.6-5.9-3.1-5.9 3.1 1.1-6.6-4.8-4.7 6.7-.9Z"/></svg>';
const starrow=n=>`<span class="star-row" aria-label="${n} de 3 estrelles">${Array.from({length:3},(_,i)=>`<span class="${i<n?'earned':''}">${star()}</span>`).join('')}</span>`;
const fruit=(d)=>d?`<span aria-hidden="true" class="fruit fruit-${d}"></span>`:'';
const small=(a,k,label)=>`<button type="button" class="stone square" data-a="${a}" aria-label="${label}" title="${label}">${icon(k)}</button>`;
const Btn=(a,k,label,skin='cream')=>`<button type="button" class="stone big ${skin}" data-a="${a}">${icon(k,25)}<span>${label}</span></button>`;
const statusBadge=()=>`<span class="stone badge total-stars">${star()} <b>${stars()}</b></span>`;
const resumeId=()=>{const preferred=p.recent;if(preferred&&p.runs[preferred]&&!p.runs[preferred].done)return preferred;return Object.keys(p.runs).filter(k=>!p.runs[k].done).sort((a,b)=>(p.runs[b].updated||0)-(p.runs[a].updated||0))[0]||null};
const home=()=>`<section class="view home" aria-label="Sudoku de fruites">
 <header class="home-top"><button class="stone back-portal" data-a="portal">${icon('back',19)} Remena!</button>${small('fullscreen','full','Pantalla completa')}</header>
 <h1 class="hero-title">Sudoku<br>de fruites</h1>
 <div class="home-actions">${Btn('adventure','compass','Aventura','gold')}${Btn('free','grid','Partida lliure')}${Btn('daily','calendar','Repte diari','coral')}${resumeId()?Btn('continue','play','Continua la partida','cream resume'):''}</div>
 <footer class="home-foot"><button class="stone badge" data-a="collection">${icon('bag',18)} <b>${shells()}</b><span>Monedes</span></button>${statusBadge()}${small('rules','help','Com s’hi juga?')}</footer>
 </section>`;
const chapterNames=['Costa del tucà','Cor de la selva','Temple de les fruites'];
const points=[[31,83],[46,75],[38,66],[55,58],[47,50],[40,43],[58,35],[48,27]];
const map=()=>`<section class="view adventure"><header class="island-top">${small('home','back','Menú principal')}<h1 class="stone">L’illa dels enigmes</h1>${statusBadge()}</header><div class="map-trail" aria-label="Ruta de 24 nivells">${[2,1,0].map(ch=>`<section class="map-chapter map-${ch}" aria-label="${chapterNames[ch]}">
 <h2 class="stone map-banner">${chapterNames[ch]} <small>${[4,6,9][ch]}×${[4,6,9][ch]}</small></h2>
 ${points.map(([x,y],j)=>{const i=ch*8+j,s=p.levels['l'+i]?.stars||0,locked=i>unlocked(),active=p.runs['l'+i]&&!p.runs['l'+i].done;return `<button class="stone map-node ${s?'complete':locked?'locked':'current'}" style="--left:${x}%;--top:${y}%" data-level="${i}" aria-label="Nivell ${i+1}, ${locked?'bloquejat':s?s+' estrelles':active?'partida desada':'disponible'}" ${locked?'disabled':''}><b>${i+1}</b>${locked?icon('lock',15):s?starrow(s):active?icon('undo',16):icon('play',16)}</button>`}).join('')}</section>`).join('')}</div></section>`;
const free=()=>`<section class="view free"><header class="island-top">${small('home','back','Menú principal')}<h1 class="stone">Partida lliure</h1>${statusBadge()}</header><div class="paper options"><h2>Tria el teu repte</h2><p>Omple el tauler sense repetir cap fruita.</p><fieldset><legend>Mida del tauler</legend><div class="segments">${[4,6,9].map(n=>`<button class="stone" data-size="${n}" aria-pressed="${n===freeN}">${n}×${n}</button>`).join('')}</div></fieldset><fieldset><legend>Dificultat</legend><div class="segments">${['Suau','Mitjana','Valenta'].map((t,d)=>`<button class="stone" data-diff="${d}" aria-pressed="${d===freeD}">${t}</button>`).join('')}</div></fieldset>${Btn('start-free','play','Comença a jugar','gold')}</div></section>`;
const cell=(i,n)=>{
 const d=run.values[i],given=!!game.clues[i],row=E.row(i,n),col=E.col(i,n),[h,w]=E.SIZES[n];
 const conflict=!!d&&run.values.some((val,j)=>val===d&&E.peers(i,j,n)),active=i===sel,related=sel>=0&&E.peers(i,sel,n);
 return `<button type="button" class="square-cell ${given?'given':''} ${active?'selected':''} ${related?'related':''} ${conflict?'conflict':''} ${col&&col%w===0?'block-left':''} ${row&&row%h===0?'block-top':''}" data-cell="${i}" aria-label="Fila ${row+1}, columna ${col+1}: ${d?names[d-1]:'buida'}${given?', fixa':''}${conflict?', repetida':''}" aria-pressed="${active}" ${active?'':'tabindex="-1"'}>${fruit(d)}</button>`;
};
const gameTitle=()=>game.mode==='level'?`Nivell ${game.level+1}`:game.title;
const gameplay=()=>{const n=game.n;return `<section class="view gameplay theme-${p.theme}" aria-label="Tauler de sudoku"><header class="island-top">${small('back','back',game.mode==='level'?'Torna al mapa':'Menú principal')}<h1 class="stone">${gameTitle()}</h1><div class="controls-top">${small('rules','help','Com s’hi juga?')} ${small('settings','menu','Menú del joc')}</div></header>
 <div class="play-layout"><div class="board-side"><div class="game-stars">${starrow(Math.max(1,3-run.hints))}${statusBadge()}</div>
 <div class="board-frame"><div class="board" style="--n:${n}" role="group" aria-label="Tauler ${n} per ${n}">${run.values.map((_,i)=>cell(i,n)).join('')}</div></div></div>
 <div class="game-actions"><div class="fruit-rack ${n===9?'rack-large':''}" style="--n:${n}" role="group" aria-label="Tria una fruita">${names.slice(0,n).map((v,i)=>`<button class="stone fruit-key" type="button" data-fruit="${i+1}" aria-label="${v}">${fruit(i+1)}</button>`).join('')}</div>
 <div class="tools">${[['erase','erase','Esborra','coral'],['hint','hint','Pista','gold'],['undo','undo','Desfés','coral']].map(([a,k,label,s])=>`<button type="button" class="stone ${s}" data-a="${a}" ${a==='undo'&&!run.moves.length?'disabled':''}>${icon(k,19)}${label}</button>`).join('')}</div>
 <p class="notice" role="status">${notice||'Toca una casella i tria una fruita.'}</p>${hint?.kind==='reveal'?'<button type="button" class="stone help-apply" data-a="apply-hint">Posa la fruita de la pista</button>':''}
 </div></div></section>`};
function render(key){
 document.body.dataset.page=page;
 el.innerHTML=({home,adventure:map,free,game:gameplay})[page]();
 if(key)el.querySelector(key)?.focus({preventScroll:true});
}
function show(next){
 const scroll=next==='adventure';
 page=next;notice='';hint=null;render();
 if(scroll)requestAnimationFrame(()=>{
  const m=el.querySelector('.map-trail'),node=el.querySelector('[data-level="'+unlocked()+'"]');if(!m||!node)return;
  m.scrollTop=Math.min(m.scrollHeight-m.clientHeight,Math.max(0,node.getBoundingClientRect().top-m.getBoundingClientRect().top-m.clientHeight*.65));
 });
}
function reconstruct(id,item){
 if(id.startsWith('l')&&Number.isInteger(+id.slice(1))&&+id.slice(1)>=0&&+id.slice(1)<24)return E.level(+id.slice(1));
 if(/^d\d{4}-\d{2}-\d{2}$/.test(id))return E.daily(id.slice(1));
 if(id.startsWith('f')&&item&&E.SIZES[item.n]&&[0,1,2].includes(item.d))return E.free(item.n,item.d,id.slice(1));
 return null
}
function start(g,opt={}){
 game=g;
 const old=p.runs[g.id],resume=old&&!old.done&&Array.isArray(old.values)&&old.values.length===g.n*g.n;
 run=resume?old:{values:g.clues.slice(),moves:[],hints:0,sel:g.clues.indexOf(0),updated:Date.now(),done:false,...opt};
 if(!Array.isArray(run.moves))run.moves=[];
 run.values=run.values.map((v,i)=>g.clues[i]||(Number.isInteger(v)&&v>=0&&v<=g.n?v:0));
 run.moves=run.moves.filter(m=>Array.isArray(m)&&Number.isInteger(m[0])&&m[0]>=0&&m[0]<g.n*g.n&&!g.clues[m[0]]&&Number.isInteger(m[1])&&m[1]>=0&&m[1]<=g.n);
 run.hints=Number.isInteger(run.hints)&&run.hints>=0?run.hints:0;
 sel=Number.isInteger(run.sel)&&run.sel>=0&&run.sel<g.n*g.n?run.sel:g.clues.indexOf(0);
 // The portal assigns a random run id. Keep it alongside local progress
 // so resuming or reloading a puzzle does not emit a second game_start.
 try{const t=telemetry();if(t){if(resume&&run.statsId&&t.resume('sudoku','solo',run.statsId)){}else run.statsId=t.start('sudoku','solo')||null}}catch{}
 p.runs[g.id]=run;p.recent=g.id;trim();save();show('game')
}
function trim(){
 const keys=Object.keys(p.runs).filter(k=>!k.startsWith('l')&&k!=='d'+today()).sort((a,b)=>(p.runs[b].updated||0)-(p.runs[a].updated||0));
 for(const k of keys.slice(12))delete p.runs[k];
 for(const d of Object.keys(p.days).sort().slice(0,-366))delete p.days[d]
}
function update(){run.sel=sel;run.updated=Date.now();save()}
function choose(i){if(i<0||i>=run.values.length)return;sel=i;notice=game.clues[i]?'Aquesta fruita ja formava part del repte.':'Tria una fruita per a la casella marcada.';hint=null;update();render('[data-cell="'+i+'"]')}
function place(v){
 if(sel<0||run.done||!Number.isInteger(v)||v<0||v>game.n)return;
 if(game.clues[sel]){notice='No pots canviar una fruita fixa. Tria una casella buida.';render();return}
 if(run.values[sel]===v)return;
 run.moves.push([sel,run.values[sel]]);if(run.moves.length>300)run.moves.shift();run.values[sel]=v;run.lastHint=null;
 notice=v&&run.values.some((d,j)=>d===v&&E.peers(j,sel,game.n))?'Aquesta fruita es repeteix a la fila, columna o requadre.':v?'Fruita col·locada.':'Casella esborrada.';
 hint=null;update();render('[data-cell="'+sel+'"]');
 if(!run.values.includes(0)&&run.values.every((d,i)=>d===game.solution[i]))finish();
}
function undo(){if(!run.moves.length||run.done)return;const [i,v]=run.moves.pop();run.values[i]=v;run.lastHint=null;sel=i;notice='Últim moviment desfet.';hint=null;update();render('[data-cell="'+sel+'"]')}
function exposeHint(){const n=el.querySelector('.notice');if(n&&n.getBoundingClientRect().bottom>innerHeight)n.scrollIntoView({block:'nearest',behavior:'instant'})}
function requestHint(){
 if(run.done)return;
 const board=run.values.join('');
 if(run.lastHint?.board===board){sel=run.lastHint.sel;notice=run.lastHint.notice;hint=run.lastHint.hint;update();render('[data-cell="'+sel+'"]');exposeHint();return;}
 const wrong=run.values.findIndex((v,i)=>v&&v!==game.solution[i]);
 if(wrong>=0){sel=wrong;notice='Revisa la fruita marcada: no encaixa en la solució. La pots esborrar.';hint=null;update();render('[data-cell="'+sel+'"]');exposeHint();return;}
 const d=E.deduction(run.values,game.n,sel);
 if(d){sel=d.i;const why=d.kind==='single'?'És l’única fruita que no es repeteix a la fila, la columna ni el requadre.':`És l’única casella de la ${d.name} on hi cap aquesta fruita.`;
  notice=names[d.v-1]+'. '+why;hint=null;}
 else {const i=sel>=0&&!run.values[sel]?sel:run.values.indexOf(0);if(i<0)return;sel=i;notice='Mira quines fruites falten a la fila i descarta les que ja veus a la columna o al requadre. Si et cal, pots revelar-ne una.';hint={kind:'reveal',i};}
 run.hints++;run.lastHint={board,sel,notice,hint};update();render('[data-cell="'+sel+'"]');exposeHint()
}
function finish(){
 if(run.done)return;
 run.done=true;
 try{if(run.statsId)telemetry()?.finish(run.statsId)}catch{}
 const rating=Math.max(1,3-run.hints);let next=false;
 if(game.mode==='level'){const before=p.levels[game.id]?.stars||0;p.levels[game.id]={stars:Math.max(before,rating)};next=game.level<23}
 if(game.mode==='daily'){const before=p.days[game.date]?.stars||0;p.days[game.date]={stars:Math.max(before,rating)}}
 update();openDialog('Tresor trobat!',`<div class="celebration">${starrow(rating)}<p>Has resolt el sudoku! ${game.mode==='level'?'Les estrelles i les monedes s’han desat.':game.mode==='daily'?'El repte d’avui ja consta com a completat.':''}</p></div>${next?Btn('next','compass','Nivell següent','gold'):''}${Btn('victory-back','back',game.mode==='level'?'Torna al mapa':'Menú principal')}`)
}
function openDialog(title,body){if(dlg.open)dlg.close();lastFocus=document.activeElement;dlg.innerHTML=`<h2 id="sd-dialog-title">${title}</h2>${body}`;dlg.showModal()}
function closeDialog(){if(dlg.open)dlg.close();lastFocus?.focus?.({preventScroll:true});lastFocus=null;}
function rules(){
 openDialog('Com s’hi juga?',`<div class="rule-copy"><p><b>Una fruita de cada tipus!</b> A cada fila, columna i requadre hi ha d’haver totes les fruites, sense repetir-ne cap.</p><p>Les fruites que ja hi ha no es poden moure. Toca una casella buida i després una fruita del prestatge.</p><p>Si t’encalles, <b>Pista</b> t’indica una casella i t’explica per què hi encaixa una fruita. Les pistes no aturen el progrés: guanyes almenys una estrella.</p></div>${Btn('close','play','Entesos!','gold')}`)
}
function collection(){
 const themes=[['sand','Sorra daurada',0],['lagoon','Llacuna turquesa',30],['coral','Escull de corall',90],['forest','Temple verd',160]];
 openDialog('Tresors de l’illa',`<p>${stars()} estrelles · ${shells()} monedes</p><p>Canvia les monedes del joc per aspectes del tauler. Completa nivells o reptes diaris per guanyar-ne més.</p><div class="theme-choices">${themes.map(([id,n,t])=>`<button class="stone" data-theme="${id}" ${!p.palettes.includes(id)&&shells()<t?'disabled':''} aria-pressed="${p.theme===id}">${n}${!p.palettes.includes(id)?' · '+t+' monedes':''}${p.theme===id?' ✓':''}</button>`).join('')}</div>${Btn('close','back','Enrere')}`);
}
function daily(){
 const d=today(),g=E.daily(d),done=p.days[d];
 if(done){openDialog('Repte diari',`<p>Avui ja has trobat el tresor.</p>${starrow(done.stars)}<p>Dies completats: <b>${Object.keys(p.days).length}</b></p>${Btn('play-daily','play','Torna’l a jugar','gold')}${Btn('close','back','Enrere')}`)}
 else start(g)
}
function back(){show(game?.mode==='level'?'adventure':'home')}
function action(a){
 if(a!=='close'&&a!=='apply-hint'&&dlg.open&&['home','next','victory-back','play-daily','portal'].includes(a))closeDialog();
 switch(a){
  case 'home':show('home');break;case 'adventure':show('adventure');break;case 'free':show('free');break;
  case 'daily':daily();break;case 'play-daily':start(E.daily(today()));break;case 'back':case 'victory-back':back();break;
  case 'rules':rules();break;case 'close':closeDialog();break;case 'collection':collection();break;
  case 'fullscreen':window.LaTaula?.toggleFullscreen();break;
  case 'portal':if(window.parent===window){location.assign('./?v=70')}else{window.LaTaula?.goHome()}break;
  case 'start-free':{const seed=Date.now().toString(36)+Math.random().toString(36).slice(2,7);start(E.free(freeN,freeD,seed),{n:freeN,d:freeD});break}
  case 'continue':{const id=resumeId(),item=p.runs[id];if(item&&!item.done){const g=reconstruct(id,item);if(g)start(g)}break}
  case 'erase':place(0);break;case 'undo':undo();break;case 'hint':requestHint();break;
  case 'apply-hint':if(hint?.kind==='reveal'){sel=hint.i;place(game.solution[sel])}break;
  case 'next':if(game.mode==='level'&&game.level<23)start(E.level(game.level+1));break;
  case 'settings':openDialog('Menú del joc',`${Btn('close','play','Continua','gold')}${Btn('home','back','Menú principal')}${Btn('portal','back','Torna a Remena!')}`);break
 }
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.level!=null){const i=+b.dataset.level;if(i<=unlocked())start(E.level(i));return}
 if(b.dataset.cell!=null){choose(+b.dataset.cell);return}
 if(b.dataset.fruit!=null){place(+b.dataset.fruit);return}
 if(b.dataset.size){freeN=+b.dataset.size;render('[data-size="'+freeN+'"]');return}
 if(b.dataset.diff!=null){freeD=+b.dataset.diff;render('[data-diff="'+freeD+'"]');return}
 if(b.dataset.theme){const id=b.dataset.theme,cost={sand:0,lagoon:30,coral:90,forest:160}[id];if(cost==null)return;if(!p.palettes.includes(id)){if(shells()<cost)return;p.palettes.push(id);p.spent+=cost}p.theme=id;save();collection();return}
 if(b.dataset.a)action(b.dataset.a)
});
document.addEventListener('keydown',e=>{
 if(page!=='game'||dlg.open||!game||run.done||e.ctrlKey||e.metaKey||e.altKey)return;
 const n=game.n,dir={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
 if(dir&&e.target.closest?.('[data-cell]')){const [dy,dx]=dir;choose(Math.max(0,Math.min(n-1,E.row(Math.max(0,sel),n)+dy))*n+Math.max(0,Math.min(n-1,E.col(Math.max(0,sel),n)+dx)));e.preventDefault();}
 else if(/^\d$/.test(e.key)&&+e.key<=n){place(+e.key);e.preventDefault();}
 else if(e.key==='Delete'||e.key==='Backspace'){place(0);e.preventDefault()}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();if(run?.done&&page==='game'){closeDialog();back()}else closeDialog()});
window.sudokuMenu=()=>{if(dlg.open)closeDialog();show('home')};
window.sudokuRules=rules;
window.RemenaExitHooks={pause(){save()},cleanup(){save()}};
show('home');
})();
