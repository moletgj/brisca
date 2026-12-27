(function(){
'use strict';
const $=id=>document.getElementById(id);
const endpoint=window.REMENA_STATS_ENDPOINT;let token='',expiry=0,timer=0;
const names={brisca:'Brisca',botifarra:'Botifarra',impostor:'L’Impostor',veu:'La Veu al Revés',paraula:'Paraula prohibida',conquesta:'Conquesta',farkle:'Farkle',memory:'Memory Colibrí',flota:'Enfonsa la flota!',qui:'Qui s’amaga?',sudoku:'Sudoku de fruites',bruna:'Les aventures de la Bruna',external:'Entrada externa',game_open:'Entrades externes',solo:'Contra IA','online-host':'En línia · amfitrió','online-guest':'En línia · convidat',local:'Un dispositiu',visit:'Visita',game_start:'Partida iniciada',game_finish:'Partida acabada'};
const n=x=>names[x]||'—';
const localTime=ts=>new Date(ts).toLocaleTimeString('ca-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const madridDay=ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
let profileRequest=0,detailRequest=0,selectedAlias='';
const dayInput=$('profileDay');dayInput.value=madridDay(Date.now());dayInput.max=dayInput.value;dayInput.min=madridDay(Date.now()-30*86400000);
function hideDetail(){detailRequest++;selectedAlias='';$('profileDetail').hidden=true;$('profileEvents').replaceChildren();$('profileTitle').textContent='';$('detailStatus').textContent=''}
async function query(path,data){
 if(!token||Date.now()>=expiry){logout('Sessió caducada.');throw Error('expired')}
 const r=await fetch(endpoint+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(r.status===401){logout('Sessió caducada.');throw Error('expired')}
 if(!r.ok)throw Error('unavailable');return r.json()
}
function renderProfiles(data){
 const totals=data.totals||{},profiles=data.profiles||[];
 $('profileSummary').replaceChildren();$('profileChart').replaceChildren();$('profiles').replaceChildren();
 for(const [k,label] of [['devices','Navegadors diferents'],['aliases','Àlies diferents'],['visits','Càrregues del portal'],['starts','Partides iniciades']]){
  const el=document.createElement('div'),b=document.createElement('b'),span=document.createElement('span');el.className='card';b.textContent=totals[k]||0;span.textContent=label;el.append(b,span);$('profileSummary').append(el)
 }
 $('browserCards').replaceChildren();$('browserStatus').textContent='';
 if(Array.isArray(data.browsers)){
  for(const p of data.browsers){
   const el=document.createElement('article'),title=document.createElement('header'),btn=document.createElement('button'),kind=document.createElement('span'),activity=document.createElement('p'),games=document.createElement('p');
   el.className='browser-card';btn.className='profile-link';btn.type='button';btn.textContent=p.alias;btn.onclick=()=>loadDetail(p.alias,p.browser);
   kind.className='device';kind.textContent=device(p.device)+' · #'+p.browser;
   activity.textContent='Última activitat: '+localTime(p.last)+' · '+(p.visits||0)+' càrregues · '+(p.starts||0)+' inicis';
   games.textContent='Jocs: '+(p.games?.map(n).join(', ')||'Cap iniciat');
   title.append(btn,kind);el.append(title,activity,games);$('browserCards').append(el)
  }
  $('browserStatus').textContent=data.browsersTruncated?'Es mostren els últims 500 perfils.':'';
 }else{
  $('browserStatus').textContent='El servidor encara no ofereix la llista per navegador. Consulta el detall per àlies a sota.';
  for(const p of profiles){
   const el=document.createElement('article'),btn=document.createElement('button'),info=document.createElement('p');el.className='browser-card';btn.className='profile-link';btn.textContent=p.alias;btn.onclick=()=>loadDetail(p.alias);info.textContent=(p.devices||0)+' navegadors · '+(p.visits||0)+' càrregues · '+localTime(p.last);el.append(btn,info);$('browserCards').append(el)
  }
 }
 const max=Math.max(1,...profiles.map(p=>p.visits||0));
 for(const p of profiles.slice(0,20)){
  const el=document.createElement('div'),label=document.createElement('span'),track=document.createElement('div'),bar=document.createElement('div'),count=document.createElement('span');
  el.className='chart-row';label.className='chart-label';label.textContent=p.alias;label.title=p.alias;track.className='chart-track';bar.className='chart-bar';bar.style.width=(100*(p.visits||0)/max)+'%';count.className='chart-count';count.textContent=p.visits||0;track.append(bar);el.append(label,track,count);$('profileChart').append(el)
 }
 for(const p of profiles){
  const tr=document.createElement('tr'),td=document.createElement('td'),btn=document.createElement('button');btn.className='profile-link';btn.type='button';btn.textContent=p.alias;btn.onclick=()=>loadDetail(p.alias);td.append(btn);tr.append(td);
  for(const item of [p.visits||0,p.devices||0,p.starts||0,p.finishes||0,p.opens||0,localTime(p.last)]){const cell=document.createElement('td');cell.textContent=item;tr.append(cell)}$('profiles').append(tr)
 }
 $('profilesStatus').textContent=profiles.length?(data.truncated?'Primers 500 àlies; ':'' )+(profiles.length>20?'La gràfica mostra els primers 20 per connexions.':''):'Cap perfil identificable ha compartit activitat aquest dia. Les visites sense l’opció activada només apareixen als recomptes anònims.';
}
async function loadProfiles(){
 if(!token)return;
 const alias=selectedAlias,seq=++profileRequest;hideDetail();$('profilesStatus').textContent='Carregant perfils…';
 try{const data=await query('/api/admin/profiles',{day:dayInput.value});if(seq!==profileRequest||!token)return;renderProfiles(data);if(alias&&data.profiles.some(p=>p.alias===alias))await loadDetail(alias)}catch{if(seq===profileRequest&&token)$('profilesStatus').textContent='No s’han pogut carregar els perfils. Torna-ho a provar.'}
}
async function loadDetail(alias,browser=null){
 const seq=++detailRequest;selectedAlias=alias;$('profileDetail').hidden=false;$('profileTitle').textContent='Activitat de '+alias+(browser?' · navegador #'+browser:'');$('profileEvents').replaceChildren();$('detailStatus').textContent='Carregant…';
 try{const d=await query('/api/admin/profile',{day:dayInput.value,alias});if(seq!==detailRequest||!token)return;const filtered=browser?d.events.filter(e=>e.browser===browser):d.events;for(const e of filtered)row($('profileEvents'),[localTime(e.ts),n(e.type),n(e.game),n(e.mode),device(e.device)+' · #'+e.browser]);$('detailStatus').textContent=(d.truncated?'Últims 1.000 registres. ':filtered.length+' registres del dia.');$('profileDetail').scrollIntoView({block:'start',behavior:'smooth'})}catch{if(seq===detailRequest&&token)$('detailStatus').textContent='No s’ha pogut carregar el detall.'}
}
$('dayForm').addEventListener('submit',e=>{e.preventDefault();loadProfiles()});$('closeProfile').onclick=hideDetail;$('logoutProfiles').onclick=()=>logout();$('refreshProfiles').onclick=()=>load();
const device=x=>({mobile:'Mòbil',tablet:'Tauleta',desktop:'Ordinador'}[x]||'No disponible');
function row(parent,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}parent.append(tr)}
function status(s){$('status').textContent=s}
function logout(message='Sessió tancada.'){profileRequest++;hideDetail();for(const id of ['profiles','profileChart','profileSummary','browserCards'])$(id).replaceChildren();$('profilesStatus').textContent='';$('browserStatus').textContent='';token='';expiry=0;clearTimeout(timer);$('code').value='';$('dash').hidden=true;$('login').hidden=false;for(const k of ['summary','games','days','recent','aggregateSummary','aggregateGames','aggregateDays','aggregateDevices'])$(k).replaceChildren();$('aggregateTables').hidden=true;$('aggregateNotice').textContent='';status(message)}
function renderAggregate(aggregate){
 const keys=['visit','game_open','game_start','game_finish'];
 $('aggregateSummary').replaceChildren();$('aggregateGames').replaceChildren();$('aggregateDays').replaceChildren();$('aggregateDevices').replaceChildren();
 $('aggregateTables').hidden=true;
 if(!aggregate||!Array.isArray(aggregate.totals)||!Array.isArray(aggregate.games)||!Array.isArray(aggregate.days)||!Array.isArray(aggregate.devices)){
  $('aggregateNotice').textContent='Els comptadors globals encara no estan disponibles. Les dades voluntàries continuen disponibles.';
  return;
 }
 $('aggregateNotice').textContent='';
 const totals=Object.fromEntries(aggregate.totals.map(i=>[i.type,i.n]));
 for(const k of keys){const card=document.createElement('div'),b=document.createElement('b'),label=document.createElement('span');card.className='card';b.textContent=totals[k]||0;label.textContent=k==='visit'?'Càrregues del portal':n(k);card.append(b,label);$('aggregateSummary').append(card)}
 const byGame=new Map();
 for(const g of aggregate.games){const key=g.game+'|'+g.mode;if(!byGame.has(key))byGame.set(key,{...g});byGame.get(key)[g.type]=g.n}
 for(const g of byGame.values())row($('aggregateGames'),[n(g.game),n(g.mode),g.game_open||0,g.game_start||0,g.game_finish||0]);
 for(const [items,field,id,format] of [[aggregate.days,'day','aggregateDays',x=>x],[aggregate.devices,'device','aggregateDevices',device]]){
  const groups=new Map();
  for(const g of items){if(!groups.has(g[field]))groups.set(g[field],{});groups.get(g[field])[g.type]=g.n}
  for(const [name,counts] of groups)row($(id),[format(name),...keys.map(k=>counts[k]||0)]);
 }
 $('aggregateTables').hidden=false;
}
function render(data){
 renderAggregate(data.aggregate);
 const totals=Object.fromEntries(data.totals.map(x=>[x.type,x.n]));$('summary').replaceChildren();for(const k of ['visit','game_start','game_finish']){const card=document.createElement('div'),b=document.createElement('b'),label=document.createElement('span');card.className='card';b.textContent=totals[k]||0;label.textContent=n(k);card.append(b,label);$('summary').append(card)}
 const games=new Map();for(const g of data.games){const key=g.game+'|'+g.mode;if(!games.has(key))games.set(key,{...g});games.get(key)[g.type]=g.n}$('games').replaceChildren();for(const item of games.values())row($('games'),[n(item.game),n(item.mode),item.game_start||0,item.game_finish||0]);
 const days=new Map();for(const d of data.days){if(!days.has(d.day))days.set(d.day,{});days.get(d.day)[d.type]=d.n}$('days').replaceChildren();for(const [day,item] of days)row($('days'),[day,item.visit||0,item.game_start||0,item.game_finish||0]);
 $('recent').replaceChildren();for(const item of data.recent)row($('recent'),[new Date(item.ts).toLocaleString('ca-ES'),item.alias||'Anònim',n(item.type),n(item.game),n(item.mode),device(item.device)]);$('updated').textContent='Actualitzat: '+new Date(data.generatedAt).toLocaleString('ca-ES');$('dash').hidden=false;$('login').hidden=true;status('')
}
async function load(){if(!token||Date.now()>=expiry)return logout('Sessió caducada.');try{const r=await fetch(endpoint+'/api/admin/stats',{headers:{authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===401)return logout('Sessió caducada.');if(!r.ok)throw Error();render(await r.json());await loadProfiles()}catch{status('No s’han pogut carregar les dades. Torna-ho a provar.')}}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!endpoint)return status('Les estadístiques encara no estan activades.');const btn=e.target.querySelector('button');btn.disabled=true;const code=$('code').value;$('code').value='';try{const r=await fetch(endpoint+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===429)return status('Massa intents. Espera uns minuts.');if(r.status===401)return status('Codi incorrecte.');if(!r.ok)throw Error();const v=await r.json();token=v.token;expiry=Date.now()+v.expiresIn*1000;timer=setTimeout(()=>logout('Sessió caducada.'),v.expiresIn*1000);await load()}catch{status('Servei no disponible.')}finally{btn.disabled=false}});
$('refresh').onclick=load;$('logout').onclick=()=>logout();if(!endpoint)status('Les estadístiques encara no estan activades.')
})();
