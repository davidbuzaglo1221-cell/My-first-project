import sys,numpy as np,soundfile as sf,onnxruntime as ort
from scipy.signal import resample_poly
s=ort.InferenceSession("dnsmos.onnx")
def mos(x,sr):
    x=resample_poly(x,1,sr//16000) if sr!=16000 else x; x=x/np.abs(x).max()*.7; L=int(9.01*16000); x=np.tile(x,int(np.ceil(L/len(x)))) if len(x)<L else x; r=[]
    for i in range(0,len(x)-L+1,16000*2): r.append(s.run(None,{s.get_inputs()[0].name:x[None,i:i+L].astype(np.float32)})[0][0])
    a=np.mean(r,0); ps=lambda c,v:np.polyval(c,v)
    return ps([-0.08397278,1.22083953,0.0052439],a[0]),ps([-0.13166888,1.60915514,-0.39604546],a[1]),ps([-0.06766283,1.11546468,0.04602535],a[2])
if __name__=="__main__":
    for f in sys.argv[1:]:
        x,sr=sf.read(f); x=x if x.ndim==1 else x.mean(1); print(f,"sig %.2f bak %.2f ovr %.2f"%mos(x,sr))
