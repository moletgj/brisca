(function(root,factory){const P=factory(typeof module==='object'&&module.exports?require('./engine.js'):root.Brisca);if(typeof module==='object'&&module.exports)module.exports=P;else root.BriscaProtocol=P})(typeof globalThis!=='undefined'?globalThis:this,function(B){
'use strict';
const swap=a=>[a[1],a[0]],other=p=>p<0?p:1-p,turns=a=>a.map(t=>({p:other(t.p),card:t.card})),viewResult=r=>r?{round:r.round,trump:r.trump,total:swap(r.total),counts:swap(r.counts),wins:swap(r.wins),winner:other(r.winner),captured:swap(r.captured)}:null;
function project(g){
 return {version:g.version,players:2,target:g.target,allowSwap:g.allowSwap,wins:swap(g.wins),round:g.round,dealer:other(g.dealer),phase:g.phase,history:g.history.map(h=>({...h,total:swap(h.total),counts:swap(h.counts),wins:swap(h.wins),winner:other(h.winner)})),
 hands:[g.hands[1].slice(),g.hands[0].map(()=>null)],face:g.face,stock:g.stock.map(()=>null),trump:g.trump,turn:other(g.turn),trick:turns(g.trick),lastTrick:turns(g.lastTrick),trickNo:g.trickNo,totals:swap(g.totals),counts:swap(g.counts),captured:swap(g.captured),handResult:viewResult(g.handResult),swapped:g.swapped};
}
function move(g,actor,action){
 if(!action||!['play','swap','draw'].includes(action.type)||g.turn!==actor)throw Error('No és el teu torn');
 if(action.type==='play'){
  if(typeof action.card!=='string')throw Error('Carta incorrecta'); B.play(g,actor,action.card);
 }else{
  if(g.phase!=='trickEnd')throw Error('Basa no completada');
  if(action.type==='swap') B.swap(g,actor);
  B.finishTrick(g);
 }
}
function validate(g){
 const n=(v,lo=0,hi=10000)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 const suit=v=>B.SUITS.includes(v), c=v=>v&&suit(v.s)&&B.ORDER.includes(v.n);
 const pair=(v,lo=0,hi=10000)=>Array.isArray(v)&&v.length===2&&v.every(x=>n(x,lo,hi));
 const cards=v=>Array.isArray(v)&&v.length<=40&&v.every(c);
 const tricks=v=>Array.isArray(v)&&v.length<=2&&v.every(x=>x&&n(x.p,0,1)&&c(x.card));
 const hist=h=>h&&n(h.round,1)&&suit(h.trump)&&pair(h.total,0,120)&&pair(h.counts,0,20)&&pair(h.wins)&&n(h.winner,-1,1);
 return g&&g.version===1&&g.players===2&&[1,3,5].includes(g.target)&&typeof g.allowSwap==='boolean'&&typeof g.swapped==='boolean'&&pair(g.wins)&&n(g.round,1)&&n(g.dealer,0,1)&&['play','trickEnd','handEnd','gameEnd'].includes(g.phase)&&Array.isArray(g.history)&&g.history.length<=1000&&g.history.every(hist)&&Array.isArray(g.hands)&&g.hands.length===2&&cards(g.hands[0])&&g.hands[0].length<=3&&Array.isArray(g.hands[1])&&g.hands[1].length<=3&&g.hands[1].every(x=>x===null)&&(g.face===null||c(g.face))&&Array.isArray(g.stock)&&g.stock.length<=33&&g.stock.every(x=>x===null)&&suit(g.trump)&&n(g.turn,0,1)&&tricks(g.trick)&&tricks(g.lastTrick)&&n(g.trickNo,1,20)&&pair(g.totals,0,120)&&pair(g.counts,0,20)&&Array.isArray(g.captured)&&g.captured.length===2&&g.captured.every(cards)&&(g.handResult===null||(hist(g.handResult)&&Array.isArray(g.handResult.captured)&&g.handResult.captured.length===2&&g.handResult.captured.every(cards)))&&(!['handEnd','gameEnd'].includes(g.phase)||g.handResult!==null) ? true : false;
}
return {project,move,validate};
});
