import cv2,numpy as np,subprocess,os,sys
from edit import C,FPS,TOTAL,T,starts
W,H=1080,1920; S=float(os.environ.get('S','1')); w,h=int(W*S),int(H*S)
ov={k:cv2.resize(cv2.imread(f'ov/{k}.png',-1),(w,h),interpolation=cv2.INTER_AREA).astype(np.float32) for k in 't1 t2 t3 note e1 e2 e3'.split()}
def frames(k):
    c=cv2.VideoCapture(f'vid/{k}{"_30" if k[0]=="s" else ""}.mp4'); o=[]
    while True:
        r,f=c.read()
        if not r: break
        o.append(f)
    if k in('7a','4c'): o=o[::-1]   # chair turns to camera; door opens
    return o,c.get(5)
def over(f,p,a,dy=0,s=1.0,mul=False):
    if a<=0: return f
    p=ov[p]
    if dy or s!=1: p=cv2.warpAffine(p,np.float32([[s,0,(1-s)*w/2],[0,s,(1-s)*h*.7+dy]]),(w,h))
    al=p[...,3:]/255*a
    if mul: return f*(1-al*.86)+p[...,:3]*al*.86*(f.mean(2,keepdims=True)/255)
    return f*(1-al)+p[...,:3]*al
ease=lambda x:1-(1-min(max(x,0),1))**3
out=sys.argv[1]
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','24','-i','-','-i','mix.wav','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart','-shortest',out],stdin=subprocess.PIPE)
R=np.random.default_rng(2); G=[cv2.GaussianBlur(R.normal(0,1,(h,w)).astype(np.float32),(0,0),.8*max(S,.5))*4.2 for _ in range(6)]
gi=0
for (k,d,a,z0,z1),t0 in zip(C,starts):
    F,fps=frames(k); n=round(d*FPS)
    trans=None
    if k=='3b':  # follow the paper so the handwriting sits on it
        g0=cv2.cvtColor(F[0],cv2.COLOR_BGR2GRAY); P=cv2.goodFeaturesToTrack(g0,300,.004,12); trans=[np.float32([[1,0,0],[0,1,0]])]; g=g0; Q=P; keep=P
        for f in F[1:]:
            q=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); Q2,s,_=cv2.calcOpticalFlowPyrLK(g,q,Q,None,winSize=(31,31)); s=s.ravel()==1; Q=Q2[s]; keep=keep[s]; g=q
            M,_=cv2.estimateAffinePartial2D(keep,Q,ransacReprojThreshold=2); trans.append(trans[-1] if M is None else M.astype(np.float32))
    for i in range(n):
        t=t0+i/FPS; x=min((a+i/FPS)*fps,len(F)-1); f=F[int(round(x))]
        if len(F)-1<(a+d-.05)*fps and i==0: print('short',k,len(F),(a+d)*fps)
        fh,fw=f.shape[:2]; z=z0+(z1-z0)*(i/max(n-1,1))
        if i<3 and k in('2b','2c','2d','2e','4c','7a'): z*=1+.10*(1-i/3)**2          # punch on hard cuts
        sc=h/fh*z; ox=oy=0
        if k in('2a','2b','2c','2d','2e'): ox,oy=3.5*S*np.sin(t*17),4*S*np.sin(t*23+1); sc*=1.012
        M=np.float32([[sc,0,w/2-sc*fw/2+ox],[0,sc,h*.46-sc*fh*.46+oy]])
        if abs(sc*fw-w)>0: pass
        r=cv2.warpAffine(f,M,(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
        r+=.55*(r-cv2.GaussianBlur(r,(0,0),1.6*S+.2))
        if k=='3b':
            N=ov['note']; q=fh/h; B=np.vstack([trans[int(round(x))],[0,0,1]])@np.diag([q,q,1]); K=(np.vstack([M,[0,0,1]])@B)[:2]
            nn=cv2.warpAffine(N,K.astype(np.float32),(w,h)); al=nn[...,3:]/255*.88*ease((i-3)/14); r=r*(1-al)+(nn[...,:3]*(.35+r.mean(2,keepdims=True)/255*.5))*al
        r=np.clip(r,0,255)
        if k=='s1' or k=='s2':  # match the real photos to the film's grade
            l=r.mean(2,keepdims=True)/255; r=l*255+(r-l*255)*1.08; r=r+np.float32([9,4,-7])*(1-l)+np.float32([-9,2,9])*l; r=np.clip(r/255,0,1); r=255*(r*.45+.55*r*r*(3-2*r)); r*=1.12 if k=='s1' else 1.04
        if k=='s2':
            yy=np.linspace(0,1,h,dtype=np.float32)[:,None,None]; r*=1-.72*np.clip((yy-.45)/.35,0,1)*ease((i)/14)
            for q,s0 in(('e1',.35),('e2',1.0),('e3',1.7)): e=ease((i/FPS-s0)/.6); r=over(r,q,e,dy=(1-e)*26*S)
        for q,s0,e0 in(('t1',T['2d']+.1,T['2d']+2.1),('t2',T['4b']+3.0,T['4b']+5.15),('t3',T['7b']+1.2,T['7b']+2.9)):
            if s0<=t<e0: e=ease((t-s0)/.16); r=over(r,q,min(1,e*1.3),s=1.18-.18*e)
        r+=(G[gi%6][::(-1)**(gi//6),::(-1)**(gi//3)])[...,None]; gi+=1
        p.stdin.write(np.clip(r,0,255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait(); print('ok',out)
