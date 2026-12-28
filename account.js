(()=>{
'use strict';
const S=window.RemenaAccountSchema;if(!S)return;
const GAMES=S.GAMES, RECOVERY='remena-account-local-recovery-v1';
const endpoint=(()=>{try{const u=new URL(window.REMENA_ACCOUNT_CONFIG?.endpoint||'');if(u.username||u.password||u.search||u.hash||u.pathname!=='/v1')return '';if(u.protocol==='https:'||(['localhost','127.0.0.1'].includes(location.hostname)&&['localhost','127.0.0.1'].includes(u.hostname)&&u.protocol==='http:'))return u.href}catch{}return ''})();
const err={UNAVAILABLE:'El servei al núvol no està disponible. La partida local es conserva.',AUTH:'La sessió ha caducat. Torna a iniciar-la.',INPUT:'Revisa el nom i la contrasenya.',CREDENTIALS:'Nom, contrasenya o codi de recuperació incorrectes.',TAKEN:'Aquest nom d’usuari ja està ocupat. Tria’n un altre.',RATE:'Massa intents o desaments seguits. Espera una estona.',CONFLICT:'Hi ha una còpia més recent d’un altre dispositiu. Revisa-la abans de substituir-la.',SCHEMA:'Aquesta versió de la partida no és compatible; no s’ha modificat res.',NO_SAVE:'Encara no hi ha cap còpia al núvol.',ORIGIN:'Aquesta adreça del portal no està autoritzada.',RANK_UNAVAILABLE:'La classificació no està disponible.',RANK_PENDING_REMOVE:'La retirada del rànquing encara està pendent; no es publicaran més puntuacions. Torna-ho a provar.',RANK_PENDING_SCORE:'El resultat encara s’està enviant al rànquing.',OPT_IN:'Tria i confirma un pseudònim públic abans de participar.',ALIAS:'Tria un pseudònim públic de 2 a 20 caràcters, diferent del nom del compte.',EXPIRED:'El repte ha caducat. Comença’n un de nou.',NO_CHALLENGE:'No hi ha cap repte actiu.',STEP:'La pregunta ha canviat. Recupera el repte.',LIMIT:'Ja has fet vuit reptes classificatoris avui.'};
const E=(tag,text='',cls='')=>{const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x};
const btn=(label,fn,cls='')=>{const x=E('button',label,cls);x.type='button';x.onclick=fn;return x};
const small=t=>E('p',t,'small');
let dialog,body,title,status,user=null,busy=false,currentMeta={},generation=0;
function message(t,problem=false){if(!status)return;status.hidden=!t;status.textContent=t||'';status.dataset.error=String(problem)}
function fail(e){if(e.code==='AUTH'){user=null;auth('login');message(err.AUTH,true)}else message(err[e.code]||e.message||err.UNAVAILABLE,true)}
async function api(action,p={}){
 if(!endpoint)throw Object.assign(Error(err.UNAVAILABLE),{code:'UNAVAILABLE'});
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),16000);
 try{
  const res=await fetch(endpoint,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctl.signal,body:JSON.stringify({action,...p,...(user&&action!=='status'&&action!=='register'&&action!=='login'&&action!=='recover'?{expectedUser:user}:{})})});let d;try{d=await res.json()}catch{throw Object.assign(Error(err.UNAVAILABLE),{code:'UNAVAILABLE'})}
  if(!res.ok||!d.ok)throw Object.assign(Error(err[d.code]||err.UNAVAILABLE),{code:d.code,current:d.current});return d;
 }catch(e){if(e.code)throw e;throw Object.assign(Error(err.UNAVAILABLE),{code:'UNAVAILABLE'})}
 finally{clearTimeout(timeout)}
}
async function run(fn){
 if(busy)return;busy=true;const g=generation;let buttons=[...dialog.querySelectorAll('button')];buttons.forEach(x=>{x.dataset.wasDisabled=String(x.disabled);x.disabled=true});message('Un moment…');
 try{await fn(g)}catch(e){if(dialog?.open)fail(e)}
 finally{busy=false;buttons.forEach(x=>{x.disabled=x.dataset.wasDisabled==='true';delete x.dataset.wasDisabled})}
}
const stable=x=>JSON.stringify(x);
const parse=(k,fallback=null)=>{try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}};
const raw=(k)=>localStorage.getItem(k);
const activeGame=()=>{const shell=document.querySelector('#taula-shell');return shell&&!shell.hidden};
function localSnapshot(game){
 const g=GAMES[game], keys=[g.key];if(g.legacy)keys.push(g.legacy);if(game==='memory')keys.push('mem_last_idx');
 const before=Object.fromEntries(keys.map(k=>[k,raw(k)]));let data=null,source=g.key,note='';
 if(game==='memory'){const profiles=parse(g.key,[]),idx=Number(raw('mem_last_idx')||0);data=Array.isArray(profiles)&&Number.isInteger(idx)?profiles[idx]||null:null;if(data)note=data.name||'Perfil local'}
 else{data=parse(g.key);if(!data&&g.legacy){source=g.legacy;data=parse(g.legacy)}}
 let value=null,incompatible=false;
 if(data!==null){try{value=S.sanitize(game,data)}catch{incompatible=true}}
 return {value,before,source,note,incompatible};
}
function backup(game,snap){
 const bank=parse(RECOVERY,{});bank[game]={at:Date.now(),before:snap.before};
 // Never send this local recovery bank to the server.
 localStorage.setItem(RECOVERY,JSON.stringify(bank));
}
function ensureUnchanged(snap){if(Object.entries(snap.before).some(([k,v])=>raw(k)!==v))throw Error('La partida local ha canviat en una altra pestanya. Torna-ho a revisar.')}
function applyLocal(game,value,snap){
 if(activeGame())throw Error('Torna al menú de Remena abans de restaurar una partida.');
 const g=GAMES[game],safe=S.sanitize(game,value);ensureUnchanged(snap);
 if(game==='memory'){
  const users=parse(g.key,[]);if(!Array.isArray(users))throw Error('No podem restaurar els perfils locals.');
  const idx=Number(raw('mem_last_idx')||0);
  // Only current explicitly selected memory profile may be replaced. If names differ, add a separate user.
  if(users[idx]&&users[idx].name===safe.name){users[idx]=safe;backup(game,snap);try{localStorage.setItem(g.key,JSON.stringify(users));localStorage.setItem('mem_last_idx',String(idx))}catch(e){rollback(snap.before);throw e}return 'Perfil seleccionat restaurat.'}
  if(users.length>=40)throw Error('Ja hi ha 40 perfils al Memory. No hem substituït cap perfil.');
  users.push(safe);backup(game,snap);
  try{localStorage.setItem(g.key,JSON.stringify(users));localStorage.setItem('mem_last_idx',String(users.length-1))}catch(e){rollback(snap.before);throw e}return 'Perfil recuperat com a perfil nou del Memory.';
 }
 backup(game,snap);
 localStorage.setItem(game==='conquesta'&&safe.version!==3?g.legacy:g.key,JSON.stringify(safe));
 return game==='conquesta'&&safe.version!==3&&snap.before[g.key]?'Còpia antiga recuperada a l’Arxiu de Conquesta.':'Còpia restaurada. Obre el joc per continuar.';
}
function rollback(before){Object.entries(before).forEach(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v))}
function date(t){try{return new Date(t).toLocaleString('ca-ES',{dateStyle:'short',timeStyle:'short'})}catch{return '—'}}
function frame(h){generation++;title.textContent=h;body.replaceChildren();status=E('div','','ra-status');status.setAttribute('role','status');status.hidden=true;body.append(status);return generation}
function label(form,t,input){const l=E('label',t);l.append(input);form.append(l)}
function field(type,auto){const x=E('input');x.type=type;if(auto)x.autocomplete=auto;x.required=true;return x}
function mkform(){const f=E('form');f.autocomplete='on';return f}
function submit(t){const x=E('button',t,'ra-primary');x.type='submit';return x}
function notice(){return small('El núvol és opcional. Només s’hi envien les còpies que confirmes. No s’hi copien invitacions, claus de partides en línia, estadístiques de seguiment ni gravacions. El compte s’elimina al cap d’un any sense ús.')}
function finishAuth(d,g){
 if(g!==generation)return;
 // Confirm cookie before offering any upload. Cross-site/partitioned-cookie blocking is not bypassed.
 return api('status').then(st=>{if(g!==generation)return;user=st.active&&st.username===d.username?st.username:null;if(d.recoveryCode)recoveryReceipt(d.recoveryCode,!!user);else if(user)return dashboard();else{auth('login');message('El navegador no ha acceptat la galeta segura del compte. No s’ha sincronitzat cap partida.',true)}}).catch(()=>{if(g===generation){if(d.recoveryCode)recoveryReceipt(d.recoveryCode,false);else fail({code:'UNAVAILABLE'})}})
}
function recoveryReceipt(code,ok){
 frame('La teva clau de recuperació');body.append(E('h3','Guarda aquesta clau'),E('p','És l’única manera de recuperar el compte si oblides la contrasenya. No la comparteixis i guarda-la fora del mòbil.'),E('code',code,'ra-code'));
 const r=E('div','','ra-row'),copy=btn('Copia la clau',async()=>{try{await navigator.clipboard.writeText(code);message('Clau copiada. Enganxa-la ara en un lloc segur.')}catch{message('Mantén premuda la clau per copiar-la.',true)}});
 r.append(copy,btn('Ja l’he guardada',()=>{if(ok&&user)run(()=>dashboard());else auth('login')},'ra-gold'));body.append(r);
 if(!ok)message('El compte no està connectat en aquest navegador. Guarda igualment la clau i torna a iniciar sessió.',true)
}
function auth(mode='login'){
 user=null;frame(mode==='register'?'Crea un compte':mode==='recover'?'Recupera el compte':'El teu compte Remena');
 body.append(E('div','☁  El teu progrés, a qualsevol dispositiu.','ra-info'));
 if(!endpoint){body.append(E('p','Les còpies al núvol són al nou portal Remena!. Pots seguir jugant aquí i traslladar-hi el progrés quan vulguis.'));const a=E('a','Obre el nou Remena!','ra-primary');a.href='https://remena-play.vivid-parallelogram.workers.dev/';a.rel='noopener';body.append(a,notice());localUndoButton();return}
 const f=mkform(),u=field('text','username');u.maxLength=24;u.minLength=3;u.pattern='[a-zA-Z0-9][a-zA-Z0-9._\\-]{2,23}';u.autocapitalize='none';u.spellcheck=false;u.placeholder='pilot_7';
 label(f,'Nom d’usuari únic',u);
 const p=field('password',mode==='login'?'current-password':'new-password');p.maxLength=200;if(mode!=='login')p.minLength=15;label(f,mode==='recover'?'Nova contrasenya':'Contrasenya',p);
 let code,adult,confirmPassword;
 if(mode==='recover'){code=field('text','off');code.maxLength=64;code.minLength=64;code.pattern='[0-9a-fA-F]{64}';code.autocapitalize='none';code.spellcheck=false;label(f,'Clau de recuperació',code)}
 if(mode!=='login'){confirmPassword=field('password','new-password');label(f,'Repeteix la contrasenya',confirmPassword);f.append(small('Fes servir un pseudònim, no el nom real, i una frase de 15 caràcters o més. No cal donar cap correu electrònic.'));const tick=E('label','','tick');adult=E('input');adult.type='checkbox';adult.required=true;tick.append(adult,document.createTextNode('Aquest compte el crea o gestiona una persona adulta.'));f.append(tick)}
 f.append(submit(mode==='register'?'Crea el compte':mode==='recover'?'Canvia contrasenya':'Inicia sessió'));body.append(f);
 const links=E('div','','ra-row');if(mode!=='register')links.append(btn('Crea un compte',()=>auth('register'),'ra-gold'));if(mode!=='login')links.append(btn('Ja tinc compte',()=>auth('login')));if(mode!=='recover')links.append(btn('He oblidat la contrasenya',()=>auth('recover')));body.append(links,notice());localUndoButton();
 f.onsubmit=e=>{e.preventDefault();if(confirmPassword&&confirmPassword.value!==p.value){message('Les dues contrasenyes no coincideixen.',true);return}const args={username:u.value,password:p.value};if(code)args.code=code.value.toLowerCase();p.value='';if(confirmPassword)confirmPassword.value='';if(code)code.value='';run(async g=>{const ans=await api(mode,args);await finishAuth(ans,g)})}
}
function verifyUser(st){if(!st.active||!user||st.username!==user)throw Object.assign(Error(err.AUTH),{code:'AUTH'})}
function slotTile(game,meta){
 const snap=localSnapshot(game),has=meta&&!meta.deleted,tile=E('section','','ra-tile'),h=E('h3',GAMES[game].title);h.append(E('span',has?'Al núvol':'Local','tag'));tile.append(h,small(GAMES[game].desc));
 const dl=E('dl');for(const [heading,value] of [['En aquest mòbil',snap.incompatible?'Versió no compatible':snap.value?'Desada'+(snap.note?' · '+snap.note:''):'Sense dades'],['Al núvol',has?date(meta.updated):'Sense còpia']]){const div=E('div'),dt=E('dt',heading),dd=E('dd',value);div.append(dt,dd);dl.append(div)}tile.append(dl);
 const row=E('div','','ra-row'),up=btn(has?'Actualitza còpia':'Guarda al núvol',()=>reviewSave(game,meta,snap),'ra-primary'),down=btn('Recupera al mòbil',()=>run(()=>reviewRestore(game,meta)),'ra-gold');up.disabled=!snap.value;down.disabled=!has;row.append(up,down);tile.append(row);
 if(has)tile.append(btn('Esborra només aquesta còpia del núvol',()=>reviewDeleteSave(game,meta),'ra-danger'));return tile
}
async function dashboard(){
 const g=frame('Les teves partides');const st=await api('status');if(g!==generation)return;verifyUser(st);
 const p=await api('list');if(g!==generation)return;currentMeta=p.saves||{};body.append(E('h3','Hola, '+user+'!'),small('Les partides locals es guarden com sempre. Tria els jocs que vols copiar o recuperar:'));
 for(const game of Object.keys(GAMES))body.append(slotTile(game,currentMeta[game]));
 body.append(small('Enfonsa la flota, L’Impostor, La Veu al Revés, Paraula prohibida, partides multijugador en curs i Les aventures de la Bruna encara no admeten còpies al núvol.'));
 localUndoButton();
 const row=E('div','','ra-row ra-foot');row.append(btn('Tanca sessió',()=>run(async()=>{await api('logout');user=null;auth();message('Sessió tancada. Les partides locals es conserven.')})),btn('Elimina el compte',deleteAccount,'ra-danger'));body.append(row,notice());
}
function confirmView(h,txt,action,accept,cls='ra-primary'){
 frame(h);body.append(E('p',txt),small('No es modifiquen les partides d’altres jocs.'));
 const r=E('div','','ra-row');r.append(btn('Cancel·la',()=>run(()=>dashboard())),btn(accept,()=>run(action),cls));body.append(r)
}
function reviewSave(game,meta,snap){
 if(!snap.value)return;const has=meta&&!meta.deleted;
 confirmView('Guarda '+GAMES[game].title,(has?'Substituiràs la còpia del núvol del '+date(meta.updated)+' per les dades d’aquest mòbil. ':'Crearàs una còpia al núvol amb les dades d’aquest mòbil. ')+(snap.note?'Perfil: '+snap.note+'. ': '')+'Ho confirmes?',async()=>{ensureUnchanged(snap);try{await api('write',{game,expectedRevision:meta?.revision??0,schema:1,value:snap.value})}catch(e){if(e.code==='CONFLICT'){await dashboard();message(err.CONFLICT,true);return}throw e}await dashboard();message('Còpia desada al núvol. Les dades locals es conserven.')},has?'Substitueix la còpia':'Sí, guarda')
}
async function reviewRestore(game,meta){
 const snap=localSnapshot(game),p=await api('read',{game});if(p.revision!==meta.revision){await dashboard();message(err.CONFLICT,true);return}
 const val=S.sanitize(game,p.value);let t='Recuperaràs la còpia del '+date(p.updated)+'. ';
 if(game==='memory')t+='Només es recuperarà el perfil '+val.name+'. Si el perfil seleccionat té un altre nom, s’afegirà com a perfil nou.';
 else if(snap.value||snap.incompatible)t+='La partida local actual es substituirà, però en conservarem una còpia anterior en aquest mòbil.';
 else t+='La podràs continuar quan obris el joc.';
 confirmView('Recupera '+GAMES[game].title,t,async()=>{const remote=await api('read',{game});if(remote.revision!==p.revision){await dashboard();message(err.CONFLICT,true);return}const outcome=applyLocal(game,val,snap);await dashboard();message(outcome)},'Sí, recupera','ra-gold')
}
function reviewDeleteSave(game,meta){confirmView('Esborra aquesta còpia','Eliminaràs la còpia al núvol de '+GAMES[game].title+'. La partida d’aquest mòbil no s’esborrarà.',async()=>{try{await api('deleteSave',{game,expectedRevision:meta.revision})}catch(e){if(e.code==='CONFLICT'){await dashboard();message(err.CONFLICT,true);return}throw e}await dashboard();message('Còpia al núvol eliminada.')},'Elimina còpia','ra-danger')}
function deleteAccount(){
 frame('Elimina el compte');body.append(E('p','Això eliminarà el compte i totes les còpies al núvol. Les partides guardades en aquest mòbil no es tocaran. Confirma la contrasenya.'));const f=mkform(),p=field('password','current-password');label(f,'Contrasenya',p);const r=E('div','','ra-row');r.append(btn('Cancel·la',()=>run(()=>dashboard())),submit('Elimina definitivament'));f.append(r);body.append(f);f.onsubmit=e=>{e.preventDefault();const password=p.value;p.value='';run(async()=>{try{await api('delete',{password})}catch(e){if(e.code==='RANK_PENDING_REMOVE'){message('El compte i les còpies encara no s’han eliminat: la retirada de la classificació és pendent. Torna-ho a provar.',true);return}throw e}user=null;auth();message('Compte i còpies al núvol eliminats. Les partides locals es conserven.')})}
}
function localUndoButton(){
 const bank=parse(RECOVERY,{});if(!Object.keys(bank).some(k=>Object.hasOwn(GAMES,k)))return;
 body.append(btn('Recupera una còpia local anterior',()=>{frame('Còpies locals anteriors');body.append(small('Només són còpies d’aquest mòbil. No s’envien al núvol. Recuperar-ne una desfà la restauració d’aquell joc.'));
 for(const game of Object.keys(bank)){if(!Object.hasOwn(GAMES,game))continue;body.append(btn(GAMES[game].title+' · '+date(bank[game].at),()=>{const b=bank[game];frame('Desfés la restauració');body.append(E('p','Substituiràs la partida local actual per la còpia local anterior de '+GAMES[game].title+'.'),btn('Confirma',()=>{if(activeGame()){message('Torna al menú del joc abans de restaurar.',true);return}try{const next=localSnapshot(game);const allow=Object.keys(next.before);if(!b.before||Object.keys(b.before).length!==allow.length||Object.keys(b.before).some(k=>!allow.includes(k)||b.before[k]!==null&&typeof b.before[k]!=='string'))throw Error('Còpia malmesa');backup(game,next);rollback(b.before);message('Còpia local recuperada.')}catch{message('No hem pogut recuperar la còpia anterior.',true)}},'ra-gold'),btn('Torna',()=>user?run(()=>dashboard()):auth()))} ))}body.append(btn('Torna',()=>user?run(()=>dashboard()):auth()))}));
}
function open(){
 if(activeGame()){return}
 const details=document.querySelector('.remena-profile');if(details)details.open=false;
 if(!dialog){dialog=E('dialog','','remena-account-dialog');dialog.setAttribute('aria-labelledby','ra-head-title');const header=E('header','','ra-head'),seal=E('span','☁','ra-seal'),txt=E('div'),close=btn('×',()=>{if(!busy){generation++;dialog.close()}});close.setAttribute('aria-label','Tanca');title=E('h2','Compte Remena');title.id='ra-head-title';txt.append(title,E('p','Remena! · Perfil personal'));header.append(seal,txt,close);body=E('div','','ra-body');dialog.append(header,body);document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy){generation++;dialog.close()}})}
 dialog.showModal();if(!endpoint){auth();return}
 frame('El teu compte Remena');run(async g=>{const st=await api('status');if(g!==generation)return;if(st.active){user=st.username;await dashboard()}else auth()})
}
function mount(){const f=document.querySelector('.remena-profile form');if(!f||f.querySelector('.account-open'))return;const b=btn('☁  Guarda al núvol · Compte',open,'account-open');const heading=f.querySelector('h2');if(heading)heading.after(b);else f.prepend(b)}
// Minimal first-party bridge. Same-origin game iframe uses it only on a user action.
async function rankStatus(){
 if(!endpoint)return{available:false,active:false,optedIn:false,publicAlias:null};
 const st=await api('status');user=st.active?st.username:null;
 if(!st.rankAvailable||!st.active)return{available:st.rankAvailable===true,active:st.active===true,optedIn:false,publicAlias:null};
 const result=await api('rankStatus');return{available:true,active:true,optedIn:result.optedIn===true,publicAlias:result.publicAlias||null};
}
async function rankAuthenticated(action,data={}){if(!user){const st=await rankStatus();if(!st.active)throw Object.assign(Error(err.AUTH),{code:'AUTH'});if(!st.available)throw Object.assign(Error(err.RANK_UNAVAILABLE),{code:'RANK_UNAVAILABLE'})}
 try{return await api(action,data)}catch(e){if(e.code==='AUTH')user=null;throw e}
}
window.RemenaRanked=Object.freeze({
 status:rankStatus,
 optIn:alias=>rankAuthenticated('rankOptIn',{alias,explicitPublish:true}),
 optOut:()=>rankAuthenticated('rankOptOut'),
 board:period=>api('rankBoard',{period}),
 start:()=>rankAuthenticated('rankStart'),
 resume:async()=>{const r=await rankAuthenticated('rankResume');return Object.hasOwn(r,'challenge')&&r.challenge===null?null:r},
 answer:(challenge,index,choice)=>rankAuthenticated('rankAnswer',{challenge,index,choice}),
 openAccount:()=>{if(activeGame())return false;open();return true}
});
mount();new MutationObserver(mount).observe(document.getElementById('remena-privacy')||document.body,{childList:true,subtree:true});
})();
