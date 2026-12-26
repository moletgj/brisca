'use strict';
const E=window.Farkle,$=id=>document.getElementById(id),KEY='remena.farkle.v1',FMT=n=>n.toLocaleString('ca-ES');
const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]},rot=[-5,4,-3,6,-6,3];
let s=null,selected=new Set(),busy=false,run=0,rolling=false,mode='solo',players=2,target=5000,level='normal',telemetryToken=null,winnerShown=false;
function emit(name,...args){try{return parent!==window&&parent.location.origin===location.origin?parent.RemenaTelemetry?.[name]?.(...args):null}catch{return null}}
function save(){try{if(s)localStorage.setItem(KEY,JSON.stringify(s))}catch{}}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));return E.valid(x)?x:null}catch{return null}}
function createDie(value,i,{saved=false,selectable=false,blank=false,chosen=false}={}){const b=document.createElement('button');b.type='button';b.className='die '+(blank?'blank':'face')+(saved?' saved':'')+(chosen?' selected':'');b.disabled=!selectable;b.style.setProperty('--rot',rot[i%6]+'deg');b.setAttribute('aria-label',blank?'Disponible per llançar':'Dau '+value+(saved?', guardat':''));if(selectable)b.setAttribute('aria-pressed',String(chosen));if(!blank){for(let j=0;j<9;j++){const p=document.createElement('span');if(pips[value]?.includes(j))p.className='pip';b.append(p)}}if(selectable){b.dataset.i=i;b.onclick=()=>{if(selected.has(i))selected.delete(i);else selected.add(i);render()}}return b}
function selectedScore(){return s?E.score([...selected].map(i=>s.dice[i])):0}
function render(){if(!s)return;save();let human=s.turn<s.humans&&!busy&&!rolling&&s.winner===null;const canSelect=human&&s.phase==='select',pickPts=selectedScore();
$('scores').classList.toggle('many',s.n>3);$('scores').replaceChildren();s.players.forEach((p,i)=>{const div=document.createElement('div');div.className='score-card'+(i===s.turn?' active':'');const lbl=document.createElement('span');lbl.textContent=p.name;const num=document.createElement('strong');num.textContent=FMT(p.total);div.append(lbl,num);$('scores').append(div)});
$('turn').textContent=s.winner!==null?'♛ '+s.players[s.winner].name.toUpperCase()+' GUANYA!':s.phase==='farkle'?'FARKLE!':s.humans===1?(s.turn===0?'ET TOCA!':'TORN DE '+s.players[s.turn].name.toUpperCase()):'TORN DE '+s.players[s.turn].name.toUpperCase();
$('turn').setAttribute('title','Objectiu: '+FMT(s.target)+' punts · Ronda '+s.round);
$('held').replaceChildren();s.held.forEach((v,i)=>$('held').append(createDie(v,i,{saved:true})));if(!s.held.length){let span=document.createElement('span');span.textContent=s.hot?'✦ Daus calents! ✦':'Encara no n’has guardat';span.style.cssText='font:600 12px system-ui;color:#d4dbc0';$('held').append(span)}
$('dice').replaceChildren();const inPlay=s.dice.length&&(!rolling||s.phase==='select'||s.phase==='farkle');if(inPlay)s.dice.forEach((v,i)=>$('dice').append(createDie(v,i,{selectable:canSelect,chosen:selected.has(i)})));else for(let i=0;i<s.remaining;i++)$('dice').append(createDie(0,i,{blank:true}));$('rollTitle').textContent=s.phase==='select'?'Selecciona els daus que puntuen':s.phase==='farkle'?'Cap combinació vàlida':s.phase==='ready'?'Daus per llançar':'Últim llançament';
$('points').textContent=FMT(s.points);$('selection').textContent=selected.size?(pickPts?'+'+FMT(pickPts)+' a la selecció':'La selecció no puntua tota'):'';
$('status').classList.toggle('alert',s.phase==='farkle'||s.last?.kind==='hot');
$('status').textContent=s.winner!==null?'Partida acabada · Objectiu '+FMT(s.target):s.phase==='farkle'?'Perds '+FMT(s.points)+' punts del torn.':s.last?.kind==='hot'?'DAUS CALENTS! Torna a jugar els sis.':busy?'La màquina està jugant…':rolling?'Els daus estan rodant…':s.phase==='select'?'Tria una combinació vàlida, després guarda-la.':s.points?'Arrisca’t amb els '+s.remaining+' daus o planta’t.':'Llança els '+s.remaining+' daus per començar.';
$('roll').hidden=s.phase==='farkle'||s.phase==='won'||s.phase==='select';$('roll').disabled=!human||s.phase!=='ready';$('roll').innerHTML='<span>⚄</span> Llança '+s.remaining+' daus';
$('keep').hidden=s.phase!=='select';$('keep').disabled=!human||!pickPts;$('keepPoints').textContent=pickPts?'· '+FMT(pickPts):'';
$('bank').hidden=s.phase==='farkle'||s.phase==='won';$('bank').disabled=!human||s.phase!=='ready'||!s.points;$('bankPoints').textContent=s.points?' · '+FMT(s.points):'';
$('next').hidden=s.phase!=='farkle'&&s.phase!=='won';$('next').disabled=!human&&s.phase!=='won';$('next').textContent=s.phase==='won'?'Resultat de la partida →':'Següent torn →';
if(s.winner!==null&&!winnerShown){winnerShown=true;if(telemetryToken){emit('finish',telemetryToken);telemetryToken=null}showWinner()}
}
function showWinner(){$('winnerTitle').textContent='♛ '+s.players[s.winner].name+' guanya!';$('finalScores').replaceChildren();s.players.map((p,i)=>({...p,i})).sort((a,b)=>b.total-a.total).forEach(p=>{const x=document.createElement('div');x.className='final-entry';const n=document.createElement('span');n.textContent=p.name;const score=document.createElement('b');score.textContent=FMT(p.total);x.append(n,score);$('finalScores').append(x)});if(!$('winnerDialog').open)$('winnerDialog').showModal()}
function human(){return s&&s.turn<s.humans&&!busy&&!rolling&&s.winner===null}
$('roll').onclick=()=>{if(!human()||s.phase!=='ready')return;selected.clear();E.roll(s);rolling=true;$('table').classList.add('rolling');render();let version=run;setTimeout(()=>{if(version!==run)return;rolling=false;$('table').classList.remove('rolling');render()},380)};
$('keep').onclick=()=>{if(!human()||!E.keep(s,[...selected]))return;selected.clear();render()};
$('bank').onclick=()=>{if(!human()||!E.bank(s))return;selected.clear();render();auto()};
$('next').onclick=()=>{if(s?.phase==='won'){showWinner();return}if(!human()||!E.forfeit(s))return;selected.clear();render();auto()};
function auto(){const id=++run;rolling=false;$('table').classList.remove('rolling');if(!s||s.winner!==null||s.turn<s.humans){busy=false;render();return}busy=true;render();function step(){if(id!==run)return;if(s.winner!==null||s.turn<s.humans){busy=false;render();return}E.ai(s);render();setTimeout(step,520)}setTimeout(step,400)}
function setup(){let old=load();$('resume').hidden=!old;$('cancel').hidden=!s;if(!$('setup').open)$('setup').showModal()}
function begin(){run++;busy=false;rolling=false;winnerShown=false;selected.clear();if(telemetryToken)emit('abandon',telemetryToken);s=E.create(players,mode==='solo'?1:players,target,level);telemetryToken=emit('start','farkle',mode);if($('confirmDialog').open)$('confirmDialog').close();$('setup').close();render()}
for(let i=2;i<=6;i++){let b=document.createElement('button');b.type='button';b.dataset.number=i;b.textContent=i;b.classList.toggle('selected',i===2);$('numberOptions').append(b)}
function opts(key,set){document.querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-'+key+']').forEach(x=>x.classList.toggle('selected',x===b));set(b.dataset[key])})}
opts('mode',v=>{mode=v;$('difficulty').hidden=v!=='solo'});opts('number',v=>players=Number(v));opts('target',v=>target=Number(v));opts('level',v=>level=v);
$('start').onclick=()=>{let prior=load();if(prior&&prior.winner===null)$('confirmDialog').showModal();else begin()};$('confirmNew').onclick=begin;$('cancelNew').onclick=()=>$('confirmDialog').close();
$('resume').onclick=()=>{s=load();if(!s)return;selected.clear();winnerShown=s.winner!==null;run++;$('setup').close();render();auto()};$('cancel').onclick=()=>$('setup').close();$('reset').onclick=setup;
$('rules').onclick=()=>$('ruleDialog').showModal();$('closeRules').onclick=()=>$('ruleDialog').close();
$('history').onclick=()=>{$('historyList').replaceChildren();if(!s?.history.length)$('historyList').textContent='Encara no hi ha torns acabats.';else s.history.forEach(h=>{let item=document.createElement('div');item.className='history-entry';let t=document.createElement('span');t.textContent='R'+h.round+' · '+s.players[h.turn].name;let b=document.createElement('strong');b.textContent=h.kind==='bank'?'+'+FMT(h.points)+' · '+FMT(h.total):'Farkle · −'+FMT(h.lost);item.append(t,b);$('historyList').append(item)});$('historyDialog').showModal()};$('closeHistory').onclick=()=>$('historyDialog').close();
$('playAgain').onclick=()=>{$('winnerDialog').close();setup()};$('closeWinner').onclick=()=>$('winnerDialog').close();
window.addEventListener('pagehide',()=>{save();if(telemetryToken){emit('abandon',telemetryToken);telemetryToken=null}});
setup();

window.RemenaExitHooks={pause(){const state={busy,rolling};run++;return state},resume(previous){if(!s||!previous)return;if(previous.busy){auto();return}if(previous.rolling){rolling=false;$('table').classList.remove('rolling');render()}},cleanup(){run++;save();if(telemetryToken){emit('abandon',telemetryToken);telemetryToken=null}}};
