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
const defs={coin:'M3 8c0-3 6-5 12-4 5 1 7 4 5 6-2 2-6 3-10 2-4 0-7-2-7-4Zm0 0v5c0 3 6 5 12 4 3-.5 5-2 5-4v-5M4 17c3 2 7 3 11 2',home:'m3 10 9-7 9 7M5 9v12h14V9M10 21v-7h4v7',leaf:'M12 21v-8M12 13C3 13 3 5 3 3c5 1 9 3 9 10Zm0 0c0-7 4-9 9-10 0 2 0 10-9 10Z',bars:'M4 20v-6h4v6zM10 20V9h4v11zM16 20V4h4v16z',back:'M19 12H5m7-7-7 7 7 7',play:'m8 5 12 7-12 7V5Z',compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6 6-2Z',grid:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm-1 6h18M3 15h18M9 3v18m6-18v18',calendar:'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4m-8 9 2 2 5-5',help:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2.5 7a2.5 2.5 0 1 1 4.2 1.8c-1.1.9-1.7 1.1-1.7 2.7m0 3v.1',menu:'M4 6h16M4 12h16M4 18h16',full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',undo:'m9 6-5 5 5 5m-5-5h10a5 5 0 0 1 0 10',erase:'m4 14 9-9a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-8 8H8Zm5-5 7 7m-6 4h11',hint:'M8 18v-2a6 6 0 1 1 8 0v2m-8 0h8m-7 3h6',lock:'M6 10h12v10H6zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2',bag:'M4 8h16l-1 13H5Zm4 0V6a4 4 0 0 1 8 0v2'};
const icon=(k,s=22)=>`<svg width="${s}" height="${s}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${defs[k]}"/></svg>`;
const star=()=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.3 2.9 6 6.7.9-4.9 4.7 1.2 6.6-5.9-3.1-5.9 3.1 1.1-6.6-4.8-4.7 6.7-.9Z"/></svg>';
const starrow=n=>`<span class="star-row" aria-label="${n} de 3 estrelles">${Array.from({length:3},(_,i)=>`<span class="${i<n?'earned':''}">${star()}</span>`).join('')}</span>`;
const fruit=(d)=>d?`<span aria-hidden="true" class="fruit fruit-${d}"></span>`:'';
const small=(a,k,label)=>`<button type="button" class="stone square" data-a="${a}" aria-label="${label}" title="${label}">${icon(k)}</button>`;
const Btn=(a,k,label,skin='cream')=>`<button type="button" class="stone big ${skin}" data-a="${a}">${icon(k,25)}<span>${label}</span></button>`;
const homeArt={
 adventure:`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M5 14 22 7l19 8 18-7v45l-18 7-19-8-17 7Z" fill="#ffe59e" stroke="#975418" stroke-width="3"/><path d="M22 8v44m19-37v45" stroke="#ca9650" stroke-width="2"/><path d="M9 35c10-15 17-11 25-1s12 7 19-9" fill="none" stroke="#39a052" stroke-width="6" stroke-dasharray="5 4"/><path d="m43 15 11 11m0-11L43 26" stroke="#c53d25" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="28" r="4" fill="#1486b2"/></svg>`,
 free:`<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="6" width="52" height="52" rx="8" fill="#fff3cb" stroke="#5d3517" stroke-width="3"/><path d="M24 7v50M40 7v50M7 24h50M7 40h50" stroke="#c69a55" stroke-width="2"/><path d="M16 12c-8-4-7 12 0 13 8 2 10-10 5-12-2-1-3 0-5-1Z" fill="#ef321f" stroke="#8f231b" stroke-width="1.5"/><path d="M16 12c0-5 3-6 7-6-1 4-4 6-7 6Z" fill="#4a9d2b"/><path d="M26 41c13 3 19-3 20-12 8 10-2 23-11 24-7 0-11-6-9-12Z" fill="#ffdb25" stroke="#825015" stroke-width="1.5"/><circle cx="49" cy="17" r="6" fill="#307ac3" stroke="#143a80" stroke-width="1.8"/></svg>`,
 daily:`<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="7" y="10" width="50" height="46" rx="8" fill="#fff0b8" stroke="#8a3c22" stroke-width="3"/><path d="M8 16a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v10H8Z" fill="#ee7559"/><rect x="17" y="4" width="7" height="16" rx="3.5" fill="#fff0b8" stroke="#943522" stroke-width="2.5"/><rect x="40" y="4" width="7" height="16" rx="3.5" fill="#fff0b8" stroke="#943522" stroke-width="2.5"/><path d="m19 39 8 8 17-18" fill="none" stroke="#d94025" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`};
