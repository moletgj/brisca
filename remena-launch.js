/* User-activated fullscreen preference. */
(()=>{
'use strict';
if(window.top!==window)return;
const d=document,key='remena-full-preference-v1';
let tried=false,wasFull=false;
const ownFull=()=>!!(d.fullscreenElement||d.webkitFullscreenElement);
function preference(){try{return localStorage.getItem(key)!=='off'}catch{return true}}
function setPreference(on){try{localStorage.setItem(key,on?'on':'off')}catch{}}
function sync(){const f=ownFull();if(f){wasFull=true;setPreference(true)}else if(wasFull){wasFull=false;setPreference(false);tried=true}}
d.addEventListener('fullscreenchange',sync);d.addEventListener('webkitfullscreenchange',sync);
function gesture(e){
 if(!e.isTrusted||e.defaultPrevented||tried||ownFull()||!preference())return;
 const t=e.target?.closest?.('button,a,input,select,textarea,summary,[role="button"],[contenteditable]');
 if(t?.matches?.('[data-taula-fullscreen],#fullscreen,#full,#taula-install,input,select,textarea,[contenteditable]')||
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
window.RemenaLaunch=Object.freeze({wireFrame:wire});
})();
