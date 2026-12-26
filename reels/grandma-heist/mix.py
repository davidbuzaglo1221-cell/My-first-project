# sound mix: voices, recorded effects, music. python mix.py -> audio/mix.wav
import numpy as np,soundfile as sf,librosa,subprocess,json,os
SR=48000;D=38.8
AU=os.environ.get("AU","/tmp/claude-0/s/859457835183/scratchpad/au/")
def L(f,a=0,b=None):
    y,_=librosa.load(f,sr=SR,mono=True,offset=a,duration=None if b is None else b-a);return y/(np.abs(y).max()+1e-9)
N=int(D*SR);vo=np.zeros(N);fx=np.zeros(N);mu=np.zeros(N)
def put(t,y,g,fi=.005,fo=.03,b=fx):
    y=y.copy();n=len(y);k=int(fi*SR);m=int(fo*SR);y[:k]*=np.linspace(0,1,k);y[-m:]*=np.linspace(1,0,m);i=int(t*SR);e=min(N,i+n);b[i:e]+=g*y[:e-i]
VO=json.load(open("timeline.json"))["vo"]
for i,t in enumerate(VO,1):
    y=L(f"audio/vo/{i:02d}.wav");y=y/np.sqrt((y[np.abs(y)>.03]**2).mean())*.12
    put(t,y,1,b=vo)
s=lambda i:f"{AU}{i}.wav"
roll=np.tile(L(s(105053)),3)
put(0,roll[:int(2.35*SR)],.10,fo=.1);put(0,L(s(343920)),.10);put(1.1,L(s(343920)),.08)          # wheels, panting
put(2.2,L(s(361564)),.16);put(4.75,L(s(280205),0,.7),.22);put(4.9,L("../ad-01/sfx/whoosh_269325.wav"),.18)   # doorbell, snatch
put(6.3,L(s(105064)),.25);put(6.5,roll[:int(1.55*SR)],.16,fi=.3)                                # push-off
put(7.95,L("../ad-01/sfx/whoosh_389690.wav"),.22);put(8.0,L(s(273402),2,4.9),.14);put(8.0,L(s(422342)),.07)  # hat, running
put(10.9,L(s(79015),0,1.1),.12)                                                                  # stops at the light
put(15.15,L(s(350963),0,1.6),.22);put(15.3,L(s(422342)),.10)                                     # door
put(17.35,L(s(431774)),.24);put(18.0,L(s(280205),1,2.6),.08,fi=.2,fo=.4)                        # record stop, cape
bell=L(s(148849));put(23.35,bell[:int(.16*SR)],.18,fo=.05);put(23.52,bell,.24,fo=.6)              # the round begins
for t in (24.35,25.65,26.9): put(t,L("../ad-01/sfx/tap_194648.wav"),.10)
put(27.75,L(s(184411),.5,3.2),.055,fi=.1,fo=.3)
for t in (27.72,28.5,29.3): put(t,L("../ad-01/sfx/camera_270875.wav"),.10)
put(33.2,L("../ad-01/sfx/thump_114182.wav"),.30)
m=L(AU+"m50975.mp3",0,60);B=60/136
def seg(t0,t1,src,g,fi=.004,fo=.03): put(t0,m[int(src*SR):int((src+t1-t0)*SR)],g,fi,fo,mu)
off=json.load(open("timeline.json")).get("music",0.07)
seg(0,10.95,off,.155);seg(11.35,17.38,off+11.35,.135,fo=.01);seg(23.52,D,off+B*48,.155,fi=.004,fo=1.6)
env=np.convolve(np.abs(vo),np.ones(int(.12*SR))/int(.12*SR),"same");duck=1-.62*np.clip(env/.03,0,1);k=int(.15*SR);duck=np.convolve(duck,np.ones(k)/k,"same")
x=vo+fx*.9+mu*duck*1.0
sf.write("audio/raw.wav",x/max(1,np.abs(x).max()/.98),SR)
subprocess.run('ffmpeg -v error -y -i audio/raw.wav -af "acompressor=threshold=-18dB:ratio=2:attack=8:release=140,loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 audio/mix.wav',shell=True,check=True)
for n,b in dict(vo=vo,fx=fx,mu=mu*duck).items(): print(n,round(20*np.log10(np.sqrt((b[np.abs(b)>.002]**2).mean())),1))
