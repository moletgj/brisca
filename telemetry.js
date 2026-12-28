(function(){
'use strict';
if(window.RemenaTelemetry)return;
try{if(window!==window.top){if(window.parent.RemenaTelemetry)window.RemenaTelemetry=window.parent.RemenaTelemetry;return}}catch{return}
const endpoint=window.REMENA_STATS_ENDPOINT, enabled=typeof endpoint==='string'&&/^https:\/\/[^/]+$/.test(endpoint)&&typeof crypto.randomUUID==='function';
const sessions=new Map(), profileKey='remena-player-alias-v1', consentKey='remena-stats-consent-v23';
let refreshProfile=()=>{}, dialog=null;
let alias='', aggregateVisited=false, profile=null, detailVisited=false, detailQueue=Promise.resolve();
const detailKey='remena-detail-profile-v58', revokeKey='remena-detail-revoke-v58';
const basicKey='remena-basic-measurement-opt-out-v1';let basicOff=false;
function basicAllowed(){if(navigator.globalPrivacyControl===true||basicOff)return false;try{return localStorage.getItem(basicKey)!=='off'}catch{return true}}
function setBasic(yes){basicOff=!yes;try{if(yes)localStorage.removeItem(basicKey);else localStorage.setItem(basicKey,'off')}catch{}}
window.addEventListener('storage',e=>{if(e.key===basicKey)basicOff=e.newValue==='off'});

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function readProfile(){try{const p=JSON.parse(localStorage.getItem(detailKey)||'null');return p&&uuid.test(p.id)&&uuid.test(p.key)?p:null}catch{return null}}
function saveProfile(p){try{if(p)localStorage.setItem(detailKey,JSON.stringify(p));else localStorage.removeItem(detailKey)}catch{}profile=p}
function requestDetail(path,payload){return fetch(endpoint+path,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store'}).then(r=>r.ok).catch(()=>false)}
function enqueue(p,f){detailQueue=detailQueue.catch(()=>{}).then(()=>f(p));return detailQueue}
function flushRevoke(){
 if(!enabled)return;
 let pending=[];try{pending=JSON.parse(localStorage.getItem(revokeKey)||'[]')}catch{}
 if(!Array.isArray(pending))return;
 for(const p of pending)if(p&&uuid.test(p.id)&&uuid.test(p.key))enqueue(p,async current=>{
  if(await requestDetail('/api/profile/delete',{profileId:current.id,profileKey:current.key})){
   try{const queue=JSON.parse(localStorage.getItem(revokeKey)||'[]');localStorage.setItem(revokeKey,JSON.stringify(queue.filter(x=>x.id!==current.id)))}catch{}
  }
 });
}
function revoke(){
 const p=profile;saveProfile(null);detailVisited=false;
 if(!p)return;
 try{const pending=JSON.parse(localStorage.getItem(revokeKey)||'[]');localStorage.setItem(revokeKey,JSON.stringify([...pending.filter(x=>x.id!==p.id),p]))}catch{}
 flushRevoke();
}
function detail(event,game,mode,gid){
 if(!enabled||navigator.globalPrivacyControl===true||!profile||!alias||readProfile()?.id!==profile.id)return;
 const p=profile,payload={profileId:p.id,profileKey:p.key,alias,event,eventId:crypto.randomUUID(),device:deviceCategory()};
 if(game)Object.assign(payload,{game,mode,gameSession:gid||crypto.randomUUID()});
 return enqueue(p,()=>readProfile()?.id===p.id?requestDetail('/api/profile/event',payload):false)
}
function detailVisit(){if(!profile||detailVisited)return;detailVisited=true;detail('visit')?.then(ok=>{if(!ok)detailVisited=false})}
// An explicit, initially unchecked choice is required for detailed activity.
// Anonymous counters remain independent of profile or consent.

// Anonymous counters contain no alias, event/session ID, or precise client time.
// A simple request plus keepalive also works when leaving for the external game.
// No retry or persistence: a failed request is not counted twice.
const AGG_GAMES=new Set(['brisca','botifarra','impostor','veu','paraula','conquesta','farkle','memory','flota','qui','sudoku','geo','bruna']);
const AGG_MODES=new Set(['solo','online-host','online-guest','local','external']);
function validMode(game,mode){
 if(!AGG_GAMES.has(game)||!AGG_MODES.has(mode))return false;
 if(game==='bruna')return mode==='external';
 if(mode==='external')return false;
 if(game==='sudoku')return mode==='solo';
 if(game==='geo')return ['solo','online-host','online-guest'].includes(mode);
 if(['conquesta','farkle'].includes(game))return ['solo','local'].includes(mode);
 if(game==='memory')return true;
 if(['impostor','veu','paraula'].includes(game))return mode==='local';
 return mode!=='local';
}
function aggregate(event,game,mode){
 if(!enabled||!basicAllowed())return false;
 const payload={event,device:deviceCategory()};
 if(game){if(!validMode(game,mode))return false;Object.assign(payload,{game,mode})}
 try{fetch(endpoint+'/api/aggregate',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store'}).catch(()=>{})}catch{}
 return true;
}
function aggregateVisit(){if(aggregateVisited)return;aggregateVisited=true;aggregate('visit')}
function trackExternal(e){
 if(e.defaultPrevented||e.button!==0)return;
 const a=e.target.closest?.('a[href]');if(!a)return;
 if(!a.closest('.game.bruna')||!a.href.startsWith('https://joemailet7-gif.github.io/les-aventures-de-la-bruna/'))return;
 const open=()=>{aggregate('game_open','bruna','external');detailVisit();detail('game_open','bruna','external');location.assign(a.href)};
 if(!alias){e.preventDefault();requireProfile(open);return}
 aggregate('game_open','bruna','external');detailVisit();detail('game_open','bruna','external');
}

function deviceCategory(){const ua=navigator.userAgent||'';if(/iPad|Tablet|PlayBook|Silk/i.test(ua)||/Android/i.test(ua)&&!/Mobile/i.test(ua)||/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)return 'tablet';if(navigator.userAgentData?.mobile===true||/Mobi|iPhone|iPod|Android/i.test(ua))return 'mobile';return 'desktop'}
function validAlias(value){return typeof value==='string'&&value.trim().length<=24&&!/[^\p{L}\p{M}\p{N} _.-]/u.test(value.trim())}
function start(game,mode){
 if(!enabled||!validMode(game,mode)||mode==='external')return null;
 aggregateVisit();aggregate('game_start',game,mode);
 const id=crypto.randomUUID();
 if(sessions.size>=64)sessions.delete(sessions.keys().next().value);
 sessions.set(id,{game,mode});
 detailVisit();detail('game_start',game,mode,id);
 return id;
}
function finish(id){
 if(!sessions.has(id))return false;
 const {game,mode}=sessions.get(id);sessions.delete(id);
 aggregate('game_finish',game,mode);detail('game_finish',game,mode,id);
 return true;
}
// A locally restored game may finish, but should not add another start. Its old
// ID stays local; only the anonymous finish is emitted.
function resume(game,mode,id){
 if(!enabled||!validMode(game,mode)||mode==='external'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))return false;
 if(sessions.has(id))return true;
 if(sessions.size>=64)sessions.delete(sessions.keys().next().value);
 sessions.set(id,{game,mode});
 return true;
}
function abandon(id){return sessions.delete(id)}
function abandonAll(){sessions.clear()}
function persist(value,share){
 const old=alias;alias=value.trim();
 try{if(alias)localStorage.setItem(profileKey,alias);else localStorage.removeItem(profileKey);localStorage.removeItem(consentKey)}catch{}
 if(!alias||!share)revoke();
 else if(!profile){saveProfile({id:crypto.randomUUID(),key:crypto.randomUUID()});detailVisited=false;detailVisit()}
 else if(old!==alias){detail('profile_update')}
 refreshProfile()
}
try{const saved=localStorage.getItem(profileKey);if(validAlias(saved)&&saved.trim())alias=saved.trim();localStorage.removeItem(consentKey)}catch{}
profile=alias?readProfile():null;flushRevoke();
// Independent audience choice; no alias, game ID, profile key or IP supplied by client.
const audienceKey='remena-audience-opt-in-v1',audienceDeleteKey='remena-audience-pending-delete-v1';
let audienceSent=false,audienceQueue=Promise.resolve();
function audienceId(){try{const id=localStorage.getItem(audienceKey);return uuid.test(id||'')?id:null}catch{return null}}
function audienceCount(){const browser=audienceId();if(!enabled||!browser||audienceSent||navigator.globalPrivacyControl===true)return;audienceSent=true;audienceQueue=audienceQueue.then(()=>audienceId()===browser?requestDetail('/api/rx/count',{event:'load',page:'portal',device:deviceCategory(),browser}):false)}
function audienceFlush(){if(!enabled)return;let ids=[];try{ids=JSON.parse(localStorage.getItem(audienceDeleteKey)||'[]')}catch{}if(!Array.isArray(ids))return;
 for(const browser of ids.filter(x=>uuid.test(x)))audienceQueue=audienceQueue.then(async()=>{if(await requestDetail('/api/rx/delete',{browser})){try{const p=JSON.parse(localStorage.getItem(audienceDeleteKey)||'[]');localStorage.setItem(audienceDeleteKey,JSON.stringify(p.filter(x=>x!==browser)))}catch{}}});
}
function audienceSave(yes){let current=audienceId();if(yes&&!current&&enabled&&navigator.globalPrivacyControl!==true){try{localStorage.setItem(audienceKey,crypto.randomUUID());audienceCount()}catch{}}else if(!yes&&current){audienceSent=false;try{localStorage.removeItem(audienceKey);const p=JSON.parse(localStorage.getItem(audienceDeleteKey)||'[]');localStorage.setItem(audienceDeleteKey,JSON.stringify([...new Set([...p,current])]))}catch{}audienceFlush()}}
function openPrivacy(){
 const existing=document.getElementById('remena-privacy-settings');if(existing?.open)return;
 const el=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a};
 const d=el('dialog','remena-profile-dialog');d.id='remena-privacy-settings';d.setAttribute('aria-labelledby','remena-privacy-title');
 d.style.maxHeight='min(80dvh,620px)';d.style.overflowY='auto';d.style.overscrollBehavior='contain';
 const form=el('form'),title=el('h2'),intro=el('small');title.id='remena-privacy-title';title.textContent='Privacitat';intro.textContent='Les preferències es desen al moment. El joc funciona igual amb qualsevol opció.';
 const add=(name,description,checked,disabled,change)=>{
  const label=el('label','share-choice'),box=el('input'),note=el('small');box.type='checkbox';box.checked=checked;box.disabled=disabled;label.append(box,document.createTextNode(' '+name));note.textContent=description;box.addEventListener('change',()=>{change(box.checked);if(navigator.globalPrivacyControl===true&&!box.checked)box.disabled=true});form.append(label,note);
 };
 const gpc=navigator.globalPrivacyControl===true;
 form.append(title,intro);
 add('Recompte anònim de visites i xarxes', 'Comptem visites, tipus de dispositiu i xarxes aproximades. La IP s’incorpora a un resum del dia sense desar IPs ni identificadors; totals 30 dies. Desmarca per aturar el recompte bàsic. No afecta el joc ni les opcions voluntàries.',basicAllowed(),gpc,setBasic);
 add('Mostra’m a l’activitat de Remena! (opcional)',(alias?'':'Desa primer un àlies si vols activar-ho. ')+'Només si ho actives, l’administrador veurà l’àlies, les hores, els jocs i el tipus de dispositiu durant 30 dies. Desmarca per esborrar els detalls.',Boolean(profile),!alias||(gpc&&!profile),yes=>persist(alias,yes));
 add('Comptar navegadors i xarxes (opcional)','Si ho acceptes, un codi aleatori i la IP es converteixen al servidor en codis diferents cada dia. No es desa la IP ni es vincula amb l’àlies, Ciclocròs o altres dies. Retenció de 30 dies; desmarca per esborrar els detalls.',Boolean(audienceId()),gpc&&!audienceId(),audienceSave);
 if(gpc){const note=el('small');note.textContent='El navegador envia Global Privacy Control: els recomptes estan aturats.';form.append(note)}
 const done=el('button');done.type='submit';done.textContent='Fet';form.append(done);d.append(form);document.body.append(d);
 const focused=document.activeElement,close=()=>{d.close();d.remove();try{focused?.focus()}catch{}};
 form.addEventListener('submit',e=>{e.preventDefault();close()});d.addEventListener('cancel',e=>{e.preventDefault();close()});
 d.showModal();
}
function controls(container,required,onSave,onCancel){
 const el=(tag,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;return a};
 const form=el('form'),title=el('h2'),label=el('label'),input=el('input'),msg=el('small'),buttons=el('div','profile-buttons'),save=el('button'),remove=el('button');
 title.textContent=required?'Com et dius?':'El teu perfil';
 label.textContent='Àlies';input.type='text';input.placeholder='El teu àlies';input.maxLength=24;input.required=true;input.autocomplete='off';input.value=alias;label.append(input);
 save.type='submit';save.textContent=required?'Comença a jugar':'Desa';remove.type='button';remove.textContent=required?'Torna al menú':'Esborra el perfil';msg.setAttribute('role','status');
 input.addEventListener('input',()=>{input.setCustomValidity(validAlias(input.value)&&input.value.trim()?'':'Escriu un àlies: lletres, números, espais o _.-.');msg.textContent=''});
 form.addEventListener('submit',e=>{e.preventDefault();if(!validAlias(input.value)||!input.value.trim()){msg.textContent='Escriu un nom o àlies vàlid.';return}persist(input.value,Boolean(profile));onSave()});
 remove.addEventListener('click',()=>{if(!required){persist('',false);audienceSave(false)}onCancel()});
 buttons.append(save,remove);form.append(title,label,msg,buttons);
 if(!required){const link=el('button','privacy-link');link.type='button';link.textContent='Privacitat';link.style.cssText='justify-self:center;padding:3px 8px;min-height:36px;background:transparent;color:inherit;text-decoration:underline;border:0;box-shadow:none;font-size:12px';link.addEventListener('click',e=>{e.preventDefault();openPrivacy()});form.append(link)}
 container.append(form);return {reset:()=>{input.value=alias;input.setCustomValidity('');msg.textContent=''},input}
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
window.addEventListener('storage',e=>{if(e.key===profileKey||e.key===detailKey||e.key===null){try{const v=localStorage.getItem(profileKey);alias=validAlias(v)&&v.trim()?v.trim():''}catch{alias=''}const old=profile?.id;profile=alias?readProfile():null;if(old!==profile?.id)detailVisited=false;refreshProfile()}});
window.addEventListener('online',flushRevoke);
aggregateVisit();detailVisit();audienceFlush();audienceCount();window.addEventListener('online',audienceFlush);
document.addEventListener('click',trackExternal);
document.addEventListener('click',e=>{if(e.target.closest?.('[data-remena-privacy]')){e.preventDefault();openPrivacy()}});
window.RemenaTelemetry=Object.freeze({start,finish,abandon,abandonAll,mount,requireProfile,resume,openPrivacy});
})();
