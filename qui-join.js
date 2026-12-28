/* Qui s'amaga? invitation parsing and on-device QR scanning. jsQR 1.4.0 is bundled (Apache-2.0). */
(function(){
'use strict';
const hex=/^[a-f0-9]{32}$/;
function token(room,key,rules=2){return hex.test(room||'')&&hex.test(key||'')&&[1,2,3].includes(rules)?{room,key,rules}:null}
function baseURL(base=location.href){return new URL('./',base)}
function parse(raw,base=location.href){
 if(typeof raw!=='string'||raw.length>2048)return null;
 const value=raw.trim(),code=/^qui(3|1)?:([a-f0-9]{32}):([a-f0-9]{32})$/i.exec(value);
 if(code)return token(code[2].toLowerCase(),code[3].toLowerCase(),code[1]?Number(code[1]):2);
 let url,root;try{url=new URL(value);root=baseURL(base)}catch{return null}
 if(url.origin!==root.origin||url.username||url.password||!['https:','http:'].includes(url.protocol))return null;
 const isPortal=url.pathname===root.pathname||url.pathname===root.pathname+'index.html';
 const isDirect=url.pathname===root.pathname+'qui.html';
 if(!(isPortal&&url.searchParams.get('joc')==='qui-online'||isDirect&&url.searchParams.get('mode')==='online'))return null;
 const hash=new URLSearchParams(url.hash.slice(1));
 if(hash.getAll('game').length!==1||hash.get('game')!=='qui'||hash.getAll('room').length!==1||hash.getAll('key').length!==1)return null;
 if(hash.getAll('rules').length>1)return null;return token(hash.get('room'),hash.get('key'),hash.has('rules')?Number(hash.get('rules')):2);
}
function link(t,base=location.href,direct=false){
 if(!token(t?.room,t?.key))throw Error('Invitació no vàlida');
 const u=new URL(direct?'qui.html':'./',base);u.searchParams.set('v','81');u.searchParams.set(direct?'mode':'joc',direct?'online':'qui-online');
 u.hash=new URLSearchParams({game:'qui',room:t.room,key:t.key,...(t.rules&&t.rules!==2?{rules:String(t.rules)}:{})}).toString();return u.href;
}
const code=t=>token(t?.room,t?.key)?'qui'+(t.rules&&t.rules!==2?t.rules:'')+':'+t.room+':'+t.key:'';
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
     if(values.length)message('Aquest QR no és una invitació de Qui s’amaga? Prova el QR correcte.');
    }
   }catch{}
   if(gen===generation)timer=setTimeout(tick,180);
  };
  tick();
 }catch(e){if(gen!==generation)return;fail(e?.name==='NotAllowedError'||e?.name==='PermissionDeniedError'?'No hi ha permís de càmera. Enganxa l’enllaç o el codi.':'No s’ha pogut obrir la càmera. Enganxa l’enllaç o el codi.')}
}
window.QuiInvite=Object.freeze({parse,link,code,start,stop});
})();
