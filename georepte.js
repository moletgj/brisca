(()=>{'use strict';
const $=id=>document.getElementById(id),D=window.GEO_DATA.countries,world=window.GEO_DATA.world,ids=Object.keys(D),continents=[...new Set(ids.map(k=>D[k].continent))],TYPES=['flag','capital','map','shape'],typeName={flag:'Banderes',capital:'Capitals',map:'Localització',shape:'Siluetes',river:'Rius',mountain:'Muntanyes',monument:'Monuments',border:'Fronteres',continent:'Continents'};
const STORE='remena-georepte-v1',RACE='remena-georepte-race-v1',NET='remena-georepte-net-v1',ONLINE_RACE='remena-georepte-online-race-v1',icons=['🏎️','🚙','🏍️','🚕','🛵'],rivals=[{name:'Nora',skill:'flag',p:.73},{name:'Marc',skill:'capital',p:.68},{name:'Lina',skill:'map',p:.67},{name:'Nil',skill:'shape',p:.61}];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}},write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}},remove=key=>{try{localStorage.removeItem(key)}catch{}};
let profile=read(STORE,{seals:{},races:0,wins:0,division:5,season:0,points:[0,0,0,0,0],history:[],mistakes:{}});profile.seals??={};profile.points??=[0,0,0,0,0];profile.mistakes??={};profile.history??=[];profile.schema=2;profile.trophies??={cups:0,ascents:0,perfect:0,challengeWins:0};profile.scoreHistory??=[];profile.localAlias??='';profile.cup??=null;profile.trainingRecords??={};let train={type:'flag',region:'',level:1},rankingPeriod='weekly';
const advanced=Array.isArray(window.GEO_DATA.advanced)?window.GEO_DATA.advanced:[],advById=Object.fromEntries(advanced.map(a=>[a.id,a]));
for(const k of ids){const here=D[k].continent,near=ids.filter(x=>x!==k&&D[x].continent===here),other=continents.filter(x=>x!==here).map(r=>ids.find(x=>D[x].continent===r));advById['continent:'+k]={id:'continent:'+k,type:'continent',country:k,prompt:'En quin continent es troba '+D[k].name+'?',answer:here,options:continents,level:1};const same=near[(ids.indexOf(k)*7)%near.length],diff=other[(ids.indexOf(k)*3)%other.length];advById['same-continent:'+k]={id:'same-continent:'+k,type:'continent',country:k,prompt:'Quin altre país comparteix continent amb '+D[k].name+'?',answer:D[same].name,options:[D[same].name,...other.filter(Boolean).slice(0,3).map(x=>D[x].name)],level:1};advById['different-continent:'+k]={id:'different-continent:'+k,type:'continent',country:k,prompt:'Quin país NO comparteix continent amb '+D[k].name+'?',answer:D[diff].name,options:[D[diff].name,...near.slice(0,3).map(x=>D[x].name)],level:1}}
const cupRivals=[...rivals,{name:'Leo',skill:'river',p:.72},{name:'Aina',skill:'mountain',p:.80},{name:'Kai',skill:'border',p:.88}];
const supports=(k,t)=>!!D[k]&&(t==='map'? D[k].supportsMap!==false&&Array.isArray(D[k].center):t==='shape'?D[k].supportsShape!==false&&typeof D[k].shape==='string'&&Array.isArray(D[k].box):t==='capital'?D[k].supportsCapital!==false&&!!D[k].capital:t==='flag'?D[k].supportsFlag!==false&&!!D[k].flag:false);

let s=null,net=null,relay=null,connected=false,paused=false,timer=null,revealTimer=null,onlineSetup=false;let offlinePausedAt=0,autoHidden=false;let legacyRetry=0,legacyAttempt=0,legacyGeneration=0,legacyServerReady=false,legacyLobbyRoom='';
const REVEAL_MS=1550;
const artByRegion={'Europa':'europe','Àfrica':'africa','Àsia':'asia','Amèrica del Nord':'north','Amèrica del Sud':'south','Oceania':'oceania'};
const artFor=r=>artByRegion[r]||'world';
const avatar=i=>'<span class="pilot pilot-'+Math.max(0,Math.min(4,i))+'" aria-hidden="true"></span>';
const vehicle=i=>'<span class="vehicle vehicle-'+Math.max(0,Math.min(4,i))+'" aria-hidden="true"></span>';
const tile=(r)=>'<span class="tile-art art-'+artFor(r)+'" aria-hidden="true"></span>';
// Remena's own shared anonymous/consented telemetry only. Session identifiers stay local;
// they are never embedded in the game state exchanged with the online opponent.
const TELE_LOCAL='remena-georepte-tele-local-v1', TELE_ON='remena-georepte-tele-online-v1';
let tracking=null;
function emit(name,...args){try{return parent!==window&&parent.location.origin===location.origin?parent.RemenaTelemetry?.[name]?.(...args):null}catch{return null}}
function statAbandon(){if(tracking){emit('abandon',tracking.id);tracking=null}}
function statAttach(fresh=false){
 if(!s||s.finished)return;
 const key=s.mode==='online'?TELE_ON:TELE_LOCAL,mode=s.mode==='online'?'online-'+net?.role:'solo',room=s.mode==='online'?s.room:'local';
 if(tracking&&tracking.key===key&&tracking.room===room&&tracking.mode===mode)return;
 statAbandon();
 const old=read(key,null);
 if(!fresh&&old?.room===room&&old.mode===mode&&emit('resume','geo',mode,old.id)){tracking={...old,key};return}
 if(!fresh)return;
 remove(key);const id=emit('start','geo',mode);
 if(id){const data={id,mode,room};write(key,data);tracking={...data,key}}
}
function statFinish(){if(tracking){emit('finish',tracking.id);remove(tracking.key);tracking=null}else if(s){remove(s.mode==='online'?TELE_ON:TELE_LOCAL)}}
const globalName=()=>String(localStorage.getItem('remena-player-alias-v1')||'Jo').replace(/^"|"$/g,'').slice(0,20)||'Jo';
const playerName=()=>profile.localAlias||globalName();
const soloPilotName=(name,i)=>s&&s.mode!=='online'&&s.mode!=='party'?(i===0?playerName():name.toLocaleLowerCase()===playerName().toLocaleLowerCase()?name+' · IA':name):name;
const cupPilotName=name=>name===profile.cup?.teams?.[0]?playerName():name.toLocaleLowerCase()===playerName().toLocaleLowerCase()?name+' · IA':name;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const save=()=>write(STORE,profile),persist=()=>{if(s&&!s.finished&&s.mode!=='party'){s.savedAt=s.mode!=='online'&&s.mode!=='party'&&paused&&offlinePausedAt?offlinePausedAt:Date.now();write(s.mode==='online'?ONLINE_RACE:RACE,s)}if(net){write(NET,net)}};
const counts=()=>Object.keys(profile.seals).filter(k=>ids.includes(k)&&profile.seals[k]).length;
const ownScore=(mode,score,rank,correct,total)=>{profile.scoreHistory.push({at:Date.now(),mode,score,rank,correct,total});profile.scoreHistory=profile.scoreHistory.slice(-100);if(correct===total)profile.trophies.perfect++;if(rank===1)profile.trophies.challengeWins++};
const show=id=>{for(let n of ['home','hub','game','result'])$(n).hidden=n!==id;document.body.dataset.screen=id;window.scrollTo(0,0)};
function home(){closeLegacyTransport();window.GeoInviteScan?.close();window.GeoRankedUI?.close();window.GeoPartyUI?.close();stop();statAbandon();if(relay)relay.close();relay=null;net=null;connected=false;onlineSetup=false;s=null;paused=false;offlinePausedAt=0;autoHidden=false;document.body.dataset.paused='0';show('home');$('home-stats').innerHTML='<div><span class="stat-emblem" aria-hidden="true">✹</span><b>'+counts()+'/'+ids.length+'</b><small>Segells</small></div><div><span class="stat-emblem" aria-hidden="true">🏆</span><b>'+profile.wins+'</b><small>Victòries</small></div><div><span class="stat-emblem" aria-hidden="true">⌃</span><b>'+profile.division+'a</b><small>Divisió</small></div>';$('resume').hidden=!read(RACE,null)&&!read(NET,null)&&!window.GeoPartyUI?.hasSaved()}
function hub(title,html,scene='generic'){show('hub');$('hub').dataset.scene=scene;$('hub-title').textContent=title;$('hub-body').innerHTML=html}
function choices(qid,type){
 const pool=ids.filter(k=>k!==qid&&supports(k,type)&&(type!=='capital'||D[k].capital!==D[qid].capital)&&(type!=='flag'||!D[qid].flagConfusable?.includes(k)&&!D[k].flagConfusable?.includes(qid)));
 const same=pool.filter(k=>D[k].continent===D[qid].continent),other=pool.filter(k=>!same.includes(k));
 return shuffle([qid,...shuffle(same).concat(shuffle(other)).filter((k,i,a)=>type!=='capital'||a.findIndex(v=>D[v].capital===D[k].capital)===i).slice(0,3)])
}
function make(qid,type){return {id:qid,type,choices:choices(qid,type)}}
function advQuestion(a){return {id:a.id,type:a.type,choices:shuffle([a.answer,...shuffle(a.options.filter(x=>x!==a.answer)).slice(0,3)]),correct:a.answer,advanced:true}}
function passportQuestions(count,country,level){const base=shuffle(TYPES.filter(t=>supports(country,t)).map(t=>make(country,t))),bank=shuffle(advanced.filter(a=>a.country===country&&a.level<=level)),out=[];if(level>=2&&bank.length)out.push(advQuestion(bank.shift()));out.push(...base);while(out.length<count&&bank.length)out.push(advQuestion(bank.shift()));for(const prefix of ['continent:','same-continent:','different-continent:'])if(out.length<count)out.push(advQuestion(advById[prefix+country]));return shuffle(out.slice(0,count))}
function questions(count,region,country,level=1){
 if(country)return passportQuestions(count,country,level);
 const pool=ids.filter(k=>!region||D[k].continent===region);
 let order=shuffle(pool),mistakes=shuffle(pool.filter(k=>profile.mistakes[k]>0));
 if(!country&&mistakes.length)order=[...mistakes.slice(0,2),...order.filter(k=>!mistakes.slice(0,2).includes(k))];
 const bank=shuffle(advanced.filter(a=>a.level<=level&&(!region||D[a.country]?.continent===region)&&(!country||a.country===country)));
 const types=shuffle(country?TYPES.filter(t=>supports(country,t)):TYPES),used=new Set();if(country&&types.length<4)types.push('continent');
 return Array.from({length:count},(_,i)=>{
  if(level>=2&&bank.length&&i%Math.max(2,5-level)===1){const a=bank.shift();return advQuestion(a)}
  let type=types[i%types.length];if(type==='continent')return advQuestion(advById['continent:'+country]);let qid=country||order.find(k=>!used.has(k)&&supports(k,type))||order.find(k=>supports(k,type));
  if(!qid||!supports(qid,type)){type=TYPES.find(t=>supports(country||order[i%order.length],t));qid=country||order[i%order.length]}if(!type){const a=bank.shift();if(a)return advQuestion(a);type='flag'}
  used.add(qid);return make(qid,type)
 })
}
function correctId(q){return q.advanced?q.correct:q.id}
function correctLabel(q){return q.advanced?q.correct:q.type==='capital'?D[q.id].capital:s.mode==='passport'||q.type==='map'?'l’opció '+('ABCD'[q.choices.indexOf(q.id)]):D[q.id].name}
function validQuestion(q){
 if(!q||!Array.isArray(q.choices)||q.choices.length!==4||new Set(q.choices).size!==4)return false;
 if(q.advanced){const a=advById[q.id];return !!a&&q.type===a.type&&q.correct===a.answer&&q.choices.includes(q.correct)&&q.choices.every(x=>a.options.includes(x)||x===a.answer)}
 return ids.includes(q.id)&&TYPES.includes(q.type)&&q.choices.includes(q.id)&&q.choices.every(x=>ids.includes(x)&&supports(x,q.type))&&(q.type!=='flag'||q.choices.every(x=>x===q.id||!D[q.id].flagConfusable?.includes(x)&&!D[x].flagConfusable?.includes(q.id)))
}

