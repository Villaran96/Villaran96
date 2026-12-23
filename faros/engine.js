// Motor de "Faros y mareas": reglas puras, sin gráficos. Lo usan la partida, las simulaciones de la IA y las pruebas en Node.
(function(root){'use strict';
const W=18,H=30,MID=15,BR=[4,14],BW=1.25,LOW=28,HIGH=12;
// hp vida, d daño, hs segundos por golpe, v velocidad, r alcance, rad radio, n unidades, air vuela, anti alcanza aire, bld solo edificios, swim nada en marea alta
const C={
 cangrejo:{n:'Cangrejo guardián',c:3,hp:1300,d:160,hs:1.1,v:1.1,r:.5,rad:.55,tx:'Duro y fiable. Para casi cualquier cosa que camine.'},
 gambas:{n:'Banda de gambas',c:2,k:4,hp:130,d:75,hs:1,v:1.7,r:.4,rad:.3,swim:1,tx:'Cuatro gambas rápidas. Rodean a los grandes, mueren con daño en área.'},
 caballitos:{n:'Caballitos tiradores',c:3,k:2,hp:270,d:100,hs:1.1,v:1.15,r:5,rad:.35,anti:1,swim:1,pr:11,tx:'Pareja que dispara a distancia, también al aire.'},
 pelicano:{n:'Pelícano',c:3,hp:760,d:140,hs:1.1,v:1.6,r:.6,rad:.5,air:1,anti:1,tx:'Volador veloz que persigue tropas de tierra y aire.'},
 medusas:{n:'Medusas',c:3,k:3,hp:210,d:80,hs:1,v:1.15,r:2,rad:.35,air:1,anti:1,pr:12,tx:'Tres voladoras que dan calambres de cerca.'},
 espada:{n:'Pez estoque',c:4,hp:980,d:220,hs:1.4,v:1.25,r:.8,rad:.5,swim:1,charge:1,tx:'Tras coger carrerilla corre el doble y pega doble.'},
 anguila:{n:'Anguila',c:4,hp:800,d:125,hs:1.6,v:1.1,r:4,rad:.45,anti:1,swim:1,chain:3,tx:'Su rayo salta entre tres objetivos y los aturde un instante.'},
 nautilo:{n:'Nautilo curandero',c:4,hp:950,d:85,hs:1.3,v:.95,r:4,rad:.5,anti:1,swim:1,pr:9,heal:60,tx:'Cura a los aliados que tiene cerca.'},
 manta:{n:'Manta bombardera',c:4,hp:1250,d:380,hs:2.5,v:1.15,r:.6,rad:.65,air:1,bld:1,tx:'Vuela directa a los edificios. Solo la frena quien alcanza el aire.'},
 pulpo:{n:'Pulpo tintero',c:5,hp:720,d:205,hs:1.5,v:1,r:5,rad:.5,anti:1,swim:1,pr:8,spl:1.5,slow:1.6,tx:'Tinta en área que hiere y ralentiza.'},
 tortuga:{n:'Tortuga muralla',c:5,hp:3500,d:200,hs:1.5,v:.75,r:.5,rad:.75,bld:1,swim:1,tx:'Una montaña de vida que solo ataca edificios.'},
 rape:{n:'Rape abisal',c:6,hp:2500,d:470,hs:1.7,v:.9,r:.6,rad:.7,swim:1,tx:'De un bocado parte a los tanques.'},
 globo:{n:'Pez globo',c:2,hp:330,d:480,hs:.2,v:1.9,r:.4,rad:.42,spl:2,boom:1,tx:'Corre hacia el enemigo y explota. Hace menos daño a los faros.'},
 almeja:{n:'Almeja cañonera',c:3,hp:850,d:115,hs:.9,r:5.5,rad:.6,b:1,life:30,pr:12,tx:'Edificio defensivo. Atrae a quien solo ataca edificios.'},
 erizo:{n:'Mortero de erizos',c:4,hp:950,d:200,hs:4,r:10.5,min:3,rad:.65,b:1,life:26,pr:7,spl:2,tx:'Bombardea de lejos en área. No ve lo que tiene al lado.'},
 vivero:{n:'Vivero',c:5,hp:1000,rad:.75,b:1,life:30,spawn:5,r:0,tx:'Cría dos gambas cada cinco segundos.'},
 ola:{n:'Ola',c:3,sp:1,d:230,rad:2.2,tx:'Avanza en línea recta, golpea y empuja a las tropas de tierra.'},
 remolino:{n:'Remolino',c:3,sp:1,d:52,rad:3.6,tx:'Arrastra a todos al centro mientras los daña.'},
 lluvia:{n:'Lluvia de púas',c:4,sp:1,d:560,rad:2.5,tx:'Mucho daño en un círculo tras un segundo.'},
 hielo:{n:'Corriente helada',c:4,sp:1,d:90,rad:3,tx:'Congela tropas y faros tres segundos.'},
 faro:{hp:2400,d:98,hs:.8,r:7.5,rad:1,b:1,anti:1,pr:13,tw:1},
 gran:{hp:4300,d:115,hs:1,r:7.2,rad:1.35,b:1,anti:1,pr:13,tw:2}};
const CARDS=Object.keys(C).filter(k=>!C[k].tw);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function add(S,k,s,x,y,dep){const c=C[k];const u={id:S.id++,k,s,x,y,hp:c.hp,cd:(c.hs||0)*.45,dep,tg:0,rt:0,slow:0,frz:0,run:0,life:c.life||0,spn:1.5,h:0,atk:9,hit:9,up:c.tw!==2,face:s?1:-1};S.u.push(u);return u}
function create(o){const S={t:0,id:1,u:[],p:[],z:[],ev:[],e:[5,5],m:o.mult||[1,1],dur:o.dur||180,ot:o.ot??90,sudden:!!o.sudden,siege:!!o.siege,cr:[0,0],over:null,over_t:0,extra:false,tide:0,
  side:[0,1].map(s=>{const d=shuffle(o.decks[s]);return{h:d.slice(0,4),q:d.slice(4),seen:[]}})};
 for(const s of[0,1]){const f=y=>s?H-y:y;for(const x of BR)add(S,'faro',s,x,f(24.2),0);add(S,'gran',s,9,f(27.2),0)}return S}
const clone=S=>({...S,u:S.u.map(u=>({...u})),p:S.p.map(p=>({...p})),z:S.z.map(z=>({...z})),ev:null,e:S.e.slice(),m:S.m,cr:S.cr.slice(),side:S.side});
const tower=(S,s,x)=>S.u.find(u=>u.s===s&&u.k==='faro'&&u.hp>0&&(u.x<9)===(x<9));
function valid(S,s,k,x,y){if(!(x>=.4&&x<=W-.4&&y>=.6&&y<=H-.6))return false;if(C[k].sp)return true;
 const Y=s?H-y:y;const ok=Y>=16.6||(Y>=10.2&&Y<=13.4&&!C[k].b&&!tower(S,1-s,x));if(!ok)return false;
 for(const u of S.u)if(C[u.k].b&&Math.hypot(u.x-x,u.y-y)<C[u.k].rad+(C[k].b?C[k].rad:.1))return false;return true}
const rate=S=>S.extra?3:S.t>S.dur-60&&!S.siege?2:1;
function cast(S,s,k,x,y){const c=C[k];if(c.sp){S.z.push({k,s,x,y,t:0,n:0,hit:[]});}else{const n=c.k||1;for(let i=0;i<n;i++){const a=i/n*6.283+.78,q=n>1?.55:0;add(S,k,s,x+Math.cos(a)*q,y+Math.sin(a)*q,.9)}}if(S.ev)S.ev.push({t:'cast',k,s,x,y})}
function play(S,s,i,x,y){const d=S.side[s],k=d.h[i];if(!k||S.over||S.e[s]<C[k].c||!valid(S,s,k,x,y))return false;S.e[s]-=C[k].c;
 S.side=S.side.slice();const h=d.h.slice(),q=d.q.slice();h[i]=q.shift();q.push(k);S.side[s]={h,q,seen:[k,...d.seen.filter(z=>z!==k)]};cast(S,s,k,x,y);return true}
function hurt(S,u,d,src){if(u.hp<=0)return;const c=C[u.k];if(S.siege&&u.s===1&&u.k==='gran'){d=0}u.hp-=d;u.hit=0;if(u.k==='gran')u.up=true;if(S.ev)S.ev.push({t:'hit',u,d,src});
 if(u.hp<=0){if(S.ev)S.ev.push({t:'die',u});if(c.tw){S.cr[1-u.s]+=c.tw===2?3-S.cr[1-u.s]:1;const g=S.u.find(g=>g.s===u.s&&g.k==='gran');if(g)g.up=true;
   if(c.tw===2||S.extra||S.sudden)end(S,1-u.s)}}}
function end(S,w){if(!S.over){S.over={w};if(S.ev)S.ev.push({t:'end',w})}}
const can=(a,u)=>u.hp>0&&u.s!==a.s&&(!C[u.k].air||C[a.k].anti)&&(!C[a.k].bld||C[u.k].b);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)-C[a.k].rad-C[b.k].rad;
function area(S,s,x,y,rad,d,o={}){for(const u of S.u)if(u.s!==s&&u.hp>0&&(!C[u.k].air||o.air)&&Math.hypot(u.x-x,u.y-y)<rad+C[u.k].rad){hurt(S,u,C[u.k].tw?d*(o.tw??1):d,o.src);if(o.slow)u.slow=Math.max(u.slow,o.slow)}}
function strike(S,a,b,boost){const c=C[a.k];a.atk=0;a.face=b.x>a.x?1:-1;const d=c.d*(boost?2:1);
 if(c.boom){a.hp=0;area(S,a.s,a.x,a.y,c.spl,d,{tw:.55,src:'boom'});if(S.ev)S.ev.push({t:'boom',x:a.x,y:a.y,r:c.spl,s:a.s});return}
 if(c.chain){const seen=[b];let l=b;while(seen.length<c.chain){let n=null,m=3;for(const u of S.u)if(can(a,u)&&!seen.includes(u)){const g=Math.hypot(u.x-l.x,u.y-l.y);if(g<m){m=g;n=u}}if(!n)break;seen.push(n);l=n}
  for(const u of seen){hurt(S,u,d,'zap');u.frz=Math.max(u.frz,.35)}if(S.ev)S.ev.push({t:'zap',a:[a,...seen].map(u=>[u.x,u.y,C[u.k].tw?1.4:C[u.k].air?1.3:.5]),s:a.s});return}
 if(c.pr){S.p.push({k:a.k,s:a.s,x:a.x,y:a.y,sx:a.x,sy:a.y,tg:c.min?0:b.id,tx:b.x,ty:b.y,v:c.pr,d,a:0,hz:C[b.k].air?1.2:0});if(S.ev)S.ev.push({t:'shot',k:a.k,x:a.x,y:a.y});}
 else hurt(S,b,d,a.k)}
function goTo(S,u,x,y,sp,dt){const dx=x-u.x,dy=y-u.y,l=Math.hypot(dx,dy)||1,m=Math.min(l,sp*dt);u.x+=dx/l*m;u.y+=dy/l*m;if(Math.abs(dx)>.15)u.face=dx>0?1:-1;u.mv=1}
function step(S,dt){if(S.over)return;S.t+=dt;const ph=S.t%(LOW+HIGH);S.tide=ph>=LOW;
 const rt=rate(S)/2.8*dt;for(const s of[0,1])S.e[s]=Math.min(10,S.e[s]+rt*(typeof S.m[s]==='function'?S.m[s](S.t):S.m[s]));
 const map={};for(const u of S.u)map[u.id]=u;
 // hechizos
 for(const z of S.z){const c=C[z.k];z.t+=dt;
  if(z.k==='ola'){const f=z.s?1:-1;z.y+=f*7.5*dt;for(const u of S.u)if(u.s!==z.s&&!C[u.k].air&&u.hp>0&&!z.hit.includes(u.id)&&Math.abs(u.x-z.x)<c.rad+C[u.k].rad&&Math.abs(u.y-z.y)<.8+C[u.k].rad){z.hit=[...z.hit,u.id];hurt(S,u,c.d*(C[u.k].tw?.3:1),'ola');if(!C[u.k].b){u.y=Math.max(.8,Math.min(H-.8,u.y+f*1.5));u.run=0}}if(z.t>1.5)z.end=1}
  else if(z.k==='remolino'){for(const u of S.u)if(u.s!==z.s&&!C[u.k].b&&u.hp>0){const g=Math.hypot(u.x-z.x,u.y-z.y);if(g<c.rad&&g>.2){const m=Math.min(g,2.7*dt);u.x+=(z.x-u.x)/g*m;u.y+=(z.y-u.y)/g*m;u.run=0}}while(z.n<6&&z.t>=(z.n+1)*.45){z.n++;area(S,z.s,z.x,z.y,c.rad,c.d,{air:1,tw:.4,src:'rem'})}if(z.t>2.8)z.end=1}
  else if(z.k==='lluvia'){if(z.t>1){area(S,z.s,z.x,z.y,c.rad,c.d,{air:1,tw:.32,src:'boom'});if(S.ev)S.ev.push({t:'boom',x:z.x,y:z.y,r:c.rad,s:z.s});z.end=1}}
  else if(!z.n){z.n=1;for(const u of S.u)if(u.s!==z.s&&u.hp>0&&Math.hypot(u.x-z.x,u.y-z.y)<c.rad+C[u.k].rad){u.frz=Math.max(u.frz,3);hurt(S,u,c.d*(C[u.k].tw?.4:1),'hielo')}}else if(z.t>3)z.end=1}
 const N=S.u.length;
 for(let i=0;i<N;i++){const u=S.u[i],c=C[u.k];u.atk+=dt;u.hit+=dt;u.mv=0;if(u.hp<=0)continue;if(u.dep>0){u.dep-=dt;continue}
  if(u.life){u.hp-=c.hp/c.life*dt;if(u.hp<=0){if(S.ev)S.ev.push({t:'die',u});continue}}
  if(u.frz>0){u.frz-=dt;u.run=0;continue}if(u.slow>0)u.slow-=dt;const k=u.slow>0?.6:1;
  if(c.heal){u.h+=dt;if(u.h>=1){u.h-=1;for(const a of S.u)if(a.s===u.s&&!C[a.k].b&&a.hp>0&&a.hp<C[a.k].hp&&Math.hypot(a.x-u.x,a.y-u.y)<3.8)a.hp=Math.min(C[a.k].hp,a.hp+c.heal);if(S.ev)S.ev.push({t:'heal',x:u.x,y:u.y})}}
  if(c.spawn){u.spn-=dt*k;if(u.spn<=0){u.spn=c.spawn;for(const q of[-.4,.4])add(S,'gambas',u.s,u.x+q,u.y+(u.s?1:-1),.4)}continue}
  if(!u.up)continue;
  let t=map[u.tg];u.rt-=dt;const reach=c.r;
  if(!t||t.hp<=0||u.rt<=0&&gap(u,t)>reach){u.rt=.3;t=null;let m=1e9;const sight=c.b?reach:Math.max(5.5,reach+.5);
   for(const e of S.u)if(can(u,e)){const g=gap(u,e);if(c.min&&g<c.min)continue;if(g<sight&&g<m){m=g;t=e}}
   if(!t&&!c.b)for(const e of S.u)if(C[e.k].tw&&can(u,e)){const g=gap(u,e)+(e.k==='gran'?2.5:0);if(g<m){m=g;t=e}}u.tg=t?t.id:0}
  if(!t){u.cd=Math.max(u.cd-dt*k,.2);continue}
  const g=gap(u,t);
  if(g<=reach&&!(c.min&&g<c.min)){u.cd-=dt*k;if(u.cd<=0){u.cd=c.hs;strike(S,u,t,c.charge&&u.run>2.6);u.run=0}continue}
  if(c.b){u.tg=0;continue}
  u.cd=Math.max(u.cd-dt*k,c.hs*.25);let sp=c.v*k;const wet=c.swim&&S.tide;if(wet)sp*=1.25;if(c.charge&&u.run>2.6)sp*=2;
  const river=Math.abs(u.y-MID)<1.05;u.run+=sp*dt;
  if(!c.air&&!wet&&!(river&&c.swim)&&(u.y-MID)*(t.y-MID)<0){const bx=Math.abs(u.x-BR[0])+Math.abs(t.x-BR[0])<Math.abs(u.x-BR[1])+Math.abs(t.x-BR[1])?BR[0]:BR[1],sg=u.y>MID?1:-1;
   if(Math.abs(u.x-bx)<BW-.25&&Math.abs(u.y-MID)<2.1)goTo(S,u,u.x,MID-sg*1.6,sp,dt);else goTo(S,u,bx+Math.max(-.7,Math.min(.7,u.x-bx)),MID+sg*1.5,sp,dt)}
  else goTo(S,u,t.x,t.y,sp,dt)}
 // separación
 for(let i=0;i<N;i++){const a=S.u[i],ca=C[a.k];if(a.hp<=0)continue;for(let j=i+1;j<N;j++){const b=S.u[j],cb=C[b.k];if(b.hp<=0||!!ca.air!==!!cb.air||ca.b&&cb.b)continue;const m=ca.rad+cb.rad;let dx=b.x-a.x,dy=b.y-a.y;if(dx>m||-dx>m||dy>m||-dy>m)continue;let d=Math.hypot(dx,dy);if(d>=m)continue;if(d<.01){dx=.01*(i%2?1:-1);dy=.007;d=.0122}
   const o=(m-d)*(ca.b||cb.b?1:.35);dx/=d;dy/=d;if(ca.b||cb.b){const q=ca.b?b:a,sg=ca.b?1:-1;const sd=dx*sg*.0+(q.x<9?1:-1);q.x+=dx*sg*o+(-dy*sg)*o*.5*(Math.abs(dx)<.3?(dx*sg>=0?-Math.sign(dy*sg)||1:Math.sign(dy*sg)||1):0);q.y+=dy*sg*o}
   else{const wa=ca.rad*ca.rad,wb=cb.rad*cb.rad,q=wb/(wa+wb);a.x-=dx*o*q;a.y-=dy*o*q;b.x+=dx*o*(1-q);b.y+=dy*o*(1-q)}}
  if(!ca.b){a.x=Math.max(.4,Math.min(W-.4,a.x));a.y=Math.max(.6,Math.min(H-.6,a.y));
   if(!ca.air&&!ca.swim&&Math.abs(a.y-MID)<1){const bx=Math.abs(a.x-BR[0])<Math.abs(a.x-BR[1])?BR[0]:BR[1];const e=Math.abs(a.x-bx)-BW;if(e>0){if(e<1-Math.abs(a.y-MID))a.x=bx+Math.sign(a.x-bx)*BW;else a.y=MID+(a.y>=MID?1:-1)}}}}
 // proyectiles
 for(const p of S.p){const c=C[p.k],t=p.tg?map[p.tg]:null;if(t){p.tx=t.x;p.ty=t.y}const dx=p.tx-p.x,dy=p.ty-p.y,l=Math.hypot(dx,dy),m=p.v*dt;p.a+=dt;
  if(l<=m+.15){p.end=1;if(c.spl){area(S,p.s,p.tx,p.ty,c.spl,p.d,{air:c.anti,slow:c.slow,src:p.k});if(S.ev)S.ev.push({t:'splash',k:p.k,x:p.tx,y:p.ty,r:c.spl})}else if(t&&t.hp>0)hurt(S,t,p.d,p.k)}else{p.x+=dx/l*m;p.y+=dy/l*m}}
 if(S.p.length)S.p=S.p.filter(p=>!p.end);if(S.z.length)S.z=S.z.filter(z=>!z.end);S.u=S.u.filter(u=>u.hp>0);
 if(!S.over&&!S.siege){if(!S.extra&&S.t>=S.dur){if(S.cr[0]!==S.cr[1])end(S,S.cr[0]>S.cr[1]?0:1);else{S.extra=true;if(S.ev)S.ev.push({t:'extra'})}}
  else if(S.extra&&S.t>=S.dur+S.ot){const m=[0,1].map(s=>Math.min(...S.u.filter(u=>u.s===s&&C[u.k].tw).map(u=>u.hp/C[u.k].hp)));end(S,Math.abs(m[0]-m[1])<.002?-1:m[0]>m[1]?0:1)}}}

// ---------- IA: imagina el futuro de cada jugada con el propio motor y elige la mejor ----------
const LV=[
 {n:'Grumete',per:3.4,noise:700,hz:5,need:5.5,cand:5,resp:0,tx:'Tranquilo. Para aprender las cartas.'},
 {n:'Marinero',per:2.3,noise:420,hz:6,need:3,cand:10,resp:0,tx:'Defiende con sentido y castiga los despistes.'},
 {n:'Capitán',per:1.1,noise:100,hz:7.5,need:0,cand:13,resp:0,tx:'Simula sus opciones antes de jugar.'},
 {n:'Leviatán',per:.45,noise:0,hz:7.5,need:4,cand:40,resp:0,pair:4,mg:30,tx:'Prevé tu respuesta. Juega con tus mismas reglas.'},
 {n:'Abismo',per:.45,noise:0,hz:7.5,need:4,cand:40,resp:0,pair:4,mg:30,mult:1.35,tx:'Leviatán con un 35 % más de marea. Injusto a propósito.'}];
function score(S,s){let v=0;for(const u of S.u){const c=C[u.k],g=u.s===s?1:-1,f=u.hp/c.hp;if(c.tw){v+=g*(c.tw===2?u.hp*1.15+(u.up?0:120):u.hp+900);
   if(f<.35)v-=g*(.35-f)*900}
  else{const card=c.c/(c.k||1);const Y=u.s?u.y:H-u.y;v+=g*card*(c.b?55:85)*(.35+.65*f)*(1+Math.max(0,Y-13)*.02)}}
 if(S.over)v+=S.over.w===s?20000:S.over.w<0?0:-20000;return v}
function roll(S,s,hz){let t=0;while(t<hz&&!S.over){step(S,.1);t+=.1}return score(S,s)}
function spots(S,s,k){const c=C[k],f=y=>s?H-y:y,o=[],me=S.u.filter(u=>u.s===s&&!C[u.k].tw),en=S.u.filter(u=>u.s!==s);
 if(c.sp){const tr=en.filter(u=>!C[u.k].tw).sort((a,b)=>b.hp-a.hp).slice(0,7);for(const u of tr){const v=(C[u.k].v||0)*(k==='lluvia'?.9:.3)*(s?-1:1);const near=tr.filter(q=>Math.hypot(q.x-u.x,q.y-u.y)<3);let x=0,y=0;for(const q of near){x+=q.x/near.length;y+=q.y/near.length}o.push([x,y-v*-1+(k==='ola'?(s?-2:2):0)]);if(near.length>1)o.push([u.x,u.y+(k==='ola'?(s?-2:2):0)])}
  for(const u of en)if(C[u.k].tw&&u.hp<C[u.k].hp*.45||C[u.k].tw&&k==='hielo'&&me.some(m=>gap(m,u)<4))o.push([u.x,u.y+(k==='ola'?(s?-3:3):0)]);return o}
 const thr=en.filter(u=>!C[u.k].tw&&(s?u.y<17:u.y>13)).sort((a,b)=>(s?a.y-b.y:b.y-a.y)).slice(0,4);
 for(const u of thr){const far=c.r>3?4:1.2;o.push([u.x,u.y+(s?-far:far)],[u.x+(u.x<9?1.6:-1.6),u.y+(s?-far*.6:far*.6)],[u.x,u.y+(s?.2:-.2)]);if(c.b)o.push([u.x<9?7.4:10.6,f(20)])}
 if(c.b){o.push([9,f(19.5)],[7,f(21)],[11,f(21)]);if(k==='erizo'||k==='vivero')o.push([4,f(17.4)],[14,f(17.4)],[9,f(23)])}
 else{for(const x of BR){o.push([x,f(17)],[x+(x<9?-2:2),f(17.2)]);if(!tower(S,1-s,x))o.push([x,f(11.5)])}if(S.e[s]>=6||S.t>S.dur-60)o.push([6.5,f(29)],[11.5,f(29)]);
  for(const m of me.filter(m=>C[m.k].hp>900).slice(0,2))o.push([m.x,m.y+(s?-1.8:1.8)],[m.x+(m.x<9?1:-1),m.y+(s?-2.6:2.6)])}
 return o}
function*think(S0,s,L,style=1){const S=clone(S0),base0=roll(clone(S),s,L.hz);let en=S.e[s];const full=en>=9.5,hv=S.u.some(u=>u.s!==s&&!C[u.k].tw&&(s?u.y<15.5:u.y>14.5));
 if(en<L.need&&!hv)return null;let cs=[];S.side[s].h.forEach((k,i)=>{if(!k||C[k].c>en)return;for(const[x,y]of spots(S,s,k)){const X=Math.max(.5,Math.min(W-.5,x)),Y=Math.max(.7,Math.min(H-.7,y));if(valid(S,s,k,X,Y))cs.push({i,k,x:X,y:Y})}});
 if(!cs.length)return null;if(cs.length>L.cand)cs=shuffle(cs).sort((a,b)=>0).slice(0,L.cand);
 // valor de guardar marea: alto con poca, casi nulo cuando rebosa
 const cost=c=>C[c.k].c*(full?8:en>=8?38:en-C[c.k].c<2?92:74);
 for(const c of cs){const T=clone(S);T.e=S.e.slice();cast(T,s,c.k,c.x,c.y);c.v=roll(T,s,L.hz)-cost(c)/style+(Math.random()-.5)*L.noise;yield}
 cs.sort((a,b)=>b.v-a.v);let best=cs[0];
 // Combos: a cada una de las mejores jugadas le busca una segunda carta que pueda pagar y la acompañe
 if(L.pair&&en>=5){const all=cs.slice(),first=[];for(const c of all)if(first.length<L.pair&&!first.some(q=>q.k===c.k))first.push(c);
  for(const a of first){let m=0;for(const b of all){if(m>=9)break;if(b.i===a.i||C[a.k].c+C[b.k].c>en)continue;m++;const T=clone(S);cast(T,s,a.k,a.x,a.y);let t=0;while(t<.5){step(T,.1);t+=.1}cast(T,s,b.k,b.x,b.y);const v=roll(T,s,L.hz-.5)-(cost(a)+cost(b))/style;yield;if(v>a.v+20)a.v=v}}
  cs.sort((a,b)=>b.v-a.v);best=cs[0]}
 // Segunda capa: las mismas respuestas del rival (cartas que ya ha enseñado y puede pagar) se prueban contra cada finalista
 if(L.resp){const top=[{v0:base0,none:1},...cs.slice(0,5).map(c=>({...c,v0:c.v}))],rep=[],ks=S.side[1-s].seen.slice(0,8).filter(k=>C[k].c<=S.e[1-s]+1.5&&!C[k].b);
  for(const k of shuffle(ks).slice(0,L.resp)){const p=shuffle(spots(S,1-s,k)).find(p=>valid(S,1-s,k,p[0],p[1]));if(p)rep.push([k,p])}
  for(const c of top){let w=0;for(const[k,p]of rep){const T=clone(S);if(!c.none)cast(T,s,c.k,c.x,c.y);let t=0;while(t<.8){step(T,.1);t+=.1}cast(T,1-s,k,p[0],p[1]);w+=roll(T,s,L.hz-.8)-(c.none?0:cost(c)/style);yield}
   c.v=rep.length?c.v0*.5+w/rep.length*.5:c.v0}
  const none=top.shift();top.sort((a,b)=>b.v-a.v);return top[0].v>none.v+(full?-150:L.mg||15)?top[0]:null}
 return best.v>base0+(full?-150:L.mg??(L.noise?-L.noise*.1:15))?best:null}
root.FM={W,H,MID,BR,BW,LOW,HIGH,C,CARDS,LV,create,clone,step,play,valid,rate,think,score,shuffle,cast,spots,
 DECKS:[['tortuga','caballitos','gambas','pulpo','almeja','ola','cangrejo','nautilo'],['manta','pelicano','medusas','cangrejo','almeja','lluvia','anguila','hielo'],['espada','globo','caballitos','gambas','anguila','ola','almeja','cangrejo'],['rape','medusas','nautilo','caballitos','gambas','remolino','pulpo','pelicano'],['erizo','vivero','cangrejo','caballitos','gambas','lluvia','espada','medusas'],['tortuga','manta','pelicano','remolino','pulpo','globo','almeja','caballitos'],['rape','espada','caballitos','hielo','gambas','anguila','erizo','ola'],['tortuga','rape','nautilo','anguila','medusas','lluvia','gambas','almeja']]};
})(typeof window!=='undefined'?window:globalThis);
