# what did the gate remove? compare placed voice with gate on / off, >2.5 kHz and full band
import numpy as np,json,soundfile as sf
import voice as v
from concurrent.futures import ProcessPoolExecutor
def w(k):
    f,o,_=v.SRC[k]; x,_=sf.read(f); x=v.hp(x[o:],70); return k,x,v.gate(x)
if __name__=="__main__":
    D={k:(x,g) for k,x,g in ProcessPoolExecutor(3).map(w,"ABC")}
    for i,s in enumerate(v.SG):
        if not s[4]: continue
        k,a=s[4][:2]; d=s[4][2] if len(s[4])>2 else v.E[i+1]-v.E[i]; x,g=D[k]; h=v.hp(x,2500); p=int(a*48000); n=int(d*48000/960)
        L=lambda y:20*np.log10(np.sqrt((y[p:p+n*960].reshape(n,960)**2).mean(1))+1e-7)
        H=L(h); A=L(x); G=g[p:p+n*960].reshape(n,960).mean(1); H-=np.percentile(H,92); A-=np.percentile(A,92)
        b=[(round(v.st[i]+j*.02,2),int(A[j]),int(H[j])) for j in range(n) if G[j]<.5 and (H[j]>-20 or A[j]>-20)]
        if b: print(i,k,b[:14])