function quick(){hub('Tria el circuit','<div class="sub-plaque">⏱ 10 proves · 15 s per prova</div><div class="circuit-grid"><button class="circuit world" data-region="">'+tile('')+'<strong>🌐 Tot el món</strong><small>Barreja de continents</small></button>'+continents.map(r=>'<button class="circuit" data-region="'+esc(r)+'">'+tile(r)+'<strong>'+esc(r)+'</strong></button>').join('')+'</div><p class="tip">🏁 Encertar accelera el vehicle. Cada 3 encerts seguits, nitro!</p>','quick')}
let leagueView=profile.division;
const leagueNames=['Nora','Marc','Lina','Nil','Leo','Aina','Kai','Pol','Laia','Jan','Mia','Eric','Ona','Biel','Noa','Martí','Ada','Max','Gala','Hugo','Ivet','Teo','Roc','Sira'];
const pointValues=[10,7,5,3,1];
const memberName=m=>m.id==='player'?playerName():m.name;
const orderStandings=list=>[...list].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.id.localeCompare(b.id));
function validLeagueWorld(w,division){
 const validDiv=ds=>Array.isArray(ds)&&ds.length===5&&ds.every(x=>Array.isArray(x)&&x.length===5)&&new Set(ds.flat().map(m=>m?.id)).size===25&&ds.flat().every(m=>m&&/^(player|ai-(?:[1-9]|1[0-9]|2[0-4]))$/.test(m.id)&&typeof m.name==='string'&&m.name.length<=20&&['player',...Object.keys(typeName)].includes(m.skill)&&Number.isFinite(m.p)&&m.p>=.5&&m.p<=1&&Number.isInteger(m.points)&&m.points>=0&&m.points<=70&&Number.isInteger(m.wins)&&m.wins>=0&&m.wins<=7);
 const d=x=>Number.isInteger(x)&&x>=1&&x<=5;
 return !!w&&d(division)&&validDiv(w.divisions)&&w.divisions[division-1].some(m=>m.id==='player')&&Array.isArray(w.history)&&w.history.length<=8&&w.history.every(h=>h&&Number.isInteger(h.season)&&h.season>=1&&d(h.from)&&d(h.to)&&d(h.rank)&&validDiv(h.divisions)&&h.divisions[h.from-1].some(m=>m.id==='player'))
}
function leagueWorld(){
 if(validLeagueWorld(profile.leagueWorld,profile.division))return profile.leagueWorld;
 const bots=leagueNames.map((name,i)=>({id:'ai-'+(i+1),name,skill:Object.keys(typeName).filter(x=>x!=='continent')[i%8],p:.56+(i%7)*.055,points:0,wins:0}));
 const player={id:'player',name:playerName(),skill:'player',p:.7,points:profile.points[0]||0,wins:0};
 const own=[player,...bots.slice(0,4).map((m,i)=>({...m,points:profile.points[i+1]||0}))];
 const others=bots.slice(4),divisions=Array.from({length:5},(_,i)=>i===profile.division-1?own:others.splice(0,5));
 const w={divisions,history:[]};profile.leagueWorld=w;
 // Migrate existing mid-season: emulate same number of races in all other divisions once.
 for(let i=0;i<profile.history.length;i++)for(let d=0;d<5;d++)if(d!==profile.division-1)simulateDivision(divisions[d],d+1);
 save();return w
}
function simulateDivision(list,division){
 const ranks=list.map(m=>({m,score:m.p*.6+Math.random()*.55+(6-division)*.01})).sort((a,b)=>b.score-a.score||a.m.id.localeCompare(b.m.id));
 ranks.forEach((v,i)=>{v.m.points+=pointValues[i];if(i===0)v.m.wins++})
}
function ownLeague(){const list=leagueWorld().divisions[profile.division-1];return [list.find(m=>m.id==='player'),...list.filter(m=>m.id!=='player')]}
function leagueRace(){const roster=ownLeague();start('league',null,null,null,roster.map(memberName))}
function league(){
 const w=leagueWorld(),d=Math.max(1,Math.min(5,leagueView)),rank=orderStandings(w.divisions[d-1]);
 const tabs='<div class="division-tabs">'+[5,4,3,2,1].map(x=>'<button class="division-tab '+(x===d?'chosen ':'')+(x===profile.division?'own':'')+'" data-action="league-tab" data-div="'+x+'"><b>'+x+'a</b><small>'+(x===profile.division?'Tu':'Div.')+'</small></button>').join('')+'</div>';
 let stages=Array.from({length:7},(_,i)=>'<span class="'+(i<profile.history.length?'done':i===profile.history.length?'current':'')+'">'+(i<profile.history.length?'✓':i+1)+'</span>').join('');
 const rows=rank.map((r,i)=>'<div class="standing league-row '+(r.id==='player'?'me ':'')+(i<2&&d>1?'promotion':i>2&&d<5?'relegation':'neutral')+'"><span class="pos">'+(i+1)+'</span>'+avatar(r.id==='player'?0:1+(Number(r.id.split('-')[1])-1)%4)+'<div class="driver-info"><b>'+esc(r.id==='player'?memberName(r):r.name.toLocaleLowerCase()===playerName().toLocaleLowerCase()?r.name+' · IA':r.name)+'</b><small>'+(r.id==='player'?'Tu · la teva divisió':esc(typeName[r.skill]||'Geografia'))+'</small></div><span class="points">'+r.points+' pts</span></div>').join('');
 hub('Lliga mundial','<div class="league-banner" aria-hidden="true"></div><div class="sub-plaque">Temporada '+(profile.season+1)+' · Divisió '+d+(d===profile.division?' · La teva':'')+'</div>'+tabs+'<div class="season-progress"><strong>🏁 Cursa '+(profile.history.length+1)+' de 7</strong><div class="season-dots">'+stages+'</div></div><div class="league-table"><div class="league-table-head"><span>Pos.</span><span>Pilot / especialitat</span><span>Pts</span></div>'+rows+'</div><div class="league-legend">'+(d>1?'<span>▲ Pugen 1–2</span>':'<span>🏆 Primera divisió</span>')+(d<5?'<span>▼ Baixen 4–5</span>':'<span>Divisió de base</span>')+'</div><p class="tip">Lliga de rivals virtuals · les altres divisions també disputen cada jornada.</p>'+(d===profile.division?'<button class="primary" data-action="league-race">🏁 Comença la cursa</button>':'<button class="primary" data-action="league-own">Torna a la meva divisió</button>')+'<button class="secondary" data-action="league-history">📈 Historial de temporades</button>','league')
}
function leagueHistory(){
 const w=leagueWorld(),history=w.history.slice().reverse();
 hub('Trajectòria de lliga','<div class="league-banner"></div><div class="sub-plaque">5 divisions · Temporada '+(profile.season+1)+'</div><div class="score-card"><h3>Les teves temporades</h3>'+(history.length?history.map(h=>'<div class="score-row"><b>Temp. '+h.season+'</b><span>'+h.rank+'a posició · D'+h.from+'</span><b>'+(h.to<h.from?'▲':h.to>h.from?'▼':'→')+' D'+h.to+'</b></div>').join(''):'<p>Acaba set curses per veure el primer canvi de divisió.</p>')+'</div>'+(history.length?'<div class="score-card"><h3>Classificació de l’última temporada</h3>'+history[0].divisions.map((list,i)=>'<details><summary>Divisió '+(i+1)+'</summary>'+list.map((m,j)=>'<div class="score-row"><b>'+(j+1)+'</b><span>'+esc(m.name)+'</span><b>'+m.points+' pts</b></div>').join('')+'</details>').join('')+'</div>':'')+'<button class="primary" data-action="league-own">Torna a la lliga</button>','scores')
}
function leagueReward(ranking){
 const w=leagueWorld(),d=profile.division-1,roster=ownLeague(),lookup=Object.fromEntries(roster.map(m=>[m.id,m]));const keys=s.leagueRoster||roster.map(m=>m.id);
 ranking.forEach((v,i)=>{const m=lookup[keys[v.i]];if(m){m.points+=pointValues[i];if(i===0)m.wins++}});
 for(let j=0;j<5;j++)if(j!==d)simulateDivision(w.divisions[j],j+1);
 profile.history.push(ranking.findIndex(x=>x.i===0)+1);profile.points=roster.map(m=>m.points);
 if(profile.history.length<7)return 'Punts de les cinc divisions actualitzats.';
 const final=w.divisions.map(orderStandings),old=profile.division,rank=final[d].findIndex(x=>x.id==='player')+1,next=Array.from({length:5},()=>[]);
 final.forEach((list,j)=>list.forEach((m,i)=>{const dest=j+(i<2&&j>0?-1:i>=3&&j<4?1:0);next[dest].push({...m,points:0,wins:0})}));
 const to=next.findIndex(list=>list.some(m=>m.id==='player'))+1;
 w.history.push({season:profile.season+1,from:old,to,rank,divisions:final.map(list=>list.map(m=>({id:m.id,name:memberName(m),skill:m.skill,p:m.p,points:m.points,wins:m.wins})))});w.history=w.history.slice(-8);w.divisions=next;profile.division=to;leagueView=to;
 if(to<old)profile.trophies.ascents++;profile.history=[];profile.points=[0,0,0,0,0];profile.season++;
 return to===old?'Mantens la divisió '+old:to<old?'Has pujat a '+to+'a divisió!':'Baixes a '+to+'a divisió.'
}
function passport(){
 let unlocked=true;
 const parts=continents.map(r=>{const count=ids.filter(k=>D[k].continent===r&&profile.seals[k]).length,total=ids.filter(k=>D[k].continent===r).length;const ok=unlocked;unlocked=unlocked&&count>=Math.min(5,total);return '<button class="passport-region" data-continent="'+esc(r)+'" '+(ok?'':'disabled')+'>'+tile(r)+'<strong>'+esc(r)+'</strong><span class="stamp-count">'+(ok?count+'/'+total+(count===total?' · 🏅':''):'🔒')+'</span><span class="region-arrow" aria-hidden="true">›</span></button>'});
 const count=counts();
 hub('Passaport del món','<div class="passport-banner"><div class="passport-count"><strong>'+count+' segells col·leccionats</strong><b>'+count+'/'+ids.length+'</b></div><div class="passport-art" aria-hidden="true"></div></div><div class="passport-regions">'+parts.join('')+'</div><p class="tip">Encerta 3 de 4 proves del país. Amb 5 segells desbloqueges el continent següent. Pots tornar-hi per millorar.</p>','passport')
}
function continent(r){
 const list=ids.filter(k=>D[k].continent===r),count=list.filter(k=>profile.seals[k]).length;
 hub(r,'<div class="continent-banner">'+tile(r)+'<span class="continent-medal">✹ <b>'+count+'/'+list.length+'</b><small>segells</small></span></div><div class="sub-plaque">Encerta 3 de 4 proves</div><div class="country-grid">'+list.map(k=>{const c=D[k],seal=Boolean(profile.seals[k]),[x,y,w,h]=c.box||[0,0,1,1];return '<button class="country '+(seal?'sealed':'')+'" data-country="'+k+'"><span class="stamp-graphic"><svg viewBox="'+[x-w*.1,y-h*.1,w*1.2,h*1.2].join(' ')+'" aria-hidden="true"><path d="'+String(c.shape||'')+'" fill="#b99455"/></svg><img src="'+c.flag+'" alt=""></span><b>'+esc(c.name)+'</b><small>'+(seal?'✓ Segell':'4 proves')+'</small></button>'}).join('')+'</div><button class="secondary" data-action="passport">‹ Torna al passaport</button>','continent')
}
function levelFor(mode,country){return mode==='league'?6-profile.division:mode==='cup'?Math.min(5,(profile.cup?.stage||0)+2):mode==='passport'?Math.min(5,1+Math.floor(counts()/12)):1}
function start(mode,region=null,country=null,plan=null,names=null){
 stop();paused=false;offlinePausedAt=0;autoHidden=false;document.body.dataset.paused='0';const level=mode==='training'?train.level:levelFor(mode,country);
 s={mode,region,country,room:mode==='online'?net?.room:null,questions:plan||questions(country?4:10,region,country,level),round:0,names:names||[playerName(),...rivals.map(r=>r.name)],pos:names?names.map(()=>0):[0,0,0,0,0],streak:names?names.map(()=>0):[0,0,0,0,0],correct:names?names.map(()=>0):[0,0,0,0,0],answers:null,phase:'ask',started:Date.now(),limit:mode==='training'?(train.level===1?15000:train.level===3?12000:9000):15000,level,finished:false};
 if(mode==='training')s.training={...train};if(mode==='league')s.leagueRoster=ownLeague().map(m=>m.id);if(mode!=='online')initializeAI();statAbandon();statAttach(true);renderRace();beginTimer();persist()
}
function cupStart(){
 const me=playerName(),pool=cupRivals.map(r=>r.name).filter(n=>n.toLocaleLowerCase()!==me.toLocaleLowerCase());if(pool.length<7)pool.push(...leagueNames.filter(n=>!pool.includes(n)&&n.toLocaleLowerCase()!==me.toLocaleLowerCase()).slice(0,7-pool.length));const teams=[me,...shuffle(pool).slice(0,7)];
 profile.cup={stage:0,teams,rounds:[Array.from({length:4},(_,i)=>({a:teams[2*i],b:teams[2*i+1],winner:null}))],done:false,won:false};save();cupMenu()
}
function cupMenu(){
 const c=profile.cup,stageNames=['Quarts de final','Semifinals','Gran final'];
 let body='<div class="league-banner"></div><div class="sub-plaque">🏆 Copa del Món · 8 pilots</div>';
 if(c){
  body+='<div class="cup-stages">'+stageNames.map((x,i)=>'<span class="'+(i<c.stage?'done':i===c.stage&&!c.done?'current':'')+'"><b>'+(i<c.stage?'✓':i+1)+'</b>'+x+'</span>').join('')+'</div><div class="cup-bracket">'+c.rounds.map((round,i)=>'<div class="cup-round"><h3>'+stageNames[i]+'</h3>'+round.map(m=>'<div class="cup-match '+(m.a===c.teams[0]||m.b===c.teams[0]?'mine':'')+'"><span class="'+(m.winner===m.a?'won':'')+'">'+avatar(Math.max(0,c.teams.indexOf(m.a))%5)+esc(cupPilotName(m.a))+'</span><b>VS</b><span class="'+(m.winner===m.b?'won':'')+'">'+esc(cupPilotName(m.b))+avatar(Math.max(0,c.teams.indexOf(m.b))%5)+'</span></div>').join('')+'</div>').join('')+'</div>';
  if(c.done)body+='<div class="sub-plaque">'+(c.won?'🏆 Campió del món!':'Copa finalitzada')+'</div><button class="primary" data-action="cup-new">Nova Copa del Món</button>';
  else body+='<button class="primary" data-action="cup-race">🏁 '+stageNames[c.stage]+'</button>';
 }else body+='<p class="tip">Guanya tres duels consecutius. Els rivals són cada cop més ràpids i experts.</p><button class="primary" data-action="cup-new">Comença la Copa</button>';
 hub('Copa del Món',body,'cup')
}
function cupRace(){const c=profile.cup;if(!c||c.done)return;const m=c.rounds[c.stage].find(m=>m.a===c.teams[0]||m.b===c.teams[0]);if(m)start('cup',null,null,null,[c.teams[0],m.a===c.teams[0]?m.b:m.a])}
function cupReward(won){
 const c=profile.cup;if(!c||c.done)return '';const round=c.rounds[c.stage],me=c.teams[0];
 for(const m of round){if(m.a===me||m.b===me)m.winner=won?me:(m.a===me?m.b:m.a);else m.winner=Math.random()<.5?m.a:m.b}
 if(!won){c.done=true;return 'Eliminat de la Copa del Món'}
 if(c.stage===2){c.done=true;c.won=true;c.stage=3;profile.trophies.cups++;return '🏆 Campió del món!'}
 const ws=round.map(r=>r.winner);c.stage++;c.rounds.push(Array.from({length:ws.length/2},(_,i)=>({a:ws[2*i],b:ws[2*i+1],winner:null})));return 'Classificat per la '+(c.stage===1?'semifinal':'final')+'!'
}

