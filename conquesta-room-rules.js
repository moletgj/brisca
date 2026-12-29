(function(root,factory){if(typeof module==='object')module.exports=factory(require('./conquesta-engine.js'));else root.ConquestaRoomRules=factory(root.Conquesta)})(globalThis,function(E){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safeAlias=x=>typeof x==='string'&&x.trim().length>0&&x.length<=32;
const playerColors=['Blau','Taronja','Verd','Lila','Roig','Turquesa'];
function create(peers,capacity,mapId,epoch,rng=Math.random){
 if(!integer(capacity,2,6)||!integer(epoch,0,1e9)||!Array.isArray(peers)||peers.length<2||peers.length>capacity)throw Error('Configuració de sala no vàlida');
 const p=[...peers].sort((a,b)=>a.slot-b.slot);
 if(p[0].slot!==0||new Set(p.map(x=>x.slot)).size!==p.length||p.some(x=>!integer(x.slot,0,capacity-1)||!safeAlias(x.alias)||!x.online))throw Error('Cal que els jugadors estiguin connectats');
 const s=E.create(capacity,p.length,rng,mapId);
 s.roomPlayers=p.map(x=>({slot:x.slot,alias:x.alias.trim()}));
 while(s.roomPlayers.length<capacity)s.roomPlayers.push({slot:-1,alias:playerColors[s.roomPlayers.length]+' · IA'});
 s.roomEpoch=epoch;s.roomRevision=0;
 return s;
}
function valid(s,epoch,capacity){
 if(!E.valid(s)||s.version!==3||s.n!==capacity||s.humans<2||s.roomEpoch!==epoch||!integer(s.roomRevision,0,1e9)||!Array.isArray(s.roomPlayers)||s.roomPlayers.length!==s.n||s.roomPlayers[0]?.slot!==0)return false;
 const slots=s.roomPlayers.slice(0,s.humans).map(x=>x?.slot);
 if(new Set(slots).size!==slots.length||slots.some(x=>!integer(x,0,capacity-1))||s.roomPlayers.slice(s.humans).some(x=>x?.slot!==-1)||s.roomPlayers.some(x=>!safeAlias(x?.alias)))return false;
 if(s.winner!==null&&!integer(s.winner,0,s.n-1))return false;
 if((s.phase==='won')!==(s.winner!==null)||s.board.some(x=>x.units>100000)||s.pool>100000||!integer(s.round,1,1e9)||!Array.isArray(s.history)||s.history.length>40)return false;
 const idx=x=>integer(x,0,s.board.length-1);
 const die=x=>integer(x,1,6);
 const result=x=>!x||idx(x.a)&&idx(x.b)&&Array.isArray(x.ad)&&x.ad.length>=1&&x.ad.length<=3&&x.ad.every(die)&&Array.isArray(x.dd)&&x.dd.length>=1&&x.dd.length<=2&&x.dd.every(die)&&integer(x.al,0,2)&&integer(x.dl,0,2)&&typeof x.taken==='boolean';
 if(!result(s.last)||!s.history.every(x=>x&&result(x)&&integer(x.turn,0,s.n-1)&&integer(x.round,1,1e9)))return false;
 if(s.pendingBattle){
 const p=s.pendingBattle;if(!idx(p.from)||!idx(p.to)||p.turn!==s.turn||!integer(p.committed,1,100000)||!integer(p.left,0,p.committed)||!integer(p.lossA,0,p.committed)||p.left!==p.committed-p.lossA||!integer(p.lossD,0,100000)||!integer(p.number,1,100000)||!s.last||s.last.a!==p.from||s.last.b!==p.to||s.turn>=s.humans||!['attack','won'].includes(s.phase))return false;
 }
 if(s.pendingOccupation){
 const p=s.pendingOccupation;
 if(s.pendingBattle||!idx(p.from)||!idx(p.to)||s.turn>=s.humans||!s.last?.taken||s.last.a!==p.from||s.last.b!==p.to||s.board[p.from].owner!==s.turn||s.board[p.to].owner!==s.turn||p.min!==s.board[p.to].units||!['attack','won'].includes(s.phase))return false;
 }
 return true;
}
function repeat(s){let p=s.pendingBattle;return !!(p&&s.last&&!s.last.taken&&p.left>0&&E.legalAttack(s,p.from,p.to));}
function roll(s,p,rng){
 const f=E.attack(s,p.from,p.to,rng,Math.min(p.left,s.board[p.from].units-1));
 if(!f)return false;
 p.number++;p.lossA+=f.al;p.lossD+=f.dl;p.left-=f.al;s.pendingBattle=p;
 return true;
}
function action(s,slot,request,rng=Math.random){
 if(!s||!request||typeof request!=='object'||s.roomRevision!==request.rev||s.roomEpoch!==request.epoch||s.turn>=s.humans||s.roomPlayers[s.turn]?.slot!==slot)return null;
 const n=clone(s),d=request.data||{},i=x=>integer(x,0,n.board.length-1),positive=x=>integer(x,1,100000);let ok=false;
 if(n.pendingBattle){
 if(request.type==='reroll'&&repeat(n))ok=roll(n,n.pendingBattle,rng);
 else if(request.type==='dismissBattle'){
 const p=n.pendingBattle;delete n.pendingBattle;
 if(n.last?.taken)n.pendingOccupation={from:p.from,to:p.to,min:n.board[p.to].units};
 ok=true;
 }
 }else if(n.pendingOccupation){
 const p=n.pendingOccupation,x=n.board[p.from],y=n.board[p.to],total=x.units+y.units;
 if(request.type==='occupy'&&integer(d.num,p.min,total-1)){y.units=d.num;x.units=total-d.num;delete n.pendingOccupation;ok=true;}
 }else if(n.winner===null){
 switch(request.type){
 case 'deploy':if(i(d.at)&&positive(d.num))ok=E.deploy(n,d.at,d.num);break;
 case 'beginMove':ok=E.beginMove(n);break;
 case 'move':if(i(d.from)&&i(d.to)&&positive(d.num))ok=E.move(n,d.from,d.to,d.num);break;
 case 'end':if(['attack','move','end'].includes(n.phase))ok=E.end(n);break;
 case 'attack':if(i(d.from)&&i(d.to)&&positive(d.num)&&E.legalAttack(n,d.from,d.to)&&d.num<n.board[d.from].units)
 ok=roll(n,{from:d.from,to:d.to,turn:n.turn,committed:d.num,left:d.num,lossA:0,lossD:0,number:0},rng);break;
 }
 }
 if(!ok)return null;
 n.roomRevision++;
 return valid(n,n.roomEpoch,n.n)?n:null;
}
function ai(s,rng=Math.random){
 if(!s||s.winner!==null||s.pendingBattle||s.pendingOccupation||s.turn<s.humans)return null;
 const n=clone(s);if(!E.ai(n,rng))return null;n.roomRevision++;
 return valid(n,n.roomEpoch,n.n)?n:null;
}
return{create,valid,action,ai,repeat,clone};
});
