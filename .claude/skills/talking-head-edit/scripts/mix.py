import numpy as np,subprocess,wave,json
SR=48000; X="/home/user/My-first-project/reels/ad-01/sfx/"; P=json.load(open("plan.json")); st=[x/30 for x in P["start"]]; T=(len(P["T"])+42)/30; N=int(T*SR)
def ld(f,extra="anull"): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-af",extra,"-ac","2","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
vo=ld("vo.wav"); vo=np.pad(vo,((0,max(0,N-len(vo))),(0,0)))[:N]
m=ld("mus/50992.mp3"); mono=m[:SR*60].mean(1); h=256; e=np.array([np.sum(mono[i:i+1024]**2) for i in range(0,len(mono)-1024,h)]); o=np.maximum(np.diff(np.log1p(e*50)),0)
best=max(((o[(np.round((ph+np.arange(100)*60/b)*SR/h)).astype(int)].sum(),b,ph) for b in np.arange(107,114,.1) for ph in np.arange(0,.56,.01))); _,bpm,ph=best; print("bpm",bpm,"phase",ph)
bar=240/bpm; off=ph+bar*4-1.10; m=m[int(off*SR):]; m=m[:N]; m=np.pad(m,((0,N-len(m)),(0,0)))
lp=m.copy(); 
def low(x,fc):
    F=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(F/(1+(f/fc)**4)[:,None],n=len(x),axis=0).astype(np.float32)
lo=low(m,420); t=np.arange(N)/SR
story=(st[29],st[32]); op=np.interp(t,[0,1.08,1.12,story[0]-.3,story[0]+.4,story[1]-.05,story[1]+.05,T],[0,0,1,1,0.12,.12,1,1]); mus=m*op[:,None]+lo*(1-op)[:,None]*1.1
g=np.interp(t,[0,.05,story[0],story[0]+.5,story[1]-.02,story[1]+.05,st[42],T-1.2,T],[.5,.8,1,.7,.7,1.1,1,1.35,0])
env=np.sqrt(np.convolve((vo.mean(1)**2),np.ones(4800)/4800,"same")); duck=1-.55*np.clip(env/.06,0,1); duck=np.convolve(duck,np.ones(7200)/7200,"same")
mus*=(.40*10**(-20/20)/np.sqrt((m**2).mean())*2.2*g*duck)[:,None]
fx=np.zeros((N,2),np.float32)
def s(f,at,db,extra="anull",peak=True,cut=None):
    x=ld(X+f+".wav",extra); x=x/np.abs(x).max()*10**(db/20)
    if cut: x=x[:int(cut*SR)]; x[-2400:]*=np.linspace(1,0,2400)[:,None]
    p=int((at*SR)-(np.abs(x).max(1).argmax() if peak else 0)); q=max(0,p); x=x[q-p:][:N-q]; fx[q:q+len(x)]+=x
c=lambda src,i:st[i]+src-P["S"][i][1]
s("tap_194650",1.10,-9); s("thump_114182",1.12,-7); s("whoosh_389690",1.75,-11); s("thump_114184",2.45,-14)
s("typing_250390",10.95+.0,-13,peak=False,cut=.75)
for i,cam in zip((11,14,17,20),("camera_270872","camera_270875","camera_270877","camera_270872")):
    s("whoosh_269315",st[i]-.04,-14); s(cam,st[i]+.03,-5); s("tap_194648",st[i]+.13,-15); s("whoosh_269316",st[i+1]+.02,-17)
s("whoosh_269327",st[23]+.05,-13); s("camera_270875",st[23]+.07,-9); s("whoosh_77937",st[23]+.72,-8); s("thump_114182",st[24]+.02,-12)
s("whoosh_269329",st[27],-13); s("thump_114182",st[27]+.49,-6)
s("wind_371719",st[29]-.2,-25,"lowpass=f=700",peak=False,cut=10.4); s("whoosh_269325",st[30]-.05,-13); s("tap_194650",c(23.45,30),-17)
s("tap_194650",st[32]+.0,-8); s("thump_114182",st[32]+.02,-7); s("whoosh_389690",st[32]+.12,-14)
s("zip_63518",c(49.2,35)+.15,-15); s("thump_114182",c(54.41,37),-8); s("whoosh_269313",st[38],-13)
s("whoosh_77936",c(8.45,41),-9); 
for k in range(11): s("tap_194648",c(7.95,41)+k*.12,-24-k%3,"asetrate=48000*1.8,aresample=48000,highpass=f=1500")
s("thump_114184",st[42]+.55,-13)


mix=vo*1.0+mus+fx; w=wave.open("mix_raw.wav","wb"); w.setparams((2,2,SR,0,"NONE","")); w.writeframes((np.clip(mix*.7,-1,1)*32767).astype(np.int16).tobytes())
r=lambda x:20*np.log10(np.sqrt((x**2).mean())); print("vo",r(vo),"mus",r(mus),"fx",r(fx))
