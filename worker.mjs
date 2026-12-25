/* Ephemeral, encrypted two-player relay. Game state stays on host device. */
const TTL=2*60*60*1000, HASH=/^[0-9a-f]{64}$/, ROOM=/^[0-9a-f]{32}$/;
const reply=(body,status=200)=>new Response(body,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});
export default {
 async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==='/health')return reply('Brisca relay v1');
  const match=/^\/room\/([0-9a-f]{32})$/.exec(u.pathname);
  if(!match||!ROOM.test(match[1]))return reply('Not found',404);
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return reply('WebSocket required',426);
  const allow=(env.ALLOWED_ORIGINS||'https://moletgj.github.io').split(',').map(s=>s.trim());
  if(!allow.includes(req.headers.get('Origin')))return reply('Origin not allowed',403);
  return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(req);
 }
};
export class GameRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env}
 safeSend(ws,m){try{ws.send(JSON.stringify(m))}catch{}}
 sockets(){return this.ctx.getWebSockets()}
 active(role){return this.sockets().find(s=>s.readyState===1&&s.deserializeAttachment()?.role===role)}
 opposite(role){return role==='host'?'guest':'host'}
 async fetch(req){
  if(this.sockets().filter(s=>s.readyState===1).length>=4)return reply('Sala ocupada',429);
  const [client,server]=Object.values(new WebSocketPair());
  this.ctx.acceptWebSocket(server);
  server.serializeAttachment({role:'pending',count:0,since:Date.now()});
  return new Response(null,{status:101,webSocket:client})
 }
 error(ws,code,close=false){this.safeSend(ws,{t:'error',code});if(close){try{ws.close(1008,code)}catch{}}}
 async webSocketMessage(ws,data){
  if(typeof data!=='string'||data.length>180000){this.error(ws,'message-size',true);return}
  let m;try{m=JSON.parse(data)}catch{this.error(ws,'invalid-message',true);return}
  let a=ws.deserializeAttachment();if(!a){this.error(ws,'invalid-session',true);return}
  const now=Date.now();if(now-a.since>60000){a.since=now;a.count=0}a.count++;
  if(a.count>160){this.error(ws,'rate-limit',true);return}
  ws.serializeAttachment(a);
  if(a.role==='pending'){
   if(m.t!=='register'||!['host','guest'].includes(m.role)){this.error(ws,'invalid-register',true);return}
   let meta=await this.ctx.storage.get('meta');
   if(meta&&meta.until<now){this.error(ws,'expired',true);return}
   if(m.role==='host'){
    if(!HASH.test(m.hostProof)||!HASH.test(m.guestProof)){this.error(ws,'invalid-proof',true);return}
    if(!meta){meta={hostProof:m.hostProof,guestProof:m.guestProof,until:now+TTL};await this.ctx.storage.put('meta',meta);await this.ctx.storage.setAlarm(meta.until)}
    if(meta.hostProof!==m.hostProof||meta.guestProof!==m.guestProof){this.error(ws,'forbidden',true);return}
   }else if(!meta||meta.guestProof!==m.guestProof){this.error(ws,'not-found',true);return}
   if(this.active(m.role)){this.error(ws,'occupied',true);return}
   a.role=m.role;ws.serializeAttachment(a);
   const other=this.active(this.opposite(a.role));
   this.safeSend(ws,{t:'ready',peer:!!other});
   if(other)this.safeSend(other,{t:'peer-online'});
   return;
  }
  if(m.t==='ping'){this.safeSend(ws,{t:'pong'});return}
  if(m.t!=='data'||typeof m.iv!=='string'||!/^[A-Za-z0-9_-]{16}$/.test(m.iv)||typeof m.payload!=='string'||!/^[A-Za-z0-9_-]{22,175000}$/.test(m.payload)){this.error(ws,'invalid-message');return}
  const other=this.active(this.opposite(a.role));
  if(!other){this.safeSend(ws,{t:'peer-offline'});return}
  this.safeSend(other,{t:'data',iv:m.iv,payload:m.payload});
 }
 async webSocketClose(ws){const a=ws.deserializeAttachment();if(a&&['host','guest'].includes(a.role)){const other=this.active(this.opposite(a.role));if(other)this.safeSend(other,{t:'peer-offline'})}try{ws.close(1000,'closed')}catch{}}
 async webSocketError(ws){await this.webSocketClose(ws)}
 async alarm(){for(const ws of this.sockets()){this.safeSend(ws,{t:'error',code:'expired'});try{ws.close(1000,'expired')}catch{}}await this.ctx.storage.deleteAll()}
}
