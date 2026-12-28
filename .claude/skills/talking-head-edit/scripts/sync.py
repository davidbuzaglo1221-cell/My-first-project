# Lip sync per segment: final audio (f.wav) against each camera's own sound. Every confident value (r>0.8) must sit near 0 ms.
import json,glob,subprocess,numpy as np,soundfile as sf
from scipy.signal import resample_poly
P=json.load(open("../v7/plan.json")); SR=8000; st=[x/30 for x in P["start"]]+[len(P["T"])/30]
def ld(f): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32)
S={k:ld(n) for k,n in dict(A="takeA.mp4",B="takeB.mp4",C="takeC.mp4").items()}; F=ld("f.wav")
ev=lambda x:np.log(np.sqrt(np.convolve(x**2,np.ones(160)/160,"same"))[::8]+1e-4*np.abs(x).max())
for i,s in enumerate(P["S"]):
    if not s[4] or s[0]=="E" and 0: continue
    v,a=s[4][:2]; d=s[4][2] if len(s[4])>2 else st[i+1]-st[i]; q=int(d*SR)
    if q<SR*.6: continue
    x=ev(S[v][int(a*SR):int(a*SR)+q]); best=[]
    for l in range(-120,121): 
        p=int((st[i]+l/1000)*SR); 
        if p<0: continue
        y=ev(F[p:p+q]); m=min(len(x),len(y)); best.append((np.corrcoef(x[:m],y[:m])[0,1],l))
    c,l=max(best); print(f"{i}:{l:+d}ms({c:.2f})",end=" ")
print()
