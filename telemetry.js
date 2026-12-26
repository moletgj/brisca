(function(){
'use strict';
if(window.RemenaTelemetry)return;
try{if(window!==window.top){if(window.parent.RemenaTelemetry)window.RemenaTelemetry=window.parent.RemenaTelemetry;return}}catch{return}
const endpoint=window.REMENA_STATS_ENDPOINT, enabled=typeof endpoint==='string'&&/^https:\/\/[^/]+$/.test(endpoint)&&typeof crypto.randomUUID==='function';
const sid=enabled?crypto.randomUUID():null,sessions=new Map(),controls=new Set();
let alias='', consent=null, visited=false, epoch=0, queue=Promise.resolve(), activeController=null;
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
function allow(value=''){if(!enabled||!validAlias(value))return false;alias=value.trim();consent=true;visit();for(const update of controls)update();return true}
function decline(){consent=false;alias='';epoch++;activeController?.abort();sessions.clear();for(const update of controls)update()}
function makeControls(container,onChoice){
 const form=document.createElement('form'),title=document.createElement('strong'),input=document.createElement('input'),label=document.createElement('label'),note=document.createElement('p'),yes=document.createElement('button'),no=document.createElement('button'),message=document.createElement('small'),buttons=document.createElement('div');
 form.className='remena-privacy-form';title.textContent='Privacitat · estadístiques opcionals';
 note.textContent='Si vols, comparteix aquesta visita i les partides iniciades/acabades, l’hora i un àlies opcional. Es conserven 30 dies. No desem IP, dispositiu, cartes, invitacions ni àudio. Pots jugar igualment sense compartir res.';
 input.type='text';input.placeholder='Àlies opcional';input.maxLength=24;input.autocomplete='off';input.value=alias;label.textContent='Àlies (no cal posar el nom real)';label.append(input);
 yes.type='submit';yes.textContent='Accepta estadístiques';no.type='button';no.textContent='Juga sense compartir';message.setAttribute('role','status');
 const sync=()=>{message.textContent=consent===true?'Estadístiques actives en aquesta pestanya. Pots desactivar-les quan vulguis.':consent===false?'Estadístiques desactivades en aquesta pestanya.':'Per defecte no compartim estadístiques.'};controls.add(()=>{if(form.isConnected){input.value=alias;sync()}});sync();
 form.addEventListener('submit',e=>{e.preventDefault();if(!allow(input.value)){message.textContent='Àlies no vàlid: fes servir lletres, números, espais o _.-.';return}sync();onChoice?.()});
 no.addEventListener('click',()=>{decline();input.value='';sync();onChoice?.()});
 buttons.append(yes,no);form.append(title,note,label,buttons,message);container.append(form)
}
function mount(container){if(!enabled||!container||container.childElementCount)return;makeControls(container)}
function beforeLaunch(callback){
 if(!enabled||consent!==null){callback();return}
 const dialog=document.createElement('dialog');dialog.className='remena-privacy-dialog';dialog.setAttribute('aria-label','Preferències de privacitat');let done=false;
 const choose=()=>{if(done)return;done=true;dialog.remove();callback()};
 makeControls(dialog,choose);dialog.addEventListener('cancel',e=>{e.preventDefault();decline();choose()});document.body.append(dialog);
 if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
}
window.RemenaTelemetry=Object.freeze({start,finish,abandon,abandonAll,mount,beforeLaunch});
})();
