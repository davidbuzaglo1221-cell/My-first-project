import numpy as np,soundfile as sf,subprocess,json
from scipy.signal import butter,sosfilt
SR=48000;T=50.05;N=int(SR*T);B=60/184.57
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
C=json.load(open('cuts4.json')); A={c['id']:c['at'] for c in C if c['id']}
K='../ign/mu/Rockab.mp3'; b0=.09-.02; W='/home/user/My-first-project/reels/ad-01/sfx/'
P1=A['p1']; W1='/home/user/My-first-project/reels/ad-01/sfx/'
# מוזיקה: פותחת, נעצרת על הפוסטר, חוזרת; בס שקט בחקירה; נפילה; שקט; פיצוץ
put(K,0,.66,b0,P1,.003,.006,D=mus)
put(K,A['laugh'],.50,b0+6*B,A['pack']-A['laugh'],.02,.012,D=mus)
put(K,A['gone'],.17,b0+16*B,A['lied']+.85-A['gone'],.2,.05,lp=320,D=mus)
put(K,A['drop'],.72,b0+8*B,A['crash']-A['drop'],.003,.01,D=mus)
put(K,A['inside'],.16,b0+16*B,A['andcop']-A['inside'],.3,.1,lp=320,D=mus)
put(K,A['boom'],.76,b0+64*B,A['end']-A['boom'],.003,.01,D=mus)
# פתיחה
put('163596',0,.75,.6,P1+.05,.002,.05); put('388972',0,.34,7.0,P1,.01,.01)
E='../ign/exp/'; BG=[]
def bang(t,g=1):   # פיצוץ מוקלט אמיתי: מכה, גוף וזנב, והמוזיקה זזה הצידה
    BG.append((t,g)); put(E+'426162.wav',t-.06,.80*g,d=1.3,fo=.7,hp=110); put(E+'426164.wav',t-.02,.75*g,d=1.5,fo=.8); put(E+'390182.wav',t-.18,.55*g,d=2.2,fo=1.4,hp=60); put('430977',t,.30*g,d=1.0,fo=.6)
