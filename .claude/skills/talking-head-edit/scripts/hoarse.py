import sys,parselmouth,numpy as np
from parselmouth.praat import call
def m(x):
    s=x if isinstance(x,parselmouth.Sound) else parselmouth.Sound(x)
    s=s.convert_to_mono() if s.n_channels>1 else s
    h=s.to_harmonicity_cc(.01,60,.1,1.0).values; h=h[h>-100]
    p=s.to_pitch(None,60,260); f=p.selected_array['frequency']; f=f[f>0]
    pp=call(s,"To PointProcess (periodic, cc)",60,260)
    j=call(pp,"Get jitter (local)",0,0,.0001,.02,1.3)*100; sh=call([s,pp],"Get shimmer (local)",0,0,.0001,.02,1.3,1.6)*100
    c=call(s,"To PowerCepstrogram",60,.002,5000,50); q=call(c,"Get CPPS","yes",.02,.0005,60,330,.05,"parabolic",.001,.05,"Straight","Robust")
    return "HNR %.1f CPPS %.1f jit %.2f shim %.1f f0 %.0f"%(np.median(h),q,j,sh,np.median(f))
if __name__=="__main__":
    for f in sys.argv[1:]: print(f,m(f))
