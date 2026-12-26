/* Shared UI. All QR generation and installation handling are local. */
(function(){
'use strict';
const doc=document,ownFull=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement);
const shell=()=>{try{return window.parent!==window&&window.parent.location.origin===location.origin&&window.parent.LaTaula?.isShell?window.parent.LaTaula:null}catch{return null}};
const full=()=>shell()?.isFullscreen()??ownFull(),installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const svg=expand=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(expand?'M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5':'M3 8h5V3M21 8h-5V3M16 21v-5h5M8 21v-5H3')+'"/></svg>';
let statusTimer,installPrompt=null;
function status(message){
 let n=doc.getElementById('taula-status');if(!n){n=doc.createElement('div');n.id='taula-status';n.setAttribute('role','status');doc.body.append(n)}
 n.textContent=message;n.hidden=false;clearTimeout(statusTimer);statusTimer=setTimeout(()=>{n.hidden=true},5500)
}
function syncFull(){
 const active=full();doc.querySelectorAll('[data-taula-fullscreen]').forEach(b=>{b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'Surt de pantalla completa':'Pantalla completa');b.title=active?'Surt de pantalla completa':'Pantalla completa';b.innerHTML=svg(!active)+(b.dataset.taulaText==='yes'?'<span>'+(active?'Surt de pantalla completa':'Pantalla completa')+'</span>':'')})
}
function fullscreenButton(text=false){const b=doc.createElement('button');b.type='button';b.dataset.taulaFullscreen='';if(text)b.dataset.taulaText='yes';b.className='taula-fullscreen '+(text?'taula-text-btn':'');syncOne(b);b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleFull()});return b}
function syncOne(b){const active=full();b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'Surt de pantalla completa':'Pantalla completa');b.title=active?'Surt de pantalla completa':'Pantalla completa';b.innerHTML=svg(!active)+(b.dataset.taulaText==='yes'?'<span>'+(active?'Surt de pantalla completa':'Pantalla completa')+'</span>':'')}
async function toggleFull(){
 const parent=shell();if(parent){await parent.toggleFullscreen();syncFull();return}
 try{if(full()){const exit=doc.exitFullscreen||doc.webkitExitFullscreen;if(exit)await exit.call(doc);else throw Error()}
 else{const el=doc.documentElement,req=el.requestFullscreen||el.webkitRequestFullscreen;if(!req)throw Error();await req.call(el)}
 syncFull()}catch{status(installed()?'Ja tens l’aplicació oberta sense les barres del navegador.':'El navegador no permet pantalla completa aquí. Des de Remena!, afegeix-la a la pantalla d’inici.')}
}
function changedFull(){syncFull();try{doc.querySelector('#taula-shell iframe')?.contentWindow?.LaTaula?.syncFullscreen()}catch{}}
doc.addEventListener('fullscreenchange',changedFull);doc.addEventListener('webkitfullscreenchange',changedFull);

