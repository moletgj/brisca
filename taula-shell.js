/* One top-level document for the entire game portal; full-screen survives game navigation. */
(function(){
'use strict';
const container=document.getElementById('taula-shell'),landing=document.querySelector('main.landing')||document.querySelector('main');
if(!container||!landing||window!==window.top||!window.LaTaula)return;
const base=new URL('./',location.href),routes={
 'brisca-online':'online.html?v=41','brisca-ia':'solo.html?v=31',
 'botifarra-online':'botifarra.html?v=41','botifarra-ia':'botifarra.html?mode=solo&v=41',
 impostor:'impostor.html?v=31',veu:'veu.html?v=31',paraula:'paraula.html?v=48',conquesta:'conquesta.html?v=31',farkle:'farkle.html?v=31',memory:'memory.html?v=47','memory-online':'memory-online.html?v=41',flota:'flota.html?v=48','flota-online':'flota.html?mode=online&v=48'
};
const names={'brisca-online':'Brisca en línia','brisca-ia':'Brisca contra la màquina','botifarra-online':'Botifarra en línia','botifarra-ia':'Botifarra contra la màquina',impostor:'L’Impostor',veu:'La Veu al Revés',paraula:'Paraula prohibida',conquesta:'Conquesta',farkle:'Farkle',memory:'Memory Colibrí','memory-online':'Memory Colibrí en línia',flota:'Enfonsa la flota!','flota-online':'Enfonsa la flota! en línia'};
let frame=null,activeRoute=null,exitPending=null;
const resumePanel=document.getElementById('remena-resume'),resumeGames=document.getElementById('resume-games');
function refreshRecovery(){
 if(!resumePanel||!resumeGames)return;
 const items=window.RemenaRecovery?.list()||[];
 resumeGames.replaceChildren();resumePanel.hidden=!items.length;
 for(const item of items.sort((a,b)=>b.updated-a.updated)){
  if(!Object.hasOwn(routes,item.game))continue;
  const a=document.createElement('a');a.className='resume-game';a.href=routes[item.game];a.setAttribute('aria-label','Continua '+names[item.game]);
  const icon=document.createElement('span');icon.textContent='↻';icon.setAttribute('aria-hidden','true');
  a.append(icon,document.createTextNode(names[item.game]));resumeGames.append(a);
 }
}
window.addEventListener('storage',e=>{if(e.key?.startsWith('remena-recovery-v1:')&&!frame)refreshRecovery()});
window.addEventListener('pageshow',refreshRecovery);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!frame)refreshRecovery()});

const exitDialog=document.createElement('dialog');exitDialog.id='remena-exit-dialog';exitDialog.setAttribute('aria-labelledby','remena-exit-title');exitDialog.setAttribute('aria-describedby','remena-exit-desc');exitDialog.innerHTML='<div class="remena-exit-emblem" aria-hidden="true">R!</div><h2 id="remena-exit-title">Tornar a Remena!?</h2><p id="remena-exit-desc">Sortiràs d’aquest joc i tornaràs a la pantalla de jocs.</p><div class="remena-exit-actions"><button type="button" class="no" autofocus>No, continua</button><button type="button" class="yes">Sí, torna</button></div>';document.body.append(exitDialog);
function childHooks(f=frame){try{return f?.contentWindow?.RemenaExitHooks||null}catch{return null}}
function requestExit(onAccept=showPortal){
 if(!frame)return false;if(exitPending)return true;
 const previous=frame, hooks=childHooks(previous),focused=document.activeElement,childFocus=(()=>{try{return previous.contentDocument?.activeElement}catch{return null}})();let snapshot;
 try{snapshot=hooks?.pause?.()}catch{}
 exitPending={previous,hooks,snapshot,focused,childFocus,onAccept};
 exitDialog.querySelector('#remena-exit-desc').textContent=activeRoute?.endsWith('-online')?'Si tornes, la partida en línia quedarà desada i la podreu recuperar durant 24 hores. Si continues, mantindràs la connexió.':'Sortiràs d’aquest joc i tornaràs a la pantalla de jocs.';
 exitDialog.showModal();exitDialog.querySelector('.no').focus();return true
}
function settleExit(accepted){const data=exitPending;if(!data)return;exitPending=null;exitDialog.close();
 if(accepted){if(frame===data.previous){try{data.hooks?.cleanup?.()}catch{}data.onAccept()}return}
 if(frame===data.previous){try{data.hooks?.resume?.(data.snapshot)}catch{}try{if(data.focused===data.previous&&data.childFocus)data.childFocus.focus();else(data.focused?.isConnected?data.focused:data.previous).focus()}catch{}}
}
exitDialog.querySelector('.no').addEventListener('click',()=>settleExit(false));exitDialog.querySelector('.yes').addEventListener('click',()=>settleExit(true));exitDialog.addEventListener('cancel',e=>{e.preventDefault();settleExit(false)});

