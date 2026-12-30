import numpy as np,librosa,soundfile as sf,glob
from edit import T,TOTAL
SR=48000; N=int((TOTAL+.05)*SR)
A=lambda p:'/home/user/My-first-project/reels/ad-01/sfx/'+p+'.wav'
def ld(p,a=0,d=None):
    y,_=librosa.load(p,sr=SR,mono=False,offset=a,duration=d); return np.stack([y,y]) if y.ndim==1 else y[:2]
def fade(y,i,o):
    n=y.shape[1]; e=np.ones(n); a,b=int(i*SR),int(o*SR)
    if a:e[:a]*=np.linspace(0,1,a)
    if b:e[-b:]*=np.linspace(1,0,b)
    return y*e
mus,sfx,vo=[np.zeros((2,N)) for _ in range(3)]
def put(bus,y,t,g=1.):
    i=int(t*SR); y=y[:,:N-i]; bus[:,i:i+y.shape[1]]+=y*g
m=lambda p:glob.glob(f'mus/*{p}*')[0]
def nrm(y,r): return y*r/np.sqrt((y**2).mean()+1e-9)
def music(p,a,t0,t1,r,i=.01,o=.01): put(mus,fade(nrm(ld(m(p),a,t1-t0),r),i,o),t0)
def fx(p,t,pk,a=0,d=None,i=.005,o=.05):
    y=ld(p if '/' in p else f'sfx/{p}.wav',a,d); put(sfx,fade(y/np.abs(y).max()*pk,i,o),t)
# music
music('Devastation',50,0,6.9,.045,1.2,.05)
music('Finale',0,6.9,T['3b'],.16,.01,.03)
music('Allegretto',14,T['4a'],T['5b'],.075,1.0,.03)
music('Zarathustra',77.2-(T['6e']+.4-T['6a']+.05),T['6a']-.05,T['7a']+.5,.17,.05,.6)
music('Faster',0,T['7a'],T['s2']+3.2,.085,.05,1.2)
# sound effects (recorded)
for t in (.2,1.1,2.0,2.8,3.6,4.3,5.0,5.6,6.2): fx(A('thump_114182'),t,.35+.05*t,o=.1); fx(A('thump_114184'),t+.22,.22+.03*t,o=.1)
fx('traffic',0,.06,5,6.9,.5,.2); fx(A('zip_63518'),T['1b'],.12); fx(A('whoosh_389690'),T['1b']+.6,.3)
fx(A('thump_114182'),T['1c'],.8)
fx(A('wind_371719'),T['2a'],.13,1,9.2,.1,.2); fx('skate',T['2b'],.22,3,5.4,.05,.2); fx(A('whoosh_77936'),T['2b'],.4); fx(A('whoosh_269325'),T['2c'],.4); fx('bikebell',T['2e']+.5,.28); fx(A('whoosh_77937'),T['2e']+.9,.4)
fx(A('zip_63516'),T['3a']+.4,.35); fx(A('wind_432686'),T['3a'],.07,2,9.8,.3,.4); fx('tubular',T['3b']+.05,.5,o=3); fx(A('whoosh_269316'),T['3d']+.5,.2)
fx(A('tap_194648'),T['4a']+.7,.6); fx(A('thump_114182'),T['4a']+.7,.7); fx(A('whoosh_389690'),T['4c'],.5)
fx('doorbell',T['4c']+.35,.3,0,2.5,.005,.8); fx(A('thump_114182'),T['5a']+.5,.5); fx(A('thump_114182'),T['5a']+1.2,.5)
fx(A('whoosh_269315'),T['5c']+.2,.3); fx(A('tap_194650'),T['5c']+.7,.3)
fx('clipper',T['6a'],.3,.5,2.0,.03,.1); fx('shaver',T['6b'],.2,2,2.0,.03,.1); fx(A('whoosh_269329'),T['6d']+.3,.3); fx(A('whoosh_269327'),T['6d']+1.0,.25)
fx(A('whoosh_77936'),T['7a'],.3); fx('pencil',T['7c'],.35,1,1.6,.02,.1); fx(A('camera_270875'),T['s1'],.35); fx('tubular',T['s2']+.3,.45,o=2)
# voices
V=dict(n1=.9,g1=T['2d']+.1,g2=T['3c']+.3,g3=T['4b']+.15,b1=T['5b']+.2,g4=T['5d']+.25,b2=T['7a']+.6,g5=T['7b']+.15)
R=np.random.default_rng(1)
for k,t in V.items():
    y=ld(f'vo/{k}.wav'); y=nrm(y,.15); 
    if k!='n1':  # small room so the lines sit in the scene
        n=int(.22*SR); ir=np.stack([R.normal(size=n)*np.exp(-np.arange(n)/SR*28) for _ in 'LR']); w=np.stack([np.convolve(y[0],ir[c])[:y.shape[1]] for c in (0,1)]); y=y+nrm(w,.022)
    put(vo,y,t)
e=np.abs(vo).max(0); w=int(.12*SR); e=np.convolve((e>.02).astype(float),np.ones(w)/w,'same'); e=np.clip(e*1.6,0,1); k=int(.15*SR); e=np.convolve(e,np.ones(k)/k,'same')
x=mus*(1-.68*e)+sfx*(1-.35*e)+vo*1.15
sf.write('mix_raw.wav',np.tanh(x.T*.9)/.9*.8,SR); print('len',N/SR)
import json; json.dump({**V},open('v.json','w'))
