import sys,os,subprocess,numpy as np
S="/home/user/My-first-project/.claude/skills/";sys.path[:0]=[S+"global-voice-intelligence/scripts",S+"hebrew-nikud-voice/scripts"]
import voice as g,nikud_voice as n,soundfile as sf,parselmouth
from parselmouth.praat import call
who=dict(grandma=("sara",.92,-2.6),son=("jonathan",1.12,1.0),david=("david",.98,0))
tgt=dict(grandma=165,son=150,david=115)   # median pitch in Hz after shifting
cast=["son","son","grandma","son","grandma","son","grandma","grandma","david","grandma","david","grandma"]
os.makedirs("audio/vo",exist_ok=True)
for i,(l,c) in enumerate(zip(open("vo.txt").read().split("\n"),cast),1):
    a,b=l.split(" ||| ");t=n.voice_text(a,b);v,sp,st=who[c]
    if i in (5,8,11): sp+=.1
    best=None
    for k in range(7):
        w,sr=g.blue(t,v,"he",sp);w=g.trim(g.resample(w.astype(float),sr) if sr!=g.SR else w.astype(float));r=g.pitch_stats(w)
        sc=r.get("range",0) if isinstance(r,dict) else (r[1] if r else 0)
        f=parselmouth.Sound(w,g.SR).to_pitch(pitch_floor=70,pitch_ceiling=420).selected_array['frequency'];md=float(np.median(f[f>0]))
        sc=min(sc,12)-1.6*abs(12*np.log2(md/tgt[c])-(-st))   # same person in every line
        if best is None or sc>best[0]: best=(sc,w,r,md)
    w=best[1]
    if st:
        s=parselmouth.Sound(w,g.SR);m=call(s,"To Manipulation",.01,70,420);p=call(m,"Extract pitch tier");call(p,"Shift frequencies",s.xmin,s.xmax,st,"semitones");call([p,m],"Replace pitch tier");w=call(m,"Get resynthesis (overlap-add)").values[0]
    sf.write(f"audio/vo/{i:02d}.wav",w/np.abs(w).max()*.7,g.SR);print(i,c,round(len(w)/g.SR,2),best[2],round(best[3]*2**(st/12)),flush=True)