const submenuArt=(name,extra='')=>'<span class="geo-sub-icon geo-art-'+name+(extra?' '+extra:'')+'" aria-hidden="true"></span>';
const scoreMode=x=>({quick:'Cursa ràpida',league:'Lliga',passport:'Passaport',cup:'Copa',online:'En línia',party:'Grup',duel:'Duel',training:'Entrenament'})[x]||'Cursa';
function trophyRoom(){
 const t=profile.trophies,stats=[{art:'cup',label:'Copes del Món',n:t.cups||0},{art:'passport',label:'Segells de passaport',n:counts(),display:counts()+'/'+ids.length},{art:'perfect',label:'Curses perfectes',n:t.perfect||0},{art:'ascent',label:'Ascensos de divisió',n:t.ascents||0},{art:'wins',label:'Victòries totals',n:profile.wins||0},{art:'races',label:'Curses disputades',n:profile.races||0}];
 hub('Sala de trofeus','<div class="geo-trophy-room"><div class="geo-cabinet" aria-label="Els meus trofeus">'+stats.map(x=>'<article class="geo-award '+(x.n>0?'earned':'locked')+'"><div class="geo-award-spot">'+submenuArt(x.art)+'</div><div class="geo-award-label">'+esc(x.label)+'</div><b class="geo-award-count">'+esc(x.display??x.n)+'</b></article>').join('')+'</div><button class="primary geo-illustrated-action" data-action="scores">'+submenuArt('races')+'<span>El meu historial</span></button></div>','trophies')
}
function scoreGauge(best){
 const angle=d=>(d-90)*Math.PI/180,point=(r,a)=>[70+r*Math.cos(a),70+r*Math.sin(a)],needle=angle(-135+270*Math.max(0,Math.min(1,best/1150))),end=point(45,needle),left=point(5,needle+Math.PI/2),right=point(5,needle-Math.PI/2);
 const ticks=Array.from({length:13},(_,i)=>{const a=angle(-135+270*i/12),p=point(i%2?48:44,a),q=point(56,a);return '<path d="M'+p.join(' ')+' L'+q.join(' ')+'" stroke="'+(i>=10?'#f66047':'#ffdf95')+'" stroke-width="'+(i%2?2:3.4)+'" stroke-linecap="round"/>'}).join('');
 return '<svg class="geo-speedometer" viewBox="0 0 140 140" aria-hidden="true"><defs><linearGradient id="dial-gold" x2="0.8" y2="1"><stop stop-color="#fff5a9"/><stop offset=".45" stop-color="#d89b2a"/><stop offset=".75" stop-color="#ffdc72"/><stop offset="1" stop-color="#9d631a"/></linearGradient><radialGradient id="dial-dark"><stop stop-color="#194a4c"/><stop offset="1" stop-color="#07262e"/></radialGradient></defs><circle cx="70" cy="70" r="67" fill="url(#dial-gold)" stroke="#ffe8a0" stroke-width="2"/><circle cx="70" cy="70" r="60" fill="url(#dial-dark)" stroke="#82521c" stroke-width="2"/>'+ticks+'<path d="M'+left.join(' ')+' L'+end.join(' ')+' L'+right.join(' ')+' Z" fill="#db4230" stroke="#ff9a5d" stroke-width="1"/><circle cx="70" cy="70" r="11" fill="url(#dial-gold)" stroke="#ffdf91" stroke-width="1.5"/><circle cx="70" cy="70" r="6" fill="#102d36"/><text x="70" y="106" text-anchor="middle" fill="#f3ce72" font-size="12" font-weight="800" letter-spacing="2">GEO</text></svg>'
}
function scoreGraph(log){
 if(!log.length)return '<div class="geo-empty-graph"><div class="geo-empty-grid"></div><p>Juga una cursa per començar l’historial.</p></div>';
 const left=34,right=310,top=17,bottom=110,max=125,points=log.map((x,i)=>[left+16+(right-left-32)*(log.length===1?.5:i/Math.max(1,log.length-1)),bottom-Math.max(0,Math.min(max,x.score/x.total))/max*(bottom-top)]);
 const axis=[0,25,50,75,100,125].map(n=>{const y=bottom-n/max*(bottom-top);return '<path d="M'+left+' '+y+' H'+right+'" stroke="#748b7a44" stroke-width=".8"/><text x="27" y="'+(y+3)+'" text-anchor="end" fill="#ffecc4" font-size="9">'+n+'</text>'}).join('');
 const area='M'+points[0][0]+' '+bottom+' L'+points.map(p=>p.join(' ')).join(' L')+' L'+points[points.length-1][0]+' '+bottom+' Z';
 const date=i=>new Date(log[i].at).toLocaleDateString('ca-ES',{day:'numeric',month:'short'});
 const dates=log.length===1?'<text x="'+points[0][0]+'" y="125" text-anchor="middle" fill="#ffecc4" font-size="9">'+esc(date(0))+'</text>':'<text x="'+left+'" y="125" text-anchor="start" fill="#ffecc4" font-size="9">'+esc(date(0))+'</text><text x="'+right+'" y="125" text-anchor="end" fill="#ffecc4" font-size="9">'+esc(date(log.length-1))+'</text>';
 return '<svg class="geo-score-chart" viewBox="0 0 320 132" role="img" aria-label="Evolució de punts per prova de les últimes '+log.length+' curses"><defs><linearGradient id="score-area" x2="0" y2="1"><stop stop-color="#efb13b" stop-opacity=".36"/><stop offset="1" stop-color="#efb13b" stop-opacity="0"/></linearGradient></defs>'+axis+'<path d="M'+left+' '+top+' V'+bottom+' H'+right+'" stroke="#e9c47d" stroke-width="1.2" fill="none"/><path d="'+area+'" fill="url(#score-area)"/><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#ffd474" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+points.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.6" fill="#ffe8a1" stroke="#d28d22" stroke-width="1.4"/>'+((points.length<=5||i===points.length-1)?'<text x="'+p[0]+'" y="'+Math.max(10,p[1]-7)+'" text-anchor="middle" fill="#fff3cd" font-weight="800" font-size="9">'+Math.round(log[i].score/log[i].total)+'</text>':'')).join('')+dates+'</svg>'
}
function scoreRow(x){const date=new Date(x.at).toLocaleDateString('ca-ES',{day:'numeric',month:'short'});return '<div class="geo-result-row">'+submenuArt(x.rank===1?'wins':'races')+'<div class="geo-result-main"><b>'+x.rank+'a posició</b><small>'+esc(scoreMode(x.mode))+'</small></div><time datetime="'+new Date(x.at).toISOString()+'">'+esc(date)+'</time><strong>'+x.score+' pts</strong></div>'}
function scores(){
 window.GeoRankedUI?.close();
 const log=profile.scoreHistory.slice(-20),best=profile.scoreHistory.length?Math.max(...profile.scoreHistory.map(x=>x.score)):0,recent=log.slice().reverse().slice(0,8);
 hub('Puntuacions','<div class="geo-scores-dashboard"><div class="geo-score-hero">'+scoreGauge(best)+'<div class="geo-record-badge"><span>Rècord personal</span><strong>'+best+' <small>pts</small></strong></div></div><section class="geo-score-panel"><h3>Evolució de punts</h3>'+scoreGraph(log)+'<p class="geo-chart-note">Punts per prova · Últimes '+log.length+' curses locals</p></section><section class="geo-score-panel geo-recent-panel"><h3>Resultats recents</h3>'+(recent.length?recent.slice(0,4).map(scoreRow).join('')+(recent.length>4?'<details class="geo-more-results"><summary>Més resultats</summary>'+recent.slice(4).map(scoreRow).join('')+'</details>':''):'<p class="geo-no-results">Encara no hi ha cap resultat. Les teves curses apareixeran aquí.</p>')+'</section><button class="primary geo-illustrated-action" data-action="ranking">'+submenuArt('cup')+'<span>Classificació mundial</span></button></div>','scores')
}

