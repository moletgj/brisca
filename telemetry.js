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
 if(!container||container.childElementCount)return;
 const key='remena-player-alias-v1';try{const saved=localStorage.getItem(key);if(validAlias(saved))alias=saved.trim()}catch{}
 const el=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a};
 const details=el('details','remena-profile'),summary=el('summary'),avatar=el('span','remena-avatar'),name=el('span','remena-profile-name'),form=el('form'),title=el('h2'),description=el('p'),label=el('label'),input=el('input'),choice=el('label','share-choice'),checkbox=el('input'),note=el('small'),msg=el('small'),buttons=el('div','profile-buttons'),save=el('button'),remove=el('button');
 const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.6 20v-1.6a7.4 7.4 0 0 1 14.8 0V20"/></svg>';
 const refresh=()=>{name.textContent=alias||'Perfil';avatar.replaceChildren();if(alias)avatar.textContent=Array.from(alias.toUpperCase())[0]||'?';else avatar.innerHTML=icon;summary.setAttribute('aria-label',alias?'El meu perfil: '+alias:'El meu perfil')};
 refresh();summary.append(avatar,name);title.textContent='El teu perfil';description.textContent='Tria un nom per jugar. Només es desa en aquest dispositiu.';
 label.textContent='Àlies';input.type='text';input.placeholder='Com et dius?';input.maxLength=24;input.autocomplete='off';input.value=alias;label.append(input);
 checkbox.type='checkbox';checkbox.checked=false;choice.append(checkbox,document.createTextNode('Comparteix estadístiques de joc (opcional)'));choice.hidden=!enabled;
 note.textContent='Si ho actives, enviem visites, partides, hora i àlies durant 30 dies. Ho pots desactivar aquí.';note.hidden=!enabled;
 save.type='submit';save.textContent='Desa';remove.type='button';remove.textContent='Esborra el perfil';msg.setAttribute('role','status');
 input.addEventListener('input',()=>{input.setCustomValidity(validAlias(input.value)?'':'Fes servir lletres, números, espais o _.-.');msg.textContent=''});
 form.addEventListener('submit',e=>{e.preventDefault();if(!validAlias(input.value)){msg.textContent='Àlies no vàlid.';return}const value=input.value.trim();alias=value;try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key)}catch{}if(enabled&&checkbox.checked){allow(alias)}else{decline()}refresh();details.open=false;summary.focus()});
 remove.addEventListener('click',()=>{decline();alias='';input.value='';checkbox.checked=false;try{localStorage.removeItem(key)}catch{}refresh();details.open=false;summary.focus()});
 details.addEventListener('toggle',()=>{if(details.open){input.value=alias;checkbox.checked=consent;msg.textContent=''}});
 document.addEventListener('pointerdown',e=>{if(details.open&&!details.contains(e.target))details.open=false});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){details.open=false;summary.focus()}});
 buttons.append(save,remove);form.append(title,description,label,choice,note,msg,buttons);details.append(summary,form);container.append(details)
}
window.RemenaTelemetry=Object.freeze({start,finish,abandon,abandonAll,mount});
})();
