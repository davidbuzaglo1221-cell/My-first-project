import json,subprocess,numpy as np,wave
SR=48000; P=json.load(open("plan.json")); SG=P["S"]; st=[x/30 for x in P["start"]]; L=(len(P["T"])+42)/30; N=int(L*SR); t=np.arange(N)/SR
def ld(f,af="anull",ch=1): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-af",af,"-ac",str(ch),"-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32).copy().reshape(-1,ch).squeeze()
def save(f,x):
    w=wave.open(f,"wb"); w.setparams((1 if x.ndim==1 else 2,2,SR,0,"NONE","")); w.writeframes((np.clip(x,-1,1)*32767).astype(np.int16).tobytes()); w.close()
X=dict(A=ld("vA.wav"),B=ld("vB.wav"),C=ld("../c_voice.wav")); out=np.zeros(N+SR,np.float32)
def rms(x): f=x[:len(x)//960*960].reshape(-1,960); e=(f**2).mean(1); return np.sqrt(e[e>=np.quantile(e,.5)].mean())
E=st+[len(P["T"])/30]
for i,s in enumerate(SG):
    au=s[4]
    if not au: continue
    v,a=au[0],au[1]; d=au[2] if len(au)>2 else E[i+1]-E[i]; p=int(a*SR); n=int(d*SR); x=X[v][max(0,p-480):p+n+480].copy()
    x*=np.clip(.10/rms(X[v][max(0,p-int(1.2*SR)):p+n+int(1.2*SR)]),.2,14); r=np.sin(np.linspace(0,np.pi/2,900))**2; x[:900]*=r; x[-900:]*=r[::-1]; q=int(st[i]*SR)-480; k=max(q,0); out[k:q+len(x)]+=x[k-q:]
save("vo_raw.wav",out[:N])
# his own recorded voice: a touch lower, fuller chest, no mud, clear consonants
af="rubberband=pitch=0.935:formant=preserved:pitchq=quality:transients=smooth,highpass=f=62,equalizer=f=115:t=q:w=0.9:g=4,equalizer=f=330:t=q:w=1.1:g=-3,equalizer=f=3400:t=q:w=1:g=2.5,treble=g=2:f=9000,deesser=i=0.35,acompressor=threshold=-22dB:ratio=3:attack=6:release=120:makeup=3,agate=threshold=0.006:ratio=2.5:attack=4:release=180:range=0.12"
vo=ld("vo_raw.wav",af)[:N]; vo=np.pad(vo,(0,N-len(vo))); raw=out[:N]
e=lambda x:np.sqrt(np.convolve(x**2,np.ones(960)/960,"same"))[::240]; a,b=e(raw),e(vo); lag=max(range(-60,61),key=lambda k:float((a[100:-100]*np.roll(b,-k)[100:-100]).sum())); print("lag ms",lag*5); vo=np.roll(vo,-lag*240)
save("vo.wav",vo)
D="reels/ad-01/sfx/"; fx=np.zeros((N,2),np.float32)
def s(f,at,db,af="highpass=f=90",cut=None,peak=True,rev=False,ln=None):
    x=ld(D+f+".wav",af+",afftdn=nr=10:nf=-45",2); x=x/np.abs(x).max()*10**(db/20); x=x[::-1].copy() if rev else x
    if rev: x=x[-int(ln*SR):]; x*=np.linspace(0,1,len(x))[:,None]**1.8; p=int(at*SR)-len(x)
    else:
        if cut: x=x[:int(cut*SR)]
        k=min(2400,len(x)); x[-k:]*=np.linspace(1,0,k)[:,None]; p=int(at*SR)-(int(np.abs(x).max(1).argmax()) if peak else 0)
    q=max(0,p); x=x[q-p:][:N-q]; fx[q:q+len(x)]+=x
def hit(at,db,ln=.6):
    k=np.arange(int(ln*SR))/SR; ph=2*np.pi*(40*k+36*(1-np.exp(-k*9))/9); y=np.sin(ph)*np.exp(-k*6)*np.minimum(1,k*300)*10**(db/20); p=int(at*SR); y=y[:N-p]; fx[p:p+len(y)]+=y[:,None].astype(np.float32)
import sys; sys.argv=["x","n"]; import render as R; nt=R.newt
s("whoosh_269329",1.12,-17,rev=True,ln=.7); s("tap_194650",1.10,-10); s("thump_114182",1.12,-11,"highpass=f=40"); hit(1.12,-8)
s("whoosh_389690",1.75,-17); s("thump_114184",2.45,-18,"highpass=f=40")
hit(nt(7.86),-12); hit(nt(10.2),-12); s("typing_250390",nt(10.92),-17,cut=.72,peak=False)
for i,c in zip((11,14,17,20),("camera_270872","camera_270875","camera_270877","camera_270872")): s(c,st[i]+.02,-7); s("whoosh_269316",st[i+1]+.06,-21)
s("camera_270875",st[23]+.02,-11); s("whoosh_77937",st[23]+.72,-13)
b=nt(22.58); s("whoosh_269329",b,-18,rev=True,ln=.6); hit(b,-7); s("thump_114182",b,-12,"highpass=f=40")
s("whoosh_269325",st[27],-19); s("whoosh_269325",st[28],-20)
s("whoosh_269329",st[32],-16,rev=True,ln=.7); s("tap_194650",st[32],-11); hit(st[32],-7)
hit(nt(43.88),-8); s("whoosh_269313",st[38],-19); q=st[41]+(8.45-7.74); s("whoosh_77936",q,-15); hit(st[42]+.45,-13)
F=np.fft.rfft(fx,axis=0); f=np.fft.rfftfreq(N,1/SR); fx=np.fft.irfft(F*(f/(f+1e-9))[:,None]*(1/(1+(25/(f+1e-3))**4))[:,None],n=N,axis=0).astype(np.float32)
mix=vo[:,None]*np.float32((1,1))+fx; save("mix_raw.wav",mix*.7); r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); print("vo",r(vo),"fx",r(fx))
def f0(x):
    r=[]
    for k in range(0,len(x)-4096,4800):
        y=x[k:k+4096]*np.hanning(4096)
        if y.std()<.02: continue
        a=np.fft.irfft(np.abs(np.fft.rfft(y,8192))**2); lo,hi=SR//260,SR//70; p=lo+a[lo:hi].argmax()
        if a[p]>.45*a[0]: r.append(SR/p)
    return np.median(r)
print("pitch",f0(raw),"->",f0(vo)); g=e(raw); h=e(vo); print("quiet floor dB",20*np.log10(np.quantile(h,.03)+1e-7))
