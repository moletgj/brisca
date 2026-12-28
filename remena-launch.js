/* User-activated fullscreen preference and honest browser-window exit. */
(()=>{
'use strict';
if(window.top!==window)return;
const d=document,key='remena-full-preference-v1';
let tried=false,wasFull=false,closing=false;
const ownFull=()=>!!(d.fullscreenElement||d.webkitFullscreenElement);
function preference(){try{return localStorage.getItem(key)!=='off'}catch{return true}}
function setPreference(on){try{localStorage.setItem(key,on?'on':'off')}catch{}}
function sync(){const f=ownFull();if(f){wasFull=true;setPreference(true)}else if(wasFull){wasFull=false;if(!closing)setPreference(false);tried=true}}
d.addEventListener('fullscreenchange',sync);d.addEventListener('webkitfullscreenchange',sync);
function gesture(e){
 if(!e.isTrusted||e.defaultPrevented||tried||closing||ownFull()||!preference())return;
 const t=e.target?.closest?.('button,a,input,select,textarea,summary,[role="button"],[contenteditable]');
 if(t?.matches?.('[data-taula-fullscreen],#fullscreen,#full,#taula-install,[data-remena-exit-app],input,select,textarea,[contenteditable]')||
    t?.closest?.('dialog#remena-account-dialog,.remena-profile,form'))return;
 const el=d.documentElement,req=el.requestFullscreen||el.webkitRequestFullscreen;
 if(!req){tried=true;return}
 // The request runs synchronously inside a real activation, without swallowing the original click.
 tried=true;
 try{const p=req.call(el);Promise.resolve(p).catch(()=>{})}catch{}
}
d.addEventListener('click',gesture,true);
const wired=new WeakSet();
function wire(f){try{const cd=f.contentDocument;if(!cd||wired.has(cd))return;wired.add(cd);cd.addEventListener('click',gesture,true)}catch{}}
const shell=d.querySelector('#taula-shell');
function wireAll(){shell?.querySelectorAll('iframe').forEach(f=>{if(!f.dataset.launchWired){f.dataset.launchWired='1';f.addEventListener('load',()=>wire(f))}wire(f)})}
if(shell){new MutationObserver(wireAll).observe(shell,{childList:true,subtree:false});wireAll()}
const tool=d.getElementById('taula-tools');
const button=d.createElement('button');button.type='button';button.className='remena-app-exit';button.dataset.remenaExitApp='';button.setAttribute('aria-label','Surt de Remena!');button.title='Surt de Remena!';const icon=d.createElement('span');icon.textContent='⏻';icon.setAttribute('aria-hidden','true');const label=d.createElement('span');label.className='exit-caption';label.textContent='Surt';button.append(icon,label);
if(tool){const install=d.getElementById('taula-install');if(install)install.after(button);else tool.prepend(button)}
const dlg=d.createElement('dialog');dlg.id='remena-launch-exit';dlg.setAttribute('aria-labelledby','remena-launch-title');
dlg.innerHTML='<div class="remena-launch-medal" aria-hidden="true">⏻</div><h2 id="remena-launch-title">Sortir de Remena!?</h2><p id="remena-launch-note">El progrés que ja has desat es conservarà.</p><div class="remena-launch-actions"><button type="button" class="stay">Continua a Remena!</button><button type="button" class="leave">Surt</button></div>';
d.body.append(dlg);const title=dlg.querySelector('h2'),note=dlg.querySelector('p'),stay=dlg.querySelector('.stay'),leave=dlg.querySelector('.leave');
function resetDialog(){title.textContent='Sortir de Remena!?';note.textContent='El progrés que ja has desat es conservarà.';leave.hidden=false;stay.textContent='Continua a Remena!'}
function open(){if(dlg.open)return;closing=false;resetDialog();dlg.showModal();stay.focus()}
function finish(){
 if(closing)return;closing=true;tried=true;
 // Only on a confirmed user request. A browser may refuse to close a normal tab.
 try{if(ownFull()){const ex=d.exitFullscreen||d.webkitExitFullscreen;const p=ex?.call(d);Promise.resolve(p).catch(()=>{})}}catch{}
 try{window.close()}catch{}
 if(!dlg.open)dlg.showModal();
 title.textContent='Pots tancar Remena!';
 note.textContent='El navegador no sempre permet que una web tanqui la pestanya. Si continua oberta, tanca-la des del menú del navegador.';
 leave.hidden=true;stay.textContent='Torna a Remena!';stay.focus()
}
stay.onclick=()=>{closing=false;dlg.close();resetDialog()};
leave.onclick=finish;dlg.addEventListener('cancel',e=>{e.preventDefault();closing=false;dlg.close();resetDialog()});
button.onclick=open;window.RemenaLaunch=Object.freeze({openExit:open,finishExit:finish,wireFrame:wire});
})();
