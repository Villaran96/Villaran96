// Enfrenta niveles de IA entre sí: node prueba.js <nivelA> <nivelB> <partidas>
require('./engine.js');const{create,step,play,think,LV,DECKS,C}=FM;const[a,b,n]=process.argv.slice(2).map(Number);
if(process.env.X)Object.assign(LV[3],JSON.parse(process.env.X));let w=[0,0,0],T=0,mx=0,cr=[0,0],use={},win={};
for(let g=0;g<n;g++){const da=DECKS[Math.random()*DECKS.length|0],db=DECKS[Math.random()*DECKS.length|0];const sw=g%2,lv=sw?[b,a]:[a,b],S=create({decks:[da,db],mult:lv.map(l=>LV[l].mult||1)}),nx=[1,1];
 while(!S.over){for(const s of[0,1])if(S.t>=nx[s]){const L=LV[lv[s]];nx[s]=S.t+L.per*(.8+Math.random()*.5);const t0=performance.now();const it=think(S,s,L);let r;while(!(r=it.next()).done);mx=Math.max(mx,performance.now()-t0);if(r.value&&S.t>1){play(S,s,r.value.i,r.value.x,r.value.y)}}
  step(S,.05);S.ev.length=0;for(const u of S.u)if(!(isFinite(u.x)&&isFinite(u.y)))throw Error('NaN '+u.k)}
 const W=S.over.w<0?2:S.over.w^sw;w[W]++;T+=S.t;[da,db].forEach((d,s)=>d.forEach(k=>{use[k]=(use[k]||0)+1;if(S.over.w===s)win[k]=(win[k]||0)+1}))}
console.log(`${LV[a].n} ${w[0]} - ${w[1]} ${LV[b].n} (empates ${w[2]}) media ${(T/n).toFixed(0)}s, pensar máx ${mx.toFixed(0)}ms`);
if(a===b)console.log(Object.keys(use).map(k=>k+' '+Math.round(100*(win[k]||0)/use[k])).join(', '));
