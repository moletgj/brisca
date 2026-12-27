/* Qui s’amaga? · original portraits and visible-trait questions. Pure rules. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.QuiEngine=factory()})(globalThis,function(){
'use strict';
const people=[
 ['Ona','red,long,earrings'],['Nil','brown,hat,sportcap'],['Aina','blonde,long,glasses'],['Pol','brown,moustache'],
 ['Mar','grey,glasses,earrings'],['Biel','red,beard,moustache,earrings'],['Lia','black,earrings'],['Jan','brown,hat'],
 ['Noa','brown,long,earrings,band,updo'],['Max','black,moustache'],['Eudald','grey,beard,moustache,glasses,hat'],['Rita','red,long,earrings,updo'],
 ['Iu','black,glasses'],['Júlia','brown,long,hat'],['Eva','grey,long,glasses,earrings'],['Roc','bald,beard,moustache,earrings']
].map(([name,traits],id)=>Object.freeze({id,name,traits:Object.freeze(traits.split(','))}));
const questions=[['glasses','Porta ulleres?'],['hat','Porta gorra o barret?'],['earrings','Porta arracades?'],['moustache','Té bigoti?'],['beard','Té barba?'],['long','Té els cabells llargs o recollits?'],['red','Té els cabells pèl-rojos?'],['brown','Té els cabells castanys?'],['black','Té els cabells negres?'],['grey','Té els cabells blancs o grisos?'],['blonde','Té els cabells rossos?'],['bald','És calb?'],['band','Porta una cinta als cabells?'],['updo','Té els cabells recollits en un monyo?'],['sportcap','Porta gorra esportiva?']].map(([id,label])=>Object.freeze({id,label}));
const all=Object.freeze(people.map(p=>p.id));
const isPerson=id=>Number.isInteger(id)&&id>=0&&id<people.length;
const isQuestion=q=>questions.some(x=>x.id===q);
const answer=(person,q)=>isPerson(person)&&isQuestion(q)?people[person].traits.includes(q):null;
const filter=(ids,q,ans)=>isQuestion(q)&&typeof ans==='boolean'?ids.filter(id=>answer(id,q)===ans):[];
function choice(ids,used=[]){
 if(!Array.isArray(ids)||!ids.length)return{kind:'guess',value:0};
 if(ids.length===1)return{kind:'guess',value:ids[0]};let best=null,spread=Infinity;
 for(const q of questions){if(used.includes(q.id))continue;const n=filter(ids,q.id,true).length;if(!n||n===ids.length)continue;const d=Math.abs(ids.length-2*n);if(d<spread){best=q.id;spread=d}}
 return best?{kind:'question',value:best}:{kind:'guess',value:ids[0]};
}
function randomPerson(except=-1,rand=Math.random){const pool=all.filter(n=>n!==except);return pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))]}
function validAction(a){return a&&Number.isInteger(a.n)&&a.n>=0&&a.n<300&&['host','guest'].includes(a.actor)&&((a.kind==='question'&&isQuestion(a.value))||(a.kind==='guess'&&isPerson(a.value)))}
function matching(a,b){return !!(a&&b&&a.n===b.n&&a.actor===b.actor&&a.kind===b.kind&&a.value===b.value)}
return Object.freeze({people:Object.freeze(people),questions:Object.freeze(questions),all,isPerson,isQuestion,answer,filter,choice,randomPerson,validAction,matching});
});