function trainPool(){const a=Object.keys(typeName).slice(4).includes(train.type);return a?advanced.filter(q=>q.type===train.type&&q.level<=train.level&&(!train.region||D[q.country]?.continent===train.region)):ids.filter(k=>supports(k,train.type)&&(!train.region||D[k].continent===train.region))}

function training(){
 const pool=trainPool(),key=[train.type,train.region,train.level].join('|'),r=profile.trainingRecords[key],options=['',...continents];
 const categories=Object.entries(typeName).filter(([k])=>k!=='continent').map(([k,v])=>'<button class="training-choice geo-category '+(train.type===k?'chosen':'')+'" data-train-type="'+k+'" aria-pressed="'+(train.type===k)+'">'+submenuArt(k)+'<span>'+esc(v)+'</span></button>').join('');
 const levels=[[1,'Fàcil','easy'],[3,'Mitjana','medium'],[5,'Difícil','hard']].map(([n,t,c])=>'<button class="training-choice geo-difficulty '+c+' '+(train.level===n?'chosen':'')+'" data-train-level="'+n+'" aria-pressed="'+(train.level===n)+'">'+submenuArt('helmet')+'<span>'+t+'</span></button>').join('');
 hub('Entrenament','<div class="geo-training-dashboard"><div class="geo-training-banner"><h3>Tria el teu repte</h3></div><div class="training-categories geo-category-grid">'+categories+'</div><div class="geo-train-filters"><div class="geo-continent-control"><label for="train-region">'+submenuArt('map')+'<span>Continent</span></label><select class="join-input" id="train-region">'+options.map(r=>'<option value="'+esc(r)+'" '+(r===train.region?'selected':'')+'>'+esc(r||'Tot el món')+'</option>').join('')+'</select></div><div class="geo-level-control"><div class="geo-level-label">'+submenuArt('wins')+'<span>Dificultat</span></div><div class="training-levels geo-level-grid">'+levels+'</div></div></div><div class="geo-train-status"><div>'+submenuArt('wins')+'<b>'+pool.length+' proves disponibles</b></div><div>'+submenuArt('cup')+'<span><small>Rècord d’aquest repte</small><b>'+(r?r.best+' pts · '+r.attempts+' intents':'Cap rècord')+'</b></span></div></div>'+(pool.length<3?'<p class="geo-train-warning" role="status">Canvia el continent o la dificultat per trobar prou proves.</p>':'')+'<button class="primary geo-illustrated-action" data-action="train-start" '+(pool.length<3?'disabled':'')+'>'+submenuArt('wins')+'<span>Comença a entrenar</span></button></div>','training')
}

function trainingStart(){const pool=shuffle(trainPool());if(pool.length<3)return;const q=pool.slice(0,10).map(k=>typeof k==='string'?make(k,train.type):advQuestion(k));start('training',train.region,null,q,[playerName(),rivals[0].name])}
function trainingReward(){const x=s.training||train,key=[x.type,x.region,x.level].join('|'),r=profile.trainingRecords[key]||{best:0,attempts:0,correct:0,total:0,at:0};r.best=Math.max(r.best,s.pos[0]);r.attempts++;r.correct+=s.correct[0];r.total+=s.questions.length;r.at=Date.now();profile.trainingRecords[key]=r;return 'Rècord d’entrenament: '+r.best+' pts'}
function ranking(){if(window.GeoRankedUI){window.GeoRankedUI.open({openHub:hub,escape:esc,scores,portal});return}hub('Classificació mundial','<div class="training-levels ranking-tabs"><button class="training-choice '+(rankingPeriod==='weekly'?'chosen':'')+'" data-action="rank-week">Aquesta setmana</button><button class="training-choice '+(rankingPeriod==='all'?'chosen':'')+'" data-action="rank-all">Tot el temps</button></div><div class="score-card"><h3>'+(rankingPeriod==='weekly'?'Classificació setmanal':'Classificació històrica')+'</h3><p>La classificació pública encara no està disponible. Per garantir puntuacions reals, cal un compte Remena i partides de competició verificades pel servidor.</p><p>Les teves puntuacions locals no es publiquen automàticament.</p></div><button class="secondary" data-action="scores">Torna a les meves puntuacions</button>','scores')}

function editAlias(){
 hub('El meu pilot','<div class="geo-pilot-garage"><div class="geo-pilot-id"><span class="geo-pilot-lanyard" aria-hidden="true"></span>'+submenuArt('pilot')+'<div class="geo-pilot-identity"><span>Àlies de Remena</span><b>'+esc(globalName())+'</b></div></div><div class="geo-pilot-panel"><label for="geo-alias">Nom del pilot</label><input id="geo-alias" class="join-input" maxlength="20" value="'+esc(profile.localAlias)+'" placeholder="'+esc(globalName())+'" autocomplete="off"><p>Si el deixes buit, jugaràs amb el teu àlies de Remena.</p><button class="primary" data-action="alias-save">Desa el nom</button></div><div class="geo-pilot-car" aria-hidden="true"></div></div>','pilot')
}

