(function(root,factory){if(typeof module==='object')module.exports=factory(require('./conquesta-world.js'));else root.Conquesta=factory(root.ConquestaWorld)})(globalThis,function(W){
'use strict';
const names=['Brumall','Port d’Alba','Cingle Roig','Vall Serena','Bosc d’Or','Cap Nord','Roca Blanca','Pont Vell','Prat Blau','Serra Alta','Vinya Fosca','Mar de Feixes','Costa Verda','Farga Solar','Castell de Llum','Estany Clar','Turó del Vent','Far de Ponent','Badia Roja','Fontfreda','Montclar','Plana d’Argent','Port Estel','Illa de Sal'];
const legacyGraph=names.map((_,i)=>[i-6,i+6,i%6?i-1:-1,i%6!==5?i+1:-1].filter(n=>n>=0&&n<24));
const mapFor=s=>s?.version===3?W[s.mapId]:W.classic24;
const goal=s=>mapFor(s).goal;
const graphFor=s=>s?.version===1?legacyGraph:mapFor(s).graph;
const namesFor=s=>s?.version===1?names:mapFor(s).regions.map(r=>r.name);
const count=(s,p)=>s.board.filter(x=>x.owner===p).length, troops=(s,p)=>s.board.filter(x=>x.owner===p).reduce((a,r)=>a+r.units,0);
function reinforce(s){
 const base=Math.floor(count(s,s.turn)/3);
 if(s.version!==3)return Math.max(3,base+1);
 const groups=new Map();
 for(const r of mapFor(s).regions){
   if(!groups.has(r.continent))groups.set(r.continent,[]);
   groups.get(r.continent).push(r.id);
 }
 let bonus=0;
 for(const ids of groups.values())if(ids.every(i=>s.board[i].owner===s.turn))bonus+=Math.ceil(ids.length/3);
 return Math.max(3,base)+bonus;
}
function create(n=4,humans=1,rng=Math.random,mapId='classic'){
 if(![2,3,4,5,6].includes(n)||!Number.isInteger(humans)||humans<1||humans>n||!['classic','terra','estels'].includes(mapId))throw Error('Configuració no vàlida');
 const slots=W[mapId].regions.map(r=>r.id);
 for(let i=slots.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}
 const s={version:3,mapId,n,humans,board:[],turn:0,round:1,phase:'reinforce',pool:0,winner:null,last:null,history:[]};
 const offset=Math.floor(rng()*n);
 slots.forEach((v,i)=>s.board[v]={owner:(i+offset)%n,units:2});
 // Equalise starting troop totals even when territories do not divide evenly.
 for(let p=0;p<n;p++){
   const owned=slots.filter(i=>s.board[i].owner===p);
   const extra=Math.round(slots.length*2.35/n)-owned.length*2;
   for(let j=0;j<extra;j++)s.board[owned[j%owned.length]].units++;
 }
 s.pool=reinforce(s);return s
}
function check(s){let p=Array.from({length:s.n},(_,i)=>i).find(i=>count(s,i)>=goal(s));if(p!==undefined){s.winner=p;s.phase='won'}return s.winner}
function deploy(s,i,num=1){if(s.winner!==null||s.phase!=='reinforce'||s.board[i]?.owner!==s.turn||!Number.isInteger(num)||num<1||num>s.pool)return false;s.board[i].units+=num;s.pool-=num;if(!s.pool)s.phase='attack';return true}
function legalAttack(s,a,b){return s.winner===null&&s.phase==='attack'&&s.board[a]?.owner===s.turn&&s.board[a].units>1&&graphFor(s)[a].includes(b)&&s.board[b]?.owner!==s.turn}
function attack(s,a,b,rng=Math.random,committed=null){if(!legalAttack(s,a,b))return false;const x=s.board[a],y=s.board[b];if(committed===null)committed=x.units-1;if(!Number.isInteger(committed)||committed<1||committed>x.units-1)return false;const dice=(n)=>Array.from({length:n},()=>1+Math.floor(rng()*6)).sort((a,b)=>b-a);const ad=dice(Math.min(3,committed)),dd=dice(Math.min(2,y.units));let al=0,dl=0;for(let i=0;i<Math.min(ad.length,dd.length);i++){if(ad[i]>dd[i]){y.units--;dl++}else{x.units--;al++}}let taken=false;if(y.units===0){taken=true;y.owner=s.turn;const moving=Math.min(x.units-1,Math.max(1,ad.length-al));y.units=moving;x.units-=moving}const result={a,b,ad,dd,al,dl,taken};s.last=result;s.history.unshift({turn:s.turn,round:s.round,...result});s.history=s.history.slice(0,40);check(s);return result}
function beginMove(s){if(s.phase!=='attack'||s.winner!==null)return false;s.phase='move';return true}
function legalMove(s,a,b,num=1){return s.winner===null&&s.phase==='move'&&s.board[a]?.owner===s.turn&&s.board[b]?.owner===s.turn&&graphFor(s)[a].includes(b)&&Number.isInteger(num)&&num>=1&&s.board[a].units>num}
function move(s,a,b,num=1){if(!legalMove(s,a,b,num))return false;s.board[a].units-=num;s.board[b].units+=num;s.phase='end';return true}
function end(s){if(s.winner!==null||s.phase==='reinforce')return false;let old=s.turn;do{s.turn=(s.turn+1)%s.n}while(!count(s,s.turn));if(s.turn<=old)s.round++;s.phase='reinforce';s.pool=reinforce(s);s.last=null;return true}
function ai(s,rng=Math.random){if(s.winner!==null)return false;const own=s.board.map((r,i)=>r.owner===s.turn?i:-1).filter(i=>i>=0);if(s.phase==='reinforce'){let best=own.filter(i=>graphFor(s)[i].some(j=>s.board[j].owner!==s.turn)).sort((a,b)=>s.board[b].units-s.board[a].units)[0]??own[0];return deploy(s,best,s.pool)}if(s.phase==='attack'){let choices=own.flatMap(a=>graphFor(s)[a].filter(b=>legalAttack(s,a,b)).map(b=>({a,b,value:s.board[a].units-s.board[b].units}))).sort((a,b)=>b.value-a.value);const c=choices[0];if(c&&c.value>=2)return attack(s,c.a,c.b,rng);return beginMove(s)}if(s.phase==='move'){let options=own.flatMap(a=>graphFor(s)[a].filter(b=>legalMove(s,a,b)&&graphFor(s)[b].some(j=>s.board[j].owner!==s.turn)&&graphFor(s)[a].every(j=>s.board[j].owner===s.turn)).map(b=>({a,b,num:s.board[a].units-1}))).sort((a,b)=>b.num-a.num);if(options[0]){let c=options[0];return move(s,c.a,c.b,c.num)}return end(s)}return end(s)}
function valid(s){return !!(s&&([1,2].includes(s.version)||s.version===3&&['classic','terra','estels'].includes(s.mapId))&&((s.version===3?[2,3,4,5,6]:[2,3,4]).includes(s.n))&&Number.isInteger(s.humans)&&s.humans>=1&&s.humans<=s.n&&Array.isArray(s.board)&&s.board.length===mapFor(s).regions.length&&s.board.every(r=>Number.isInteger(r.owner)&&r.owner>=0&&r.owner<s.n&&Number.isInteger(r.units)&&r.units>0)&&Number.isInteger(s.turn)&&s.turn>=0&&s.turn<s.n&&['reinforce','attack','move','end','won'].includes(s.phase)&&Number.isInteger(s.pool)&&s.pool>=0)}
return{names:namesFor({version:3,mapId:"terra"}),graph:W.terra.graph,mapFor,goal,namesFor,graphFor,count,troops,create,deploy,attack,legalAttack,beginMove,move,legalMove,end,ai,valid,reinforce}
})
