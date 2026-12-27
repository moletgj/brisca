/* Conquesta — optional Three.js dice presentation. The game engine exclusively decides and applies every roll. */
import * as T from './three-r160.1.min.js';

const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
let unavailable=false;
function face(value,defender){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  if(!g)throw Error('Canvas 2D no disponible');
  const paint=g.createLinearGradient(0,0,128,128);
  paint.addColorStop(0,defender?'#e1f4ef':'#fff9e6');paint.addColorStop(1,defender?'#8cb4ae':'#e1ae6d');
  g.fillStyle=defender?'#6a9691':'#865831';g.fillRect(0,0,128,128);
  g.fillStyle=paint;g.beginPath();g.roundRect(4,4,120,120,11);g.fill();
  g.fillStyle=defender?'#153735':'#392515';
  for(const i of pips[value]){g.beginPath();g.arc(30+(i%3)*34,30+Math.floor(i/3)*34,8,0,Math.PI*2);g.fill();}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  return new T.MeshStandardMaterial({map,roughness:.72,metalness:.04});
}
export function play(grid,started,duration){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),nothing=()=>{};
  if(unavailable||reduced.matches||document.hidden||!grid?.isConnected)return nothing;
  const cells=[...grid.querySelectorAll('.rolling-die')];
  const r=grid.getBoundingClientRect();
  if(!cells.length||r.width<1||r.height<1)return nothing;
  const canvas=document.createElement('canvas');canvas.className='cq-three-canvas';canvas.setAttribute('aria-hidden','true');
  let renderer=null,raf=0,stopped=false,scene,camera,geometry,dice=[],materials=[];
  function stop(){
    if(stopped)return;stopped=true;cancelAnimationFrame(raf);grid.classList.remove('three-active');canvas.remove();
    window.removeEventListener('resize',stop);document.removeEventListener('visibilitychange',hide);reduced.removeEventListener?.('change',hide);
    geometry?.dispose();for(const m of materials){m.map?.dispose();m.dispose();}
    renderer?.dispose();renderer?.forceContextLoss();
  }
  function hide(){if(document.hidden||reduced.matches)stop();}
  try{
    const options={alpha:true,antialias:true,powerPreference:'low-power'};
    const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
    if(!context){unavailable=true;return nothing;}
    renderer=new T.WebGLRenderer({canvas,context,...options});
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.setSize(r.width,r.height,false);renderer.setClearColor(0,0);
    renderer.outputColorSpace=T.SRGBColorSpace;
    scene=new T.Scene();camera=new T.OrthographicCamera(-r.width/2,r.width/2,r.height/2,-r.height/2,.1,600);camera.position.z=200;
    scene.add(new T.HemisphereLight(0xfff9ec,0x44615d,2.1));
    const key=new T.DirectionalLight(0xffe6c6,2.1);key.position.set(-80,120,180);scene.add(key);
    geometry=new T.BoxGeometry(1,1,1);
    // Each side has six pip textures shared between its cubes. +Z carries the fixed final roll.
    const pal=[false,true].map(defender=>Array.from({length:6},(_,i)=>{const m=face(i+1,defender);materials.push(m);return m;}));
    cells.forEach((cell,i)=>{
      const b=cell.getBoundingClientRect(),value=Number(cell.dataset.face),mat=pal[Number(cell.classList.contains('defender'))];
      const faces=[1,2,3,4,5,6].filter(n=>n!==value).map(n=>mat[n-1]);faces.splice(4,0,mat[value-1]);
      const mesh=new T.Mesh(geometry,faces);const size=Math.min(cell.offsetWidth,cell.offsetHeight)*.87;
      mesh.scale.setScalar(size);
      const x=b.left+b.width/2-r.left-r.width/2,y=r.height/2-(b.top+b.height/2-r.top);
      mesh.position.set(x,y,0);scene.add(mesh);dice.push({mesh,x,y,i,size});
    });
    function frame(now){
      if(stopped)return;
      if(document.hidden||!grid.isConnected||!cells[0].isConnected){stop();return;}
      const t=Math.max(0,Math.min(1,(now-started)/duration)),tail=1-Math.min(1,t/.91),e=Math.sin(Math.PI*t);
      for(const {mesh,x,y,i,size} of dice){
        const d=i%2===0?1:-1;
        mesh.position.set(x+d*5*e,y+size*.22*e,0);
        mesh.rotation.set(d*(Math.PI*4+.9)*tail,(Math.PI*2+.6)*tail,d*(Math.PI*4+.45)*tail);
        mesh.scale.setScalar(size*(1+.07*e));
      }
      try{
        renderer.render(scene,camera);
        if(t<1){if(!canvas.isConnected){grid.append(canvas);grid.classList.add('three-active');grid.dataset.threeUsed='true';}raf=requestAnimationFrame(frame);}
        else stop();
      }catch{unavailable=true;stop();}
    }
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!stopped){unavailable=true;stop();}},{once:true});
    window.addEventListener('resize',stop,{once:true});document.addEventListener('visibilitychange',hide);reduced.addEventListener?.('change',hide);
    frame(performance.now());
    return stop;
  }catch{unavailable=true;stop();return nothing;}
}
