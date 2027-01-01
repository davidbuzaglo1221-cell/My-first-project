import numpy as np,soundfile as sf,subprocess
from scipy.signal import butter,sosfilt,resample_poly
SR=48000;T=15.0;N=int(SR*T)
def rd(f,o=0,d=None):
    c=['ffmpeg','-v','error','-ss',str(o)]+(['-t',str(d)] if d else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
def flt(x,t,f): return sosfilt(butter(3,f,t,fs=SR,output='sos'),x,axis=0)
mus=np.zeros((N,2)); M=rd('mu/Impact_Allegretto.mp3')
def seg(a,b,at,g=1,fi=.004,fo=.006):
    x=M[int(a*SR):int(b*SR)].copy(); i=int(fi*SR);o=int(fo*SR); x[:i]*=np.linspace(0,1,i)[:,None]; x[-o:]*=np.linspace(1,0,o)[:,None]
    j=int(at*SR); x=x[:N-j]; mus[j:j+len(x)]+=x*g
K=-.022 # onset centre -> true attack
seg(108+K,112+K,0,1.5,.3)      # ticking strings, building
seg(112+K,116+K,4,1.0)         # the drop
seg(152+K,155+K,8,.85)         # loudest part
seg(168+K,182,11,1.25,.004,1.5) # two closing hits (11.0, 12.0) and the tail
fx=np.zeros((N,2))
def put(k,at,g,o=0,d=None,rate=1,fi=.005,fo=.05,pan=0,lp=None,hp=None):
    x=rd(k if '/' in k else f'sfx/{k}.wav',o,d)
    if rate!=1: p=np.arange(0,len(x)-1,rate); x=np.stack([np.interp(p,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    if lp:x=flt(x,'low',lp)
    if hp:x=flt(x,'high',hp)
    i=min(len(x)//2,int(fi*SR)); e=min(len(x)//2,int(fo*SR)); x[:i]*=np.linspace(0,1,i)[:,None]; x[-e:]*=np.linspace(1,0,e)[:,None]
    x=x/(abs(x).max()+1e-9)*g; x[:,0]*=1-max(0,pan); x[:,1]*=1+min(0,pan); j=int(at*SR); x=x[:N-j]; fx[j:j+len(x)]+=x
W='/home/user/My-first-project/reels/ad-01/sfx/'
put('405322',0.0,.75,o=.25,d=2.2,fo=.8)          # starter cranks, engine catches
put('184411',1.20,.34,d=1.05,fo=.08,hp=150)       # the clipper, over the same engine
put('386801',2.2,.6,d=1.3,fo=.3)                  # first rev with the needle
xx=rd(W+'whoosh_77936.wav'); pk=np.argmax(np.convolve(abs(xx).mean(1),np.ones(2400)/2400,'same'))/SR
put(W+'whoosh_77936.wav',max(0,3.93-pk),.85)                 # cape
put('430977',4.0,.7,fo=1.5)
put('428457',4.0,.5,o=4.6,d=3.0,fo=.6)            # engine under the drop
put('184411',5.0,.30,d=.5,hp=150); put('184411',7.0,.32,d=.5,hp=150,rate=1.06); put('184411',8.75,.3,d=.25,hp=150); put('184411',10.25,.32,d=.25,hp=150)
for t,o in((6.05,.2),(6.3,.97),(9.27,.2),(10.84,.97)): put('156887',t,.45,o=o,d=.24,fo=.03)
put('386801',8.3,.55,o=.3,rate=.95); put('410131',6.6,.4,o=1.8,d=2,fo=.5)
put('425383',9.2,.75,o=6.2,d=2.8,rate=1.0,fi=.9,fo=.04) # accelerating
put('386801',10.95,.7,o=.2,d=.8,rate=.82,fo=.03)
for i,(t,w) in enumerate(((1.16,'269313'),(4.42,'269315'),(5.42,'269316'),(6.42,'269325'),(7.92,'269327'),(8.92,'269329'),(9.92,'395368'))): put(W+f'whoosh_{w}.wav',t,.26,pan=.4*(-1)**i)
for t in np.arange(0,0): pass
put('90672',12.0,.8); put('430977',12.0,.5,fo=2)
fx[int(12.06*SR):]*=1
idle=rd('sfx/387675.wav',2.4,2.3)                 # idle, then the engine dies
g=np.ones(len(idle)); i=int(.5*SR); g[:i]=np.linspace(0,1,i)
idle=flt(idle,'low',1400)*g[:,None]; idle*=.36/abs(idle).max(); j=int(12.5*SR); fx[j:j+len(idle)]+=idle[:N-j]
duck=np.ones(N); a=int(12.35*SR); b=int(13.0*SR); duck[a:b]=np.linspace(1,.25,b-a); duck[b:]=.25
mix=mus*.9*duck[:,None]+fx*.62
mix=flt(mix,'high',28); mix=np.tanh(mix*1.15)/1.15; z=int(.25*SR); mix[-z:]*=np.linspace(1,0,z)[:,None]
sf.write('mix.wav',mix,SR); sf.write('mus.wav',mus*.9*duck[:,None],SR); sf.write('fx.wav',fx*.62,SR)
for n,x in(('mus',mus*.9*duck[:,None]),('fx',fx*.62),('mix',mix)): print(n,' '.join('%d'%(20*np.log10(np.sqrt((x[k:k+SR//2]**2).mean())+1e-6)) for k in range(0,N-SR//4,SR//2)))
