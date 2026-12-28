"""One command, every technical check, on the FINISHED file. Usage: full_check.py video.mp4 words.txt outdir [asr_python]
words.txt = every word that must be heard. Exit 1 if anything fails. Eyes still have to go over the sheets it writes.
CLICKS_OK="11.14" (seconds) lists clicks put there on purpose; MOVES_OK="15.1-16.4" lists time ranges that move on purpose (photo zoom, hand-held selfie).
ASR_MODEL = the line that loads the speech model as m."""
import sys,subprocess as sp,json,re,os,numpy as np,cv2,difflib
from concurrent.futures import ThreadPoolExecutor as TP
V,W,O=sys.argv[1:4]; ASR=sys.argv[4] if len(sys.argv)>4 else sys.executable; GH=float(os.environ.get("GHOST","15")); MOVES=[tuple(map(float,q.split("-"))) for q in os.environ.get("MOVES_OK","").split()]; OKC=[float(t) for t in os.environ.get("CLICKS_OK","").split()]; os.makedirs(O,exist_ok=True); bad=[]
def say(ok,name,info):
    print(("OK   " if ok else "FAIL ")+name+": "+str(info),flush=True)
    if not ok: bad.append(name)
def fmt():
    j=json.loads(sp.run(["ffprobe","-v","error","-show_streams","-show_format","-of","json",V],capture_output=True,text=True).stdout)
    v=[s for s in j["streams"] if s["codec_type"]=="video"][0]; a=[s for s in j["streams"] if s["codec_type"]=="audio"]
    d=abs(float(v["duration"])-float(a[0]["duration"])) if a else 9
    say((v["width"],v["height"],v["codec_name"],v["pix_fmt"],v["r_frame_rate"])==(1080,1920,"h264","yuv420p","30/1") and d<.1,"format",(v["width"],v["height"],v["codec_name"],v["r_frame_rate"],"picture/sound length differ %.2fs"%d))
