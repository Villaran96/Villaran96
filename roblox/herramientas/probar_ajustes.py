import re,itertools
src=open(__file__.replace('probar_ajustes','modelo_piezas')).read().split("if __name__")[0]
tr=dict(cig='A',lev='A',esc='B',adm='A',cul='B',buj='B');re_=dict(cig='B',pis='A',cul='A',lev='B',adm='B',fil='A',buj='A',esc='A')
def run(name,mu,cool,force,load,T):
    s=src.replace("MU={'F':(.75,.62,.8,.03),'M':(.45,.65,.32,.15),'R':(.8,.65,.95,.02)}","MU="+repr(mu)).replace(".64*c['rad']",f"{cool}*c['rad']").replace('p=par(c,n,T,t==\'M\')',f"p={force}*par(c,n,T,t=='M')").replace('.38,mu*N*.62',f"{load},mu*N*{1-load}")
    g={};exec(s,g);lap,build,P=g['lap'],g['build'],g['P']
    b={k:lap(build(),t) for k,t in T.items()}
    print('##',name,{k:[round(z,1) for z in x] for k,x in b.items()});ok=dom=0
    for h in P:
        for x in'AB':
            d=[lap(build(**{h:x}),t)[0]-b[k][0] for k,t in T.items()]
            ok+=max(map(abs,d))>=.4;dom+=all(z<0 for z in d)
            print(f'{h}{x}',*['%+.2f'%z for z in d],end=' | ')
        print()
    print('>=0.4s:',ok,'/26 dominantes:',dom);[print(n,*['%+.2f'%(lap(build(**s2),t)[0]-b[k][0]) for k,t in T.items()]) for n,s2 in(('trep',tr),('rev',re_))]
climb={'lenta':[(200,.38,'F',60),(300,.12,'M',40),(200,.42,'F',60),(200,.12,'M',40),(200,.38,'F',50)],
 'mixta':[(250,.3,'F',60),(250,.1,'M',50),(350,.25,'F',80),(250,.2,'R',90)],
 'rapida':[(300,.12,'F',150),(400,.08,'R',300),(300,.18,'R',200),(300,.1,'F',200)]}
mu0={'F':(.75,.62,.8,.03),'M':(.45,.65,.32,.15),'R':(.8,.65,.95,.02)}
mu1={'F':(.95,.86,1.0,.03),'M':(.62,.74,.52,.12),'R':(1.0,.88,1.12,.02)}
run('pistas mas empinadas',mu0,.64*1,1,.38,climb)
run('+ agarre 4x4',mu1,.64,1,.46,climb)
run('+ agarre 4x4 y menos refrigeracion',mu1,.36,1,.46,climb)
