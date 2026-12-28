/* Integration bridge: all GeoParty UI is delegated with data-party-action. */
(()=>{'use strict';
let party=null,screen='',rendered='',qrOpen=false,operation=0,tracking=null,chosenBots=0,rematchPending=false;
const defaultConfig=()=>({difficulty:'easy',category:'mixed',region:''});let chosenConfig=defaultConfig(),draftConfig=null;
const h=()=>window.GeoPartyUIHooks,esc=s=>h()?.escape(String(s))||String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const el=id=>document.getElementById(id);
const announce=msg=>{const e=el('party-message');if(e)e.textContent=msg;else if(screen==='result'&&el('party-result-note')){if(msg){el('party-result-note').textContent=msg;rematchPending=false;const b=el('party-rematch-btn');if(b)b.disabled=!party?.snapshot().canRematch}}else if(el('net-status'))el('net-status').textContent=msg};
const config=()=>window.GEO_PARTY_CONFIG?.url;
const opts=()=>({name:(h().globalName||h().playerName)(),validQuestion:h().validQuestion,validPartyPlan:h().validPartyPlan,onUpdate:update,onError:announce});
const btn=(a,t,c='secondary',extra='')=>'<button class="'+c+'" data-party-action="'+a+'" '+extra+'>'+t+'</button>';
function emit(method,...args){try{return parent!==window&&parent.location.origin===location.origin?parent.RemenaTelemetry?.[method]?.(...args):null}catch{return null}}
const statKey='remena-georepte-party-tele-v1';
const raceKey=s=>s.room+':'+String(s.raceId??1);
function attachStats(s){
 const race=raceKey(s);if(tracking?.race===race)return;if(tracking)endStats(false);
 let old=null;try{old=JSON.parse(localStorage.getItem(statKey))}catch{}
 const mode=s.role==='host'?'online-host':'online-guest';
 if((old?.race===race||!old?.race&&old?.room===s.room&&Number(s.raceId??1)===1)&&old.mode===mode&&emit('resume','geo',mode,old.id)){tracking={...old,race};return}
 // A reloaded completed game already recorded must not create another telemetry session.
 if(party?.session.rewardRecorded||party?.session.telemetryFinished)return;
 const id=emit('start','geo',mode);if(!id)return;tracking={id,room:s.room,race,mode};try{localStorage.setItem(statKey,JSON.stringify(tracking))}catch{}
}
function endStats(finish=false){if(!tracking)return;emit(finish?'finish':'abandon',tracking.id);if(finish){if(party){party.session.telemetryFinished=true;party.keep()}try{localStorage.removeItem(statKey)}catch{}}tracking=null}
function open(){
 close();screen='setup';rendered='';qrOpen=false;chosenBots=0;rematchPending=false;
 const enabled=!!config(),notice=enabled?'Curses de 2 a 6 pilots. Mateixes proves, ritme propi.':'El nou servei de 2 a 6 pilots encara no està configurat.';
 h().openHub('Cursa en línia','<div class="duel-art" aria-hidden="true"></div><div class="duel-copy"><h3>Gran Premi amb amics</h3><p>'+notice+'</p></div>'+
 btn('host','🏁 Crea una sala','primary',enabled?'':'disabled')+
 '<div class="join-card"><label for="party-join">Enllaç d’invitació</label><input id="party-join" class="join-input" placeholder="Enganxa l’enllaç" aria-label="Enllaç d’invitació">'+btn('join','👥 Uneix-te a la cursa','secondary',enabled?'':'disabled')+btn('scan','Escaneja QR','secondary')+'</div>'+
 (window.GeoParty.hasSaved()?btn('resume','Recupera la partida','help',enabled?'':'disabled'):'')+
 (h().openLegacy?btn('legacy','Duel clàssic 1 contra 1','help'):'')+'<p id="party-message" role="status"></p>','online')
}
async function begin(kind,invite){
 if(!config()){open();announce('El servei encara no està configurat.');return false}
 close();const op=++operation;screen='connecting';rendered='';qrOpen=false;rematchPending=false;if(kind==='create'||kind==='join'){chosenBots=0;chosenConfig=defaultConfig()}closeSettings();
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
 if(s.phase==='lobby'){rematchPending=false;removeRematch();h().clearCountdown?.();if(s.lobbyConfig&&s.role!=='host')chosenConfig=s.lobbyConfig;else if(s.lobbyConfig&&screen!=='lobby')chosenConfig=s.lobbyConfig;lobby(s);return}
 if(!s.questions.length)return;
 if(s.phase==='countdown'){
  if(Number.isInteger(s.botCount))chosenBots=s.botCount;if(s.raceConfig)chosenConfig=s.raceConfig;
  closeSettings();removeRematch();screen='countdown';rendered=raceKey(s);h().showCountdown?.(s);return
 }
 h().clearCountdown?.();
 if(s.phase==='finished'){
  if(Number.isInteger(s.botCount))chosenBots=s.botCount;
  const first=screen!=='result';if(first){screen='result';el('party-finish-local')?.remove();attachStats(s);endStats(true)}
  if(s.done&&s.ranking.every(x=>x.done))party.recordOnce(()=>h().recordResult?.({room:s.room,raceId:s.raceId,mode:'online-party',rank:s.ranking.findIndex(x=>x.slot===s.slot)+1,correct:s.correct,total:s.questions.length,pos:s.pos,completed:true}));
  const key=JSON.stringify([raceKey(s),s.ranking.map(x=>[x.slot,x.pos,x.done]),s.canRematch,s.connected]);
  if(first||rendered!==key){rendered=key;h().showResult(s)}resultRematch(s);return
 }
 if(Number.isInteger(s.botCount))chosenBots=s.botCount;if(s.raceConfig)chosenConfig=s.raceConfig;removeRematch();attachStats(s);
 const key=raceKey(s)+':'+s.phase+':'+s.round;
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
function removeRematch(){el('party-rematch-panel')?.remove();const b=document.querySelector('#result [data-action=continue]');if(b&&b.dataset.partyLabel){b.textContent=b.dataset.partyLabel;delete b.dataset.partyLabel}}
function resultRematch(s){
 if(!s.capabilities?.rematch){removeRematch();return}
 const host=s.role==='host',allDone=s.ranking.every(x=>x.done),allowed=host&&s.canRematch&&(allDone||s.raceTimedOut)&&s.connected;
 let panel=el('party-rematch-panel');
 if(!panel){panel=document.createElement('div');panel.id='party-rematch-panel';panel.className='party-rematch-panel';el('result-sub')?.insertAdjacentElement('afterend',panel)}
 const key=[host,allDone,allowed,rematchPending,s.connected,s.raceTimedOut,s.allV2].join(':');
 if(panel.dataset.key===key)return;panel.dataset.key=key;
 const note=!s.connected?'Connexió interrompuda. Recuperant la sala…':s.allV2===false?'Tots els pilots han d’actualitzar Remena per fer una revanxa.':!allDone&&!s.raceTimedOut?'Esperant el resultat dels darrers pilots…':host?(allowed?'Mantingues la sala i tria els pilots de la següent cursa.':'Esperant que tots acabin la cursa.'): 'El creador pot iniciar una revanxa amb la mateixa invitació.';
 panel.innerHTML=(host?btn('rematch',rematchPending?'Preparant revanxa…':'🏁 Revanxa','primary','id="party-rematch-btn" '+(allowed&&!rematchPending?'':'disabled')):'<strong class="party-rematch-wait">Revanxa amb els mateixos amics</strong>')+'<p id="party-result-note" role="status">'+esc(note)+'</p>';
 const back=document.querySelector('#result [data-action=continue]');if(back&&!back.dataset.partyLabel){back.dataset.partyLabel=back.textContent;back.textContent='Menú en línia'}
}
const CATLABEL={mixed:'Proves variades',flag:'Banderes',capital:'Capitals',map:'Localització',shape:'Siluetes',river:'Rius',mountain:'Muntanyes',monument:'Monuments',border:'Fronteres'};
const DIFFLABEL={easy:'Fàcil',normal:'Normal',hard:'Difícil'};
const configLabel=c=>c?(CATLABEL[c.category]||'Proves variades')+' · '+(c.region||'Tot el món')+' · '+(DIFFLABEL[c.difficulty]||'Fàcil'):'Proves variades · Tot el món · Fàcil';
const canConfigure=s=>!!(s?.capabilities?.configure&&h()?.raceOptions&&h()?.validPartyPlan);
function settingsView(s,c,own){
 if(!canConfigure(s)){return '<div class="party-config-summary legacy"><strong>Mode clàssic</strong><small>Proves variades. Actualitzeu Remena tots els pilots per triar proves i veure el compte enrere.</small></div>'}
 const o=h().raceOptions(c),n=Number(o?.count)||0,mixed=s.roster.filter(x=>!x.bot&&!x.virtual&&x.online).length>=2&&s.allConfigure===false;
 if(mixed)return '<div class="party-config-summary legacy"><div><strong>Mode clàssic aquesta cursa</strong><small>Proves variades, sense compte enrere. Actualitzeu Remena tots els pilots per activar la configuració.</small></div>'+(own?btn('settings','Configura','secondary','aria-haspopup="dialog"'):'')+'</div>';
 return '<div class="party-config-summary"><span class="geo-sub-icon geo-art-'+(c.category==='mixed'?'wins':c.category)+'" aria-hidden="true"></span><div><strong>'+esc(CATLABEL[c.category]||'Proves variades')+'</strong><small>'+esc(c.region||'Tot el món')+' · '+esc(DIFFLABEL[c.difficulty]||'Fàcil')+(own?' · '+n+' proves':'')+'</small></div>'+(own?btn('settings','Configura','secondary','aria-haspopup="dialog"'):'')+'</div>'
}
function closeSettings(){draftConfig=null;const d=el('geo-party-settings');if(d?.open)d.close()}
function drawSettings(focus){
 const d=el('geo-party-settings');if(!d||!draftConfig)return;
 const o=h().raceOptions(draftConfig);draftConfig=o.config;
 const icon=k=>'<span class="geo-sub-icon geo-art-'+(k==='mixed'?'wins':k)+'" aria-hidden="true"></span>';
 const cats=(o.categories||Object.entries(CATLABEL).map(([value,label])=>({value,label}))).map(v=>'<button type="button" class="training-choice geo-category '+(draftConfig.category===v.value?'chosen':'')+'" data-party-category="'+esc(v.value)+'" aria-pressed="'+(draftConfig.category===v.value)+'">'+icon(v.value)+'<span>'+esc(v.label||CATLABEL[v.value])+'</span></button>').join('');
 const diffs=(o.difficulties||Object.entries(DIFFLABEL).map(([value,label])=>({value,label}))).map(v=>'<button type="button" class="training-choice geo-difficulty '+({easy:'easy',normal:'medium',hard:'hard'})[v.value]+' '+(draftConfig.difficulty===v.value?'chosen':'')+'" data-party-difficulty="'+esc(v.value)+'" aria-pressed="'+(draftConfig.difficulty===v.value)+'">'+icon('helmet')+esc(v.label||DIFFLABEL[v.value])+'</button>').join('');
 const regions=(o.regions||[{value:'',label:'Tot el món'}]).map(v=>'<option value="'+esc(v.value)+'" '+(draftConfig.region===v.value?'selected':'')+'>'+esc(v.label||v.value||'Tot el món')+'</option>').join('');
 el('geo-party-settings-body').innerHTML='<div class="party-settings-label">Tipus de proves</div><div class="party-category-grid">'+cats+'</div><label class="party-settings-label" for="party-config-region">Continent</label><select class="join-input" id="party-config-region">'+regions+'</select><div class="party-settings-label">Dificultat</div><div class="party-difficulty-grid">'+diffs+'</div><p class="party-settings-count '+(o.available?'':'not-enough')+'" role="status">'+(o.available?'✓ '+o.count+' proves disponibles · 10 per cursa':'Només '+o.count+' proves. Calen almenys 10 diferents.')+'</p><div class="party-settings-actions">'+btn('apply-settings','Aplica','primary',o.available?'':'disabled')+btn('cancel-settings','Cancel·la')+'</div>';
 if(focus)d.querySelector(focus)?.focus()
}
function openSettings(){
 const s=party?.snapshot();if(s?.phase!=='lobby'||s.role!=='host'||!canConfigure(s))return;
 draftConfig={...chosenConfig};drawSettings();const d=el('geo-party-settings');if(!d.open)d.showModal()
}
async function applySettings(){
 const s=party?.snapshot();if(!draftConfig||!s||!canConfigure(s))return;const o=h().raceOptions(draftConfig);
 if(!o.available)return;const next={...o.config};
 const ok=await Promise.resolve(party.configure?.(next));if(ok===false){announce('No s’ha pogut desar la configuració. Torna-ho a provar.');return}
 chosenConfig=next;closeSettings();lobby(party.snapshot(),true)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-party-category],[data-party-difficulty]');if(!b||!draftConfig)return;
 if(b.dataset.partyCategory){draftConfig.category=b.dataset.partyCategory;drawSettings('[data-party-category="'+draftConfig.category+'"]')}
 if(b.dataset.partyDifficulty){draftConfig.difficulty=b.dataset.partyDifficulty;drawSettings('[data-party-difficulty="'+draftConfig.difficulty+'"]')}
});
document.addEventListener('change',e=>{if(e.target.id==='party-config-region'&&draftConfig){draftConfig.region=e.target.value;drawSettings('#party-config-region')}});
el('geo-party-settings')?.addEventListener('close',()=>{draftConfig=null});
function lobby(s,force=false){
 const own=s.role==='host',humans=s.roster.filter(x=>!x.bot&&!x.virtual),count=humans.filter(x=>x.online).length;
 const cfg=canConfigure(s)?h().raceOptions(own?chosenConfig:(s.lobbyConfig||defaultConfig())):null;if(own&&cfg)chosenConfig=cfg.config;
 const configSummary=settingsView(s,cfg?.config||defaultConfig(),own);
 const maxBots=s.capabilities?.bots?Math.max(0,Math.min(4,6-humans.length,Number.isInteger(s.maxBots)?s.maxBots:4)):0;chosenBots=Math.max(0,Math.min(maxBots,chosenBots));
 const key=JSON.stringify([s.connected,s.role,s.slot,s.raceId,s.capabilities,s.canStart,s.maxBots,s.allV2,s.allBots,s.allConfigure,s.lobbyConfig,chosenConfig,humans,s.error,chosenBots]);
 if(!force&&screen==='lobby'&&rendered===key)return;
 screen='lobby';rendered=key;
 let free=0;const pilots=Array.from({length:6},(_,i)=>humans.find(p=>p.slot===i)||null).map((p,i)=>{
  const bot=!p&&own&&free++<chosenBots;
  return '<div class="garage-bay'+(bot?' bot-preview':'')+'"><span class="pilot pilot-'+(i%5)+(p&&p.online||bot?'':' waiting')+'"></span><strong>'+esc(p?.name||(bot?'IA '+free:'Lliure'))+'</strong><span class="'+(p?.online?'ready-badge':bot?'bot-badge':'')+'">'+(p?.slot===s.slot?'Tu':p?.online?'✓ A punt!':p?'Desconnectat':bot?'IA':'Esperant…')+'</span></div>'
 }).join('');
 const invite=party.inviteURL(location.href,new URL(location.href).searchParams.get('v'));
 const startable=(s.canStart===undefined?count>=2:s.canStart)&&s.connected&&count>=2&&(!s.allConfigure||!cfg||cfg.available);
 const botControls=own&&s.capabilities?.bots?'<section class="party-bot-control"><div><strong>Rivals virtuals</strong><small>'+(count<2?'Calen dos pilots humans':s.allBots===false?'Actualitzeu Remena per afegir IA':'Fins a 6 pilots en total')+'</small></div><div class="party-stepper">'+btn('bot-minus','−','secondary','aria-label="Treu un pilot IA" '+(chosenBots<=0?'disabled':''))+'<output id="party-bot-count">'+chosenBots+'</output>'+btn('bot-plus','+','secondary','aria-label="Afegeix un pilot IA" '+(chosenBots>=maxBots?'disabled':''))+'</div></section>':'';
 const label=count+' / 6 pilots connectats';
 const oldInvite=el('party-invite'),countEl=el('party-count'),oldGarage=document.querySelector('.party-garage');
 const status=s.error||(s.connected?(count<2?'Sala preparada! Esperant pilots…':'Connexió segura'):'Reconnectant…');
 if(document.body.dataset.screen==='hub'&&el('hub')?.dataset.scene==='lobby'&&oldGarage&&countEl&&(!own||oldInvite?.value===invite)){
  countEl.textContent=label;oldGarage.innerHTML=pilots;
  const start=document.querySelector('[data-party-action=start]');if(start)start.disabled=!startable;
  const configControl=el('party-config-controls');if(configControl&&configControl.innerHTML!==configSummary)configControl.innerHTML=configSummary;if(!canConfigure(s)&&el('geo-party-settings')?.open)closeSettings();
  const control=el('party-bot-controls');if(control){if(!control.querySelector('.party-bot-control')||force||control.querySelector('#party-bot-count')?.textContent!==String(chosenBots)||control.dataset.max!==String(maxBots)){control.innerHTML=botControls;control.dataset.max=String(maxBots)}}
  announce(status);if(own&&!el('party-qr')?.querySelector('img'))showQR();return
 }
 h().openHub('Graella de sortida','<div class="sub-plaque" id="party-count">'+label+'</div><div class="garage party-garage">'+pilots+'</div>'+
 '<p class="lobby-status" id="party-message" role="status">'+esc(status)+'</p>'+
 '<div id="party-config-controls">'+configSummary+'</div>'+
 (own?'<div id="party-bot-controls" data-max="'+maxBots+'">'+botControls+'</div>'+btn('start','🏁 Comença la cursa','primary',startable?'':'disabled')+'<div class="invite-card"><h3>Comparteix la invitació</h3><input id="party-invite" class="join-input" readonly value="'+esc(invite)+'" aria-label="Enllaç d’invitació"><div class="invite-actions">'+btn('copy','Copia enllaç')+btn('qr','Amplia QR','secondary','aria-expanded="false"')+'</div><div id="party-qr"></div></div>':'<p class="tip">El creador iniciarà la cursa quan tothom estigui a punt.</p>')+
 btn('leave','‹ Surt de la sala')+'<p class="tip">Cadascú respon al seu ritme. Les posicions s’actualitzen en directe.</p>','lobby');
 if(own)showQR()
}
function showQR(){if(el('party-qr')?.querySelector('img'))return;try{const q=qrcode(0,'M');q.addData(el('party-invite').value);q.make();el('party-qr').innerHTML=q.createImgTag(5,20);el('party-qr').querySelector('img')?.setAttribute('alt','Codi QR privat de la partida');qrOpen=true}catch{announce('QR no disponible. Copia l’enllaç.')} }
function close(){closeSettings();h()?.clearCountdown?.();removeRematch();rematchPending=false;window.GeoInviteScan?.close();operation++;el('party-finish-local')?.remove();endStats(false);if(party){party.close();party=null}screen='';rendered=''}
function leave(){operation++;endStats(false);if(party){party.leave();party=null}screen='';open()}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-party-action]');if(!b||b.disabled)return;e.preventDefault();e.stopPropagation();
 switch(b.dataset.partyAction){
 case'host':begin('create');break;
 case'join':joinToken(window.GeoInviteScan?.parse(el('party-join')?.value));break;case'scan':window.GeoInviteScan?.open(joinToken);break
 case'resume':resume();break;
 case'back':open();break;
 case'leave':leave();break;
 case'bot-minus':case'bot-plus':{const v=party?.snapshot();if(v?.phase==='lobby'&&v.role==='host'&&v.capabilities?.bots){chosenBots+=b.dataset.partyAction==='bot-plus'?1:-1;lobby(v,true)}break}
 case'settings':openSettings();break;
 case'apply-settings':applySettings();break;case'cancel-settings':closeSettings();break;
 case'start':{const v=party?.snapshot(),configured=canConfigure(v)&&v.allConfigure===true,o=configured?h().raceOptions(chosenConfig):null;
 if(configured&&!o?.available){announce('Tria una configuració amb almenys 10 proves diferents.');break}
 const questions=configured?h().plan(o.config):h().plan();
 if(!Array.isArray(questions)||questions.length!==10||!party?.start(questions,{bots:chosenBots,...(configured?{config:o.config}:{})}))announce('Calen almenys dos pilots connectats i 10 proves disponibles.');break}
 case'rematch':{const v=party?.snapshot();if(v?.canRematch&&v.role==='host'&&v.connected&&(v.ranking.every(x=>x.done)||v.raceTimedOut)&&!rematchPending){rematchPending=true;resultRematch(v);Promise.resolve(party.rematch()).then(ok=>{if(ok===false){rematchPending=false;resultRematch(party.snapshot());announce('No s’ha pogut preparar la revanxa. Torna-ho a provar.')}}).catch(()=>{rematchPending=false;resultRematch(party.snapshot());announce('No s’ha pogut preparar la revanxa.')})}break}
 case'copy':{const i=el('party-invite');if(navigator.clipboard)navigator.clipboard.writeText(i.value).then(()=>announce('Enllaç copiat!')).catch(()=>{i.select();announce('Copia l’enllaç.')});else i.select();break}
 case'qr':{showQR();const card=el('party-qr')?.closest('.invite-card');if(card){const expanded=card.classList.toggle('qr-expanded');b.setAttribute('aria-expanded',String(expanded));b.textContent=expanded?'Redueix QR':'Amplia QR'}break}
 case'legacy':close();h().openLegacy?.();break;
 case'finish-local':party?.finishLocally();break;
 }
});
window.addEventListener('pagehide',close);
window.GeoPartyUI={open,resume,inviteHash,close,active:()=>!!party&&!party.closed,answer:id=>party?.answer(id)||false,pause:()=>null,finishLocally:()=>party?.finishLocally()||false,hasSaved:()=>window.GeoParty.hasSaved(),snapshot:()=>party?.snapshot()||null};
})();
