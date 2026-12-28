/* Qui s’amaga? · original portraits and visible-trait questions. Pure rules. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.QuiEngine=factory()})(globalThis,function(){
'use strict';
const people=[
 ['Ona','red,long,earrings'],['Nil','brown,hat,sportcap'],['Aina','blonde,long,glasses'],['Pol','brown,moustache'],
 ['Mar','grey,glasses,earrings'],['Biel','red,beard,moustache,earrings'],['Lia','black,earrings'],['Jan','brown,hat'],
 ['Noa','brown,long,earrings,band,updo'],['Max','black,moustache'],['Eudald','grey,beard,moustache,glasses,hat'],['Rita','red,long,earrings,updo'],
 ['Iu','black,glasses'],['Júlia','brown,long,hat'],['Eva','grey,long,glasses,earrings'],['Roc','bald,beard,moustache,earrings']
].map(([name,traits],id)=>Object.freeze({id,name,traits:Object.freeze(traits.split(',')),gender:[0,2,4,6,8,11,13,14].includes(id)?'woman':'man'}));
const eyeColors=Object.freeze(['green','brown','blue','brown','brown','blue','brown','brown','brown','brown','brown','brown','brown','brown','green','brown']);
const questions=[['eyeblue','Té els ulls blaus?'],['eyegreen','Té els ulls verds?'],['eyebrown','Té els ulls marrons?'],['glasses','Porta ulleres?'],['hat','Porta gorra o barret?'],['earrings','Porta arracades?'],['moustache','Té bigoti?'],['beard','Té barba?'],['long','Té els cabells llargs o recollits?'],['red','Té els cabells pèl-rojos?'],['brown','Té els cabells castanys?'],['black','Té els cabells negres?'],['grey','Té els cabells blancs o grisos?'],['blonde','Té els cabells rossos?'],['bald','És calb?'],['band','Porta una cinta als cabells?'],['updo','Té els cabells recollits en un monyo?'],['sportcap','Porta gorra esportiva?'],['woman','És una dona?'],['man','És un home?'],['darkhair','Té els cabells morens o castanys?']].map(([id,label])=>Object.freeze({id,label}));
const all=Object.freeze(people.map(p=>p.id));
const isPerson=id=>Number.isInteger(id)&&id>=0&&id<people.length;
const isQuestion=q=>questions.some(x=>x.id===q);
const available=(q,rules=2)=>isQuestion(q)&&(rules>=3||!q.startsWith('eye'))&&(rules>=2||!['woman','man','darkhair'].includes(q));
function answer(person,q,rules=2){if(!isPerson(person)||!available(q,rules))return null;const p=people[person];if(q.startsWith('eye'))return eyeColors[person]===q.slice(3);if(q==='woman'||q==='man')return p.gender===q;if(q==='darkhair')return p.traits.includes('black')||p.traits.includes('brown');if(rules>=2&&person===13&&q==='earrings')return true;return p.traits.includes(q)}

const filter=(ids,q,ans,rules=2)=>available(q,rules)&&typeof ans==='boolean'?ids.filter(id=>answer(id,q,rules)===ans):[];
function choice(ids,used=[],rules=2){
 if(!Array.isArray(ids)||!ids.length)return{kind:'guess',value:0};
 if(ids.length===1)return{kind:'guess',value:ids[0]};let best=null,spread=Infinity;
 for(const q of questions){if(!available(q.id,rules)||used.includes(q.id))continue;const n=filter(ids,q.id,true,rules).length;if(!n||n===ids.length)continue;const d=Math.abs(ids.length-2*n);if(d<spread){best=q.id;spread=d}}
 return best?{kind:'question',value:best}:{kind:'guess',value:ids[0]};
}
function randomPerson(except=-1,rand=Math.random){const pool=all.filter(n=>n!==except);return pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))]}
function validAction(a){return a&&Number.isInteger(a.n)&&a.n>=0&&a.n<300&&['host','guest'].includes(a.actor)&&((a.kind==='question'&&isQuestion(a.value))||(a.kind==='guess'&&isPerson(a.value)))}
function matching(a,b){return !!(a&&b&&a.n===b.n&&a.actor===b.actor&&a.kind===b.kind&&a.value===b.value)}
return Object.freeze({eyeColors,people:Object.freeze(people),questions:Object.freeze(questions),all,isPerson,isQuestion,available,answer,filter,choice,randomPerson,validAction,matching});
});
