(function(){
'use strict';
if(window.RemenaTelemetry)return;
try{if(window!==window.top){if(window.parent.RemenaTelemetry)window.RemenaTelemetry=window.parent.RemenaTelemetry;return}}catch{return}
const endpoint=window.REMENA_STATS_ENDPOINT, enabled=typeof endpoint==='string'&&/^https:\/\/[^/]+$/.test(endpoint)&&typeof crypto.randomUUID==='function';
let sid=null;
const sessions=new Map(), profileKey='remena-player-alias-v1', consentKey='remena-stats-consent-v23';
let refreshProfile=()=>{}, dialog=null;
let alias='', consent=false, visited=false, epoch=0, queue=Promise.resolve(), activeController=null;
function event(type,game,mode,id){
 if(!enabled||consent!==true)return Promise.resolve(false);
 const payload={eventId:crypto.randomUUID(),deviceSession:sid,event:type,alias,device:deviceCategory()};
 if(game)Object.assign(payload,{game,mode,gameSession:id});
 const generation=epoch;
 const deliver=async()=>{if(consent!==true||generation!==epoch)return false;const c=new AbortController();activeController=c;const timer=setTimeout(()=>c.abort(),8000);
 try{const r=await fetch(endpoint+'/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store',signal:c.signal});return r.ok}catch{return false}finally{clearTimeout(timer);if(activeController===c)activeController=null}};
 queue=queue.then(deliver,deliver);return queue
}
function visit(){if(consent!==true||visited)return false;visited=true;return event('visit')}
function deviceCategory(){const ua=navigator.userAgent||'';if(/iPad|Tablet|PlayBook|Silk/i.test(ua)||/Android/i.test(ua)&&!/Mobile/i.test(ua)||/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)return 'tablet';if(navigator.userAgentData?.mobile===true||/Mobi|iPhone|iPod|Android/i.test(ua))return 'mobile';return 'desktop'}
function validAlias(value){return typeof value==='string'&&value.trim().length<=24&&!/[^\p{L}\p{M}\p{N} _.-]/u.test(value.trim())}
function start(game,mode){if(!enabled||consent!==true)return null;visit();const id=crypto.randomUUID();if(sessions.size>=64)sessions.delete(sessions.keys().next().value);sessions.set(id,{game,mode});event('game_start',game,mode,id);return id}
function finish(id){if(!sessions.has(id))return false;const {game,mode}=sessions.get(id);sessions.delete(id);event('game_finish',game,mode,id);return true}
function abandon(id){return sessions.delete(id)}
function abandonAll(){sessions.clear()}
function allow(value=''){if(!enabled||!validAlias(value)||!value.trim())return false;alias=value.trim();if(!sid)sid=crypto.randomUUID();consent=true;visit();return true}
function decline(){consent=false;epoch++;activeController?.abort();sessions.clear()}
function persist(value,share){
 alias=value.trim();
 try{if(alias)localStorage.setItem(profileKey,alias);else localStorage.removeItem(profileKey);if(share&&enabled&&alias)localStorage.setItem(consentKey,'yes');else localStorage.removeItem(consentKey)}catch{}
 if(share&&alias)allow(alias);else decline();refreshProfile()
}
try{const saved=localStorage.getItem(profileKey);if(validAlias(saved)&&saved.trim())alias=saved.trim();if(alias&&localStorage.getItem(consentKey)==='yes')allow(alias)}catch{}
function controls(container,required,onSave,onCancel){
 const el=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a};
 const form=el('form'),title=el('h2'),description=el('p'),label=el('label'),input=el('input'),choice=el('label','share-choice'),checkbox=el('input'),note=el('small'),msg=el('small'),buttons=el('div','profile-buttons'),save=el('button'),remove=el('button');
 title.textContent=required?'Com et dius?':'El teu perfil';description.textContent='Tria un nom o un àlies per jugar. Es desa en aquest navegador.';
 label.textContent='Àlies';input.type='text';input.placeholder='El teu àlies';input.maxLength=24;input.required=true;input.autocomplete='off';input.value=alias;label.append(input);
 const showStats=()=>!required&&enabled&&Boolean(alias);
 checkbox.type='checkbox';checkbox.checked=consent;choice.append(checkbox,document.createTextNode('Comparteix estadístiques de joc (opcional)'));
 note.textContent='Si ho actives, enviem l’àlies, les visites, partides, hora i tipus de dispositiu (mòbil, tauleta o ordinador) durant 30 dies. La preferència es desa aquí i la pots desactivar al perfil.';
 save.type='submit';save.textContent=required?'Comença a jugar':'Desa';remove.type='button';remove.textContent=required?'Torna al menú':'Esborra el perfil';msg.setAttribute('role','status');
 input.addEventListener('input',()=>{input.setCustomValidity(validAlias(input.value)&&input.value.trim()?'':'Escriu un àlies: lletres, números, espais o _.-.');msg.textContent=''});
 form.addEventListener('submit',e=>{e.preventDefault();if(!validAlias(input.value)||!input.value.trim()){msg.textContent='Escriu un nom o àlies vàlid.';return}persist(input.value,showStats()?checkbox.checked:false);onSave()});
 remove.addEventListener('click',()=>{if(!required)persist('',false);onCancel()});
 buttons.append(save,remove);form.append(title,description,label,msg,buttons);const syncStats=()=>{if(showStats()){form.insertBefore(choice,msg);form.insertBefore(note,msg)}else{choice.remove();note.remove()}};syncStats();container.append(form);
 return {reset:()=>{input.value=alias;input.setCustomValidity('');checkbox.checked=consent;syncStats();msg.textContent=''},input}
}
function requireProfile(onSave,onCancel){
 if(alias){onSave();return}
 if(dialog){dialog.close();dialog.remove();dialog=null}
 const d=document.createElement('dialog');dialog=d;d.className='remena-profile-dialog';d.setAttribute('aria-label','Crea el teu perfil');document.body.append(d);
 const close=()=>{d.close();d.remove();dialog=null};
 const c=controls(d,true,()=>{close();onSave()},()=>{close();onCancel?.()});
 d.addEventListener('cancel',e=>{e.preventDefault();close();onCancel?.()});
 d.showModal();c.input.focus()
}
function mount(container){
 if(!container||container.childElementCount)return;
 const el=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a};
 const details=el('details','remena-profile'),summary=el('summary'),avatar=el('span','remena-avatar'),name=el('span','remena-profile-name');
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.6 20v-1.6a7.4 7.4 0 0 1 14.8 0V20"/></svg>';
 refreshProfile=()=>{name.textContent=alias||'Perfil';avatar.replaceChildren();if(alias)avatar.textContent=Array.from(alias.toUpperCase())[0]||'?';else avatar.innerHTML=icon;summary.setAttribute('aria-label',alias?'El meu perfil: '+alias:'El meu perfil')};
 refreshProfile();summary.append(avatar,name);details.append(summary);
 const dismiss=()=>{details.open=false;summary.focus()};
 const c=controls(details,false,dismiss,dismiss);
 details.addEventListener('toggle',()=>{if(details.open)c.reset()});
 document.addEventListener('pointerdown',e=>{if(details.open&&!details.contains(e.target))details.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open)dismiss()});container.append(details)
}
window.addEventListener('storage',e=>{if(e.key===consentKey&&e.newValue!=='yes'||e.key===null)decline();if(e.key===profileKey||e.key===null){const v=e.newValue;if(validAlias(v)&&v.trim())alias=v.trim();else{alias='';decline()}refreshProfile()}});
window.RemenaTelemetry=Object.freeze({start,finish,abandon,abandonAll,mount,requireProfile});
})();
