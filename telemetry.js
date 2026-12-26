(function(){
'use strict';
if(window.RemenaTelemetry)return;
try{if(window!==window.top){if(window.parent.RemenaTelemetry)window.RemenaTelemetry=window.parent.RemenaTelemetry;return}}catch{return}
const endpoint=window.REMENA_STATS_ENDPOINT, enabled=typeof endpoint==='string'&&/^https:\/\/[^/]+$/.test(endpoint)&&typeof crypto.randomUUID==='function';
let sid=null;
const sessions=new Map();
let alias='', consent=false, visited=false, epoch=0, queue=Promise.resolve(), activeController=null;
function event(type,game,mode,id){
 if(!enabled||consent!==true)return Promise.resolve(false);
 const payload={eventId:crypto.randomUUID(),deviceSession:sid,event:type,alias};
 if(game)Object.assign(payload,{game,mode,gameSession:id});
 const generation=epoch;
 const deliver=async()=>{if(consent!==true||generation!==epoch)return false;const c=new AbortController();activeController=c;const timer=setTimeout(()=>c.abort(),8000);
 try{const r=await fetch(endpoint+'/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store',signal:c.signal});return r.ok}catch{return false}finally{clearTimeout(timer);if(activeController===c)activeController=null}};
 queue=queue.then(deliver,deliver);return queue
}
function visit(){if(consent!==true||visited)return false;visited=true;return event('visit')}
function validAlias(value){return typeof value==='string'&&value.trim().length<=24&&!/[^\p{L}\p{M}\p{N} _.-]/u.test(value.trim())}
function start(game,mode){if(!enabled||consent!==true)return null;visit();const id=crypto.randomUUID();if(sessions.size>=64)sessions.delete(sessions.keys().next().value);sessions.set(id,{game,mode});event('game_start',game,mode,id);return id}
function finish(id){if(!sessions.has(id))return false;const {game,mode}=sessions.get(id);sessions.delete(id);event('game_finish',game,mode,id);return true}
function abandon(id){return sessions.delete(id)}
function abandonAll(){sessions.clear()}
function allow(value=''){if(!enabled||!validAlias(value))return false;alias=value.trim();if(!sid)sid=crypto.randomUUID();consent=true;visit();return true}
function decline(){consent=false;epoch++;activeController?.abort();sessions.clear()}
function mount(container){
 if(!enabled||!container||container.childElementCount)return;
 const details=document.createElement('details'),summary=document.createElement('summary'),form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),choice=document.createElement('label'),checkbox=document.createElement('input'),note=document.createElement('small'),msg=document.createElement('small');
 details.className='remena-profile';summary.textContent='El teu àlies (opcional)';
 label.textContent='Àlies de joc';input.type='text';input.placeholder='Àlies opcional';input.maxLength=24;input.autocomplete='off';label.append(input);
 checkbox.type='checkbox';checkbox.checked=false;choice.append(checkbox,document.createTextNode('Comparteix estadístiques de joc (opcional)'));
 note.textContent='Si ho actives, enviem les visites, partides iniciades/acabades, l’hora i l’àlies si en poses. Es conserven 30 dies.';
 msg.setAttribute('role','status');
 const readAlias=()=>{if(!validAlias(input.value)){input.setCustomValidity('Fes servir lletres, números, espais o _.-.');return false}input.setCustomValidity('');alias=input.value.trim();return true};
 input.addEventListener('input',()=>{if(readAlias())msg.textContent='';else msg.textContent='Àlies no vàlid.'});
 checkbox.addEventListener('change',()=>{if(!checkbox.checked){decline();msg.textContent='Estadístiques desactivades.';return}if(!readAlias()||!allow(alias)){checkbox.checked=false;msg.textContent='Revisa l’àlies o deixa’l buit.';return}msg.textContent='Estadístiques activades en aquesta pestanya.'});
 form.addEventListener('submit',e=>{e.preventDefault();readAlias()});
 form.append(label,choice,note,msg);details.append(summary,form);container.append(details)
}
window.RemenaTelemetry=Object.freeze({start,finish,abandon,abandonAll,mount});
})();
