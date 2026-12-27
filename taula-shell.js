/* One top-level document for the entire game portal; full-screen survives game navigation. */
(function(){
'use strict';
const container=document.getElementById('taula-shell'),landing=document.querySelector('main.landing')||document.querySelector('main');
if(!container||!landing||window!==window.top||!window.LaTaula)return;
const base=new URL('./',location.href),routes={
 'brisca-online':'online.html?v=63','brisca-ia':'solo.html?v=63',
 'botifarra-online':'botifarra.html?v=41','botifarra-ia':'botifarra.html?mode=solo&v=41',
 impostor:'impostor.html?v=31',veu:'veu.html?v=31',paraula:'paraula.html?v=48',conquesta:'conquesta.html?v=75',farkle:'farkle.html?v=60',sudoku:'sudoku.html?v=75',memory:'memory.html?v=76','memory-online':'memory-online.html?v=41',flota:'flota.html?v=72','flota-online':'flota.html?mode=online&v=72',qui:'qui.html?v=73','qui-online':'qui.html?mode=online&v=73'
};
const names={'brisca-online':'Brisca en línia','brisca-ia':'Brisca contra la màquina','botifarra-online':'Botifarra en línia','botifarra-ia':'Botifarra contra la màquina',impostor:'L’Impostor',veu:'La Veu al Revés',paraula:'Paraula prohibida',conquesta:'Conquesta',farkle:'Farkle',sudoku:'Sudoku de fruites',memory:'Memory Colibrí','memory-online':'Memory Colibrí en línia',flota:'Enfonsa la flota!','flota-online':'Enfonsa la flota! en línia',qui:'Qui s’amaga?','qui-online':'Qui s’amaga? en línia'};
let frame=null,activeRoute=null,exitPending=null;
// Common, game-themed pause/menu sheet. Hosted in the persistent outer document,
// while its trigger replaces the existing header control in each playable child.
const gameMenu=document.createElement('dialog');
gameMenu.id='remena-game-menu';gameMenu.setAttribute('aria-labelledby','remena-game-menu-title');
gameMenu.innerHTML='<div class="rg-emblem" aria-hidden="true">☰</div><h2 id="remena-game-menu-title">Menú del joc</h2><p id="remena-game-menu-desc"></p><div class="rg-actions"></div>';
document.body.append(gameMenu);
const menuStyle=document.createElement('style');menuStyle.textContent=`
#remena-game-menu{--rg-dark:#19545c;--rg-accent:#398b8c;position:fixed;inset:auto;top:50%;left:50%;transform:translate(-50%,-50%);margin:0;width:min(90vw,390px);max-height:90dvh;overflow:auto;box-sizing:border-box;border:3px ridge #e5ba79;border-radius:22px;padding:17px 18px;background:linear-gradient(145deg,#fff1ce,#e7c88f);color:#293b36;text-align:center;box-shadow:0 10px 40px #0009;font:600 15px/1.35 MenaText,system-ui,sans-serif}
#remena-game-menu::backdrop{background:#071915ba;backdrop-filter:blur(3px)}
#remena-game-menu .rg-emblem{display:grid;place-items:center;margin:0 auto 7px;border-radius:50%;width:43px;height:43px;background:var(--rg-dark);border:3px ridge #dfae67;color:#fff4d8;font-size:23px}
#remena-game-menu h2{margin:0;color:var(--rg-dark);font:900 24px/1.15 MenaDisplay,Georgia,serif}
#remena-game-menu p{font-size:13px;margin:6px 0 11px;color:#42564f}
#remena-game-menu .rg-actions{display:grid;gap:7px}
#remena-game-menu button{box-sizing:border-box;min-height:44px;width:100%;margin:0;border:2px solid #bc9862;border-radius:13px;padding:8px 10px;background:#fff2d6;color:#413629;box-shadow:0 2px 0 #805a3b;cursor:pointer;font:750 15px/1.1 MenaText,system-ui,sans-serif}
#remena-game-menu button.primary{background:linear-gradient(var(--rg-accent),var(--rg-dark));color:#fff8df;border-color:#e6c07e}
#remena-game-menu button.leave{background:linear-gradient(#ba6944,#87412c);color:#fff6e3}
#remena-game-menu button:focus-visible{outline:3px solid #e8af38;outline-offset:2px}
#remena-game-menu[data-game="impostor"],#remena-game-menu[data-game="veu"]{--rg-dark:#513366;--rg-accent:#8c62ae}
#remena-game-menu[data-game="paraula"]{--rg-dark:#345a8e;--rg-accent:#4a82bb}
#remena-game-menu[data-game="farkle"]{--rg-dark:#5c4130;--rg-accent:#9a693d}
#remena-game-menu[data-game="memory"]{--rg-dark:#54633a;--rg-accent:#7d9a51}
@media(max-height:460px){#remena-game-menu{max-height:92dvh;padding:9px 14px}#remena-game-menu .rg-emblem{display:none}#remena-game-menu .rg-actions{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}#remena-game-menu h2{font-size:21px}}
`;document.head.append(menuStyle);
let menuState=null,nativeAction=false;
const family=r=>r.split('-')[0];
const visible=e=>!!e&&!e.hidden&&e.getClientRects().length>0;
const menuSelector={
 'brisca-ia':'#settings','brisca-online':'#settings','botifarra-ia':'#settings','botifarra-online':'#settings',
 flota:'#return','flota-online':'#return',farkle:'#reset',sudoku:'[data-a=settings]',paraula:'#reset',memory:'.mc-play-return','memory-online':'#remena',
 impostor:'main .line.top .remena-impostor-exit',veu:'#screen .remena-veu-exit'
};
const isActive=(r,d)=>{
 if(r.startsWith('flota'))return d.getElementById('menu')?.hidden===true;
 if(r==='memory-online')return d.getElementById('menu')?.hidden===true;
 if(r==='paraula')return d.getElementById('setup')?.hidden===true;
 if(r==='impostor')return d.querySelector('main[data-screen]')?.dataset.screen!=='home';
 if(r==='veu')return !!d.body.dataset.page&&d.body.dataset.page!=='home';
 return true;
};
function childClick(f,selector){
 try{const b=f.contentDocument.querySelector(selector);if(!b)return false;nativeAction=true;b.click();return true}catch{return false}finally{nativeAction=false}
}
function childCall(f,name,...args){try{const fn=f.contentWindow[name];if(typeof fn!=='function')return false;fn(...args);return true}catch{return false}}
function renderGameMenu(view='menu'){
 if(!menuState)return;
 const {route,f}=menuState,actions=gameMenu.querySelector('.rg-actions'),title=gameMenu.querySelector('h2'),desc=gameMenu.querySelector('p');actions.replaceChildren();
 const add=(label,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;actions.append(b)};
 title.textContent=view==='modes'?'Menú principal del joc':view==='confirm'?'Tornar al menú del joc?':view==='configure'?'Canviar la configuració?':'Menú · '+names[route];
 desc.textContent=view==='confirm'||view==='configure'?(route.startsWith('flota')?'La partida en línia es podrà recuperar; la partida contra la màquina s’acabarà.':'Es perdrà la ronda en curs, però es mantindrà el progrés desat.'):'';
 if(view==='confirm'||view==='configure'){
  add('No, continua',()=>renderGameMenu(),'primary');
  add('Sí, torna',()=>{closeGameMenu(true);if(route.startsWith('flota'))childClick(f,'#endMenu');else if(route==='veu')childCall(f,'home');else if(route==='paraula'){childCall(f,'reset',true);if(view==='configure')childClick(f,'#customize')}},'leave');
 }else if(view==='modes'){
  const solo=family(route)+'-ia',online=family(route)+'-online';
  desc.textContent='Tria una modalitat. Les partides en línia desades no s’esborraran.';
  for(const [r,label] of [[solo,'Contra la màquina'],[online,'Amb un amic en línia']]){
   add(label,()=>{closeGameMenu(true);if(r===route)childClick(f,'#settings');else requestExit(()=>openGame(r,'',true,true),'Canviaràs de modalitat. Es conservarà la partida que tingui desat automàtic.')},r===route?'primary':'');
  }
  add('‹ Enrere',()=>renderGameMenu());
 }else{
  add('▶ Continua la partida',()=>closeGameMenu(true),'primary');
  const nativeOptions=route.startsWith('brisca')||route.startsWith('botifarra')?'#settings':route.startsWith('flota')?'#ruleBtn':route==='farkle'?'#rules':route==='impostor'?'[data-a=help]':null;
  if(nativeOptions&&visible(f.contentDocument.querySelector(nativeOptions)))add(route.startsWith('brisca')||route.startsWith('botifarra')?'Configuració i opcions':'Com s’hi juga?',()=>{closeGameMenu(true);childClick(f,nativeOptions)});
  if(route==='sudoku')add('Com s’hi juga?',()=>{closeGameMenu(true);childCall(f,'sudokuRules')});
  if(route==='memory')add('Ajuda de la partida',()=>{closeGameMenu(true);childCall(f,'showGameHelp')});
  if(route==='memory'&&f.contentDocument.querySelector('#hud-music-toggle'))add('Canvia el so',()=>{childClick(f,'#hud-music-toggle');renderGameMenu()});
  if(route==='impostor'&&visible(f.contentDocument.querySelector('[data-a=sound]')))add('Canvia el so',()=>{closeGameMenu(true);childClick(f,'[data-a=sound]')});
  if(route==='paraula')add('Canvia la configuració',()=>renderGameMenu('configure'));
  add(window.LaTaula.isFullscreen()?'⛶ Surt de pantalla completa':'⛶ Pantalla completa',async()=>{await window.LaTaula.toggleFullscreen();if(menuState)renderGameMenu()});
  add('⌂ Menú principal del joc',()=>{
   if(route.startsWith('brisca')||route.startsWith('botifarra'))return renderGameMenu('modes');
   if(route.startsWith('flota')||route==='veu'||route==='paraula')return renderGameMenu('confirm');
   if(route==='impostor'){closeGameMenu(true);requestExit(()=>openGame(route,'',true,true),'Tornaràs a l’inici de L’Impostor. La ronda en curs acabarà; es mantindrà el progrés desat.');return}
   closeGameMenu(true);
   if(route==='memory'){if(childCall(f,'requestExit'))childCall(f,'askQuitGame');return}
   if(route==='memory-online'){childClick(f,'#resultBack');return}
   if(route==='farkle')childClick(f,'#reset');
   if(route==='sudoku')childCall(f,'sudokuMenu');
  });
  add('‹ Tots els jocs de Remena!',()=>{closeGameMenu(true);requestExit()},'leave');window.LaTaula.decoratePortalButton?.(actions.lastElementChild);actions.lastElementChild?.setAttribute('aria-label','Tots els jocs de Remena!');
 }
 actions.firstElementChild?.focus();
}
function openGameMenu(f,route){
 if(menuState||exitPending||frame!==f)return;
 const hooks=childHooks(f);let state;
 try{state=hooks?.pause?.()}catch{}
 if(route==='veu')childCall(f,'pauseAudio');
 if(route==='impostor')childCall(f,'coverCard');
 menuState={f,route,hooks,state};
 gameMenu.dataset.game=family(route);renderGameMenu();gameMenu.showModal();gameMenu.querySelector('button')?.focus()
}
function closeGameMenu(resume){
 const data=menuState;if(!data)return;menuState=null;if(gameMenu.open)gameMenu.close();
 if(resume&&frame===data.f){try{data.hooks?.resume?.(data.state)}catch{}try{data.f.contentDocument.querySelector('[data-remena-game-menu]')?.focus()}catch{}}
}
gameMenu.addEventListener('cancel',e=>{e.preventDefault();closeGameMenu(true)});
function installGameMenu(f,route){
 const selector=menuSelector[route];if(!selector||f.contentDocument.querySelector('#remena-game-menu-style'))return;
 const d=f.contentDocument,w=f.contentWindow,style=d.createElement('style');style.id='remena-game-menu-style';
 style.textContent=`
 [data-remena-game-menu]{position:relative;min-width:64px!important;width:auto!important;min-height:38px!important;padding:4px 8px!important;flex:none!important;white-space:nowrap!important;font-size:0!important;cursor:pointer!important}
 [data-remena-game-menu]>*{display:none!important}
 [data-remena-game-menu]::after{content:'☰ Menú';display:inline-block;font:800 13px/1.15 system-ui,sans-serif!important;color:inherit;letter-spacing:0}
 [data-remena-game-menu]:focus-visible{outline:3px solid #ffe27d!important;outline-offset:2px}
 @media(max-width:350px){[data-remena-game-menu]{min-width:53px!important;padding:3px 5px!important}[data-remena-game-menu]::after{font-size:12px!important}}
 `;
 d.head.append(style);
 const marked=new Map();
 function update(){
  const target=isActive(route,d)?Array.from(d.querySelectorAll(selector)).find(visible):null;
  for(const [b,old] of marked)if(b!==target){b.removeAttribute('data-remena-game-menu');for(const [attr,value] of Object.entries(old)){if(value===null)b.removeAttribute(attr);else b.setAttribute(attr,value)}marked.delete(b)}
  if(target&&!marked.has(target)){marked.set(target,{'aria-label':target.getAttribute('aria-label'),title:target.getAttribute('title')});target.setAttribute('data-remena-game-menu','');target.setAttribute('aria-label','Menú del joc');target.setAttribute('title','Menú del joc')}
 }
 let pending=false;const refresh=()=>{if(pending)return;pending=true;w.requestAnimationFrame(()=>{pending=false;update()})};
 new w.MutationObserver(refresh).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style','class','data-screen','data-page']});update();
 // The child must never own fullscreen; the iframe is replaced during navigation.
 // Capturing here also catches older per-game fullscreen controls.
 w.addEventListener('click',e=>{
  if(nativeAction||frame!==f)return;
  const b=e.target.closest?.('[data-remena-game-menu]');
  if(b){e.preventDefault();e.stopImmediatePropagation();openGameMenu(f,route);return}
  if(e.target.closest?.('[data-taula-fullscreen],#fullscreen')){e.preventDefault();e.stopImmediatePropagation();window.LaTaula.toggleFullscreen()}
 },true)
}

const resumePanel=document.getElementById('remena-resume'),resumeGames=document.getElementById('resume-games');
function refreshRecovery(){
 if(!resumePanel||!resumeGames)return;
 const items=window.RemenaRecovery?.list()||[];
 resumeGames.replaceChildren();resumePanel.hidden=!items.length;
 for(const item of items.sort((a,b)=>b.updated-a.updated)){
  if(!Object.hasOwn(routes,item.game))continue;
  const a=document.createElement('a');a.className='resume-game';a.href=routes[item.game]+(item.game==='qui-online'?'#resume=1':'');a.setAttribute('aria-label','Continua '+names[item.game]);
  const icon=document.createElement('span');icon.textContent='↻';icon.setAttribute('aria-hidden','true');
  a.append(icon,document.createTextNode(names[item.game]));resumeGames.append(a);
 }
}
window.addEventListener('storage',e=>{if(e.key?.startsWith('remena-recovery-v1:')&&!frame)refreshRecovery()});
window.addEventListener('pageshow',refreshRecovery);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!frame)refreshRecovery()});