const homeBtn=(a,label,skin='cream')=>`<button type="button" class="stone big ${skin}" data-a="${a}"><span class="home-illustration">${homeArt[a]}</span><span>${label}</span></button>`;
const statusBadge=()=>`<span class="stone badge total-stars">${star()} <b>${stars()}</b></span>`;
const resumeId=()=>{const preferred=p.recent;if(preferred&&p.runs[preferred]&&!p.runs[preferred].done)return preferred;return Object.keys(p.runs).filter(k=>!p.runs[k].done).sort((a,b)=>(p.runs[b].updated||0)-(p.runs[a].updated||0))[0]||null};
const home=()=>`<section class="view home" aria-label="Sudoku de fruites">
 <header class="home-top"><button class="stone back-portal" data-a="portal">${icon('back',19)} Remena!</button>${small('fullscreen','full','Pantalla completa')}</header>
 <h1 class="hero-title">Sudoku<br>de fruites</h1>
 <div class="home-actions">${homeBtn('adventure','Aventura','gold')}${homeBtn('free','Partida lliure')}${homeBtn('daily','Repte diari','coral')}${resumeId()?Btn('continue','play','Continua la partida','cream resume'):''}</div>
 <footer class="home-foot"><button class="stone badge" data-a="collection">${icon('coin',20)} <b>${shells()}</b><span>Monedes</span></button>${statusBadge()}${small('rules','help','Com s’hi juga?')}</footer>
 </section>`;
const chapterNames=['Costa del tucà','Cor de la selva','Temple de les fruites'];
// One continuous island artwork, with landmarks and all 24 nodes positioned on its path.
const points=[[28.9,88],[30.2,84.6],[56.9,81.2],[47.6,77.8],[32.5,74.4],[52.1,71],[59.5,67.6],[38,64.2],[52.8,59.7],[65.9,56.3],[39.8,52.9],[34.7,49.5],[66.2,46.1],[67.6,42.7],[32.5,39.3],[34,35.9],[65.4,31.4],[35.9,28],[38.5,24.6],[70,21.2],[46.5,17.8],[61.8,14.4],[50.8,11],[60.4,8.5]];
const bannerPoints=[61.95,33.65,4.7];
const map=()=>`<section class="view adventure"><header class="island-top">${small('home','back','Menú principal')}<h1 class="stone">L’illa dels enigmes</h1>${statusBadge()}</header><div class="map-trail" aria-label="Ruta de 24 nivells"><div class="map-island">${[0,1,2].map(ch=>`<section class="map-zone" aria-label="${chapterNames[ch]}">
 <h2 class="stone map-banner" style="--top:${bannerPoints[ch]}%">${chapterNames[ch]} · <small>${[4,6,9][ch]}×${[4,6,9][ch]}</small></h2>
 ${points.slice(ch*8,ch*8+8).map(([x,y],j)=>{const i=ch*8+j,s=p.levels['l'+i]?.stars||0,locked=i>unlocked(),active=p.runs['l'+i]&&!p.runs['l'+i].done;return `<button class="stone map-node ${s?'complete':locked?'locked':'current'}" style="--left:${x}%;--top:${y}%" data-level="${i}" aria-label="Nivell ${i+1}, ${locked?'bloquejat':s?s+' estrelles':active?'partida desada':'disponible'}" ${locked?'disabled':''}><b>${i+1}</b>${locked?icon('lock',15):s?starrow(s):active?icon('undo',16):''}</button>`}).join('')}</section>`).join('')}</div></div></section>`;
