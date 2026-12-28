/* GeoRepte Party: deterministic local AI opponents. No network, accounts or storage. */
(()=>{'use strict';
const V=1,LIMIT=15000,REVEAL=1550,MAX=4,CAP=6;
const seedOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const questionsOK=qs=>Array.isArray(qs)&&qs.length===10&&qs.every(q=>q&&typeof q.id==='string'&&q.id.length>0&&q.id.length<=24&&Array.isArray(q.choices)&&q.choices.length===4&&new Set(q.choices).size===4&&(q.advanced===true?['river','mountain','monument','border'].includes(q.type)&&typeof q.correct==='string'&&q.choices.includes(q.correct)&&q.choices.every(x=>typeof x==='string'&&x.length<=65):['flag','capital','map','shape'].includes(q.type)&&q.choices.includes(q.id)&&q.choices.every(x=>typeof x==='string'&&x.length<=24)));
function validatePlan(p,questions,humanCount){
 return !!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===3&&p.v===V&&seedOK(p.seed)&&Number.isInteger(p.count)&&p.count>=0&&p.count<=MAX&&questionsOK(questions)&&Number.isInteger(humanCount)&&humanCount>=2&&humanCount<=CAP&&humanCount+p.count<=CAP;
}
function createPlan(questions,seed,count){
 const plan={v:V,seed,count};if(!validatePlan(plan,questions,2))throw new TypeError('Invalid bot plan');return Object.freeze(plan);
}
// Portable integer-only seeded generator; identical on all JS clients.
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let n=hash(seed)||1;return bound=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)%bound}}
const PROFILES=[['Luna',70,4600,'flag'],['Nil',63,5100,'map'],['Aina',78,3700,'capital'],['Ot',67,4400,'shape'],['Iris',72,4200,'map'],['Gael',58,5250,'capital'],['Kai',74,4200,'shape'],['Mia',65,4700,'flag']];
function compile(plan,questions){
 if(!validatePlan(plan,questions,2))throw new TypeError('Invalid bot plan');
 const key=questions.map(q=>q.type+':'+q.id+':'+q.choices.join(',')).join('|');
 const order=PROFILES.map((_,i)=>i),choose=rng(plan.seed+':'+key+':profiles');
 for(let i=order.length-1;i>0;i--){const j=choose(i+1);[order[i],order[j]]=[order[j],order[i]]}
 const bots=[];
 for(let i=0;i<plan.count;i++){
  const [name,accuracy,speed,strong]=PROFILES[order[i]],random=rng(plan.seed+':'+key+':bot:'+i);
  let at=0,pos=0,correct=0,streak=0;const events=[];
  for(let k=0;k<questions.length;k++){
   const q=questions[k],hardness=q.type==='map'?9:q.type==='shape'?5:0;
   const ms=Math.min(LIMIT,Math.max(900,speed+random(5201)-1200+hardness*140+(q.type===strong?-350:0)));
   const ok=ms<LIMIT&&random(100)<Math.max(10,Math.min(95,accuracy-hardness+(q.type===strong?10:0)));
   streak=ok?streak+1:0;correct+=Number(ok);
   pos+=ok?75+Math.round(25*Math.max(0,1-ms/LIMIT))+(streak>0&&streak%3===0?15:0):0;
   at+=ms;
   events.push(Object.freeze({round:k+1,pos,correct,streak,done:k+1===questions.length,last:ok?'correct':'wrong',answeredAt:at}));
   at+=REVEAL;
  }
  bots.push(Object.freeze({slot:6+i,name:name+' · IA',bot:true,events:Object.freeze(events)}));
 }
 return Object.freeze(bots);
}
function snapshot(compiled,elapsedMs){
 // Negative skew starts at zero; large elapsed safely resolves all finite events. Invalid clocks never progress.
 const elapsed=Number.isFinite(elapsedMs)?Math.max(0,Math.min(elapsedMs,10*(LIMIT+REVEAL))):0;
 return compiled.map(b=>{
  let p=null;for(const e of b.events){if(e.answeredAt>elapsed)break;p=e}
  return {slot:b.slot,name:b.name,bot:true,online:true,...(p||{round:0,pos:0,correct:0,streak:0,done:false,last:'none',answeredAt:0}),finishedAt:b.events[b.events.length-1].answeredAt};
 });
}
const api=Object.freeze({createPlan,validatePlan,compile,snapshot});
if(typeof window!=='undefined')window.GeoPartyBots=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
