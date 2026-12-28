import json,subprocess,os,sys,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfiltfilt
SR=48000; v,_=sf.read("voice.wav"); N=len(v); P=json.load(open("../v7/plan.json")); st=[x/30 for x in P["start"]]; t=np.arange(N)/SR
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
# 1 opening: the room is dark, the string tightens, light on
stretch(.0,1.12,2,7,c=1.4)
# 2 a short pull inside every freeze
for i,r in zip((11,14,17,20),(3,4,5,7)): stretch(st[i]+.12,st[i+1]+.02,-5,r,.10,1.3)
# 3 the uneasy story: low bed, tightening until the light comes back
a,b=28.45,st[32]; n=int((b-a)*SR); u=np.linspace(0,1,n); e=np.minimum(1,u*(b-a)/2.5)*(.55+.45*u); e[-1500:]*=np.linspace(1,0,1500)
add(loop(low,n),a,e,0,0); add(loop(trL,n),a,e*(.3+.7*u),-.3,-4); add(bend(trM,n,0,1,3),a,e*u,.3,-3); stretch(b-4.2,b,1,7,.03,1.8)
# 4 last pull before the big line and before the address
stretch(47.0,st[37]+.02,-5,5,.08,1.5); stretch(st[41]-.95,st[41]+.7,-6,5,.2,1.4)
S=fl(strg,"high",70); S=fl(S,"low",7000)
ir=np.random.default_rng(3).standard_normal((int(1.6*SR),2))*np.exp(-np.arange(int(1.6*SR))/SR*4.2)[:,None]; ir=fl(ir,"band",[200,5000]); M=2**int(np.ceil(np.log2(N+len(ir)))); wet=np.fft.irfft(np.fft.rfft(S,M,axis=0)*np.fft.rfft(ir,M,axis=0),n=M,axis=0)[:N]; wet*=S.std()/wet.std(); S=S*.85+wet*.4
# make room for his words: only the speech band of the strings steps back while he talks
env=np.sqrt(np.convolve(v**2,np.ones(2400)/2400,"same")); d=np.clip(env/.05,0,1); d=np.convolve(d,np.ones(7200)/7200,"same"); mid=fl(S,"band",[500,4500]); S=S-mid*(.60*d)[:,None]; S*=(1-.22*d)[:,None]
D="reels/ad-01/sfx/"; fx=np.zeros((N,2))
def s(f,at,db,lo=90,hi=14000,cut=None,fade=.05):
    x=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",D+f+".wav","-ac","2","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float); x=fl(fl(x,"high",lo),"low",hi)
    pk=int(np.abs(x).max(1).argmax()); e=np.sqrt(np.convolve((x**2).mean(1),np.ones(480)/480,"same")); g=np.clip((e/e.max()-.02)/.04,0,1); g=np.convolve(g,np.ones(960)/960,"same"); x*=g[:,None]   # no hiss before or after the hit
    if cut: x=x[:pk+int(cut*SR)]
    k=int(fade*SR); x[-k:]*=np.linspace(1,0,k)[:,None]; x*=10**(db/20)/np.abs(x).max(); p=int(at*SR)-pk; q=max(0,p); x=x[q-p:][:N-q]; fx[q:q+len(x)]+=x
def hit(at,db,ln=.8):
    k=np.arange(int(ln*SR))/SR; y=np.sin(2*np.pi*(41*k+34*(1-np.exp(-k*10))/10))*np.exp(-k*5)*np.minimum(1,k*400)*10**(db/20); y[-2400:]*=np.linspace(1,0,2400); p=int(at*SR); y=y[:N-p]; fx[p:p+len(y)]+=y[:,None]
sys.path.insert(0,"../v7")
nt=json.load(open("nt.json"))
s("tap_194650",1.11,-11); s("thump_114182",1.13,-12,40,4000,.6); hit(1.13,-9)
hit(nt["7.86"],-13); hit(nt["10.2"],-13)
for i,c in zip((11,14,17,20),("camera_270872","camera_270875","camera_270877","camera_270872")): s(c,st[i]+.02,-9,cut=.5)
s("camera_270875",st[23]+.02,-11,cut=.5); s("whoosh_77937",st[23]+.75,-19,150,9000)
hit(nt["22.58"],-8); s("thump_114182",nt["22.58"],-14,40,4000,.6)
s("tap_194650",st[32],-12); hit(st[32],-8); hit(nt["43.88"],-9); s("thump_114182",nt["43.88"],-15,40,4000,.6)
s("whoosh_77936",st[41]+.71,-20,150,9000); hit(st[42]+.45,-14)
S*=10**(float(sys.argv[1])/20)/np.abs(S).max(); 
S*=10**(np.interp(t,[28.2,28.4,35,39.0,39.1,39.6,40.5],[4,-8,-7,-3,-3,-3,4])/20)[:,None]
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); w=lambda x,a,b:r(x[int(a*SR):int(b*SR)])
print("voice",r(v),"strings in story",w(S,30,38),"voice in story",w(v,30,38),"freeze",w(S,21,21.9),"fx",r(fx))
m=v[:,None]+S+fx; sf.write("m.wav",m.astype(np.float32),SR,subtype="FLOAT"); sf.write("strings.wav",S.astype(np.float32),SR,subtype="FLOAT")
def lufs(f,af="anull"):
    o=subprocess.run(["ffmpeg","-hide_banner","-i",f,"-af",af+",ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr; import re; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",o)[-1]),float(re.findall(r"Peak:\s+(-?[\d.]+)",o)[-1])
g=-14-lufs("m.wav")[0]
for _ in range(4):
    af=f"volume={g}dB,aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=0,aresample=48000"; q=lufs("m.wav",af); g+=-14-q[0]
subprocess.run(["ffmpeg","-v","error","-y","-i","m.wav","-af",af,"-ar","48000","-c:a","pcm_s24le","mix.wav"]); print("gain",g,lufs("mix.wav"))