const exitDialog=document.createElement('dialog');exitDialog.id='remena-exit-dialog';exitDialog.setAttribute('aria-labelledby','remena-exit-title');exitDialog.setAttribute('aria-describedby','remena-exit-desc');exitDialog.innerHTML='<div class="remena-exit-emblem" aria-hidden="true">R!</div><h2 id="remena-exit-title">Tornar a Remena!?</h2><p id="remena-exit-desc">Sortiràs d’aquest joc i tornaràs a la pantalla de jocs.</p><div class="remena-exit-actions"><button type="button" class="no" autofocus>No, continua</button><button type="button" class="yes">Sí, torna</button></div>';document.body.append(exitDialog);
function childHooks(f=frame){try{return f?.contentWindow?.RemenaExitHooks||null}catch{return null}}
function requestExit(onAccept=showPortal,warning=null){
 if(!frame)return false;if(exitPending)return true;if(menuState)closeGameMenu(true);
 const previous=frame, hooks=childHooks(previous),focused=document.activeElement,childFocus=(()=>{try{return previous.contentDocument?.activeElement}catch{return null}})();let snapshot;
 try{snapshot=hooks?.pause?.()}catch{}
 exitPending={previous,hooks,snapshot,focused,childFocus,onAccept};
 exitDialog.querySelector('#remena-exit-desc').textContent=warning||(activeRoute?.endsWith('-online')||activeRoute==='flota'?'Les partides en línia quedaran desades durant 24 hores. Tornaràs a la pantalla de jocs.':'Tornaràs a la pantalla de jocs. El progrés que no es pugui desar es perdrà.');
 exitDialog.showModal();exitDialog.querySelector('.no').focus();return true
}
function settleExit(accepted){const data=exitPending;if(!data)return;exitPending=null;exitDialog.close();
 if(accepted){if(frame===data.previous){try{data.hooks?.cleanup?.()}catch{}data.onAccept()}return}
 if(frame===data.previous){try{data.hooks?.resume?.(data.snapshot)}catch{}try{if(data.focused===data.previous&&data.childFocus)data.childFocus.focus();else(data.focused?.isConnected?data.focused:data.previous).focus()}catch{}}
}
exitDialog.querySelector('.no').addEventListener('click',()=>settleExit(false));exitDialog.querySelector('.yes').addEventListener('click',()=>settleExit(true));exitDialog.addEventListener('cancel',e=>{e.preventDefault();settleExit(false)});

