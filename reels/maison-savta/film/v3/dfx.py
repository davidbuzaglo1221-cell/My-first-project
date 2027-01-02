# הצילום של דוד: חידוד חלקי, הפרדה מהרקע, טשטוש והחשכה של הרקע. יוצא 1440x2560, 24 פריימים לשנייה
import subprocess as S,numpy as np,cv2,sys,onnxruntime as o
R=[(10.85,12.75),(1.0,4.3),(4.38,6.9),(6.98,8.75),(17.2,19.27),(19.55,21.45),(21.68,23.1),(23.0,23.72),(7.88,8.72)]
SRC={8:'d2.mp4'}
op=o.SessionOptions(); op.intra_op_num_threads=2
sr=o.InferenceSession('mdl/sr.onnx',op,providers=['CPUExecutionProvider']); rv=o.InferenceSession('mdl/rvm.onnx',op,providers=['CPUExecutionProvider'])
W,H=1440,2560
def go(i,lim=None):
    a,b=R[i]; N=int((b-a)*24)
    raw=S.run(['ffmpeg','-nostdin','-v','error','-ss',str(a),'-i',SRC.get(i,'d1.mp4'),'-vf','fps=24','-frames:v',str(N),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    F=np.frombuffer(raw,'u1').reshape(-1,1280,720,3)
    if lim: F=F[:lim]
    out=f'sr/d{i}.mp4'; p=S.Popen(f'ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -c:v libx264 -crf 10 -preset veryfast -pix_fmt yuv420p {out}'.split(),stdin=S.PIPE)
    rec=[np.zeros((1,1,1,1),'f4')]*4; bb=None
    for _ in range(4): # חימום הזיכרון של ההפרדה
        *_x,r1,r2,r3,r4=rv.run(None,dict(src=(F[0].astype('f4')/255).transpose(2,0,1)[None],r1i=rec[0],r2i=rec[1],r3i=rec[2],r4i=rec[3],downsample_ratio=np.array([.4],'f4'))); rec=[r1,r2,r3,r4]
    for f in F:
        x=(f.astype('f4')/255).transpose(2,0,1)[None]
        fg,al,*rec=rv.run(None,dict(src=x,r1i=rec[0],r2i=rec[1],r3i=rec[2],r4i=rec[3],downsample_ratio=np.array([.4],'f4')))
        al=al[0,0]; big=cv2.resize(f,(W,H),interpolation=cv2.INTER_LANCZOS4).astype('f4')
        ys,xs=np.where(al>.5); y0=max(0,ys.min()-16)//4*4; xm=xs[ys<y0+330]; x0=max(0,xm.min()-16)//4*4; x1=min(720,(xm.max()+20)//4*4); y1=min(1280,y0+600)
        u=sr.run(None,{sr.get_inputs()[0].name:x[:,:,y0:y1,x0:x1]})[0][0].clip(0,1).transpose(1,2,0)*255
        u=cv2.resize(u,((x1-x0)*2,(y1-y0)*2),interpolation=cv2.INTER_AREA)
        m=np.zeros((H,W),'f4'); m[y0*2:y1*2,x0*2:x1*2]=1; m=cv2.blur(m,(41,41))[:,:,None]*.38
        t=big.copy(); t[y0*2:y1*2,x0*2:x1*2]=u; t=big*(1-m)+t*m
        A=cv2.resize(al,(W,H),interpolation=cv2.INTER_CUBIC).clip(0,1)
        # רקע: ממלאים מאחורי הדמות כדי שלא תהיה הילה, ואז טשטוש
        s=cv2.resize(f,(360,640),interpolation=cv2.INTER_AREA).astype('f4'); w=1-cv2.dilate(cv2.resize(al,(360,640)),np.ones((7,7)))[:,:,None].clip(0,1)
        g=lambda q,k:cv2.GaussianBlur(q,(0,0),k)
        k1=g(s*w,5.0);w1=g(w.astype('f4'),5.0); w1=w1[:,:,None] if w1.ndim==2 else w1; k2=g(s*w,40.);w2=g(w.astype('f4'),40.); w2=w2[:,:,None] if w2.ndim==2 else w2
        bg=np.where(w1>.08,k1/np.maximum(w1,.08),k2/np.maximum(w2,1e-3)); bg=cv2.resize(bg,(W,H),interpolation=cv2.INTER_CUBIC)
        # הכיסא שלפניו והמדף נשארים חדים יחסית: הטשטוש חזק רק למעלה
        yy=np.linspace(0,1,H)[:,None,None]; mix=np.clip((.74-yy)/.16,0,1)*.85; bgd=(big*(1-mix)+bg*mix)*(1-.30*np.clip((.8-yy)/.2,0,1))
        A=A[:,:,None]; p.stdin.write((t*A+bgd*(1-A)).clip(0,255).astype('u1').tobytes())
    p.stdin.close();p.wait()
if __name__=='__main__':
    if sys.argv[1]=='t': go(1,1)
    else: [go(int(i)) for i in sys.argv[1:]]
