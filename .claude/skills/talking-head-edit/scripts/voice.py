import json,subprocess,sys,numpy as np,soundfile as sf,parselmouth
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter,sosfiltfilt
from pitch import psola
from hoarse import m
SR=48000; P=json.load(open("../v7/plan.json")); SG=P["S"]; st=[x/30 for x in P["start"]]; NF=len(P["T"]); TAIL=int(sys.argv[1]) if len(sys.argv)>1 else 72; N=int((NF+TAIL)/30*SR); E=st+[NF/30]
SRC=dict(A=("A.wav",0,2.0),B=("B.wav",0,2.7),C=("d/Csep.wav",1440,2.8))
hp=lambda x,f,o=4:sosfiltfilt(butter(o,f,"high",fs=SR,output="sos"),x)
# soft consonants the gate must never touch, on the finished timeline (find them with gc.py, confirm by ear or ASR)
KEEP=[(8.45,8.62),(11.0,11.25),(11.95,12.15),(27.95,28.1),(30.6,30.78),(36.08,36.345),(36.35,36.5),(39.5,39.75),(44.8,45.05),(48.75,48.835),(48.84,49.0),(55.68,55.95),(57.5,57.9)]
def gate(x):   # open only where he speaks: hand, cloth and chair movement between words disappears
    s=parselmouth.Sound(x,SR); p=s.to_pitch_ac(.01,65,voicing_threshold=.5,pitch_ceiling=260); n=len(x)//480; f=np.interp(np.arange(n)*.01+.005,p.xs(),(p.selected_array["frequency"]>0).astype(float))>.5
    h=hp(x,180); L=20*np.log10(np.sqrt((h[:n*480].reshape(-1,480)**2).mean(1))+1e-7); L=np.convolve(np.pad(L,1,"edge"),np.ones(3)/3,"valid"); L-=np.percentile(L[f],85); v=f&(L>-26)
    d=np.diff(np.r_[0,v.astype(int),0]); R=[(a,b) for a,b in zip(np.flatnonzero(d==1),np.flatnonzero(d==-1)) if b-a>=4]; g=np.zeros(n)
    for a,b in R:
        i=a-4
        while i>0 and a-i<24 and L[i]>-27: i-=1
        j=b+5
        while j<n-1 and j-b<32 and L[j]>-34: j+=1
        g[max(i,0):j]=1
    d=np.diff(np.r_[1,g.astype(int),1])                      # do not chop the tiny gaps inside a phrase
    for a,b in zip(np.flatnonzero(d==-1),np.flatnonzero(d==1)):
        if b-a<9: g[a:b]=1
    e=np.repeat(g,480); e=np.pad(e,(0,len(x)-len(e)),"edge"); k=1200; w=np.hanning(k); e=np.convolve(np.pad(e,k//2,"edge"),w/w.sum(),"same")[k//2:-(k//2)][:len(x)]; return e
def work(k):
    f,o,s=SRC[k]; x,_=sf.read(f); x=hp(x[o:],70); g=gate(x); y=psola(x,s); return k,y,g
def rms(x):
    y=x[:len(x)//960*960].reshape(-1,960); e=(y**2).mean(1); return np.sqrt(e[e>=np.quantile(e,.6)].mean())
def spec(x):
    y=x[:len(x)//4096*4096].reshape(-1,4096); e=(y**2).mean(1); y=y[e>np.quantile(e,.6)]*np.hanning(4096); return np.sqrt((np.abs(np.fft.rfft(y,axis=1))**2).mean(0))
if __name__=="__main__":
    X={};G={}
    for k,y,g in ProcessPoolExecutor(3).map(work,"ABC"): X[k]=y; G[k]=g
    for i,q in enumerate(SG):
        if not q[4]: continue
        v,a=q[4][:2]; d=q[4][2] if len(q[4])>2 else E[i+1]-E[i]
        for a0,b0 in KEEP:
            a1,b1=max(a0,st[i]),min(b0,st[i]+d)
            if b1>a1:
                p0,p1=int((a1-st[i]+a)*SR),int((b1-st[i]+a)*SR); r=720; w=np.ones(p1-p0+2*r); w[:r]=np.linspace(0,1,r); w[-r:]=np.linspace(1,0,r); G[v][p0-r:p1+r]=np.maximum(G[v][p0-r:p1+r],w)
    for v in X: # natural release: the room tail of a word fades over ~90 ms instead of stopping
        g=G[v][::48].copy(); c=np.exp(-1/45)
        for j in range(1,len(g)): g[j]=max(g[j],g[j-1]*c)
        X[v]=X[v]*np.interp(np.arange(len(X[v])),np.arange(len(g))*48,g)
    f=np.fft.rfftfreq(4096,1/SR); sm=lambda s:np.array([np.sqrt((s[(f>=a/1.2)&(f<=a*1.2+12)]**2).mean()) for a in np.maximum(f,30)]); b,c=sm(spec(X["B"][int(17*SR):int(50*SR)])),sm(spec(X["C"])); k=(f>300)&(f<3000); q=(b/b[k].mean())/(c/c[k].mean()); q=np.clip(q,.4,2.2); F=np.fft.rfft(X["C"]); X["C"]=np.fft.irfft(F*np.interp(np.fft.rfftfreq(len(X["C"]),1/SR),f,q),n=len(X["C"]))
    out=np.zeros(N+SR)
    for i,s in enumerate(SG):
        au=s[4]
        if not au: continue
        v,a=au[0],au[1]; d=au[2] if len(au)>2 else E[i+1]-E[i]; p=int(a*SR); n=int(d*SR); x=X[v][max(0,p-480):p+n+480].copy(); w=X[v][max(0,p-int(1.2*SR)):p+n+int(1.2*SR)]; w=w[np.abs(w)>1e-5]; x*=np.clip(.10/rms(w),.1,12)
        r=np.sin(np.linspace(0,np.pi/2,960))**2; x[:960]*=r; x[-960:]*=r[::-1]; q=int(st[i]*SR)-480; k=max(q,0); out[k:q+len(x)]+=x[k-q:]
    sf.write("vraw2.wav",out[:N].astype(np.float32),SR,subtype="FLOAT")
    # depth from warmth and body, not from squeezing: one slow gentle compressor, no saturation, no hard treble
    af="equalizer=f=125:t=q:w=0.9:g=4,equalizer=f=210:t=q:w=1.0:g=1.5,equalizer=f=420:t=q:w=1.1:g=-2,equalizer=f=2600:t=q:w=0.9:g=1.5,treble=g=2:f=8000:w=0.6,deesser=i=0.35:m=0.5:f=0.45,acompressor=threshold=-24dB:ratio=2:attack=18:release=220:knee=8,volume=5dB"
    subprocess.run(["ffmpeg","-v","error","-y","-i","vraw2.wav","-af",af,"-ar",str(SR),"-c:a","pcm_f32le","voice2.wav"]); y,_=sf.read("voice2.wav"); print(len(y)/SR,"peak",np.abs(y).max())
