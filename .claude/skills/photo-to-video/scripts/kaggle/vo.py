import sys,os
R='/home/user/My-first-project/.claude/skills'
sys.path[:0]=[R+'/global-voice-intelligence/scripts',R+'/hebrew-nikud-voice/scripts','/root/kg','/root/film']
import voice as g, nikud_voice as nv, numpy as np, soundfile as sf, parselmouth
from parselmouth.praat import call
from glines import L
os.makedirs('/root/kg/vo',exist_ok=True)
g.STYLES['film']={**g.STYLES['advertisement'],'speed':1.0,'k':1.35}
g.STYLES['trailer']={**g.STYLES['documentary'],'speed':.92,'k':1.15}
def aged(w):
    s=parselmouth.Sound(w.astype(float),g.SR)
    f=call(s,"To Pitch",0,75,400); m=call(f,"Get quantile",0,0,.5,"Hertz")
    s=call(s,"Change gender",75,400,.93,m*.84,1.15,1.05); x=s.values[0]
    t=np.arange(len(x))/g.SR
    d=.00022*np.sin(2*np.pi*5.4*t)+.00008*np.sin(2*np.pi*8.7*t)   # age: tremor in pitch and level
    x=np.interp(t+d,t,x)*(1+.09*np.sin(2*np.pi*5.4*t+1))
    return x.astype(np.float32)
for k,(v,n,s) in L.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    st='trailer' if k=='n1' else 'film'
    w=g.synth_chunk(nv.voice_text(n,s),'blue:'+v,'he',st); w=g.liven(w,g.STYLES[st]['k'],1.0)
    if k[0]=='g': w=aged(w)
    w=w/np.abs(w).max()*.9; sf.write(f'/root/kg/vo/{k}.wav',w,g.SR); print(k,round(len(w)/g.SR,2),flush=True)
