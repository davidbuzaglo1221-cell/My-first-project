import json,subprocess,os,sys,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfiltfilt
SR=48000; v,_=sf.read("voice2.wav"); N=len(v); P=json.load(open("../v7/plan.json")); st=[x/30 for x in P["start"]]; t=np.arange(N)/SR
fl=lambda x,k,f,o=2:sosfiltfilt(butter(o,f,k,fs=SR,output="sos"),x,axis=0)
def ld(i):
    x,r=sf.read(f"st_{i}.wav"); x=x if x.ndim==1 else x.mean(1); x=resample_poly(x,SR//100,r//100) if r!=SR else x
    e=np.sqrt(np.convolve(x**2,np.ones(4800)/4800,"same")); a=np.argmax(e>.5*e.max()); b=len(e)-np.argmax(e[::-1]>.45*e.max()); x=x[a:b]; e=e[a:b]; return x/np.maximum(e,.2*e.max())*.1   # even level
def loop(x,n):   # equal power cross-faded loop
    c=min(len(x)//3,SR); w=np.sin(np.linspace(0,np.pi/2,c)); o=np.zeros(n+len(x)); p=0
    while p<n:
        y=x.copy(); y[-c:]*=w[::-1]; 
        if p: y[:c]*=w
        o[p:p+len(y)]+=y; p+=len(y)-c
    return o[:n]
def bend(x,n,s0,s1,c=1.6):   # real string note whose pitch is pulled up by hand: s0..s1 semitones
    s=s0+(s1-s0)*np.linspace(0,1,n)**c; ph=np.cumsum(2**(s/12)); y=loop(x,int(ph[-1])+8); return np.interp(ph,np.arange(len(y)),y)
strg=np.zeros((N,2)); 
def add(y,at,env,pan=0,db=0):
    y=y*env*10**(db/20); p=int(at*SR); y=y[:N-p]; strg[p:p+len(y),0]+=y*np.sqrt(.5-pan/2); strg[p:p+len(y),1]+=y*np.sqrt(.5+pan/2)
low,trL,trM,trH,vA,vE,vF=[ld(i) for i in (372822,372842,372845,372862,374600,374606,374609)]
def stretch(a,b,db,rise=5,tail=.05,c=2.0,hi=True):   # tension that tightens and is cut at b
    n=int((b-a)*SR); u=np.linspace(0,1,n); e=u**c; k=int(tail*SR); e[-k:]*=np.linspace(1,0,k)
    add(bend(trM,n,0,rise),a,e,-.35,db); add(bend(trM,n,.12,rise+.12),a+.013,e,.35,db)
    if hi: add(bend(vA,n,0,rise+2),a,e*u,.25,db-3); add(bend(vA,n,-.1,rise+1.9),a+.02,e*u,-.25,db-3)
# 2 a soft pull through every freeze, each one a little higher, so the silence never feels empty
for i,r0 in zip((11,14,17,20),(3,4,5,7)): stretch(st[i]+.05,st[i+1]+.10,-4,r0,.14,1.1)
# 3 the uneasy story: low bed, tightening until the light comes back
a,b=st[29]-.12,st[32]; n=int((b-a)*SR); u=np.linspace(0,1,n); e=np.minimum(1,u*(b-a)/2.5)*(.55+.45*u); e[-1500:]*=np.linspace(1,0,1500)
add(loop(low,n),a,e,0,0); add(loop(trL,n),a,e*(.3+.7*u),-.3,-4); add(bend(trM,n,0,1,3),a,e*u,.3,-3); stretch(b-4.2,b,1,7,.03,1.8)
S=fl(strg,"high",70); S=fl(S,"low",4500)
ir=np.random.default_rng(3).standard_normal((int(1.6*SR),2))*np.exp(-np.arange(int(1.6*SR))/SR*4.2)[:,None]; ir=fl(ir,"band",[200,5000]); M=2**int(np.ceil(np.log2(N+len(ir)))); wet=np.fft.irfft(np.fft.rfft(S,M,axis=0)*np.fft.rfft(ir,M,axis=0),n=M,axis=0)[:N]; wet*=S.std()/wet.std(); S=S*.85+wet*.4
# make room for his words: only the speech band of the strings steps back while he talks
env=np.sqrt(np.convolve(v**2,np.ones(2400)/2400,"same")); d=np.clip(env/.05,0,1); d=np.convolve(d,np.ones(7200)/7200,"same"); mid=fl(S,"band",[500,4500]); S=S-mid*(.60*d)[:,None]; S*=(1-.22*d)[:,None]
D="/home/user/My-first-project/reels/ad-01/sfx/"; fx=np.zeros((N,2))
def s(f,at,db,lo=90,hi=14000,cut=None,fade=.05):
    x=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",D+f+".wav","-ac","2","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float); x=fl(fl(x,"high",lo),"low",hi)
    pk=int(np.abs(x).max(1).argmax()); e=np.sqrt(np.convolve((x**2).mean(1),np.ones(480)/480,"same")); g=np.clip((e/e.max()-.02)/.04,0,1); g=np.convolve(g,np.ones(960)/960,"same"); x*=g[:,None]   # no hiss before or after the hit
    if cut: x=x[:pk+int(cut*SR)]
    k=int(fade*SR); x[-k:]*=np.linspace(1,0,k)[:,None]; x*=10**(db/20)/np.abs(x).max(); p=int(at*SR)-pk; q=max(0,p); x=x[q-p:][:N-q]; fx[q:q+len(x)]+=x
def hit(at,db,ln=.8):
    k=np.arange(int(ln*SR))/SR; y=np.sin(2*np.pi*(41*k+34*(1-np.exp(-k*10))/10))*np.exp(-k*5)*np.minimum(1,k*400)*10**(db/20); y[-2400:]*=np.linspace(1,0,2400); p=int(at*SR); y=y[:N-p]; fx[p:p+len(y)]+=y[:,None]
sys.path.insert(0,"../v7")
nt=json.load(open("nt.json")); REF,_=sf.read("../ref/r.wav")
CUT=dict(metal=(.03,1.635),click=(1.755,2.14),ding=(2.235,2.66),mouse=(2.73,2.90),typing=(4.345,5.47),gear=(5.505,6.235),shutter=(6.265,6.62),punch=(6.69,7.505),impact=(7.575,9.86))
def f(name,at,db,end=False,ln=None,skip=0,fade=.03,lo=30,hi=16000,w=1.):   # a sound from David's own reference; end=True: it finishes exactly at the given moment
    a,b=CUT[name]; x=REF[int(a*SR):int(b*SR)].copy(); x=fl(x,"high",lo); x=fl(x,"low",hi) if hi<16000 else x; m=x.mean(1,keepdims=True); x=m+(x-m)*w
    if ln: x=x[-int(ln*SR):] if end else x[int(skip*SR):int((skip+ln)*SR)]
    if end and ln: k=int(.25*SR); x[:k]*=np.linspace(0,1,k)[:,None]**1.5
    k=max(1,int(fade*SR)); x[-k:]*=np.linspace(1,0,k)[:,None]**1.5; x*=10**(db/20)/np.abs(x).max()
    if not end:   # the audible start of the sound lands on the frame
        o=int(np.argmax(np.abs(x).max(1)>.12*np.abs(x).max())); x=x[max(0,o-48):]
    p=int(at*SR)-(len(x) if end else 0); q=max(0,p); x=x[q-p:][:N-q]; fx[q:q+len(x)]+=x
# clean source sounds: the riser keeps only its ringing metal (no hiss), the impact keeps its hit and deep tail (no noise tail)
from scipy.signal import stft,istft
from scipy.ndimage import median_filter
def tonal(x):
    o=[]
    for c in x.T:
        F,T,Z=stft(c,SR,nperseg=4096,noverlap=3072); A=np.abs(Z); fl_=median_filter(A,size=(61,1)); g=np.clip((A/(fl_+1e-9)-2.2)/2.5,0,1); g=median_filter(g,size=(1,5)); g[F<130]=np.maximum(g[F<130],.5); o.append(istft(Z*np.maximum(g,.035),SR,nperseg=4096,noverlap=3072)[1][:len(c)])
    return np.pad(np.array(o).T,((0,max(0,len(x)-len(o[0]))),(0,0)))
def tailclean(x):
    n=np.arange(len(x))/SR; h=np.clip(1-(n-.035)/.16,0,1)[:,None]**2; l=fl(x,"low",420); return l+(x-l)*h
_f=REF.copy()
for nm_,fn in (("metal",tonal),("punch",tonal),("impact",tailclean)): a,b=[int(q*SR) for q in CUT[nm_]]; REF[a:b]=fn(REF[a:b])
# opening: metal tightens in the dark, tiny gap, light + impact
f("metal",1.09,-19,end=True,ln=1.05); f("impact",1.13,-10,ln=.5,fade=.3,hi=190); f("impact",1.52,-7,ln=1.5,fade=1.25)
f("impact",nt["7.86"],-13,ln=.9,fade=.75); f("ding",nt["10.2"]+1.36,-18,fade=.2)
# every photo: camera, alternating the two camera sounds he chose
for i,n in zip((11,14,17,20),("shutter","click","shutter","click")): f(n,st[i],-5.5 if i<20 else -10,fade=.06)
f("click",st[23],-6,fade=.06); f("impact",st[24]+.02,-14,ln=1.0,fade=.85)
f("punch",nt["22.58"]-.02,-13,end=True,ln=.7); f("impact",nt["22.58"],-13,ln=1.3,fade=1.05)
# twist: the story tightens, everything stops, light returns
f("metal",st[32]-.05,-20,end=True,ln=1.5); f("impact",st[32],-13,ln=1.8,fade=1.5)
f("punch",nt["43.88"]-.03,-18,end=True,ln=.75); f("impact",nt["43.88"],-14,ln=1.2,fade=1.0)
# the full-screen work: one click for the face lines, one per result
f("shutter",45.70,-11,fade=.06); f("ding",46.30,-23,fade=.25)
for a_,n_ in ((52.80,"click"),(53.34,"shutter"),(53.76,"click")): f(n_,a_,-12,ln=.30,fade=.08)
# address under his hand, then the closing card
f("ding",st[41]+1.5,-14,fade=.25); f("punch",st[42]+.42,-16,end=True,ln=.7); f("impact",st[42]+.45,-8,ln=2.25,fade=2.0)
d2=np.clip(env/.06,0,1); d2=np.convolve(d2,np.ones(2880)/2880,"same"); lo_=fl(fx,'low',170); fx=lo_*(1-.40*d2)[:,None]+(fx-lo_)*(1-.80*d2)[:,None]   # his words always stay in front
S=tonal(S)[:N]; S*=10**(float(sys.argv[1])/20)/np.abs(S).max(); 
S*=10**(np.interp(t,[st[29]-.4,st[29]-.2,35.4,st[32]-.03,st[32]+.07,st[32]+.6,st[32]+1.5],[3,-11,-10,-6,-6,-6,3])/20)[:,None]
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); w=lambda x,a,b:r(x[int(a*SR):int(b*SR)])
print("voice",r(v),"strings in story",w(S,30,38),"voice in story",w(v,30,38),"freeze",w(S,21,21.9),"fx",r(fx))
m=v[:,None]+S+fx; sf.write("m.wav",m.astype(np.float32),SR,subtype="FLOAT"); sf.write("fx.wav",fx.astype(np.float32),SR,subtype="FLOAT"); sf.write("strings.wav",S.astype(np.float32),SR,subtype="FLOAT")
def lufs(f,af="anull"):
    o=subprocess.run(["ffmpeg","-hide_banner","-i",f,"-af",af+",ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr; import re; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",o)[-1]),float(re.findall(r"Peak:\s+(-?[\d.]+)",o)[-1])
g=-13.5-lufs("m.wav")[0]
for _ in range(4):
    af=f"volume={g}dB,aresample=192000,alimiter=limit=0.84:attack=5:release=160:level=0,aresample=48000"; q=lufs("m.wav",af); g+=-13.5-q[0]
subprocess.run(["ffmpeg","-v","error","-y","-i","m.wav","-af",af,"-ar","48000","-c:a","pcm_s24le","mix5.wav"]); print("gain",g,lufs("mix5.wav"))
