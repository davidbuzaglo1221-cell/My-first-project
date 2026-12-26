import numpy as np,soundfile as sf,librosa,subprocess,os
exec(open('plan.py').read()); R=48000; N=int(SHOTS[-1][1]*R); 
def L(f):
    a,_=librosa.load(f,sr=R,mono=False); return np.vstack([a,a]) if a.ndim==1 else a[:2]
def db(x): return 10**(x/20)
def lvl(a): 
    m=np.abs(a).max(0); e=a[:,m>m.max()*.06]; return np.sqrt((e**2).mean())+1e-9
vo=np.zeros((2,N),'f4'); sfx=vo.copy(); mu=vo.copy(); am=vo.copy()
def add(b,a,t,g=1.):
    i=int(t*R)
    if i<0: a=a[:,-i:]; i=0
    n=min(a.shape[1],N-i); 
    if n>0: b[:,i:i+n]+=a[:,:n]*g
def fade(a,i=.01,o=.03):
    a=a.copy(); n=int(i*R);m=int(o*R); a[:,:n]*=np.linspace(0,1,n); a[:,-m:]*=np.linspace(1,0,m); return a
C={}
for f,a,b,t in VO:
    if f not in C: x=L(f); C[f]=x*(db(-17)/lvl(x))
    add(vo,fade(C[f][:,int(a*R):int(b*R)]),t,1.06 if f==DP else 1.)
def S(i,t,peak,dur=None,off=0,o=.08,onset=True):
    f=i if '/' in str(i) else f'fs/{i}.wav'
    if not os.path.exists(f): print('no',f);return
    a=L(f)
    if onset: k=np.argmax(np.abs(a).max(0)>np.abs(a).max()*.12); a=a[:,max(0,k-400):]
    a=a[:,int(off*R):]; 
    if dur:a=a[:,:int(dur*R)]
    a=fade(a,.004,min(o,a.shape[1]/R*.5)); add(sfx,a/np.abs(a).max(),t,db(peak))
# production sound of the shots
for a,b,src,s0,sp,*_ in SHOTS:
    if src in(f1,f3) and sp>.7:
        x=L(src.replace('mp4','wav'))[:,int(s0*R):int((s0+(b-a)*max(sp,1))*R)]; x=fade(x[:,:int((b-a)*R)],.02,.05); add(am,x,a,db(-9 if src==f1 else -7))
for t in np.arange(0,7.5,1.0): S(253658,t+.02,-25,.5)
W='/home/user/My-first-project/reels/ad-01/sfx/'
S(90672,1.75,-9,1.2); S(121371,3.0,-14,2)
S(334149,7.45,-19,2.6,3,.3,False); S(W+'whoosh_269316.wav',7.35,-14); S(W+'whoosh_269325.wav',11.9,-14); S(113341,12.05,-25,3.8,2,.2,False)
for t in(12.1,14.0): S(414976,t,-24,.25)
S(W+'whoosh_269327.wav',15.72,-15); 
for t in(17.5,18.65): S(W+'camera_270872.wav',t,-17,.5)
S(431779,20.55,-9,.9); S(255111,24.3,-8,1.9,0,.5); S(424371,26.3,-10,1.6); S(394795,27.2,-15); S(394795,36.8,-13)
S(W+'whoosh_269313.wav',31.0,-15); S(117289,31.9,-12,.9); S(90672,32.1,-13,.8)
for t in(33.4,33.95,34.5,35.05): S(426268,t,-13,.5)
S(426423,34.5,-23,1.3,1,.2,False); S(255111,38.05,-9,3.5,0,1.5); S(W+'whoosh_269329.wav',35.65,-15)
def loop(f,a,b,g,o=.05):
    x=L(f); x=x*(db(-20)/lvl(x)); n=int((b-a)*R); y=np.tile(x,(1,int(np.ceil(n/x.shape[1]))))[:,:n]; add(mu,fade(y,.005,o),a,db(g))
M=os.environ.get('M','414791,414800').split(',')
loop(f'fs/{M[0]}.wav',.0,20.6,-4,.02); loop(f'fs/{M[1]}.wav',26.2,43.6,0,2.2)
e=np.abs(vo).max(0); k=int(.03*R); from_=np.convolve(e[::48],np.ones(120)/120,'same'); d=np.clip(from_/db(-24),0,1); d=np.convolve(d,np.ones(200)/200,'same'); d=np.repeat(d,48)[:N]; d=np.pad(d,(0,N-len(d)))
mu*=db(-1-7*d); am*=db(-5*d); 
o=vo+mu+sfx+am; sf.write('ed/mix.wav',o.T/max(1,np.abs(o).max()/.98),R)
sf.write('ed/vo.wav',vo.T,R)
subprocess.run('ffmpeg -v error -y -i ed/mix.wav -af "acompressor=threshold=-16dB:ratio=2:attack=12:release=180,alimiter=limit=0.89,loudnorm=I=-14:TP=-1.2:LRA=9" -ar 48000 ed/final.wav',shell=True)
