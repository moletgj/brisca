(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.FruitSudoku=api})(typeof globalThis==='object'?globalThis:this,()=>{
'use strict';
const SIZES={4:[2,2],6:[2,3],9:[3,3]};
function rng(seed){let s=2166136261;for(const c of String(seed))s=Math.imul(s^c.charCodeAt(0),16777619);return ()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
const range=n=>Array.from({length:n},(_,i)=>i),shuffle=(a,r)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const row=(i,n)=>Math.floor(i/n),col=(i,n)=>i%n,box=(i,n)=>Math.floor(row(i,n)/SIZES[n][0])*(n/SIZES[n][1])+Math.floor(col(i,n)/SIZES[n][1]);
const peers=(a,b,n)=>a!==b&&(row(a,n)===row(b,n)||col(a,n)===col(b,n)||box(a,n)===box(b,n));
const bitCount=x=>{let k=0;while(x){x&=x-1;k++}return k};
function count(board,n,max=2){
 if(!SIZES[n]||board.length!==n*n)return 0;
 const a=board.slice(),r=Array(n).fill(0),c=r.slice(),b=r.slice(),all=(1<<n)-1;
 for(let i=0;i<a.length;i++){const d=a[i];if(d===0)continue;if(!Number.isInteger(d)||d<1||d>n)return 0;const m=1<<(d-1),y=row(i,n),x=col(i,n),z=box(i,n);if((r[y]|c[x]|b[z])&m)return 0;r[y]|=m;c[x]|=m;b[z]|=m}
 let found=0;
 function rec(){let p=-1,mask=0,best=n+1;for(let i=0;i<a.length;i++){if(a[i])continue;const m=all&~(r[row(i,n)]|c[col(i,n)]|b[box(i,n)]),k=bitCount(m);if(!k)return;if(k<best){p=i;best=k;mask=m;if(best===1)break}}
  if(p<0){found++;return}
  const y=row(p,n),x=col(p,n),z=box(p,n);while(mask&&found<max){const m=mask&-mask;mask^=m;a[p]=1;r[y]|=m;c[x]|=m;b[z]|=m;rec();r[y]^=m;c[x]^=m;b[z]^=m;a[p]=0}
 }
 rec();return found
}
function candidates(a,i,n){const ban=new Set();for(let j=0;j<a.length;j++)if(a[j]&&peers(i,j,n))ban.add(a[j]);return range(n).map(k=>k+1).filter(k=>!ban.has(k))}
function deduction(a,n,prefer){
 const missing=range(n*n).filter(i=>!a[i]),poss=missing.map(i=>candidates(a,i,n));
 const order=range(missing.length),priority=missing.indexOf(prefer);if(priority>0)order.unshift(...order.splice(priority,1));
 for(const k of order)if(poss[k].length===1)return {i:missing[k],v:poss[k][0],kind:'single'};
 const houses=[[row,'fila'],[col,'columna'],[box,'requadre']];
 for(const [house,name] of houses)for(const h of range(n))for(const v of range(n).map(i=>i+1)){
  const matches=order.filter(k=>house(missing[k],n)===h&&poss[k].includes(v));
  if(matches.length===1)return {i:missing[matches[0]],v,kind:'house',name};
 }
 return null
}
function simple(p,n){const a=p.slice();while(a.includes(0)){const d=deduction(a,n);if(!d)return false;a[d.i]=d.v}return true}
function generate(n,missing,seed,easy=false){
 const r=rng(seed),[h,w]=SIZES[n],order=k=>shuffle(range(n/k),r).flatMap(g=>shuffle(range(k),r).map(j=>g*k+j));
 const rows=order(h),cols=order(w),nums=shuffle(range(n).map(i=>i+1),r);
 const solution=rows.flatMap(y=>cols.map(x=>nums[(y*w+Math.floor(y/h)+x)%n]));
 const clues=solution.slice();let removed=0;
 for(const i of shuffle(range(n*n),r)){if(removed>=missing)break;const old=clues[i];clues[i]=0;if(count(clues,n,2)!==1||(easy&&!simple(clues,n)))clues[i]=old;else removed++}
 return {n,clues,solution,removed}
}
const missingByN={4:[3,4,5,6,7,8,9,10],6:[10,13,16,19,21,23,24,25],9:[26,31,35,39,43,47,51,55]};
const titles=['Platja de les pomes','Camí dels plàtans','Taronjers del port','Pont de les maduixes','Jardí de les peres','Rierol dels nabius','Cobert de fruites','Entrada a la selva','Clariana tropical','El pont de corda','Vora de la cascada','Gruta de les peres','La roca gegant','El mirador de la selva','Portal de pedra','Camí de la muntanya','Turó del tucà','Bosc dels raïms','El torrent secret','El jardí penjant','Penyals de l’illa','El pas del temple','Tresor de la selva','Mestre de l’illa'];
const level=i=>{const n=[4,6,9][Math.floor(i/8)];return {...generate(n,missingByN[n][i%8],'isla-level-'+i,i%8<5),id:'l'+i,title:titles[i],mode:'level',level:i}};
const dates=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function daily(key){const day=new Date(key+'T12:00:00').getDay(),n=day===1||day===2?4:day===0||day===6?9:6;return {...generate(n,missingByN[n][5],'isla-daily-'+key),id:'d'+key,title:'Repte diari',mode:'daily',date:key}}
function free(n,d,seed){const i=[1,4,7][d];return {...generate(n,missingByN[n][i],'isla-free-'+seed,d===0),id:'f'+seed,title:'Partida lliure',mode:'free'}}
return {SIZES,titles,row,col,box,peers,count,candidates,deduction,generate,level,dates,daily,free};
});
