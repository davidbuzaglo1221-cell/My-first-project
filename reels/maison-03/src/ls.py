"""ls.py shot clip t0 t1 : re-times a generated clip to the shot and moves the lips to his own recorded voice (MuseTalk 1.5, MIT)"""
import sys,json,math,cv2,numpy as np,torch,subprocess,time,librosa
from diffusers import UNet2DConditionModel,AutoencoderKL
from transformers import WhisperModel,WhisperFeatureExtractor
torch.set_num_threads(int(sys.argv[2]) if len(sys.argv)>2 else 4)
W='mt/w/'; un=UNet2DConditionModel(**json.load(open(W+'unet.json'))); un.load_state_dict(torch.load(W+'unet.pth',map_location='cpu',mmap=True)); un.eval()
vae=AutoencoderKL.from_pretrained(W+'vae').eval(); wh=WhisperModel.from_pretrained(W+'whisper').eval(); fe=WhisperFeatureExtractor.from_pretrained(W+'whisper'); sf_=vae.config.scaling_factor
pos=torch.arange(50).float()[:,None]; dv=torch.exp(torch.arange(0,384,2).float()*(-math.log(10000)/384)); pe=torch.zeros(50,384); pe[:,0::2]=torch.sin(pos*dv); pe[:,1::2]=torch.cos(pos*dv)
A,_=librosa.load('ch/dv.wav',sr=16000)
for name,src,t0,t1 in json.load(open(sys.argv[1])):
    T=time.time(); a=A[int(t0*16000):int(t1*16000)]; n=math.floor(len(a)/16000*25)
    with torch.no_grad(): h=torch.stack(wh.encoder(fe(a,return_tensors='pt',sampling_rate=16000).input_features,output_hidden_states=True).hidden_states,2)[:,:int(len(a)/16000*50)]
    h=torch.cat([torch.zeros_like(h[:,:4]),h,torch.zeros(1,14,*h.shape[2:])],1); ch=[h[:,2*i:2*i+10].reshape(1,50,384)+pe for i in range(n)]
    v=cv2.VideoCapture(f'clips/{src}.mp4'); F=[]
    while 1:
        k,x=v.read()
        if not k: break
        F.append(x)
    F=[F[min(len(F)-1,round(i*min(24/25*1.0,(len(F)-1)/max(1,n-1))))] for i in range(n)]
    H_,W_=F[0].shape[:2]; det=cv2.FaceDetectorYN.create(W+'yunet.onnx','',(W_,H_),.5); L=[]
    for x in F:
        _,f=det.detect(x); L.append(f[f[:,2].argmax()][:14] if f is not None else L[-1])
    L=np.array(L); k=np.ones(5)/5; L=np.stack([np.convolve(np.pad(L[:,c],2,'edge'),k,'valid') for c in range(14)],1); out=cv2.VideoWriter(f'ngt/_{name}.mp4',cv2.VideoWriter_fourcc(*'mp4v'),25,(W_,H_))
    CA=[]; P=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W_}x{H_} -r 25 -i - -c:v libx264 -crf 10 -pix_fmt yuv420p ngt/_{name}.mp4',shell=True,stdin=subprocess.PIPE); out.release()
    for x,l,au in zip(F,L,ch):
        bx,by,bw,bh=l[:4]; ey=(l[5]+l[7])/2; ny=l[9]; mid=ey+.5*(ny-ey); bot=by+bh+4; y1,y2=int(2*mid-bot),int(bot+10); x1,x2=int(bx),int(bx+bw); y1=max(0,y1); c=x[y1:y2,x1:x2]; z=cv2.resize(c,(256,256),interpolation=cv2.INTER_LANCZOS4)
        t=torch.from_numpy(z[:,:,::-1].copy()).permute(2,0,1).float()[None]/255; m=t.clone(); m[:,:,128:]=0
        with torch.no_grad():
            la=torch.cat([vae.encode(m*2-1).latent_dist.mode()*sf_,vae.encode(t*2-1).latent_dist.mode()*sf_],1)
            r=vae.decode(un(la,torch.tensor([0]),encoder_hidden_states=au).sample/sf_).sample[0]
        r=((r/2+.5).clamp(0,1)*255).permute(1,2,0).numpy()[:,:,::-1].astype('u1'); r=cv2.resize(r,(x2-x1,y2-y1),interpolation=cv2.INTER_LANCZOS4)
        CA.append((x,r,(x1,y1,x2,y2),l))
        h_,w_=r.shape[:2]; mx=((l[10]+l[12])/2-x1); my=(l[11]+l[13])/2-y1; M=np.zeros((h_,w_),'f4'); cv2.ellipse(M,(int(mx),int(my+.03*h_)),(int(.30*w_),int(.19*h_)),0,0,360,1,-1); M=cv2.GaussianBlur(M,(0,0),w_*.045)[...,None]
        # keep the original colour: match the low frequencies around the mouth
        rf=r.astype('f4'); cf=c.astype('f4'); s=w_*.12; rf+=cv2.GaussianBlur(cf,(0,0),s)-cv2.GaussianBlur(rf,(0,0),s) if 0 else 0
        y=x.copy(); y[y1:y2,x1:x2]=(rf*M+cf*(1-M)).clip(0,255); P.stdin.write(y.tobytes())
    P.stdin.close(); P.wait(); import pickle; pickle.dump(CA,open(f'ngt/ca_{name}.pkl','wb')); print('OK',name,n,round(time.time()-T),flush=True)