def hit(t,g=1): bang(t,.8*g); put(W+'whoosh_269313.wav',t-.10,.30*g)
hit(P1); put('90672',P1+.30,.42,d=.35,fo=.2)
put('102839',A['laugh']+.02,.42,2.0,1.5,.01,.3,hp=200)
put('180671',A['cops']-.05,.42,.25,1.8,.05,.05); put('388972',A['cops']-.1,.50,6.3,A['pack']-A['cops']+.1,.05,.02); put(W+'whoosh_269315.wav',A['cops']-.1,.3)
put('431779',A['pack']-.06,.5,.45,.8)
# חבילה, דוד, שוטר, עוגה
put(W+'wind_371719.wav',A['pack'],.05,2,9.0,.3,.1); put('364739',A['label']-.03,.30,rate=.8); put('90672',A['label'],.25,d=.35,fo=.25,lp=900)
hit(A['david'],.85); put('90672',A['david']+.22,.38,d=.35,fo=.2)
put(W+'whoosh_269316.wav',A['gone']-.1,.2); put(W+'whoosh_269316.wav',A['cop']-.12,.16); put(W+'whoosh_269313.wav',A['cake']-.12,.14)
put('405322',A['lied']+.02,.32,.25,1.05,fo=.2,lp=5000)
# מרדף
d=A['crash']-A['drop']
put('180671',A['drop']-.03,.8,.25,3.2,fo=1); put('7917',A['drop']+1.0,.5,4.2,d-1.0,.4,.03); put('388972',A['drop']+.9,.40,6.2,d-.9,.4,.02)
for q in('p1c','side','p2c'): put(W+'whoosh_269315.wav',A[q]-.1,.3)
put('102839',A['p2c']+.1,.22,4.4,1.2,.05,.2,hp=250)
x=rd('../ign/sfx/429491.wav',9,1.6); pk=np.argmax(np.convolve(abs(x).mean(1),np.ones(2400)/2400,'same'))/SR
put('429491',A['crash']-.11-pk,.8,9,pk+.13,.3,.02)
bang(A['crash'],1.05); put('245581',A['crash'],.2,2.0,.28,.001,.15); put('420356',A['crash'],.8,0,.6,.001,.2); put('411749',A['crash']+.33,.28,fo=.3)
# ידיים על החבילה
put('364739',A['touch']+.08,.42); put('364739',A['touch']+.52,.48,rate=1.15); put('364739',A['touch']+.90,.30,rate=.9)
put(W+'whoosh_269313.wav',A['d1']-.12,.28); put('364739',A['hands']+.02,.34,rate=1.1)
# הסיבה
put('364739',A['inside']+.05,.34); put('430977',A['sly'],.26,d=.9,fo=.6); put(W+'whoosh_269316.wav',A['wanted']-.1,.18); put(W+'whoosh_269315.wav',A['andcop']-.12,.34); put('90672',A['andcop'],.4,d=.6,fo=.4)
# תספורת
o=A['boom']; put(W+'whoosh_269315.wav',o-.28,.34); bang(o,1.15); put(W+'whoosh_269313.wav',o+.45,.3)
put('184411',o,.28,d=.97,hp=150); put('184411',A['buzz2'],.28,d=.48,hp=150); put('156887',A['sciss'],.5,.2,.3); put('156887',A['sciss']+.16,.35,.97,.2)
put('430977',A['proud'],.34,d=.7,fo=.5)
for t,w in zip((A['work']-o,A['buzz2']-o+.5,A['proud']-o),('269313','269315','269316')): put(W+f'whoosh_{w}.wav',o-.1+t,.2)
put('90672',A['closed']+.28,.8,d=.6,fo=.35); put('420356',A['closed']+.28,.25,0,.3,.001,.15)
put('430977',A['plan'],.30,d=1.2,fo=.6)
e=A['end']; hit(e,1.1); put('90672',e+.95,.5,d=.5,fo=.3); put('405322',e+.95,.28,.25,1.5,fo=.9,lp=4000); put(K,e+.95,.55,b0+64*B,1.3,.003,1.0,D=mus)
V=json.load(open('v3/at.json')); V={f'v3/{f}':A[i]+o for f,i,o in V}
json.dump(V,open('at4.json','w'))
def rms(x): a=abs(x).max(1); return np.sqrt((x[a>.02]**2).mean())
for i,t in V.items():
    x=rd(f'{i}.wav'); add(vo,x/rms(x)*.125,t)
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i','d1.mp4','-vn','-af','highpass=f=85,afftdn=nr=10:nf=-42,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000','-ac','2','d1p.wav'])
S0=rd('d1p.wav')[int(.03*SR):]; R0=rms(S0[int(1*SR):int(8.7*SR)])
for c in C:
    if c['dav'] and not c['mute']:
        a=int(c['t']*SR); x=S0[a:a+int(c['n']/24*SR)].copy()/R0*.14; f=int(.006*SR); x[:f]*=np.linspace(0,1,f)[:,None]; x[-f:]*=np.linspace(1,0,f)[:,None]; add(dv,x,c['at'])
for t,g in BG:
    i=int(t*SR); q=int(.45*SR); mus[i:i+q]*=(1-.7*min(1,g)*np.linspace(1,0,q)**.7)[:len(mus[i:i+q]),None]
# duck music and effects under the narrator
e=abs(vo).max(1); k=int(.03*SR); e=np.convolve(e,np.ones(k)/k,'same'); act=(e>.008).astype(float); k=int(.12*SR); act=np.convolve(act,np.ones(k)/k,'same')
m=(mus*(1-.58*act)[:,None]+fx*(1-.45*act)[:,None])*.8+vo*1.25+dv*1.2
m=np.tanh(m*.8)/.9; f=int(.25*SR); m[-f:]*=np.linspace(1,0,f)[:,None]; sf.write('mix4.wav',m,SR)
