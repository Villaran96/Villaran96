// Batallas entre bots: node prueba.js <modo> <dificultad> <partidas>
require('./sim.js');const[m,d,n]=process.argv.slice(2);let w=[0,0,0],kl={},tot={},why={},res={},T=0;const t0=performance.now();let fr=0;
for(let g=0;g<+n;g++){const S=HV.start({mode:m,df:+d,watch:true});while(!S.over&&S.t<800){HV.step(1/30);fr++;for(const e of S.ev){if(e.t==='kill'){why[e.why]=(why[e.why]||0)+1;tot[e.v.k]=(tot[e.v.k]||0)+1;if(e.src&&e.src!==e.v)kl[e.src.k]=(kl[e.src.k]||0)+1}if(e.t==='hit'&&e.cal>40)res[e.res]=(res[e.res]||0)+1}S.ev.length=0;for(const v of S.v)if(!v.p.every(isFinite))throw Error('NaN '+v.k)}
 w[S.over?S.over.w<0?2:S.over.w:2]++;T+=S.t;if(m==='defensa')console.log('oleada',S.wave)}
console.log(m,d,'victorias',w.join('/'),'media',(T/n).toFixed(0)+'s','ms/paso',((performance.now()-t0)/fr).toFixed(2));console.log(' bajas de',JSON.stringify(kl),'\n muertes',JSON.stringify(tot),'\n causa',JSON.stringify(why),'impactos',JSON.stringify(res));
