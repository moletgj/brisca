(function(){
'use strict';
const $=id=>document.getElementById(id);
const endpoint=window.REMENA_STATS_ENDPOINT;let token='',expiry=0,timer=0;
const names={brisca:'Brisca',botifarra:'Botifarra',impostor:'L’Impostor',veu:'La Veu al Revés',paraula:'Paraula prohibida',conquesta:'Conquesta',farkle:'Farkle',memory:'Memory Colibrí',flota:'Enfonsa la flota!',solo:'Contra IA','online-host':'En línia · amfitrió','online-guest':'En línia · convidat',local:'Un dispositiu',visit:'Visita',game_start:'Partida iniciada',game_finish:'Partida acabada'};
const n=x=>names[x]||'—';
const device=x=>({mobile:'Mòbil',tablet:'Tauleta',desktop:'Ordinador'}[x]||'No disponible');
function row(parent,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}parent.append(tr)}
function status(s){$('status').textContent=s}
function logout(message='Sessió tancada.'){token='';expiry=0;clearTimeout(timer);$('code').value='';$('dash').hidden=true;$('login').hidden=false;for(const k of ['summary','games','days','recent'])$(k).replaceChildren();status(message)}
function render(data){
 const totals=Object.fromEntries(data.totals.map(x=>[x.type,x.n]));$('summary').replaceChildren();for(const k of ['visit','game_start','game_finish']){const card=document.createElement('div'),b=document.createElement('b'),label=document.createElement('span');card.className='card';b.textContent=totals[k]||0;label.textContent=n(k);card.append(b,label);$('summary').append(card)}
 const games=new Map();for(const g of data.games){const key=g.game+'|'+g.mode;if(!games.has(key))games.set(key,{...g});games.get(key)[g.type]=g.n}$('games').replaceChildren();for(const item of games.values())row($('games'),[n(item.game),n(item.mode),item.game_start||0,item.game_finish||0]);
 const days=new Map();for(const d of data.days){if(!days.has(d.day))days.set(d.day,{});days.get(d.day)[d.type]=d.n}$('days').replaceChildren();for(const [day,item] of days)row($('days'),[day,item.visit||0,item.game_start||0,item.game_finish||0]);
 $('recent').replaceChildren();for(const item of data.recent)row($('recent'),[new Date(item.ts).toLocaleString('ca-ES'),item.alias||'Anònim',n(item.type),n(item.game),n(item.mode),device(item.device)]);$('updated').textContent='Actualitzat: '+new Date(data.generatedAt).toLocaleString('ca-ES');$('dash').hidden=false;$('login').hidden=true;status('')
}
async function load(){if(!token||Date.now()>=expiry)return logout('Sessió caducada.');try{const r=await fetch(endpoint+'/api/admin/stats',{headers:{authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===401)return logout('Sessió caducada.');if(!r.ok)throw Error();render(await r.json())}catch{status('No s’han pogut carregar les dades. Torna-ho a provar.')}}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!endpoint)return status('Les estadístiques encara no estan activades.');const btn=e.target.querySelector('button');btn.disabled=true;const code=$('code').value;$('code').value='';try{const r=await fetch(endpoint+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===429)return status('Massa intents. Espera uns minuts.');if(r.status===401)return status('Codi incorrecte.');if(!r.ok)throw Error();const v=await r.json();token=v.token;expiry=Date.now()+v.expiresIn*1000;timer=setTimeout(()=>logout('Sessió caducada.'),v.expiresIn*1000);await load()}catch{status('Servei no disponible.')}finally{btn.disabled=false}});
$('refresh').onclick=load;$('logout').onclick=()=>logout();if(!endpoint)status('Les estadístiques encara no estan activades.')
})();
