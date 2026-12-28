import sys,numpy as np,soundfile as sf,cv2
from scipy.signal import stft
def pic(f,a,b,w=2200,h=300,fmax=9000,gain=0):
    x,sr=sf.read(f); x=x.mean(1) if x.ndim>1 else x; x=x[int(a*sr):int(b*sr)]; F,T,Z=stft(x,sr,nperseg=1536,noverlap=1536-240); Z=20*np.log10(np.abs(Z)/np.abs(Z).max()+1e-6)
    m=np.linspace(0,1,h)**1.7*fmax; i=np.searchsorted(F,m).clip(0,len(F)-1); I=np.clip((Z[i][::-1]+85)/85,0,1); I=cv2.applyColorMap((cv2.resize(I,(w,h))*255).astype(np.uint8),cv2.COLORMAP_INFERNO)
    n=int((b-a)/.25)
    for k in range(n+1): q=int(k*.25/(b-a)*w); cv2.line(I,(q,0),(q,6 if k%4 else 14),(255,255,255),1); (k%2==0) and cv2.putText(I,"%.1f"%(a+k*.25),(q+2,26),0,.42,(255,255,255),1)
    cv2.putText(I,f,(w-200,20),0,.5,(120,255,120),1); return I
if __name__=="__main__":
    o=sys.argv[1]; R=[pic(q.split(":")[0],float(q.split(":")[1]),float(q.split(":")[2])) for q in sys.argv[2:]]; cv2.imwrite(o,np.vstack(R))
