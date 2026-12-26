# upscale a raw clip x2 (Real-ESRGAN, BSD) and interpolate to 24 fps: python up.py name seconds
import torch,cv2,sys,subprocess,numpy as np
from spandrel import ModelLoader
k,src,dur=sys.argv[1],sys.argv[2],float(sys.argv[3]);torch.set_num_threads(int(sys.argv[4]) if len(sys.argv)>4 else 4)
m=ModelLoader().load_from_file("/root/vid/x2.pth").model.eval().to(torch.bfloat16)
c=cv2.VideoCapture(src);fr=[]
while 1:
    ok,f=c.read()
    if not ok: break
    fr.append(f)
r=len(fr)/dur
p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r",f"{r:.5f}","-i","-","-vf","minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none","-crf","10","-preset","fast","-pix_fmt","yuv420p",f"/root/vid/up/{k}.mp4"],stdin=subprocess.PIPE)
with torch.inference_mode():
    for f in fr:
        x=torch.from_numpy(f[...,::-1].copy()).permute(2,0,1)[None].float()/255
        y=m(x.to(torch.bfloat16)).float().clamp(0,1)[0].permute(1,2,0).numpy()[...,::-1]
        b=cv2.resize(f,(y.shape[1],y.shape[0]),interpolation=cv2.INTER_CUBIC)/255.
        y=y*.75+b*.25   # keep some natural softness
        s=1920/y.shape[0];w=round(y.shape[1]*s);y=cv2.resize(y,(w,1920),interpolation=cv2.INTER_LANCZOS4);o=(w-1080)//2
        p.stdin.write((np.clip(y[:,o:o+1080],0,1)*255+.5).astype(np.uint8).tobytes())
p.stdin.close();p.wait();print(k,len(fr),"up ok",flush=True)
