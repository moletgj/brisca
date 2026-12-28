/* Integration bridge: all GeoParty UI is delegated with data-party-action. */
(()=>{'use strict';
let party=null,screen='',rendered='',qrOpen=false,operation=0,tracking=null;
const h=()=>window.GeoPartyUIHooks,esc=s=>h()?.escape(String(s))||String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const el=id=>document.getElementById(id);
const announce=msg=>{const e=el('party-message');if(e)e.textContent=msg;else if(el('net-status'))el('net-status').textContent=msg};
const config=()=>window.GEO_PARTY_CONFIG?.url;
const opts=()=>({name:(h().globalName||h().playerName)(),validQuestion:h().validQuestion,onUpdate:update,onError:announce});
const btn=(a,t,c='secondary',extra='')=>'<button class="'+c+'" data-party-action="'+a+'" '+extra+'>'+t+'</button>';
function emit(method,...args){try{return parent!==window&&parent.location.origin===location.origin?parent.RemenaTelemetry?.[method]?.(...args):null}catch{return null}}
const statKey='remena-georepte-party-tele-v1';
function attachStats(s){
 if(tracking)return;
 let old=null;try{old=JSON.parse(localStorage.getItem(statKey))}catch{}
 const mode=s.role==='host'?'online-host':'online-guest';
 if(old?.room===s.room&&old.mode===mode&&emit('resume','geo',mode,old.id)){tracking=old;return}
 // A reloaded completed game already recorded must not create another telemetry session.
 if(party?.session.rewardRecorded||party?.session.telemetryFinished)return;
 const id=emit('start','geo',mode);if(!id)return;tracking={id,room:s.room,mode};try{localStorage.setItem(statKey,JSON.stringify(tracking))}catch{}
}
function endStats(finish=false){if(!tracking)return;emit(finish?'finish':'abandon',tracking.id);if(finish){if(party){party.session.telemetryFinished=true;party.keep()}try{localStorage.removeItem(statKey)}catch{}}tracking=null}
function open(){
 close();screen='setup';rendered='';qrOpen=false;
 const enabled=!!config(),notice=enabled?'Curses de 2 a 6 pilots. Mateixes proves, ritme propi.':'El nou servei de 2 a 6 pilots encara no està configurat.';
 h().openHub('Cursa en línia','<div class="duel-art" aria-hidden="true"></div><div class="duel-copy"><h3>Gran Premi amb amics</h3><p>'+notice+'</p></div>'+
 btn('host','🏁 Crea una sala','primary',enabled?'':'disabled')+
 '<div class="join-card"><label for="party-join">Enllaç d’invitació</label><input id="party-join" class="join-input" placeholder="Enganxa l’enllaç" aria-label="Enllaç d’invitació">'+btn('join','👥 Uneix-te a la cursa','secondary',enabled?'':'disabled')+btn('scan','Escaneja QR','secondary')+'</div>'+
 (window.GeoParty.hasSaved()?btn('resume','Recupera la partida','help',enabled?'':'disabled'):'')+
 (h().openLegacy?btn('legacy','Duel clàssic 1 contra 1','help'):'')+'<p id="party-message" role="status"></p>','online')
}
async function begin(kind,invite){
 if(!config()){open();announce('El servei encara no està configurat.');return false}
 close();const op=++operation;screen='connecting';rendered='';qrOpen=false;
 h().openHub('Cursa en línia','<div class="duel-art" aria-hidden="true"></div><p id="party-message" role="status">Connectant de manera segura…</p>'+btn('back','‹ Torna'),'lobby');
 try{
  const fresh=await (kind==='create'?window.GeoParty.create(opts()):kind==='join'?window.GeoParty.join({...invite,...opts()}):window.GeoParty.resume(opts()));
  if(op!==operation){fresh.close();return false}
  party=fresh;update(party.snapshot());return true
 }catch(e){if(op===operation){open();announce(e.message||'No s’ha pogut connectar.')}return false}
}
function joinToken(t){
 if(t?.kind==='legacy'){close();h().joinLegacy?.(t);return}
 if(t?.kind==='expired-legacy'){announce('Aquesta invitació és antiga. Demana una partida nova.');return}
 if(t?.kind==='party'){begin('join',t);return}
 announce('Invitació no vàlida. Enganxa l’enllaç o escaneja el QR.')
}
function inviteHash(hash){const inv=window.GeoParty.joinInfo(hash);if(!inv)return false;begin('join',inv);return true}
function resume(){return begin('resume')}
function update(s){
 if(!party)return;
 if(s.phase==='connecting'){announce(s.error||'Connectant de manera segura…');return}
 if(s.phase==='lobby'){lobby(s);return}
 if(!s.questions.length)return;
 if(s.phase==='finished'){
  const first=screen!=='result';if(first){screen='result';el('party-finish-local')?.remove();attachStats(s);endStats(true)}
  if(s.done&&s.ranking.every(x=>x.done))party.recordOnce(()=>h().recordResult?.({room:s.room,mode:'online-party',rank:s.ranking.findIndex(x=>x.slot===s.slot)+1,correct:s.correct,total:s.questions.length,pos:s.pos,completed:true}));
  const key=JSON.stringify(s.ranking.map(x=>[x.slot,x.pos,x.done]));
  if(first||rendered!==key){rendered=key;h().showResult(s)}return
 }
 attachStats(s);
 const key=s.phase+':'+s.round;
 if(screen!=='race'||rendered!==key){screen='race';rendered=key;h().showRace(s)}
 else h().updateRace(s)
 if(s.phase==='waiting'){
  announce('Has acabat! Esperant la resta de pilots…');
  const status=el('net-status');if(status&&!el('party-finish-local'))status.insertAdjacentHTML('afterend',btn('finish-local','Mostra el resultat provisional','secondary','id="party-finish-local"'));
 }else{
  el('party-finish-local')?.remove();
  if(!s.connected)announce('Sense connexió. El teu progrés es guarda.');
  else if(s.error)announce(s.error);else announce('')
 }
}
function lobby(s){
 const key=JSON.stringify([s.connected,s.role,s.slot,s.roster,s.error]);
 if(screen==='lobby'&&rendered===key)return;
 screen='lobby';rendered=key;
 const count=s.roster.filter(x=>x.online).length,own=s.role==='host';
 const pilots=Array.from({length:6},(_,i)=>s.roster.find(p=>p.slot===i)||null).map((p,i)=>'<div class="garage-bay"><span class="pilot pilot-'+(i%5)+(p&&p.online?'':' waiting')+'"></span><strong>'+esc(p?.name||'Lliure')+'</strong><span class="'+(p?.online?'ready-badge':'')+'">'+(p?.slot===s.slot?'Tu':p?.online?'✓ A punt!':p?'Desconnectat':'Esperant…')+'</span></div>').join('');
 const invite=party.inviteURL(location.href,new URL(location.href).searchParams.get('v'));
 const oldInvite=el('party-invite'),countEl=el('party-count'),oldGarage=document.querySelector('.party-garage');
 if(oldGarage&&countEl&&(!own||oldInvite?.value===invite)){
  countEl.textContent=count+' / 6 pilots connectats';oldGarage.innerHTML=pilots;
  const start=document.querySelector('[data-party-action=start]');if(start)start.disabled=count<2||!s.connected;
  announce(s.error||(s.connected?(count<2?'Sala preparada! Esperant pilots…':'Connexió segura'):'Reconnectant…'));
  if(own&&!el('party-qr')?.querySelector('img'))showQR();
  return
 }
 h().openHub('Graella de sortida','<div class="sub-plaque" id="party-count">'+count+' / 6 pilots connectats</div><div class="garage party-garage">'+pilots+'</div>'+
 '<p class="lobby-status" id="party-message" role="status">'+esc(s.error||(s.connected?'Connexió segura':'Reconnectant…'))+'</p>'+
 (own?btn('start','🏁 Comença la cursa','primary',count<2||!s.connected?'disabled':'')+'<div class="invite-card"><h3>Comparteix la invitació</h3><input id="party-invite" class="join-input" readonly value="'+esc(invite)+'" aria-label="Enllaç d’invitació"><div class="invite-actions">'+btn('copy','Copia enllaç')+btn('qr','Mostra QR')+'</div><div id="party-qr"></div></div>':'<p class="tip">El creador iniciarà la cursa quan tothom estigui a punt.</p>')+
 btn('leave','‹ Surt de la sala')+'<p class="tip">Cadascú respon al seu ritme. Les posicions s’actualitzen en directe.</p>','lobby');
 if(own)showQR()
}
function showQR(){if(el('party-qr')?.querySelector('img'))return;try{const q=qrcode(0,'M');q.addData(el('party-invite').value);q.make();el('party-qr').innerHTML=q.createImgTag(5,20);el('party-qr').querySelector('img')?.setAttribute('alt','Codi QR privat de la partida');qrOpen=true}catch{announce('QR no disponible. Copia l’enllaç.')} }
function close(){window.GeoInviteScan?.close();operation++;el('party-finish-local')?.remove();endStats(false);if(party){party.close();party=null}screen='';rendered=''}
function leave(){operation++;endStats(false);if(party){party.leave();party=null}screen='';open()}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-party-action]');if(!b||b.disabled)return;e.preventDefault();e.stopPropagation();
 switch(b.dataset.partyAction){
 case'host':begin('create');break;
 case'join':joinToken(window.GeoInviteScan?.parse(el('party-join')?.value));break;case'scan':window.GeoInviteScan?.open(joinToken);break
 case'resume':resume();break;
 case'back':open();break;
 case'leave':leave();break;
 case'start':if(!party?.start(h().plan()))announce('Calen almenys dos pilots i una connexió activa.');break;
 case'copy':{const i=el('party-invite');if(navigator.clipboard)navigator.clipboard.writeText(i.value).then(()=>announce('Enllaç copiat!')).catch(()=>{i.select();announce('Copia l’enllaç.')});else i.select();break}
 case'qr':showQR();break;
 case'legacy':close();h().openLegacy?.();break;
 case'finish-local':party?.finishLocally();break;
 }
});
window.addEventListener('pagehide',close);
window.GeoPartyUI={open,resume,inviteHash,close,active:()=>!!party&&!party.closed,answer:id=>party?.answer(id)||false,pause:()=>null,finishLocally:()=>party?.finishLocally()||false,hasSaved:()=>window.GeoParty.hasSaved(),snapshot:()=>party?.snapshot()||null};
})();
