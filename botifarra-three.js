/* Botifarra · optional, cosmetic-only Three.js card flight. The original DOM owns all game state and controls. */
(function(){
'use strict';
const key='remena-botifarra-three-v1',table=document.getElementById('trick'),modal=document.getElementById('modal'),modalContent=document.getElementById('modalContent'),game=document.getElementById('game');
if(!table||!modal||!game)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let enabled=true;try{enabled=localStorage.getItem(key)!=='off'}catch{}
let unavailable=false,initializing=null,stage=null,active=null,epoch=0,previous=[],clicked=null,scheduled=false,wasModal=true,flatFlight=null;
const style=document.createElement('style');style.textContent='.botifarra-three-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:18;visibility:hidden}.botifarra-three-canvas.is-flying{visibility:visible}.botifarra-three-inflight{opacity:0!important}.botifarra-three-option{display:grid!important;grid-template-columns:1fr;gap:4px;padding:8px 11px;margin:9px 0;border:1px solid #ba9255;border-radius:10px;background:#a3834820;color:inherit;text-align:left}.botifarra-three-option label{display:flex!important;align-items:center!important;gap:9px!important;margin:0!important;font-weight:700;cursor:pointer}.botifarra-three-option input{width:20px!important;height:20px!important;accent-color:#216d65}.botifarra-three-option small{font-size:.77rem;line-height:1.35;opacity:.85}';document.head.append(style);
function status(){const el=document.querySelector('#botifarraThreeStatus');if(el)el.textContent=reduced.matches?'Moviment reduït: es mantenen les cartes normals.':!enabled?'Cartes normals, sense càrrega gràfica 3D.':unavailable?'Animació lleugera: el dispositiu no admet el 3D.':enabled?'Volum, ombra i moviment en tirar una carta.':'Cartes normals, sense càrrega gràfica 3D.'}
function setEnabled(value){enabled=value;try{localStorage.setItem(key,value?'on':'off')}catch{};status();if(!value)dispose();else if(!isModal()&&!reduced.matches)prepare()}
function isModal(){return !modal.classList.contains('hidden')}
function motionAllowed(){return enabled&&!reduced.matches&&!document.hidden&&!isModal()&&game.dataset.turnState!=='paused'}
function canPlay(){return !unavailable&&motionAllowed()}
function addOption(){if(!modalContent||modalContent.querySelector('#botifarraThreeOption'))return;
 // Only game settings / online options, never results, history, rules or other overlays.
 if(!modalContent.querySelector('.boti-options,.lan-options,#resumeLan,#resumeHost'))return;
 const box=document.createElement('div');box.id='botifarraThreeOption';box.className='botifarra-three-option';
 const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='botifarraThreeCheck';check.checked=enabled;
 label.append(check,document.createTextNode('Efectes 3D de les cartes'));const info=document.createElement('small');info.id='botifarraThreeStatus';box.append(label,info);
 const actions=modalContent.querySelector('.modal-actions');if(actions)modalContent.insertBefore(box,actions);else modalContent.append(box);
 check.addEventListener('change',()=>setEnabled(check.checked));status()
}
function restoreFlight(){if(flatFlight){flatFlight.cancel();flatFlight=null}if(!active)return;const a=active;active=null;cancelAnimationFrame(a.raf);a.card.classList.remove('botifarra-three-inflight');if(stage){stage.scene.remove(a.mesh,a.shadow);stage.canvas.classList.remove('is-flying');stage.renderer.clear()}a.mesh.geometry.dispose();a.mesh.material[4].map.dispose();a.mesh.material[4].dispose();a.shadow.geometry.dispose();a.shadow.material.dispose()}
function dispose(){epoch++;restoreFlight();if(!stage)return;const {renderer,canvas,edge,back,shadowTex}=stage;stage=null;edge.dispose();back.map.dispose();back.dispose();shadowTex.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove()}
function fail(){unavailable=true;dispose();status()}
function shadowTexture(T){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(9,8,7,.55)');g.addColorStop(.55,'rgba(9,8,7,.23)');g.addColorStop(1,'rgba(9,8,7,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t}
function backTexture(T){const c=document.createElement('canvas');c.width=128;c.height=184;const x=c.getContext('2d');x.fillStyle='#175155';x.fillRect(0,0,128,184);x.strokeStyle='#e6c997';x.lineWidth=5;x.strokeRect(7,7,114,170);for(let y=24;y<174;y+=20)for(let i=24;i<116;i+=20){x.beginPath();x.moveTo(i,y-5);x.lineTo(i+5,y);x.lineTo(i,y+5);x.lineTo(i-5,y);x.closePath();x.strokeStyle='#7fa59d';x.lineWidth=1;x.stroke()}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;return t}
function viewport(s){const w=window.innerWidth,h=window.innerHeight;if(s.w===w&&s.h===h)return;s.w=w;s.h=h;s.renderer.setSize(w,h,false);s.camera.left=-w/2;s.camera.right=w/2;s.camera.top=h/2;s.camera.bottom=-h/2;s.camera.updateProjectionMatrix()}
async function prepare(){
 if(stage)return stage;if(initializing)return initializing;if(!canPlay())return null;
 const n=epoch;
 initializing=(async()=>{try{
  // Probe without loading the local library on unsupported devices.
  const canvas=document.createElement('canvas'),opts={alpha:true,antialias:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);if(!context){fail();return null}
  const T=await import('./three-r160.1.min.js');
  if(n!==epoch||!canPlay()){context.getExtension('WEBGL_lose_context')?.loseContext();return null}
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1500);camera.position.z=700;
  scene.add(new T.HemisphereLight(0xfff8eb,0xb5b6b2,1.65));const light=new T.DirectionalLight(0xfff1d7,1.65);light.position.set(-180,240,350);scene.add(light);
  const edge=new T.MeshStandardMaterial({color:0xe9d5a5,roughness:.72}),back=new T.MeshStandardMaterial({map:backTexture(T),roughness:.9});
  canvas.className='botifarra-three-canvas';canvas.setAttribute('aria-hidden','true');canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(stage?.canvas===canvas)fail()},{once:true});document.body.append(canvas);
  stage={T,renderer,scene,camera,edge,back,shadowTex:shadowTexture(T),canvas,w:0,h:0};viewport(stage);status();return stage
 }catch{fail();return null}finally{initializing=null}})();return initializing
}
function center(el){if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}:null}
function capture(e){const c=e.target.closest?.('#hand button.card');if(c){const r=center(c);if(r)clicked={label:c.getAttribute('aria-label'),rect:r,time:performance.now()}}}
document.addEventListener('pointerdown',capture,true);document.addEventListener('click',capture,true);
function snapshot(){return Array.from({length:4},(_,i)=>{const slot=document.getElementById('slot'+i),card=slot?.querySelector('.card');return {i,card,label:card?.getAttribute('aria-label')||null}})}
function pickSource(i,label,d){if(i===0&&clicked&&clicked.label===label&&performance.now()-clicked.time<1800)return clicked.rect;
 const r=i===0?center(document.getElementById('hand')):center(document.querySelector('#seat'+i+' .back-card'))||center(document.querySelector('#seat'+i+' .seat-label'));return r||{x:d.x,y:d.y+(i===0?d.h:-d.h),w:d.w,h:d.h}}
