(()=>{
if(!window.THREE){document.getElementById('load').textContent='Could not load the 3D engine. Check the internet connection and reload.';return}
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)};
const angN=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};const rr=(a,b)=>a+rnd()*(b-a);const pick=a=>a[Math.floor(rnd()*a.length)];
const PI=Math.PI;

/* ---------- saved progress ---------- */
const SKEY='auragika-drive-v1',OLDKEY='ruchika-drive-v1';
const COARSE=matchMedia('(pointer:coarse)').matches;
let save={name:'',car:'suv',paint:'black',stars:{},coins:0,set:{voice:true,sound:true,touch:COARSE,mirrors:true,rev:'br',gfx:COARSE?'low':'high'}};
try{const s=JSON.parse(localStorage.getItem(SKEY)||localStorage.getItem(OLDKEY));if(s)save={...save,...s,set:{...save.set,...(s.set||{})}}}catch(e){}
const persist=()=>{try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}};
const HI=save.set.gfx==='high';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pname=()=>save.name||'Driver';

/* ---------- renderer, sky, light ---------- */
const canvas=$('#c');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}catch(e){$('#load').textContent='This browser can\'t show 3D graphics (WebGL is off or unsupported). Try Chrome, Edge or Safari with hardware acceleration on.';return}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,HI?1.75:1.25));
renderer.autoClear=false;
renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.95;
renderer.shadowMap.enabled=HI;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const lcCache=new Map();const lc=h=>{let c=lcCache.get(h);if(!c){c=new THREE.Color(h).convertSRGBToLinear();lcCache.set(h,c)}return c.clone()};
const setC=(m,h)=>{if(m.userData.h!==h){m.userData.h=h;m.color.copy(lc(h))}};
const scene=new THREE.Scene();
const HORIZON=0xd3dfe6,ZENITH=0x4f86c2,FAR=HI?560:380;
scene.background=lc(HORIZON);scene.fog=new THREE.Fog(lc(HORIZON),HI?150:90,HI?520:350);
const hemi=new THREE.HemisphereLight(lc(0xe4f0ff),lc(0x75664c),HI?0.55:1.0);scene.add(hemi);
const sunL=new THREE.DirectionalLight(lc(0xfff1d8),HI?2.3:1.0);scene.add(sunL);scene.add(sunL.target);
const SUNOFF=new THREE.Vector3(48,100,38);sunL.position.copy(SUNOFF);
if(HI){sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);const sc=sunL.shadow.camera;sc.left=-60;sc.right=60;sc.top=60;sc.bottom=-60;sc.near=20;sc.far=280;sunL.shadow.bias=-0.0006;sunL.shadow.normalBias=0.04}
const cam=new THREE.PerspectiveCamera(72,1,0.05,FAR);
// sky dome: vertex-colour gradient + sun + soft clouds, follows the camera
const skyGeo=new THREE.SphereGeometry(1,40,20);{const p=skyGeo.attributes.position,c=new Float32Array(p.count*3),h=lc(HORIZON),z=lc(ZENITH),g=lc(0xc4c8bc);
  for(let i=0;i<p.count;i++){const y=p.getY(i);const col=y>=0?h.clone().lerp(z,Math.pow(y,0.55)):h.clone().lerp(g,Math.min(1,-y*5));c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}skyGeo.setAttribute('color',new THREE.BufferAttribute(c,3))}
const sky=new THREE.Group();scene.add(sky);const SKYR=FAR*0.9;
sky.add(new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false})));sky.children[0].scale.setScalar(SKYR);sky.children[0].renderOrder=-2;
{const sd=SUNOFF.clone().normalize();const sun=new THREE.Mesh(new THREE.CircleGeometry(SKYR*0.035,24),new THREE.MeshBasicMaterial({color:new THREE.Color(3,2.8,2.4),fog:false,depthWrite:false,toneMapped:false}));sun.position.copy(sd).multiplyScalar(SKYR*0.97);sun.lookAt(0,0,0);sun.renderOrder=-1;sky.add(sun)}
function ctex(w,h,draw,rep=true){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=HI?8:2;t.encoding=THREE.sRGBEncoding;return t}
const texCloud=ctex(256,128,(g,w,h)=>{for(let i=0;i<26;i++){const x=40+Math.random()*176,y=50+Math.random()*40,r=18+Math.random()*30;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}},false);
{const cm=new THREE.MeshBasicMaterial({map:texCloud,transparent:true,fog:false,depthWrite:false,opacity:0.9});for(let i=0;i<14;i++){const a=rnd()*2*PI,el=0.12+rnd()*0.35;const q=new THREE.Mesh(new THREE.PlaneGeometry(SKYR*rr(0.35,0.6),SKYR*rr(0.12,0.2)),cm);q.position.set(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)).multiplyScalar(SKYR*0.93);q.lookAt(0,0,0);q.renderOrder=-1;sky.add(q)}}
// image-based lighting for the shiny bits (car paint, glass)
{const pm=new THREE.PMREMGenerator(renderer);const es=new THREE.Scene();es.add(new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  const eg=new THREE.Mesh(new THREE.CircleGeometry(0.98,32),new THREE.MeshBasicMaterial({color:lc(0x5a5850)}));eg.rotation.x=-PI/2;eg.position.y=-0.06;es.add(eg);
  for(let i=0;i<14;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.15+rnd()*0.35,0.14),new THREE.MeshBasicMaterial({color:lc(pick([0xece2cf,0xb9c9d6,0x8a9aa8,0xd8c8b0]))}));const a=i/14*2*PI;b.position.set(Math.cos(a)*0.75,0,Math.sin(a)*0.75);es.add(b)}
  const sb=new THREE.Mesh(new THREE.SphereGeometry(0.05,10,8),new THREE.MeshBasicMaterial({color:new THREE.Color(12,11,9)}));sb.position.copy(SUNOFF).normalize().multiplyScalar(0.9);es.add(sb);
  scene.environment=pm.fromScene(es,0.02).texture;pm.dispose()}

