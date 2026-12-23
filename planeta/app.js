{
'use strict';
const $=i=>document.getElementById(i),cv=$('c');
const V={add:(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(...a),norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]},
 rot:(v,k,t)=>{const c=Math.cos(t),s=Math.sin(t),x=V.cross(k,v),d=V.dot(k,v)*(1-c);return[0,1,2].map(i=>v[i]*c+x[i]*s+k[i]*d)}};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const R=1000,calm=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer: coarse)').matches;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=s=>{let h=2166136261;for(const c of s.normalize('NFC').toLowerCase().trim())h=Math.imul(h^c.codePointAt(0),16777619);h^=h>>>15;return Math.imul(h,0x85ebca6b)^h>>>13};
const hex=h=>[1,3,5].map(i=>(parseInt(h.substr(i,2),16)/255)**2.2);

// ---------- WebGL ----------
const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const fail=t=>{$('msg').textContent=t};
const okGL=gl&&(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
const src=i=>$(i).textContent.trim();
const par=okGL&&gl.getExtension('KHR_parallel_shader_compile');
const prog=id=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,src('vs')],[gl.FRAGMENT_SHADER,src('common')+'\n'+src(id)]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);p['s'+t]=h}
 gl.linkProgram(p);return{p,id}};
const ready=async P=>{if(par)while(!gl.getProgramParameter(P.p,par.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,30));
 if(!gl.getProgramParameter(P.p,gl.LINK_STATUS))throw Error(P.id+': '+(gl.getShaderInfoLog(P.p['s'+gl.FRAGMENT_SHADER])||gl.getProgramInfoLog(P.p)));
 P.u={};const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(P.p,i);P.u[a.name.replace('[0]','')]={l:gl.getUniformLocation(P.p,a.name),t:a.type}}return P};
const use=(P,o)=>{gl.useProgram(P.p);let unit=0;for(const k in o){const u=P.u[k];if(!u)continue;const v=o[k];switch(u.t){
 case gl.FLOAT:gl.uniform1f(u.l,v);break;case gl.INT:gl.uniform1i(u.l,v);break;case gl.FLOAT_VEC2:gl.uniform2fv(u.l,v);break;case gl.FLOAT_VEC3:gl.uniform3fv(u.l,v);break;case gl.FLOAT_VEC4:gl.uniform4fv(u.l,v);break;case gl.FLOAT_MAT3:gl.uniformMatrix3fv(u.l,false,v);break;
 default:gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(u.t===gl.SAMPLER_CUBE?gl.TEXTURE_CUBE_MAP:u.t===gl.SAMPLER_3D?gl.TEXTURE_3D:gl.TEXTURE_2D,v);gl.uniform1i(u.l,unit++)}}};
const tri=()=>gl.drawArrays(gl.TRIANGLES,0,3);
const nap=()=>new Promise(r=>setTimeout(r,0));

// Textura 3D de ruido: R = fbm suave, G = Worley invertido (nubes, copas de árboles)
async function noiseTex(){const N=64,D=new Float32Array(N**3*2),r=rng(77);
 const lat=n=>Float32Array.from({length:n**3},()=>r()*2-1),L=[8,16,32].map(n=>[n,lat(n)]),W=[4,8,16].map(n=>[n,Float32Array.from({length:n**3*3},r)]);
 const val=([n,a],x,y,z)=>{x*=n;y*=n;z*=n;const i=x|0,j=y|0,k=z|0,f=t=>t*t*t*(t*(t*6-15)+10),u=f(x-i),v=f(y-j),w=f(z-k),g=(p,q,s)=>a[((k+s)%n*n+(j+q)%n)*n+(i+p)%n];
  return mix(mix(mix(g(0,0,0),g(1,0,0),u),mix(g(0,1,0),g(1,1,0),u),v),mix(mix(g(0,0,1),g(1,0,1),u),mix(g(0,1,1),g(1,1,1),u),v),w)};
 const wor=([n,a],x,y,z)=>{x*=n;y*=n;z*=n;const i=x|0,j=y|0,k=z|0;let m=9;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let q=-1;q<2;q++){const o=(((k+c+n)%n*n+(j+b+n)%n)*n+(i+q+n)%n)*3;
   const dx=i+q+a[o]-x,dy=j+b+a[o+1]-y,dz=k+c+a[o+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<m)m=d}return 1-Math.min(1,Math.sqrt(m))};
 let o=0;for(let z=0;z<N;z++){for(let y=0;y<N;y++)for(let x=0;x<N;x++){const p=(x+.5)/N,q=(y+.5)/N,s=(z+.5)/N;
   const f=val(L[0],p,q,s)*.6+val(L[1],p,q,s)*.28+val(L[2],p,q,s)*.12;D[o++]=f;D[o++]=clamp(wor(W[0],p,q,s)*.6+wor(W[1],p,q,s)*.28+wor(W[2],p,q,s)*.16+f*.12,0,1)}if(z%8===7)await nap()}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.RG16F,N,N,N,0,gl.RG,gl.FLOAT,D);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}

