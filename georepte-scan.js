/* GeoRepte QR scanner: local camera frames only, existing bundled jsQR fallback. */
(()=>{'use strict';
function parse(raw){
 if(typeof raw!=='string'||raw.length>2048)return null;
 const v=raw.trim();let hash=v;
 if(/^https?:\/\//i.test(v)){let u;try{u=new URL(v)}catch{return null}
  if(u.username||u.password||![location.origin,'https://moletgj.github.io','https://remena-play.vivid-parallelogram.workers.dev'].includes(u.origin))return null;hash=u.hash}
 const party=/^(?:#?geo-party=|geo-party:)([a-f0-9]{24})[.:]([a-f0-9]{64})$/i.exec(hash);
 const legacy=/^(?:#?geo=|geo:|^)([a-f0-9]{24}|[a-f0-9]{32})[.:]([a-f0-9]{64})$/i.exec(hash);
 const m=party||legacy;if(!m)return null;
 return {kind:party?'party':m[1].length===24?'expired-legacy':'legacy',room:m[1].toLowerCase(),key:m[2].toLowerCase()}
}
let generation=0,stream=null,timer=0,currentVideo=null;
function stop(){generation++;clearTimeout(timer);timer=0;if(stream){for(const tr of stream.getTracks())tr.stop();stream=null}if(currentVideo){currentVideo.pause();currentVideo.srcObject=null;currentVideo=null}}
async function start({video,status,onCode}){
 stop();const gen=generation;currentVideo=video;
 const message=s=>{if(gen===generation)status.textContent=s};
 const fail=s=>{if(gen===generation){stop();status.textContent=s}};
 if(!navigator.mediaDevices?.getUserMedia){fail('Aquest navegador no permet obrir la càmera. Enganxa l’enllaç o el codi.');return}
 if(!window.BarcodeDetector&&!window.jsQR){fail('El lector QR no és disponible. Enganxa l’enllaç o el codi.');return}
 message('Dona permís a la càmera i apunta al QR del rival.');
 try{
  // Permission is requested only from the user's scan-button click.
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480}},audio:false});
  if(gen!==generation){media.getTracks().forEach(t=>t.stop());return}
  stream=media;video.srcObject=media;await video.play();if(gen!==generation)return;
  let native=null;try{if(window.BarcodeDetector){const supported=await window.BarcodeDetector.getSupportedFormats?.();if(!supported||supported.includes('qr_code'))native=new window.BarcodeDetector({formats:['qr_code']})}}catch{}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  message('Apunta la càmera al QR. La imatge no surt del dispositiu.');
  const tick=async()=>{
   if(gen!==generation||!stream)return;
   let values=[];
   try{
    if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
     if(native){try{values=(await native.detect(video)).map(x=>x.rawValue)}catch{native=null}}
     if(gen!==generation)return;
     // A local, pinned fallback also handles browsers without BarcodeDetector.
     if(!values.length&&window.jsQR&&ctx){const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));ctx.drawImage(video,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);const found=window.jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});if(found?.data)values.push(found.data)}
     for(const value of values){const t=parse(value);if(t){stop();onCode(t);return}}
     if(values.length)message('Aquest QR no és una invitació de GeoRepte. Prova el QR correcte.');
    }
   }catch{}
   if(gen===generation)timer=setTimeout(tick,180);
  };
  tick();
 }catch(e){if(gen!==generation)return;fail(e?.name==='NotAllowedError'||e?.name==='PermissionDeniedError'?'No hi ha permís de càmera. Enganxa l’enllaç o el codi.':'No s’ha pogut obrir la càmera. Enganxa l’enllaç o el codi.')}
}

function open(onCode){
 const d=document.getElementById('geo-scan-dialog'),v=document.getElementById('geo-scan-video'),status=document.getElementById('geo-scan-status');
 if(!d||!v||!status)return;
 if(!d.open)d.showModal();
 start({video:v,status,onCode:t=>{if(d.open)d.close();onCode(t)}});
}
function close(){stop();const d=document.getElementById('geo-scan-dialog');if(d?.open)d.close()}
window.GeoInviteScan=Object.freeze({parse,open,close});
document.getElementById('geo-scan-cancel')?.addEventListener('click',close);
document.getElementById('geo-scan-dialog')?.addEventListener('close',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
window.addEventListener('pagehide',close);
})();
