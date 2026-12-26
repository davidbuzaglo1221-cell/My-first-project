import sys; sys.path.insert(0,'ch')
from tl import *
import numpy as np,librosa,soundfile as sf,subprocess
from scipy.signal import butter,sosfiltfilt
R=48000;N=int(DUR*R);db=lambda x:10**(x/20)
def L(f,**k):
    a,_=librosa.load(f,sr=R,mono=False,**k); return np.vstack([a,a]) if a.ndim==1 else a[:2]
def fd(a,i=.004,o=.05): a=a.copy();n=max(1,int(i*R));m=min(int(o*R),a.shape[1]);a[:,:n]*=np.linspace(0,1,n);a[:,-m:]*=np.linspace(1,0,m);return a
mu=np.zeros((2,N));fx=mu.copy();vo=mu.copy();dv=mu.copy()
def add(b,a,t,g=1):
    i=int(t*R)
    if i<0: a=a[:,-i:]; i=0
    n=min(a.shape[1],N-i); b[:,i:i+n]+=a[:,:n]*g
def S(f,t,pk,a=0,d=None,o=.08,rate=1,pan=0):
    x=L(f if '/' in f else f'fs/{f}.wav',offset=a,duration=d)
    if rate!=1: x=np.vstack([np.interp(np.arange(0,x.shape[1],rate),np.arange(x.shape[1]),c) for c in x])
    x=fd(x,o=o); x=x/np.abs(x).max()*np.array([[min(1,1-pan)],[min(1,1+pan)]]); add(fx,x,t,db(pk))
bp=lambda x,a,b:sosfiltfilt(butter(4,[a,b],'band',fs=R,output='sos'),x)
def radio(n,t,pk,mega=False):
    x=L(f'ch/vo/{n}.wav'); x=x/np.abs(x).max(); x=np.tanh(bp(x,450 if mega else 550,3800 if mega else 3000)*(5 if mega else 7)); x/=np.abs(x).max()
    if mega:
        for dl,g in((.09,.35),(.19,.2)): k=int(dl*R); y=np.zeros((2,x.shape[1]+k)); y[:,:x.shape[1]]=x; y[:,k:]+=x[:,:]*g; x=y
    else:
        h=np.random.default_rng(1).normal(0,.05,(2,x.shape[1]+int(.24*R))); h=bp(h,900,4000); h[:,int(.1*R):int(.1*R)+x.shape[1]]+=x; x=h
    add(vo,fd(x,o=.02),t,db(pk)/np.abs(x).max())
W='/home/user/My-first-project/reels/ad-01/sfx/'
# music
add(mu,fd(L('ch/song.wav',offset=SONG,duration=3.5*B),o=.03),0)
add(mu,fd(L('ch/song.wav',offset=SONG,duration=19*B),o=.02),5*B)
add(mu,fd(L('ch/song.wav',offset=SONG+32*B,duration=9*B+1.6),o=1.5),T1)
rw=L('ch/song.wav',offset=SONG,duration=1.3)[:,::-1]; rw=np.vstack([np.interp(np.arange(0,rw.shape[1],1.75),np.arange(rw.shape[1]),c) for c in rw]); add(mu,fd(rw,o=.05),3.5*B,.7)
mu/=np.abs(mu).max(); mu*=db(-4)
bed=L('ch/song.wav',offset=SONG,duration=9); bed=sosfiltfilt(butter(4,170,fs=R,output='sos'),bed); bed=fd(bed,i=.6,o=.5); add(mu,bed/np.abs(bed).max(),T0+1.2,db(-24))
# cold open + rewind
S('388972',0,-19,8,1.8); S('220817',.1,-15); S(W+'whoosh_269316.wav',1.5*B-.1,-12); S('346694',2.5*B-.45,-6); S('382963',3.5*B,-8,1.2,1.5*B); 
# chase
S('387197',5*B-.72,-9); S('392055',5*B,-13,4,1.0); S('388972',5*B,-21,7,15*B,.6)
radio('mega',7*B+.05,-5,True); S('326074',9.3*B-.05,-20,2.4,.4)
S('346692',10.6*B-.45,-9,rate=.9); S('131385',11*B-.45,-9,10.2,1.5); S('204026',11.9*B,-8,6.2,.6); S('402402',12.2*B,-9);
radio('r1',13*B+.06,-6); radio('r2',15.6*B,-6); radio('r3',10*B,-15,True)
S('220817',16.6*B,-18); S(W+'whoosh_269313.wav',18*B-.1,-9,rate=.6); S(W+'whoosh_269325.wav',19.4*B,-13,rate=.7)
S('346694',20.9*B-.45,-3,rate=.8); S('346692',22.2*B-.45,-5); S('346694',22.7*B-.45,-7); S('324645',22.0*B,-15,.7,1.6,.5)
S('361592',T0-.02,-13,0,1.8,1.0)
# reveal: the clipper was on all along
S('426423',T0+3.86,-13,1.0,1.55,.12); S('426423',T0+5.9,-34,1.0,4.3,.2); S('426423',T0,-36,1,3.8,.05)
S('426423',T1,-15,1,4*B,.1)
for t in(T1,T1+4*B): S(W+'whoosh_269327.wav',t-.12,-13)
S('361592',END,-9,0,2.4,1.2)
v=L('rec/david_pro.wav'); g=db(-12)/np.sqrt((v[np.abs(v)>.02]**2).mean())
for a,b,t in((0,2.16,.25),(2.24,3.7,2.44),(4.9,5.72,5.98),(6.5,8.02,6.92),(8.88,10.72,8.46)): add(dv,fd(v[:,int(a*R):int(b*R)]),T0+t,g)
def duck(x,th):
    e=np.convolve(np.abs(x).max(0)[::48],np.ones(140)/140,'same'); d=np.clip(e/db(th),0,1); d=np.convolve(d,np.ones(90)/90,'same'); d=np.repeat(d,48)[:N]; return np.pad(d,(0,N-len(d)))
d1,d2=duck(vo,-28),duck(dv,-28)
o=mu*db(-9*np.maximum(d1,d2))+fx*db(-6*d1-7*d2)+vo+dv; o=np.tanh(o*1.1)
sf.write('ch/dv.wav',dv.T,R)
sf.write('ch/mix.wav',(o/np.abs(o).max()*.97).T,R)
subprocess.run('ffmpeg -v error -y -i ch/mix.wav -af "loudnorm=I=-14:TP=-1.5:LRA=9" -ar 48000 ch/final.wav',shell=True); print(round(T0,2),round(T1,2),round(DUR,2))