// ---------- Planeta a partir de un nombre ----------
const TYPES=[
 {n:'Mundo templado',br:[.0062,.0145,.034],c:['#cdb487','#2f5a22','#6f7a35','#6a5d50','#91806a','#f4f8ff','#03203f','#1f8f97','#3dffd0','#cdb79a'],snow:24,mnt:40,mesa:0},
 {n:'Mundo de cañones',br:[.011,.0145,.021],c:['#e0a468','#a8562c','#c98848','#8c3f22','#d58a51','#ffe9d2','#0b3a44','#2aa79a','#46e6ff','#e0b48a'],snow:46,mnt:33,mesa:.75},
 {n:'Mundo coral',br:[.008,.0125,.032],c:['#f0d6bd','#b3324f','#dd7a5e','#5d4a5e','#9c7785','#fff3f3','#063352','#22b5b8','#ff7ac0','#e6b8b4'],snow:27,mnt:38,mesa:0},
 {n:'Mundo glacial',br:[.0058,.0155,.03],c:['#aebfc8','#8fa9b5','#c9d8df','#42525f','#6f8494','#f7fbff','#052c46','#3fa3bd','#66c8ff','#c6d6e6'],snow:9,mnt:42,mesa:0},
 {n:'Mundo volcánico',br:[.0155,.0115,.0095],c:['#2a2322','#3a3230','#4c3f39','#1d1a1b','#4a3b36','#b9aca4','#160503','#5a1006','#ff6a2a','#a8786a'],snow:60,mnt:46,mesa:0,lava:1},
 {n:'Mundo índigo',br:[.0095,.0092,.027],c:['#d9c9dd','#234a78','#3f8a92','#544668','#8b769a','#f5f2ff','#120f45','#3a6fc0','#a98bff','#b9a9dd'],snow:28,mnt:40,mesa:0}];
const K=['cSand','cVeg','cVeg2','cRock','cRock2','cSnow','cDeep','cShal','cGlow','cRing'];
function makeWorld(name){const h=hash(name),r=rng(h);for(let i=0;i<4;i++)r();
 const T=TYPES[Math.floor(r()*TYPES.length)],w={name,T,r,br:T.br.map(x=>x*(.5+r()*.18)),off:[r()*40-20,r()*40-20,r()*40-20],sea:-.02+r()*.13,mnt:T.mnt*(.85+r()*.35),mesa:T.mesa,cov:-.15+r()*.17,ring:r()<.68?1:0,lava:T.lava?1:0,snow:T.snow};
 const ta=r()*6.28,tl=.25+r()*.35;w.rn=V.norm([Math.sin(tl)*Math.cos(ta),Math.cos(tl),Math.sin(tl)*Math.sin(ta)]);
 w.moonR=170+r()*260;w.moonA=r()*6.28;w.pal=Object.fromEntries(K.map((k,i)=>[k,hex(T.c[i])]));w.root=[45,47,48,50,52,43][Math.floor(r()*6)];w.mode=T.lava?1:Math.floor(r()*3);return w}

