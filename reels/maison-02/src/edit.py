import cv2,numpy as np,subprocess,sys,os,glob,random
from PIL import Image,ImageDraw,ImageFont
W,H,FPS=1080,1920,24
exec(open('plan.py').read())
def load(src):
    if src=='david':
        return [cv2.imread(f) for f in sorted(glob.glob('me/oK/*.png'))]
    c=cv2.VideoCapture(src);o=[]
    while 1:
        ok,f=c.read()
        if not ok:break
        o.append(f)
    return o
C={}
def crop(f,z,cx,cy):
    h,w=f.shape[:2]; ch=min(h,w*16/9)/z; cw=ch*9/16
    x=np.clip(cx*w-cw/2,0,w-cw); y=np.clip(cy*h-ch/2,0,h-ch); s=H/ch
    return cv2.warpAffine(f,np.float32([[s,0,-x*s],[0,s,-y*s]]),(W,H),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
yy,xx=np.mgrid[0:H,0:W].astype('f4'); VIG=(1-.38*np.clip(((xx/W-.5)/.75)**2+((yy/H-.48)/.72)**2,0,1))[...,None]
rng=np.random.default_rng(3); GR=[cv2.GaussianBlur(rng.normal(0,1,(H//2,W//2)).astype('f4'),(0,0),.7) for _ in range(6)]; GR=[cv2.resize(g,(W,H))[...,None]*.013 for g in GR]
def grade(f,look):
    x=f.astype('f4')/255; bl=cv2.GaussianBlur(x,(0,0),1.6); x=np.clip(x+.45*(x-bl),0,1)
    x=np.clip((x-.5)*1.07+.5,0,1)
    if look=='cold': x=x*np.array([1.05,1.0,.95],'f4')
    if look=='warm': x=np.clip(x*np.array([.94,1.0,1.05],'f4')*1.05,0,1)
    return x*VIG
def F(n,s): return ImageFont.truetype(f'font/{n}.ttf',s)
def textimg(t,font,fill,sh=16):
    d=ImageDraw.Draw(Image.new('L',(1,1))); b=d.textbbox((0,0),t,font=font,direction='rtl'); p=60
    i=Image.new('RGBA',(b[2]-b[0]+2*p,b[3]-b[1]+2*p)); 
    m=Image.new('L',i.size); ImageDraw.Draw(m).text((p-b[0],p-b[1]),t,font=font,fill=255,direction='rtl',stroke_width=3)
    s=cv2.GaussianBlur(np.array(m,'f4'),(0,0),sh)*1.7; s=np.maximum(s,cv2.GaussianBlur(np.array(m,'f4'),(0,0),4)*.9).clip(0,235)
    a=np.zeros((*s.shape,4),'f4'); a[...,3]=s/255
    tx=Image.new('RGBA',i.size); ImageDraw.Draw(tx).text((p-b[0],p-b[1]),t,font=font,fill=(*fill,255),direction='rtl'); tx=np.array(tx,'f4')/255
    al=tx[...,3:]; o=np.zeros_like(a); o[...,3:]=al+a[...,3:]*(1-al); o[...,:3]=np.where(o[...,3:]>0,tx[...,2::-1]*al/np.maximum(o[...,3:],1e-4),0); return o
def put(x,t,cx,cy,sc=1,op=1):
    if sc!=1: t=cv2.resize(t,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA if sc<1 else cv2.INTER_LINEAR)
    h,w=t.shape[:2]; X=int(cx-w/2);Y=int(cy-h/2); x0=max(X,0);y0=max(Y,0);x1=min(X+w,W);y1=min(Y+h,H)
    if x1<=x0 or y1<=y0:return
    q=t[y0-Y:y1-Y,x0-X:x1-X]; a=q[...,3:]*op; x[y0:y1,x0:x1]=x[y0:y1,x0:x1]*(1-a)+q[...,:3]*a
IV=(250,246,238); GO=(255,214,140)
CAPI=[]
for a,b,t,who in CAPS:
    s=104 if len(t)<=11 else 88 if len(t)<=16 else 74
    CAPI.append((a,b,textimg(t,F('H900',s),GO if who=='d' else IV)))
HUDI=[(a,b,textimg(t,F('H500',48),(235,238,240),8),x,y) for a,b,t,x,y in HUD]
DUR=SHOTS[-1][1]; N=int(DUR*FPS)
only=[int(float(q)*FPS) for q in sys.argv[2].split(',')] if len(sys.argv)>2 else None
if not only: P=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r {FPS} -i - -an -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p {sys.argv[1]}',shell=True,stdin=subprocess.PIPE)
def ease(u): return u*u*(3-2*u)
LOGO=textimg('MAISON DE BUZAGLO',F('bodoni',92),(244,236,220),14); LS=textimg('התיק נסגר',F('H500',46),(222,196,150),10); CTA=textimg('להזמנת תור: שלחו הודעה',F('H900',58),(250,246,238),14)
PA,PB=int(os.environ.get('PA',0)),int(os.environ.get('PB',N))
for n in (only or range(PA,min(PB,N))):
    t=n/FPS; k=next(i for i,s in enumerate(SHOTS) if s[0]<=t+1e-6<s[1]); a,b,src,s0,sp,z0,z1,cx,cy,look=SHOTS[k]
    if src not in C: C[src]=load(src)
    fr=C[src]; r=24 if src!='x' else 24; u=(t-a)/(b-a); pos=min((s0+(t-a)*sp)*r,len(fr)-1.001); i0=int(pos); w_=pos-i0
    f=fr[i0] if sp>=.97 or w_<.2 else (fr[i0+1] if w_>.8 else cv2.addWeighted(fr[i0],1-w_,fr[i0+1],w_,0))
    z=z0+(z1-z0)*ease(u)
    pt=t-a
    if (k in PUNCH) and pt<.17: z*=1+.10*(1-pt/.17)
    hx=np.sin(t*2.1)*.0022+np.sin(t*5.3)*.0009; hy=np.sin(t*1.7+1)*.0018
    im=crop(f,z*1.012,cx+hx,cy+hy)
    x=grade(im,look)
    if k in FLASH and pt<.13: x=x+(1-pt/.13)*.55*np.array([.6,.85,1.],'f4')
    if t>=END:
        e=np.clip((t-END)/.5,0,1); y=cv2.GaussianBlur(x,(0,0),1+22*e); x=x*(1-e)+y*.40*e
    for (p,q,ti,X,Y) in HUDI:
        if p<=t<q: put(x,ti,X,Y,1,min(1,(t-p)/.1))
    for (p,q,ti) in CAPI:
        if p<=t<q:
            v=min(1,(t-p)/.10); put(x,ti,W/2,CAPY,(.86+.14*(1-(1-v)**3))*(min(1,980/ti.shape[1]*1.08)),min(1,v*1.6))
    if t>=END+.25:
        e=ease(np.clip((t-END-.25)/.6,0,1)); put(x,LOGO,W/2,860,(.96+.04*e)*min(1,1040/LOGO.shape[1]),e)
        x[948:950,int(W/2-120*e):int(W/2+120*e)]=np.array([.55,.74,.88])
    if t>=END+1.5:
        e=ease(np.clip((t-END-1.5)/.4,0,1)); put(x,CTA,W/2,1050+20*(1-e),1,e)
    x=x+GR[n%6]*(1.0)
    if t<.0: pass
    out=(np.clip(x,0,1)*255).astype('u1')
    if only: cv2.imwrite(f'ed/f_{t:05.2f}.jpg',out)
    else: P.stdin.write(out.tobytes())
if not only: P.stdin.close(); P.wait()
