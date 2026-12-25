(function(root,factory){const e=factory();if(typeof module==='object'&&module.exports)module.exports=e;else root.Brisca=e})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const SUITS=['oros','copes','espases','bastos'],LABEL={oros:'Oros',copes:'Copes',espases:'Espases',bastos:'Bastos'},ORDER=[2,4,5,6,7,10,11,12,3,1],VALUES={1:11,3:10,12:4,11:3,10:2};
const rank=c=>ORDER.indexOf(c.n),pts=c=>VALUES[c.n]||0,id=c=>c.s+'-'+c.n,team=p=>p%2,next=(p,n)=>(p+1)%n;
const deck=()=>SUITS.flatMap(s=>ORDER.map(n=>({s,n})));
function shuffle(a,rng=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function sort(h){return h.slice().sort((a,b)=>SUITS.indexOf(a.s)-SUITS.indexOf(b.s)||rank(b)-rank(a))}
function beats(a,b,lead,trump){if(a.s===b.s)return rank(a)>rank(b);return a.s===trump||b.s!==trump&&a.s===lead}
function winner(trick,trump){if(!trick.length)return null;return trick.slice(1).reduce((w,o)=>beats(o.card,w.card,trick[0].card.s,trump)?o:w,trick[0])}
const scoreTrick=t=>t.reduce((n,x)=>n+pts(x.card),0);
function newGame({players=2,target=1,allowSwap=true,rng=Math.random}={}){
 if(![2,4].includes(players)||![1,3,5].includes(target))throw Error('Configuració incorrecta');
 const g={version:1,players,target,allowSwap,wins:[0,0],round:0,dealer:0,phase:'init',history:[]};return startHand(g,rng)
}
function startHand(g,rng=Math.random){
 if(!['init','handEnd'].includes(g.phase))throw Error('La mà encara no ha acabat');
 if(g.round)g.dealer=next(g.dealer,g.players);
 const d=shuffle(deck(),rng),hands=Array.from({length:g.players},()=>[]);
 for(let i=0;i<3;i++)for(let j=1;j<=g.players;j++)hands[(g.dealer+j)%g.players].push(d.shift());
 const face=d.shift(),stock=d;
 Object.assign(g,{round:g.round+1,phase:'play',hands:hands.map(sort),face,stock,trump:face.s,turn:next(g.dealer,g.players),trick:[],lastTrick:[],trickNo:1,totals:[0,0],counts:[0,0],captured:[[],[]],handResult:null,swapped:false});
 return g
}
function play(g,p,cid){
 if(g.phase!=='play'||g.turn!==p)throw Error('Espera el teu torn');
 const card=g.hands[p].find(c=>id(c)===cid);if(!card)throw Error('Carta no permesa');
 g.hands[p]=g.hands[p].filter(c=>id(c)!==cid);g.trick.push({p,card});
 if(g.trick.length===g.players){const w=winner(g.trick,g.trump),t=team(w.p);g.totals[t]+=scoreTrick(g.trick);g.counts[t]++;
  g.captured[t].push(...g.trick.map(x=>x.card));g.turn=w.p;g.phase='trickEnd';g.lastTrick=g.trick.slice();return w.p}
 g.turn=next(p,g.players)
}
function swapOptions(g,p){
 if(!g.allowSwap||g.phase!=='trickEnd'||g.turn!==p||!g.face||g.swapped||g.trickNo>=40/g.players-1)return [];
 const replacement=rank(g.face)>rank({n:7})?7:g.face.n!==2?2:null;
 return replacement?g.hands[p].filter(c=>c.s===g.trump&&c.n===replacement):[]
}
function swap(g,p){const card=swapOptions(g,p)[0];if(!card)throw Error('No es pot canviar el triomf');g.hands[p]=sort(g.hands[p].filter(c=>id(c)!==id(card)).concat(g.face));g.face=card;g.swapped=true}
function finishTrick(g){
 if(g.phase!=='trickEnd')throw Error('Basa no completada');
 const w=g.turn;g.trick=[];
 if(g.hands.every(h=>!h.length)&&!g.stock.length&&!g.face){
  if(g.totals[0]+g.totals[1]!==120)throw Error('Recompte incoherent');
  const t=g.totals[0]===g.totals[1]?-1:g.totals[0]>g.totals[1]?0:1;
  if(t>=0)g.wins[t]++;
  g.handResult={round:g.round,trump:g.trump,total:g.totals.slice(),counts:g.counts.slice(),wins:g.wins.slice(),winner:t,captured:g.captured.map(h=>h.slice())};
  g.history.push({round:g.round,trump:g.trump,total:g.totals.slice(),counts:g.counts.slice(),wins:g.wins.slice(),winner:t});
  g.phase=g.wins.some(n=>n>=g.target)?'gameEnd':'handEnd';return
 }
 for(let o=0;o<g.players;o++){let p=(w+o)%g.players,c=g.stock.shift();if(!c&&g.face){c=g.face;g.face=null}if(c)g.hands[p]=sort(g.hands[p].concat(c))}
 g.trickNo++;g.swapped=false;g.phase='play';g.turn=w
}
// Heuristics use only the player's own cards, the public trump, cards played and position.
// No access to other players' hands or the hidden stock order.
function chooseCard({hand,trick,trump,p,players,seen=[],face=null,stockCount=0,difficulty='normal'},rng=Math.random){
 if(hand.length===1)return hand[0];if(difficulty==='easy')return hand[Math.floor(rng()*hand.length)];
 const w=winner(trick,trump),lead=trick[0]?.card.s,stake=scoreTrick(trick),last=trick.length===players-1;
 const known=new Set([...hand,...seen,...trick.map(x=>x.card),...(face?[face]:[])].map(id));
 const unknown=deck().filter(c=>!known.has(id(c)));
 const metric=c=>{
  const isTrump=c.s===trump,cost=pts(c)*1.45+rank(c)*.23+(isTrump?5+rank(c)*.3:0);
  const win=!w||beats(c,w.card,lead,trump),ally=w&&team(w.p)===team(p);
  const possibleBeaters=unknown.filter(x=>beats(x,c,lead||c.s,trump)).length;
  const safety=last?1:Math.max(.15,1-possibleBeaters/(stockCount?14:7));
  if(!w){if(difficulty==='hard'&&possibleBeaters===0)return 9+pts(c)*.7;
   return (pts(c)>=10?-5:0)-cost+(isTrump?-6:0)+safety*2}
  if(ally&&!win)return (last?3:1.6)*pts(c)-(isTrump?8:0)+safety;
  if(ally&&win)return stake*.25+safety*4-cost;
  if(win)return (stake+pts(c)+1)*(last?1.9:1.25)*safety-cost*.65+(isTrump&&stake<4?-6:0);
  return -cost-pts(c)*(last?1.3:0.5)
 };
 return hand.slice().map(c=>({c,v:metric(c)+rng()*(difficulty==='hard'?.15:1.5)})).sort((a,b)=>b.v-a.v)[0].c
}
function aiStep(g,difficulty='normal',rng=Math.random){
 if(g.phase==='play')return play(g,g.turn,id(chooseCard({hand:g.hands[g.turn],trick:g.trick,trump:g.trump,p:g.turn,players:g.players,seen:g.captured.flat(),face:g.face,stockCount:g.stock.length,difficulty},rng)));
 if(g.phase==='trickEnd'){if(swapOptions(g,g.turn).length)swap(g,g.turn);return finishTrick(g)}
 throw Error('Comença una nova mà')
}
return {SUITS,LABEL,ORDER,VALUES,rank,pts,id,team,next,deck,sort,shuffle,beats,winner,scoreTrick,newGame,startHand,play,swapOptions,swap,finishTrick,chooseCard,aiStep}
});