const SZ=+new URLSearchParams(location.search).get('s')||(coarse?1024:1536);let cube,P={},noise,world,hts,sky,HN=320,fbo;
async function bake(w,onp){const S=SZ,N=coarse?4:3;if(!cube){cube=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);gl.texStorage2D(gl.TEXTURE_CUBE_MAP,Math.floor(Math.log2(S))+1,gl.RGBA16F,S,S);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);fbo=gl.createFramebuffer()}
 const st=Math.ceil(S/N);
 for(let f=0;f<6;f++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,cube,0);
  gl.viewport(0,0,S,S);gl.enable(gl.SCISSOR_TEST);gl.scissor(x*st,y*st,st,st);
  use(P.bake,{uFace:f,uSize:S,uSea:w.sea,uMnt:w.mnt,uMesa:w.mesa,uOff:w.off});tri();gl.disable(gl.SCISSOR_TEST);gl.flush();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);onp((f*N*N+y*N+x+1)/(6*N*N));await new Promise(r=>requestAnimationFrame(r))}
 gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
 // copia de alturas para la CPU (vuelo y balizas)
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,HN,HN);hts=[];sky=[];
 for(let f=0;f<6;f++){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.viewport(0,0,HN,HN);
  use(P.read,{uH:cube,uFace:f,uSize:HN});tri();const b=new Uint8Array(HN*HN*4);gl.readPixels(0,0,HN,HN,gl.RGBA,gl.UNSIGNED_BYTE,b);hts.push(Float32Array.from({length:HN*HN},(_,i)=>(b[i*4]+b[i*4+1]/255)/255*96-32));sky.push(Float32Array.from({length:HN*HN},(_,i)=>b[i*4+2]/255));await nap()}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteTexture(t)}
function height(p,T=hts){const[x,y,z]=p,a=Math.abs(x),b=Math.abs(y),c=Math.abs(z);let f,s,t,m;
 if(a>=b&&a>=c){m=a;f=x>0?0:1;s=x>0?-z:z;t=-y}else if(b>=c){m=b;f=y>0?2:3;s=x;t=y>0?z:-z}else{m=c;f=z>0?4:5;s=z>0?x:-x;t=-y}
 const u=clamp((s/m+1)*.5*HN-.5,0,HN-1.001),v=clamp((t/m+1)*.5*HN-.5,0,HN-1.001),i=u|0,j=v|0,F=T[f],k=j*HN+i;
 return mix(mix(F[k],F[k+1],u-i),mix(F[k+HN],F[k+HN+1],u-i),v-j)}

// ---------- Estado ----------
let mode='menu',cam={p:[0,0,3200],f:[0,0,-1],u:[0,1,0]},ship={p:[0,0,2600],f:[0,0,-1],u:[0,1,0],v:0,yaw:0,pit:0,roll:0},beac=[],sun=[1,0,0],sun0=[1,0,0],axis=[0,1,0],sunA=0,warp=0,fade=0,auto=true,wake=.25,aur=0,time=0,frame=0,found=0,thr=.4,sayT,tw=0;
const keys={},inp={x:0,y:0,on:false,boost:false};
const say=(t,s=5)=>{$('say').textContent=t;$('say').style.opacity=1;clearTimeout(sayT);sayT=setTimeout(()=>$('say').style.opacity=0,s*1000)};
const tang=(a,b)=>V.norm(V.add(b,a,-V.dot(a,b))); // tangente en a hacia b
function place(){const r=world.r,rd=()=>V.norm([r()*2-1,(r()*2-1)*.7,r()*2-1]);beac=[];
 for(let i=0;i<5;i++){let best,bs=-1e9;for(let k=0;k<260;k++){let d;if(!i)d=rd();else{const q=beac[i-1].d;d=V.rot(q,tang(q,rd()),0);const t=tang(q,rd()),a=.3+r()*.3;d=V.add(V.mul(q,Math.cos(a)),t,Math.sin(a))}
   const h=height(d);let hi=-99,lo=99;for(let j=0;j<8;j++){const t=V.rot(tang(d,[.3,.9,.2]),d,j*.785);for(const s of[.03,.07]){const e=height(V.add(d,t,s));hi=Math.max(hi,e);lo=Math.min(lo,e)}}
   let sc=-Math.abs(h-5)*1.2+Math.min(hi,34)*1.1+(lo<-1?9:0)-(h<1.5?60:0)-Math.abs(d[1])*12-Math.max(0,height(d,sky)+world.cov-.38)*(i?70:130);for(const b of beac)if(V.dot(b.d,d)>.96)sc-=100;if(sc>bs){bs=sc;best=d}}
  beac.push({d:best,h:height(best),on:0})}
 const b=beac[0].d,t=V.rot(tang(b,axis),b,2.2);sun0=V.norm(V.add(V.mul(b,.42),t,.9));sunA=0;$('sun').value=0;
 world.moon=V.mul(V.norm(V.add(V.add(V.mul(b,.45),V.rot(t,b,2.2),1),axis,.15)),5200);found=0;wake=.25;aur=0;$('dots').innerHTML=beac.map(()=>'<i></i>').join('')}
