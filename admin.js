(function(){
'use strict';
const $=id=>document.getElementById(id);
const endpoint=window.REMENA_STATS_ENDPOINT;let token='',expiry=0,timer=0;
const names={brisca:'Brisca',botifarra:'Botifarra',impostor:'L’Impostor',veu:'La Veu al Revés',paraula:'Paraula prohibida',conquesta:'Conquesta',farkle:'Farkle',memory:'Memory Colibrí',flota:'Enfonsa la flota!',qui:'Qui s’amaga?',sudoku:'Sudoku de fruites',geo:'GeoRepte',bruna:'Les aventures de la Bruna',external:'Entrada externa',game_open:'Entrades externes',solo:'Contra IA','online-host':'En línia · amfitrió','online-guest':'En línia · convidat',local:'Un dispositiu',visit:'Visita',game_start:'Partida iniciada',game_finish:'Partida acabada'};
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
function logout(message='Sessió tancada.'){cxClear();rxClear();cxTab(false,false);profileRequest++;hideDetail();for(const id of ['profiles','profileChart','profileSummary','browserCards'])$(id).replaceChildren();$('profilesStatus').textContent='';$('browserStatus').textContent='';token='';expiry=0;clearTimeout(timer);$('code').value='';$('dash').hidden=true;$('login').hidden=false;for(const k of ['summary','games','days','recent','aggregateSummary','aggregateGames','aggregateDays','aggregateDevices'])$(k).replaceChildren();$('aggregateTables').hidden=true;$('aggregateNotice').textContent='';status(message)}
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
 renderAggregate(data.aggregate);rxAggregate=data.aggregate;
 const totals=Object.fromEntries(data.totals.map(x=>[x.type,x.n]));$('summary').replaceChildren();for(const k of ['visit','game_start','game_finish']){const card=document.createElement('div'),b=document.createElement('b'),label=document.createElement('span');card.className='card';b.textContent=totals[k]||0;label.textContent=n(k);card.append(b,label);$('summary').append(card)}
 const games=new Map();for(const g of data.games){const key=g.game+'|'+g.mode;if(!games.has(key))games.set(key,{...g});games.get(key)[g.type]=g.n}$('games').replaceChildren();for(const item of games.values())row($('games'),[n(item.game),n(item.mode),item.game_start||0,item.game_finish||0]);
 const days=new Map();for(const d of data.days){if(!days.has(d.day))days.set(d.day,{});days.get(d.day)[d.type]=d.n}$('days').replaceChildren();for(const [day,item] of days)row($('days'),[day,item.visit||0,item.game_start||0,item.game_finish||0]);
 $('recent').replaceChildren();for(const item of data.recent)row($('recent'),[new Date(item.ts).toLocaleString('ca-ES'),item.alias||'Anònim',n(item.type),n(item.game),n(item.mode),device(item.device)]);$('updated').textContent='Actualitzat: '+new Date(data.generatedAt).toLocaleString('ca-ES');$('dash').hidden=false;$('login').hidden=true;status('')
}
async function load(){if(!token||Date.now()>=expiry)return logout('Sessió caducada.');try{const r=await fetch(endpoint+'/api/admin/stats',{headers:{authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===401)return logout('Sessió caducada.');if(!r.ok)throw Error();render(await r.json());await Promise.all([loadProfiles(),rxLoad()])}catch{status('No s’han pogut carregar les dades. Torna-ho a provar.')}}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!endpoint)return status('Les estadístiques encara no estan activades.');const btn=e.target.querySelector('button');btn.disabled=true;const code=$('code').value;$('code').value='';try{const r=await fetch(endpoint+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===429)return status('Massa intents. Espera uns minuts.');if(r.status===401)return status('Codi incorrecte.');if(!r.ok)throw Error();const v=await r.json();token=v.token;expiry=Date.now()+v.expiresIn*1000;timer=setTimeout(()=>logout('Sessió caducada.'),v.expiresIn*1000);await load()}catch{status('Servei no disponible.')}finally{btn.disabled=false}});
$('refresh').onclick=load;$('logout').onclick=()=>logout();if(!endpoint)status('Les estadístiques encara no estan activades.')
let cxPeriod=30,cxRequest=0,cxTabActive=false,cxSeries='traffic',cxLast=null;
const cxFmt=n=>new Intl.NumberFormat('ca-ES').format(Number(n)||0);
const cxPage=x=>({inici:'Inici',calendari:'Calendari',passades:'Passades',resultats:'Classificacions',noticies:'Notícies',corredors:'Corredors',cursa:'Fitxa de cursa',corredor:'Fitxa de corredor',noticia:'Detall notícia',favorits:'Favorits',config:'Configuració',altres:'Altres'}[x]||'Altres');
const cxDay=$('cxDay');cxDay.value=madridDay(Date.now());cxDay.max=cxDay.value;cxDay.min=madridDay(Date.now()-29*86400000);
function cxClear(){cxRequest++;cxLast=null;$('cxReport').hidden=true;$('cxStatus').textContent='';for(const id of ['cxKpis','cxChart','cxDevices','cxPages','cxNetworks','cxDays'])$(id).replaceChildren();$('cxDayLabel').textContent='';$('cxNetworkNote').textContent='';$('cxChartCaption').textContent=''}
function cxTab(active,refresh=true){cxTabActive=active;$('cxPane').hidden=!active;$('remenaPane').hidden=active;$('cxTab').setAttribute('aria-selected',String(active));$('remenaTab').setAttribute('aria-selected',String(!active));if(refresh&&active)cxLoad()}
function cxCard(icon,number,label,sub){const el=document.createElement('article');el.className='cx-kpi';for(const [tag,value,cls] of [['span',icon,'cx-ico'],['b',cxFmt(number)],['span',label],['small',sub]]){const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value;el.append(n)}$('cxKpis').append(el)}
function cxBars(id,rows,label){const el=$(id);el.replaceChildren();if(!rows.length){const p=document.createElement('p');p.className='cx-empty';p.textContent='Encara no hi ha dades.';el.append(p);return}const total=rows.reduce((s,x)=>s+Number(x.views||0),0);for(const r of rows){const div=document.createElement('div'),top=document.createElement('div'),name=document.createElement('span'),count=document.createElement('small'),bg=document.createElement('div'),bar=document.createElement('i');top.className='cx-bar-top';name.textContent=label(r);count.textContent=cxFmt(r.views)+' · '+(total?Math.round(r.views/total*100):0)+'%';top.append(name,count);bg.className='cx-bar-bg';bar.style.width=(total?Math.min(100,r.views/total*100):0)+'%';bg.append(bar);div.append(top,bg);el.append(div)}}
function cxGraph(days){const root=$('cxChart');root.replaceChildren();if(!days.length)return;const distinct=cxSeries==='distinct',keyA=distinct?'browsers':'loads',keyB=distinct?'networks':'views',labelA=distinct?'navegadors':'visites',labelB=distinct?'xarxes':'pàgines';$('cxLegendA').textContent=distinct?'Navegadors':'Visites';$('cxLegendB').textContent=distinct?'Xarxes':'Pàgines';const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=Math.max(280,Math.min(880,root.clientWidth||670)),H=210,L=30,R=9,T=10,B=30,plotW=W-L-R,plotH=H-T-B,max=Math.max(1,...days.map(d=>Math.max(Number(d[keyB])||0,Number(d[keyA])||0))),scale=plotH/max,step=plotW/days.length;
 const make=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e};
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Visites i pàgines per dia. Clica un dia per consultar-ne el detall.');
 for(let i=0;i<=4;i++){const y=T+plotH*i/4;svg.append(make('line',{x1:L,x2:W-R,y1:y,y2:y,stroke:'#dbe9ed','stroke-width':1}),make('text',{x:L-6,y:y+4,'text-anchor':'end',fill:'#61757d','font-size':10},cxFmt(Math.round(max*(1-i/4)))))}
 days.forEach((d,i)=>{const group=make('g',{class:'cx-chart-day',tabindex:'0',role:'button','aria-label':d.day+', '+cxFmt(d[keyA])+' '+labelA+', '+cxFmt(d[keyB])+' '+labelB}),x=L+step*i,w=Math.min(13,step*.56),hh=(Number(d[keyA])||0)*scale;group.append(make('rect',{x:x+step*.5-w/2,y:T+plotH-hh,width:w,height:Math.max(1,hh),rx:Math.min(4,w/2),fill:d.day===cxDay.value?'#d89d4c':'#249584'}));group.append(make('rect',{x,y:T,width:step,height:plotH,fill:'transparent'}));group.append(make('title',{},d.day+' · '+cxFmt(d[keyA])+' '+labelA+' · '+cxFmt(d[keyB])+' '+labelB));const sel=()=>{cxDay.value=d.day;cxLoad()};group.addEventListener('click',sel);group.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();sel()}});svg.append(group);if(i===0||i===days.length-1||i%Math.max(1,Math.floor(days.length/6))===0)svg.append(make('text',{x:x+step*.5,y:H-15,'text-anchor':'middle',fill:'#61757d','font-size':11},d.day.slice(8)+'/'+d.day.slice(5,7)))});
 const p=days.map((d,i)=>[L+step*i+step/2,T+plotH-(Number(d[keyB])||0)*scale]);svg.append(make('polyline',{points:p.map(a=>a.join(',')).join(' '),fill:'none',stroke:'#385c92','stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}));p.forEach(([x,y])=>svg.append(make('circle',{cx:x,cy:y,r:days.length>15?1.8:3,fill:'#385c92','pointer-events':'none'})));root.append(svg)
}
function cxRender(d){
 if(!d||d.version!==1||!Array.isArray(d.daily)||!Array.isArray(d.devices)||!Array.isArray(d.pages)||!Array.isArray(d.networks))throw Error('Versió no disponible');
 cxDay.max=d.today;cxDay.min=madridDay(Date.now()-29*86400000);$('cxKpis').replaceChildren();const t=d.total||{},s=d.selected||{},day=d.day;
 cxCard('↗',t.loads,'Visites','Últims '+cxPeriod+' dies');cxCard('▥',t.views,'Pàgines consultades','Últims '+cxPeriod+' dies');cxCard('▣',s.browsers,'Navegadors diferents','Dia '+day+' · voluntari');cxCard('◎',s.networks,'Xarxes diferents','Dia '+day+' · voluntari');
 cxLast=d;$('cxReport').hidden=false;cxGraph(d.daily);$('cxChartCaption').textContent=t.views?'Selecciona una barra per veure el dia. Inclou només activitat des de l’activació.':'Encara no hi ha visites registrades durant aquest període.';
 cxBars('cxDevices',d.devices,r=>device(r.device));cxBars('cxPages',d.pages,r=>cxPage(r.page));
 $('cxDayLabel').textContent=day+' · '+cxFmt(s.loads)+' visites · '+cxFmt(s.views)+' pàgines · '+cxFmt(s.detailedViews)+' pàgines amb permís detallat';
 $('cxNetworks').replaceChildren();d.networks.forEach(x=>row($('cxNetworks'),[x.label,cxFmt(x.browsers),cxFmt(x.loads),cxFmt(x.views)]));if(!d.networks.length)row($('cxNetworks'),['Cap xarxa amb permís detallat','—','—','—']);
 $('cxNetworkNote').textContent=d.truncated?'Es mostren les 100 xarxes amb més pàgines del dia.':'Els números són propis del dia seleccionat: no permeten seguir una xarxa d’un dia a l’altre.';
 $('cxDays').replaceChildren();[...d.daily].reverse().forEach(x=>{const tr=document.createElement('tr');if(x.day===day)tr.className='cx-day-selected';const td=document.createElement('td'),b=document.createElement('button');b.type='button';b.className='cx-day-btn';b.textContent=x.day.slice(8)+'/'+x.day.slice(5,7);b.title=x.day;b.onclick=()=>{cxDay.value=x.day;cxLoad()};td.append(b);tr.append(td);for(const val of [x.loads,x.views,x.browsers,x.networks]){const n=document.createElement('td');n.textContent=cxFmt(val);tr.append(n)}$('cxDays').append(tr)});
 $('cxReport').hidden=false;$('cxStatus').textContent='Actualitzat: '+new Date(d.generatedAt).toLocaleString('ca-ES',{timeZone:'Europe/Madrid'})+' · 30 dies de retenció'
}
async function cxLoad(){if(!token)return;const seq=++cxRequest;$('cxStatus').textContent='Carregant les estadístiques de Ciclocròs…';try{const d=await query('/api/admin/cx',{day:cxDay.value,days:cxPeriod});if(seq===cxRequest&&token)cxRender(d)}catch{if(seq===cxRequest&&token){$('cxReport').hidden=true;$('cxStatus').textContent='Les estadístiques de Ciclocròs no estan disponibles. Torna-ho a provar.'}}}
$('cxTab').onclick=()=>cxTab(true);$('remenaTab').onclick=()=>cxTab(false);$('cxRefresh').onclick=cxLoad;$('cxLogout').onclick=()=>logout();cxDay.onchange=cxLoad;document.querySelectorAll('[data-cx-period]').forEach(b=>b.onclick=()=>{cxPeriod=Number(b.dataset.cxPeriod);document.querySelectorAll('[data-cx-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));cxLoad()});

document.querySelectorAll('[data-cx-series]').forEach(b=>b.onclick=()=>{cxSeries=b.dataset.cxSeries;document.querySelectorAll('[data-cx-series]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(cxLast){cxGraph(cxLast.daily);$('cxChartCaption').textContent=cxSeries==='distinct'?'Només comptadors amb permís detallat, diferenciats cada dia.':'Selecciona una barra per veure el dia.'}});


let rxPeriod=30,rxRequest=0,rxSeries='traffic',rxLast=null,rxAggregate=null;
const rxFmt=cxFmt,rxDay=$('rxDay');
rxDay.value=madridDay(Date.now());rxDay.min=madridDay(Date.now()-29*86400000);rxDay.max=rxDay.value;
function rxClear(){rxRequest++;rxAggregate=null;rxLast=null;$('rxReport').hidden=true;$('rxStatus').textContent='';for(const id of ['rxKpis','rxChart','rxDevices','rxPages','rxNetworks','rxDays'])$(id).replaceChildren()}
function rxCard(icon,number,label,sub){const el=document.createElement('article');el.className='rx-kpi';for(const [tag,value,cls] of [['span',icon,'rx-ico'],['b',rxFmt(number)],['span',label],['small',sub]]){const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value;el.append(n)}$('rxKpis').append(el)}
function rxBars(id,rows,label){const el=$(id);el.replaceChildren();if(!rows.length){const p=document.createElement('p');p.className='rx-empty';p.textContent='Encara no hi ha dades.';el.append(p);return}const total=rows.reduce((s,x)=>s+Number(x.views||0),0);for(const r of rows){const div=document.createElement('div'),top=document.createElement('div'),name=document.createElement('span'),count=document.createElement('small'),bg=document.createElement('div'),bar=document.createElement('i');top.className='rx-bar-top';name.textContent=label(r);count.textContent=rxFmt(r.views)+' · '+(total?Math.round(r.views/total*100):0)+'%';top.append(name,count);bg.className='rx-bar-bg';bar.style.width=(total?Math.min(100,r.views/total*100):0)+'%';bg.append(bar);div.append(top,bg);el.append(div)}}
function rxGraph(days){const root=$('rxChart');root.replaceChildren();if(!days.length)return;const distinct=rxSeries==='distinct',network=rxSeries==='network',keyA=distinct?'browsers':network?'networkEstimate':'loads',keyB=distinct?'networks':network?'loads':'views',labelA=distinct?'navegadors':network?'xarxes aprox.':'visites',labelB=distinct?'xarxes':network?'visites':'partides';$('rxLegendA').textContent=distinct?'Navegadors':network?'Xarxes aprox.':'Visites';$('rxLegendB').textContent=distinct?'Xarxes':network?'Visites':'Partides';const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=Math.max(280,Math.min(880,root.clientWidth||670)),H=210,L=30,R=9,T=10,B=30,plotW=W-L-R,plotH=H-T-B,max=Math.max(1,...days.map(d=>Math.max(Number(d[keyB])||0,Number(d[keyA])||0))),scale=plotH/max,step=plotW/days.length;
 const make=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e};
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Visites i partides per dia. Clica un dia per consultar-ne el detall.');
 for(let i=0;i<=4;i++){const y=T+plotH*i/4;svg.append(make('line',{x1:L,x2:W-R,y1:y,y2:y,stroke:'#dbe9ed','stroke-width':1}),make('text',{x:L-6,y:y+4,'text-anchor':'end',fill:'#61757d','font-size':10},rxFmt(Math.round(max*(1-i/4)))))}
 days.forEach((d,i)=>{const group=make('g',{class:'rx-chart-day',tabindex:'0',role:'button','aria-label':d.day+', '+rxFmt(d[keyA])+' '+labelA+', '+rxFmt(d[keyB])+' '+labelB}),x=L+step*i,w=Math.min(13,step*.56),hh=(Number(d[keyA])||0)*scale;group.append(make('rect',{x:x+step*.5-w/2,y:T+plotH-hh,width:w,height:network&&d[keyA]==null?0:Math.max(1,hh),rx:Math.min(4,w/2),fill:d.day===rxDay.value?'#d89d4c':'#249584'}));group.append(make('rect',{x,y:T,width:step,height:plotH,fill:'transparent'}));group.append(make('title',{},d.day+' · '+rxFmt(d[keyA])+' '+labelA+' · '+rxFmt(d[keyB])+' '+labelB));const sel=()=>{rxDay.value=d.day;rxLoad()};group.addEventListener('click',sel);group.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();sel()}});svg.append(group);if(i===0||i===days.length-1||i%Math.max(1,Math.floor(days.length/6))===0)svg.append(make('text',{x:x+step*.5,y:H-15,'text-anchor':'middle',fill:'#61757d','font-size':11},d.day.slice(8)+'/'+d.day.slice(5,7)))});
 const p=days.map((d,i)=>[L+step*i+step/2,T+plotH-(Number(d[keyB])||0)*scale]);svg.append(make('polyline',{points:p.map(a=>a.join(',')).join(' '),fill:'none',stroke:'#385c92','stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'}));p.forEach(([x,y])=>svg.append(make('circle',{cx:x,cy:y,r:days.length>15?1.8:3,fill:'#385c92','pointer-events':'none'})));root.append(svg)
}

function rxRender(d){
 const g=rxAggregate||{},today=new Date().toISOString().slice(0,10),since=new Date(Date.parse(today+'T12:00Z')-(rxPeriod-1)*86400000).toISOString().slice(0,10);
 const dates=Array.from({length:rxPeriod},(_,i)=>new Date(Date.parse(since+'T12:00Z')+i*86400000).toISOString().slice(0,10));
 const daily=dates.map(day=>({day,loads:0,views:0,browsers:0,networks:0,networkEstimate:null,networkSamples:0}));
 for(const a of g.days||[]){const i=daily.find(x=>x.day===a.day);if(i&&a.type==='visit')i.loads=a.n;else if(i&&a.type==='game_start')i.views=a.n}
 for(const a of g.networkEstimates||[]){const i=daily.find(x=>x.day===a.day);if(i){i.networkEstimate=a.estimate;i.networkSamples=a.samples}}
 for(const a of d?.daily||[]){const i=daily.find(x=>x.day===a.day);if(i){i.browsers=a.browsers;i.networks=a.networks}}
 const sum=k=>daily.reduce((t,x)=>t+Number(x[k]||0),0),selected=d?.selected||{};
 $('rxKpis').replaceChildren();rxCard('↗',sum('loads'),'Visites globals','Últims '+rxPeriod+' dies · UTC');rxCard('♠',sum('views'),'Partides iniciades','Últims '+rxPeriod+' dies · UTC');const est=(g.networkEstimates||[]).find(x=>x.day===rxDay.value);
 rxCard('◎',est?.estimate,'Xarxes aprox.',rxDay.value+' · UTC · global');
 const netCard=$('rxKpis').lastElementChild;if(est)netCard.querySelector('b').textContent='≈ '+rxFmt(est.estimate);else netCard.querySelector('b').textContent='—';
 netCard.querySelector('small').textContent=est?rxDay.value+' · '+rxFmt(est.samples)+' visites mesurades':rxDay.value+' · sense dades encara';
 rxCard('▣',selected.browsers,'Navegadors diferents',rxDay.value+' · voluntari');
 if(!d)$('rxKpis').lastElementChild.querySelector('b').textContent='—'
 // Distinct counts come from Madrid dates; global series uses UTC historical counters.
 const graph=rxSeries==='distinct'?(d?.daily||[]):daily;rxGraph(graph);
 $('rxChartCaption').textContent=rxSeries==='distinct'?'Només audiència amb permís específic. Dia de Catalunya.':rxSeries==='network'?'Estimació global per IP pública (UTC), sense identificar visites. Els dies sense dades no tenen barra.':'Visites i partides globals (dies UTC).';
 const collect=(rows,group,type)=>{const m=new Map();for(const x of rows||[]){if(x.type!==type||(x.day&&x.day<since))continue;m.set(x[group],(m.get(x[group])||0)+x.n)}return [...m].map(([key,views])=>({[group]:key,views})).sort((a,b)=>b.views-a.views)};
 rxBars('rxDevices',collect(g.dayDevices||g.devices,'device','visit'),r=>device(r.device));
 rxBars('rxPages',collect(g.dayGames||g.games,'game','game_start'),r=>n(r.game));
 $('rxDayLabel').textContent=rxDay.value+' · '+rxFmt(selected.detailedViews||0)+' visites amb permís específic';
 $('rxNetworks').replaceChildren();for(const x of d?.networks||[])row($('rxNetworks'),[x.label,rxFmt(x.browsers),rxFmt(x.loads)]);if(!(d?.networks||[]).length)row($('rxNetworks'),['Cap xarxa amb permís','—','—']);
 $('rxNetworkNote').textContent='Cada número correspon només a una xarxa del dia; no mostra ni permet recuperar-ne la IP.';
 $('rxDays').replaceChildren();[...daily].reverse().forEach(x=>row($('rxDays'),[x.day,rxFmt(x.loads),rxFmt(x.views),x.networkEstimate==null?'—':'≈ '+rxFmt(x.networkEstimate),d?rxFmt(x.browsers):'—',d?rxFmt(x.networks):'—']));
 $('rxReport').hidden=false;$('rxStatus').textContent=d?'Actualitzat · 30 dies de retenció · trànsit UTC i audiència Catalunya':'Les dades d’audiència voluntària encara no estan disponibles. El trànsit global es mostra igualment.';
}
async function rxLoad(){if(!token)return;const seq=++rxRequest;$('rxStatus').textContent='Carregant l’audiència…';try{const d=await query('/api/admin/rx',{day:rxDay.value,days:rxPeriod});if(seq===rxRequest&&token){rxLast=d;rxRender(d)}}catch{if(seq===rxRequest&&token){rxLast=null;rxRender(null)}}}
$('rxRefresh').onclick=load;$('rxLogout').onclick=()=>logout();rxDay.onchange=rxLoad;
document.querySelectorAll('[data-rx-period]').forEach(b=>b.onclick=()=>{rxPeriod=Number(b.dataset.rxPeriod);document.querySelectorAll('[data-rx-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));rxLoad()});
document.querySelectorAll('[data-rx-series]').forEach(b=>b.onclick=()=>{rxSeries=b.dataset.rxSeries;document.querySelectorAll('[data-rx-series]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));rxRender(rxLast)});

})();