/* Explicit, local-only Remena progress transfer. No fetch, no account API,
   no localStorage enumeration. Only account schema's eight offline adapters. */
(()=>{
'use strict';
const S=window.RemenaAccountSchema;if(!S)return;
const G=S.GAMES, ids=Object.keys(G), ALIAS='remena-player-alias-v1',BACKUP='remena-progress-import-undo-v1',FORMAT='remena-local-progress',MAX_BYTES=600000;
const allowedAlias=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=24&&/^[\p{L}\p{M}\p{N} _.-]+$/u.test(v);
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const raw=k=>localStorage.getItem(k);
const parsed=k=>{const x=raw(k);if(x===null)return null;return JSON.parse(x)};
const keysFor=id=>{const g=G[id];return id==='memory'?[g.key,'mem_last_idx']:g.legacy?[g.key,g.legacy]:[g.key]};
const snapshot=keys=>Object.fromEntries(keys.map(k=>[k,raw(k)]));
const unchanged=before=>Object.entries(before).every(([k,v])=>raw(k)===v);
const restore=values=>Object.entries(values).forEach(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v));
const isPlaying=()=>{const shell=document.querySelector('#taula-shell');return shell&&!shell.hidden};
const E=(tag,text='',cls='')=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const B=(text,fn,cls='')=>{const b=E('button',text,cls);b.type='button';b.addEventListener('click',fn);return b};
const stable=x=>JSON.stringify(x);
// S.sanitize creates a new allowlisted model. Redact ancillary user labels rather
// than exporting personal names. Portal alias is a separate, explicitly chosen field.
function portable(id,value){
 const v=S.sanitize(id,value);
 if(id==='memory'){
  v.name='Perfil importat';v.avatar='👤';
  const achievements=new Set(['first_win','combo_master','flash','immortal','elephant','champion','big_spender','millionaire']);v.unlockedAchievements=v.unlockedAchievements.filter(x=>achievements.has(x));
  if(v.leagueRivalsData)v.leagueRivalsData=v.leagueRivalsData.map((r,j)=>({...r,name:'Rival '+(j+1),avatar:'👤',rank:typeof r.rank==='number'||['rank-bronze','rank-silver','rank-gold','rank-platinum'].includes(r.rank)?r.rank:'rank-bronze'}));
 }
 if(id==='geo'){
  delete v.localAlias;
  const clean=ds=>ds.map(d=>d.map(m=>({...m,name:m.id==='player'?'Jugador':'Pilot '+m.id.slice(3)})));
  if(v.leagueWorld){v.leagueWorld.divisions=clean(v.leagueWorld.divisions);v.leagueWorld.history=v.leagueWorld.history.map(h=>({...h,divisions:clean(h.divisions)}))}
  if(v.cup){const names=new Map(v.cup.teams.map((n,j)=>[n,j?'Rival '+j:'Jugador']));const label=n=>{if(n===null)return null;if(!names.has(n))throw Error('MODEL_INVALID');return names.get(n)};v.cup.teams=v.cup.teams.map(label);v.cup.rounds=v.cup.rounds.map(round=>round.map(m=>({a:label(m.a),b:label(m.b),winner:label(m.winner)})))}
 }
 if(id==='botifarra'){const labels=new Set(['Delego','Oros','Copes','Espases','Bastos','Botifarra','Contro','Recontro','Sant Vicenç','Bé']);v.callLog=v.callLog.map(x=>({...x,label:labels.has(x.label)?x.label:'—'}))}
 if(id==='sudoku')for(const run of Object.values(v.runs))delete run.lastHint;
 return S.sanitize(id,v);
}
function local(id){
 const g=G[id],before=snapshot(keysFor(id));let content=null,source=g.key,note='';
 try{
  if(id==='memory'){const profiles=parsed(g.key),index=Number(raw('mem_last_idx')||0);content=Array.isArray(profiles)&&Number.isInteger(index)?profiles[index]||null:null;note=content?'Només el perfil seleccionat':''}
  else {content=parsed(g.key);if(content===null&&g.legacy){source=g.legacy;content=parsed(source)}}
  return {before,source,note,value:content===null?null:portable(id,content),invalid:false}
 }catch{return {before,source,note,value:null,invalid:true}}
}
function validateFile(v){
 if(!plain(v)||Object.keys(v).some(k=>!['format','version','games','alias'].includes(k))||v.format!==FORMAT||v.version!==1||!plain(v.games))throw Error('Aquesta còpia no és compatible.');
 const models={};for(const [id,value] of Object.entries(v.games)){if(!Object.hasOwn(G,id))throw Error('La còpia conté un joc no compatible.');try{models[id]=portable(id,value)}catch{throw Error('La còpia de '+G[id].title+' no és vàlida.')}}
 const alias=Object.hasOwn(v,'alias')?v.alias:null;if(alias!==null&&!allowedAlias(alias))throw Error('L’àlies de la còpia no és vàlid.');
 if(!Object.keys(models).length&&!alias)throw Error('La còpia no conté progrés compatible.');
 return {format:FORMAT,version:1,games:models,...(alias?{alias}:{})}
}
function select(label,note,checked,disabled=false){
 const row=E('label','','rpm-row'),box=E('input'),txt=E('div'),h=E('b',label),d=E('small',note);box.type='checkbox';box.checked=checked;box.disabled=disabled;txt.append(h,d);row.append(box,txt);return {row,box}
}
let dialog,body,title,status;
function info(t,error=false){status.textContent=t;status.dataset.error=String(error)}
function show(t){title.textContent=t;body.replaceChildren();status=E('p','','rpm-status');status.setAttribute('role','status');body.append(status)}
function actions(...buttons){const row=E('div','','rpm-actions');row.append(...buttons);body.append(row)}
function note(){return E('p','Només es transfereixen els 8 jocs compatibles. Enfonsa la flota, L’Impostor, La Veu al Revés, Paraula prohibida, Les aventures de la Bruna, partides en línia, gravacions, comptes i estadístiques no s’inclouen.','rpm-note')}
function home(){
 show('Trasllada el progrés');
 body.append(E('p','Descarrega una còpia del progrés d’aquest navegador i importa-la a l’altre. No s’envia res al servidor ni s’esborra l’original.'));
 body.append(B('Descarrega una còpia',exportView,'rpm-primary'),B('Importa una còpia',importView,'rpm-primary'));
 const host=location.hostname,other=host==='moletgj.github.io'?'https://remena-play.vivid-parallelogram.workers.dev/':'https://moletgj.github.io/brisca/';
 const link=E('a',host==='moletgj.github.io'?'Obre el nou Remena!':'Obre el Remena! anterior');link.href=other;link.target='_blank';link.rel='noopener noreferrer';
 const step=E('p','1. Descarrega la còpia. 2. Obre l’altra adreça. 3. Torna a Perfil → Trasllada el progrés i importa-la.','rpm-note');step.append(document.createElement('br'),link);body.append(step,note());
 if(raw(BACKUP))body.append(B('Desfés la darrera importació',undoView));
}
function exportView(){
 show('Descarrega una còpia');const items={};
 body.append(E('p','Tria els jocs que vols transferir. El fitxer queda guardat al teu dispositiu.'));
 for(const id of ids){const snap=local(id),item=select(G[id].title,snap.value?(snap.note||'Progrés disponible'):snap.invalid?'Versió no compatible':'Sense progrés',!!snap.value,!snap.value);items[id]={...item,snap};body.append(item.row)}
 const alias=raw(ALIAS),aliasChoice=select('Inclou l’àlies del perfil',allowedAlias(alias)?'Opcional: '+alias:'No hi ha cap àlies vàlid',false,!allowedAlias(alias));body.append(aliasChoice.row,note());
 actions(B('Torna',home),B('Descarrega',()=>{
  try{
   if(isPlaying())throw Error('Torna a Remena! abans de descarregar una còpia.');
   const games={};for(const [id,item] of Object.entries(items))if(item.box.checked){if(!unchanged(item.snap.before))throw Error('El progrés ha canviat. Torna a obrir aquesta pantalla.');games[id]=item.snap.value}
   if(aliasChoice.box.checked&&raw(ALIAS)!==alias)throw Error('L’àlies ha canviat. Torna a obrir aquesta pantalla.');
   const data=validateFile({format:FORMAT,version:1,games,...(aliasChoice.box.checked?{alias}:{})});
   const text=JSON.stringify(data);if(new TextEncoder().encode(text).length>MAX_BYTES)throw Error('La còpia és massa gran.');
   const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=E('a');a.href=url;a.download='remena-progres-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);info('Còpia preparada. Desa el fitxer i importa’l a l’altra adreça.');
  }catch(e){info(e.message,true)}
 },'rpm-primary'))
}
function importView(){
 show('Importa una còpia');body.append(E('p','Selecciona un fitxer remena-progres.json que hagis descarregat. Abans d’aplicar-lo veuràs quines dades es canviaran.'));
 const input=E('input','','rpm-file');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Fitxer de progrés');
 input.addEventListener('change',async()=>{const f=input.files?.[0];if(!f)return;try{if(f.size>MAX_BYTES)throw Error('El fitxer és massa gran.');const data=validateFile(JSON.parse(await f.text()));previewImport(data)}catch(e){info(e instanceof SyntaxError?'El fitxer no és JSON vàlid.':e.message,true)}});body.append(input);actions(B('Torna',home));
}
function previewImport(data){
 show('Revisa la còpia');body.append(E('p','Els jocs amb dades diferents d’aquest navegador es deixen desmarcats. Marca’ls només si els vols substituir.'));
 const items={};for(const [id,value] of Object.entries(data.games)){const snap=local(id),g=G[id],has=Object.values(snap.before).some(v=>v!==null),same=snap.value&&stable(snap.value)===stable(value),memory=id==='memory';let detail=same?'El mateix progrés: no cal importar':memory?'S’afegeix un perfil nou; no elimina els perfils actuals':has?'Ja hi ha progrés local: substituir-lo requereix confirmació':'No hi ha progrés local: es pot afegir';const item=select(g.title,detail,!same&&(!has||memory),!!same);items[id]={...item,snap,value};body.append(item.row)}
 let aliasChoice=null,aliasBefore=null;if(data.alias){aliasBefore=raw(ALIAS);aliasChoice=select('Àlies del perfil · '+data.alias,aliasBefore&&aliasBefore!==data.alias?'Substituiria l’àlies actual; opcional':'Opcional',false,aliasBefore===data.alias);body.append(aliasChoice.row)}
 actions(B('Cancel·la',home),B('Revisa i confirma',()=>{
  const selected=Object.entries(items).filter(([,v])=>v.box.checked).map(([id,v])=>({id,snap:v.snap,value:v.value}));
  const useAlias=!!aliasChoice?.box.checked;if(!selected.length&&!useAlias){info('Tria almenys un joc o l’àlies.',true);return}
  confirmImport(selected,useAlias?{value:data.alias,before:aliasBefore}:null);
 },'rpm-primary'))
}
function distinctMemoryName(profiles){let name='Perfil importat',n=1;while(profiles.some(x=>x?.name===name))name='Perfil importat '+(++n);return name}
function planImport(selected,aliasPlan){
 if(isPlaying())throw Error('Torna al menú de Remena abans d’importar.');
 const before={},after={};
 for(const {id,snap,value} of selected){if(!unchanged(snap.before))throw Error('El progrés local ha canviat. Torna a revisar la còpia.');Object.assign(before,snap.before);const g=G[id],safe=portable(id,value);
  if(id==='memory'){let users=parsed(g.key)||[];if(!Array.isArray(users)||users.length>=40)throw Error('No podem afegir més perfils al Memory. No hem canviat cap dada.');safe.name=distinctMemoryName(users);users.push(safe);after[g.key]=JSON.stringify(users);after.mem_last_idx=String(users.length-1)}
  else{after[id==='conquesta'&&safe.version!==3?g.legacy:g.key]=JSON.stringify(safe)}
 }
 if(aliasPlan){if(raw(ALIAS)!==aliasPlan.before)throw Error('L’àlies local ha canviat. Torna a revisar la còpia.');before[ALIAS]=aliasPlan.before;after[ALIAS]=aliasPlan.value}
 // Only actually changed keys, not other game slots.
 return {before:Object.fromEntries(Object.keys(after).map(k=>[k,before[k]])),after}
}
function confirmImport(selected,aliasPlan){
 show('Confirma la importació');body.append(E('p','Aplicaràs aquestes dades al navegador actual. No es tocarà l’altra adreça. Conservarem una còpia local dels valors substituïts.'));
 for(const {id,snap} of selected)body.append(E('p',G[id].title+(id==='memory'?' · afegeix perfil':Object.values(snap.before).some(v=>v!==null)?' · substitueix progrés local':' · afegeix progrés'),'rpm-note'));
 if(aliasPlan)body.append(E('p','Àlies · '+aliasPlan.value,'rpm-note'));
 actions(B('Cancel·la',home),B('Sí, importa',()=>{
  try{
   const plan=planImport(selected,aliasPlan),oldBackup=raw(BACKUP);
   // Fail before writes if local undo storage unavailable. Roll back only touched
   // allowlisted keys if a later quota error occurs.
   localStorage.setItem(BACKUP,JSON.stringify(plan));try{restore(plan.after)}catch(e){restore(plan.before);if(oldBackup===null)localStorage.removeItem(BACKUP);else localStorage.setItem(BACKUP,oldBackup);throw e}
   show('Progrés importat');body.append(E('p','Les dades s’han importat a aquest navegador. L’original es conserva. Actualitza Remena! per aplicar també l’àlies i els menús.'));
   actions(B('Tanca',()=>dialog.close()),B('Actualitza Remena!',()=>location.reload(),'rpm-primary'))
  }catch(e){info(e.message,true)}
 },'rpm-primary'))
}
function undoView(){
 show('Desfés la importació');body.append(E('p','Només es recuperarà l’estat anterior dels jocs importats si encara no els has modificat. No es tocarà l’altra adreça.'));
 actions(B('Cancel·la',home),B('Sí, desfés',()=>{
  try{if(isPlaying())throw Error('Torna al menú principal abans de desfer.');
   const plan=parsed(BACKUP),allowed=new Set([ALIAS,...ids.flatMap(keysFor)]);
   if(!plain(plan)||!plain(plan.before)||!plain(plan.after)||Object.keys(plan.before).length===0||Object.keys(plan.before).length!==Object.keys(plan.after).length||Object.keys(plan.before).some(k=>!allowed.has(k)||!Object.hasOwn(plan.after,k)||plan.before[k]!==null&&typeof plan.before[k]!=='string'||typeof plan.after[k]!=='string'))throw Error('La còpia local no és vàlida.');
   if(!unchanged(plan.after))throw Error('Has modificat el progrés després de la importació. No el substituirem.');
   try{restore(plan.before)}catch(e){restore(plan.after);throw e}localStorage.removeItem(BACKUP);show('Importació desfeta');actions(B('Tanca',()=>dialog.close()),B('Actualitza Remena!',()=>location.reload(),'rpm-primary'))
  }catch(e){info(e.message,true)}
 },'rpm-primary'))
}
function open(){
 if(isPlaying())return;const profile=document.querySelector('.remena-profile');if(profile)profile.open=false;
 if(!dialog){dialog=E('dialog','','remena-progress-dialog');dialog.setAttribute('aria-labelledby','rpm-title');const header=E('header','','rpm-head');title=E('h2','Trasllada el progrés');title.id='rpm-title';const close=B('×',()=>dialog.close());close.setAttribute('aria-label','Tanca');header.append(title,close);body=E('div','','rpm-body');dialog.append(header,body);document.body.append(dialog)}
 home();if(!dialog.open)dialog.showModal()
}
function mount(){const f=document.querySelector('.remena-profile form');if(!f||f.querySelector('.migration-open'))return;const b=B('Trasllada el progrés',open,'migration-open');f.append(b)}
window.RemenaProgressMigration=Object.freeze({open});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
})();
