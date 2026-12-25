/* Botifarra — original offline rules engine, no UI dependencies. */
(function(root,factory){const e=factory();if(typeof module==='object'&&module.exports)module.exports=e;else root.Boti=e})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const SUITS=['oros','copes','espases','bastos'], LABEL={oros:'Oros',copes:'Copes',espases:'Espases',bastos:'Bastos',botifarra:'Botifarra'};
const VALUES={9:5,1:4,12:3,11:2,10:1}, ORDER=[2,3,4,5,6,7,8,10,11,12,1,9];
const rank=c=>ORDER.indexOf(c.n), pts=c=>VALUES[c.n]||0, team=p=>p%2, next=p=>(p+1)%4;
const partner=(a,b)=>a!==b&&team(a)===team(b);
const id=c=>c.s+'-'+c.n;
const deck=()=>SUITS.flatMap(s=>Array.from({length:12},(_,i)=>({s,n:i+1})));
function sort(h){return h.slice().sort((a,b)=>SUITS.indexOf(a.s)-SUITS.indexOf(b.s)||rank(b)-rank(a))}
function shuffle(a,rng=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function deal(dealer,rng=Math.random){const d=shuffle(deck(),rng),h=[[],[],[],[]];let k=0;for(let block=0;block<3;block++)for(let o=1;o<=4;o++){h[(dealer+o)%4].push(...d.slice(k,k+4));k+=4}return h.map(sort)}
function beats(a,b,lead,trump){if(a.s===b.s)return rank(a)>rank(b);if(trump&&trump!=='botifarra'){if(a.s===trump)return true;if(b.s===trump)return false}return a.s===lead&&b.s!==lead}
function winner(trick,trump){if(!trick.length)return null;return trick.slice(1).reduce((w,p)=>beats(p.card,w.card,trick[0].card.s,trump)?p:w,trick[0])}
function legal(hand,trick,trump,p,variant='occidental'){
 if(!trick.length)return hand.slice();
 const lead=trick[0].card.s,w=winner(trick,trump),following=hand.filter(c=>c.s===lead),pool=following.length?following:hand;
 const win=pool.filter(c=>beats(c,w.card,lead,trump)), ally=team(w.p)===team(p);
 if(!ally&&win.length)return win;
 if(variant==='occidental')return pool.slice();
 // Oriental: when not taking the trick, play low in the discarded suit, or load points to partner;
 // the second seat may load points when void in led suit. Winning partner may be overtaken freely.
 const low=c=>!hand.some(x=>x.s===c.s&&rank(x)<rank(c));
 const exception=trick.length===1&&(!following.length||variant==='oriental-carrega');
 return pool.filter(c=>(ally&&win.includes(c))||low(c)||((ally||exception)&&pts(c)>0));
}
function scoreTrick(trick){return 1+trick.reduce((s,p)=>s+pts(p.card),0)}
function scoreHand(total,mult){if(total[0]+total[1]!==72)throw Error('Punts de mà incoherents');return total.map(n=>Math.max(0,n-36)*mult)}
function handStrength(h){return h.reduce((a,c)=>a+pts(c),0)}
function chooseTrump(h,allowDelegate=true){
 const suits=SUITS.map(s=>{let cards=h.filter(c=>c.s===s);return {s,score:cards.length*2.15+handStrength(cards)*0.95+cards.filter(c=>c.n===9).length*2}}).sort((a,b)=>b.score-a.score);
 let high=h.filter(c=>c.n===9).length, aces=h.filter(c=>c.n===1).length;
 if(high>=2&&aces>=1&&handStrength(h)>=23)return 'botifarra';
 if(allowDelegate&&suits[0].score<15&&handStrength(h)<14)return 'delega';
 return suits[0].s;
}
function chooseCard(hand,trick,trump,p,variant='occidental',rng=Math.random){
 const options=legal(hand,trick,trump,p,variant);
 if(options.length===1)return options[0];
 const w=winner(trick,trump),lead=trick[0]?.card.s;
 if(!w){
  // Prefer a sure manilla in a non-trump suit or a strong long suit.
  const metrics=c=>rank(c)*1.15+hand.filter(x=>x.s===c.s).length*0.8+(c.n===9?3:0)-(c.s===trump?2:0)+rng()*.2;
  return options.slice().sort((a,b)=>metrics(b)-metrics(a))[0];
 }
 const beating=options.filter(c=>beats(c,w.card,lead,trump));
 if(team(w.p)!==team(p)&&beating.length)return beating.sort((a,b)=>(a.s===trump?30:0)+rank(a)-(b.s===trump?30:0)-rank(b))[0];
 if(team(w.p)===team(p)){
  // Load points to teammate without unnecessarily overriding their winner.
  let nonwin=options.filter(c=>!beats(c,w.card,lead,trump));
  if(nonwin.length)return nonwin.sort((a,b)=>pts(b)-pts(a)||rank(a)-rank(b))[0];
 }
 return options.slice().sort((a,b)=>pts(a)-pts(b)||rank(a)-rank(b)||(a.s===trump?1:0)-(b.s===trump?1:0))[0];
}
// Keep only completed hands, never hidden cards. Old saves can recover the
// last finished hand and their existing cumulative score, not past details.
function ensureHistory(g){
 if(!Array.isArray(g.history))g.history=[];
 if(!Array.isArray(g.historyStart))g.historyStart=g.scores.map((n,i)=>n-((g.handResult&&['handEnd','gameEnd'].includes(g.phase))?g.handResult.earned[i]:0));
 if(g.handResult&&['handEnd','gameEnd'].includes(g.phase)&&!g.history.some(h=>h.round===g.round)){
  g.history.push({round:g.round,trump:g.trump,...g.handResult,total:g.handResult.total.slice(),earned:g.handResult.earned.slice(),counts:g.handResult.counts.slice(),scores:g.scores.slice()});
 }
 return g;
}
function newGame({variant='occidental',santBotifarra=false,dealer=0,rng=Math.random}={}){
 const g={version:2,variant,santBotifarra,scores:[0,0],history:[],historyStart:[0,0],round:0,dealer,phase:'init',hands:[],trick:[],lastTrick:[],trickNo:1,totals:[0,0],counts:[0,0],trump:null,bidder:dealer,mult:1,doubles:0,turn:dealer,queue:[],callLog:[],handResult:null};startHand(g,rng);return g;
}
function startHand(g,rng=Math.random){
 if(g.phase!=='init'&&g.phase!=='handEnd')throw Error('La mà encara no ha acabat');
 ensureHistory(g);
 if(g.round)g.dealer=next(g.dealer);
 Object.assign(g,{round:g.round+1,phase:'declare',hands:deal(g.dealer,rng),trick:[],lastTrick:[],trickNo:1,totals:[0,0],counts:[0,0],trump:null,bidder:g.dealer,mult:1,doubles:0,turn:g.dealer,queue:[],callLog:[],handResult:null});return g;
}
function declare(g,choice){
 if(g.phase!=='declare')throw Error('No toca cantar');
 if(choice==='delega'){if(g.bidder!==g.dealer)throw Error('Ja s’ha delegat');g.callLog.push({p:g.bidder,label:'Delego'});g.bidder=(g.dealer+2)%4;g.turn=g.bidder;return}
 if(![...SUITS,'botifarra'].includes(choice))throw Error('Triomf desconegut');
 g.trump=choice;g.mult=choice==='botifarra'?2:1;
 g.callLog.push({p:g.bidder,label:LABEL[choice]});g.phase='double';g.doubles=0;g.queue=doubleQueue(g.dealer,team(g.dealer)^1);g.turn=g.queue[0];
}
function doubleQueue(after,t){return [1,2,3,4].map(o=>(after+o)%4).filter(p=>team(p)===t)}
function doubleName(g){return ['Contro','Recontro','Sant Vicenç'][g.doubles]||''}
function doubling(g,yes){
 if(g.phase!=='double'||!g.queue.length)throw Error('No toca doblar');
 let p=g.turn;
 g.callLog.push({p,label:yes?doubleName(g):'Bé'});
 if(yes){g.mult*=2;g.doubles++;if(g.doubles>=3||(g.doubles===2&&g.trump==='botifarra'&&!g.santBotifarra)){begin(g);return}
  g.queue=doubleQueue(p,team(p)^1);
 }else g.queue.shift();
 if(g.queue.length)g.turn=g.queue[0];else begin(g)
}
function begin(g){g.phase='play';g.turn=next(g.dealer);g.queue=[]}
function play(g,p,cid){
 if(g.phase!=='play'||g.turn!==p)throw Error('No és el teu torn');
 let h=g.hands[p],card=h.find(c=>id(c)===cid);
 if(!card||!legal(h,g.trick,g.trump,p,g.variant).some(c=>id(c)===cid))throw Error('Carta no permesa');
 g.hands[p]=h.filter(c=>id(c)!==cid);g.trick.push({p,card});
 if(g.trick.length===4){let w=winner(g.trick,g.trump),val=scoreTrick(g.trick);g.totals[team(w.p)]+=val;g.counts[team(w.p)]++;g.lastTrick=g.trick.slice();g.turn=w.p;g.phase='trickEnd';return {winner:w.p,points:val}}
 g.turn=next(p);return null;
}
function finishTrick(g){
 if(g.phase!=='trickEnd')throw Error('Basa no completada');
 g.trick=[];
 if(g.trickNo===12){
  ensureHistory(g);
  let earned=scoreHand(g.totals,g.mult);g.scores=g.scores.map((n,i)=>n+earned[i]);g.handResult={total:g.totals.slice(),earned,counts:g.counts.slice(),mult:g.mult};
  g.phase=g.scores.some(n=>n>=101)?'gameEnd':'handEnd';ensureHistory(g);return;
 }
 g.trickNo++;g.phase='play';
}
function aiDouble(g,p){let h=g.hands[p],s=handStrength(h),tr=g.trump==='botifarra'?h.filter(c=>c.n===9).length*2:h.filter(c=>c.s===g.trump).length;return s+tr>=(g.doubles===0?28:g.doubles===1?33:39)}
function aiStep(g,rng=Math.random){
 if(g.phase==='declare')return declare(g,chooseTrump(g.hands[g.turn],g.bidder===g.dealer));
 if(g.phase==='double')return doubling(g,aiDouble(g,g.turn));
 if(g.phase==='play')return play(g,g.turn,id(chooseCard(g.hands[g.turn],g.trick,g.trump,g.turn,g.variant,rng)));
 if(g.phase==='trickEnd')return finishTrick(g);
 throw Error('Cal començar la següent mà');
}
return {SUITS,LABEL,ORDER,VALUES,rank,pts,team,next,partner,id,deck,sort,shuffle,deal,beats,winner,legal,scoreTrick,scoreHand,chooseTrump,chooseCard,ensureHistory,newGame,startHand,declare,doubling,doubleName,play,finishTrick,aiStep,aiDouble}
});
