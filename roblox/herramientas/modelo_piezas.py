import math
B=dict(cig=1,corte=1,C=9.5,Q=1,pico=0,ca=.45,par=1,buj=1,mb=.2,I=.12,kg=0,rad=1,aire=1,filt=.05,ter='S',fin=4.3,h=.22,b=0,giro=1)
P={ # hueco:(A,B)
'cig':({'cig':1.1,'corte':.92},{'cig':.93,'corte':1.08}),
'pis':({'C':11.},{'C':8.5}),
'cul':({'Q':1.15,'pico':200,'ca':.05},{'Q':.92,'ca':-.05}),
'lev':({'pico':-500,'ca':-.10},{'pico':900,'ca':.2}),
'vol':({'I':.07,'kg':-5},{'I':.2,'kg':7}),
'adm':({'pico':-300,'par':1.03,'Q':.97},{'pico':300,'Q':1.08}),
'fil':({'Q':1.06,'filt':.12},{'Q':.97,'filt':0,'kg':3}),
'buj':({'mb':.45,'buj':.95},{'mb':.1,'buj':1.03}),
'esc':({'Q':1.1,'pico':200,'ca':.05,'kg':-6},{'Q':.93,'pico':-200,'ca':-.05}),
'rad':({'rad':1.35,'kg':9,'aire':1.04},{'rad':.8,'kg':-5}),
'neu':({'ter':'T','kg':16},{'ter':'B','kg':-6}),
'fin':({'fin':5.1},{'fin':3.6}),
'dif':({'b':.5,'giro':.94,'kg':6},{'b':1,'giro':.85,'kg':9})}
MU={'F':(.75,.62,.8,.03),'M':(.45,.65,.32,.15),'R':(.8,.65,.95,.02)}
def build(**s):
    c=dict(B)
    for k,v in s.items():
        for a,x in P[k][v=='B'].items():
            if a in('Q','par','aire','rad','giro','cig','corte','buj'): c[a]*=x
            elif a in('pico','ca','kg'): c[a]+=x
            else: c[a]=x
    return c
def par(c,n,T=80,mud=0):
    if n>6200*c['corte']: return 0
    V=2*c['cig'];pk=3800+c['pico'];Q=11600*c['Q']*(1-(c['filt'] if mud else 0));x=n/pk
    f=max(.2,1-(c['ca'] if n<pk else .9)*(x-1)**2)
    det=max(.75,1-.5*max(0,.15*(c['C']-9.5)+.04*max(0,T-95)-c['mb']))
    p=180*V/2*(1+.04*(c['C']-9.5))*c['par']*(c['buj'] if n<2500 else 1)*f*min(1,Q/(V*n))*det
    return p*(.6 if T>115 else 1)
G=[3.6,2.1,1.4,1.0]
def acc(c,v,sl,t,T,launch=True):
    mu=MU[t]['STB'.index(c['ter'])];rr=MU[t][3];m=1150+c['kg'];best=-99;kw=0
    # una rueda con 25% menos carga/agarre: hace util el diferencial
    N=m*9.81*math.cos(math.atan(sl));l,r=mu*N*.38,mu*N*.62
    grip=2*l+c['b']*(r-l)
    for g in G:
        nw=v*g*c['fin']/.35*60/6.283;n=max(nw,2000);p=par(c,n,T,t=='M')
        F=p*g*c['fin']*.85/.35;F=F if F<=.9*grip else .9*grip
        a=(F-m*9.81*(math.sin(math.atan(sl))+rr*math.cos(math.atan(sl)))-.48*c['aire']*v*v)/(m+c['I']*(g*c['fin']/.35)**2)
        if a>best:best=a;kw=p*n/9549
    return best,kw,mu*c['giro']*.9
def lap(c,trk):
    # trk: (len,slope,ter,radius); 10 m, pasada atrás para límite, adelante con temperatura
    s=[x[1:] for x in trk for _ in range(x[0]//10)]
    lim=[min(70,math.sqrt(acc(c,5,a,t,80)[2]*9.81*R)) for a,t,R in s]
    for i in range(len(s)-2,-1,-1):
        d=acc(c,5,s[i][0],s[i][1],80)[2]*9.81*.8+9.81*s[i][0]
        lim[i]=min(lim[i],math.sqrt(lim[i+1]**2+2*max(d,.5)*10))
    v=3.;T=80;tt=0;mx=80
    for (a,t,R),L in zip(s,lim):
        A,kw,_=acc(c,v,a,t,T);v2=min(L,math.sqrt(max(.25,v*v+20*A)));dt=20/(v+v2);tt+=dt
        T+=(.9*kw-.64*c['rad']*(.5+v/15)*(T-25))/120*dt;mx=max(mx,T);v=v2
    return tt,mx
if __name__=='__main__':
    tr=dict(cig='A',lev='A',esc='B',adm='A',cul='B',buj='B');re=dict(cig='B',pis='A',cul='A',lev='B',adm='B',fil='A',buj='A',esc='A')
    for nm,s in(('serie',{}),('trep',tr),('rev',re)):
        c=build(**s);r=[(par(c,n),n) for n in range(1000,7000,20)];cv=max((p*n/7024,n) for p,n in r)
        print(nm,round(par(c,2000)),[round(z) for z in max(r)],[round(z) for z in cv],round(cv[0]/(1.15+c['kg']/1000)))
    c=build();print('escalon F',par(c,2000)*3.6*4.3*.85/.35,'need',1150*9.81*(math.sin(math.atan(.5))+.03*math.cos(math.atan(.5))),'agarre .9 firme',.9*.75*1150*9.81*math.cos(math.atan(.5)),'b=0:',.9*2*.38*.75*1150*9.81*math.cos(math.atan(.5)))
    T={'barro':[(60,.1,'F',30),(500,.15,'M',40),(200,.05,'M',20)],
       'mixta':[(40,.05,'F',12),(40,.3,'F',60),(260,.1,'F',15),(400,.15,'M',40),(360,.05,'R',45)],
       'rapida':[(100,.05,'F',40),(500,.02,'R',150),(300,.0,'F',60),(300,.05,'R',90)]}
    b={k:lap(build(),t) for k,t in T.items()};print('serie',{k:[round(z,1) for z in x] for k,x in b.items()})
    for h in P:
        for x in'AB':print(h,x,*['%+.2f'%(lap(build(**{h:x}),t)[0]-b[k][0]) for k,t in T.items()])
    for nm,s in(('trep',tr),('rev',re)):print(nm,*['%+.2f'%(lap(build(**s),t)[0]-b[k][0]) for k,t in T.items()])
