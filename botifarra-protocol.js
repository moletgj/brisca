/* Host-authoritative protocol. Only public information and the recipient's hand leave the host. */
(function(root,factory){const e=factory(typeof module==='object'&&module.exports?require('./engine'):root.Boti);if(typeof module==='object'&&module.exports)module.exports=e;else root.BotiLan=e})(typeof globalThis!=='undefined'?globalThis:this,B=>{
'use strict';
const VERSION=1;
function project(g,seat){
 if(![0,1,2,3].includes(seat))throw Error('Seient incorrecte');
 const rot=p=>(p-seat+4)%4, pairs=a=>seat%2?[a[1],a[0]]:a.slice();
 const tricks=t=>t.map(x=>({p:rot(x.p),card:{s:x.card.s,n:x.card.n}}));
 const result=r=>r?{total:pairs(r.total),earned:pairs(r.earned),counts:pairs(r.counts),mult:r.mult}:null;
 const publicFields=['version','variant','santBotifarra','round','phase','trickNo','trump','mult','doubles'];
 const v={};for(const key of publicFields)v[key]=g[key];
 Object.assign(v,{dealer:rot(g.dealer),bidder:rot(g.bidder),turn:rot(g.turn),
  scores:pairs(g.scores),totals:pairs(g.totals),counts:pairs(g.counts),
  hands:[0,1,2,3].map(p=>{const h=g.hands[(p+seat)%4];return p===0?h.map(c=>({s:c.s,n:c.n})):Array(h.length).fill(null)}),
  trick:tricks(g.trick),lastTrick:tricks(g.lastTrick),callLog:g.callLog.map(x=>({p:rot(x.p),label:x.label})),
  handResult:result(g.handResult),historyStart:pairs(g.historyStart||[0,0]),
  history:(g.history||[]).map(h=>({round:h.round,trump:h.trump,...result(h),scores:pairs(h.scores)}))
 });
 return v;
}
function applyAction(g,p,kind,value){
 if(g.turn!==p)throw Error('Espera el teu torn');
 if(kind==='declare'){
  if(g.phase!=='declare'||![...B.SUITS,'botifarra','delega'].includes(value))throw Error('Decisió de triomf no permesa');
  return B.declare(g,value)
 }
 if(kind==='double'){
  if(g.phase!=='double'||typeof value!=='boolean')throw Error('Decisió no permesa');
  return B.doubling(g,value)
 }
 if(kind==='play'){
  if(g.phase!=='play'||typeof value!=='string'||value.length>20)throw Error('Carta no permesa');
  return B.play(g,p,value)
 }
 throw Error('Acció no permesa')
}
function accept(g,seat,rev,msg){
 if(!msg||msg.type!=='action'||msg.version!==VERSION||msg.rev!==rev||!Number.isSafeInteger(rev))throw Error('La partida ha canviat. Torna-ho a provar.');
 return applyAction(g,seat,msg.kind,msg.value)
}
function state(g,seat,rev){return {type:'state',version:VERSION,rev,seat,game:project(g,seat)}}
return {VERSION,project,applyAction,accept,state};
});