function track(){
 const max=s.questions.length*115;const maxPos=Math.max(...s.pos);
 $('track').dataset.lanes=s.names.length;
 $('track').innerHTML='<div class="finish-line"></div>'+s.names.map((name,i)=>{const t=Math.min(1,s.pos[i]/max);return '<div class="lane lane-'+i+' '+(i===myIndex()?'player-lane':'')+'"><span class="racer-tag">'+esc(soloPilotName(name,i))+'<small>'+s.pos[i]+' pts'+(s.ai?.[i]?' · <span class=ai-time>'+aiLabel(i)+'</span>':'')+'</small></span><div class="racer '+(s.pos[i]===maxPos&&maxPos?'ahead':'')+'" style="left:calc('+t*100+'% - '+t*48+'px)">'+vehicle(i)+'</div></div>'}).join('')
}
function updateTrack(){const max=s.questions.length*115;const maxPos=Math.max(...s.pos);[...$('track').querySelectorAll('.lane')].forEach((el,i)=>{el.querySelector('.racer').style.left='calc('+Math.min(100,s.pos[i]/max*100)+'% - '+Math.min(48,s.pos[i]/max*48)+'px)';el.querySelector('.racer').classList.toggle('ahead',s.pos[i]===maxPos&&maxPos>0);el.querySelector('small').innerHTML=s.pos[i]+' pts'+(s.ai?.[i]?' · <span class=ai-time>'+aiLabel(i)+'</span>':'')});status()}
const myIndex=()=>s?.mode==='party'?s.mySlot:s?.mode==='online'&&net?.role==='guest'?1:0;
function status(){const i=myIndex(),p=s.pos[i],rank=1+s.pos.filter(x=>x>p).length;$('rank').textContent=rank+'a posició';$('combo').textContent='⚡ Ratxa '+s.streak[i];$('distance').textContent=s.correct[i]+'/'+(Math.min(s.questions.length,s.round+(s.phase==='ask'?0:1)))+' encerts'}
function spreadMapMarkers(points,x,y,w,h,r){const marks=[],loX=x+r*1.3,hiX=x+w-r*4.5,loY=y+r*1.3,hiY=y+h-r*1.3,clamp=(p)=>[Math.max(loX,Math.min(hiX,p[0])),Math.max(loY,Math.min(hiY,p[1]))],free=a=>marks.every(b=>Math.hypot(a[0]-b[0],a[1]-b[1])>=2.45*r);for(const p of points){const candidates=[clamp(p)];for(const k of [2.6,4.2,5.8,7.4,9])for(let j=0;j<16;j++){const a=j*Math.PI/8;candidates.push(clamp([p[0]+Math.cos(a)*k*r,p[1]+Math.sin(a)*k*r]))}for(let cy=loY;cy<=hiY;cy+=2.6*r)for(let cx=loX;cx<=hiX;cx+=2.6*r)candidates.push([cx,cy]);candidates.sort((a,b)=>Math.hypot(a[0]-p[0],a[1]-p[1])-Math.hypot(b[0]-p[0],b[1]-p[1]));marks.push(candidates.find(free)||candidates[0])}return marks}
function map(q){let points=q.choices.map(k=>D[k].center),minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));let w=Math.max(24,maxX-minX+18),h=Math.max(18,maxY-minY+13);if(w/h<1.6)w=h*1.6;else if(w/h>2.6)h=w/2.6;let x=(minX+maxX-w)/2,y=(minY+maxY-h)/2;const rr=w/37;let marks=spreadMapMarkers(points,x,y,w,h,rr);return '<div class="map-wrap"><svg class="map-visual" viewBox="'+[x,y,w,h].join(' ')+'" aria-label="Mapa amb quatre països marcats">'+Object.entries(world).map(([k,p])=>'<path d="'+p+'" fill="'+(q.choices.includes(k)?'#ecc65f':'#d6e8b5')+'" stroke="#91ac91" stroke-width=".55" vector-effect="non-scaling-stroke"/>').join('')+q.choices.map((k,i)=>{const p=marks[i],orig=points[i];return '<g class="map-choice" data-answer="'+k+'" tabindex="0" role="button" aria-label="Ubicació '+('ABCD'[i])+'"><path d="M'+orig.join(',')+' L'+p.join(',')+'" stroke="#1b4355" stroke-width="'+rr/5+'"/><circle class="map-bubble" cx="'+p[0]+'" cy="'+p[1]+'" r="'+rr+'" fill="#21475d" stroke="#fff4c9" stroke-width="'+rr/5+'"/><text x="'+p[0]+'" y="'+(p[1]+rr*.43)+'" text-anchor="middle" fill="white" font-size="'+rr*1.18+'" font-weight="900">'+('ABCD'[i])+'</text></g>'}).join('')+'</svg><div class="map-tools"><button type="button" data-map-zoom="in" aria-label="Amplia el mapa">+</button><button type="button" data-map-zoom="out" aria-label="Allunya el mapa">−</button><button type="button" data-map-zoom="reset" aria-label="Vista inicial">↺</button></div></div>'}
function question(){const q=s.questions[s.round],c=D[q.id];$('category').textContent=typeName[q.type];$('q-count').textContent=(s.round+1)+' / '+s.questions.length;let visual='',prompt='';
const reverse=s.mode==='passport'&&!q.advanced&&['flag','shape'].includes(q.type);
if(reverse){prompt=q.type==='flag'?'Quina és la bandera de '+c.name+'?':'Quina silueta correspon a '+c.name+'?';visual='<div class="passport-question-tip">'+(q.type==='flag'?'Tria la bandera correcta':'Tria la forma correcta')+'</div>'}
else if(q.advanced){const a=advById[q.id];prompt=a.prompt;visual=s.mode==='party'&&q.type!=='continent'?'<div class="advanced-visual geo-party-question-art" aria-hidden="true">'+submenuArt(q.type)+'</div>':'<div class="advanced-visual" aria-hidden="true">'+({river:'≈',mountain:'⛰',monument:'🏛',border:'▧',continent:'🌍'})[q.type]+'</div>'}else if(q.type==='flag'){prompt='De quin país és aquesta bandera?';visual='<img class="flag-visual" src="'+c.flag+'" alt="Bandera del país a descobrir">'}else if(q.type==='capital'){prompt=c.capitalPrompt||'Quina és la capital de '+c.name+'?';visual='<div class="capital-visual" aria-hidden="true"><svg viewBox="0 0 160 76"><path d="M22 30 Q80 -5 138 30 Z" fill="#c69a55" stroke="#8f6937" stroke-width="2"/><path d="M30 33 H130 V38 H30 Z M24 67 H136 V72 H24 Z M35 42 H45 V65 H35 Z M61 42 H71 V65 H61 Z M88 42 H98 V65 H88 Z M114 42 H124 V65 H114 Z" fill="#c69a55" stroke="#a67738" stroke-width="2"/><circle cx="80" cy="21" r="6" fill="#f3d37a"/></svg></div>'}else if(q.type==='shape'){prompt='Quin país té aquesta forma?';const [x,y,w,h]=c.box;visual='<svg class="shape-visual" viewBox="'+[x-w*.1,y-h*.1,w*1.2,h*1.2].join(' ')+'" aria-label="Silueta del país"><path d="'+c.shape+'" fill="#3d9b40" stroke="#216635" stroke-width=".8" vector-effect="non-scaling-stroke"/></svg>'}else{prompt='Situa '+c.name+' al mapa';visual=map(q)}
$('question').dataset.kind=q.type;$('question').classList.remove('reveal','good','bad');$('prompt').textContent=prompt;$('visual').innerHTML=visual;$('answers').innerHTML=q.choices.map((k,i)=>{
 if(reverse){const v=D[k],label='Opció '+('ABCD'[i]);let art='';if(q.type==='flag')art='<img src="'+v.flag+'" alt="">';else{const [x,y,w,h]=v.box;art='<svg viewBox="'+[x-w*.1,y-h*.1,w*1.2,h*1.2].join(' ')+'" aria-hidden="true"><path d="'+v.shape+'" fill="#328455" stroke="#1b5536" stroke-width=".7" vector-effect="non-scaling-stroke"/></svg>'}return '<button class="answer visual-answer" data-answer="'+esc(k)+'" aria-label="'+label+'">'+art+'<small>'+label+'</small></button>'}
 return '<button class="answer" data-answer="'+esc(k)+'">'+esc(q.advanced?k:q.type==='map'?'Ubicació '+('ABCD'[i]):q.type==='capital'?D[k].capital:D[k].name)+'</button>'
}).join('');$('feedback').textContent='';$('clock').textContent=Math.ceil(Math.max(0,s.limit-(Date.now()-s.started))/1000);$('round-label').textContent='Tram '+(s.round+1)+' de '+s.questions.length;if(s.phase==='reveal')revealUI();else if(s.phase==='wait')waitingUI();else if(s.answers?.[myIndex()])lockAnswers('Esperant el rival…')}
function renderRace(){show('game');$('race-label').textContent=s.mode==='passport'?'MISSIÓ · '+D[s.country].name.toUpperCase():s.mode==='league'?'LLIGA MUNDIAL · DIVISIÓ '+profile.division:s.mode==='training'?'ENTRENAMENT · '+typeName[s.training?.type||train.type].toUpperCase():s.mode==='cup'?'COPA DEL MÓN · '+['QUARTS','SEMIFINAL','FINAL'][profile.cup?.stage||0]:s.mode==='party'?'GRAN PREMI EN LÍNIA':s.mode==='online'?'DUEL EN LÍNIA':'GRAN PREMI · '+(s.region||'MÓN');$('net-status').textContent='';track();status();question()}
function lockAnswers(msg){$('answers').querySelectorAll('button').forEach(b=>b.disabled=true);$('visual').querySelectorAll('.map-choice').forEach(b=>b.classList.add('disabled'));if(msg)$('feedback').textContent=msg}
function stop(){clearInterval(timer);timer=null;clearTimeout(revealTimer);revealTimer=null}
function canAdvance(){return !!s&&!s.finished&&!paused&&s.phase==='reveal'&&(s.mode!=='online'||(net?.role==='host'&&connected))}
function scheduleNext(){
 clearTimeout(revealTimer);revealTimer=null;
 if(!canAdvance())return;
 const stay=Math.max(0,(s.revealAt||Date.now())+REVEAL_MS-Date.now());
 revealTimer=setTimeout(()=>{revealTimer=null;if(canAdvance())next()},stay)
}
function beginTimer(){
 stop();if(!s||s.finished||paused||s.mode==='online'&&!connected)return;
 if(s.mode!=='online'&&!s.ai)initializeAI(true);
 if(s.phase==='reveal')scheduleNext();
 const tick=()=>{
  if(paused||!s||s.finished)return;
  if(s.mode!=='online'){tickAI();if(s.phase==='wait'){if(aiFinished())finish();return}}
  if(s.phase!=='ask')return;
  let left=Math.max(0,s.limit-(Date.now()-s.started));$('clock').textContent=Math.ceil(left/1000);if(left<=0){if(s.mode==='online'){if(net?.role==='host')hostResolve(true);else if(!s.answers?.[1])answer(null)}else answer(null)}
 };
 timer=setInterval(tick,100);tick()
}
function gain(correct,ms,streak){if(!correct)return s.mode==='online'?8:0;return 75+Math.round(25*Math.max(0,1-ms/(s.limit||15000)))+(streak>0&&streak%3===0?15:0)}
function cpu(q,i){
 const r=(s.mode==='league'?ownLeague().find(m=>m.id===s.leagueRoster?.[i]):null)||cupRivals.find(x=>x.name===s.names[i])||rivals[i-1]||rivals[0],level=s.level||levelFor(s.mode,s.country),prob=Math.max(.35,Math.min(.96,.43+(level-1)*.105+(r.p-.65)*.4+(r.skill===q.type?.10:0)));
 const ms=Math.round(Math.max(1000,Math.min(14500,8500-(level-1)*1700+Math.random()*3500)));
 return {id:Math.random()<prob?correctId(q):shuffle(q.choices.filter(x=>x!==correctId(q)))[0],ms}
}
function planAI(i,round,at){const q=s.questions[round],a=cpu(q,i);return {round,at,due:at+a.ms,a}}
function initializeAI(legacy=false){
 const r=legacy?s.round+(s.phase==='reveal'?1:0):0,now=Date.now();
 s.level??=levelFor(s.mode,s.country);s.ai=[null,...s.names.slice(1).map((_,i)=>r>=s.questions.length?{round:r,done:true}:planAI(i+1,r,now))];
}
function aiLabel(i){const a=s.ai?.[i];return !a?'':a.done?'🏁':Math.min(s.questions.length,a.round+1)+'/'+s.questions.length+' · '+Math.max(0,Math.ceil((a.due-Date.now())/1000))+'s'}
function aiFinished(){return s.ai?.slice(1).every(a=>a.done)}
function fx(i,ok){const r=$('track').querySelectorAll('.racer')[i];if(!r)return;r.classList.remove('engine-fail','engine-boost');void r.offsetWidth;r.classList.add(ok?'engine-boost':'engine-fail');setTimeout(()=>r.classList.remove('engine-boost','engine-fail'),850)}
function applyScore(i,a,q){const ok=a?.id===correctId(q);if(ok){s.correct[i]++;s.streak[i]++}else s.streak[i]=0;const g=gain(ok,a?.ms??15000,s.streak[i]);s.pos[i]+=g;return {g,ok}}
function tickAI(force=false){
 if(!s.ai)return;const now=Date.now();let updated=false;const lanes=$('track').querySelectorAll('.lane');
 for(let i=1;i<s.ai.length;i++){
  let a=s.ai[i],guard=0;
  while(!a.done&&(force||now>=a.due)&&guard++<10){
   const z=applyScore(i,a.a,s.questions[a.round]);fx(i,z.ok);updated=true;
   const nextRound=a.round+1;s.ai[i]=a=nextRound>=s.questions.length?{round:nextRound,done:true}:planAI(i,nextRound,a.due+REVEAL_MS);
  }
  const lab=lanes[i]?.querySelector('.ai-time');if(lab)lab.textContent=aiLabel(i)
 }
 if(updated){updateTrack();persist()}
}
function soloResolve(a){
 const q=s.questions[s.round],z=applyScore(0,a,q);s.answers=[a];s.gains=[z.g];s.phase='reveal';s.revealAt=Date.now();
 const k=q.advanced?advById[q.id]?.country:q.id;if(k)profile.mistakes[k]=z.ok?Math.max(0,(profile.mistakes[k]||0)-1):(profile.mistakes[k]||0)+1;
 save();persist();revealUI();updateTrack();fx(0,z.ok);scheduleNext()
}
function waitingUI(){lockAnswers();$('feedback').textContent='Has acabat! Els rivals encara són al circuit.';$('clock').textContent='✓';$('answers').innerHTML='<button class="answer" data-action="fastfinish">🏁 Veure el resultat ara</button>'}

function resolve(a){stop();let q=s.questions[s.round];s.answers=a;s.gains=a.map((v,i)=>{const ok=v?.id===q.id;if(ok){s.correct[i]++;s.streak[i]++}else s.streak[i]=0;const g=gain(ok,v?.ms??15000,s.streak[i]);s.pos[i]+=g;return g});s.phase='reveal';s.revealAt=Date.now();const idx=myIndex();if(s.mode!=='online'){if(a[idx]?.id===q.id)profile.mistakes[q.id]=Math.max(0,(profile.mistakes[q.id]||0)-1);else profile.mistakes[q.id]=(profile.mistakes[q.id]||0)+1;save()}persist();revealUI();updateTrack();scheduleNext()}
function revealUI(){const q=s.questions[s.round],a=s.answers?.[myIndex()];lockAnswers();$('answers').querySelectorAll('button').forEach(b=>{if(b.dataset.answer===correctId(q))b.classList.add('right');else if(b.dataset.answer===a?.id)b.classList.add('wrong')});$('visual').querySelectorAll('.map-choice').forEach(b=>{if(b.dataset.answer===correctId(q))b.querySelector('circle').setAttribute('fill','#208b41');else if(b.dataset.answer===a?.id)b.querySelector('circle').setAttribute('fill','#b53939')});$('feedback').textContent=(a?.id===correctId(q)?'✓ Encert! +'+s.gains[myIndex()]+' impuls'+(s.streak[myIndex()]%3===0?' · NITRO!':''):'Era '+correctLabel(q)+(s.mode==='online'?' · +8 impuls':' · sense impuls'));$('question').classList.add('reveal',a?.id===correctId(q)?'good':'bad');if(s.mode==='online'&&net?.role==='guest')$('net-status').textContent='La cursa continua automàticament…'}
function answer(id){if(window.GeoPartyUI?.active()){window.GeoPartyUI.answer(id);return}if(!s||paused||s.phase!=='ask'||(id!==null&&!s.questions[s.round].choices.includes(id)))return;let elapsed=Math.max(0,Math.min(s.limit||15000,Date.now()-s.started));if(s.mode!=='online'&&s.mode!=='party'&&elapsed>=(s.limit||15000))id=null;const a={id,ms:elapsed};if(s.mode==='online'){if(!connected)return;s.answers??=[null,null];let i=myIndex();if(s.answers[i])return;s.answers[i]=a;lockAnswers('Esperant el rival…');persist();if(i===0)hostResolve(false);else send({type:'answer',round:s.round,a})}else soloResolve(a)}
function next(){if(!canAdvance())return;stop();if(s.round+1>=s.questions.length){if(s.mode==='online'){s.finished=true;send({type:'state',s});}else if(!aiFinished()){s.phase='wait';persist();waitingUI();beginTimer();return}finish();return}s.round++;s.phase='ask';s.answers=null;s.revealAt=null;s.started=Date.now();persist();question();status();beginTimer();if(s.mode==='online')send({type:'state',s})}
function finish(){stop();if(!s)return;const ranking=s.names.map((name,i)=>({name,i,p:s.pos[i]})).sort((a,b)=>b.p-a.p||s.correct[b.i]-s.correct[a.i]||a.i-b.i),me=myIndex(),rank=ranking.findIndex(x=>x.i===me)+1;let info='';if(!s.rewarded){s.rewarded=true;if(s.mode==='training')info=trainingReward();else{profile.races++;if(rank===1)profile.wins++;ownScore(s.mode,s.pos[me],rank,s.correct[me],s.questions.length)}if(s.mode==='cup')info=cupReward(rank===1);if(s.mode==='passport'){if(s.correct[me]>=3){profile.seals[s.country]=true;info='Segell de '+D[s.country].name+' aconseguit!'}else info='Et calen 3 encerts per obtenir el segell.'}if(s.mode==='league')info=leagueReward(ranking);save()}statFinish();s.finished=true;remove(s.mode==='online'?ONLINE_RACE:RACE);if(net){remove(NET);let old=relay;setTimeout(()=>old?.close(),900);net=null;connected=false}
show('result');$('result').dataset.winner=rank===1?'yes':'no';$('result-heading').textContent=rank===1?'Victòria!':rank+'a posició';$('result-sub').textContent=s.correct[me]+'/'+s.questions.length+' encerts · Ratxa '+s.streak[me]+(info?' · '+info:'');
 $('podium').innerHTML=ranking.slice(0,3).map((a,i)=>'<div class="podium-place place-'+(i+1)+' '+(a.i===me?'my-place':'')+'">'+avatar(a.i)+'<strong>'+esc(soloPilotName(a.name,a.i))+'</strong>'+vehicle(a.i)+'<div class="podium-block"><b>'+(i+1)+'</b></div></div>').join('');
 $('standings').innerHTML=ranking.map((a,i)=>'<div class="standing result-row '+(a.i===me?'me':'')+'"><span class="pos">'+(i+1)+'</span>'+avatar(a.i)+'<b>'+esc(soloPilotName(a.name,a.i))+'</b><span class="points">'+a.p+' pts</span></div>').join('')}
