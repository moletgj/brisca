/* Remena! Cloud account save schema v1. Shared by browser and private Worker.
   Never store raw localStorage, telemetry identifiers, network session data or recordings. */
(function(root){
'use strict';
const invalid=()=>{throw Error('MODEL_INVALID')},plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const obj=x=>plain(x)?x:invalid();
const i=(x,min=0,max=1e8)=>Number.isInteger(x)&&x>=min&&x<=max?x:invalid();
const b=x=>typeof x==='boolean'?x:invalid();
const s=(x,max=40)=>typeof x==='string'&&Array.from(x).length<=max&&!/[<>&\u0000-\u001f\u007f]/u.test(x)?x:invalid();
const en=(x,values)=>values.includes(x)?x:invalid();
const arr=(x,max,f,min=0)=>Array.isArray(x)&&x.length>=min&&x.length<=max?x.map(v=>f(v)):invalid();
const nullable=(x,f)=>x===null?null:f(x);
const fields=(x,shape)=>{obj(x);return Object.fromEntries(Object.entries(shape).map(([k,f])=>[k,f(x[k])]))};
const option=(x,def,f)=>x===undefined?def:f(x);
const map=(x,max,pattern,f)=>{obj(x);const es=Object.entries(x);if(es.length>max||es.some(([k])=>!pattern.test(k)||['__proto__','constructor','prototype'].includes(k)))invalid();return Object.fromEntries(es.map(([k,v])=>[k,f(v,k)]))};
const pair=(x,f=i)=>arr(x,2,f,2);
const stamp=x=>i(x,0,4102444800000);
const suit=x=>en(x,['oros','copes','espases','bastos']);
const card=x=>fields(x,{s:suit,n:v=>i(v,1,12)});
const trick=(x,n)=>arr(x,n,t=>fields(t,{p:v=>i(v,0,n-1),card}));
const cards=(x,max)=>arr(x,max,card);
const historyBrisca=x=>fields(x,{round:i,trump:suit,total:v=>pair(v),counts:v=>pair(v),wins:v=>pair(v),winner:v=>nullable(v,n=>i(n,-1,1))});
function brisca(x){
 obj(x);const n=en(x.players,[2,4]);const out=fields(x,{version:v=>en(v,[1]),players:v=>en(v,[n]),target:v=>en(v,[1,3,5]),allowSwap:b,wins:pair,round:i,dealer:v=>i(v,0,n-1),phase:v=>en(v,['play','trickEnd','handEnd','gameEnd']),hands:v=>arr(v,n,h=>cards(h,3),n),face:v=>nullable(v,card),stock:v=>cards(v,40),trump:suit,turn:v=>i(v,0,n-1),trick:v=>trick(v,n),lastTrick:v=>trick(v,n),trickNo:i,totals:pair,counts:pair,captured:v=>pair(v,h=>cards(h,40)),history:v=>arr(v,200,historyBrisca),handResult:v=>nullable(v,h=>({...historyBrisca(h),captured:pair(h.captured,z=>cards(z,40))})),swapped:b});return out;
}
const trumpB=x=>en(x,['oros','copes','espases','bastos','botifarra']);
function botiResult(x){return fields(x,{total:pair,earned:pair,counts:pair,mult:v=>en(v,[1,2,4,8,16])})}
function botifarra(x){
 obj(x);return fields(x,{version:v=>en(v,[2]),variant:v=>en(v,['oriental','occidental','oriental-carrega']),santBotifarra:b,scores:pair,history:v=>arr(v,200,h=>({...botiResult(h),round:i(h.round),trump:trumpB(h.trump),scores:pair(h.scores)})),historyStart:pair,round:i,dealer:v=>i(v,0,3),phase:v=>en(v,['declare','double','play','trickEnd','handEnd','gameEnd']),hands:v=>arr(v,4,h=>cards(h,12),4),trick:v=>trick(v,4),lastTrick:v=>trick(v,4),trickNo:i,totals:pair,counts:pair,trump:v=>nullable(v,trumpB),bidder:v=>i(v,0,3),mult:v=>en(v,[1,2,4,8,16]),doubles:v=>i(v,0,4),turn:v=>i(v,0,3),queue:v=>arr(v,4,n=>i(n,0,3)),callLog:v=>arr(v,50,h=>fields(h,{p:n=>i(n,0,3),label:n=>s(n,32)})),handResult:v=>nullable(v,botiResult)});
}
function farkle(x){
 obj(x);const n=i(x.n,2,6);const die=v=>i(v,1,6);
 const out=fields(x,{version:v=>en(v,[1]),n:v=>en(v,[n]),humans:v=>en(v,[1,n]),target:v=>en(v,[5000,10000]),level:v=>en(v,['easy','normal','hard']),players:v=>arr(v,n,(p,index)=>({name:index===0?'Tu':'Rival',total:i(obj(p).total)}),n),turn:v=>i(v,0,n-1),round:i,phase:v=>en(v,['ready','select','farkle','won']),dice:v=>arr(v,6,die),remaining:v=>i(v,1,6),held:v=>arr(v,6,die),points:i,winner:v=>nullable(v,n2=>i(n2,0,n-1)),history:v=>arr(v,100,h=>fields(h,{turn:z=>i(z,0,n-1),round:i,kind:z=>en(z,['bank','farkle']),points:i,lost:i,total:i})),hot:i,last:v=>nullable(v,h=>{obj(h);let kind=en(h.kind,['farkle','keep','hot']);return kind==='farkle'?{kind,lost:i(h.lost)}:{kind,points:i(h.points)}})});
 out.players=out.players.map((p,j)=>({...p,name:out.humans===1?(j?'Rival '+j:'Tu'):'Jugador '+(j+1)}));out.turnRolls=option(x.turnRolls,[],v=>arr(v,3,r=>({number:i(obj(r).number),values:arr(r.values,6,die),points:i(r.points),hot:r.hot===true,recovered:r.recovered===true})));out.rollCount=option(x.rollCount,0,i);return out;
}
function conquesta(x){
 obj(x);let n=i(x.n,2,4);let version=en(x.version,[1,2,3]);let out=fields(x,{version:v=>en(v,[version]),n:v=>en(v,[n]),humans:v=>i(v,1,n),board:v=>arr(v,64,r=>fields(r,{owner:z=>i(z,0,n-1),units:z=>i(z,1,10000)}),1),turn:v=>i(v,0,n-1),round:i,phase:v=>en(v,['reinforce','attack','move','end','won']),pool:i,winner:v=>nullable(v,z=>i(z,0,n-1)),last:v=>nullable(v,h=>battle(h)),history:v=>arr(v,40,h=>({...battle(h),turn:i(h.turn,0,n-1),round:i(h.round)}))});
 function battle(h){return fields(h,{a:v=>i(v,0,63),b:v=>i(v,0,63),ad:v=>arr(v,3,d=>i(d,1,6),1),dd:v=>arr(v,2,d=>i(d,1,6),1),al:v=>i(v,0,3),dl:v=>i(v,0,2),taken:b})}
 if(out.board.length!==(version===3?42:24))invalid();if(out.last&&(out.last.a>=out.board.length||out.last.b>=out.board.length))invalid();if(version===3)out.mapId=en(x.mapId,['classic','terra','estels']);if(x.pendingBattle!==undefined)out.pendingBattle=fields(x.pendingBattle,{from:v=>i(v,0,63),to:v=>i(v,0,63),turn:v=>i(v,0,n-1),committed:i,left:i,lossA:i,lossD:i,number:i});return out;
}
const person=x=>i(x,0,15);
function qa(x){return fields(x,{n:v=>i(v,0,299),actor:v=>en(v,['host','guest']),kind:v=>en(v,['question','guess']),value:v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(v)?v:person(v)})}
function qui(x){
 obj(x);let out=fields(x,{version:v=>en(v,[1]),mode:v=>en(v,['solo']),role:v=>en(v,['host']),own:v=>nullable(v,person),started:b,turn:v=>en(v,['host','guest']),n:v=>i(v,0,299),log:v=>arr(v,299,h=>fields(h,{a:qa,result:b})),discard:v=>arr(v,16,person),pending:v=>nullable(v,qa),finished:b,won:v=>nullable(v,b),enemyReveal:v=>nullable(v,person),rev:i,aiSecret:person});out.rules=option(x.rules,1,v=>i(v,1,3));out.session=null;if(out.n!==out.log.length||out.log.some((h,j)=>h.a.n!==j||h.a.kind==='question'&&!['eyeblue','eyegreen','eyebrown','glasses','hat','earrings','moustache','beard','long','red','brown','black','grey','blonde','bald','band','updo','sportcap','woman','man','darkhair'].includes(h.a.value)||h.a.kind==='guess'&&!Number.isInteger(h.a.value))||out.started&&out.own===null||out.pending!==null)invalid();return out;
}
const levelkey=/^l(?:[0-9]|1[0-9]|2[0-3])$/,datekey=/^20\d\d-(?:0[1-9]|1[0-2])-[0-3]\d$/,runkey=/^(?:l(?:[0-9]|1[0-9]|2[0-3])|d20\d\d-(?:0[1-9]|1[0-2])-[0-3]\d|f[a-zA-Z0-9_-]{1,80})$/;
const theme=x=>en(x,['sand','lagoon','coral','forest']);
function sudoku(x){
 obj(x);const marks=(v)=>fields(v,{stars:n=>i(n,1,3)});
 const out=fields(x,{levels:v=>map(v,24,levelkey,marks),days:v=>map(v,366,datekey,marks),runs:v=>map(v,40,runkey,(r,key)=>{obj(r);const values=arr(r.values,81,d=>i(d,0,9),16),n=Math.sqrt(values.length);en(n,[4,6,9]);if(values.some(z=>z>n))invalid();const t={values,moves:arr(r.moves,300,m=>{if(!Array.isArray(m)||m.length!==2)invalid();return[i(m[0],0,n*n-1),i(m[1],0,n)]}),hints:i(r.hints,0,10000),sel:i(r.sel,-1,n*n-1),updated:stamp(r.updated),done:b(r.done)};if(r.lastHint===null)t.lastHint=null;else if(r.lastHint&&typeof r.lastHint==='object'&&typeof r.lastHint.board==='string'&&/^[0-9]+$/.test(r.lastHint.board)&&r.lastHint.board.length===values.length){t.lastHint=fields(r.lastHint,{board:v=>s(v,81),sel:v=>i(v,-1,n*n-1),notice:v=>s(v,240),hint:v=>nullable(v,h=>fields(h,{kind:z=>en(z,['reveal']),i:z=>i(z,0,n*n-1)}))})}if(key.startsWith('f')){t.n=en(r.n,[n]);t.d=i(r.d,0,2)}return t}),recent:v=>nullable(v,z=>runkey.test(z)?z:invalid()),theme,palettes:v=>arr(v,4,theme,1),spent:i});return out;
}
function geo(x){
 obj(x);const out=fields(x,{seals:v=>map(v,260,/^[A-Z]{2}$/,b),races:i,wins:i,division:v=>i(v,1,5),season:i,points:v=>arr(v,5,i,5),history:v=>arr(v,7,n=>i(n,1,5)),mistakes:v=>map(v,300,/^[A-Z]{2}$/,z=>i(z))});
 if(x.schema!==undefined)out.schema=en(x.schema,[1,2]);
 if(x.trophies)out.trophies=fields(x.trophies,{cups:i,ascents:i,perfect:i,challengeWins:i});
 if(x.localAlias!==undefined)out.localAlias=s(x.localAlias,20);
 if(x.scoreHistory)out.scoreHistory=arr(x.scoreHistory,100,t=>fields(t,{at:stamp,mode:v=>en(v,['quick','duel','league','passport','cup','online','party']),score:v=>i(v,0,1150),rank:v=>i(v,1,8),correct:v=>i(v,0,10),total:v=>i(v,1,10)}));
 if(x.leagueWorld!==undefined){
  const member=m=>fields(m,{id:z=>typeof z==='string'&&/^(player|ai-(?:[1-9]|1[0-9]|2[0-4]))$/.test(z)?z:invalid(),name:z=>s(z,20),skill:z=>en(z,['player','flag','capital','map','shape','river','mountain','monument','border']),p:z=>typeof z==='number'&&Number.isFinite(z)&&z>=.5&&z<=1?z:invalid(),points:z=>i(z,0,70),wins:z=>i(z,0,7)});
  const divisions=(v,playerDivision)=>{const a=arr(v,5,d=>arr(d,5,member,5),5);const all=a.flat();if(new Set(all.map(m=>m.id)).size!==25||!a[playerDivision-1].some(m=>m.id==='player')||all.some(m=>(m.id==='player')!==(m.skill==='player')))invalid();return a};
  const w=obj(x.leagueWorld);out.leagueWorld={divisions:divisions(w.divisions,out.division),history:arr(w.history,8,h=>{obj(h);const from=i(h.from,1,5),to=i(h.to,1,5);return{season:i(h.season,1,1e8),from,to,rank:i(h.rank,1,5),divisions:divisions(h.divisions,from)}})};
 }
 if(x.trainingRecords!==undefined)out.trainingRecords=map(x.trainingRecords,200,/^(flag|flags|capital|map|shape|river|mountain|monument|border)\|(Europa|Àfrica|Àsia|Amèrica del Nord|Amèrica del Sud|Oceania)?\|[135]$/,t=>fields(t,{best:v=>i(v,0,1150),attempts:i,correct:i,total:i,at:stamp}));if(x.cup!==undefined)out.cup=nullable(x.cup,c=>fields(c,{stage:v=>i(v,0,3),teams:v=>arr(v,8,z=>s(z,32),8),rounds:v=>arr(v,3,l=>arr(l,4,h=>fields(h,{a:z=>s(z,32),b:z=>s(z,32),winner:z=>nullable(z,t=>s(t,32))}))),done:b,won:b}));return out;
}
const deck=x=>en(x,['animals','movies','univers','monuments','retro','terror']);
function memory(x){
 obj(x);const owned=arr(obj(x.inventory).decks,6,deck,1);const out=fields(x,{name:v=>s(v,32),avatar:v=>s(v,8),advLevel:v=>i(v,1,26),leagueRank:v=>en(v,['div1','div2','div3','div4','div5']),matchesPlayed:v=>i(v,0,5),leaguePoints:v=>i(v,0,15),coins:i,completedGames:v=>i(v,0,1000000),bestQuickTime:v=>i(v,0,1000000),bestQuickTimes:v=>fields(v,{small:i,medium:i,large:i}),starterProgress:b,inventory:v=>({decks:owned,activeDeck:en(v.activeDeck,owned)}),unlockedAchievements:v=>arr(v,100,z=>s(z,32)),leagueRivalsData:v=>nullable(v,z=>arr(z,12,r=>fields(r,{name:t=>s(t,32),avatar:t=>s(t,12),rank:t=>typeof t==='string'?s(t,32):i(t,0,10),p:t=>i(t,0,15)})))});return out;
}
const GAMES=Object.freeze({
 geo:{title:'GeoRepte',key:'remena-georepte-v1',sanitize:geo,desc:'Lliga, passaport i trofeus'},
 sudoku:{title:'Sudoku de fruites',key:'remena-sudoku-fruites-v1',sanitize:sudoku,desc:'Nivells i partides de trencaclosques'},
 memory:{title:'Memory Colibrí',key:'mem_users_v5',sanitize:memory,desc:'Només el perfil local seleccionat'},
 brisca:{title:'Brisca',key:'brisca-game-v1',sanitize:brisca,desc:'Partida contra la màquina'},
 botifarra:{title:'Botifarra',key:'botifarra-game-v2',sanitize:botifarra,desc:'Partida contra la màquina'},
 farkle:{title:'Farkle',key:'remena.farkle.v1',sanitize:farkle,desc:'Partida local de daus'},
 qui:{title:'Qui s’amaga?',key:'remena-qui-solo-v1',sanitize:qui,desc:'Partida contra la màquina'},
 conquesta:{title:'Conquesta',key:'remena.conquesta.v3',legacy:'remena.conquesta.v1',sanitize:conquesta,desc:'Partida local de conquestes'}
});
function sanitize(game,value){if(!Object.hasOwn(GAMES,game))invalid();let out=GAMES[game].sanitize(value);if(new TextEncoder().encode(JSON.stringify(out)).length>60000)invalid();return out}
root.RemenaAccountSchema=Object.freeze({GAMES,sanitize,version:1});
})(globalThis);