function identify(u){
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
 const n=u.pathname.slice(base.pathname.length);if(n==='online.html')return 'brisca-online';if(n==='solo.html')return 'brisca-ia';if(n==='botifarra.html')return u.searchParams.get('mode')==='solo'?'botifarra-ia':'botifarra-online';if(n==='impostor.html')return 'impostor';if(n==='veu.html')return 'veu';if(n==='paraula.html')return 'paraula';if(n==='conquesta.html')return 'conquesta';if(n==='farkle.html')return 'farkle';if(n==='sudoku.html')return 'sudoku';if(n==='memory.html')return 'memory';if(n==='memory-online.html')return 'memory-online';if(n==='qui.html')return u.searchParams.get('mode')==='online'||u.hash.includes('game=qui')?'qui-online':'qui';if(n==='flota.html')return u.searchParams.get('mode')==='online'||u.hash.includes('game=flota')?'flota-online':'flota';return null
}
function releaseFrame(f){if(!f)return;if(menuState?.f===f)closeGameMenu(false);try{f.contentWindow?.pauseAudio?.()}catch{}f.remove();window.RemenaTelemetry?.abandonAll()}
function showPortal(change=true){
 if(exitPending){exitPending=null;exitDialog.close()}
 const old=frame;frame=null;activeRoute=null;releaseFrame(old);
 container.hidden=true;landing.hidden=false;landing.inert=false;document.body.classList.remove('taula-game-open');refreshRecovery();
 if(change){const u=new URL(base);u.searchParams.set('v','76');if(new URL(location.href).searchParams.has('app'))u.searchParams.set('app','1');history.replaceState({taulaHome:true},'',u)}
}
function openGame(route,hash='',change=true,profileChecked=false){
 if(!Object.hasOwn(routes,route))return false;
 if(!profileChecked&&window.RemenaTelemetry?.requireProfile){window.RemenaTelemetry.requireProfile(()=>openGame(route,hash,change,true),()=>showPortal());return true}
 // Don't retain a private invitation fragment for non-online games.
 if(!route.endsWith('-online'))hash='';
 if(frame){const old=frame;frame=null;releaseFrame(old)}
 activeRoute=route;landing.hidden=true;landing.inert=true;container.hidden=false;document.body.classList.add('taula-game-open');
 const u=new URL(routes[route],base);u.hash=hash;
 let f=frame=document.createElement('iframe');f.title=names[route];f.allowFullscreen=true;f.setAttribute('allow',route==='veu'?'microphone; fullscreen':route==='qui-online'?'camera; fullscreen':'fullscreen');f.src=u.href;
 f.addEventListener('load',()=>{if(frame!==f)return;try{const current=new URL(f.contentWindow.location.href);if(current.origin===base.origin&&current.pathname===base.pathname){showPortal();return}f.contentWindow.LaTaula?.syncFullscreen();installGameMenu(f,route);window.LaTaula.decoratePortalButtonsIn?.(f.contentDocument)}catch{}});
 container.append(f);
 if(change){const a=new URL(base);a.searchParams.set('v','76');a.searchParams.set('joc',route);a.hash=hash;if(new URL(location.href).searchParams.has('app'))a.searchParams.set('app','1');if(history.state?.taulaGame)history.replaceState({taulaGame:route},'',a);else history.pushState({taulaGame:route},'',a)}
 return true
}
function openLink(href){let u;try{u=new URL(href,base)}catch{return false}const r=identify(u);return r?openGame(r,u.hash,true):false}
Object.assign(window.LaTaula,{isShell:true,openLink,exitGame:requestExit,requestExit});
landing.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target==='_blank')return;if(openLink(a.href)){e.preventDefault();e.stopPropagation()}},true);
window.addEventListener('popstate',()=>{const u=new URL(location.href),r=u.searchParams.get('joc');if(frame&&r!==activeRoute){const back=new URL(base);back.searchParams.set('v','76');back.searchParams.set('joc',activeRoute);try{const current=new URL(frame.contentWindow.location.href);back.hash=current.hash}catch{}if(u.searchParams.has('app'))back.searchParams.set('app','1');history.pushState({taulaGame:activeRoute},'',back);requestExit(()=>{if(r&&Object.hasOwn(routes,r))openGame(r,u.hash,true);else showPortal(true)});return}if(!r||!Object.hasOwn(routes,r)){showPortal(false);return}if(activeRoute!==r)openGame(r,u.hash,false)});
const launch=new URL(location.href),r=launch.searchParams.get('joc');if(r&&Object.hasOwn(routes,r)){history.replaceState({taulaGame:r},'',launch);openGame(r,launch.hash,false)}else {history.replaceState({taulaHome:true},'',launch);refreshRecovery()}
})();