function pause(){if(window.GeoPartyUI?.active())return null;if(s?.mode==='online'||s?.mode==='party')return null;if(!s||s.finished)return null;if(paused)return offlinePausedAt||Date.now();paused=true;offlinePausedAt=Date.now();document.body.dataset.paused='1';stop();persist();return offlinePausedAt}
function resume(at){if(window.GeoPartyUI?.active())return;const frozen=offlinePausedAt||at;if(paused&&s&&frozen&&s.mode!=='online'&&s.mode!=='party'){const d=Math.max(0,Date.now()-frozen);if(s.phase==='ask')s.started+=d;else if(s.phase==='reveal')s.revealAt=(s.revealAt||frozen)+d;if(s.ai)for(const a of s.ai.slice(1))if(a&&!a.done){a.at+=d;a.due+=d}}paused=false;offlinePausedAt=0;autoHidden=false;document.body.dataset.paused='0';persist();beginTimer()}
function portal(){try{if(window.parent!==window&&window.parent.LaTaula?.requestExit){window.parent.LaTaula.requestExit();return}}catch{}if(confirm('Tornar a Remena! ?'))location.href='./?v=94'}
window.RemenaExitHooks={pause,resume,cleanup(){closeLegacyTransport();window.GeoInviteScan?.close();window.GeoRankedUI?.close();persist();stop();statAbandon();relay?.close();window.GeoPartyUI?.close()}};
let pauseAt=0;function openPause(){pauseAt=pause();$('pause-info').hidden=s?.mode!=='online'&&s?.mode!=='party';$('menu').showModal()}
function endPause(){if($('menu').open)$('menu').close();resume(pauseAt)}
// Multiplayer: use the existing authenticated encrypted Remena relay.
// Both see identical questions. The host resolves only one answer per player/round.
const rand=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
const invite=()=>{let u=new URL('./',location.href);u.searchParams.set('v','94');u.searchParams.set('joc','geo-online');u.hash='geo='+net.room+'.'+net.key;return u.href}
function parseInvite(value){const t=window.GeoInviteScan?.parse(value);return t?.kind==='legacy'?{room:t.room,key:t.key}:null}
function joinGeoToken(t){
 if(t?.kind==='party'){closeLegacyTransport();window.GeoPartyUI?.inviteHash('#geo-party='+t.room+'.'+t.key);return}
 if(t?.kind==='expired-legacy'){msg('Aquesta invitació és antiga i no és compatible. Demana que el rival creï una partida nova.');return}
 if(t?.kind!=='legacy'){msg('Invitació no vàlida. Enganxa l’enllaç o escaneja el QR.');return}
 const old=read(NET,null);if(old?.role==='host'&&old.room===t.room){msg('Aquest és el teu QR. Comparteix-lo amb l’altre mòbil.');return}
 window.GeoInviteScan?.close();connect({role:'guest',room:t.room,key:t.key},true)
}
function closeLegacyTransport(){legacyGeneration++;clearTimeout(legacyRetry);legacyRetry=0;legacyServerReady=false;relay?.close();relay=null}
function legacyQR(){const e=$('qr');if(!e||!net||net.role!=='host'||e.querySelector('img'))return;try{const q=qrcode(0,'M');q.addData(invite());q.make();e.innerHTML=q.createImgTag(5,20);e.querySelector('img')?.setAttribute('alt','Codi QR privat de la partida')}catch{msg('QR no disponible. Copia l’enllaç.')}}
function legacyConnectionIssue(code){return ({'network':'Connexió de xarxa interrompuda.','timeout':'El servidor no ha respost.','not-found':'La sala encara no existeix. El creador ha de tenir la partida oberta.','expired':'La sala ha caducat. Crea una partida nova.','occupied':'El lloc ja està ocupat. Tanca l’altra pestanya o crea una partida nova.','forbidden':'La invitació no coincideix amb la sala.'})[code]||'No s’ha pogut connectar a la sala.'}
function scheduleLegacyRetry(room,gen){if(legacyRetry||!net||net.room!==room||gen!==legacyGeneration)return;if(legacyAttempt>=6){msg('No s’ha pogut restablir la connexió. Prem Reintenta o crea una partida nova.');return}const wait=Math.min(5000,1000+legacyAttempt*750);legacyRetry=setTimeout(()=>{legacyRetry=0;if(net?.room===room&&gen===legacyGeneration&&!legacyServerReady){legacyAttempt++;connect(net,true,true)}},wait)}