const menuCam=()=>{const b=beac[0].d,t=tang(b,sun0),a=time*.02-.25;const o=V.norm(V.rot(V.add(V.add(V.mul(b,.75),t,-.5),axis,.3),axis,a));cam.p=V.mul(o,innerWidth<innerHeight?3300:2650);cam.f=V.mul(o,-1);const x=V.norm(V.cross(cam.f,axis));cam.u=V.cross(x,cam.f)};
function launch(){const b=beac[0].d,t=tang(b,sun0);const o=V.norm(V.add(V.add(b,t,-.62),axis,.25));ship.p=V.mul(o,2750);ship.f=V.norm(V.add(V.mul(b,R),ship.p,-1));const x=V.norm(V.cross(ship.f,o));ship.u=V.norm(V.cross(V.norm(V.cross(ship.f,tang(o,axis))),ship.f));ship.v=60;ship.yaw=ship.pit=ship.roll=0;cam.f=ship.f;cam.u=ship.u;setAuto(true);mode='fly'}
const setAuto=v=>{auto=v;$('auto').setAttribute('aria-pressed',v)};

function fly(dt){const s=ship,r=V.len(s.p),n=V.mul(s.p,1/r),gh=Math.max(height(n),0),alt=r-R-gh;
 const ix=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0)+inp.x,iy=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0)+inp.y;
 const boost=keys.ShiftLeft||keys.ShiftRight||keys.KeyW||keys.Space||inp.boost,brake=keys.KeyS;
 if(auto&&(Math.abs(ix)>.25||Math.abs(iy)>.25)){setAuto(false);say(coarse?'Tú pilotas. Arrastra para girar y mantén Turbo para acelerar.':'Tú pilotas. Arrastra o usa las flechas para girar, W para acelerar, S para frenar.',6)}
 let X=V.norm(V.cross(s.f,s.u)),near=sst(700,60,alt);
 const base=Math.min(9+Math.max(alt,0)*.36,460);let tv=base*(boost?2.8:brake?.15:1);
 if(auto){const next=beac.find(b=>!b.on);let hd;if(next&&V.dot(n,next.d)<.99999)hd=tang(n,next.d);else hd=tang(n,V.add(s.f,X,.12*Math.sin(time*.13)));
  const dist=next?Math.acos(clamp(V.dot(n,next.d),-1,1))*R:60;if(alt<200)tv=boost?tv:mix(15,38,sst(30,220,dist));
  let gm=0;for(let k=0;k<7;k++)gm=Math.max(gm,height(V.add(n,hd,k*tv*.42/R)));
  const want=gm+7+Math.max(0,dist-900)*.8,ang=clamp((want-(r-R))/Math.max(tv*1.5,20),-1.15,.75);
  const D=V.add(V.mul(hd,Math.cos(ang)),n,Math.sin(ang));const rate=1.25;s.yaw=mix(s.yaw,clamp(V.dot(D,X)*2.2,-1,1)*rate,1-Math.exp(-dt*2.5));s.pit=mix(s.pit,clamp(V.dot(D,s.u)*2.6,-1,1)*rate,1-Math.exp(-dt*3))
 }else{const e=1-Math.exp(-dt*4.5);s.yaw=mix(s.yaw,clamp(ix,-1,1)*1.15,e);s.pit=mix(s.pit,clamp(iy,-1,1)*1,e)}
 s.f=V.rot(s.f,s.u,-s.yaw*dt);X=V.norm(V.cross(s.f,s.u));s.f=V.norm(V.rot(s.f,X,s.pit*dt));s.u=V.norm(V.cross(X,s.f));
 // horizonte automático cerca del suelo
 const side=V.dot(X,n),upk=V.dot(s.u,n);s.u=V.norm(V.rot(s.u,s.f,Math.atan2(side,upk)*near*Math.min(1,dt*2.2)*(1-Math.abs(V.dot(s.f,n))**3)));
 s.v=mix(s.v,tv,1-Math.exp(-dt*(tv<s.v?2.2:1.1)));s.p=V.add(s.p,s.f,s.v*dt);
 let r2=V.len(s.p),n2=V.mul(s.p,1/r2);const ax=V.cross(n,n2),al=V.len(ax);if(al>1e-9){const k=V.mul(ax,1/al),a=Math.asin(Math.min(al,1))*near;s.f=V.rot(s.f,k,a);s.u=V.rot(s.u,k,a)}
 let fl=Math.max(height(n2),height(V.add(n2,s.f,s.v*.12/R)),0)+1.7;const a2=r2-R-fl;
 if(a2<0){s.p=V.mul(n2,R+fl+a2*Math.exp(-dt*9));const d=V.dot(s.f,n2);if(d<.05){const x=V.norm(V.cross(s.f,s.u));s.f=V.norm(V.add(s.f,n2,(.05-d)*Math.min(1,dt*7)));s.u=V.norm(V.cross(x,s.f))}}
 if(r2>5200){s.f=V.norm(V.add(s.f,n2,-dt*.8));s.u=V.norm(V.cross(V.norm(V.cross(s.f,s.u)),s.f))}
 s.roll=mix(s.roll,s.yaw*.75,1-Math.exp(-dt*3.5));thr=mix(thr,boost?1:brake?.05:.42,1-Math.exp(-dt*4));
 const e=1-Math.exp(-dt*5);cam.f=V.norm(V.add(V.mul(cam.f,1-e),s.f,e));const cu=V.rot(s.u,s.f,s.roll*.35);cam.u=V.add(V.mul(cam.u,1-e),cu,e);const cx=V.norm(V.cross(cam.f,cam.u));cam.u=V.cross(cx,cam.f);
 cam.p=V.add(V.add(s.p,cam.f,-1.25-thr*.18),cam.u,.3);const cn=V.norm(cam.p),ch=Math.max(height(cn),0)+1.1;if(V.len(cam.p)<R+ch)cam.p=V.mul(cn,R+ch);
 for(const b of beac)if(!b.on){const h=V.dot(s.p,b.d),d=V.len(V.add(s.p,b.d,-h));if(h>0&&d<9&&h<R+75){b.on=1;found++;$('dots').children[found-1].className='on';chime();
   say(['El planeta te ha oído. Quedan cuatro luces.','Algo respira bajo la tierra. Quedan tres.','La música crece contigo. Quedan dos.','Falta una sola luz.','El planeta ha despertado. Mira cómo brilla la noche.'][found-1],7);if(found===5&&V.dot(n,sun)>-.1)tw=1}}
 $('alt').textContent=alt*20>9999?(alt*.02).toLocaleString('es',{maximumFractionDigits:0})+' km':Math.max(0,Math.round(alt*2)*10).toLocaleString('es')+' m';$('spd').textContent=Math.round(s.v*20*3.6).toLocaleString('es')+' km/h';
 marker()}
