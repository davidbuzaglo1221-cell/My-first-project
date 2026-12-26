"""up.py clip...: 480x864 -> 2x (Real-ESRGAN general x4v3, BSD), 45% blended with the plain upscale so skin stays natural"""
import sys,cv2,torch,torch.nn as nn,subprocess,time,os,numpy as np
torch.set_num_threads(4)
class S(nn.Module):
    def __init__(s,n=64,c=32):
        super().__init__(); L=[nn.Conv2d(3,n,3,1,1),nn.PReLU(n)]
        for _ in range(c): L+=[nn.Conv2d(n,n,3,1,1),nn.PReLU(n)]
        s.body=nn.ModuleList(L+[nn.Conv2d(n,48,3,1,1)]); s.u=nn.PixelShuffle(4)
    def forward(s,x):
        o=x
        for l in s.body: o=l(o)
        return s.u(o)+nn.functional.interpolate(x,scale_factor=4,mode='nearest')
m=S(); d=torch.load('mt/w/esr.pth',map_location='cpu'); m.load_state_dict(d.get('params',d)); m=m.eval().to(torch.bfloat16).to(memory_format=torch.channels_last); os.makedirs('hd',exist_ok=True)
for n in sys.argv[1:]:
    v=cv2.VideoCapture(f'clips/{n}.mp4'); fp=v.get(5); W,H=int(v.get(3)),int(v.get(4)); t=time.time(); k=0
    P=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W*2}x{H*2} -r {fp} -i - -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p hd/_{n}.mp4',shell=True,stdin=subprocess.PIPE)
    while 1:
        r,x=v.read()
        if not r or (len(sys.argv)==2 and n=='tst' and k>2): break
        with torch.inference_mode(): y=m((torch.from_numpy(x[:,:,::-1].copy()).permute(2,0,1)[None].to(torch.bfloat16)/255).to(memory_format=torch.channels_last)).float()[0].clamp(0,1).permute(1,2,0).numpy()[:,:,::-1]
        y=cv2.resize(y,(W*2,H*2),interpolation=cv2.INTER_AREA)*255; z=cv2.resize(x,(W*2,H*2),interpolation=cv2.INTER_CUBIC).astype('f4'); P.stdin.write((y*.6+z*.4).clip(0,255).astype('u1').tobytes()); k+=1
    P.stdin.close(); P.wait(); os.rename(f'hd/_{n}.mp4',f'hd/{n}.mp4'); print('OK',n,k,round(time.time()-t),flush=True)