function online(){
 statAbandon();closeLegacyTransport();legacyLobbyRoom='';connected=false;net=null;s=null;onlineSetup=true;let session=read(NET,null);
 const obsolete=!!session&&!/^[a-f0-9]{32}$/.test(session.room||'');if(obsolete){session=null;remove(NET);remove(ONLINE_RACE)}
 hub('Duel en línia','<div class="duel-art" aria-hidden="true"></div><div class="duel-copy"><h3>Juga amb un amic</h3><p>10 proves iguals per a tots dos</p></div><button class="primary" data-action="host">🏁 Crea partida</button><div class="join-card"><label for="join">Enganxa l’enllaç d’invitació</label><input id="join" class="join-input" placeholder="https://…" aria-label="Enllaç d’invitació"><button class="secondary" data-action="join">👥 Uneix-te a una partida</button><button class="secondary geo-scan-action" data-action="scan">Escaneja QR</button></div>'+(session?'<button class="help" data-action="reconnect">Recupera el duel</button>':'')+'<p id="online-msg" role="status">'+(obsolete?'La sala antiga ja no és compatible. Crea una partida nova.':'')+'</p>','online')
}
function lobby(){
 const host=net.role==='host';legacyLobbyRoom=net.room;
 hub('Duel en línia','<div class="garage"><div class="garage-bay"><strong>'+esc(globalName())+'</strong>'+avatar(0)+'<span class="ready-badge">Tu</span></div><div class="garage-bay remote"><strong id="lobby-rival-name">'+esc(net.peer||'Rival')+'</strong><span id="lobby-rival-avatar" class="pilot pilot-1"></span><span id="lobby-rival-state">Esperant…</span></div></div><p class="lobby-status" id="online-msg" role="status">Connectant de manera segura…</p>'+(host?'<div class="invite-card"><h3>Comparteix la invitació</h3><input id="invite" class="join-input" readonly value="'+esc(invite())+'" aria-label="Enllaç d’invitació"><div class="invite-actions"><button class="secondary" data-action="copy">Copia enllaç</button><button class="secondary" data-action="retry-legacy">Reintenta</button></div><button class="primary" data-action="race-online" id="start-online" disabled>🏁 Comença la cursa</button><div class="geo-invite-code" id="qr"></div></div>':'<button class="secondary" data-action="retry-legacy">Reintenta</button>')+'<button class="secondary" data-action="legacy-menu">‹ Torna</button>','lobby');updateLobby();legacyQR()
}
function updateLobby(){if(!$('lobby-rival-name'))return;$('lobby-rival-name').textContent=net?.peer||'Rival';$('lobby-rival-state').textContent=connected?'✓ A punt!':'Esperant…';$('lobby-rival-state').classList.toggle('ready-badge',connected);$('lobby-rival-avatar').classList.toggle('waiting',!connected)}
function msg(t){let n=$('online-msg');if(n)n.textContent=t;$('net-status').textContent=t}
function send(v){return connected&&relay?.send({gameCode:'georepte',version:1,...v})}
function peer(ok){
 connected=ok;msg(ok?'Rival connectat.':legacyServerReady?(net?.role==='host'?'Sala preparada! Esperant que el rival escanegi el QR…':'Esperant que el creador es connecti…'):'Connexió interrompuda. Reconnectant…');if($('start-online'))$('start-online').disabled=!ok;updateLobby();
 if(!ok){if(s?.mode==='online')stop();return}
 if(s?.phase==='ask'){s.started=Date.now();beginTimer()}
 send({type:'hello',name:globalName()});
 if(net.role==='host'&&s?.mode==='online'){if(s.phase==='reveal'){s.revealAt=Date.now();persist()}send({type:'state',s});beginTimer()}
}
function connect(session,recover=false,retry=false){
 if(!session||!(/^[a-f0-9]{32}$/.test(session.room||'')&&/^[a-f0-9]{64}$/.test(session.key||''))){online();msg('Aquesta sala antiga ja no és compatible. Crea una partida nova.');return}
 stop();closeLegacyTransport();const gen=legacyGeneration;const sameLobby=legacyLobbyRoom===session.room&&document.body.dataset.screen==='hub'&&$('hub')?.dataset.scene==='lobby';
 if(!retry)legacyAttempt=0;net=session;write(NET,net);s=recover?read(ONLINE_RACE,null):null;if(s?.mode!=='online'||s.room!==net.room)s=null;connected=false;
 if(!sameLobby&&!s)lobby();else if(sameLobby){updateLobby();legacyQR()}msg(retry?'Reconnectant amb el servidor…':'Connectant de manera segura…');
 const room=net.room;let r;
 const current=()=>gen===legacyGeneration&&net?.room===room&&relay===r;
 const retrySoon=()=>{if(current()){legacyServerReady=false;peer(false);scheduleLegacyRetry(room,gen)}};
 r=relay=new BriscaRelay({role:net.role,room,key:net.key,hostSecret:net.secret,
  onReady:ok=>{if(!current())return;legacyServerReady=true;legacyAttempt=0;clearTimeout(legacyRetry);legacyRetry=0;peer(ok)},
  onPeer:ok=>{if(current())peer(ok)},onMessage:v=>{if(current())receive(v)},
  onError:e=>{if(!current())return;const code=String(e);msg(legacyConnectionIssue(code));if(['network','timeout','not-found','occupied'].includes(code)){legacyServerReady=false;scheduleLegacyRetry(room,gen)}},
  onClose:retrySoon});
 r.connect().catch(()=>{if(current()){msg('No s’ha pogut connectar.');retrySoon()}});
 if(s){statAttach(false);renderRace();beginTimer()}
}
function safeState(v){return v&&v.mode==='online'&&v.room===net?.room&&v.questions?.length===10&&v.questions.every(validQuestion)&&Number.isInteger(v.round)&&v.round>=0&&v.round<10&&v.names?.length===2&&v.names.every(n=>typeof n==='string'&&n.length<=20)&&['ask','reveal'].includes(v.phase)&&['pos','correct','streak'].every(k=>Array.isArray(v[k])&&v[k].length===2&&v[k].every(x=>Number.isFinite(x)&&x>=0&&x<=1200))&&(v.phase!=='reveal'||(Array.isArray(v.answers)&&v.answers.length===2&&Array.isArray(v.gains)&&v.gains.length===2))}
function receive(m){if(!net||m?.gameCode!=='georepte'||m.version!==1)return;if(m.type==='hello'&&typeof m.name==='string'){net.peer=m.name.slice(0,20);write(NET,net);updateLobby();if(net.role==='host'&&s)send({type:'state',s});return}if(net.role==='host'&&m.type==='answer'&&s?.phase==='ask'&&m.round===s.round){const a=m.a;if(!a||!(a.id===null||s.questions[s.round].choices.includes(a.id))||!Number.isFinite(a.ms)||a.ms<0||a.ms>15000)return;s.answers??=[null,null];if(!s.answers[1]){s.answers[1]={id:a.id,ms:Math.min(15000,a.ms)};hostResolve(false)}return}if(net.role==='guest'&&m.type==='state'&&safeState(m.s)){let v=m.s;if(s&&s.round>v.round)return;const newSession=!s;const same=s&&s.round===v.round&&s.phase==='ask',prev=same&&s.answers?.[1],started=same&&s.started;s=v;if(newSession&&!v.finished)statAttach(true);if(v.phase==='ask'){if(!v.answers?.[1]&&prev){s.answers??=[null,null];s.answers[1]=prev;send({type:'answer',round:s.round,a:prev})}s.started=started||Date.now();}if(s.finished){finish();return}persist();if(same&&v.phase==='reveal'&&!$('game').hidden){question();updateTrack()}else renderRace();beginTimer()}}
function hostResolve(timeout){if(!s||s.mode!=='online'||net?.role!=='host'||s.phase!=='ask'||!connected)return;s.answers??=[null,null];if(timeout||s.answers.every(Boolean)){resolve(s.answers.map(a=>a||{id:null,ms:15000}));send({type:'state',s})}}
function click(e){let b=e.target.closest('[data-action],[data-region],[data-continent],[data-country],[data-answer]');if(!b||b.disabled)return;if(b.dataset.answer){answer(b.dataset.answer);return}if('region'in b.dataset){start('quick',b.dataset.region||null);return}if(b.dataset.continent){continent(b.dataset.continent);return}if(b.dataset.country){start('passport',D[b.dataset.country].continent,b.dataset.country);return}switch(b.dataset.action){case'home':home();break;case'quick':quick();break;case'duel':{const r=shuffle(rivals)[0];start('duel',null,null,null,[playerName(),r.name]);break}case'training':training();break;case'train-start':trainingStart();break;case'cup':cupMenu();break;case'cup-new':cupStart();break;case'cup-race':cupRace();break;case'trophies':trophyRoom();break;case'scores':scores();break;case'ranking':ranking();break;case'rank-week':rankingPeriod='weekly';ranking();break;case'rank-all':rankingPeriod='all';ranking();break;case'alias':editAlias();break;case'alias-save':profile.localAlias=$('geo-alias').value.trim().slice(0,20);save();home();break;case'fastfinish':if(s?.phase==='wait'){tickAI(true);finish()}break;case'league':leagueView=profile.division;league();break;case'league-tab':leagueView=Number(b.dataset.div);league();break;case'league-own':leagueView=profile.division;league();break;case'league-history':leagueHistory();break;case'league-race':leagueRace();break;case'passport':passport();break;case'online':if(window.GeoPartyUI)window.GeoPartyUI.open();else online();break;case'help':hub('Com es juga?','<div class="help-guide"><article><h3><span>1</span> Respon les preguntes</h3><div class="guide-icons"><span>🏳️</span><span>🏛</span><span>🌍</span><span>📍</span></div><p>Banderes, capitals, siluetes i localització al mapa. 15 s per prova.</p></article><article><h3><span>2</span> Accelera el teu vehicle</h3><div class="tile-art art-guide" aria-hidden="true"></div><p>Encertar suma entre 75 i 100 punts, segons la rapidesa. Cada tercer encert seguit: 15 punts de nitro! Un error no suma impuls en solitari. En el duel clàssic en línia, només en suma 8.</p></article><article><h3><span>3</span> Guanya la cursa</h3><div class="guide-trophy" aria-hidden="true"></div><p>Guanya el vehicle amb més impuls total. A la lliga, disputa set curses i puja de divisió. Al passaport, 3 encerts de 4 et donen el segell del país.</p></article></div><div class="guide-pills"><b>🏁 10 proves · 15 s</b><b>⚡ 3 encerts = nitro</b></div><button class="primary" data-action="home">🏁 Entesos!</button>','help');break;case'continue':if(s?.mode==='party'){window.GeoPartyUI?.open();break}if(s?.mode==='training'){train={...s.training};training()}else if(s?.mode==='cup')cupMenu();else if(s?.mode==='league'){leagueView=profile.division;league()}else if(s?.mode==='passport')continent(D[s.country].continent);else if(s?.mode==='online')online();else home();break;case'continue-race':endPause();break;case'leave':if($('menu').open)$('menu').close();persist();home();break;case'portal':endPause();portal();break;case'resume':{let n=read(NET,null),r=read(RACE,null);if(!r&&!n&&window.GeoPartyUI?.hasSaved()){window.GeoPartyUI.resume();break}if(n&&!r){connect(n,true);break}if(r&&!r.finished&&Array.isArray(r.questions)&&r.questions.every(q=>validQuestion(q)||!q.advanced&&ids.includes(q.id)&&TYPES.includes(q.type)&&Array.isArray(q.choices)&&q.choices.length===4&&q.choices.every(x=>ids.includes(x)))){s=r;if(!s.ai){for(let i=s.round+(s.phase==='reveal'?1:0);i<s.questions.length;i++){const q=s.questions[i];if(!validQuestion(q)){const type=TYPES.find(t=>supports(q.id,t));if(type)s.questions[i]=make(q.id,type)}}}paused=false;offlinePausedAt=0;autoHidden=false;document.body.dataset.paused='0';const now=Date.now(),saved=Number.isFinite(s.savedAt)&&s.savedAt>0?s.savedAt:now,delta=Math.max(0,now-saved);if(s.ai){for(const a of s.ai.slice(1))if(a&&!a.done){a.at+=delta;a.due+=delta}}else initializeAI(true);if(s.phase==='ask')s.started=Number.isFinite(s.started)&&s.savedAt?now-Math.max(0,Math.min(s.limit||15000,saved-s.started)):now;else if(s.phase==='reveal')s.revealAt=Number.isFinite(s.revealAt)&&s.savedAt?now-Math.max(0,Math.min(REVEAL_MS,saved-s.revealAt)):now;statAttach(false);persist();renderRace();beginTimer()}break}case'host':connect({role:'host',room:rand(16),key:rand(32),secret:rand(32)});break;case'join':joinGeoToken(window.GeoInviteScan?.parse($('join').value));break;case'scan':window.GeoInviteScan?.open(joinGeoToken);break;case'legacy-menu':online();break;case'retry-legacy':if(net)connect(net,true);break;case'reconnect':connect(read(NET,null),true);break;case'copy':{const v=invite();if(navigator.clipboard)navigator.clipboard.writeText(v).then(()=>msg('Enllaç copiat!')).catch(()=>{$('invite').select();msg('Copia l’enllaç.')});else $('invite').select();break}case'qr':legacyQR();break;case'race-online':if(connected&&net.role==='host'){start('online',null,null,questions(10),[globalName(),net.peer||'Rival']);send({type:'state',s})}break}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-train-type],[data-train-level]');if(!b)return;if(b.dataset.trainType)train.type=b.dataset.trainType;if(b.dataset.trainLevel)train.level=Number(b.dataset.trainLevel);training()});document.addEventListener('change',e=>{if(e.target.id==='train-region'){train.region=e.target.value;training()}});let mapBox=null,mapDrag=null,mapMoved=false;
const getMap=()=>document.querySelector('.map-visual');
document.addEventListener('click',e=>{const b=e.target.closest('[data-map-zoom]'),svg=getMap();if(!b||!svg)return;if(!mapBox||mapBox.svg!==svg)mapBox={svg,original:svg.getAttribute('viewBox').split(' ').map(Number)};let v=svg.getAttribute('viewBox').split(' ').map(Number);if(b.dataset.mapZoom==='reset')v=mapBox.original;else{const k=b.dataset.mapZoom==='in'?.72:1.39,w=v[2]*k,h=v[3]*k;if(w<mapBox.original[2]/5||w>mapBox.original[2]*2)return;v=[v[0]+(v[2]-w)/2,v[1]+(v[3]-h)/2,w,h]}svg.setAttribute('viewBox',v.join(' '))});
document.addEventListener('pointerdown',e=>{const svg=e.target.closest('.map-visual');if(!svg||s?.phase!=='ask')return;mapMoved=false;mapDrag={svg,x:e.clientX,y:e.clientY,v:svg.getAttribute('viewBox').split(' ').map(Number),w:svg.getBoundingClientRect().width,h:svg.getBoundingClientRect().height,id:e.pointerId}});
document.addEventListener('pointermove',e=>{if(!mapDrag||e.pointerId!==mapDrag.id)return;let dx=e.clientX-mapDrag.x,dy=e.clientY-mapDrag.y;if(Math.abs(dx)+Math.abs(dy)<8&&!mapMoved)return;mapMoved=true;let {v,w,h,svg}=mapDrag;svg.setAttribute('viewBox',[v[0]-dx*v[2]/w,v[1]-dy*v[3]/h,v[2],v[3]].join(' '))});
document.addEventListener('pointerup',()=>{mapDrag=null});document.addEventListener('pointercancel',()=>{mapDrag=null});document.addEventListener('click',e=>{if(mapMoved&&e.target.closest('.map-visual')){e.stopImmediatePropagation();e.preventDefault();mapMoved=false}},true);
document.addEventListener('click',click);document.addEventListener('keydown',e=>{if(e.target.closest('.map-choice')&&['Enter',' '].includes(e.key)){e.preventDefault();answer(e.target.dataset.answer)}});$('pause').onclick=openPause;$('menu').addEventListener('cancel',e=>{e.preventDefault();endPause()});$('full').onclick=()=>window.LaTaula?.toggleFullscreen();document.querySelector('.portal').onclick=e=>{e.preventDefault();portal()};
window.GeoProgress={export:()=>JSON.parse(JSON.stringify(profile)),import(data){if(s&&!s.finished||!data||data.schema!==2||!Number.isInteger(data.division)||data.division<1||data.division>5||!Array.isArray(data.points)||data.points.length!==5||!Array.isArray(data.history)||data.history.length>7||!data.seals||!data.mistakes||!data.trophies||!Array.isArray(data.scoreHistory)||data.scoreHistory.length>100)return false;const uint=x=>Number.isSafeInteger(x)&&x>=0;const alias=x=>typeof x==='string'&&x.length<=20;if(!['races','wins','season'].every(k=>uint(data[k]))||!data.points.every(uint)||!data.history.every(x=>Number.isInteger(x)&&x>=1&&x<=5)||!Object.entries(data.seals).every(([k,v])=>ids.includes(k)&&typeof v==='boolean')||!Object.entries(data.mistakes).every(([k,v])=>ids.includes(k)&&uint(v))||!['cups','ascents','perfect','challengeWins'].every(k=>uint(data.trophies[k]))||!alias(data.localAlias)||!data.scoreHistory.every(x=>uint(x.at)&&uint(x.score)&&x.score<=1150&&uint(x.rank)&&x.rank>=1&&x.rank<=8&&uint(x.correct)&&uint(x.total)&&x.total>=1&&x.total<=10&&x.correct<=x.total&&['quick','duel','league','passport','cup','online','party'].includes(x.mode)))return false;profile={schema:2,seals:{...data.seals},mistakes:{...data.mistakes},races:data.races,wins:data.wins,division:data.division,season:data.season,points:[...data.points],history:[...data.history],trophies:{cups:data.trophies.cups,ascents:data.trophies.ascents,perfect:data.trophies.perfect,challengeWins:data.trophies.challengeWins},scoreHistory:data.scoreHistory.map(({at,mode,score,rank,correct,total})=>({at,mode,score,rank,correct,total})),localAlias:data.localAlias,cup:profile.cup,trainingRecords:profile.trainingRecords,leagueWorld:validLeagueWorld(data.leagueWorld,data.division)?JSON.parse(JSON.stringify(data.leagueWorld)):validLeagueWorld(profile.leagueWorld,data.division)?profile.leagueWorld:undefined};save();home();return true}};
function clearPartyCountdown(){const e=$('geo-party-countdown');if(e){e.remove();$('pause').disabled=false;$('question').hidden=false}}
function partyCountdown(v){
 const old=s?.mode==='party'&&s.raceId===(v.raceId??1),before=$('geo-party-countdown');
 if(!before||!old){
  partyView(v);stop();show('game');$('race-label').textContent='GRAN PREMI EN LÍNIA';$('round-label').textContent='Preparats?';$('clock').textContent='–';$('question').hidden=true;$('pause').disabled=true;$('net-status').textContent='';track();status();
  const panel=document.createElement('div');panel.id='geo-party-countdown';panel.className='geo-party-countdown';
  panel.innerHTML='<div class="countdown-road"></div><div class="countdown-card"><p class="countdown-kicker">GRAELLA DE SORTIDA</p><div class="countdown-config"></div><div class="countdown-signals" aria-hidden="true"><i></i><i></i><i></i></div><strong class="countdown-number" aria-live="polite"></strong><p class="countdown-copy">Prepara’t per accelerar!</p><div class="countdown-cars" aria-hidden="true">'+[0,1,2].map(vehicle).join('')+'</div></div>';
  $('game').appendChild(panel)
 }
 const panel=$('geo-party-countdown'),ms=Math.max(0,Number(v.countdownMs)||0),label=v.countdownLabel||String(Math.max(1,Math.min(3,Math.ceil((ms-500)/1000))));const text=ms<=500?'GO':String(label);
 const config=v.raceConfig||{},dl={easy:'Fàcil',normal:'Normal',hard:'Difícil'},labelText=(config.category==='mixed'?'Proves variades':typeName[config.category]||'Geografia')+' · '+(config.region||'Tot el món')+' · '+(dl[config.difficulty]||'Fàcil');
 const configEl=panel.querySelector('.countdown-config');if(configEl.textContent!==labelText)configEl.textContent=labelText;
 if(panel.dataset.count!==text){panel.dataset.count=text;const n=panel.querySelector('.countdown-number');n.textContent=text;n.classList.remove('pop');void n.offsetWidth;n.classList.add('pop')}
 const connected=v.connected!==false;panel.querySelector('.countdown-copy').textContent=connected?(text==='GO'?'Endavant!':'Prepara’t per accelerar!'):'Recuperant la connexió…';
}
function partyView(v){
 const old=s?.mode==='party'?s:null,roster=v.roster,mySlot=roster.findIndex(r=>r.slot===v.slot),me=Math.max(0,mySlot);
 s={mode:'party',room:v.room,raceId:v.raceId??1,questions:v.questions,round:v.round,phase:v.phase==='waiting'?'wait':v.phase,started:v.started,limit:v.limit,revealAt:v.revealAt,names:roster.map(r=>r.name),pos:roster.map(r=>r.pos),correct:roster.map(r=>r.correct),streak:roster.map(r=>r.streak),mySlot:me,answers:roster.map((r,i)=>i===me&&v.phase==='reveal'?{id:v.answer}:null),gains:roster.map((r,i)=>i===me?v.gain:0),partyRoster:roster,finished:v.phase==='finished'};
 if(old&&old.partyRoster&&old.raceId===s.raceId){for(let i=0;i<roster.length;i++)if(roster[i].round>old.partyRoster[i]?.round&&roster[i].last)fx(i,roster[i].last==='correct')}
}
function partyRace(v){
 clearPartyCountdown();const old=s?.mode==='party'?s:null;partyView(v);stop();if(old&&old.room===s.room&&old.raceId===s.raceId&&old.names.length===s.names.length&&!$('game').hidden){question();updateTrack()}else renderRace();
 if(s.phase==='wait'){$('answers').innerHTML='';$('feedback').textContent='Has acabat! Esperant la resta de pilots…'}
 partyLaneInfo(v)
}
function partyLaneInfo(v){const lanes=$('track').querySelectorAll('.lane');v.roster.forEach((r,i)=>{const lane=lanes[i],a=lane?.querySelector('small');lane?.classList.toggle('virtual-lane',!!(r.bot||r.virtual));if(a)a.textContent=r.pos+' pts · '+(r.done?'🏁':r.round+'/'+v.questions.length)+(r.online?'':' · ⏸')})}
function partyUpdate(v){partyView(v);$('clock').textContent=v.phase==='ask'?Math.max(0,Math.ceil((v.started+v.limit-Date.now())/1000)):'✓';updateTrack();partyLaneInfo(v)}
const partyPilot=slot=>slot>=6?avatar(slot%5).replace('pilot-', 'party-ai-pilot pilot-'):slot===5?avatar(0).replace('pilot-0','pilot-0 party-sixth'):avatar(slot%5);
const partyCar=slot=>slot>=6?vehicle(slot%5).replace('vehicle-', 'party-ai-car vehicle-'):slot===5?vehicle(4).replace('vehicle-4','vehicle-4 party-sixth'):vehicle(slot%5);
function partyResult(v){
 partyView(v);show('result');const r=v.ranking,rank=r.findIndex(x=>x.slot===v.slot)+1,me=r.find(x=>x.slot===v.slot);$('result').dataset.winner=rank===1?'yes':'no';$('result-heading').textContent=rank===1?'Victòria!':rank+'a posició';$('result-sub').textContent=(me?.correct||0)+'/'+v.questions.length+' encerts · '+(me?.pos||0)+' pts'+(r.some(x=>!x.done)?' · Classificació provisional':'');
 $('podium').innerHTML=r.slice(0,3).map((a,i)=>'<div class="podium-place place-'+(i+1)+' '+(a.slot===v.slot?'my-place':'')+'">'+partyPilot(a.slot)+'<strong>'+esc(a.name)+'</strong>'+partyCar(a.slot)+'<div class="podium-block"><b>'+(i+1)+'</b></div></div>').join('');
 $('standings').innerHTML=r.map((a,i)=>'<div class="standing result-row '+(a.slot===v.slot?'me':'')+'"><span class="pos">'+(i+1)+'</span>'+partyPilot(a.slot)+'<b>'+esc(a.name)+'</b><span class="points">'+a.pos+' pts'+(a.done?'':' ⏸')+'</span></div>').join('')
}
// Party-only configuration: immutable data-backed pool, no changes to solo generation.
const partyDifficulty={easy:{label:'Fàcil',level:2},normal:{label:'Normal',level:3},hard:{label:'Difícil',level:5}},partyCategories=['mixed',...TYPES,'river','mountain','monument','border'];
const partyDifficultyKeys=Object.keys(partyDifficulty);
function partyConfig(input){const x=input&&typeof input==='object'?input:{};return {difficulty:partyDifficultyKeys.includes(x.difficulty)?x.difficulty:'easy',category:partyCategories.includes(x.category)?x.category:'mixed',region:continents.includes(x.region)?x.region:''}}
const partyKey=a=>a.advanced?a.type+':'+advById[a.id].prompt:a.type+':'+a.id;
const partyPoolCache=new Map();
function partyPool(c){const key=JSON.stringify(c);if(partyPoolCache.has(key))return partyPoolCache.get(key);const types=c.category==='mixed'?partyCategories.slice(1):[c.category],out=[];for(const type of types){if(TYPES.includes(type)){for(const id of ids)if(supports(id,type)&&(!c.region||D[id].continent===c.region))out.push({id,type})}else{for(const a of advanced)if(a.type===type&&a.level<=partyDifficulty[c.difficulty].level&&(!c.region||D[a.country]?.continent===c.region)&&new Set(a.options).size>=4&&a.options.includes(a.answer))out.push({id:a.id,type,advanced:true})}}const dedupe=new Map();for(const a of out)if(!dedupe.has(partyKey(a))||(a.advanced&&advById[a.id].level>advById[dedupe.get(partyKey(a)).id].level))dedupe.set(partyKey(a),a);const pool=[...dedupe.values()];partyPoolCache.set(key,pool);return pool}
function partyRaceOptions(input){const config=partyConfig(input),count=partyPool(config).length;const option=(key,value,label)=>{const count=partyPool({...config,[key]:value}).length;return {value,label,count,available:count>=10}};return {config,count,available:count>=10,difficulties:partyDifficultyKeys.map(value=>option('difficulty',value,partyDifficulty[value].label)),categories:partyCategories.map(value=>option('category',value,value==='mixed'?'Barreja':typeName[value])),regions:['',...continents].map(value=>option('region',value,value||'Tot el món'))}}
function partyDistractors(id,type,difficulty){const pool=ids.filter(k=>k!==id&&supports(k,type)&&(type!=='capital'||D[k].capital!==D[id].capital)&&(type!=='flag'||!D[id].flagConfusable?.includes(k)&&!D[k].flagConfusable?.includes(id)));const same=pool.filter(k=>D[k].continent===D[id].continent),other=pool.filter(k=>D[k].continent!==D[id].continent);const distinct=list=>list.filter((k,i,a)=>type!=='capital'||a.findIndex(v=>D[v].capital===D[k].capital)===i);if(difficulty==='easy'){return distinct(shuffle(other).concat(shuffle(same))).slice(0,3)}if(difficulty==='hard'){const center=D[id].center;const distance=k=>{const p=D[k].center;if(!Array.isArray(center)||!Array.isArray(p))return 1e6;const dx=Math.abs(p[0]-center[0]),dy=p[1]-center[1];return Math.hypot(Math.min(dx,Math.abs(360-dx)),dy)};const ranked=distinct(shuffle(same).sort((a,b)=>distance(a)-distance(b)));return distinct(shuffle(ranked.slice(0,6)).concat(ranked.slice(6),shuffle(other))).slice(0,3)}return distinct(shuffle(same).concat(shuffle(other))).slice(0,3)}
function partyPlan(input){if(input===undefined)return questions(10,null,null,1);const c=partyConfig(input),pool=partyPool(c);if(pool.length<10)return [];const byType=Object.fromEntries(partyCategories.slice(1).map(t=>[t,shuffle(pool.filter(a=>a.type===t)).sort((a,b)=>(b.advanced?advById[b.id].level:0)-(a.advanced?advById[a.id].level:0))]));const order=shuffle(Object.keys(byType).filter(t=>byType[t].length)),out=[];while(out.length<10){for(const t of order){if(!byType[t].length||out.length>=10)continue;const a=byType[t].shift();out.push(a.advanced?advQuestion(advById[a.id]):{id:a.id,type:a.type,choices:shuffle([a.id,...partyDistractors(a.id,a.type,c.difficulty)])})}}return out.every(validQuestion)?out:[]}
function validPartyPlan(qs,input){if(!Array.isArray(qs)||qs.length!==10||!qs.every(validQuestion))return false;if(input===undefined)return qs.every(q=>!q.advanced);const c=partyConfig(input);if(!input||Object.keys(input).length!==3||c.difficulty!==input.difficulty||c.category!==input.category||c.region!==input.region)return false;const seen=new Set();for(const q of qs){const a=q.advanced?advById[q.id]:null;if(!partyCategories.slice(1).includes(q.type)||c.category!=='mixed'&&q.type!==c.category||(q.advanced&&(!a||a.level>partyDifficulty[c.difficulty].level))||(c.region&&D[a?a.country:q.id]?.continent!==c.region))return false;const key=partyKey(q);if(seen.has(key))return false;seen.add(key);if(!q.advanced&&q.type==='capital'&&new Set(q.choices.map(k=>D[k].capital)).size!==4)return false}return true}