function marker(){const m=$('mark'),b=beac.find(b=>!b.on);if(!b){m.className='off';return}
 const t=V.add(V.mul(b.d,R+Math.max(b.h,0)+12),cam.p,-1),x=V.norm(V.cross(cam.f,cam.u)),z=V.dot(t,cam.f),W=innerWidth,H=innerHeight;let X=V.dot(t,x)/fov*H/2,Y=-V.dot(t,cam.u)/fov*H/2;
 const c=Math.abs(z)+1e-3;X/=c;Y/=c;const mx=W/2-46,my=H/2-110,o=Math.max(Math.abs(X)/mx,Math.abs(Y)/my);const e=z<0||o>1;if(e){const k=1/Math.max(o,1e-3);X*=k;Y*=k}
 m.className=e?'edge':'';m.style.transform=`translate(${W/2+X}px,${H/2+Y}px) rotate(${e?Math.atan2(Y,X)+Math.PI/4+Math.PI:0}rad)`;$('md').style.display=e?'none':'';$('md').textContent=(V.len(t)*.02).toLocaleString('es',{maximumFractionDigits:1})+' km'}

// ---------- Render ----------
let fov=.62,tg=[],TW=0,TH=0,scale=coarse?.5:.62,prev,ms=16,slow=0,hold=0;
const dbg=new URLSearchParams(location.search).get('r');if(dbg)scale=+dbg;
function targets(w,h){if(w===TW&&h===TH)return;TW=w;TH=h;tg.forEach(t=>{gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f)});tg=[0,1,2].map(i=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,i?Math.min(8,Math.floor(Math.log2(Math.max(w,h)))+1):1,gl.RGBA16F,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,i?gl.LINEAR:gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f}});prev=null}
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r-.5};
function render(){const dpr=Math.min(devicePixelRatio||1,2),W=Math.max(2,Math.round(innerWidth*dpr)),H=Math.max(2,Math.round(innerHeight*dpr));if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 const k=scale/Math.max(1,dpr/1.25);targets(Math.max(64,Math.round(W*k)),Math.max(64,Math.round(H*k)));
 const por=innerWidth<innerHeight;fov=(por?.95:.62)*(1+thr*(mode==='fly'?.12:0));const shift=mode==='fly'?[0,0]:por?[0,.42]:[-Math.min(.55,innerWidth/innerHeight*.3),0];
 const x=V.norm(V.cross(cam.f,cam.u)),C={uCam:cam.p,uF:cam.f,uU:cam.u,uX:x,uFov:fov,uShift:shift,uRes:[TW,TH]};
 const s=ship,sx=V.norm(V.cross(s.f,s.u)),ru=V.rot(s.u,s.f,s.roll),rx=V.rot(sx,s.f,s.roll);
 gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,TW,TH);
 if(warp<.98){gl.bindFramebuffer(gl.FRAMEBUFFER,tg[0].f);const i=frame%16+1;
  use(P.scene,{...C,...world.pal,uH:cube,uN:noise,uJit:[hal(i,2),hal(i,3)],uTime:time,uFrame:frame%1024,uTexel:R*1.5708/SZ,uCov:world.cov,uRing:world.ring,uLava:world.lava,uWake:wake,uAur:aur,uSnow:world.snow,uAmb:1,
   uShipOn:mode==='fly'?1:0,uThr:thr,uShP:s.p,uShM:[...rx.map(v=>v),...ru,...s.f],uSun:sun,uRN:world.rn,uMoon:world.moon,uMoonR:world.moonR,uBr:world.br,uB:beac.flatMap(b=>[...b.d,mode==='fly'?b.on:1])});tri();
  const a=tg[1+frame%2],b=tg[1+(frame+1)%2];gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);const p=prev||C;
  use(P.taa,{...C,uC:tg[0].t,uP:b.t,uK:prev?.9:0,uPCam:p.uCam,uPF:p.uF,uPU:p.uU,uPX:p.uX,uPFov:p.uFov,uPShift:p.uShift});tri();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,a.t);gl.generateMipmap(gl.TEXTURE_2D);prev=C}
 const el=V.dot(V.norm(cam.p),sun),low=sst(500,80,V.len(cam.p)-R);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);use(P.post,{uC:tg[1+frame%2].t,uRes:[W,H],uSrc:[TW,TH],uExp:mix(.4,mix(1.25,.37,sst(-.2,.12,el)),low),uWarp:warp,uTime:performance.now()/1000%1000,uFade:fade,cGlow:world.pal.cGlow});tri();frame++}
