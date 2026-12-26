(function(root,factory){const E=factory();if(typeof module==='object')module.exports=E;else root.Flota=E})(globalThis,function(){
'use strict';
const SIZE=10,LENGTHS=[5,4,3,3,2],LABELS=['Portaavions','Cuirassat','Creuer','Submarí','Destructor'];
const cell=x=>Number.isInteger(x)&&x>=0&&x<100;
const board=()=>Array(100).fill(0);
function coords(start,len,vertical){if(!cell(start)||!Number.isInteger(len)||len<2||len>5||typeof vertical!=='boolean')return null;const x=start%10,y=Math.floor(start/10);if(vertical?y+len>10:x+len>10)return null;return Array.from({length:len},(_,i)=>start+i*(vertical?10:1))}
function place(fleet,id,start,vertical){if(!Array.isArray(fleet)||fleet.length!==100||!Number.isInteger(id)||id<1||id>5)return null;const list=coords(start,LENGTHS[id-1],vertical);if(!list)return null;const copy=fleet.map(v=>v===id?0:v);if(list.some(n=>copy[n]!==0))return null;list.forEach(n=>copy[n]=id);return copy}
function valid(fleet){return Array.isArray(fleet)&&fleet.length===100&&fleet.every(n=>Number.isInteger(n)&&n>=0&&n<=5)&&LENGTHS.every((len,i)=>{const a=fleet.flatMap((v,n)=>v===i+1?[n]:[]);return a.length===len&&[true,false].some(vertical=>JSON.stringify(coords(a[0],len,vertical))===JSON.stringify(a))})}
function random(rng=Math.random){for(let attempt=0;attempt<100;attempt++){let b=board();for(let i=1;i<=5;i++){const possible=[];for(let j=0;j<100;j++)for(const v of [true,false]){const next=place(b,i,j,v);if(next)possible.push(next)}if(!possible.length)break;b=possible[Math.floor(rng()*possible.length)]}if(valid(b))return b}throw Error('No s’ha pogut col·locar la flota')}
function neighbors(n){return [n>=10?n-10:null,n<90?n+10:null,n%10?n-1:null,n%10<9?n+1:null].filter(cell)}
function remaining(shots){return LENGTHS.filter((len,i)=>Object.values(shots).filter(n=>n===i+1).length<len).length}
function fire(fleet,shots,n){if(!valid(fleet)||!cell(n)||Object.hasOwn(shots,n))return null;const id=fleet[n],next={...shots,[n]:id};return {shots:next,id,hit:id>0,sunk:id>0&&Object.values(next).filter(v=>v===id).length===LENGTHS[id-1],won:remaining(next)===0}}
function choose(shots,difficulty=2,rng=Math.random){const unknown=Array.from({length:100},(_,i)=>i).filter(i=>!Object.hasOwn(shots,i));if(!unknown.length)return null;
const active=LENGTHS.map((len,i)=>({len,id:i+1,hits:Object.keys(shots).map(Number).filter(n=>shots[n]===i+1)})).filter(s=>s.hits.length<s.len);
let candidates=unknown;
if(difficulty>=2){const hits=active.filter(s=>s.hits.length);const targeted=unknown.filter(n=>hits.some(s=>s.hits.some(h=>neighbors(h).includes(n))));if(targeted.length)candidates=targeted;else{const parity=unknown.filter(n=>(n%10+Math.floor(n/10))%2===0);if(parity.length)candidates=parity}}
if(difficulty>=3){const prob=Array(100).fill(0);for(const s of active)for(const n of unknown.concat(s.hits))for(const vert of [true,false]){const path=coords(n,s.len,vert);if(!path||path.some(p=>Object.hasOwn(shots,p)&&shots[p]!==s.id)||!s.hits.every(p=>path.includes(p)))continue;path.forEach(p=>{if(!Object.hasOwn(shots,p))prob[p]+=s.hits.length?10:1})}const max=Math.max(...unknown.map(i=>prob[i]));if(max>0)candidates=unknown.filter(n=>prob[n]===max)}
return candidates[Math.floor(rng()*candidates.length)]}
return{SIZE,LENGTHS,LABELS,cell,board,coords,place,valid,random,remaining,fire,choose,neighbors};
});
