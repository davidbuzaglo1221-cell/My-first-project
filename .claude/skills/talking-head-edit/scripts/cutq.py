# Finds words clipped by a cut: OUT!/IN! = speech energy right outside the audio piece.
import json,glob,subprocess,numpy as np
P=json.load(open("../v7/plan.json")); SR=16000; st=[x/30 for x in P["start"]]+[len(P["T"])/30]
def ld(f): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32)
S=dict(A=ld("A.wav"),B=ld("B.wav"),C=ld("Csep.wav")); R={k:np.sqrt(np.convolve(x**2,np.ones(320)/320,"same")) for k,x in S.items()}
print("level (dB below speech) at 40ms steps around IN and OUT of each audio piece")
for i,s in enumerate(P["S"]):
    if not s[4]: continue
    v,a=s[4][:2]; d=s[4][2] if len(s[4])>2 else st[i+1]-st[i]; nx=P["S"][i+1][4] if i+1<len(P["S"]) else None
    ref=np.percentile(R[v],92); g=lambda t:int(round(20*np.log10(R[v][min(int(max(t,0)*SR),len(R[v])-1)]/ref+1e-4)))
    cont=bool(nx and nx[0]==v and abs(nx[1]-(a+d))<.02)
    o=[g(a+d+k*.04) for k in range(-3,6)]; n=[g(a+k*.04) for k in range(-5,3)]; bad=("" if cont else " OUT!" if max(o[3:7])>-22 else "")+(" IN!" if max(n[3:5])>-22 else "")
    print(i,v,round(a,2),round(a+d,2),"in",n,"out",o,"cont" if cont else "",bad)