let last=0;
function step(dt){time+=dt;sunA+=dt*(tw?0:.0045);
 if(tw){const n=V.norm(cam.p);if(V.dot(n,sun)>-.22)sunA+=dt*.35;else tw=0}
 const sax=V.norm(V.cross(sun0,V.norm(V.cross(axis,sun0))));sun=V.rot(sun0,sax,sunA+ +$('sun').value*Math.PI*2);
 wake=mix(wake,.25+found*.15,1-Math.exp(-dt*.6));aur=mix(aur,found===5?1:0,1-Math.exp(-dt*.4));fade=Math.min(1,fade+dt*.8);
 if(mode==='menu')menuCam();else if(mode==='fly')fly(dt);sound()}
function loop(now){requestAnimationFrame(loop);const raw=now-last;last=now;if(document.hidden||busy&&warp<=0)return;const dt=clamp(raw/1000,.001,.05);step(dt);render();
 if(!dbg&&raw<400&&!busy){ms=mix(ms,raw,.06);if(++hold>45){if(ms>25&&scale>.24){scale=Math.max(.24,scale*(ms>45?.7:.86));hold=0;ms=18}else if(ms<17.4&&scale<(coarse?.6:.9)){if(++slow>240){scale=Math.min(coarse?.6:.9,scale*1.1);slow=0;hold=0}}else slow=0}}}