window.GeoPartyUIHooks={openHub:hub,plan:partyPlan,raceOptions:partyRaceOptions,validPartyPlan,validQuestion,playerName:globalName,globalName,escape:esc,goHome:home,openLegacy:online,joinLegacy:t=>{online();joinGeoToken(t)},showRace:partyRace,showCountdown:partyCountdown,clearCountdown:clearPartyCountdown,updateRace:partyUpdate,showResult:partyResult,recordResult({pos,rank,correct,total,completed}){if(!completed)return;profile.races++;if(rank===1)profile.wins++;ownScore('party',pos,rank,correct,total);save()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(s&&s.mode!=='online'&&s.mode!=='party'&&!s.finished&&!paused){autoHidden=true;pause()}}else if(autoHidden&&!$('menu').open){resume(offlinePausedAt)}});window.addEventListener('pagehide',()=>{persist();statAbandon()});const inv=parseInvite(location.hash),initialToken=window.GeoInviteScan?.parse(location.hash);if(inv)joinGeoToken(initialToken);else if(initialToken?.kind==='expired-legacy'){online();joinGeoToken(initialToken)}else if(window.GeoPartyUI?.inviteHash(location.hash)){}else if(new URL(location.href).searchParams.get('mode')==='online'){if(window.GeoPartyUI)window.GeoPartyUI.open();else online()}else home();
})();