const preview=(n,a=1,b=2)=>`<span aria-hidden="true" class="mini-board" style="--mini-n:${n}"><span>${fruit(a)}</span><span>${fruit(b)}</span></span>`;
const free=()=>`<section class="view free"><header class="island-top">${small('home','back','Menú principal')}<h1 class="stone">Partida lliure</h1>${statusBadge()}</header><div class="free-art" aria-hidden="true"></div><div class="options"><h2 class="stone">Tria el teu repte</h2><fieldset><legend class="sr-only">Mida del tauler</legend><div class="segments size-segments">${[4,6,9].map(n=>`<button class="stone size-choice" data-size="${n}" aria-pressed="${n===freeN}"><b>${n}×${n}</b>${preview(n,n===6?6:1,n===6?4:2)}</button>`).join('')}</div></fieldset><fieldset><legend class="sr-only">Dificultat</legend><div class="segments diff-segments">${['Fàcil','Normal','Difícil'].map((t,d)=>`<button class="stone difficulty diff-${d}" data-diff="${d}" aria-pressed="${d===freeD}">${icon(d===0?'leaf':'bars',24)}<b>${t}</b></button>`).join('')}</div></fieldset>${Btn('start-free','play','Comença a jugar','gold')}</div></section>`;
const cell=(i,n)=>{
 const d=run.values[i],given=!!game.clues[i],row=E.row(i,n),col=E.col(i,n),[h,w]=E.SIZES[n];
 const conflict=!!d&&run.values.some((val,j)=>val===d&&E.peers(i,j,n)),active=i===sel,related=sel>=0&&E.peers(i,sel,n);
 return `<button type="button" class="square-cell ${given?'given':''} ${active?'selected':''} ${related?'related':''} ${conflict?'conflict':''} ${col&&col%w===0?'block-left':''} ${row&&row%h===0?'block-top':''}" data-cell="${i}" aria-label="Fila ${row+1}, columna ${col+1}: ${d?names[d-1]:'buida'}${given?', fixa':''}${conflict?', repetida':''}" aria-pressed="${active}" ${active?'':'tabindex="-1"'}>${fruit(d)}</button>`;
};
const gameTitle=()=>game.mode==='level'?`Nivell ${game.level+1}`:game.title;
const gameplay=()=>{const n=game.n;return `<section class="view gameplay theme-${p.theme}" aria-label="Tauler de sudoku"><header class="island-top">${small('back','back',game.mode==='level'?'Torna al mapa':'Menú principal')}<h1 class="stone">${gameTitle()}</h1><div class="controls-top">${small('rules','help','Com s’hi juga?')} ${small('pause','menu','Menú del joc')}</div></header>
 <div class="play-layout"><div class="board-side"><div class="game-stars"><span class="game-mascot" aria-hidden="true"></span><span class="stone rating-badge">${starrow(Math.max(1,3-run.hints))}</span><span class="stone size-badge">${n}×${n}</span></div>
 <div class="board-frame"><div class="board" style="--n:${n}" role="group" aria-label="Tauler ${n} per ${n}">${run.values.map((_,i)=>cell(i,n)).join('')}</div></div></div>
 <div class="game-actions"><div class="fruit-rack ${n===9?'rack-large':''}" style="--n:${n}" role="group" aria-label="Tria una fruita">${names.slice(0,n).map((v,i)=>`<button class="stone fruit-key" type="button" data-fruit="${i+1}" aria-label="${v}">${fruit(i+1)}</button>`).join('')}</div>
 <div class="tools">${[['erase','erase','Esborra','cream'],['hint','hint','Pista','gold'],['undo','undo','Desfés','cream']].map(([a,k,label,s])=>`<button type="button" class="stone ${s}" data-a="${a}" ${a==='undo'&&!run.moves.length?'disabled':''}>${icon(k,19)}${label}</button>`).join('')}</div>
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
 update();openDialog('Tresor trobat!',`<div class="celebration"><div class="victory-art">${starrow(rating)}</div><h2 class="stone victory-title">Tresor trobat!</h2><p class="stone result-line">Has resolt el sudoku!</p><p class="victory-note">${game.mode==='level'?'Les estrelles i les monedes s’han desat.':game.mode==='daily'?'El repte d’avui ja consta com a completat.':''}</p></div>${next?Btn('next','compass','Nivell següent','gold'):''}${Btn('victory-back','back',game.mode==='level'?'Torna al mapa':'Menú principal')}`,'victory')
}
function openDialog(title,body,kind='pause'){if(dlg.open)dlg.close();lastFocus=document.activeElement;dlg.dataset.kind=kind;dlg.innerHTML=`<header class="dialog-top">${kind==='victory'?'':kind==='pause'?'<div class="pause-art" aria-hidden="true"></div>'+small('fullscreen','full','Pantalla completa'):small('close','back','Enrere')}<h2 id="sd-dialog-title" class="${kind==='victory'?'sr-only':'stone'}">${title}</h2></header><div class="dialog-content">${body}</div>`;dlg.showModal();dlg.scrollTop=0}
function closeDialog(){if(dlg.open)dlg.close();lastFocus?.focus?.({preventScroll:true});lastFocus=null;}
function rules(){
 const row=ds=>ds.map(d=>`<span>${fruit(d)}</span>`).join('');
 openDialog('Com s’hi juga?',`<div class="rules-mascot"><p class="stone">Una fruita<br>de cada tipus!</p></div><div class="rule-copy"><div class="rule-item"><b class="stone">Fila</b><div class="rule-grid rule-row">${row([1,2,6,4])}</div></div><div class="rule-item"><b class="stone">Columna</b><div class="rule-grid rule-column">${row([1,2,6,4])}</div></div><div class="rule-item"><b class="stone">Bloc<br>(2×2)</b><div class="rule-grid rule-block">${row([1,2,6,4])}</div></div></div><div class="rule-tip stone">${icon('grid',28)}<span>Toca una casella buida i tria una fruita. Les fruites fixes no es poden moure.</span></div><div class="rule-tip stone">${icon('hint',28)}<span>Pista: t’ajuda a trobar la resposta. Guanyes almenys una estrella.</span></div><p class="rule-note">Sense repetir cap fruita. En taulers de 6×6 els blocs són de 2×3; en els de 9×9, de 3×3.</p>${Btn('close','play','Entesos!','gold')}`,'rules')
}
function collection(){
 const themes=[['sand','Sorra daurada',0],['lagoon','Llacuna turquesa',30],['coral','Escull de corall',90],['forest','Temple verd',160]];
 openDialog('Tresors de l’illa',`<div class="collection-art" aria-hidden="true"></div><div class="stone collection-balance">${star()} <b>${stars()} estrelles</b> · ${icon('coin',22)} <b>${shells()} monedes</b></div><div class="theme-choices">${themes.map(([id,n,t])=>{const owned=p.palettes.includes(id),locked=!owned&&shells()<t;return `<button class="stone theme-card theme-${id}" data-theme="${id}" ${locked?'disabled':''} aria-pressed="${p.theme===id}"><b>${n}</b>${preview(6,0,0)}<span class="stone theme-price">${owned?(p.theme===id?'✓ En ús':'Tria'):icon('coin',18)+' '+t+' monedes'}${locked?icon('lock',14):''}</span></button>`}).join('')}</div><p class="collection-note">Completa nivells o reptes diaris per guanyar monedes.</p>${Btn('close','back','Enrere')}`,'collection');
}
function calendar(d){
 const stamp=new Date(d+'T12:00:00'),year=stamp.getFullYear(),month=stamp.getMonth(),first=new Date(year,month,1),offset=(first.getDay()+6)%7,total=new Date(year,month+1,0).getDate(),label=new Intl.DateTimeFormat('ca',{month:'long'}).format(stamp);
 let cells=Array.from({length:offset},()=>'<span aria-hidden="true"></span>').join('');
 for(let i=1;i<=total;i++){const key=E.dates(new Date(year,month,i)),completed=!!p.days[key];cells+=`<span class="cal-day ${completed?'cal-done':''} ${key===d?'cal-today':''}" aria-label="${i}, ${completed?'completat':'no completat'}">${completed?'✓':i}</span>`}
 return `<div class="calendar-board paper"><h3>${label}</h3><div class="calendar-grid">${['Dl','Dt','Dc','Dj','Dv','Ds','Dg'].map(x=>'<b>'+x+'</b>').join('')}${cells}</div></div>`
}
function daily(){
 const d=today(),g=E.daily(d),done=p.days[d];
 if(done){openDialog('Repte diari',`<div class="daily-art" aria-hidden="true"></div><p class="stone daily-banner">Avui ja has trobat el tresor</p><div class="daily-rating">${starrow(done.stars)}</div>${calendar(d)}<p class="stone daily-count">Dies completats: <b>${Object.keys(p.days).length}</b></p>${Btn('play-daily','play','Torna’l a jugar','gold')}${Btn('close','back','Enrere')}`,'daily')}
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
  case 'portal':if(window.parent===window){location.assign('./')}else{window.LaTaula?.goHome()}break;
  case 'start-free':{const seed=Date.now().toString(36)+Math.random().toString(36).slice(2,7);start(E.free(freeN,freeD,seed),{n:freeN,d:freeD});break}
  case 'continue':{const id=resumeId(),item=p.runs[id];if(item&&!item.done){const g=reconstruct(id,item);if(g)start(g)}break}
  case 'erase':place(0);break;case 'undo':undo();break;case 'hint':requestHint();break;
  case 'apply-hint':if(hint?.kind==='reveal'){sel=hint.i;place(game.solution[sel])}break;
  case 'next':if(game.mode==='level'&&game.level<23)start(E.level(game.level+1));break;
  case 'settings':case 'pause':openDialog('Menú del joc',`${Btn('close','play','Continua','green')}${Btn('home','home','Menú principal')}${Btn('portal','back','Torna a Remena!')}`,'pause');break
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