// ---------- Música generativa ----------
let AC,mas,rev,wind,wg,wf,nextT=0,beat=0,mus=true;const MO=[[0,2,4,7,9],[0,3,5,7,10],[0,2,4,7,11]],CH=[[[0,7,16,23],[-3,4,12,19],[5,12,16,21],[-5,7,14,19]],[[0,7,15,22],[-4,8,12,19],[3,10,15,19],[-2,5,14,17]],[[0,7,14,16],[2,9,14,18],[-3,4,12,19],[5,9,12,19]]];
function audio(){if(AC){AC.resume();return}try{AC=new(window.AudioContext||webkitAudioContext)}catch{return}mas=AC.createGain();mas.gain.value=.55;const cp=AC.createDynamicsCompressor();mas.connect(cp).connect(AC.destination);
 rev=AC.createConvolver();const L=AC.sampleRate*4.5,b=AC.createBuffer(2,L,AC.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*(1-i/L)**3}rev.buffer=b;const rg=AC.createGain();rg.gain.value=.55;rev.connect(rg).connect(mas);
 const nb=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate),q=nb.getChannelData(0);for(let i=0;i<q.length;i++)q[i]=Math.random()*2-1;wind=AC.createBufferSource();wind.buffer=nb;wind.loop=true;wf=AC.createBiquadFilter();wf.type='bandpass';wf.Q.value=.6;wg=AC.createGain();wg.gain.value=0;wind.connect(wf).connect(wg).connect(mas);wind.start()}
const fq=n=>440*2**((n-69)/12);
function note(n,t,d,g,type='sine',cut=2000,at=.01,pan=0,wet=.8){const o=AC.createOscillator(),f=AC.createBiquadFilter(),a=AC.createGain(),p=AC.createStereoPanner(),w=AC.createGain();o.type=type;o.frequency.value=fq(n);o.detune.value=Math.random()*12-6;f.type='lowpass';f.frequency.value=cut;
 a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+at);a.gain.setTargetAtTime(0,t+Math.max(at,d*.6),d*.22);p.pan.value=pan;w.gain.value=wet;o.connect(f).connect(a).connect(p);p.connect(mas);p.connect(w).connect(rev);o.start(t);o.stop(t+d*2.2+at)}
function chime(){if(!AC||!mus)return;const s=MO[world.mode];for(let i=0;i<8;i++)note(world.root+24+s[i%5]+12*Math.floor(i/5),AC.currentTime+i*.085,1.8,.09,'sine',6000,.005,i/4-1,1)}
function sound(){if(!AC)return;const t=AC.currentTime,al=V.len(cam.p)-R;wg.gain.setTargetAtTime(mode==='fly'&&mus?Math.exp(-Math.max(al,0)/60)*clamp(ship.v/90,.05,.5)*.32:0,t,.3);wf.frequency.setTargetAtTime(220+ship.v*7,t,.4);
 if(!mus||!world)return;if(nextT<t)nextT=t+.05;while(nextT<t+.25){const S=.31,b=beat++,bar=b>>4,c=CH[world.mode][bar%4],r=world.root,m=MO[world.mode],n=nextT,L=mode==='fly'?found:0,rr=Math.random;
  if(b%16===0)c.forEach((x,i)=>{for(const k of[-1,1])note(r+x+(i?0:-12)+k*.05,n,S*17,.028,'sawtooth',420+L*150,1.6,k*.6,1)});
  if(L>0&&b%2===0&&rr()<.75)note(r+24+c[(b>>1)%4]%12,n,.7,.05,'triangle',2600,.006,Math.sin(b),.9);
  if(L>1&&(b%8===0||b%16===6))note(r-12+c[0],n,1.5,.17,'triangle',300,.02,0,.1);
  if(L>2&&b%4===2&&rr()<.6)note(r+36+m[Math.floor(rr()*5)],n,1.7,.03,'sine',7000,.004,rr()*2-1,1);
  if(L>3&&b%16===0)[12,19,24].forEach((x,i)=>note(r+x+c[0],n+.1*i,S*15,.03,'square',900,2,i-1,1));
  if(L>4&&b%4===0){note(r-24+c[0],n,.45,.24,'sine',160,.004,0,.05);if(b%8===4)note(r+12+m[(b>>2)%5],n,1.2,.05,'sawtooth',1800,.01,.4,1)}
  nextT+=S}}

// ---------- Interfaz ----------
let busy=true;const show=(n,v)=>$(n).classList.toggle('off',!v);
async function go(name){busy=true;$('go').disabled=true;audio();show('menu',false);show('hud',false);$('name').blur();
 const ramp=async(to,d)=>{const a=warp,t0=performance.now();for(;;){const k=Math.min(1,(performance.now()-t0)/d);warp=mix(a,to,k*k*(3-2*k));if(k>=1)break;await new Promise(r=>requestAnimationFrame(r))}};
 const t0=performance.now();await ramp(1,calm?100:1100);const w=makeWorld(name);await bake(w,()=>{});world=w;place();$('sun').value=0;const left=(calm?200:2600)-(performance.now()-t0);if(left>0)await new Promise(r=>setTimeout(r,left));
 launch();prev=null;$('pn').textContent=name;$('pd').textContent=w.T.n+(w.ring?', con anillos':'');busy=false;ms=16;hold=0;show('hud',true);
 await ramp(0,calm?100:1300);warp=0;say(name+' acaba de nacer. Sigue las cinco luces, o toma el mando cuando quieras.',7)}