function hints(){
 const el=doc.getElementById('taula-install-help');if(!el)return;
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 el.innerHTML=apple?'A Safari: prem <b>Comparteix</b> i tria <b>Afegeix a la pantalla d’inici</b>.':'Al navegador: obre el menú <b>⋮</b> i tria <b>Instal·la l’aplicació</b> o <b>Afegeix a la pantalla d’inici</b>.';
 el.hidden=false
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;const b=doc.getElementById('taula-install');if(b)b.hidden=installed()});
window.addEventListener('appinstalled',()=>{installPrompt=null;const b=doc.getElementById('taula-install');if(b)b.hidden=true;const h=doc.getElementById('taula-install-help');if(h)h.hidden=true;status('Remena! ja és a la pantalla d’inici.')});
function installControl(){const b=doc.getElementById('taula-install');if(!b)return;b.hidden=installed();b.addEventListener('click',async()=>{if(installed()){status('Ja tens Remena! instal·lada.');return}if(!installPrompt){hints();return}const p=installPrompt;installPrompt=null;try{await p.prompt();const choice=await p.userChoice;if(choice.outcome==='accepted'){b.hidden=true;status('Remena! ja es pot obrir des de la pantalla d’inici.')}else hints()}catch{hints()}})}
function modalTool(){const m=doc.getElementById('modalContent');if(m&&!m.querySelector('[data-taula-fullscreen]')){const bar=doc.createElement('div');bar.className='taula-modal-tools';bar.append(fullscreenButton(true));m.prepend(bar)}}
function impTool(){const m=doc.querySelector('main[data-screen]');if(!m||!['home','paused'].includes(m.dataset.screen)||m.querySelector('[data-taula-fullscreen]'))return;const b=fullscreenButton(true);b.classList.add('taula-impostor-full');m.append(b)}
function setup(){
 const hud=doc.querySelector('.hud-actions');if(hud&&!hud.querySelector('[data-taula-fullscreen]')){const b=fullscreenButton();b.classList.add('icon-btn');hud.append(b)}
 const portal=doc.getElementById('taula-tools');if(portal){portal.prepend(fullscreenButton(true));installControl()}
 const modal=doc.getElementById('modalContent');if(modal){modalTool();new MutationObserver(modalTool).observe(modal,{childList:true})}
 if(doc.body.classList.contains('taula-impostor')){const m=doc.querySelector('main');impTool();if(m)new MutationObserver(impTool).observe(m,{childList:true,attributes:true,attributeFilter:['data-screen']})}
 if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./taula-sw.js',{scope:'./'}).catch(()=>{});
 syncFull()
}
function goHome(){const parent=shell();if(parent){return parent.requestExit?.()??parent.exitGame()}location.href='./?v=30'}
// Menu and mode changes stay in the outer app instead of loading a new top-level page.
doc.addEventListener('click',e=>{const a=e.target.closest('a[href]');const parent=shell();if(!a||!parent||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target==='_blank')return; const u=new URL(a.href);if(u.origin!==location.origin)return;if(u.pathname===new URL('./',location.href).pathname){e.preventDefault();parent.requestExit?.()??parent.exitGame()}else if(parent.openLink(u.href)){e.preventDefault()}});
function mountInviteQR(link,ready){
 const share=doc.getElementById('shareLink');if(!share)return;
 const bar=share.parentElement,old=bar.querySelector('.taula-qr-toggle');if(old)old.remove();
 let existing=bar.parentElement.querySelector('.taula-qr-panel');if(existing)existing.remove();
 const b=doc.createElement('button');b.type='button';b.className='action-btn secondary taula-qr-toggle';b.textContent='Mostra QR';b.setAttribute('aria-expanded','false');b.disabled=!ready;bar.append(b);
 const panel=doc.createElement('div');panel.className='taula-qr-panel';panel.hidden=true;bar.after(panel);
 b.onclick=()=>{if(!ready)return;if(!panel.hidden){panel.hidden=true;panel.replaceChildren();b.textContent='Mostra QR';b.setAttribute('aria-expanded','false');return}
  try{
   if(typeof window.qrcode!=='function')throw Error('QR unavailable');
   const qr=window.qrcode(0,'M');qr.addData(link,'Byte');qr.make();
   const n=qr.getModuleCount(),pad=4,scale=5,canvas=doc.createElement('canvas');canvas.width=canvas.height=(n+2*pad)*scale;canvas.setAttribute('aria-label','Codi QR de la invitació privada');canvas.setAttribute('role','img');
   const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#000';for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(qr.isDark(r,col))c.fillRect((col+pad)*scale,(r+pad)*scale,scale,scale);
   const p=doc.createElement('p');p.textContent='Escaneja’l amb la càmera de l’altre mòbil. És un enllaç privat.';panel.replaceChildren(canvas,p);panel.hidden=false;b.textContent='Amaga QR';b.setAttribute('aria-expanded','true');canvas.scrollIntoView({block:'nearest',behavior:'smooth'});
  }catch{status('No s’ha pogut generar el QR. Pots copiar l’enllaç igualment.')}
 }
}
window.LaTaula={mountInviteQR,goHome,toggleFullscreen:toggleFull,isFullscreen:ownFull,syncFullscreen:syncFull};if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();