/* ---------- textures ---------- */
const noise=(g,w,h,base,lo,span,n,sz=1.6)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=lo+Math.random()*span|0;g.fillStyle=`rgb(${v},${v},${v+3})`;g.fillRect(Math.random()*w,Math.random()*h,sz,sz)}};
const blot=(g,w,h,n,col,r0,r1)=>{for(let i=0;i<n;i++){g.fillStyle=col;g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,r0+Math.random()*r1,r0*0.6+Math.random()*r1*0.6,Math.random()*3,0,7);g.fill()}};
const texAsph=ctex(256,256,(g,w,h)=>{noise(g,w,h,'#4b4d51',50,46,9000);blot(g,w,h,10,'rgba(20,20,22,.05)',10,26);blot(g,w,h,6,'rgba(120,118,112,.04)',8,20);g.strokeStyle='rgba(25,25,27,.35)';g.lineWidth=1;for(let i=0;i<5;i++){g.beginPath();let x=Math.random()*w,y=Math.random()*h;g.moveTo(x,y);for(let k=0;k<6;k++){x+=Math.random()*16-8;y+=Math.random()*16-8;g.lineTo(x,y)}g.stroke()}});
const texConc=ctex(256,256,(g,w,h)=>{noise(g,w,h,'#94928b',128,40,7000);blot(g,w,h,8,'rgba(90,88,80,.08)',12,30);g.strokeStyle='#8e8c85';g.lineWidth=2;g.strokeRect(0,0,w,h)});
const texPave=ctex(128,128,(g,w,h)=>{g.fillStyle='#7d7a75';g.fillRect(0,0,w,h);const C=['#a9a49b','#b7b1a7','#9f9a92','#b3a08e'];for(let r=0;r<8;r++)for(let c=-1;c<5;c++){const x=c*32+(r%2)*16,y=r*16;g.fillStyle=C[(r*7+c*3+8)%4];g.fillRect(x+1.5,y+1.5,29,13)}for(let i=0;i<500;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*0.12})`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}});
const texKerb=ctex(64,16,(g)=>{for(let i=0;i<4;i++){g.fillStyle=i%2?'#f2c200':'#1b1b1b';g.fillRect(i*16,0,16,16)}});
const texBrk=ctex(64,16,(g)=>{for(let i=0;i<4;i++){g.fillStyle=i%2?'#f4c800':'#222';g.fillRect(i*16,0,16,16)}});
const texGrass=ctex(256,256,(g,w,h)=>{g.fillStyle='#7f7d55';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const v=Math.random();g.fillStyle=v<0.5?`rgba(70,90,40,${Math.random()*0.5})`:v<0.8?`rgba(140,120,80,${Math.random()*0.4})`:`rgba(160,150,110,${Math.random()*0.5})`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}});
const texLawn=ctex(256,256,(g,w,h)=>{g.fillStyle='#5d8a3c';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){g.fillStyle=Math.random()<0.5?`rgba(40,80,25,${Math.random()*0.5})`:`rgba(130,170,80,${Math.random()*0.4})`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}});
// facades: one tile = one 4 m bay of one 3.4 m floor; bottom-left pixels are the roof colour
const ROOFPX=(g,h)=>{g.fillStyle='#cfcac0';g.fillRect(0,h-6,6,6)};
const texWinA=ctex(128,128,(g,w,h)=>{g.fillStyle='#fbfaf6';g.fillRect(0,0,w,h);g.fillStyle='rgba(0,0,0,.05)';g.fillRect(0,0,w,6);g.fillStyle='#d8d4cc';g.fillRect(14,24,100,8);g.fillStyle='#2e3d4a';g.fillRect(22,34,84,56);const gr=g.createLinearGradient(0,34,0,90);gr.addColorStop(0,'rgba(170,200,225,.55)');gr.addColorStop(1,'rgba(40,60,80,0)');g.fillStyle=gr;g.fillRect(22,34,84,56);g.strokeStyle='#5a6268';g.lineWidth=2;for(let x=30;x<106;x+=10){g.beginPath();g.moveTo(x,34);g.lineTo(x,90);g.stroke()}g.fillStyle='#8f8a82';g.fillRect(8,98,112,6);g.fillStyle='#6a6660';for(let x=12;x<118;x+=8)g.fillRect(x,104,2,16);g.fillRect(8,104,112,2);ROOFPX(g,h)});
const texWinB=ctex(128,128,(g,w,h)=>{g.fillStyle='#fbfaf6';g.fillRect(0,0,w,h);g.fillStyle='#cfc9bf';g.fillRect(26,30,76,10);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(26,40,76,5);g.fillStyle='#34414c';g.fillRect(34,44,60,52);g.fillStyle='rgba(190,215,235,.35)';g.fillRect(34,44,60,16);g.strokeStyle='#e9e5dc';g.lineWidth=3;g.strokeRect(34,44,60,52);g.beginPath();g.moveTo(64,44);g.lineTo(64,96);g.stroke();g.fillStyle='#d9d4cb';g.fillRect(30,96,68,5);ROOFPX(g,h)});
const texGlass=ctex(128,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#7fa6c6');gr.addColorStop(1,'#3b5a76');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(8,8,52,100);g.fillStyle='#d6dde3';g.fillRect(0,108,w,20);g.fillRect(62,0,4,h);g.fillRect(0,0,3,h);ROOFPX(g,h)});
const texShop=ctex(128,128,(g,w,h)=>{g.fillStyle='#fbfaf6';g.fillRect(0,0,w,h);g.fillStyle='#8a8f94';g.fillRect(8,30,112,98);g.fillStyle='#a3a8ad';for(let y=32;y<128;y+=6)g.fillRect(8,y,112,3);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(8,30,112,4);ROOFPX(g,h)});
/* ---------- geometry helpers ---------- */
function paint(g,color){const c=lc(color),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new THREE.BufferAttribute(a,3))}
function prep(g,x=0,y=0,z=0,o={}){g=g.index?g.toNonIndexed():g.clone();if(o.su||o.sv){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(o.su||1),uv.getY(i)*(o.sv||1))}if(o.rx)g.rotateX(o.rx);if(o.rz)g.rotateZ(o.rz);if(o.ry)g.rotateY(o.ry);g.translate(x,y,z);paint(g,o.c??0xffffff);return g}
function merge(list){let n=0;for(const g of list)n+=g.attributes.position.count;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3);let o=0;for(const g of list){const c=g.attributes.position.count;pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,o*2);col.set(g.attributes.color.array,o*3);o+=c}const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(pos,3));m.setAttribute('normal',new THREE.BufferAttribute(nor,3));m.setAttribute('uv',new THREE.BufferAttribute(uv,2));m.setAttribute('color',new THREE.BufferAttribute(col,3));m.computeBoundingSphere();return m}
const BX=(w,h,d)=>new THREE.BoxGeometry(w,h,d), CY=(rt,rb,h,s=10)=>new THREE.CylinderGeometry(rt,rb,h,s), PL=(w,d)=>new THREE.PlaneGeometry(w,d), ICO=r=>new THREE.IcosahedronGeometry(r,0);
// side-profile extrusion: pts are [z,y] pairs (car length along z), extruded across the width (x)
function prof(pts,width,bev=0.05,arches){const s=new THREE.Shape();s.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++){const p=pts[i];if(p.arc)s.absarc(p.arc[0],p.arc[1],p.arc[2],PI,0,true);else s.lineTo(p[0],p[1])}
  const g=new THREE.ExtrudeGeometry(s,{depth:width-2*bev,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:2,curveSegments:10});g.translate(0,0,-(width-2*bev)/2);g.rotateY(-PI/2);return g}
const MAT=o=>{if(HI)return new THREE.MeshStandardMaterial({roughness:0.9,metalness:0,envMapIntensity:0.6,...o});const{roughness,metalness,envMapIntensity,...r}=o;return new THREE.MeshLambertMaterial(r)};
const M={
  asph:MAT({map:texAsph,roughness:0.96}),
  paint:MAT({color:lc(0xf4f4ef),emissive:lc(0x1c1c1c)}),
  pave:MAT({map:texPave}),
  kerb:MAT({map:texKerb}),
  brk:MAT({map:texBrk}),
  conc:MAT({map:texConc}),
  bldA:MAT({map:texWinA,vertexColors:true}),
  bldB:MAT({map:texWinB,vertexColors:true}),
  shop:MAT({map:texShop,vertexColors:true}),
  glass:MAT({map:texGlass,vertexColors:true,roughness:0.18,metalness:0.55,envMapIntensity:1.2}),
  vc:MAT({vertexColors:true}),
  leaf:MAT({vertexColors:true,roughness:1,flatShading:true}),
  veh:MAT({vertexColors:true,roughness:0.38,metalness:0.3,envMapIntensity:1}),
  ground:MAT({map:texGrass}),
  lawn:MAT({map:texLawn}),
  water:MAT({color:lc(0x3f6f7e),roughness:0.08,metalness:0.3,envMapIntensity:1.4}),
};
texGrass.repeat.set(160,160);
const CAST=new Set(['bldA','bldB','shop','glass','vc','leaf']);
// static geometry is merged per material and per 300 m tile, so the camera and the sun's shadow camera can skip far tiles
const B={};const put=(k,g)=>{const a=g.attributes.position.array;const t=k+'|'+Math.floor(a[0]/300)+','+Math.floor(a[2]/300);(B[t]||(B[t]=[])).push(g)};

/* ---------- collision primitives ---------- */
function mkBox(x,z,w,d,a=0,kind='wall'){return{x,z,hw:w/2,hd:d/2,a,ca:Math.cos(a),sa:Math.sin(a),kind,st:0}}
function setBox(b,x,z,a){b.x=x;b.z=z;b.a=a;b.ca=Math.cos(a);b.sa=Math.sin(a)}
function overlap(A,Bb){const dx=Bb.x-A.x,dz=Bb.z-A.z;const ax=[A.ca,A.sa,Bb.ca,Bb.sa];for(let i=0;i<4;i++){const c=ax[i],s=i%2?1:0;let nx,nz;const src=i<2?A:Bb;if(i%2===0){nx=src.ca;nz=-src.sa}else{nx=src.sa;nz=src.ca}
  const rA=A.hw*Math.abs(A.ca*nx-A.sa*nz)+A.hd*Math.abs(A.sa*nx+A.ca*nz);const rB=Bb.hw*Math.abs(Bb.ca*nx-Bb.sa*nz)+Bb.hd*Math.abs(Bb.sa*nx+Bb.ca*nz);if(Math.abs(dx*nx+dz*nz)>rA+rB)return false}return true}
function rayBox(ox,oz,dx,dz,b){const rx=ox-b.x,rz=oz-b.z;const lx=rx*b.ca-rz*b.sa,lz=rx*b.sa+rz*b.ca,ldx=dx*b.ca-dz*b.sa,ldz=dx*b.sa+dz*b.ca;let t0=-1e9,t1=1e9;
  for(const[o,d,h]of[[lx,ldx,b.hw],[lz,ldz,b.hd]]){if(Math.abs(d)<1e-9){if(Math.abs(o)>h)return 1e9}else{let a=(-h-o)/d,c=(h-o)/d;if(a>c)[a,c]=[c,a];if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1)return 1e9}}
  if(t1<0)return 1e9;return t0<0?0:t0}
const HC=16,hash=new Map();let stamp=0;const statics=[];
function addStatic(b){statics.push(b);const ex=b.a?Math.hypot(b.hw,b.hd):b.hw,ez=b.a?Math.hypot(b.hw,b.hd):b.hd;for(let ix=Math.floor((b.x-ex)/HC);ix<=Math.floor((b.x+ex)/HC);ix++)for(let iz=Math.floor((b.z-ez)/HC);iz<=Math.floor((b.z+ez)/HC);iz++){const k=ix*10007+iz;let a=hash.get(k);if(!a){a=[];hash.set(k,a)}a.push(b)}}
function nearStatic(x,z){stamp++;const out=[];const cx=Math.floor(x/HC),cz=Math.floor(z/HC);for(let ix=cx-1;ix<=cx+1;ix++)for(let iz=cz-1;iz<=cz+1;iz++){const a=hash.get(ix*10007+iz);if(a)for(const b of a)if(b.st!==stamp){b.st=stamp;out.push(b)}}return out}

/* ---------- world layout ---------- */
// 11 x 11 grid of dual carriageways, 150 m apart, in a 1.74 km square city
const G=[];for(let g=-750;g<=750;g+=150)G.push(g);const NG=G.length,EXT=870,HALF=7.5,LANE=[2.25,5.75];
const BOUNDS=[-EXT,...G,EXT];
const SEGS=[];for(let i=0;i<BOUNDS.length-1;i++)SEGS.push([BOUNDS[i]+(G.includes(BOUNDS[i])?HALF:0),BOUNDS[i+1]-(G.includes(BOUNDS[i+1])?HALF:0)]);
const WP=(axis,g,s,lat)=>axis==='x'?[s,g+lat]:[g+lat,s];
const PG={x0:-289.5,x1:-160.5,z0:160.5,z1:289.5,gap:[-236,-214]};
const BRK=[['x',-300,-225],['x',-300,-75],['x',-300,75],['z',150,-225],['z',150,-75],['z',150,75],['x',0,-225],['x',0,225],['z',-150,75],['z',-150,225],
  ['x',-600,-525],['x',-600,375],['z',450,-525],['z',450,525],['x',450,-375],['z',-450,-675],['x',750,225],['z',600,-75],['z',-600,375],['x',-450,675]];
const HOLES=[];
// districts: each 150 m block gets a character
const DIST=(x0,z0)=>x0===-300&&z0===150?'pg':x0===450&&z0===150?'lake':x0===-150&&z0===-450?'park':x0===-600&&z0===-150?'cricket':(x0>=300&&z0<=-300)?'tech':x0<=-450?'market':(z0>=300||x0>=450)?'res':'city';
const LABELS=[[525,225,'Lake'],[-75,-375,'City park'],[-525,-75,'Cricket ground'],[-225,225,'Practice ground'],[600,-600,'Tech park'],[-675,375,'Old market'],[225,600,'Residential'],[600,450,'Residential'],[0,-8,'Metro avenue']];

put('ground',prep(PL(2*EXT+900,2*EXT+900),0,-0.03,0,{rx:-PI/2}));
put('conc',prep(PL(PG.x1-PG.x0,PG.z1-PG.z0),(PG.x0+PG.x1)/2,0.004,(PG.z0+PG.z1)/2,{rx:-PI/2,su:8,sv:8}));
put('conc',prep(PL(22,3),-225,0.004,159,{rx:-PI/2,su:3,sv:.4}));

const TREEC=[0x3f7a34,0x4c8a3a,0x356b2e,0x5a9440,0x467d36,0x2f6a2c],FLOWER=[0xe2562b,0x9b6fd0,0xf08fb0,0xf2c230];
function tree(x,z,s=1){const h=rr(2.8,4)*s;put('vc',prep(CY(0.14*s,0.26*s,h,6),x,h/2,z,{c:0x5e4630}));const fl=rnd()<0.14?pick(FLOWER):null;
  for(let k=0;k<3;k++){const r=rr(1.5,2.4)*s;put('leaf',prep(ICO(r),x+rr(-1.1,1.1)*s,h+rr(0.3,1.5)*s,z+rr(-1.1,1.1)*s,{c:fl&&k<2?fl:pick(TREEC),ry:rnd()*3}))}}

for(const axis of['x','z'])for(const g of G)for(const[a,b]of SEGS){
  const len=b-a,mid=(a+b)/2;const[cx,cz]=WP(axis,g,mid,0);
  const ry=axis==='x'?0:PI/2;
  put('asph',prep(PL(len,15),0,0,0,{rx:-PI/2,su:len/12,sv:15/12}).rotateY(ry).translate(cx,0,cz));
  put('kerb',prep(BX(len,0.3,1),0,0.15,0,{su:len/3}).rotateY(ry).translate(cx,0,cz));
  addStatic(mkBox(cx,cz,axis==='x'?len:1,axis==='x'?1:len,0,'median'));
  for(const lat of[-7.2,7.2]){const[x,z]=WP(axis,g,mid,lat);put('paint',prep(PL(len,0.15),0,0.012,0,{rx:-PI/2}).rotateY(ry).translate(x,0,z))}
  for(let s=a+3;s<b-3;s+=7)for(const lat of[-4,4]){const[x,z]=WP(axis,g,s,lat);put('paint',prep(PL(3.2,0.14),0,0.012,0,{rx:-PI/2}).rotateY(ry).translate(x,0,z))}
  // street lights on the median
  for(let s=a+22;s<b-12;s+=45){const[x,z]=WP(axis,g,s,0);put('vc',prep(CY(0.07,0.11,8,6),x,4.15,z,{c:0x8d9095}));put('vc',prep(BX(axis==='x'?0.08:3.8,0.08,axis==='x'?3.8:0.08),x,8.1,z,{c:0x8d9095}));
    for(const sg of[-1,1]){const[lx,lz]=WP(axis,g,s,sg*1.9);put('vc',prep(BX(axis==='x'?0.6:0.28,0.12,axis==='x'?0.28:0.6),lx,8.02,lz,{c:0xeeeae0}))}}
  for(const lat of[-9,9]){
    let pieces=[[a,b]];
    if(axis==='x'&&g===150&&lat===9&&a<-225&&b>-225)pieces=[[a,PG.gap[0]],[PG.gap[1],b]];
    for(const[p0,p1]of pieces){const l=p1-p0,m=(p0+p1)/2;const[x,z]=WP(axis,g,m,lat);put('pave',prep(BX(l,0.18,3),0,0.09,0,{su:l/2.2,sv:3/2.2}).rotateY(ry).translate(x,0,z));addStatic(mkBox(x,z,axis==='x'?l:3,axis==='x'?3:l,0,'kerb'))}
    for(let s=a+7;s<b-7;s+=15){if(rnd()>0.6)continue;if(axis==='x'&&g===150&&lat===9&&s>PG.gap[0]-4&&s<PG.gap[1]+4)continue;const[x,z]=WP(axis,g,s,lat>0?lat+0.8:lat-0.8);tree(x,z)}
    // bus shelter now and then
    if(rnd()<0.12&&len>100){const s=mid+rr(-30,30);const[x,z]=WP(axis,g,s,lat>0?lat+0.6:lat-0.6);const w=axis==='x'?6:1.6,d=axis==='x'?1.6:6;
      put('vc',prep(BX(w+0.3,0.12,d+0.3),x,2.55,z,{c:0x2f7d4f}));for(const e of[-1,1]){const[px,pz]=WP(axis,g,s+e*2.8,lat>0?lat+0.6:lat-0.6);put('vc',prep(CY(0.05,0.05,2.5,6),px,1.3,pz,{c:0x9aa0a6}))}
      put('vc',prep(BX(axis==='x'?5:0.4,0.1,axis==='x'?0.4:5),x,0.65,z,{c:0x6b6f74}))}
  }
}
for(const axis of['x','z'])for(const g of G)for(const sgn of[-1,1]){const[x,z]=WP(axis,g,sgn*(EXT+0.4),0);put('kerb',prep(BX(axis==='x'?0.8:21,1.1,axis==='x'?21:0.8),x,0.55,z,{su:6}));addStatic(mkBox(x,z,axis==='x'?0.8:21,axis==='x'?21:0.8))}
// intersections, corners, zebras, stop lines, signals
G.forEach((X,i)=>G.forEach((Z,j)=>{
  put('asph',prep(PL(15,15),X,0,Z,{rx:-PI/2,su:1.25,sv:1.25}));
  for(const sx of[-1,1])for(const sz of[-1,1]){put('pave',prep(BX(3,0.18,3),X+sx*9,0.09,Z+sz*9));addStatic(mkBox(X+sx*9,Z+sz*9,3,3,0,'kerb'))}
  const grp=(i+j)&1;
  for(const axis of['x','z'])for(const dir of[1,-1]){
    const ry=axis==='x'?0:PI/2;const ls=axis==='x'?-dir:dir;const g=axis==='x'?Z:X,c=axis==='x'?X:Z;
    const zs=c-dir*(HALF+2);
    for(let lat=-6.75;lat<=6.8;lat+=1){if(Math.abs(lat)<0.8)continue;const[x,z]=WP(axis,g,zs,lat);put('paint',prep(PL(3,0.5),0,0.013,0,{rx:-PI/2}).rotateY(ry).translate(x,0,z))}
    const[sx,sz]=WP(axis,g,c-dir*(HALF+4.3),ls*4);put('paint',prep(PL(0.4,7),0,0.013,0,{rx:-PI/2}).rotateY(ry).translate(sx,0,sz));
    const dx=axis==='x'?dir:0,dz=axis==='x'?0:dir;const lx=dz,lz=-dx;
    const cxp=X-dx*9+lx*9,czp=Z-dz*9+lz*9;
    put('vc',prep(CY(0.08,0.08,3.7,6),cxp,2.0,czp,{c:0x55585c}));
    put('vc',prep(BX(0.36,1.12,0.36),cxp,3.45,czp,{c:0x18191b}));
    ['R','A','G'].forEach((col,k)=>put(`s${grp}${axis}${col}`,prep(BX(0.24,0.24,0.24),cxp-dx*0.13,3.81-k*0.36,czp-dz*0.13)));
  }
}));
for(const[axis,g,s]of BRK){const ry=axis==='x'?0:PI/2;for(const lat of[-4,4]){const[x,z]=WP(axis,g,s,lat);put('brk',prep(BX(1.8,0.12,7),0,0.06,0,{su:1,sv:3}).rotateY(ry).translate(x,0,z))}}
for(let n=0;n<110;n++){const axis=pick(['x','z']),g=pick(G),seg=pick(SEGS);if(seg[1]-seg[0]<40)continue;const s=rr(seg[0]+14,seg[1]-14);if(BRK.some(b=>b[0]===axis&&b[1]===g&&Math.abs(b[2]-s)<14))continue;const lat=pick([-1,1])*pick(LANE)+rr(-0.6,0.6);const[x,z]=WP(axis,g,s,lat);HOLES.push({x,z,t:0});put('vc',prep(CY(rr(0.5,0.8),0.6,0.03,9),x,0.012,z,{c:0x26272a}))}
// metro viaduct along z = 0, with a station
for(let s=-EXT+15;s<=EXT-15;s+=30){if(G.some(X=>Math.abs(X-s)<14))continue;put('vc',prep(CY(0.5,0.5,9,10),s,4.5,0,{c:0xcfcac0}));put('vc',prep(BX(1.7,1.1,6.5),s,9.4,0,{c:0xc9c4ba}));addStatic(mkBox(s,0,1,1))}
for(let s=-EXT-15;s<EXT+15;s+=60){put('vc',prep(BX(60,1.4,8),s+30,10.6,0,{c:0xd6d1c7}));for(const z of[-3.9,3.9])put('vc',prep(BX(60,0.9,0.2),s+30,11.7,z,{c:0xbdb8ae}))}
put('vc',prep(BX(68,1.3,15),-75,10.5,0,{c:0xd9d4ca}));put('vc',prep(BX(70,0.35,16),-75,16.3,0,{c:0x7b3fa0}));for(const x of[-105,-90,-75,-60,-45])for(const z of[-7.2,7.2])put('vc',prep(CY(0.12,0.12,5,6),x,13.7,z,{c:0x9a9da2}));
for(const z of[-7.4,7.4])put('glass',prep(BX(60,2.6,0.12),-75,12.6,z,{c:0xffffff}));

// buildings
const SIGNS=['Sai Tiffins','Ganesh Bakery','Medicals 24x7','Mobiles & Recharge','Tea & Snacks','Silk Sarees','Tyre Works','Fresh Flowers','Tiffin Centre','Hardware Stores','Darshini Café','Fruits & Juice','Xerox & Prints','Sweets & Chats'];
const SIGNCOL=[['#c62828','#fff'],['#1565c0','#fff'],['#2e7d32','#fff'],['#fbc02d','#222'],['#6a1b9a','#fff'],['#ef6c00','#fff'],['#00838f','#fff']];
const signTex=SIGNS.map((t,i)=>ctex(256,48,(g)=>{const[bg,fg]=SIGNCOL[i%SIGNCOL.length];g.fillStyle=bg;g.fillRect(0,0,256,48);g.fillStyle='rgba(255,255,255,.18)';g.fillRect(0,0,256,4);g.fillStyle=fg;g.font='bold 26px Barlow,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,25)},false));
signTex.forEach((t,i)=>M['sign'+i]=MAT({map:t,emissive:lc(0x111111)}));
const PAST=[0xe8d8b9,0xf1e3c6,0xd9c7a3,0xcfd8dc,0xf0c9a0,0xe6b8a2,0xf6efe1,0xd8a48f,0xa7c4d9,0xe9e2d0,0xf3d6d6,0xd6e3c3,0xc9e0d6,0xf2dca0];
function bldGeo(w,h,d){const g=BX(w,h,d).toNonIndexed();const uv=g.attributes.uv;const sc=[[d,h],[d,h],[0,0],[0,0],[w,h],[w,h]];for(let f=0;f<6;f++)for(let k=0;k<6;k++){const i=f*6+k;uv.setXY(i,uv.getX(i)*sc[f][0]/4,uv.getY(i)*sc[f][1]/3.4)}return g}
function building(cx,cz,bw,bd,h,kind,col){const g=bldGeo(bw,h,bd);g.translate(cx,h/2,cz);paint(g,col);put(kind,g);
  if(kind==='glass'){put('vc',prep(BX(bw*0.62,2.6,bd*0.62),cx,h+1.3,cz,{c:0xc9d1d8}));return}
  put('vc',prep(BX(bw+0.24,0.45,bd+0.24),cx,h+0.1,cz,{c:new THREE.Color(col).multiplyScalar(0.82).getHex()}));
  if(rnd()<0.7){const n=rnd()<0.4?2:1;for(let k=0;k<n;k++){const tx=cx+rr(-bw/2+1,bw/2-1),tz=cz+rr(-bd/2+1,bd/2-1);put('vc',prep(BX(1.5,0.5,1.5),tx,h+0.5,tz,{c:0x9a958c}));put('vc',prep(CY(0.62,0.62,1.3,8),tx,h+1.4,tz,{c:0x1c1e21}))}}}
const E=[];for(let e=-900;e<=900;e+=150)E.push(e);const LIM=EXT-8;
const STYLE={
  city:()=>{const r=rnd();const h=r<0.55?rr(7,14):r<0.9?rr(14,26):rr(30,58);return{w:rr(9,17),d:rr(10,18),h,kind:h>29?'glass':rnd()<0.5?'bldA':'bldB',col:h>29?0xffffff:pick(PAST),sign:0.6,gap:rr(0.4,3)}},
  market:()=>{const h=rr(6,12.5);return{w:rr(6,11),d:rr(10,16),h,kind:rnd()<0.6?'bldB':'bldA',col:pick(PAST),sign:0.85,gap:rr(0,1.2),shop:0.8}},
  tech:()=>{const r=rnd();const h=r<0.7?rr(36,88):rr(15,26);return{w:rr(18,32),d:rr(16,26),h,kind:h>30?'glass':'bldA',col:h>30?pick([0xffffff,0xe6f0f7,0xdfe8e2]):pick(PAST),sign:0,gap:rr(5,14)}},
  res:()=>({w:rr(8,12),d:rr(9,13),h:rr(6,10.5),kind:'bldB',col:pick(PAST),sign:0.08,gap:rr(2,5),setback:2.6,wall:true,tree:0.6}),
};
for(let ci=0;ci<E.length-1;ci++)for(let cj=0;cj<E.length-1;cj++){
  const x0=E[ci],x1=E[ci+1],z0=E[cj],z1=E[cj+1];const kind=DIST(x0,z0);const mx=(x0+x1)/2,mz=(z0+z1)/2;
  if(kind==='pg')continue;
  if(kind==='lake'){put('lawn',prep(PL(127,127),mx,0.01,mz,{rx:-PI/2,su:6,sv:6}));put('water',prep(new THREE.CircleGeometry(52,40),mx,0.05,mz,{rx:-PI/2}));put('pave',prep(new THREE.RingGeometry(52,55,40),mx,0.04,mz,{rx:-PI/2}));
    for(let a=0;a<2*PI;a+=PI/14)tree(mx+Math.cos(a)*58,mz+Math.sin(a)*58,rr(0.9,1.2));tree(mx+8,mz-6,1.1);tree(mx+3,mz-2,0.9);put('lawn',prep(new THREE.CircleGeometry(9,16),mx+6,0.07,mz-4,{rx:-PI/2}));continue}
  if(kind==='park'){put('lawn',prep(PL(127,127),mx,0.01,mz,{rx:-PI/2,su:6,sv:6}));put('pave',prep(PL(127,4),mx,0.03,mz,{rx:-PI/2,su:30,sv:1}));put('pave',prep(PL(4,127),mx,0.03,mz,{rx:-PI/2,su:1,sv:30}));
    for(let n=0;n<60;n++){const x=mx+rr(-58,58),z=mz+rr(-58,58);if(Math.abs(x-mx)<5||Math.abs(z-mz)<5)continue;tree(x,z,rr(1,1.5))}
    put('vc',prep(CY(5,5,0.8,16),mx,0.4,mz,{c:0xd8d2c4}));for(let k=0;k<8;k++){const a=k/8*2*PI;put('vc',prep(CY(0.18,0.18,4,6),mx+Math.cos(a)*4.4,2.6,mz+Math.sin(a)*4.4,{c:0xf0ece2}))}put('vc',prep(new THREE.ConeGeometry(6,2.6,8),mx,5.9,mz,{c:0xb3412c}));continue}
  if(kind==='cricket'){put('lawn',prep(PL(127,127),mx,0.01,mz,{rx:-PI/2,su:6,sv:6}));put('vc',prep(BX(3,0.02,22),mx,0.03,mz,{c:0xc8b48a}));put('paint',prep(new THREE.RingGeometry(52,52.6,48),mx,0.04,mz,{rx:-PI/2}));
    building(mx,mz-58,30,8,7,'bldB',0xf3efe6);for(const s of[-1,1])put('vc',prep(BX(8,4,0.3),mx,2,mz+s*55,{c:0xf6f6f2}));continue}
  const st=STYLE[kind];
  const rd={s:G.includes(z0),n:G.includes(z1),w:G.includes(x0),e:G.includes(x1)};
  const sides=[];
  if(rd.s)sides.push(['s',Math.max(-LIM,x0+(rd.w?12:0)),Math.min(LIM,x1-(rd.e?12:0))]);
  if(rd.n)sides.push(['n',Math.max(-LIM,x0+(rd.w?12:0)),Math.min(LIM,x1-(rd.e?12:0))]);
  if(rd.w)sides.push(['w',Math.max(-LIM,z0+(rd.s?32:0)),Math.min(LIM,z1-(rd.n?32:0))]);
  if(rd.e)sides.push(['e',Math.max(-LIM,z0+(rd.s?32:0)),Math.min(LIM,z1-(rd.n?32:0))]);
  for(const[side,s0,s1]of sides){let cur=s0;while(cur+6<s1){const o=st();let w=o.w;if(cur+w>s1)w=s1-cur;if(w<5.5)break;const d=o.d,h=o.h,sb=11.5+(o.setback||0);
    const m=cur+w/2;let cx,cz,bw,bd,ry,fx,fz,wx,wz;
    if(side==='s'){cx=m;cz=z0+sb+d/2;bw=w;bd=d;ry=PI;fx=m;fz=z0+sb-0.07;wx=m;wz=z0+11.6}
    else if(side==='n'){cx=m;cz=z1-sb-d/2;bw=w;bd=d;ry=0;fx=m;fz=z1-sb+0.07;wx=m;wz=z1-11.6}
    else if(side==='w'){cz=m;cx=x0+sb+d/2;bw=d;bd=w;ry=-PI/2;fz=m;fx=x0+sb-0.07;wx=x0+11.6;wz=m}
    else{cz=m;cx=x1-sb-d/2;bw=d;bd=w;ry=PI/2;fz=m;fx=x1-sb+0.07;wx=x1-11.6;wz=m}
    building(cx,cz,bw,bd,h,o.kind,o.col);addStatic(mkBox(cx,cz,bw,bd,0,'wall'));
    if(o.shop&&rnd()<o.shop)put('shop',prep(BX(w-0.4,3.1,0.12),0,0,0,{su:(w-0.4)/4}).rotateY(ry).translate(fx,1.6,fz));
    if(h<30&&rnd()<o.sign){const sw=Math.min(w-1.5,7.5);put('sign'+Math.floor(rnd()*SIGNS.length),prep(BX(sw,1.15,0.1)).rotateY(ry).translate(fx,3.9,fz))}
    if(h<30&&o.sign>0.1&&rnd()<0.5){const aw=prep(BX(w*0.8,0.08,1.5),0,0,0.75,{c:pick([0xd9472b,0x2a7fbf,0xe3a21a,0x3a9a5b,0x8e44ad]),rx:0.25});aw.rotateY(ry);aw.translate(fx,2.9,fz);put('vc',aw)}
    if(o.wall){const wg=prep(BX(w+o.gap,1.25,0.22),0,0,0,{c:pick([0xe9dcc3,0xd9c7a3,0xf0e6d6,0xc7b299])});wg.rotateY(ry);wg.translate(wx,0.62,wz);put('vc',wg)}
    if(o.tree&&rnd()<o.tree){const t=cur+w+o.gap/2;const p=side==='s'?[t,z0+16]:side==='n'?[t,z1-16]:side==='w'?[x0+16,t]:[x1-16,t];tree(p[0],p[1],0.9)}
    cur+=w+o.gap}}
  // inside the block
  const inner=n=>{for(let k=0;k<n;k++){const o=st();building(mx+rr(-24,24),mz+rr(-24,24),Math.min(o.w,22),Math.min(o.d,22),kind==='tech'?o.h:o.h*rr(1,1.6),o.kind,o.col)}};
  if(kind==='city')inner(3);else if(kind==='tech'){inner(3);for(let k=0;k<14;k++)tree(mx+rr(-50,50),mz+rr(-50,50))}else if(kind==='market')inner(6);else{inner(3);for(let k=0;k<12;k++)tree(mx+rr(-50,50),mz+rr(-50,50))}
}

// practice ground props
const CONES=[];
function cone(x,z){CONES.push([x,z]);put('vc',prep(CY(0.05,0.27,0.75,10),x,0.38,z,{c:0xff6a00}));put('vc',prep(CY(0.13,0.17,0.12,10),x,0.45,z,{c:0xffffff}));put('vc',prep(BX(0.6,0.04,0.6),x,0.02,z,{c:0xff6a00}));addStatic(mkBox(x,z,0.5,0.5,0,'cone'))}
function line(x,z,w,d){put('paint',prep(PL(w,d),x,0.014,z,{rx:-PI/2}))}
function rect(x,z,w,d,t=0.15){line(x,z-d/2,w,t);line(x,z+d/2,w,t);line(x-w/2,z,t,d);line(x+w/2,z,t,d)}
const GATES=[[-244,182],[-236,197],[-244,212],[-236,227],[-244,242],[-236,257]];
for(const[gx,gz]of GATES){cone(gx-2.4,gz);cone(gx+2.4,gz)}
for(let z=186;z<=216;z+=3){cone(-201.9,z);cone(-198.1,z)}
rect(-270,172,3,5.2);rect(-270,205,5,9);rect(-240,276,5,8);
const BAYX=i=>-188+i*2.7;
for(let i=0;i<=9;i++)line(-189.35+i*2.7,280.75,0.15,5.5);line(-177.2,283.5,24.3,0.15);
for(const x of[-286,-164])for(let z=170;z<=266;z+=16){tree(x,z,0.9);addStatic(mkBox(x,z,0.6,0.6,0,'wall'))}
/* ---------- vehicle geometry ---------- */
const BODY={
  hatch:{L:3.75,W:1.68,belt:0.95,nose:0.8,hoodZ:1.05,roofY:1.5,roofF:0.2,roofR:-1.45,rearZ:-1.74,wz:1.22,wr:0.37},
  sedan:{L:4.4,W:1.72,belt:0.93,nose:0.78,hoodZ:1.22,roofY:1.45,roofF:0.38,roofR:-0.95,rearZ:-1.42,wz:1.36,wr:0.37},
  suv:{L:4.3,W:1.8,belt:1.08,nose:0.98,hoodZ:1.2,roofY:1.72,roofF:0.5,roofR:-1.85,rearZ:-2.02,wz:1.38,wr:0.42},
};
function bodyParts(t,col,glassCol=0x1e2a33){const L=t.L/2,yb=0.3,p=[];
  p.push(prep(prof([[-L+0.05,yb],{arc:[-t.wz,0.33,t.wr]},{arc:[t.wz,0.33,t.wr]},[L-0.08,yb+0.02],[L,yb+0.22],[L-0.02,t.nose],[L-0.32,t.nose+0.07],[t.hoodZ,t.belt+0.03],[-L+0.25,t.belt],[-L+0.02,t.belt-0.12],[-L,yb+0.16]],t.W,0.06),0,0,0,{c:col}));
  p.push(prep(prof([[t.rearZ,t.belt-0.03],[t.hoodZ+0.02,t.belt-0.02],[t.roofF,t.roofY-0.02],[t.roofR,t.roofY-0.02]],t.W*0.87,0.05),0,0,0,{c:glassCol}));
  p.push(prep(prof([[t.roofR-0.02,t.roofY-0.05],[t.roofF+0.03,t.roofY-0.05],[t.roofF-0.06,t.roofY+0.03],[t.roofR+0.04,t.roofY+0.03]],t.W*0.86,0.03),0,0,0,{c:col}));
  return p}
function carGeo(col,kind='hatch'){const t=BODY[kind],L=t.L/2,p=bodyParts(t,col);
  p.push(prep(BX(t.W+0.02,0.16,t.L*0.98),0,0.36,0,{c:0x202124}));
  for(const sx of[-1,1])for(const sz of[-1,1]){p.push(prep(CY(0.33,0.33,0.22,14),sx*t.W*0.42,0.33,sz*t.wz,{rz:PI/2,c:0x151515}));p.push(prep(CY(0.2,0.2,0.23,10),sx*t.W*0.42,0.33,sz*t.wz,{rz:PI/2,c:0x9aa0a6}))}
  for(const sx of[-1,1]){p.push(prep(BX(0.36,0.11,0.05),sx*t.W*0.32,t.nose-0.1,L-0.02,{c:0xfff6d8}));p.push(prep(BX(0.32,0.12,0.05),sx*t.W*0.35,t.belt-0.1,-L+0.01,{c:0xb3141a}))}
  p.push(prep(BX(0.5,0.12,0.03),0,0.52,L+0.01,{c:0xf2f2ee}));p.push(prep(PL(t.W+0.3,t.L+0.3),0,0.02,0,{rx:-PI/2,c:0x1a1a1a}));return merge(p)}
function autoGeo(){const p=[];p.push(prep(prof([[-1.2,0.28],[1.1,0.28],[1.28,0.55],[1.22,0.92],[0.85,0.98],[-1.2,0.95]],1.32,0.05),0,0,0,{c:0x1f7a3e}));
  p.push(prep(BX(1.32,0.42,1.25),0,1.17,-0.55,{c:0xf2c200}));p.push(prep(BX(0.86,0.72,0.42),0,1.3,0.98,{c:0xf2c200}));p.push(prep(BX(0.8,0.5,0.05),0,1.5,1.2,{c:0x2b3a44}));
  const cn=new THREE.CylinderGeometry(0.69,0.69,2.25,14,1,false,-PI/2,PI);cn.rotateX(-PI/2);cn.scale(1,0.55,1);p.push(prep(cn,0,1.62,-0.1,{c:0x141414}));
  p.push(prep(BX(1.36,0.05,2.25),0,1.62,-0.1,{c:0x141414}));p.push(prep(BX(0.18,0.12,0.06),0,1.0,1.28,{c:0xfff6d8}));
  p.push(prep(CY(0.24,0.24,0.14,10),0,0.24,1.0,{rz:PI/2,c:0x111111}));for(const sx of[-1,1])p.push(prep(CY(0.24,0.24,0.14,10),sx*0.58,0.24,-0.8,{rz:PI/2,c:0x111111}));
  p.push(prep(PL(1.5,2.7),0,0.02,0,{rx:-PI/2,c:0x1a1a1a}));return merge(p)}
function bikeGeo(shirt,helm){const p=[];p.push(prep(BX(0.32,0.42,1.55),0,0.62,0,{c:0x2a2a2e}));for(const z of[-0.65,0.65])p.push(prep(CY(0.3,0.3,0.1,12),0,0.3,z,{rz:PI/2,c:0x111111}));
  p.push(prep(BX(0.36,0.2,0.7),0,0.92,-0.2,{c:0x151515}));p.push(prep(BX(0.42,0.42,0.3),0,1.0,-0.15,{c:0x2f3a52}));p.push(prep(BX(0.46,0.6,0.3),0,1.42,-0.1,{c:shirt}));p.push(prep(new THREE.SphereGeometry(0.17,10,8),0,1.9,-0.05,{c:helm}));p.push(prep(BX(0.62,0.05,0.05),0,1.2,0.5,{c:0x888888}));
  p.push(prep(BX(0.14,0.1,0.04),0,0.9,0.78,{c:0xfff6d8}));p.push(prep(PL(0.7,2),0,0.02,0,{rx:-PI/2,c:0x1a1a1a}));return merge(p)}
function busGeo(col,band){const p=[];p.push(prep(prof([[-5.25,0.45],{arc:[-3.6,0.5,0.55]},{arc:[3.4,0.5,0.55]},[5.25,0.45],[5.3,1.0],[5.15,2.9],[4.9,3.05],[-5.2,3.05],[-5.25,2.9]],2.5,0.08),0,0,0,{c:col}));
  p.push(prep(BX(2.54,0.95,9.6),0,2.3,-0.1,{c:0x22303a}));p.push(prep(BX(2.2,1.1,0.06),0,2.3,5.24,{c:0x22303a}));p.push(prep(BX(2.54,0.25,10.3),0,1.05,0,{c:band}));
  p.push(prep(BX(1.4,0.22,0.06),0,2.95,5.22,{c:0x111111}));p.push(prep(BX(1.6,0.3,3),0,3.2,-1,{c:0xd9dde0}));
  for(const sx of[-1,1]){p.push(prep(BX(0.3,0.15,0.06),sx*0.9,0.8,5.27,{c:0xfff6d8}));for(const z of[-3.6,3.4])p.push(prep(CY(0.5,0.5,0.3,12),sx*1.08,0.5,z,{rz:PI/2,c:0x111111}))}
  p.push(prep(PL(2.8,10.8),0,0.02,0,{rx:-PI/2,c:0x1a1a1a}));return merge(p)}
function pedGeo(col){const p=[];p.push(prep(BX(0.36,0.86,0.22),0,0.43,0,{c:0x2f3540}));p.push(prep(BX(0.46,0.62,0.26),0,1.17,0,{c:col}));p.push(prep(new THREE.SphereGeometry(0.13,10,8),0,1.62,0,{c:0x8a5a3c}));p.push(prep(BX(0.26,0.07,0.24),0,1.74,0,{c:0x141414}));return merge(p)}
function cowGeo(){const p=[];p.push(prep(BX(0.75,0.75,1.7),0,1.05,0,{c:0xefebe2}));for(const sx of[-1,1])for(const sz of[-1,1])p.push(prep(BX(0.15,0.72,0.15),sx*0.26,0.36,sz*0.65,{c:0xe6e1d6}));
  p.push(prep(BX(0.36,0.42,0.55),0,1.35,1.02,{c:0xefebe2}));p.push(prep(BX(0.06,0.25,0.06),0.13,1.68,0.95,{c:0x8a7a60}));p.push(prep(BX(0.06,0.25,0.06),-0.13,1.68,0.95,{c:0x8a7a60}));p.push(prep(BX(0.4,0.25,0.45),0,1.5,0.45,{c:0xe9e4d9}));return merge(p)}
const CARCOL=[0xd8d8d8,0xb02a2a,0x2d4f8a,0x7d7d7d,0xf2f2f2,0x1d1d1d,0x8a6d3b,0x3c6e71,0xc9c2b2,0x5b2a6e];
const CARKIND=['hatch','sedan','hatch','suv','sedan','hatch','suv','hatch','sedan','hatch'];
for(let i=0;i<9;i++){if(i===4)continue;const g=carGeo(CARCOL[i%10],i%2?'hatch':'sedan');const a=i%3===0?0:PI;g.rotateY(a);g.translate(BAYX(i),0,280.75);put('vc',g);addStatic(mkBox(BAYX(i),280.75,1.75,4.2,a,'veh'))}
put('vc',prep(BX(0.12,2.4,0.12),-228,1.2,163,{c:0x555555}));put('vc',prep(BX(0.12,2.4,0.12),-222,1.2,163,{c:0x555555}));
const pgTex=ctex(256,64,g=>{g.fillStyle='#1f4f8f';g.fillRect(0,0,256,64);g.fillStyle='#fff';g.font='bold 24px Barlow,Arial';g.textAlign='center';g.fillText('DRIVING PRACTICE GROUND',128,40)},false);
M.pg=MAT({map:pgTex});put('pg',prep(BX(7,1.6,0.1),-225,2.6,163,{ry:PI}));

// build the merged static meshes
for(const t in B){const k=t.split('|')[0];if(/^s[01][xz][RAG]$/.test(k)&&!M[k])M[k]=new THREE.MeshBasicMaterial({color:lc(0x222222)});
  const mesh=new THREE.Mesh(merge(B[t]),M[k]);mesh.matrixAutoUpdate=false;mesh.receiveShadow=HI&&k!=='water';mesh.castShadow=HI&&CAST.has(k);scene.add(mesh)}
for(const k in B)delete B[k];
const metro=new THREE.Group();for(let k=0;k<3;k++){const m=new THREE.Mesh(merge([prep(BX(3,3.1,19),0,13,k*19.6,{c:0xe9e6ef}),prep(BX(3.04,0.8,18.6),0,13.6,k*19.6,{c:0x2b2f3a}),prep(BX(3.04,0.4,19),0,12.2,k*19.6,{c:0x7b3fa0})]),M.veh);m.castShadow=HI;metro.add(m)}
metro.rotation.y=PI/2;scene.add(metro);

/* ---------- player car (compact turbo SUV, right-hand drive) ---------- */
const PAINTS={black:[0x0b0b0d,'Midnight black'],white:[0xe8e8e3,'Pearl white'],red:[0x9a1c1c,'Flame red'],blue:[0x1f3f78,'Ocean blue'],grey:[0x5a5e63,'Storm grey'],copper:[0x8a5636,'Copper']};
const carG=new THREE.Group();scene.add(carG);
const paintM=new THREE.MeshPhysicalMaterial({color:lc(0x0b0b0d),metalness:0.45,roughness:0.34,clearcoat:0.7,clearcoatRoughness:0.08,envMapIntensity:0.85});
const glass=new THREE.MeshPhysicalMaterial({color:lc(0x10161b),metalness:0.1,roughness:0.04,envMapIntensity:1.6,clearcoat:1});
const chrome=new THREE.MeshStandardMaterial({color:lc(0xd5d8dc),metalness:1,roughness:0.18,envMapIntensity:1.4});
const alloyM=new THREE.MeshStandardMaterial({color:lc(0xaab0b6),metalness:0.85,roughness:0.28});
const darkM=new THREE.MeshStandardMaterial({color:lc(0x18191b),roughness:0.6});
const cladM=new THREE.MeshStandardMaterial({color:lc(0x232427),roughness:0.85});
const tyreM=new THREE.MeshStandardMaterial({color:lc(0x121212),roughness:0.95});
const lampM=new THREE.MeshBasicMaterial({color:lc(0xfdf8ec)});
const tailM=new THREE.MeshBasicMaterial({color:lc(0x6a0d10)});
const revM=new THREE.MeshBasicMaterial({color:lc(0x777777)});
const indML=new THREE.MeshBasicMaterial({color:lc(0x6a3d00)}),indMR=new THREE.MeshBasicMaterial({color:lc(0x6a3d00)});
const plateM=new THREE.MeshStandardMaterial({color:lc(0xf4f4f0),roughness:0.5});
function add(par,geo,mat,x,y,z,rx=0,ry=0,rz=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=HI;par.add(m);return m}
function setPaint(k){save.paint=PAINTS[k]?k:'black';paintM.color.copy(lc(PAINTS[save.paint][0]))}
const PC={L:3.99,W:1.76,belt:1.02,nose:0.95,hoodZ:0.82,roofY:1.57,roofF:0.02,roofR:-1.58,rearZ:-1.9,wz:1.25,wr:0.41};
const ext=new THREE.Group();carG.add(ext);
{const t=PC,L=t.L/2;
  add(ext,prof([[-L+0.05,0.34],{arc:[-t.wz,0.33,t.wr]},{arc:[t.wz,0.33,t.wr]},[L-0.06,0.36],[L,0.55],[L-0.01,t.nose-0.05],[L-0.12,t.nose+0.04],[L-0.5,t.nose+0.09],[t.hoodZ,t.belt+0.04],[t.hoodZ-0.03,0.62],[-1.75,0.62],[-1.75,t.belt+0.02],[-L+0.02,t.belt-0.1],[-L,0.5]],t.W,0.07),paintM,0,0,0);
  for(const sx of[-1,1])add(ext,BX(0.07,t.belt-0.6,t.hoodZ+1.75),paintM,sx*0.845,(t.belt+0.6)/2,(t.hoodZ-1.75)/2);
  add(ext,prof([[t.rearZ,t.belt-0.02],[t.hoodZ+0.03,t.belt-0.01],[t.roofF,t.roofY-0.03],[t.roofR,t.roofY-0.03]],1.56,0.05),glass,0,0,0);
  add(ext,prof([[t.roofR-0.04,t.roofY-0.06],[t.roofF+0.04,t.roofY-0.06],[t.roofF-0.08,t.roofY+0.03],[t.roofR+0.06,t.roofY+0.03]],1.58,0.03),paintM,0,0,0);
  // pillars
  const aLen=Math.hypot(t.roofF-t.hoodZ,t.roofY-t.belt),aAng=Math.atan2(t.roofF-t.hoodZ,t.roofY-t.belt);
  for(const sx of[-1,1]){add(ext,BX(0.05,aLen,0.065),darkM,sx*0.765,(t.belt+t.roofY)/2,(t.hoodZ+t.roofF)/2,aAng);add(ext,BX(0.06,0.53,0.14),darkM,sx*0.785,1.29,-0.5);
    add(ext,BX(0.05,0.05,1.45),chrome,sx*0.66,t.roofY+0.07,-0.8);for(const z of[-1.45,-0.15])add(ext,BX(0.05,0.07,0.05),darkM,sx*0.66,t.roofY+0.04,z);
    add(ext,BX(0.02,0.03,0.16),chrome,sx*0.885,0.92,0.15);add(ext,BX(0.02,0.03,0.16),chrome,sx*0.885,0.92,-0.75)}
  // cladding: sill strips, wheel-well liners, bumpers
  for(const[z0,z1]of[[-L+0.03,-t.wz-0.47],[-t.wz+0.47,t.wz-0.47],[t.wz+0.47,L-0.03]])add(ext,BX(1.8,0.17,z1-z0),cladM,0,0.43,(z0+z1)/2);
  for(const z of[-t.wz,t.wz]){const s=new THREE.Shape();s.moveTo(z-0.48,0.33);s.absarc(z,0.33,0.48,PI,0,true);s.lineTo(z+0.41,0.33);s.absarc(z,0.33,0.41,0,PI,false);const g=new THREE.ExtrudeGeometry(s,{depth:1.82,bevelEnabled:false,curveSegments:12});g.translate(0,0,-0.91);g.rotateY(-PI/2);add(ext,g,cladM,0,0,0)}
  add(ext,BX(1.62,0.2,0.08),cladM,0,0.44,L+0.01);add(ext,BX(1.6,0.24,0.08),cladM,0,0.46,-L-0.01);
  // face: grille, split lamps, slim DRLs
  add(ext,BX(1.06,0.3,0.05),new THREE.MeshStandardMaterial({color:lc(0x0b0b0c),roughness:0.4,metalness:0.4}),0,0.72,L-0.005);
  add(ext,BX(1.12,0.035,0.05),chrome,0,0.885,L-0.004);add(ext,BX(1.12,0.035,0.05),chrome,0,0.56,L+0.01);
  for(const sx of[-1,1]){add(ext,BX(0.4,0.045,0.05),lampM,sx*0.58,0.93,L-0.03);add(ext,BX(0.28,0.15,0.05),darkM,sx*0.66,0.72,L-0.01);add(ext,BX(0.18,0.09,0.03),lampM,sx*0.66,0.72,L+0.02);
    add(ext,BX(0.12,0.05,0.05),sx>0?indML:indMR,sx*0.72,0.6,L+0.01);
    add(ext,BX(0.34,0.12,0.05),tailM,sx*0.62,0.98,-L-0.005);add(ext,BX(0.1,0.24,0.05),tailM,sx*0.8,0.9,-L);add(ext,BX(0.12,0.05,0.05),sx>0?indML:indMR,sx*0.64,0.89,-L-0.01);
    add(ext,BX(0.12,0.06,0.04),revM,sx*0.4,0.5,-L-0.04);
    add(ext,BX(0.2,0.13,0.12),paintM,sx*0.97,1.13,0.6);add(ext,BX(0.04,0.11,0.1),glass,sx*1.07,1.13,0.58);add(ext,BX(0.05,0.03,0.08),sx>0?indML:indMR,sx*1.03,1.11,0.66)}
  add(ext,BX(0.85,0.03,0.04),tailM,0,0.99,-L-0.004);
  add(ext,BX(0.52,0.13,0.02),plateM,0,0.6,L+0.03);add(ext,BX(0.52,0.13,0.02),plateM,0,0.74,-L-0.02)}
const ws={visible:true};
const shadow=new THREE.Mesh(PL(2.1,4.4),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:HI?0.22:0.32,depthWrite:false}));shadow.rotation.x=-PI/2;shadow.position.y=0.02;carG.add(shadow);
const wheels=[];
for(const sx of[-1,1])for(const sz of[-1,1]){const piv=new THREE.Group();piv.position.set(sx*0.78,0.33,sz*PC.wz);carG.add(piv);const sp=new THREE.Group();piv.add(sp);
  add(sp,CY(0.33,0.33,0.215,24),tyreM,0,0,0,0,0,PI/2);add(sp,CY(0.235,0.235,0.222,20),darkM,0,0,0,0,0,PI/2);
  for(let k=0;k<5;k++)add(sp,BX(0.232,0.42,0.06),alloyM,0,0,0,k*2*PI/5);add(sp,CY(0.06,0.06,0.236,10),alloyM,0,0,0,0,0,PI/2);wheels.push({piv,sp,front:sz>0})}
// interior (only visible from the driver's seat)
const intr=new THREE.Group();carG.add(intr);
const dashM=new THREE.MeshStandardMaterial({color:lc(0x1d1d20),roughness:0.8});const trimM=new THREE.MeshStandardMaterial({color:lc(0x3a3632),roughness:0.9});
add(intr,BX(1.7,0.22,0.5),dashM,0,0.9,0.9);add(intr,BX(0.46,0.1,0.22),dashM,-0.36,1.03,0.82);
add(intr,BX(0.34,0.21,0.03),new THREE.MeshBasicMaterial({map:ctex(256,160,(g,w,h)=>{g.fillStyle='#0d1820';g.fillRect(0,0,w,h);g.strokeStyle='#2c4a5e';g.lineWidth=9;for(const v of[50,130,210]){g.beginPath();g.moveTo(v,0);g.lineTo(v,h);g.stroke()}for(const v of[40,120]){g.beginPath();g.moveTo(0,v);g.lineTo(w,v);g.stroke()}g.strokeStyle='#4aa3ff';g.lineWidth=5;g.beginPath();g.moveTo(130,160);g.lineTo(130,40);g.lineTo(210,40);g.stroke();g.fillStyle='#ffc400';g.beginPath();g.arc(130,118,7,0,7);g.fill();g.fillStyle='#0d1820cc';g.fillRect(0,0,w,26);g.fillStyle='#e8eef2';g.font='bold 16px Barlow,Arial';g.fillText('AURAGIKA DRIVE',10,19)},false)}),0,1.06,0.66);
add(intr,BX(0.4,0.06,0.02),new THREE.MeshBasicMaterial({color:lc(0x0a3550)}),-0.36,1.0,0.705);
for(const sx of[-1,1])add(intr,BX(0.06,0.42,2.3),trimM,sx*0.82,0.82,-0.55);
add(intr,BX(1.5,0.02,1.62),new THREE.MeshStandardMaterial({color:lc(0xb9b2a6),roughness:1}),0,1.52,-0.8);
add(intr,BX(0.5,0.62,0.12),trimM,0.36,0.95,-0.45,-0.12);add(intr,BX(0.26,0.18,0.1),trimM,0.36,1.36,-0.5);
add(intr,BX(0.22,0.2,0.7),dashM,0,0.72,0.25);add(intr,BX(1.62,0.02,2.6),dashM,0,0.64,-0.5);

const sw=new THREE.Group();sw.position.set(-0.36,0.93,0.5);sw.rotation.x=-0.42;sw.scale.setScalar(0.92);intr.add(sw);const swIn=new THREE.Group();sw.add(swIn);
const swM=new THREE.MeshStandardMaterial({color:lc(0x151515),roughness:0.7});
add(swIn,new THREE.TorusGeometry(0.19,0.024,10,32),swM,0,0,0);add(swIn,BX(0.34,0.035,0.02),swM,0,-0.01,0);add(swIn,BX(0.035,0.17,0.02),swM,0,-0.09,0);add(swIn,CY(0.055,0.055,0.04,12),new THREE.MeshStandardMaterial({color:lc(0x2a2a2a)}),0,-0.01,-0.005,PI/2);
add(swIn,BX(0.03,0.05,0.03),new THREE.MeshBasicMaterial({color:lc(0xffc400)}),0,0.19,0);
add(intr,BX(0.07,0.07,0.25),new THREE.MeshStandardMaterial({color:lc(0x333333)}),0,0.82,0.35,-0.6);
setPaint(save.paint);

/* ---------- traffic ---------- */
const TYPES={car:{len:4.2,wid:1.75,v:[9,12.5],acc:2.2},auto:{len:2.7,wid:1.4,v:[7,9],acc:1.7},bike:{len:2,wid:0.8,v:[9,13],acc:3},bus:{len:10.5,wid:2.5,v:[7,9],acc:1.1}};
const lanes=[];for(const axis of['x','z'])G.forEach((g,gi)=>{for(const dir of[1,-1])for(let k=0;k<2;k++)lanes.push({axis,g,gi,dir,k,off:LANE[k],ls:axis==='x'?-dir:dir,list:[]})});
const pool=[],VIS=HI?470:340;
const autoG=autoGeo(),busGs=[busGeo(0x2f6fb5,0xf0f0f0),busGeo(0x2e8b57,0xf2c200),busGeo(0xc0392b,0xf0f0f0)],carGs=CARCOL.map((c,i)=>({g:carGeo(c,CARKIND[i]),len:BODY[CARKIND[i]].L})),bikeGs=[[0xd35400,0x111111],[0x2980b9,0xeeeeee],[0xc0392b,0x222222],[0xf1c40f,0xc0392b]].map(a=>bikeGeo(a[0],a[1]));
function mkVeh(type,geo,len){const mesh=new THREE.Mesh(geo,M.veh);mesh.castShadow=HI;mesh.visible=false;scene.add(mesh);const T=TYPES[type];len=len||T.len;const v={type,mesh,len,wid:T.wid,acc:T.acc,vmax:9,s:0,v:0,ln:null,x:0,z:0,h:0,on:false,ph:rnd()*9,blockedByMe:0,box:mkBox(0,0,T.wid,len,0,'veh')};pool.push(v);return v}
for(let i=0;i<70;i++){const c=carGs[i%carGs.length];mkVeh('car',c.g,c.len)}for(let i=0;i<30;i++)mkVeh('auto',autoG);for(let i=0;i<30;i++)mkVeh('bike',bikeGs[i%4]);for(let i=0;i<10;i++)mkVeh('bus',busGs[i%3]);
const lead=mkVeh('car',carGeo(0xf4f4f4,'hatch'),3.75);pool.pop();
let dynBoxes=[];
// vehicles live only near the player: far ones are moved to a ring just inside the fog
function placeVeh(v,r0,r1){for(let t=0;t<40;t++){const ln=pick(lanes);if(v.type==='bus'&&ln.k===0)continue;if(Math.abs(ln.g-(ln.axis==='x'?car.z:car.x))>r1)continue;
    const s=(ln.axis==='x'?car.x:car.z)+rr(-r1,r1);if(Math.abs(s)>EXT-5)continue;const[x,z]=WP(ln.axis,ln.g,s,ln.ls*ln.off);const d=Math.max(Math.abs(x-car.x),Math.abs(z-car.z));if(d<r0||d>r1)continue;
    if(ln.list.some(o=>Math.abs(o.s-s)<16))continue;if(v.ln){const k=v.ln.list.indexOf(v);if(k>=0)v.ln.list.splice(k,1)}
    v.ln=ln;v.s=s;v.x=x;v.z=z;v.vmax=rr(...TYPES[v.type].v);v.v=v.vmax*0.7;v.on=true;ln.list.push(v);return true}return false}
function spawnTraffic(level){for(const l of lanes)l.list=[];for(const v of pool){v.on=false;v.ln=null;v.mesh.visible=false}
  const n={none:0,light:50,full:pool.length}[level]||0;const idx=pool.map((_,i)=>i).sort(()=>rnd()-0.5).slice(0,n);
  for(const i of idx)placeVeh(pool[i],50,VIS-20)}
let recT=0;function recycle(dt){recT-=dt;if(recT>0)return;recT=0.5;for(const v of pool)if(v.on&&(Math.abs(v.x-car.x)>VIS||Math.abs(v.z-car.z)>VIS))placeVeh(v,VIS-150,VIS-25)}
// signals
let simT=0,sigOverride=null,signalsOn=true;
function sigState(i,j,axis){const grp=(i+j)&1;if(!signalsOn)return['F',0];
  if(sigOverride&&sigOverride.grp===grp){const red=sigOverride.phase==='red';const mine=axis===sigOverride.axis;return[(mine?red:!red)?'R':'G',0]}
  const t=(simT+grp*17)%34;if(axis==='x'){if(t<12)return['G',12-t];if(t<15)return['A',15-t];return['R',34-t]}
  if(t<17)return['R',17-t];if(t<29)return['G',29-t];if(t<32)return['A',32-t];return['R',51-t]}
const LCOL={R:[0xff2a1a,0x3a0d0a],A:[0xffb000,0x3a2a05],G:[0x2bff6a,0x0a3018]};
function updateLights(){for(const grp of[0,1])for(const axis of['x','z']){let st;if(!signalsOn)st=(simT%1<0.5)?'A':'-';else{const i=grp,j=0;st=sigState(grp===0?0:1,0,axis)[0]}
  for(const c of['R','A','G']){const m=M[`s${grp}${axis}${c}`];if(m)setC(m,LCOL[c][st===c?0:1])}}}
// pedestrians & cows
const peds=[];const PEDC=[0xc2185b,0x1976d2,0xf9a825,0x388e3c,0x7b1fa2,0xe64a19,0x00897b,0xffffff];
for(let n=0;n<44;n++){const i=Math.floor(rnd()*NG),j=Math.floor(rnd()*NG);const axis=pick(['x','z']),dir=pick([1,-1]);const X=G[i],Z=G[j];const g=axis==='x'?Z:X,c=axis==='x'?X:Z;
  const mesh=new THREE.Mesh(pedGeo(pick(PEDC)),M.vc);scene.add(mesh);peds.push({mesh,axis,g,s:c-dir*(HALF+2),i,j,lat:pick([-9.6,9.6]),dl:0,wait:rr(0,8),speed:rr(1.1,1.5),r:0.45,box:mkBox(0,0,0.5,0.5,0,'ped'),kind:'ped'})}
const jay={mesh:new THREE.Mesh(pedGeo(0xd84315),M.vc),cow:new THREE.Mesh(cowGeo(),M.vc),on:false,cd:20,box:mkBox(0,0,0.5,0.5,0,'ped')};scene.add(jay.mesh);scene.add(jay.cow);jay.mesh.visible=jay.cow.visible=false;
let trafficLevel='none';

/* ---------- player state & physics ---------- */
const car={x:-270,z:172,h:0,v:0,steer:0,rpm:0,running:false,gear:'N',clutch:0,thr:0,brk:0,hb:true,belt:false,ind:0,jolt:0,acc:0,eng:0};
const RAT={R:-3.545,N:0,'1':3.727,'2':2.048,'3':1.393,'4':1.029,'5':0.821},FD=4.067,RW=0.315,MASS=1100,WB=2.5,IE=0.17;
const tq=r=>r<1500?55+65*(r/1500):r<4200?120+40*Math.min(1,(r-1500)/600):Math.max(30,160-(r-4200)*0.06);
function physics(dt){const n=Math.max(1,Math.ceil(dt/(1/240))),h=dt/n;const ratio=RAT[car.gear]*FD;const eng=car.gear==='N'?0:smooth(0.72,0.28,car.clutch);car.eng=eng;
  const v0=car.v;
  for(let k=0;k<n;k++){let we=car.rpm*PI/30;const ww=car.v/RW*ratio;let Te=0;
    if(car.running){const idle=car.rpm<850?clamp((850-car.rpm)*0.3,0,90):0;const th=car.rpm>6150?0:car.thr;Te=th*tq(car.rpm)+idle}
    if(car.rpm>1)Te-=8+car.rpm*0.0045;
    const cap=170*eng;const Tc=clamp(25*(we-ww),-cap,cap);
    we+=(Te-Tc)/IE*h;if(we<0)we=0;car.rpm=we*30/PI;
    const F=ratio?Tc*ratio/RW*0.92:0;const roll=Math.abs(car.v)>0.03?140*Math.sign(car.v):0;const drag=0.42*car.v*Math.abs(car.v);
    let nv=car.v+(F-roll-drag)/MASS*h;const bf=(car.brk*9500+(car.hb?5200:0))/MASS*h;
    if(bf>0){if(Math.abs(nv)<=bf)nv=0;else nv-=Math.sign(nv)*bf}
    car.v=nv;
    if(car.running&&car.rpm<380){stall();break}}
  car.acc=(car.v-v0)/dt;
  const ang=car.steer*0.6;car.h+=car.v/WB*Math.tan(ang)*dt;car.x+=Math.sin(car.h)*car.v*dt;car.z+=Math.cos(car.h)*car.v*dt}
function stall(){car.running=false;stats.stalls++;sfx.stall();toast('Stalled! Clutch down, neutral, then restart with I','bad');speak('Stalled. No problem. Clutch down, neutral, and restart.');}

/* ---------- input ---------- */
const keys={},tch={thr:null,brk:null,clutch:null,steer:null};let lookYaw=0;
function inputs(dt){const kA=keys.KeyW||keys.ArrowUp,kB=keys.KeyS||keys.ArrowDown,kC=keys.ShiftLeft||keys.ShiftRight||keys.KeyC;
  if(tch.thr!=null)car.thr=tch.thr;else car.thr=kA?Math.min(1,car.thr+dt*1.5):Math.max(0,car.thr-dt*4);
  if(tch.brk!=null)car.brk=tch.brk;else car.brk=kB?Math.min(1,car.brk+dt*2.4):Math.max(0,car.brk-dt*6);
  if(tch.clutch!=null)car.clutch=tch.clutch;else if(kC)car.clutch=Math.min(1,car.clutch+dt*6);else{const bite=car.clutch>0.25&&car.clutch<0.75;car.clutch=Math.max(0,car.clutch-dt*(bite?0.42:1.4))}
  const k=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
  if(tch.steer!=null)car.steer=tch.steer;else if(k){car.steer=clamp(car.steer+k*1.5/(1+Math.abs(car.v)/14)*dt,-1,1)}else{const r=(0.7+Math.abs(car.v)*0.12)*dt;car.steer=Math.abs(car.steer)<r?0:car.steer-Math.sign(car.steer)*r}
  const ly=keys.KeyZ?1.25:keys.KeyX?-1.25:0;lookYaw=lerp(lookYaw,ly,Math.min(1,dt*8))}
function shiftTo(gr){if(gr===car.gear)return;if(car.clutch<0.8){sfx.grind();warn('clutchg','Press the clutch fully before changing gear',null,0,1.5);return}
  if(gr==='R'&&car.v>0.8){sfx.grind();warn('revg','Stop completely before selecting reverse',null,0,2);return}
  if(gr!=='R'&&gr!=='N'&&car.v<-0.8){sfx.grind();warn('revg2','Stop before going from reverse to a forward gear',null,0,2);return}
  car.gear=gr;sfx.tone(240,0.05,'square',0.05);drawH()}
function ignition(){initAudio();if(car.running){if(Math.abs(car.v)<0.5){car.running=false;toast('Engine off')}return}
  if(car.clutch<0.8){warn('ign','Press the clutch fully, then I to start (most manual cars need it)',null,0,2);return}
  car.running=true;car.rpm=1150;sfx.tone(90,0.4,'sawtooth',0.12,160);toast('Engine started','good')}
function toggleInd(d){car.ind=car.ind===d?0:d;indSince=simT}
function horn(){sfx.tone(410,0.32,'square',0.06);sfx.tone(515,0.32,'square',0.05)}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='Tab'&&(mode==='drive'||mode==='map')){e.preventDefault();mode==='map'?closeMap():openMap();return}
  if(mode==='map'){if(e.code==='Escape')closeMap();return}
  if(mode!=='drive'){if(e.code==='Escape'&&mode==='menu'&&L)resume();return}
  const c=e.code;
  if(/^Digit[1-5]$/.test(c))shiftTo(c[5]);else if(c==='KeyR')shiftTo('R');else if(c==='KeyN'||c==='Digit0')shiftTo('N');
  else if(c==='KeyI')ignition();else if(c==='Space'){car.hb=!car.hb;sfx.tone(car.hb?500:380,0.06,'square',0.04)}
  else if(c==='KeyQ')toggleInd(-1);else if(c==='KeyE')toggleInd(1);else if(c==='KeyH')horn();
  else if(c==='KeyB'){car.belt=!car.belt;sfx.tone(car.belt?900:300,0.08)}else if(c==='KeyV')cycleCam();
  else if(c==='KeyM'){save.set.sound=!save.set.sound;persist()}else if(c==='Escape'||c==='KeyP')openMenu()});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});

/* ---------- audio & voice ---------- */
let AC=null,engS=null;
function initAudio(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();const g=AC.createGain();g.gain.value=0;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=700;
  const o1=AC.createOscillator();o1.type='sawtooth';const o2=AC.createOscillator();o2.type='square';const g2=AC.createGain();g2.gain.value=0.35;o1.connect(f);o2.connect(g2);g2.connect(f);f.connect(g);g.connect(AC.destination);o1.start();o2.start();engS={g,f,o1,o2}}catch(e){AC=null}}
const sfx={tone(fr,dur,type='sine',vol=0.14,slide){if(!AC||!save.set.sound)return;try{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(fr,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0008,t+dur);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+dur+0.03)}catch(e){}},
  thud(){this.tone(120,0.3,'sine',0.45,38)},grind(){this.tone(95,0.35,'sawtooth',0.16,55);this.tone(1400,0.2,'square',0.03,900)},stall(){this.tone(160,0.55,'sawtooth',0.14,35)},
  good(){this.tone(880,0.12,'sine',0.1);setTimeout(()=>this.tone(1320,0.18,'sine',0.1),110)},bad(){this.tone(230,0.25,'square',0.06)},beep(){this.tone(1900,0.07,'sine',0.11)},tick(){this.tone(2300,0.02,'square',0.035)}};
function engineAudio(){if(!engS)return;const t=AC.currentTime;const on=car.running&&save.set.sound;const fr=Math.max(14,car.rpm/60*1.5);engS.o1.frequency.setTargetAtTime(fr*2,t,0.03);engS.o2.frequency.setTargetAtTime(fr,t,0.03);engS.f.frequency.setTargetAtTime(260+car.thr*1300+car.rpm*0.12,t,0.05);engS.g.gain.setTargetAtTime(on?0.045+car.thr*0.06:0,t,0.06)}
function speak(t){if(!save.set.voice||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/\(.*?\)/g,''));u.rate=1.02;const vv=speechSynthesis.getVoices().find(v=>/en[-_]IN/i.test(v.lang));if(vv)u.voice=vv;u.lang=vv?vv.lang:'en-IN';speechSynthesis.speak(u)}catch(e){}}

/* ---------- feedback ---------- */
let coinsRun=0;const stats={};const cool={};
function resetStats(){Object.assign(stats,{stalls:0,bumps:0,red:0,wrong:0,brk:0,minor:0,speed:0,good:0,peds:0});coinsRun=0}
resetStats();
function toast(msg,kind=''){const box=$('#toasts');const d=document.createElement('div');d.className='toast '+kind;d.textContent=msg;box.appendChild(d);while(box.children.length>3)box.firstChild.remove();setTimeout(()=>d.remove(),2800)}
function warn(key,msg,stat,coins=0,cd=4,kind='bad',say=false){if(cool[key]>simT)return false;cool[key]=simT+cd;if(stat)stats[stat]++;coinsRun+=coins;toast(msg+(coins?` (${coins>0?'+':''}${coins})`:''),kind);if(kind==='bad'&&stat)sfx.bad();if(say)speak(msg);return true}
function good(msg,coins=5){coinsRun+=coins;stats.good++;toast(`${msg} (+${coins})`,'good');sfx.good()}

/* ---------- camera ---------- */
let camMode=0;const CAMN=['driver','behind','top'];
function cycleCam(){camMode=(camMode+1)%3;$('#bCam').textContent='View: '+CAMN[camMode];layout()}
const V=new THREE.Vector3(),T2=new THREE.Vector3();
const loc=(x,y,z,o)=>carG.localToWorld(o.set(x,y,z));
let menuA=0;
function updateCamera(dt){const fx=Math.sin(car.h),fz=Math.cos(car.h);intr.visible=mode==='drive'&&camMode===0;
  if(mode!=='drive'){menuA+=dt*0.12;cam.fov=55;cam.position.set(car.x+Math.sin(menuA)*8.5,2.4,car.z+Math.cos(menuA)*8.5);cam.lookAt(car.x,0.9,car.z)}
  else if(camMode===0){cam.fov=70;const sh=car.jolt*0.03*Math.sin(simT*60);loc(-0.36,1.3+sh,-0.12,V);cam.position.copy(V);const ly=lookYaw;loc(-0.36+Math.sin(ly)*10,0.95,-0.12+Math.cos(ly)*10,T2);cam.lookAt(T2)}
  else if(camMode===1){cam.fov=66;const tx=car.x-fx*6.8,tz=car.z-fz*6.8;const k=Math.min(1,dt*5);cam.position.x=lerp(cam.position.x,tx,k);cam.position.z=lerp(cam.position.z,tz,k);cam.position.y=2.7;cam.lookAt(car.x+fx*3,1,car.z+fz*3)}
  else{cam.fov=55;cam.position.set(car.x-fx*3,26,car.z-fz*3);cam.lookAt(car.x+fx*3,0,car.z+fz*3)}
  cam.updateProjectionMatrix()}
// mirrors as render targets drawn in a screen overlay
const ovScene=new THREE.Scene(),ovCam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10);
function mkMirror(fov,w,h){const rt=new THREE.WebGLRenderTarget(w,h);rt.texture.encoding=THREE.sRGBEncoding;const c=new THREE.PerspectiveCamera(fov,w/h,0.1,260);const q=new THREE.Mesh(PL(1,1),new THREE.MeshBasicMaterial({map:rt.texture,toneMapped:false,side:THREE.DoubleSide,depthTest:false}));ovScene.add(q);return{rt,c,q,on:false,rect:[0,0,0,0]}}
const mir={C:mkMirror(38,384,112),L:mkMirror(36,220,140),R:mkMirror(36,220,140),Rear:mkMirror(115,384,216)};
let VW=1,VH=1;
function layout(){VW=innerWidth;VH=innerHeight;renderer.setSize(VW,VH,false);cam.aspect=VW/VH;cam.updateProjectionMatrix();ovCam.left=-VW/2;ovCam.right=VW/2;ovCam.top=VH/2;ovCam.bottom=-VH/2;ovCam.updateProjectionMatrix();
  const drv=mode==='drive'&&camMode===0&&save.set.mirrors;const dashH=($('#dash').offsetHeight||90)+16;
  const cw=Math.min(320,VW*0.3),ch=cw*0.29;mir.C.rect=[(VW-cw)/2,6,cw,ch];mir.C.on=drv;
  const sw2=Math.min(170,VW*0.16),sh2=sw2*0.64,sy=Math.max(VH*0.42,200);const sideOK=drv&&VH>=520&&sy+sh2<VH-dashH;
  mir.L.rect=[8,sy,sw2,sh2];mir.R.rect=[VW-sw2-8,sy,sw2,sh2];mir.L.on=mir.R.on=sideOK;
  const rw=Math.min(380,VW*0.44),rh=rw*0.56;mir.Rear.rect=[(VW-rw)/2,VH-rh-dashH,rw,rh];
  for(const k in mir){const m=mir[k];const[x,y,w,h]=m.rect;m.q.scale.set(-w,h,1);m.q.position.set(x+w/2-VW/2,VH/2-(y+h/2),0);m.c.aspect=w/h;m.c.updateProjectionMatrix();const f=$('#f'+k);f.style.left=x-4+'px';f.style.top=y-4+'px';f.style.width=w+8+'px';f.style.height=h+8+'px'}
  $('#sig').style.top=(mir.C.on?mir.C.rect[3]+14:8)+'px';}
addEventListener('resize',layout);
const MP={C:[[0,1.32,0.35],[0,1.18,-10]],L:[[0.98,1.1,0.66],[3.4,0.85,-10]],R:[[-0.98,1.1,0.66],[-3.4,0.85,-10]],Rear:[[0,0.95,-2.05],[0,-1.4,-6]]};
function renderAll(){mir.Rear.on=mode==='drive'&&car.gear==='R';sunL.position.set(car.x+SUNOFF.x,SUNOFF.y,car.z+SUNOFF.z);sunL.target.position.set(car.x,0,car.z);sunL.target.updateMatrixWorld();sky.position.copy(cam.position);
  for(const k in mir){const m=mir[k];m.q.visible=m.on;$('#f'+k).classList.toggle('hide',!m.on);if(!m.on)continue;const[p,t]=MP[k];loc(p[0],p[1],p[2],V);m.c.position.copy(V);loc(t[0],t[1],t[2],T2);m.c.lookAt(T2);intr.visible=false;renderer.setRenderTarget(m.rt);renderer.clear();renderer.render(scene,m.c)}
  intr.visible=mode==='drive'&&camMode===0;ws.visible=!intr.visible;renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,cam);renderer.clearDepth();renderer.render(ovScene,ovCam)}

/* ---------- world helpers for the player ---------- */
function roadAt(x,z){let ax=null,az=null;for(let j=0;j<NG;j++)if(Math.abs(z-G[j])<HALF&&Math.abs(x)<=EXT)ax=j;for(let i=0;i<NG;i++)if(Math.abs(x-G[i])<HALF&&Math.abs(z)<=EXT)az=i;return{ax,az}}
function headAxis(h){const s=Math.sin(h),c=Math.cos(h);if(Math.abs(s)>0.8)return['x',Math.sign(s)];if(Math.abs(c)>0.8)return['z',Math.sign(c)];return[null,0]}
let inInter=null,indSince=0;const sens={f:99,b:99,l:99,r:99,gap:99};let beepT=0,wrongT=0,clutchT=0,revT=0,lugT=0,speedT=0,blockT=0;
const brkCool={};
function corners(x,z,h,out){const fx=Math.sin(h),fz=Math.cos(h),lx=Math.cos(h),lz=-Math.sin(h);let i=0;for(const a of[-1,1])for(const b of[-1,1]){out[i++]=[x+fx*2*a+lx*0.88*b,z+fz*2*a+lz*0.88*b]}out[4]=[x,z];return out}
const pBox=mkBox(0,0,1.76,3.99,0);const cn=[];
function hitAt(x,z,h){setBox(pBox,x,z,h);for(const b of nearStatic(x,z))if(overlap(pBox,b))return b;for(const b of dynBoxes)if(Math.abs(b.x-x)<14&&Math.abs(b.z-z)<14&&overlap(pBox,b))return b;return null}
function ray(ox,oz,dx,dz,maxS,maxD){let best=Math.max(maxS,maxD);for(const b of nearStatic(ox,oz)){const t=rayBox(ox,oz,dx,dz,b);if(t<maxS&&t<best)best=t}for(const b of dynBoxes){if(Math.abs(b.x-ox)>maxD+12||Math.abs(b.z-oz)>maxD+12)continue;const t=rayBox(ox,oz,dx,dz,b);if(t<best)best=t}return best}
function sensors(){const fx=Math.sin(car.h),fz=Math.cos(car.h),lx=Math.cos(car.h),lz=-Math.sin(car.h);let f=99,b=99,l=99,r=99,gap=99;
  for(const o of[-0.8,0,0.8]){const fxp=car.x+fx*2+lx*o,fzp=car.z+fz*2+lz*o;f=Math.min(f,ray(fxp,fzp,fx,fz,3,3));gap=Math.min(gap,ray(fxp,fzp,fx,fz,0,45));const bx=car.x-fx*2+lx*o,bz=car.z-fz*2+lz*o;b=Math.min(b,ray(bx,bz,-fx,-fz,3,3))}
  for(const a of[-1.3,1.3]){const px=car.x+fx*a,pz=car.z+fz*a;l=Math.min(l,ray(px+lx*0.88,pz+lz*0.88,lx,lz,2.5,2.5));r=Math.min(r,ray(px-lx*0.88,pz-lz*0.88,-lx,-lz,2.5,2.5))}
  Object.assign(sens,{f,b,l,r,gap})}

/* ---------- AI update ---------- */
let blockers=[];
function nextStop(ln,s,len){let best=null;for(let k=0;k<NG;k++){const d=(G[k]-ln.dir*0+0-s)*ln.dir;const dist=(G[k]-s)*ln.dir-(HALF+4.3)-len/2;if(dist>-1&&(best===null||dist<best.d))best={d:dist,k}}return best}
function updateAI(dt){blockers.length=0;corners(car.x,car.z,car.h,cn);for(const c of cn)blockers.push([c[0],c[1],0.4,'me']);for(const p of peds)if(Math.abs(p.lat)<8.6){const[x,z]=WP(p.axis,p.g,p.s,p.lat);blockers.push([x,z,0.5,'ped'])}
  if(jay.on)blockers.push([jay.x,jay.z,jay.isCow?1.1:0.5,'ped']);
  dynBoxes=[];
  for(const ln of lanes){const list=ln.list;if(!list.length)continue;list.sort((a,b)=>(a.s-b.s)*ln.dir);const n=list.length;
    for(let i=0;i<n;i++){const v=list[i];let tv=v.vmax;
      if(n>1){const L2=list[(i+1)%n];let gap=((L2.s-v.s)*ln.dir+4*EXT)%(2*EXT)-(L2.len+v.len)/2;tv=Math.min(tv,Math.max(0,(gap-2.5)/1.2))}
      for(const[ax,g,s]of BRK)if(ax===ln.axis&&g===ln.g){const d=(s-v.s)*ln.dir;if(d>-3&&d<14)tv=Math.min(tv,4.2)}
      const ns=nextStop(ln,v.s,v.len);if(ns&&signalsOn){const[i2,j2]=ln.axis==='x'?[ns.k,ln.gi]:[ln.gi,ns.k];const st=sigState(i2,j2,ln.axis)[0];if((st==='R'||(st==='A'&&ns.d>7))&&ns.d<45)tv=Math.min(tv,Math.max(0,(ns.d-0.5)/1.4))}
      const lat=ln.ls*ln.off+(v.type==='bike'?Math.sin(simT*0.4+v.ph)*0.7:0);let byMe=false;
      for(const bl of blockers){const along=((ln.axis==='x'?bl[0]:bl[1])-v.s)*ln.dir;if(along<=0||along>26)continue;const bLat=(ln.axis==='x'?bl[1]:bl[0])-ln.g;if(Math.abs(bLat-lat)<v.wid/2+bl[2]+0.45){const g2=along-v.len/2-bl[2];const lim=Math.max(0,(g2-1.6)/1.0);if(lim<tv){tv=lim;byMe=bl[3]==='me'}}}
      if(tv>v.v)v.v=Math.min(tv,v.v+v.acc*dt);else v.v=Math.max(tv,v.v-8*dt);
      v.blockedByMe=byMe&&v.v<0.2?v.blockedByMe+dt:0;
      v.s+=ln.dir*v.v*dt;if(v.s*ln.dir>EXT)v.s-=ln.dir*2*EXT;
      const[x,z]=WP(ln.axis,ln.g,v.s,lat);v.x=x;v.z=z;v.h=ln.axis==='x'?(ln.dir>0?PI/2:-PI/2):(ln.dir>0?0:PI);
      v.mesh.position.set(x,0,z);v.mesh.rotation.y=v.h;v.mesh.visible=Math.abs(x-car.x)<VIS&&Math.abs(z-car.z)<VIS;setBox(v.box,x,z,v.h);dynBoxes.push(v.box)}}
  // honk when someone is stuck behind a stopped player on green
  if(mode==='drive'&&pool.some(v=>v.on&&v.blockedByMe>5)&&Math.abs(car.v)<0.2&&warn('honk','Beep beep! Someone behind is honking. Stay calm, move when it is safe',null,0,10,'tip')){horn()}
  // lead car for lesson 7
  if(lead.on){dynBoxes.push(lead.box)}
  // pedestrians at zebra crossings
  for(const p of peds){const st=sigState(p.i,p.j,p.axis)[0];if(p.dl===0){p.wait-=dt;if(p.wait<=0&&(st==='R'||st==='F')){p.dl=p.lat>0?-1:1}}else{p.lat+=p.dl*p.speed*dt;if(Math.abs(p.lat)>=9.6){p.lat=Math.sign(p.lat)*9.6;p.dl=0;p.wait=rr(6,20)}}
    const[x,z]=WP(p.axis,p.g,p.s,p.lat);p.mesh.position.set(x,(p.dl?Math.abs(Math.sin(simT*8))*0.05:0)+(Math.abs(p.lat)>8.9?0.18:0),z);p.mesh.rotation.y=p.axis==='x'?(p.dl>0?0:PI):(p.dl>0?PI/2:-PI/2);
    if(Math.abs(p.lat)<8.6){setBox(p.box,x,z,0);dynBoxes.push(p.box)}}
  // jaywalker / cow appears ahead of the player
  jay.cd-=dt;
  if(!jay.on&&jay.cd<=0&&trafficLevel==='full'&&mode==='drive'&&car.v>4){const[ax,dir]=headAxis(car.h);const ra=roadAt(car.x,car.z);const j=ax==='x'?ra.ax:ra.az;
    if(ax&&j!=null){const g=G[j],s=(ax==='x'?car.x:car.z)+dir*rr(55,75);if(!G.some(X=>Math.abs(X-s)<14)&&Math.abs(s)<EXT-10){const ls=ax==='x'?-dir:dir;jay.isCow=rnd()<0.35;Object.assign(jay,{on:true,ax,g,s,lat:ls*9.4,dl:-ls,spd:jay.isCow?0.75:1.35});jay.cd=rr(35,60)}}}
  if(jay.on){jay.lat+=jay.dl*jay.spd*dt;const[x,z]=WP(jay.ax,jay.g,jay.s,jay.lat);jay.x=x;jay.z=z;const m=jay.isCow?jay.cow:jay.mesh;jay.mesh.visible=!jay.isCow;jay.cow.visible=jay.isCow;m.position.set(x,Math.abs(jay.lat)>8.9?0.18:0,z);m.rotation.y=jay.ax==='x'?(jay.dl>0?0:PI):(jay.dl>0?PI/2:-PI/2);
    if(Math.abs(jay.lat)<8.6){jay.box.hw=jay.isCow?0.9:0.25;jay.box.hd=jay.isCow?0.4:0.25;setBox(jay.box,x,z,0);dynBoxes.push(jay.box);if(!jay.warned&&Math.hypot(x-car.x,z-car.z)<35){jay.warned=1;toast(jay.isCow?'A cow is crossing! Slow down, wait':'Pedestrian crossing suddenly! Cover the brake','tip')}}
    if(Math.abs(jay.lat)>9.6){jay.on=false;jay.warned=0;jay.mesh.visible=jay.cow.visible=false}}
  metro.position.x=((simT*14)%(2*EXT+80))-EXT-40;recycle(dt)}

/* ---------- per-frame rules & coaching ---------- */
let speedLimit=40;
function rules(dt){const kmh=Math.abs(car.v)*3.6;const lsn=L&&L.def;const quiet=lsn&&lsn.quiet;
  if(quiet)return;
  // collisions handled elsewhere
  if(!car.belt&&Math.abs(car.v)>1.5&&warn('belt','Seat belt! Press B. The real car will keep chiming','minor',-2,7))sfx.tone(1200,0.3,'sine',0.08);
  if(car.hb&&Math.abs(car.v)>1.2)warn('hb','Handbrake is still ON (Space)','minor',-2,6);
  if(car.thr>0.3&&car.brk>0.3)warn('both','Right foot does ONE pedal: brake OR accelerator','minor',-2,7);
  if(car.clutch>0.22&&car.clutch<0.78&&kmh>14){clutchT+=dt;if(clutchT>2.5){warn('ride','Do not rest your foot on the clutch while driving','minor',-2,9);clutchT=0}}else clutchT=0;
  const gn=+car.gear||0;
  if(car.running&&gn&&gn<5&&car.rpm>3800&&car.eng>0.9){revT+=dt;if(revT>1.4){warn('rev','Engine is screaming. Clutch down and shift UP',null,0,7,'tip');revT=0}}else revT=0;
  if(car.running&&gn>=3&&car.rpm<1150&&car.eng>0.9&&car.thr>0.2){lugT+=dt;if(lugT>1.2){warn('lug','Too slow for this gear. Shift DOWN',null,0,7,'tip');lugT=0}}else lugT=0;
  if(kmh>speedLimit+5){speedT+=dt;if(speedT>1.5){warn('speed',`Over the ${speedLimit} km/h limit. Ease off`,'speed',-3,7);speedT=0}}else speedT=0;
  if(car.acc<-6.5&&car.v>4)warn('harsh','Harsh braking. Look further ahead and brake earlier','minor',-1,6,'tip');
  if(car.gear==='N'&&kmh>20)warn('coast','Do not coast in neutral, stay in gear',null,0,10,'tip');
  // road position
  const ra=roadAt(car.x,car.z);const[ax,dir]=headAxis(car.h);
  if(ra.ax!=null&&ra.az!=null){const key=ra.az+','+ra.ax;
    if(inInter!==key){inInter=key;const st=ax?sigState(ra.az,ra.ax,ax)[0]:'G';
      if(st==='R'&&car.v>1){warn('red','You jumped a RED signal!','red',-15,5,'bad',true)}
      L&&L.onEnterInter&&L.onEnterInter(ra.az,ra.ax);
      turnRec={h0:car.h,ind:(car.ind!==0)?car.ind:0}}}
  else{if(inInter&&turnRec){const dh=angN(car.h-turnRec.h0);if(Math.abs(dh)>0.9&&car.v>0){const tdir=dh>0?-1:1;const ok=turnRec.ind===tdir;lastTurn={dir:tdir,ok,t:simT};if(ok)good(`Indicator used for the ${tdir<0?'left':'right'} turn`,5);else warn('noind',`Indicate before turning (${tdir<0?'Q left':'E right'})`,'minor',-3,3);car.ind=0}}inInter=null;turnRec=null;
    if(ax&&car.v>2){const j=ax==='x'?ra.ax:ra.az;if(j!=null){const g=G[j];const latL=ax==='x'?-(car.z-g)*dir:(car.x-g)*dir;if(latL<-0.6){wrongT+=dt;if(wrongT>1.3){warn('wrong','Keep LEFT! You are on the wrong side of the road','wrong',-10,6,'bad',true);wrongT=0}}else wrongT=0}}}
  // speed breakers and potholes
  for(let n=0;n<BRK.length;n++){const[bax,g,s]=BRK[n];const along=bax==='x'?car.x:car.z,lat=(bax==='x'?car.z:car.x)-g;if(Math.abs(lat)<7.5&&Math.abs(along-s)<1.1&&!(brkCool[n]>simT)){brkCool[n]=simT+2.5;stats.brkPass=(stats.brkPass||0)+1;
    if(kmh>20){car.jolt=2.2;stats.brk++;coinsRun-=5;toast('Speed breaker too fast! Slow below 15 km/h (-5)','bad');sfx.thud()}else if(kmh>15){car.jolt=1.1;toast('A little fast over the breaker','tip')}else{car.jolt=0.4;good('Smooth over the speed breaker',5)}}}
  for(const p of HOLES){if(Math.abs(p.x-car.x)<1.2&&Math.abs(p.z-car.z)<1.2&&!(p.t>simT)){p.t=simT+3;car.jolt=Math.max(car.jolt,kmh>25?1.6:0.6);if(kmh>15)toast('Pothole! Scan the road ahead','tip')}}
  // indicator auto-off after long time
  if(car.ind&&simT-indSince>25)car.ind=0;}
let turnRec=null,lastTurn=null;

/* ---------- lessons ---------- */
function placeCar(x,z,h,o={}){Object.assign(car,{x,z,h,v:0,steer:0,clutch:0,thr:0,brk:0,ind:0,jolt:0,running:!!o.running,rpm:o.running?850:0,gear:o.gear||'N',hb:o.hb??true,belt:o.belt??true});inInter=null;turnRec=null;
  cam.position.set(x-Math.sin(h)*7,2.7,z-Math.cos(h)*7);drawH()}
const zoneM=new THREE.Mesh(PL(1,1),new THREE.MeshBasicMaterial({color:0x4ade80,transparent:true,opacity:0.35,depthWrite:false}));zoneM.rotation.x=-PI/2;zoneM.position.y=0.03;zoneM.visible=false;scene.add(zoneM);
const beacon=new THREE.Mesh(CY(2.2,2.2,9,24,1),new THREE.MeshBasicMaterial({color:0xffc400,transparent:true,opacity:0.28,depthWrite:false,side:THREE.DoubleSide}));beacon.visible=false;scene.add(beacon);
function zone(x,z,w,d,col=0x4ade80){zoneM.visible=true;zoneM.position.set(x,0.03,z);zoneM.scale.set(w,d,1);setC(zoneM.material,col)}
function cpAt(x,z,r=2.2){beacon.visible=true;beacon.position.set(x,4.5,z);beacon.scale.set(r/2.2,1,r/2.2);target=[x,z]}
let target=null;
const stopped=()=>Math.abs(car.v)<0.15;
const inRect=(x,z,hw,hd)=>Math.abs(car.x-x)<hw&&Math.abs(car.z-z)<hd;
const kmh=()=>Math.abs(car.v)*3.6;
const S=(text,check,o={})=>({text,check,...o});
const LESSONS=[
 {id:'l1',title:'Meet the pedals & gears',desc:'Seat belt, C-B-A pedals, start the engine, gear drill',quiet:true,traffic:'none',signals:false,
  setup(){placeCar(-270,172,0,{running:false,hb:true,belt:false})},
  tip:'Pedals from left to right: C · B · A. Clutch, Brake, Accelerator.',
  steps:[S('Put on your seat belt (B)',()=>car.belt),
   S('LEFT foot: press the CLUTCH all the way down (hold Shift)',()=>car.clutch>0.92,{tip:'The clutch is the left pedal. Only the left foot ever touches it.'}),
   S('RIGHT foot: press the BRAKE, the middle pedal (S / ↓)',()=>car.brk>0.8,{tip:'Keep your right heel on the floor in front of the brake.'}),
   S('RIGHT foot pivots to the ACCELERATOR, the right pedal (W / ↑)',()=>car.thr>0.8,{tip:'Engine is off, so nothing happens. Feel the swing from heel.'}),
   S('Clutch fully down + start the engine (I)',()=>car.running,{tip:'Most modern manual cars will not crank unless the clutch is pressed.'}),
   S('Clutch down, select 1st gear (1)',()=>car.gear==='1',{tip:'Watch the H pattern on the dashboard: 1 is top left.'}),
   S('Keep the clutch down, now 2nd gear (2)',()=>car.gear==='2',{tip:'Straight down from 1.'}),
   S('Now Reverse (R)',()=>car.gear==='R',{tip:'Check where R is on your real gear knob. Set it in Settings.'}),
   S('Back to Neutral (N), then let the clutch come up',()=>car.gear==='N'&&car.clutch<0.05,{tip:'In neutral the lever wobbles freely left and right.'}),
   S('Handbrake stays ON while parked. Toggle it off and on again (Space twice)',(L,dt)=>{L.d.hbc=(L.d.hbc||0)+(L.d.lhb!==car.hb?1:0);L.d.lhb=car.hb;return L.d.hbc>=3&&car.hb},{tip:'Handbrake up = (P) lamp on.'})],
  recap:['Pedals left to right: C · B · A (Clutch, Brake, Accelerator).','Left foot is only for the clutch. The right foot pivots from the heel: brake ↔ accelerator.','Start the car with the clutch fully pressed and the gear in neutral. Seat belt first.']},
 {id:'l2',title:'Moving off: clutch control',desc:'Find the biting point, move without stalling, stop in the box',traffic:'none',signals:false,limit:20,
  setup(){placeCar(-270,172,0,{running:true});zone(-270,205,5,9)},
  tip:'Biting point = the clutch starts to grab. Engine note dips and the car wants to creep.',
  steps:[S('Press the clutch fully down (hold Shift)',()=>car.clutch>0.92),
   S('Select 1st gear (1)',()=>car.gear==='1'),
   S('Release the handbrake (Space)',()=>!car.hb),
   S('Lift the clutch SLOWLY until the car starts to creep. That is the biting point. Hold it there',()=>car.v>0.6&&car.running,{tip:'Keyboard: let go of Shift and tap it to hold. The C bar glows at the bite.'}),
   S('Add a little accelerator and lift the clutch fully. Reach 10 km/h',()=>kmh()>=9&&car.clutch<0.2&&car.running),
   S('Stop inside the green box: clutch down, then brake gently',()=>stopped()&&inRect(-270,205,2.6,4.5),{tip:'Clutch down before you stop, or the engine stalls.'}),
   S('Neutral (N) and handbrake on (Space)',()=>car.gear==='N'&&car.hb)],
  recap:['Clutch down → 1st → handbrake down → lift the clutch slowly.','Biting point: the engine note drops and the car creeps. Pause your left foot there.','Then add a little accelerator and keep lifting. Stalled? Clutch down, neutral, restart. No panic.']},
 {id:'l3',title:'Changing gears',desc:'1 → 2 → 3 on an empty road, then shift down and stop',traffic:'none',signals:false,
  setup(){placeCar(-294.25,-280,0,{running:true})},
  tip:'Typical shift points: 1→2 at ~15, 2→3 at ~25, 3→4 at ~35, 4→5 at ~45 km/h.',
  steps:[S('Clutch, 1st, handbrake off, and move off',()=>car.v>2),
   S('At about 15 km/h: accelerator off, clutch down, shift to 2nd, clutch up',()=>car.gear==='2'&&car.clutch<0.2&&kmh()>9),
   S('Speed up to about 25 km/h and shift to 3rd',()=>car.gear==='3'&&car.clutch<0.2&&kmh()>18),
   S('Cruise in 3rd at 30–40 km/h for 5 seconds. Stay in the left lane',(L,dt)=>{L.d.c=(car.gear==='3'&&kmh()>=28&&kmh()<=42)?(L.d.c||0)+dt:0;return L.d.c>5}),
   S('Brake to about 20 km/h, then shift DOWN to 2nd',()=>car.gear==='2'&&kmh()<26&&car.clutch<0.2),
   S('Stop at the left edge: clutch down + brake, then neutral',()=>stopped()&&car.gear==='N')],
  recap:['Typical shift points: 1→2 at ~15, 2→3 at ~25, 3→4 at ~35, 4→5 at ~45 km/h.','Every change: accelerator off → clutch fully down → shift → clutch up smoothly.','Slowing down: brake first, then drop one gear to match your speed.']},
 {id:'l4',title:'Steering: cone slalom',desc:'Weave through 6 gates slowly, then park in the box',traffic:'none',signals:false,limit:20,
  setup(L){placeCar(-240,166,0,{running:true});L.d.g=0;cpAt(GATES[0][0],GATES[0][1],2.3)},
  tip:'Look where you want to go, not at the cone. Use 1st gear and clutch control.',
  steps:[...GATES.map((g,i)=>S(`Drive through gate ${i+1} of 6 (between the cones)`,(L)=>{const pz=L.d.pz??car.z;L.d.pz=car.z;if(pz<g[1]&&car.z>=g[1]){if(Math.abs(car.x-g[0])<2.4)return true;warn('gm','Missed the gate. Loop around and try again',null,0,3)}return false},{done(){const n=GATES[i+1];if(n)cpAt(n[0],n[1],2.3);else{beacon.visible=false;zone(-240,276,5,8)}}})),
   S('Stop inside the green box',()=>stopped()&&inRect(-240,276,2.6,4.2))],
  recap:['Look where you want to go, not at the cone.','Push-pull steering: hands at 10 and 2 (or 9 and 3). Feed the wheel, never cross your arms at speed.','Low speed with clutch control in 1st gives you time to steer.']},
 {id:'l5',title:'Speed breakers & potholes',desc:'Three Bengaluru humps: cross each below 15 km/h',traffic:'none',signals:false,
  setup(L){placeCar(-280,-305.75,PI/2,{running:true});L.d.b0=0;stats.brkPass=0},
  tip:'Brake before the hump, release as the front wheels climb. Use 2nd gear.',
  steps:[S('Drive along the road. First speed breaker ahead: slow below 15 km/h',()=>(stats.brkPass||0)>=1),
   S('Second breaker. Brake early, roll over gently',()=>(stats.brkPass||0)>=2),
   S('Third breaker',()=>(stats.brkPass||0)>=3),
   S('Pull over on the left and stop past the next junction',()=>stopped()&&car.x>95,{tip:'Clutch down before you stop.'})],
  recap:['Bengaluru breakers are often unpainted. Watch for bump signs and other cars slowing.','Below 15 km/h: brake BEFORE the hump, release just as the front wheels climb.','Use 2nd gear (1st for big humps) so you do not stall on the far side.']},
 {id:'l6',title:'Signals & a left turn',desc:'Stop behind the line at red, indicate, turn left into the left lane',traffic:'light',signals:true,
  setup(L){placeCar(-100,144.25,PI/2,{running:true});sigOverride={grp:1,axis:'x',phase:'red'};L.d.st=0},
  tip:'Red: stop behind the white line, not on the zebra crossing.',
  steps:[S('Drive to the signal ahead. It is RED: stop BEFORE the white stop line',(L)=>{const front=car.x+2;if(front>-11.2&&sigOverride.phase==='red'&&car.x<0)return false;return stopped()&&front<-10.9&&front>-60&&Math.abs(car.z-147)<6},{done(L){L.d.gT=simT+5}}),
   S('Wait for GREEN. Mirror check, then LEFT indicator on (Q)',(L)=>{if(simT>L.d.gT)sigOverride.phase='green';return sigOverride.phase==='green'&&car.ind===-1}),
   S('Turn LEFT and keep to the LEFT lane of the new road',()=>car.z<120&&car.x<0&&car.x>-8&&Math.abs(angN(car.h-PI))<0.45,{tip:'Short turn: you turn into the lane closest to the kerb.'}),
   S('Pull over and stop',()=>stopped())],
  recap:['Red: stop behind the white line, never on the zebra crossing.','Turning: Mirror → Signal → Manoeuvre. Indicator about 30 m before the junction.','Turn into the LEFT lane of the new road and let pedestrians finish crossing.']},
 {id:'l7',title:'Keep a safe distance',desc:'Follow a car that speeds up and brakes suddenly for 60 s',traffic:'none',signals:false,
  setup(L){placeCar(-280,-155.75,PI/2,{running:true});Object.assign(lead,{on:true,s:-262,v:0,prog:0,pt:0});lead.mesh.visible=true;L.d.t=0;L.d.ok=0},
  tip:'Green gap bar = safe. Count "one-thousand-one, one-thousand-two" behind the car ahead.',
  steps:[S('Move off and follow the white car. Keep the gap bar GREEN for 60 s',(L,dt)=>{if(lead.v>0.5||car.v>0.5)L.d.t+=dt;const g=lead.s-car.x-4;const mn=Math.max(4,car.v*1.6);const ok=g>=mn&&g<=40;if(L.d.t>0)L.d.ok+=ok?dt:0;if(g<2.5)warn('close','Too close! Brake and drop back','minor',-2,3);$('#lTime').textContent=Math.min(60,L.d.t).toFixed(0)+' s · '+(L.d.t>0?Math.round(100*L.d.ok/L.d.t):0)+'% safe';return L.d.t>=60})],
  stars(L){const p=L.d.ok/Math.max(1,L.d.t);let s=p>=0.8?3:p>=0.6?2:1;if(stats.bumps)s=1;return s},
  recap:['2-second rule: when the car ahead passes a pole, count "one-thousand-one, one-thousand-two" before you reach it.','In crawling traffic keep at least one car length: you should see the rear tyres of the car ahead touching the road.','Autos and buses stop suddenly. Cover the brake when they slow.']},
 {id:'l8',title:'Reverse & bay parking',desc:'Reverse straight between cones, then reverse into a bay',traffic:'none',signals:false,limit:12,
  setup(L){placeCar(-200,222,0,{running:true});zone(-200,193,3.4,6,0xffc400)},
  tip:'Reversing: turn the wheel the way you want the BACK of the car to go.',
  steps:[S('Clutch down, select Reverse (R). The rear camera turns on',()=>car.gear==='R'),
   S('Handbrake off. Lift the clutch slowly and reverse STRAIGHT between the cones into the yellow box',()=>car.z<194&&Math.abs(car.x+200)<1.4&&stopped(),{tip:'No accelerator needed. Clutch control only. Watch the rear camera.',done(){placeCar(-168.5,272,PI/2,{running:true,gear:'N',hb:true});zone(-177.2,280.75,2.7,5.5,0xffc400);toast('Part 2: bay parking','tip')}}),
   S('Bay parking: the free bay is behind you on the RIGHT. Clutch, Reverse, and steer RIGHT to swing the back in',()=>Math.abs(car.x+177.2)<0.6&&car.z>279.2&&car.z<282.6&&Math.abs(angN(car.h-PI))<0.2&&stopped(),{tip:'Go very slowly. Stop at the continuous beep. Straighten the wheel once the car is in line.'}),
   S('Parked! Neutral (N) and handbrake on (Space)',()=>car.gear==='N'&&car.hb)],
  recap:['Reverse slowly using clutch control. Most petrol cars need no accelerator here.','Steer the way you want the REAR of the car to go.','Check both mirrors and the rear camera. Stop at the continuous beep.']},
 {id:'l9',title:'Bengaluru traffic run',desc:'Signals, autos, bikes, buses, cows and a left and right turn',traffic:'full',signals:true,
  setup(L){placeCar(-280,-5.75,PI/2,{running:true});cpAt(-150,-5.75,3)},
  tip:'Keep left. Expect bikes on both sides. Honks are normal; stay calm.',
  steps:[S('Drive to the yellow marker. Keep left, watch the autos and bikes',()=>Math.hypot(car.x+150,car.z+5.75)<7,{done(){cpAt(0,-5.75,3)}}),
   S('Straight through the next signal (stop if red)',()=>Math.hypot(car.x,car.z+5.75)<7,{done(){cpAt(144.25,-70,3)}}),
   S('Turn LEFT at the next junction. Indicator on early (Q)',()=>Math.hypot(car.x-144.25,car.z+70)<7,{done(){cpAt(225,-155.75,3)}}),
   S('Turn RIGHT at the next junction. Indicator (E), wait for the green',()=>Math.hypot(car.x-225,car.z+155.75)<7,{done(){beacon.visible=false;target=null;zone(270,-155.75,9,3.5)}}),
   S('Pull over and stop in the green box',()=>stopped()&&inRect(270,-155.75,5,2.2))],
  recap:['Keep left. Overtake only from the right.','Expect bikes on both sides. Check the mirrors before every turn or lane change.','Honks are normal here. Stay calm and drive at your own speed.']}
];
let L=null;
function startLesson(def){resetStats();zoneM.visible=false;beacon.visible=false;target=null;lead.on=false;lead.mesh.visible=false;sigOverride=null;
  L={def,i:0,t:0,d:{}};signalsOn=def.signals;speedLimit=def.limit||40;def.setup(L);trafficLevel=def.traffic;spawnTraffic(def.traffic);mode='drive';showHUD();showStep();if(def.id!=='l1'&&camMode!==0){} }
function startFree(){resetStats();zoneM.visible=false;beacon.visible=false;target=null;lead.on=false;lead.mesh.visible=false;sigOverride=null;signalsOn=true;speedLimit=40;
  L={def:{id:'free',title:'Free drive',steps:[],tip:'Drive anywhere. Collect coins for good habits.'},i:0,t:0,d:{}};placeCar(-225,144.25,PI/2,{running:true,gear:'N',hb:true});trafficLevel='full';spawnTraffic('full');mode='drive';showHUD();showStep()}
function showStep(){const d=L.def;$('#lTitle').textContent=d.title;$('#lTime').textContent='';const st=d.steps[L.i];$('#step').textContent=st?st.text:'Drive freely around the city. Keep left, obey signals, keep your distance.';$('#tip').textContent=(st&&st.tip)||d.tip||'';
  $('#dots').innerHTML=d.steps.map((_,i)=>`<i class="${i<L.i?'on':''}"></i>`).join('');if(st)speak(st.text)}
function lessonTick(dt){if(!L)return;L.t+=dt;const st=L.def.steps[L.i];if(!st)return;if(st.check(L,dt)){st.done&&st.done(L);coinsRun+=10;sfx.good();L.i++;if(L.i>=L.def.steps.length)finish();else{toast('Step done (+10)','good');showStep()}}}
function finish(){const d=L.def;let stars;if(d.stars)stars=d.stars(L);else{const pts=stats.stalls*8+stats.bumps*20+stats.red*30+stats.wrong*15+stats.brk*10+stats.minor*4+stats.speed*6+stats.peds*40;stars=pts<=12?3:pts<=40?2:1}
  coinsRun+=stars*25;save.coins=(save.coins||0)+Math.max(0,coinsRun);save.stars[d.id]=Math.max(save.stars[d.id]||0,stars);persist();
  mode='result';$('#hud').classList.add('hide');$('#result').classList.remove('hide');$('#rTitle').textContent=`${d.title}: well done, ${pname()}!`;$('#rStars').innerHTML='★'.repeat(stars)+'<s>'+'★'.repeat(3-stars)+'</s>';
  $('#rStats').innerHTML=[['Stalls',stats.stalls],['Bumps',stats.bumps],['Red signals',stats.red],['Wrong side',stats.wrong],['Fast breakers',stats.brk],['Small slips',stats.minor+stats.speed],['Coins',Math.max(0,coinsRun)],['Time',Math.round(L.t)+' s']].map(([a,b])=>`<span>${a}: <b>${b}</b></span>`).join('');
  $('#rRecap').innerHTML='<b style="margin-left:-16px;display:block">Remember in the real car</b>'+d.recap.map(r=>`<li>${r}</li>`).join('');
  const idx=LESSONS.indexOf(d);$('#rNext').classList.toggle('hide',idx<0||idx>=LESSONS.length-1);speak(`Well done ${pname()}. Lesson complete. ${stars} star${stars>1?'s':''}. ${d.recap[0]}`);sfx.good()}
$('#rRetry').onclick=()=>{$('#result').classList.add('hide');startLesson(L.def)};
$('#rNext').onclick=()=>{$('#result').classList.add('hide');startLesson(LESSONS[LESSONS.indexOf(L.def)+1])};
$('#rMenu').onclick=()=>{$('#result').classList.add('hide');L=null;openMenu()};

/* ---------- menu ---------- */
let mode='menu';
function showHUD(){$('#menu').classList.add('hide');$('#hud').classList.remove('hide');document.body.classList.toggle('touch',save.set.touch);$('#touch').classList.toggle('hide',!save.set.touch);layout()}
function openMenu(){mode='menu';$('#hud').classList.add('hide');$('#menu').classList.remove('hide');renderMenu();layout()}
function resume(){mode='drive';showHUD()}
function starStr(n){return'★'.repeat(n)+'<s>'+'★'.repeat(3-n)+'</s>'}
function renderMenu(){const tot=LESSONS.reduce((a,l)=>a+(save.stars[l.id]||0),0);const lvl=tot<9?'Learner (L board)':tot<18?'Getting there':tot<25?'Confident':'Bengaluru-ready';
  $('#badge').innerHTML=`<span>Level: <b>${lvl}</b></span><span>Stars <b>${tot}/27</b></span><span>Coins <b>${save.coins||0}</b></span>`;
  $('#lessons').innerHTML=LESSONS.map((l,i)=>`<button class="lc" data-i="${i}"><span class="n">${i+1}</span><span><b>${l.title}</b><small>${l.desc}</small></span><span class="stars">${starStr(save.stars[l.id]||0)}</span></button>`).join('');
  $('#resumeRow').innerHTML=L&&L.def?`<button class="big" id="bResume">Resume: ${L.def.title}</button>`:'';const br=$('#bResume');if(br)br.onclick=resume;
  for(const b of document.querySelectorAll('.lc'))b.onclick=()=>{initAudio();startLesson(LESSONS[+b.dataset.i])};
  $('#hello').textContent=save.name?`Hi ${save.name}!`:'';renderCars();
  $('#oVoice').checked=save.set.voice;$('#oSound').checked=save.set.sound;$('#oTouch').checked=save.set.touch;$('#oMirror').checked=save.set.mirrors;$('#oRev').value=save.set.rev;$('#oGfx').value=save.set.gfx}
const CARS=[{id:'suv',name:'Compact SUV',spec:'1.0 turbo petrol · 5-speed manual · right-hand drive',ok:true},
  {id:'hatch',name:'City hatchback',spec:'Small and nimble · 5-speed manual'},{id:'sedan',name:'Family sedan',spec:'Longer boot, trickier parking · manual'},
  {id:'auto',name:'SUV automatic',spec:'AMT / CVT · no clutch pedal'},{id:'ev',name:'Electric car',spec:'Silent, instant torque, one-pedal driving'}];
const CARSVG={suv:'M6 30h52l-2-9-10-2-7-7H18l-8 7-4 2z',hatch:'M6 30h52l-2-8-12-3-7-6H20l-7 7-6 2z',sedan:'M4 30h56l-2-7-12-2-8-7H24l-8 7-10 2z',auto:'M6 30h52l-2-9-10-2-7-7H18l-8 7-4 2z',ev:'M5 30h54l-3-8-12-3-8-6H22l-8 6-8 3z'};
const carIcon=id=>`<svg viewBox="0 0 64 38" aria-hidden="true"><path d="${CARSVG[id]}" fill="currentColor"/><circle cx="18" cy="31" r="5" fill="#111" stroke="currentColor" stroke-width="2"/><circle cx="46" cy="31" r="5" fill="#111" stroke="currentColor" stroke-width="2"/></svg>`;
function renderCars(){$('#cars').innerHTML=CARS.map(c=>c.ok?`<div class="car on"><span class="ci" style="color:${'#'+new THREE.Color(PAINTS[save.paint][0]).offsetHSL(0,0,save.paint==='black'?0.25:0).getHexString()}">${carIcon(c.id)}</span><span class="ct"><b>${c.name} <i class="pill go">Selected</i></b><small>${c.spec}</small><span class="sw">${Object.entries(PAINTS).map(([k,[h,n]])=>`<button data-paint="${k}" title="${n}" aria-label="${n}" class="${k===save.paint?'on':''}" style="background:#${new THREE.Color(h).getHexString()}"></button>`).join('')}</span><small>Paint: ${PAINTS[save.paint][1]}</small></span></div>`
  :`<div class="car soon" aria-disabled="true"><span class="ci">${carIcon(c.id)}</span><span class="ct"><b>${c.name} <i class="pill">Coming soon</i></b><small>${c.spec}</small></span></div>`).join('');
  for(const b of document.querySelectorAll('#cars [data-paint]'))b.onclick=()=>{setPaint(b.dataset.paint);persist();renderCars()}}
/* ---------- player name ---------- */
function askName(){$('#nameIn').value=save.name||'';$('#nameDlg').classList.remove('hide');setTimeout(()=>$('#nameIn').focus(),50)}
$('#nameForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#nameIn').value.replace(/\s+/g,' ').trim().slice(0,20);if(!v)return;save.name=v;persist();$('#nameDlg').classList.add('hide');initAudio();renderMenu();speak(`Hi ${v}. Pick a lesson to begin.`)});
$('#bName').onclick=askName;
/* ---------- big map ---------- */
const DCOL={city:'#5b5a55',market:'#6e5a46',tech:'#4b5d70',res:'#5e6450',lake:'#3f6f7e',park:'#4e7a3a',cricket:'#4e7a3a',pg:'#8f8e88'};
function drawBigMap(){const c=$('#bm'),g=c.getContext('2d'),W=c.width,k=W/(2*EXT+60),X=x=>(x+EXT+30)*k;g.fillStyle='#2f3127';g.fillRect(0,0,W,W);
  for(let x0=-900;x0<900;x0+=150)for(let z0=-900;z0<900;z0+=150){const d=DIST(x0,z0);g.fillStyle=DCOL[d];g.fillRect(X(Math.max(x0,-EXT)),X(Math.max(z0,-EXT)),(Math.min(x0+150,EXT)-Math.max(x0,-EXT))*k,(Math.min(z0+150,EXT)-Math.max(z0,-EXT))*k);if(d==='lake'){g.fillStyle='#6fa8bd';g.beginPath();g.arc(X(x0+75),X(z0+75),52*k,0,7);g.fill()}}
  g.strokeStyle='#202124';g.lineWidth=15*k+2;for(const v of G){g.beginPath();g.moveTo(X(-EXT),X(v));g.lineTo(X(EXT),X(v));g.stroke();g.beginPath();g.moveTo(X(v),X(-EXT));g.lineTo(X(v),X(EXT));g.stroke()}
  g.strokeStyle='#ffffff30';g.lineWidth=1;for(const v of G){g.beginPath();g.moveTo(X(-EXT),X(v));g.lineTo(X(EXT),X(v));g.stroke();g.beginPath();g.moveTo(X(v),X(-EXT));g.lineTo(X(v),X(EXT));g.stroke()}
  g.strokeStyle='#a46fd0';g.lineWidth=4;g.setLineDash([10,6]);g.beginPath();g.moveTo(X(-EXT),X(0));g.lineTo(X(EXT),X(0));g.stroke();g.setLineDash([]);
  g.fillStyle='#f4c800';for(const[ax,gg,s2]of BRK){const[x,z]=WP(ax,gg,s2,0);g.fillRect(X(x)-2,X(z)-2,4,4)}
  g.font='600 15px Barlow,sans-serif';g.textAlign='center';for(const[x,z,t]of LABELS){g.fillStyle='#000a';g.fillText(t,X(x)+1,X(z)+1);g.fillStyle='#fff';g.fillText(t,X(x),X(z))}
  if(target){g.fillStyle='#ffc400';g.beginPath();g.arc(X(target[0]),X(target[1]),8,0,7);g.fill()}
  g.save();g.translate(X(car.x),X(car.z));g.rotate(-car.h+PI);g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2;g.beginPath();g.moveTo(0,-13);g.lineTo(9,9);g.lineTo(-9,9);g.closePath();g.fill();g.stroke();g.restore()}
function openMap(){if(mode!=='drive')return;mode='map';drawBigMap();$('#bigmap').classList.remove('hide')}
function closeMap(){if(mode!=='map')return;$('#bigmap').classList.add('hide');mode='drive'}
$('#bMap').onclick=openMap;$('#bmClose').onclick=closeMap;
$('#oGfx').onchange=e=>{save.set.gfx=e.target.value;persist();location.reload()};
$('#bFree').onclick=()=>{initAudio();startFree()};
$('#bMenu').onclick=openMenu;$('#bCam').onclick=cycleCam;
for(const[id,k]of[['oVoice','voice'],['oSound','sound'],['oTouch','touch'],['oMirror','mirrors']])$('#'+id).onchange=e=>{save.set[k]=e.target.checked;persist()};
$('#oRev').onchange=e=>{save.set.rev=e.target.value;persist();drawH()};

/* ---------- H pattern ---------- */
function hpos(){return save.set.rev==='tl'?{cols:[34,58,82],R:[12,14],'1':[34,14],'2':[34,56],'3':[58,14],'4':[58,56],'5':[82,14]}:{cols:[20,50,80],R:[80,56],'1':[20,14],'2':[20,56],'3':[50,14],'4':[50,56],'5':[80,14]}}
function drawH(){const p=hpos();const xs=[...p.cols,p.R[0]];let s=`<line x1="${Math.min(...xs)}" y1="35" x2="${Math.max(...xs)}" y2="35"/>`;for(const x of p.cols)s+=`<line x1="${x}" y1="14" x2="${x}" y2="56"/>`;s+=`<line x1="${p.R[0]}" y1="35" x2="${p.R[0]}" y2="${p.R[1]}"/>`;
  for(const g of['1','2','3','4','5','R']){const[x,y]=p[g];const on=car.gear===g;s+=`<circle data-g="${g}" cx="${x}" cy="${y}" r="9" class="${on?'on':''}"/><text x="${x}" y="${y}" class="${on?'on':''}">${g}</text>`}
  s+=`<circle data-g="N" cx="50" cy="35" r="${car.gear==='N'?6:4}" class="${car.gear==='N'?'on':''}"/>`;$('#hpat').innerHTML=s}
$('#hpat').addEventListener('pointerdown',e=>{const g=e.target.dataset&&e.target.dataset.g;if(g)shiftTo(g);e.stopPropagation()});

/* ---------- touch controls ---------- */
(function(){const wh=$('#tWheel');let a0=null,base=0,rot=0;const ang=e=>{const r=wh.getBoundingClientRect();return Math.atan2(e.clientX-(r.left+r.width/2),-(e.clientY-(r.top+r.height/2)))};
  wh.addEventListener('pointerdown',e=>{wh.setPointerCapture(e.pointerId);a0=ang(e);base=rot});
  wh.addEventListener('pointermove',e=>{if(a0===null)return;let d=angN(ang(e)-a0);rot=clamp(base+d,-4.2,4.2);if(Math.abs(d)>2.5){a0=ang(e);base=rot}tch.steer=clamp(-rot/4.2,-1,1)});
  const up=()=>{a0=null;tch.steer=null;rot=-car.steer*4.2};wh.addEventListener('pointerup',up);wh.addEventListener('pointercancel',up);
  setInterval(()=>{if(a0===null)rot=-car.steer*4.2;$('#tWg').setAttribute('transform',`rotate(${rot*180/PI})`)},33);
  for(const p of document.querySelectorAll('.tp')){const k=p.dataset.p;const set=e=>{const r=p.getBoundingClientRect();tch[k]=clamp((e.clientY-r.top)/r.height*1.15,0,1)};
    p.addEventListener('pointerdown',e=>{p.setPointerCapture(e.pointerId);initAudio();set(e)});p.addEventListener('pointermove',e=>{if(tch[k]!==null)set(e)});
    const rel=()=>{tch[k]=null};p.addEventListener('pointerup',rel);p.addEventListener('pointercancel',rel)}
  for(const b of document.querySelectorAll('#tBtns button'))b.addEventListener('pointerdown',e=>{e.preventDefault();initAudio();const k=b.dataset.k;if(k==='indL')toggleInd(-1);else if(k==='indR')toggleInd(1);else if(k==='hb')car.hb=!car.hb;else if(k==='start')ignition();else if(k==='belt')car.belt=!car.belt;else if(k==='horn')horn()})})();

/* ---------- HUD ---------- */
const tPeds=[...document.querySelectorAll('.tp')].map(e=>({k:e.dataset.p,i:e.querySelector('i')}));const mini=$('#mini').getContext('2d'),rad=$('#radar').getContext('2d');
const last={};const setT=(id,v)=>{if(last[id]!==v){last[id]=v;$(id).textContent=v}};const tog=(id,c,on)=>{const k=id+c;if(last[k]!==on){last[k]=on;$(id).classList.toggle(c,on)}};
function hud(){const k=kmh();setT('#spd',Math.round(k));setT('#rpmT',(car.rpm/1000).toFixed(1));$('#tArc').setAttribute('stroke-dasharray',`${clamp(car.rpm/7000*100,0,100).toFixed(1)} 100`);
  setT('#gearT',car.gear);const gn=+car.gear||0;setT('#shiftT',car.running&&gn&&gn<5&&car.rpm>2700?'▲ '+(gn+1):car.running&&gn>1&&car.rpm<1300&&car.eng>0.9?'▼ '+(gn-1):'');
  tog('#lpEng','on',!car.running);tog('#lpHb','on',car.hb);tog('#lpBelt','on',!car.belt);const blink=simT%0.8<0.4;tog('#lpInd','ind',car.ind!==0&&blink);setT('#lpInd',car.ind<0?'◀ LEFT':car.ind>0?'RIGHT ▶':'◀ ▶');
  $('#pbC i').style.height=car.clutch*100+'%';for(const p of tPeds)p.i.style.height=car[p.k]*100+'%';$('#pbB i').style.height=car.brk*100+'%';$('#pbA i').style.height=car.thr*100+'%';tog('#pbC','bitev',car.gear!=='N'&&car.eng>0.05&&car.eng<0.95);
  setT('#sCoins',String((save.coins||0)+Math.max(0,coinsRun)));setT('#sStall',String(stats.stalls));setT('#sBump',String(stats.bumps));setT('#limT',String(speedLimit));
  // signal ahead
  const[ax,dir]=headAxis(car.h);const ra=roadAt(car.x,car.z);let sigTxt='No signal ahead',sc=null;
  if(ax){const j=ax==='x'?ra.ax:ra.az;if(j!=null){const pos=ax==='x'?car.x:car.z;let best=null;for(let k2=0;k2<NG;k2++){const d=(G[k2]-pos)*dir-HALF-4.3;if(d>-2&&(best===null||d<best.d))best={d,k:k2}}
    if(best&&best.d<120){const[i,jj]=ax==='x'?[best.k,j]:[j,best.k];const[st,rem]=sigState(i,jj,ax);sc=st;const nm={R:'RED',A:'AMBER',G:'GREEN',F:'Flashing amber: go slow'}[st];sigTxt=`Signal ${Math.max(0,Math.round(best.d))} m · ${nm}${rem&&st!=='F'?' '+Math.ceil(rem)+'s':''}`}}}
  const col={R:'#ff3b30',A:'#ffb000',G:'#2bd46a',F:'#ffb000'}[sc];const sk=sc+'|'+sigTxt;if(last.sk!==sk){last.sk=sk;$('#sigT').innerHTML=(sc?`<span class="lt" style="background:${col}"></span>`:'')+sigTxt}
  // gap
  let gtxt='Road clear',gc='#9aa';if(sens.gap<45){const tg=car.v>1.5?sens.gap/car.v:99;const okd=car.v>1.5?tg>=2:sens.gap>=3;gc=okd?'#4ade80':(car.v>1.5?tg>=1:sens.gap>=1.5)?'#ffb020':'#ff5a4a';gtxt=`Gap ahead ${sens.gap.toFixed(sens.gap<10?1:0)} m${car.v>1.5?' · '+Math.min(9.9,tg).toFixed(1)+' s':''}`}
  setT('#gap',gtxt);$('#gap').style.color=gc;
  if(car.gear==='R')setT('#rearD',sens.b<3?sens.b.toFixed(1)+' m':'');
  // radar
  rad.clearRect(0,0,208,248);rad.save();rad.translate(104,124);const zc=d=>d<0.4?'#ff3b30':d<0.9?'#ffb020':d<1.8?'#ffe066':'#ffffff22';
  rad.fillStyle='#0b0b0d';rad.strokeStyle='#ffc400';rad.lineWidth=2;rad.beginPath();rad.roundRect?rad.roundRect(-26,-52,52,104,12):rad.rect(-26,-52,52,104);rad.fill();rad.stroke();
  rad.fillStyle='#3a4a58';rad.fillRect(-20,-30,40,22);rad.fillRect(-20,22,40,14);
  rad.lineWidth=7;rad.lineCap='round';const arc=(cx,cy,r,a0,a1,c)=>{rad.strokeStyle=c;rad.beginPath();rad.arc(cx,cy,r,a0,a1);rad.stroke()};
  arc(0,-40,34,-2.3,-0.84,zc(sens.f));arc(0,40,34,0.84,2.3,zc(sens.b));arc(-18,0,30,2.6,3.68,zc(sens.l));arc(18,0,30,-0.54,0.54,zc(sens.r));
  rad.fillStyle='#fff';rad.font='bold 20px Barlow';rad.textAlign='center';if(sens.f<3)rad.fillText(sens.f.toFixed(1),0,-92);if(sens.b<3)rad.fillText(sens.b.toFixed(1),0,108);rad.restore();
  // minimap (north = -z up)
  const s=0.42,W2=264;mini.fillStyle='#3a3d2c';mini.fillRect(0,0,W2,W2);mini.save();mini.translate(W2/2,W2/2);mini.scale(1,1);
  mini.strokeStyle='#6b6e72';mini.lineWidth=15*s*2;for(const g of G){mini.beginPath();mini.moveTo((-EXT-car.x)*s*2,(g-car.z)*s*2);mini.lineTo((EXT-car.x)*s*2,(g-car.z)*s*2);mini.stroke();mini.beginPath();mini.moveTo((g-car.x)*s*2,(-EXT-car.z)*s*2);mini.lineTo((g-car.x)*s*2,(EXT-car.z)*s*2);mini.stroke()}
  mini.fillStyle='#8f8e88';mini.fillRect((PG.x0-car.x)*s*2,(PG.z0-car.z)*s*2,(PG.x1-PG.x0)*s*2,(PG.z1-PG.z0)*s*2);
  for(const v of pool)if(v.on){mini.fillStyle=v.type==='bus'?'#5b9bd5':v.type==='auto'?'#f2c200':'#ddd';mini.fillRect((v.x-car.x)*s*2-3,(v.z-car.z)*s*2-3,6,6)}
  if(target){mini.fillStyle='#ffc400';mini.beginPath();mini.arc((target[0]-car.x)*s*2,(target[1]-car.z)*s*2,9,0,7);mini.fill()}
  mini.rotate(-car.h+PI);mini.fillStyle='#fff';mini.beginPath();mini.moveTo(0,-14);mini.lineTo(9,10);mini.lineTo(-9,10);mini.closePath();mini.fill();mini.restore()}

/* ---------- main loop ---------- */
let lastT=performance.now(),prev={x:0,z:0,h:0},bumpCool=0;
function frame(now){const dt=Math.min(0.05,(now-lastT)/1000);lastT=now;simT+=dt;
  if(mode==='drive'){inputs(dt);prev.x=car.x;prev.z=car.z;prev.h=car.h;const vb=car.v;physics(dt);
    const hit=hitAt(car.x,car.z,car.h);if(hit&&!hitAt(prev.x,prev.z,prev.h)){car.x=prev.x;car.z=prev.z;car.h=prev.h;car.v=-vb*0.2;
      if(Math.abs(vb)>0.25&&simT>bumpCool){bumpCool=simT+0.8;stats.bumps++;coinsRun-=5;sfx.thud();car.jolt=1.2;const nm={veh:'You bumped a vehicle!',ped:'You hit a pedestrian! Always yield to people',cone:'Cone hit',kerb:'Hit the footpath kerb',median:'Hit the road divider',wall:'Hit a wall'}[hit.kind]||'Bump!';if(hit.kind==='ped')stats.peds++;toast(nm+' (-5)','bad');if(hit.kind==='ped'||hit.kind==='veh')speak(nm)}}
    sensors();rules(dt);lessonTick(dt);
    // parking beeps
    const rev=car.gear==='R',near=rev?sens.b:(kmh()<8?Math.min(sens.f,9):9);beepT-=dt;if(near<1.6&&mode==='drive'){if(near<0.35){if(beepT<=0){sfx.beep();beepT=0.09}}else if(beepT<=0){sfx.beep();beepT=0.12+near*0.45}}
    if(car.ind&&Math.floor(simT/0.4)!==Math.floor((simT-dt)/0.4))sfx.tick()}
  // lead car (lesson 7)
  if(lead.on&&mode==='drive'){const P=[[5,8],[5,12],[4,3],[3,0],[6,10],[5,14],[3,4],[3,0],[7,11],[5,6],[6,12],[10,9]];if(car.v>0.5||lead.prog>0||lead.pt>0){lead.pt+=dt;if(lead.pt>P[lead.prog%P.length][0]){lead.pt=0;lead.prog++}}
    const tv=(car.v>0.5||lead.prog>0)?P[lead.prog%P.length][1]:0;lead.v=tv>lead.v?Math.min(tv,lead.v+2.3*dt):Math.max(tv,lead.v-4.5*dt);lead.s+=lead.v*dt;lead.mesh.position.set(lead.s,0,-155.75);lead.mesh.rotation.y=PI/2;setBox(lead.box,lead.s,-155.75,PI/2)}
  updateAI(dt);updateLights();
  // car visuals
  carG.position.set(car.x,0,car.z);carG.rotation.y=car.h;car.jolt=Math.max(0,car.jolt-dt*3);ext.position.y=Math.sin(simT*30)*0.025*car.jolt;
  for(const w of wheels){w.sp.rotation.x+=car.v/0.33*dt;w.piv.rotation.y=w.front?car.steer*0.6:0}
  swIn.rotation.z=-car.steer*5.2;
  const bl=simT%0.8<0.4;setC(indML,car.ind<0&&bl?0xffa000:0x6a3d00);setC(indMR,car.ind>0&&bl?0xffa000:0x6a3d00);setC(tailM,car.brk>0.1?0xff2020:0x6a0d10);setC(revM,car.gear==='R'?0xffffff:0x777777);
  carG.updateMatrixWorld();updateCamera(dt);renderAll();if(mode==='drive')hud();engineAudio();requestAnimationFrame(frame)}

/* ---------- boot ---------- */
placeCar(-270,172,0,{running:false});spawnTraffic('light');trafficLevel='light';drawH();
$('#load').remove();openMenu();if(!save.name)askName();requestAnimationFrame(frame);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='drive')openMenu()});
if(window.speechSynthesis)try{speechSynthesis.getVoices()}catch(e){}
})();