$('f').onsubmit=e=>{e.preventDefault();if(!busy)go($('name').value.trim()||'Luna')};
$('auto').onclick=()=>setAuto(!auto);$('snd').onclick=()=>{mus=!mus;$('snd').setAttribute('aria-pressed',mus);if(AC)mas.gain.setTargetAtTime(mus?.55:0,AC.currentTime,.2)};
$('hide').onclick=()=>{say('',0);show('hud',false);hid=true};let hid=false;
$('new').onclick=()=>{mode='menu';prev=null;show('hud',false);show('menu',true);$('go').disabled=false;$('msg').textContent='Prueba con el nombre de alguien a quien quieras.';$('name').value='';$('name').focus()};
let drag=null;cv.addEventListener('pointerdown',e=>{if(hid&&mode==='fly'){hid=false;show('hud',true)}if(mode!=='fly'||drag)return;drag={i:e.pointerId,x:e.clientX,y:e.clientY};try{cv.setPointerCapture(e.pointerId)}catch{}cv.focus()});
cv.addEventListener('pointermove',e=>{if(drag&&drag.i===e.pointerId){const k=Math.min(innerWidth,innerHeight)*.2,q=v=>{v=clamp(v/k,-1,1);return Math.sign(v)*Math.max(0,Math.abs(v)-.06)*1.06};inp.x=q(e.clientX-drag.x);inp.y=-q(e.clientY-drag.y)}});
for(const t of['pointerup','pointercancel'])cv.addEventListener(t,e=>{if(drag&&drag.i===e.pointerId){drag=null;inp.x=inp.y=0}});
const bo=$('boost');bo.onpointerdown=e=>{inp.boost=true;bo.setPointerCapture(e.pointerId)};bo.onpointerup=bo.onpointercancel=()=>inp.boost=false;bo.oncontextmenu=e=>e.preventDefault();
addEventListener('keydown',e=>{if(mode!=='fly'||e.ctrlKey||e.metaKey)return;const t=e.target.tagName;if(t==='INPUT'||t==='BUTTON'&&e.code==='Space')return;keys[e.code]=true;if(/Arrow|Space/.test(e.code))e.preventDefault();if(hid&&e.code==='Escape'){hid=false;show('hud',true)}});
addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()});
$('sun').onchange=()=>cv.focus();
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();show('hud',false);show('menu',true);fail('La tarjeta gráfica se ha reiniciado. Recarga la página para volver.');$('go').disabled=true;mode='menu'});

async function boot(){if(!okGL){fail('Este navegador no puede dibujar el planeta: necesita WebGL 2. Prueba con Chrome, Edge o Safari actualizados.');return}
 try{gl.bindVertexArray(gl.createVertexArray());for(const n of['bake','read','scene','taa','post'])P[n]=prog(n);noise=await noiseTex();$('msg').textContent='Preparando la luz y las nubes…';for(const n in P)await ready(P[n]);
  const w=makeWorld('Luna');await bake(w,p=>$('msg').textContent='Levantando montañas, '+Math.round(p*100)+' %');world=w;place();busy=false;$('go').disabled=false;$('msg').textContent='Mejor con sonido.';if(!dbg||dbg&&!new URLSearchParams(location.search).get('m')){last=performance.now();requestAnimationFrame(loop)}
  window.__t={go,step,render,height,get s(){return{mode,ship,cam,beac,sun,found,scale,ms,sunE:V.dot(V.norm(cam.p),sun)}},setSun(v){$('sun').value=v},setFound(n){beac.forEach((b,i)=>b.on=i<n?1:0);found=n;wake=.25+n*.15;aur=n===5?1:0},async load(n){const w=makeWorld(n);await bake(w,()=>{});world=w;place();prev=null;return[w.T.n,w.ring]},launch,set(k){prev=null;mode=k}};
 }catch(e){console.error(e);fail('No se ha podido crear el planeta en esta tarjeta gráfica. Prueba con otro navegador.')}}
boot();
}
