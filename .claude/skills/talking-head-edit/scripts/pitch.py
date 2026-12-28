import sys,subprocess,numpy as np,soundfile as sf,parselmouth
from parselmouth.praat import call
from hoarse import m
from scipy.signal import resample_poly
SR=48000
def seg(f,a,b,off=0): x,_=sf.read(f); return x[int(a*SR)+off:int(b*SR)+off]
def psola(x,st,creak=True):   # shift only the pitch, sparing the already-low phrase ends
    s=parselmouth.Sound(x,SR); M=call(s,"To Manipulation",.01,65,260); T=call(M,"Extract pitch tier"); n=call(T,"Get number of points"); N=call("Create PitchTier","n",0,s.duration)
    for i in range(1,n+1):
        t=call(T,"Get time from index",i); f=call(T,"Get value at index",i); k=st*np.clip((f-78)/(112-78),0,1) if creak else st; call(N,"Add point",t,f*2**(-k/12))
    call([M,N],"Replace pitch tier"); return call(M,"Get resynthesis (overlap-add)").values[0][:len(x)]
def rb(x,st,form=0.,creak=True):   # formants lowered by "form" semitones as one bigger body, pitch by st in total
    s=parselmouth.Sound(x,SR); p=s.to_pitch(.01,65,260); f=p.selected_array["frequency"]; t=p.xs(); v=f>0
    k=np.interp(t,t[v],st*np.clip((f[v]-78)/(112-78),0,1)) if creak else np.full(len(t),float(st)); w=np.hanning(13); k=np.convolve(np.pad(k,6,"edge"),w/w.sum(),"valid")
    sf.write(f"t/i{st}{form}.wav",x,SR); open(f"t/m{st}{form}","w").write("0 %f\n"%-(k[0]-form)+"".join("%d %f\n"%(a*SR,-(b-form)) for a,b in zip(t,k)))
    subprocess.run(["rubberband","-q","-3","--formant","--pitchmap",f"t/m{st}{form}",f"t/i{st}{form}.wav",f"t/o{st}{form}.wav"],check=True); y,_=sf.read(f"t/o{st}{form}.wav")
    if form:
        import math; r=2**(-form/12); y2=np.interp(np.arange(int(len(y)/r))*r,np.arange(len(y)),y); sf.write("t/z.wav",y2,SR); subprocess.run(["rubberband","-q","-3","-D",str(len(x)/SR),"t/z.wav","t/y.wav"],check=True); y,_=sf.read("t/y.wav")
    return np.pad(y,(0,max(0,len(x)-len(y))))[:len(x)]
if __name__=="__main__":
    k=sys.argv[1]; a,b=(7.2,24.5) if k=="A" else (17.1,30.)
    raw=seg(k+".wav",a,b); dn=seg(f"d/{k}_g.wav",a,b,1440)
    cur=call(parselmouth.Sound(dn,SR),"Change gender",65,260,.955,101,1.05,1.).values[0]
    J=dict(raw=raw,dn=dn,now=cur,ps2=psola(raw,2),ps25=psola(raw,2.5),rb2=rb(raw,2),rb25=rb(raw,2.5),rb25f=rb(raw,2.5,.5),ps2_nc=psola(raw,2,False))
    for n,y in J.items(): sf.write(f"t/{k}_{n}.wav",y,SR); print(k,n,m(parselmouth.Sound(y,SR)),flush=True)