function validCard(card,label,i){return card?.isConnected&&document.getElementById('slot'+i)?.querySelector('.card')===card&&card.getAttribute('aria-label')===label}
async function fly(item){
 const startEpoch=++epoch;restoreFlight();if(!canPlay())return;
 // If preparation was already in flight, it is deliberately not allowed to delay the game.
 let s=stage;if(!s){if(!initializing)prepare();return}
 const {T}=s,card=item.card,img=card.querySelector('img');if(!img)return;
 if(!img.complete||!img.naturalWidth){try{await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(reject,120))])}catch{return}}
 if(startEpoch!==epoch||!canPlay()||stage!==s||!validCard(card,item.label,item.i))return;
 const d=center(card);if(!d||d.w<12||d.h<12)return;const source=pickSource(item.i,item.label,d);viewport(s);
 if(Math.hypot(source.x-d.x,source.y-d.y)<10)return;
 const art=document.createElement('canvas');art.width=300;art.height=432;const ctx=art.getContext('2d');if(!ctx)return;ctx.drawImage(img,0,0,art.width,art.height);const texture=new T.CanvasTexture(art);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
 // Keep face colours faithful to the original art; other surfaces receive scene lighting.
 const face=new T.MeshBasicMaterial({map:texture});
 // Thin but truly three-dimensional box, with visible ivory thickness when banking in flight.
 const mesh=new T.Mesh(new T.BoxGeometry(d.w,d.h,Math.max(1.5,d.w*.045)),[s.edge,s.edge,s.edge,s.edge,face,s.back]);
 const shadow=new T.Mesh(new T.PlaneGeometry(d.w*1.65,d.h*1.35),new T.MeshBasicMaterial({map:s.shadowTex,transparent:true,opacity:.6,depthWrite:false}));shadow.position.z=-12;
 s.scene.add(mesh,shadow);const a={card,mesh,shadow,raf:0};active=a;
 let speed=650;try{speed=Number(JSON.parse(localStorage.getItem('botifarra-pref-v2')||'{}').speed)||650}catch{}
 const started=performance.now(),duration=speed<=350?285:speed>=1000?500:410,dir=item.i===0?-1:1,side=item.i===1?1:item.i===3?-1:(source.x>d.x?1:-1);let last=started,slow=0;
 function frame(now){
  if(active!==a)return;if(!canPlay()||stage!==s||!validCard(card,item.label,item.i)){restoreFlight();return}
  if(now-last>58)slow++;else slow=0;last=now;if(slow>=4){fail();return}
  const p=Math.min(1,(now-started)/duration),ease=1-Math.pow(1-p,3),arc=Math.sin(Math.PI*p);
  const x=source.x+(d.x-source.x)*ease,y=source.y+(d.y-source.y)*ease;
  mesh.position.set(x-s.w/2,s.h/2-y+arc*15,14+arc*70);
  mesh.rotation.set(dir*(.64*(1-ease)+arc*.58),side*(.35*(1-ease)+arc*.3),side*(.16*(1-ease)+arc*.12));
  const sourceScale=Math.min(1.35,Math.max(.7,source.h/d.h));mesh.scale.setScalar(sourceScale+(1-sourceScale)*ease+.075*arc);shadow.position.set(x-s.w/2,s.h/2-y-8-arc*12,-12);shadow.material.opacity=.6-.25*arc;shadow.scale.setScalar(1+arc*.25);
  try{s.renderer.render(s.scene,s.camera);s.canvas.dataset.frames=String((Number(s.canvas.dataset.frames)||0)+1);if(p<1){card.classList.add('botifarra-three-inflight');s.canvas.classList.add('is-flying');a.raf=requestAnimationFrame(frame)}else restoreFlight()}catch{fail()}
 }
 a.raf=requestAnimationFrame(frame)
}
function flyFlat(item){
 restoreFlight();if(!motionAllowed())return;
 const d=center(item.card);if(!d||!item.card.animate)return;
 const from=pickSource(item.i,item.label,d),dx=from.x-d.x,dy=from.y-d.y;
 if(Math.hypot(dx,dy)<10)return;
 flatFlight=item.card.animate([{translate:dx+'px '+dy+'px',rotate:'-7deg',scale:'.9'},{translate:'0px 0px',rotate:'0deg',scale:'1'}],{duration:260,easing:'cubic-bezier(.15,.7,.25,1)'});
 flatFlight.onfinish=()=>{flatFlight=null};
}
function inspect(){
 scheduled=false;addOption();const current=snapshot(),open=isModal(),newCards=current.filter(t=>t.label&&previous[t.i]?.label!==t.label);if(active&&!active.card.isConnected)restoreFlight();
 if(open||!motionAllowed()){if(active||flatFlight)restoreFlight()}else{
  if(!stage&&!initializing&&!unavailable)prepare();
  if(!wasModal&&newCards.length===1){if(stage)fly(newCards[0]).catch(fail);else flyFlat(newCards[0])}
 }
 previous=current;wasModal=open
}
function tick(){if(!scheduled){scheduled=true;queueMicrotask(inspect)}}
const observer=new MutationObserver(tick);observer.observe(table,{childList:true,subtree:true});observer.observe(modal,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
reduced.addEventListener?.('change',()=>{if(reduced.matches)dispose();status();tick()});document.addEventListener('visibilitychange',()=>{if(document.hidden)restoreFlight();else tick()});window.addEventListener('resize',()=>{restoreFlight();if(stage)viewport(stage)},{passive:true});window.addEventListener('pagehide',dispose);
previous=snapshot();tick();
})();
