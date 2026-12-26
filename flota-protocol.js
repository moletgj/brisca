(function(root,factory){const E=typeof module==='object'?require('./flota-engine'):root.Flota;const p=factory(E);if(typeof module==='object')module.exports=p;else root.FlotaProtocol=p})(globalThis,function(E){
'use strict';
const key=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const salt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async(round,role,n,id,s)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(['flota-v1',round,role,n,id,s].join(':')))),b=>b.toString(16).padStart(2,'0')).join('');
async function commit(round,role,fleet){if(!key(round)||!['host','guest'].includes(role)||!E.valid(fleet))throw Error('Flota no vàlida');const salts=fleet.map(salt),hashes=await Promise.all(fleet.map((v,n)=>hash(round,role,n,v,salts[n])));return {fleet:fleet.slice(),salts,hashes}}
function packCommit(c){return [0,25,50,75].map(start=>({type:'commit',start,hashes:c.hashes.slice(start,start+25)}))}
function packReveal(c){return [0,25,50,75].map(start=>({type:'reveal',start,cells:c.fleet.slice(start,start+25),salts:c.salts.slice(start,start+25)}))}
function chunkStart(n){return [0,25,50,75].includes(n)}
function acceptCommit(dst,msg){if(!chunkStart(msg.start)||!Array.isArray(msg.hashes)||msg.hashes.length!==25||!msg.hashes.every(digest))return false;for(let i=0;i<25;i++){const n=msg.start+i;if(dst[n]!==undefined&&dst[n]!==msg.hashes[i])return false}msg.hashes.forEach((v,i)=>dst[msg.start+i]=v);return true;}
const complete=arr=>Array.from({length:100},(_,i)=>arr[i]).every(x=>x!==undefined);
async function verify(round,role,n,id,s,hashes){return E.cell(n)&&Number.isInteger(id)&&id>=0&&id<=5&&key(s)&&digest(hashes[n])&&await hash(round,role,n,id,s)===hashes[n]}
async function acceptReveal(round,role,dst,hashes,msg){if(!chunkStart(msg.start)||!Array.isArray(msg.cells)||!Array.isArray(msg.salts)||msg.cells.length!==25||msg.salts.length!==25)return false;
const valid=await Promise.all(msg.cells.map((id,i)=>verify(round,role,msg.start+i,id,msg.salts[i],hashes)));if(!valid.every(Boolean))return false;
msg.cells.forEach((id,i)=>dst[msg.start+i]=id);return true}
return{key,digest,salt,commit,packCommit,packReveal,acceptCommit,complete,verify,acceptReveal};
});
