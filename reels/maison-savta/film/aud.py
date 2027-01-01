import numpy as np,soundfile as sf,subprocess,json
from scipy.signal import butter,sosfilt
SR=48000;T=42.96;N=int(SR*T);B=60/184.57
def rd(f,o=0,d=None):
    c=['ffmpeg','-nostdin','-v','error','-ss',str(o)]+(['-t',str(d)] if d else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
def flt(x,t,f): return sosfilt(butter(2,f,t,fs=SR,output='sos'),x,axis=0)
mus=np.zeros((N,2));fx=np.zeros((N,2));vo=np.zeros((N,2));dv=np.zeros((N,2))
def add(D,x,at):
    j=int(round(at*SR)); x=x[:N-j]; D[j:j+len(x)]+=x
def put(k,at,g,o=0,d=None,fi=.005,fo=.05,lp=None,hp=None,rate=1,D=fx):
    x=rd(k if '/' in k else f'../ign/sfx/{k}.wav',o,d)
    if rate!=1: p=np.arange(0,len(x)-1,rate); x=np.stack([np.interp(p,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    if lp:x=flt(x,'low',lp)
    if hp:x=flt(x,'high',hp)
    i=min(len(x)//2,int(fi*SR));e=min(len(x)//2,int(fo*SR)); x[:i]*=np.linspace(0,1,i)[:,None]; x[len(x)-e:]*=np.linspace(1,0,e)[:,None]
    add(D,x/(abs(x).max()+1e-9)*g,at)
K='../ign/mu/Rockab.mp3'; b0=.09-.02
put(K,0,.62,b0,2.60,.003,.01,D=mus)
put(K,9.142,.66,b0+8*B,15.333-9.142,.003,.01,D=mus)
put(K,32.667,.72,b0+64*B,39.5-32.667,.003,.02,D=mus)
W='/home/user/My-first-project/reels/ad-01/sfx/'
# hook
put('163596',0,.7,.6,1.63,.002,.01); put('388972',0,.30,7.0,1.63,.01,.01); put('90672',0,.55,d=.7,fo=.4); put(W+'whoosh_269313.wav',.42,.3); put('430977',1.625,.6,d=.9,fo=.5); put('102839',1.63,.5,2.0,1.0,.01,.06,hp=200)
put('431779',2.52,.5,.45,.8)
# the calm part
put(W+'wind_371719.wav',2.7,.05,2,5.2,.3,.1); put('400663',7.02,.16,0,.9)
put('405322',7.98,.28,.25,1.2,fo=.2,lp=5000)
put('180671',9.10,.75,.25,3.6,fo=1)
put('7917',10.0,.5,4.2,5.3,.4,.03); put('388972',10.35,.34,6.2,4.95,.5,.02)
put('102839',13.1,.26,4.4,1.5,.05,.2,hp=250)
x=rd('../ign/sfx/429491.wav',9,1.6); pk=np.argmax(np.convolve(abs(x).mean(1),np.ones(2400)/2400,'same'))/SR
put('429491',15.22-pk,.8,9,pk+.13,.3,.02)
put('245581',15.333,.55,2.0,.28,.001,.15); put('420356',15.333,.8,0,.7,.001,.3); put('90672',15.333,.6,fo=.4,d=.7)
put('411749',15.83,.28,fo=.3)
put('364739',23.98,.35); put('184411',25.25,.36,d=1.05,fo=.04,hp=150); put('184411',26.25,.34,.1,.48,fo=.04,hp=150)
# haircut
put('430977',32.667,.5,fo=1)
for t,d in((33.0,.6),(34.0,.6),(34.65,.3),(35.9,.6)): put('184411',t,.26,d=d,hp=150)
put('156887',33.68,.4,.2,.3); put('156887',34.35,.35,.97,.24)
for t,w in zip((5*B,8*B,11*B),('269313','269315','269316')): put(W+f'whoosh_{w}.wav',32.55+t,.22)
put('102839',38.3,.28,2.0,1.25,.04,.15,hp=200)
V={0:.165,1:2.75,2:4.08,3:6.62,4:8.12,5:11.72,6:24.0,7:36.66}; json.dump(V,open('v/at.json','w'))
def rms(x): a=abs(x).max(1); return np.sqrt((x[a>.02]**2).mean())
for i,t in V.items():
    x=rd(f'v/n{i}.wav'); x=x/rms(x)*.125; add(vo,x,t)
for f,t in(('Da.mp4',16.083),('Db.mp4',26.75)):
    x=rd(f); add(dv,x/rms(x)*.125,t)
add(dv,rd('De.mp4',0,3.46)*np.linspace(1,1,1),39.5)
# duck music and effects under the narrator
e=abs(vo).max(1); k=int(.03*SR); e=np.convolve(e,np.ones(k)/k,'same'); act=(e>.008).astype(float); k=int(.12*SR); act=np.convolve(act,np.ones(k)/k,'same')
m=(mus*(1-.58*act)[:,None]+fx*(1-.45*act)[:,None])*.8+vo*1.25+dv*1.2
m=np.tanh(m*.9)/.9; f=int(.25*SR); m[-f:]*=np.linspace(1,0,f)[:,None]; sf.write('mix.wav',m,SR)