function identify(u){
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
 const n=u.pathname.slice(base.pathname.length);if(n==='online.html')return 'brisca-online';if(n==='solo.html')return 'brisca-ia';if(n==='botifarra.html')return u.searchParams.get('mode')==='solo'?'botifarra-ia':'botifarra-online';if(n==='impostor.html')return 'impostor';if(n==='veu.html')return 'veu';if(n==='paraula.html')return 'paraula';if(n==='conquesta.html')return 'conquesta';if(n==='farkle.html')return 'farkle';if(n==='memory.html')return 'memory';if(n==='memory-online.html')return 'memory-online';if(n==='flota.html')return u.searchParams.get('mode')==='online'||u.hash.includes('game=flota')?'flota-online':'flota';return null
}
function releaseFrame(f){if(!f)return;try{f.contentWindow?.pauseAudio?.()}catch{}f.remove();window.RemenaTelemetry?.abandonAll()}
function showPortal(change=true){
 if(exitPending){exitPending=null;exitDialog.close()}
 const old=frame;frame=null;activeRoute=null;releaseFrame(old);
 container.hidden=true;landing.hidden=false;landing.inert=false;document.body.classList.remove('taula-game-open');refreshRecovery();
 if(change){const u=new URL(base);u.searchParams.set('v','48');if(new URL(location.href).searchParams.has('app'))u.searchParams.set('app','1');history.replaceState({taulaHome:true},'',u)}
}
function openGame(route,hash='',change=true,profileChecked=false){
 if(!Object.hasOwn(routes,route))return false;
 if(!profileChecked&&window.RemenaTelemetry?.requireProfile){window.RemenaTelemetry.requireProfile(()=>openGame(route,hash,change,true),()=>showPortal());return true}
 // Don't retain a private invitation fragment for non-online games.
 if(!route.endsWith('-online'))hash='';
 if(frame){const old=frame;frame=null;releaseFrame(old)}
 activeRoute=route;landing.hidden=true;landing.inert=true;container.hidden=false;document.body.classList.add('taula-game-open');
 const u=new URL(routes[route],base);u.hash=hash;
 let f=frame=document.createElement('iframe');f.title=names[route];f.allowFullscreen=true;f.setAttribute('allow',route==='veu'?'microphone; fullscreen':'fullscreen');f.src=u.href;
 f.addEventListener('load',()=>{if(frame!==f)return;try{const current=new URL(f.contentWindow.location.href);if(current.origin===base.origin&&current.pathname===base.pathname){showPortal();return}f.contentWindow.LaTaula?.syncFullscreen()}catch{}});
 container.append(f);
 if(change){const a=new URL(base);a.searchParams.set('v','48');a.searchParams.set('joc',route);a.hash=hash;if(new URL(location.href).searchParams.has('app'))a.searchParams.set('app','1');if(history.state?.taulaGame)history.replaceState({taulaGame:route},'',a);else history.pushState({taulaGame:route},'',a)}
 return true
}
function openLink(href){let u;try{u=new URL(href,base)}catch{return false}const r=identify(u);return r?openGame(r,u.hash,true):false}
Object.assign(window.LaTaula,{isShell:true,openLink,exitGame:requestExit,requestExit});
landing.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target==='_blank')return;if(openLink(a.href))e.preventDefault()});
window.addEventListener('popstate',()=>{const u=new URL(location.href),r=u.searchParams.get('joc');if(frame&&r!==activeRoute){const back=new URL(base);back.searchParams.set('v','48');back.searchParams.set('joc',activeRoute);try{const current=new URL(frame.contentWindow.location.href);back.hash=current.hash}catch{}if(u.searchParams.has('app'))back.searchParams.set('app','1');history.pushState({taulaGame:activeRoute},'',back);requestExit(()=>{if(r&&Object.hasOwn(routes,r))openGame(r,u.hash,true);else showPortal(true)});return}if(!r||!Object.hasOwn(routes,r)){showPortal(false);return}if(activeRoute!==r)openGame(r,u.hash,false)});
const launch=new URL(location.href),r=launch.searchParams.get('joc');if(r&&Object.hasOwn(routes,r)){history.replaceState({taulaGame:r},'',launch);openGame(r,launch.hash,false)}else {history.replaceState({taulaHome:true},'',launch);refreshRecovery()}
})();
