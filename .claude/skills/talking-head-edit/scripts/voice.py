import json,subprocess,numpy as np,soundfile as sf,parselmouth
from parselmouth.praat import call
from concurrent.futures import ProcessPoolExecutor
SR=48000; P=json.load(open("../v7/plan.json")); SG=P["S"]; st=[x/30 for x in P["start"]]; NF=len(P["T"]); L=(NF+42)/30; N=int(L*SR); E=st+[NF/30]
def deep(k):
    f=dict(A="d/A_g.wav",B="d/B_g.wav",C="d/Csep.wav")[k]; r=dict(A=(7.1,51),B=(2.,56),C=(.4,10.3))[k]; s=parselmouth.Sound(f); return k,call(s,"Change gender",65,260,.93,103.0,1.0,1.0).values[0]
def rms(x):
    y=x[:len(x)//960*960].reshape(-1,960); e=(y**2).mean(1); return np.sqrt(e[e>=np.quantile(e,.6)].mean())
def spec(x):
    y=x[:len(x)//4096*4096].reshape(-1,4096); e=(y**2).mean(1); y=y[e>np.quantile(e,.6)]*np.hanning(4096); return np.sqrt((np.abs(np.fft.rfft(y,axis=1))**2).mean(0))
if __name__=="__main__":
    X=dict(ProcessPoolExecutor(3).map(deep,"ABC")); f=np.fft.rfftfreq(4096,1/SR)
    # clip C comes from another microphone position: bring its tone to the same place as B
    sm=lambda s:np.array([np.sqrt((s[(f>=a/1.2)&(f<=a*1.2+12)]**2).mean()) for a in np.maximum(f,30)]); b,c=sm(spec(X["B"][int(17*SR):int(50*SR)])),sm(spec(X["C"])); k=(f>300)&(f<3000); g=(b/b[k].mean())/(c/c[k].mean()); g=np.clip(g,.35,2.8); F=np.fft.rfft(X["C"]); X["C"]=np.fft.irfft(F*np.interp(np.fft.rfftfreq(len(X["C"]),1/SR),f,g),n=len(X["C"]))
    out=np.zeros(N+SR)
    for i,s in enumerate(SG):
        au=s[4]
        if not au: continue
        v,a=au[0],au[1]; d=au[2] if len(au)>2 else E[i+1]-E[i]; p=int(a*SR); n=int(d*SR); x=X[v][max(0,p-480):p+n+480].copy(); x*=np.clip(.10/rms(X[v][max(0,p-int(1.2*SR)):p+n+int(1.2*SR)]),.1,12)
        r=np.sin(np.linspace(0,np.pi/2,960))**2; x[:960]*=r; x[-960:]*=r[::-1]; q=int(st[i]*SR)-480; k=max(q,0); out[k:q+len(x)]+=x[k-q:]
    sf.write("vraw.wav",out[:N].astype(np.float32),SR,subtype="FLOAT")
    af="highpass=f=58:p=2,equalizer=f=105:t=q:w=0.8:g=3.5,equalizer=f=300:t=q:w=1.2:g=-3,equalizer=f=900:t=q:w=1.2:g=-1.5,equalizer=f=3200:t=q:w=0.9:g=3.5,treble=g=5:f=6500:w=0.6,deesser=i=0.5:m=0.5:f=0.45,acompressor=threshold=-24dB:ratio=2.5:attack=10:release=150:knee=6,acompressor=threshold=-14dB:ratio=3:attack=2:release=60,volume=6dB"
    subprocess.run(["ffmpeg","-v","error","-y","-i","vraw.wav","-af",af,"-ar",str(SR),"-c:a","pcm_f32le","voice.wav"]); y,_=sf.read("voice.wav"); print(len(y)/SR,L,"peak",np.abs(y).max())
