import numpy as np,soundfile as sf,subprocess,json,os
from scipy.signal import butter,sosfilt
SR=48000; J=json.load(open('edl.json')); E={e['id']:e for e in J['E']}; A={k:e['at'] for k,e in E.items()}; T=J['T']; N=int(SR*T); B=60/184.57
def rd(f,o=0,d=None,af=None):
    c=['ffmpeg','-nostdin','-v','error','-ss',str(o)]+(['-t',str(d)] if d else [])+['-i',f]+(['-af',af] if af else [])+['-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
flt=lambda x,t,f: sosfilt(butter(2,f,t,fs=SR,output='sos'),x,axis=0)
mus,fx,vo,dv=[np.zeros((N,2)) for _ in range(4)]
def add(D,x,at): j=int(round(at*SR)); x=x[max(0,-j):]; j=max(j,0); x=x[:max(0,N-j)]; D[j:j+len(x)]+=x
W='/home/user/My-first-project/reels/ad-01/sfx/'; S='../../ign/sfx/'
def put(k,at,g,o=0,d=None,fi=.004,fo=.05,lp=None,hp=None,rate=1,D=None):
    f=next(p for p in (k,f'sx/{k}.wav',f'{S}{k}.wav',f'{W}{k}.wav') if os.path.isfile(p)); x=rd(f,o,d)
    if rate!=1: p=np.arange(0,len(x)-1,rate); x=np.stack([np.interp(p,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    if lp:x=flt(x,'low',lp)
    if hp:x=flt(x,'high',hp)
    i=min(len(x)//2,int(fi*SR)); e=min(len(x)//2,int(fo*SR)); x[:i]*=np.linspace(0,1,i)[:,None]; x[len(x)-e:]*=np.linspace(1,0,e)[:,None]; add(fx if D is None else D,x/(abs(x).max()+1e-9)*g,at)
wh=lambda t,g=.28,n='269313': put('whoosh_'+n,t-.11,g)
def hit(t,g=1): put('420356',t,.60*g,0,.55,.001,.25); put('90672',t,.5*g,d=.5,fo=.3); put('187136',t-.32,.55*g,0,1.0,hp=90)
K='../../ign/mu/Rockab.mp3'; b0=.07; bt=lambda n:b0+n*B
# music: drives the chase, dies when David speaks, returns with the cut
put(K,0,.62,bt(0),A['rew']+.05,.003,.02,D=mus)
put(K,A['min'],.15,bt(16),A['grab']-A['min'],.05,.05,lp=340,D=mus)
put(K,A['grab'],.60,bt(8),A['flour']-A['grab'],.003,.01,D=mus)
put(K,A['kiss'],.55,bt(24),A['glass']-A['kiss'],.003,.01,D=mus)
put(K,A['cream'],.22,bt(32),A['in']-A['cream'],.05,.02,D=mus)
put(K,A['in'],.60,bt(40),A['box']-A['in'],.003,.01,D=mus)
put(K,A['d2'],.13,bt(16),A['clip']-A['d2'],.4,.25,lp=320,D=mus)
put(K,A['y2'],.15,bt(16),A['cut1']-A['y2'],.3,.03,lp=340,D=mus)
put(K,A['cut1'],.68,bt(64),A['end']+.02-A['cut1'],.003,.01,D=mus)
# chase
put('78329',0,.16,2,A['rew'],.02,.05); put('102839',.0,.30,2.0,1.7,.01,.3,hp=200)
put('428367',A['legs'],.35); put('428367',A['legs']+.28,.35); put('428367',A['legs']+.5,.3); wh(A['legs'])
hit(A['crash']+.10,1.1); put('399626',A['crash']-.42,.42,0,1.2); hit(A['crash']+.52,.7); put('89391',A['crash']+.08,.75,fo=.3); put('349267',A['crash']+.5,.45,fo=.3)
put('431779',A['rew']-.03,.55,.0,.5,.002,.05,rate=1.2); put('7127',A['rew'],.3,1,.36,rate=1.6)
# the steal
put('wind_371719',A['min'],.07,2,1.5,.1,.2); wh(A['ride'],.3,'269315'); put('405322',A['ride'],.0)
put('364739',A['grab']-.1,.45); wh(A['grab']+.05,.3); wh(A['catch'],.2,'269316'); put('wind_371719',A['catch'],.16,3,1.2,.1,.1)
wh(A['trip'],.35,'269315'); put('428367',A['trip']+.05,.3); hit(A['trip2']-.02,.8); put('89391',A['trip2']-.02,.6,fo=.3); put('404327',A['trip2']+.02,.30,.65,.6)
# gags
hit(A['flour'],1.0); put('433921' if 0 else 'whoosh_269316',A['flour'],.35,lp=2500); put('432380',A['flour']+.62,.42,.88,.85)
wh(A['kiss'],.25); put('234975',A['kiss']+.30,.42,.0,.9)
hit(A['glass']+.08,1.15); put('188057',A['glass']+.08,.5,.45,.6); put('364739',A['glass']+.09,.5)
put('50904',A['glass2']+.15,.30,1.84,1.1,.02,.2,hp=300)
# the shop
wh(A['in'],.4,'269315'); put('429491',A['in']-.1,.25,9.2,.5,.02,.05); hit(A['slam'],1.0); put('183602',A['slam'],.6,fo=.3); put('188057',A['slam']+.08,.34,.45,.6); put('364739',A['box']+.02,.5); put('90672',A['box']+.02,.6,d=.45,fo=.3)
put('411749',A['blink']+.05,.16,rate=1.5); put('411749',A['blink']+.33,.16,rate=1.5)
put('90672',A['faces'],.35,d=.4,fo=.25)
# the reveal
put('371348' if os.path.isfile('sx/371348.wav') else '364739',A['open']+.05,.4,0,.9); put('430977',A['clip']+.05,.34,d=1.0,fo=.7); put('411749',A['clip']+.1,.34)
wh(A['tilt']+.1,.14,'269316'); wh(A['y3'],.10,'269316')
# the cut
o=A['cut1']; put('90672',o,.7,d=.6,fo=.35); put('184411',o,.34,d=.62,hp=150); wh(A['cut2'],.3); put('156887',A['cut2']+.1,.5,.2,.3); put('156887',A['cut2']+.38,.45,.97,.2); wh(A['cut3'],.3,'269315'); put('156887',A['cut3']+.15,.5,.2,.3); put('156887',A['cut3']+.48,.4,.97,.2); wh(A['mir'],.3); put('411749',A['mir2']+.35,.22)
put('420356',A['walk'],.28,0,.4,.001,.3); put('90672',A['walk'],.6,d=.6,fo=.35)
for q in range(6): put('428367',A['walk']+.25+q*.5,.16)
put('90672',A['end'],.8,d=.9,fo=.5); put(K,A['end'],.42,bt(64),T-A['end'],.003,.5,D=mus)
# cast
rms=lambda x:np.sqrt((x[abs(x).max(1)>.02]**2).mean()); V={}
def say(k,f,a,b,at,sp=1,g=1,hp=80,gap=None):
    x=rd(f,a,b-a,f'highpass=f={hp},acompressor=threshold=-20dB:ratio=3:attack=6:release=120:makeup=2'+(f',rubberband=tempo={sp}' if sp!=1 else ''))
    if gap: p,q=[int((z-a)/sp*SR) for z in gap]; h=int(.01*SR); x[p-h:p]*=np.linspace(1,0,h)[:,None]; x[q:q+h]*=np.linspace(0,1,h)[:,None]; x=np.concatenate([x[:p],x[q:]])
    h=int(.01*SR); x[:h]*=np.linspace(0,1,h)[:,None]; x[-h:]*=np.linspace(1,0,h)[:,None]; add(vo,x/rms(x)*.125*g,at); V[k]=(at,1/sp)
say('hook','v/v5_nar_1.wav',.17,2.15,.10); say('min','v/v5_nar_1.wav',2.9,4.12,A['min']+.02); say('cut','v/v5_nr6_2.wav',.2,3.98,A['cut1']+.80,1.08); say('end','v/v5_nr6_2.wav',5.0,8.32,A['walk']+.08,1.03); say('go','v/v5_nr6_2.wav',9.45,10.98,A['end']+.25)
say('sav','v/v5_sv6_1.wav',.22,3.3,A['grab']+.12,1.15); say('gig','v/v5_sv6_1.wav',3.76,5.05,A['kiss']+.02,1.1,.8); say('door','v/v5_sv6_1.wav',5.24,8.42,A['cream']+.03,1.14); say('gua','v/v5_gua_2.wav',.18,3.46,A['tilt']+.34,1.05,gap=(2.28,2.70))
json.dump(V,open('at6.json','w'))
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i','../d1.mp4','-vn','-af','highpass=f=85,afftdn=nr=10:nf=-42,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2,aresample=48000','-ac','2','d1p.wav'])
X=rd('d1p.wav')[int(.03*SR):]; R=rms(X[SR:int(8.7*SR)])
for e in J['E']:
    if e['k']=='d1':
        a=int((e['a']/30+.9)*SR); x=X[a:a+int(e['n']/30*SR)].copy()/R*.14; f=int(.006*SR); x[:f]*=np.linspace(0,1,f)[:,None]; x[-f:]*=np.linspace(1,0,f)[:,None]; add(dv,x,e['at'])
s=abs(vo).max(1); k=int(.03*SR); s=np.convolve(s,np.ones(k)/k,'same'); c=(s>.008).astype(float); k=int(.12*SR); c=np.convolve(c,np.ones(k)/k,'same')
m=(mus*(1-.74*c)[:,None]+fx*(1-.45*c)[:,None])*.8+vo*1.35+dv*1.25
i0=int(A['walk']*SR); i1=int((A['end']-.02)*SR); c0=int((A['cut1']+.75)*SR); m[c0:i0]=(mus*.20+fx*.45+vo*1.45)[c0:i0]*1.0; m[i0:i1]=(mus*.13+fx*.25+vo*1.55)[i0:i1]; m=np.tanh(m*.8)/.9; f=int(.3*SR); m[-f:]*=np.linspace(1,0,f)[:,None]; sf.write('mix6.wav',m,SR); print(V)
