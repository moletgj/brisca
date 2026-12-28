/* Separate ranked mode. All challenge questions, time and score come from the parent RemenaRanked bridge.
   Local race saves are never submitted to public rankings. */
(()=>{'use strict';
let hooks=null,period='weekly',generation=0,mode='idle',busy=false,state=null,clockTimer=null,revealTimer=null,deadline=0;
const $=id=>document.getElementById(id);
const esc=t=>hooks?.escape(String(t??''))||String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function api(){try{const p=window.parent;return p===window||p.location.origin===location.origin?p.RemenaRanked:null}catch{return null}}
const button=(a,t,c='secondary',more='')=>'<button class="'+c+'" data-ranked-action="'+a+'" '+more+'>'+esc(t)+'</button>';
function stopTimers(){clearInterval(clockTimer);clearTimeout(revealTimer);clockTimer=revealTimer=null}
function close(){generation++;stopTimers();busy=false;state=null;mode='idle'}
function active(g){return g===generation&&mode!=='idle'&&document.body.dataset.screen==='hub'&&$('hub')?.dataset.scene==='ranking'}
function render(title,body){hooks?.openHub(title,body,'ranking')}
function message(t){const e=$('rank-notice');if(e)e.textContent=String(t)}
function tabs(){return '<div class="ranking-tabs training-levels">'+button('weekly','Aquesta setmana','training-choice '+(period==='weekly'?'chosen':''))+button('alltime','Tot el temps','training-choice '+(period==='alltime'?'chosen':''))+'</div>'}
function unavailable(){render('Classificació mundial',tabs()+'<div class="score-card"><h3>Rànquing verificat</h3><p>El servei de classificacions encara no està disponible. Les puntuacions locals no es publiquen automàticament.</p></div>'+button('back','Torna a les meves puntuacions'))}
function displayBoard(data){
 const rows=Array.isArray(data?.entries)?data.entries.slice(0,100):[];
 return '<div class="score-card ranked-board"><h3>'+(period==='weekly'?'Classificació setmanal':'Classificació històrica')+'</h3>'+(data?.week?'<p class="rank-week">'+esc(data.week)+'</p>':'')+(rows.length?rows.map(r=>'<div class="score-row"><b>'+esc(r.rank)+'</b><span>'+esc(r.alias)+'</span><b>'+esc(r.score)+' pts</b></div>').join(''):'<p>Encara no hi ha puntuacions verificades.</p>')+'</div>'
}
async function loadBoard(nextPeriod=period){
 stopTimers();state=null;mode='board';busy=true;period=nextPeriod;const g=++generation,service=api();
 if(!service?.status){unavailable();busy=false;return}
 render('Classificació mundial',tabs()+'<div class="score-card"><p>Carregant classificació…</p></div>'+button('back','Torna'));
 try{
  const st=await service.status();if(!active(g))return;if(!st?.available){unavailable();return}
  let bd=null,boardError=false;try{bd=await service.board(period)}catch{boardError=true}if(!active(g))return;
  let account='';
  if(!st.active)account='<div class="score-card"><h3>Compte Remena</h3><p>Per disputar una cursa puntuable cal iniciar sessió. Torna al portal i entra al teu compte; no cal publicar el teu nom real.</p>'+button('account','Torna a Remena','primary')+'</div>';
  else if(!st.optedIn)account='<div class="score-card"><h3>Participa amb un pseudònim</h3><label for="rank-alias">Àlies públic (diferent del nom d’accés)</label><input id="rank-alias" class="join-input" maxlength="24" autocomplete="off" placeholder="El teu pseudònim"><p>Si acceptes, únicament el teu pseudònim i les puntuacions verificades es mostraran al rànquing. Les partides locals no s’hi publiquen.</p>'+button('opt-in','Accepto publicar l’àlies i els punts','primary')+'</div>';
  else account='<div class="score-card"><h3>Gran Premi verificat</h3><p>Participes com a <b>'+esc(st.publicAlias)+'</b>. Les respostes, el temps i els punts es comproven al servidor.</p>'+button('start','🏁 Comença un repte puntuable','primary')+button('resume','Recupera un repte en curs')+button('opt-out','Retira el meu àlies i puntuacions del rànquing','help')+'</div>';
  render('Classificació mundial',tabs()+(boardError?'<div class="score-card"><p>No s’ha pogut carregar la classificació. Torna-ho a provar.</p></div>':displayBoard(bd))+account+'<p id="rank-notice" role="status" class="tip"></p>'+button('back','Torna a les meves puntuacions'));
 }catch(e){if(active(g))unavailable()}
 finally{if(active(g))busy=false}
}
function validResponse(x){return x&&typeof x==='object'&&typeof x.finished==='boolean'&&Number.isFinite(x.score)&&(x.finished||typeof x.challenge==='string'&&Number.isInteger(x.index)&&Number.isInteger(x.total)&&x.total>0&&x.question&&typeof x.question.prompt==='string'&&Array.isArray(x.question.options)&&x.question.options.length>=2&&x.question.options.length<=4&&x.question.options.every(v=>typeof v==='string'))}
function renderQuestion(x){
 state=x;mode='challenge';busy=false;stopTimers();deadline=Number.isFinite(x.clientDeadline)?x.clientDeadline:performance.now()+Math.max(0,Number(x.remainingMs)||0);
 render('Gran Premi verificat','<div class="sub-plaque">🏁 Prova '+(x.index+1)+' de '+x.total+' · <span id="rank-score" aria-live="polite">Punts '+esc(x.score)+'</span></div><div class="ranked-route"><div class="ranked-line"></div><span id="rank-route-car" class="ranked-car vehicle vehicle-0" style="left:calc('+Math.max(0,Math.min(100,x.score/10))+'% - '+Math.max(0,Math.min(48,x.score/1000*48))+'px)"></span></div><div class="ranked-timer"><b id="rank-clock">'+Math.ceil(Math.max(0,deadline-performance.now())/1000)+'</b><small>segons</small></div><div class="score-card ranked-question"><h3>'+esc(x.question.prompt)+'</h3><div class="ranked-answers">'+x.question.options.map((o,i)=>button('answer',o,'answer','data-choice="'+i+'"')).join('')+'</div><p id="rank-notice" role="status"></p></div><p class="tip">Repte verificat al servidor · capitals i països. El temps no s’atura si surts.</p>'+button('leave','Torna al rànquing'));
 const tick=()=>{if(mode!=='challenge'||busy)return;const remaining=Math.max(0,deadline-performance.now());if($('rank-clock'))$('rank-clock').textContent=Math.ceil(remaining/1000);if(remaining===0)submit(null)};
 clockTimer=setInterval(tick,120);tick()
}
function renderFinished(x){
 stopTimers();state=null;mode='result';busy=false;
 render('Resultat verificat','<div class="league-banner"></div><div class="score-card ranked-result"><h3>🏆 Gran Premi completat</h3><strong>'+esc(x.score)+' pts</strong><small>Puntuació sobre '+esc(x.total)+'</small><p>'+(x.published?'La puntuació verificada ja pot aparèixer a la classificació.':x.pending?'La publicació de la puntuació està pendent de confirmar.':'El resultat no es publica al rànquing.')+'</p></div>'+button('weekly','Veure la classificació','primary')+button('back','Torna a les meves puntuacions'))
}
function showState(x){if(!validResponse(x)){mode='board';loadBoard();return}if(x.finished)renderFinished(x);else renderQuestion(x)}
async function begin(resume=false){
 if(busy)return;const service=api();if(!service)return;busy=true;mode='connecting';const g=++generation;stopTimers();
 render('Gran Premi verificat','<div class="score-card"><p>'+(resume?'Recuperant repte…':'Preparant preguntes verificades…')+'</p></div>'+button('leave','Torna'));
 try{const x=await (resume?service.resume():service.start());if(!active(g))return;if(!x){await loadBoard();message('No hi ha cap repte per recuperar.');return}showState(x)}catch(e){if(active(g)){await loadBoard();message(e?.message||'No s’ha pogut iniciar el repte.')}}finally{if(active(g))busy=false}
}
async function submit(choice){
 if(busy||mode!=='challenge'||!state)return;const service=api();if(!service)return;busy=true;clearInterval(clockTimer);const g=generation,previous=state;document.querySelectorAll('[data-ranked-action=answer]').forEach(b=>b.disabled=true);
 try{
  const x=await service.answer(previous.challenge,previous.index,choice===null?0:choice);if(!active(g))return;
  if(x&&!x.finished)x.clientDeadline=performance.now()+Math.max(0,Number(x.remainingMs)||0);
  if(Number.isFinite(x?.score)){if($('rank-score'))$('rank-score').textContent='Punts '+x.score;if($('rank-route-car'))$('rank-route-car').style.left='calc('+Math.max(0,Math.min(100,x.score/10))+'% - '+Math.max(0,Math.min(48,x.score/1000*48))+'px)'}
  const fb=x?.feedback||{},answer=Number.isInteger(fb.answer)?previous.question.options[fb.answer]:fb.answer;
  document.querySelectorAll('[data-ranked-action=answer]').forEach(b=>{if(Number(b.dataset.choice)===fb.answer||b.textContent===answer)b.classList.add('right');else if(Number(b.dataset.choice)===choice&&!fb.correct)b.classList.add('wrong')});
  message(!x?.feedback?'Resposta ja registrada.':fb.tooLate?'Temps esgotat.':fb.correct?'✓ Encert!':'Resposta correcta: '+(answer??'—'));mode='reveal';
  revealTimer=setTimeout(()=>{if(active(g))showState(x)},1550)
 }catch(e){if(active(g)){mode='connecting';render('Gran Premi verificat','<div class="score-card"><p>No s’ha pogut confirmar la resposta. Recupera el repte per veure l’estat verificat.</p></div>'+button('resume','Recupera el repte','primary')+button('leave','Torna al rànquing'));busy=false}}
}
async function optIn(){if(busy)return;const a=$('rank-alias')?.value.trim();if(!a){message('Escriu un pseudònim.');return}busy=true;const g=generation;try{await api().optIn(a);if(active(g))await loadBoard()}catch(e){if(active(g)){message(e?.message||'No s’ha pogut activar la participació.');busy=false}}}
async function optOut(){if(busy)return;busy=true;const g=generation;try{await api().optOut();if(active(g))await loadBoard()}catch(e){if(active(g)){message(e?.code==='RANK_PENDING_REMOVE'?'La retirada està pendent de confirmar. Torna-ho a provar.':e?.message||'No s’ha pogut confirmar la retirada de la participació.');busy=false}}}
function open(h){close();hooks=h;loadBoard()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ranked-action]');if(!b||b.disabled)return;e.preventDefault();
 switch(b.dataset.rankedAction){
 case'weekly':case'alltime':loadBoard(b.dataset.rankedAction);break;
 case'back':close();hooks?.scores();break;
 case'account':close();hooks?.portal();break;
 case'opt-in':optIn();break;
 case'opt-out':optOut();break;
 case'start':begin(false);break;
 case'resume':begin(true);break;
 case'answer':submit(Number(b.dataset.choice));break;
 case'leave':loadBoard();break;
 }});
window.addEventListener('pagehide',close);
window.GeoRankedUI={open,close,active:()=>mode!=='idle'}
})();
