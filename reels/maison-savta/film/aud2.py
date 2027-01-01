import numpy as np,soundfile as sf,subprocess,json
from scipy.signal import butter,sosfilt
SR=48000;T=47.25;N=int(SR*T);B=60/184.57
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
C=json.load(open('cuts2.json')); A={c['id']:c['at'] for c in C if c['id']}
K='../ign/mu/Rockab.mp3'; b0=.09-.02; W='/home/user/My-first-project/reels/ad-01/sfx/'
put(K,0,.62,b0,2.60,.003,.01,D=mus)
put(K,A['gone'],.13,b0+16*B,A['lied']+.9-A['gone'],.3,.05,lp=240,D=mus)
put(K,A['drop'],.68,b0+8*B,A['crash']-A['drop'],.003,.01,D=mus)
put(K,A['boom'],.74,b0+64*B,A['end']-A['boom'],.003,.02,D=mus)
# הוק
put('163596',0,.7,.6,1.63,.002,.01); put('388972',0,.30,7.0,1.63,.01,.01); put('90672',0,.55,d=.7,fo=.4); put(W+'whoosh_269313.wav',.42,.3); put('430977',1.625,.6,d=.9,fo=.5); put('102839',1.63,.5,2.0,1.0,.01,.06,hp=200)
put('431779',2.52,.5,.45,.8)
# חבילה, נעלמה, שוטר, סבתא
put(W+'wind_371719.wav',2.7,.05,2,9.0,.3,.1); put('364739',A['label']-.03,.30,rate=.8); put('90672',A['label'],.22,d=.35,fo=.25,lp=900)
put(W+'whoosh_269315.wav',A['gone']-.16,.36); put('430977',A['gone']+.72,.34,d=.9,fo=.6)
put(W+'whoosh_269316.wav',A['cop']-.12,.16); put(W+'whoosh_269313.wav',A['shrug']-.12,.14)
put('405322',A['lied']+.02,.28,.25,1.1,fo=.2,lp=5000)
# מרדף
put('180671',A['drop']-.03,.75,.25,3.2,fo=1); put('7917',A['drop']+1.1,.5,4.2,4.75,.4,.03); put('388972',A['drop']+1.0,.38,6.2,A['crash']-A['drop']-1.0,.4,.02)
put(W+'whoosh_269315.wav',A['p1']-.1,.3); put(W+'whoosh_269316.wav',A['p2']-.1,.3); put('102839',A['p2']+.1,.24,4.4,1.3,.05,.2,hp=250)
x=rd('../ign/sfx/429491.wav',9,1.6); pk=np.argmax(np.convolve(abs(x).mean(1),np.ones(2400)/2400,'same'))/SR
put('429491',A['crash']-.11-pk,.8,9,pk+.13,.3,.02)
put('245581',A['crash'],.55,2.0,.28,.001,.15); put('420356',A['crash'],.8,0,.6,.001,.2); put('90672',A['crash'],.6,fo=.4,d=.7); put('411749',A['crash']+.38,.28,fo=.3)
# ידיים על החבילה
put('364739',A['touch']+.12,.40); put('364739',A['touch']+.62,.46,rate=1.15); put('364739',A['touch']+1.05,.30,rate=.9)
put(W+'whoosh_269313.wav',A['d1']-.12,.26); put('364739',A['hands']+.02,.34,rate=1.1)
# התשובה
put('430977',A['wait'],.3,d=.9,fo=.6); put('364739',A['inside']+.1,.34); put('184411',A['clip'],.36,d=1.05,fo=.04,hp=150); put('184411',A['clip']+.98,.34,.1,.42,fo=.04,hp=150)
# תספורת
o=A['boom']; put(W+'whoosh_269315.wav',o-.28,.3); put('430977',o,.5,fo=1)
for t,d in((0,.6),(1.0,.6),(1.65,.3),(2.3,.5)): put('184411',o+t,.26,d=d,hp=150)
put('156887',o+.68,.4,.2,.3); put('156887',o+1.35,.35,.97,.24)
for t,w in zip((3*B,6*B,11*B),('269313','269315','269316')): put(W+f'whoosh_{w}.wav',o-.1+t,.2)
put('430977',A['plan'],.42,d=1.0,fo=.6)
V={'v/n0':.165,'v2/m0':A['pack']+.1,'v2/m1':A['gone']+.38,'v2/m2':A['cop']+.08,'v2/m3':A['shrug']+.05,'v/n4':A['lied']+.1,'v/n5':A['side']-.02,'v2/m4':A['wait']+.05,'v2/m5':A['inside']+.02,'v/n7':A['happy']+.05,'v2/m6':A['plan']+.1}
json.dump(V,open('at2.json','w'))
def rms(x): a=abs(x).max(1); return np.sqrt((x[a>.02]**2).mean())
for i,t in V.items():
    x=rd(f'{i}.wav'); add(vo,x/rms(x)*.125,t)
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i','d1.mp4','-vn','-af','highpass=f=85,afftdn=nr=10:nf=-42,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000','-ac','2','d1p.wav'])
S0=rd('d1p.wav'); R0=rms(S0[int(1*SR):int(8.7*SR)])
for c in C:
    if c['dav'] and not c['mute']:
        a=int(c['t']*SR); x=S0[a:a+int(c['n']/24*SR)].copy()/R0*.14; f=int(.006*SR); x[:f]*=np.linspace(0,1,f)[:,None]; x[-f:]*=np.linspace(1,0,f)[:,None]; add(dv,x,c['at'])
add(dv,rd('De.mp4',0,3.17),A['end'])
# duck music and effects under the narrator
e=abs(vo).max(1); k=int(.03*SR); e=np.convolve(e,np.ones(k)/k,'same'); act=(e>.008).astype(float); k=int(.12*SR); act=np.convolve(act,np.ones(k)/k,'same')
m=(mus*(1-.58*act)[:,None]+fx*(1-.45*act)[:,None])*.8+vo*1.25+dv*1.2
m=np.tanh(m*.9)/.9; f=int(.25*SR); m[-f:]*=np.linspace(1,0,f)[:,None]; sf.write('mix2.wav',m,SR)
