import sys,numpy as np,soundfile as sf,subprocess,re
sys.path.insert(0,"../v7"); src=open("../v7/short.py").read(); CUT=eval(re.search(r"^CUT=(.*)$",src,re.M).group(1)); SR=48000
v,_=sf.read("voice2.wav"); f,_=sf.read("fx6.wav"); n=sum(b-a for a,b,_ in CUT); N=n*1600; V=np.zeros(N+SR); X=np.zeros((N+3*SR,2)); at=[]; p=0
def edge(x,a=240,b=240): x=x.copy(); w=np.ones(len(x)); w[:a]=np.linspace(0,1,a); w[-b:]=np.linspace(1,0,b); return x*(w if x.ndim==1 else w[:,None])
for i,(a,b,c) in enumerate(CUT):
    if c:
        t0,t1=a/30,b/30; 
        if i==len(CUT)-1: t1=min(t1,58.0)
        x=edge(v[int(t0*SR):int(t1*SR)]); V[p*1600:p*1600+len(x)]+=x
    at.append((a/30,b/30,p/30)); p+=b-a
def m(t): # finished time of a moment in the long video
    for a,b,q in at:
        if a<=t<b: return q+t-a
def fx(t0,t1,fade=.03,to=None):
    x=edge(f[int(t0*SR):int(t1*SR)],48,int(fade*SR)); q=int((m(t0) if to is None else to)*SR); X[q:q+len(x)]+=x[:len(X)-q]
fx(39.5,41.3,.1); fx(45.68,46.0); fx(46.28,46.5); fx(48.88,50.1,.1); fx(57.04,57.4); fx(58.36,60.62,.1)
for (a,b),k in zip(((52.80,53.32),(53.335,53.7),(53.755,54.05)),(3,4,5)): fx(a,b,.03,at[k][2])
# the title at the start lands on the same soft deep hit used in the long video
fx(39.5,41.0,.4,.36); X[:int(2.2*SR)]*=1
y=V[:N,None]+X[:N]; y[-2400:]*=np.linspace(1,0,2400)[:,None]; sf.write("s_m.wav",y.astype(np.float32),SR,subtype="FLOAT")
def lufs(f,af="anull"):
    o=subprocess.run(["ffmpeg","-hide_banner","-i",f,"-af",af+",ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",o)[-1]),float(re.findall(r"Peak:\s+(-?[\d.]+)",o)[-1])
g=-13.5-lufs("s_m.wav")[0]
for _ in range(4): af=f"volume={g}dB,aresample=192000,alimiter=limit=0.84:attack=5:release=160:level=0,aresample=48000"; g+=-13.5-lufs("s_m.wav",af)[0]
subprocess.run(["ffmpeg","-v","error","-y","-i","s_m.wav","-af",af,"-ar","48000","-c:a","pcm_s24le","s_mix.wav"]); print(n/30,lufs("s_mix.wav"))