def loud():
    o=sp.run(["ffmpeg","-hide_banner","-i",V,"-vn","-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr
    I=float(re.findall(r"I:\s+(-?[\d.]+) LUFS",o)[-1]); P=float(re.findall(r"Peak:\s+(-?[\d.]+)",o)[-1]); say(-15<=I<=-12.5 and P<=-1,"loudness",f"{I} LUFS, peak {P} dBFS")
    x=np.frombuffer(sp.run(["ffmpeg","-v","error","-i",V,"-vn","-ac","1","-ar","48000","-f","f32le","-"],capture_output=True).stdout,np.float32)
    e=np.sqrt((x[:len(x)//4800*4800].reshape(-1,4800)**2).mean(1)); q=e<1e-3; run=best=0; at=0
    for i,z in enumerate(q):
        run=run+1 if z else 0
        if run>best: best,at=run,(i-run+1)/10
    say(best<=8,"dead sound","longest %.1fs at %.1fs"%(best/10,at))
    c=np.abs(np.diff(x,2)); m=np.convolve(c,np.ones(2400)/2400,"same"); k=np.flatnonzero((c>.35)&(c>40*m)); k=[i for i in k if not any(abs(i/48000-t)<.12 for t in OKC)]; say(len(k)==0,"digital clicks",sorted({round(float(i/48000),2) for i in k}))
def pic():
    c=cv2.VideoCapture(V); G=[]; T=[]; Z=[]
    while 1:
        ok,im=c.read()
        if not ok: break
        if len(G)%10==0:
            t=cv2.resize(im,(180,320),interpolation=cv2.INTER_AREA); t[256:257]=(0,0,255); t[136:256,156:157]=(0,0,255); t[33:34]=(0,0,255); T.append(t)
        g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); Z.append(g[700:940,900:1000].copy()); G.append(cv2.resize(g,(270,480),interpolation=cv2.INTER_AREA))
    G=np.array(G); n=len(G); f=G.astype(np.float32); d=np.array([0]+[np.abs(f[i]-f[i-1]).mean() for i in range(1,n)]); lum=f.mean((1,2))
    say(lum.min()>6,"black frames",[round(i/30,2) for i in np.flatnonzero(lum<=6)][:8])
    odd=[round(i/30,2) for i in range(1,n-1) if min(d[i],d[i+1])>6 and np.abs(f[i+1]-f[i-1]).mean()<.35*min(d[i],d[i+1])]; say(not odd,"single wrong frame",odd)
    gh=[]
    for i in range(1,n-1):   # a frame between two pictures must be a mix of those two, nothing else
        if min(d[i],d[i+1])<5: continue
        A=np.stack([f[i-1].ravel(),f[i+1].ravel(),np.ones(f[i].size,np.float32)],1)[::3]; y=f[i].ravel()[::3]; q=np.linalg.lstsq(A,y,rcond=None)[0]; e=np.abs(A@q-y).mean()
        if e>GH: gh.append((round(i/30,2),round(float(e),1)))
    say(not gh,"foreign picture flashing inside a cut",gh)
    cuts=[i for i in range(1,n) if d[i]>9 and d[i]>4*np.median(d[max(0,i-6):i+7])]; say(True,"hard cuts at",[round(i/30,2) for i in cuts])
    # background: strip at the right edge, above the hands. Judged on the typical (median) movement so crossing hands do not count.
    w=cv2.createHanningWindow((100,240),cv2.CV_32F); b=[0]+cuts+[n]; mv={}
    for s,e in zip(b,b[1:]):
        if e-s<8: continue
        J=range(s+4,e-3); r=[np.hypot(*cv2.phaseCorrelate(Z[i-1].astype(np.float32),Z[i].astype(np.float32),w)[0]) for i in J]
        W_=[(float(np.median(r[k:k+15])),J[k]/30) for k in range(0,max(1,len(r)-14),5)] if r else []
        W_=[x for x in W_ if not any(a<=x[1]<=b for a,b in MOVES)]
        if W_: mv[round(s/30,1)]=tuple(round(x,2) for x in max(W_))
    say(all(x[0]<.25 for x in mv.values()),"background still (shot start: worst half second px/frame, at)",mv)
    while len(T)%14: T.append(T[0]*0)
    for k in range(0,len(T),42): cv2.imwrite(f"{O}/look_{k//42}.png",np.vstack([np.hstack(T[j:j+14]) for j in range(k,min(k+42,len(T)),14)]))
    R=[np.hstack([cv2.resize(G[min(max(i+k,0),n-1)],(135,240)) for k in range(-4,4)]) for i in cuts]
    if R: cv2.imwrite(f"{O}/cuts.png",np.vstack(R))
HEAR='''
import sys,glob,os,wave,numpy as np
from faster_whisper import WhisperModel
exec(sys.argv[3])
w=wave.open(sys.argv[1]); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768; z=np.zeros(6000,np.float32); N=len(x)
for a,b in ((0,N),(0,N//2+16000),(N//2-16000,N)):
    s,_=m.transcribe(np.concatenate([z,x[a:b],z]),language="he",beam_size=5,condition_on_previous_text=False); print(" ".join(q.text for q in s),flush=True)
'''
snd=lambda s:s.translate(str.maketrans("עטכךםןץףסח","אתקקמנצפשק")).replace("י","").replace("ו","") or s
def words():
    sp.run(["ffmpeg","-v","error","-y","-i",V,"-ac","1","-ar","16000",f"{O}/a.wav"]); open(f"{O}/hear.py","w").write(HEAR)
    r=sp.run([ASR,f"{O}/hear.py",f"{O}/a.wav","-",os.environ["ASR_MODEL"]],capture_output=True,text=True,env={**os.environ,"HF_HUB_OFFLINE":"1"})
    if r.returncode: return say(False,"words heard",r.stderr[-300:])
    n=lambda s:re.sub(r"[^\u05d0-\u05ea0-9 ]"," ",s).split(); H=[n(l) for l in r.stdout.splitlines()]; E=n(open(W).read()); got=[False]*len(E)
    for h in H:
        for a,i1,i2,j1,j2 in difflib.SequenceMatcher(None,E,h,autojunk=False).get_opcodes():
            if a=="equal": got[i1:i2]=[True]*(i2-i1)
            elif a=="replace":   # spelling variants of the same sound count as heard
                for i in range(i1,i2): got[i]=got[i] or any(difflib.SequenceMatcher(None,snd(E[i]),snd(q)).ratio()>=.66 for q in h[j1:j2])
    miss=[(E[i-1] if i else "")+" ["+E[i]+"]" for i in range(len(E)) if not got[i]]; say(not miss,f"words heard {sum(got)}/{len(E)}",miss or "all"); print("     heard: "+r.stdout.splitlines()[0])
with TP(4) as p: [x.result() for x in [p.submit(g) for g in (fmt,loud,pic,words) if g.__name__ in os.environ.get("ONLY","fmt loud pic words").split()]]
print("\nRESULT:","PASS" if not bad else "FAIL -> "+", ".join(bad)); sys.exit(bool(bad))
