# פוסטרים: סבתא (פתיחה), דוד, סבתא (סוף + כרטיס סיום)
import numpy as np,cv2,subprocess as S,sys
from PIL import Image,ImageDraw,ImageFont
W,H=1080,1920; GOLD=np.array([232,168,38],'f4'); INK=(18,14,10)
rng=np.random.default_rng(4)
def paper():
    g=cv2.GaussianBlur(rng.normal(0,1,(H+80,W+80)).astype('f4'),(0,0),1.1); g2=cv2.GaussianBlur(rng.normal(0,1,(H+80,W+80)).astype('f4'),(0,0),60); g/=g.std(); g2/=g2.std()
    b=GOLD[None,None]*(1+.022*g+.05*g2)[:,:,None]
    yy,xx=np.mgrid[0:H+80,0:W+80]; r=np.hypot((xx-W/2)/W,(yy-H*.45)/H); b*=(1.06-.42*np.clip(r-.25,0,1))[:,:,None]
    # נקודות דפוס שגדלות לכיוון התחתית
    s=18; u=(xx+yy)/1.414%s-s/2; v=(xx-yy)/1.414%s-s/2; rad=np.clip((yy/H-.52)*13,0,7.0); d=np.clip(rad-np.hypot(u,v)+.5,0,1)
    return b*(1-.20*d[:,:,None])
P=paper()
def rtl(t): return t
def text(t,font,size,fill=INK,sp=0):
    f=ImageFont.truetype(f'fonts/{font}.ttf',size); b=f.getbbox(t,direction='rtl') if FEAT else f.getbbox(t[::-1])
    im=Image.new('RGBA',(b[2]-b[0]+20,b[3]-b[1]+20),(*fill,0)); d=ImageDraw.Draw(im)
    if FEAT: d.text((10-b[0],10-b[1]),t,font=f,fill=(*fill,255),direction='rtl')
    else: d.text((10-b[0],10-b[1]),t[::-1],font=f,fill=(*fill,255))
    return np.array(im).astype('f4')
from PIL import features; FEAT=features.check('raqm')
def fitw(t,font,w,**k):
    im=text(t,font,400,**k); return text(t,font,int(400*w/im.shape[1]),**k)
def put(cv,im,cx,cy,sc=1,rot=0,al=1,shadow=0):
    h,w=im.shape[:2]; M=cv2.getRotationMatrix2D((w/2,h/2),rot,sc); M[0,2]+=cx-w/2; M[1,2]+=cy-h/2
    q=im.copy(); q[:,:,:3]*=q[:,:,3:]/255; o=cv2.warpAffine(q,M,(W,H),flags=cv2.INTER_AREA if sc<.8 else cv2.INTER_LINEAR); a=o[:,:,3:]/255*al
    if shadow:
        sh=cv2.warpAffine(a if a.ndim==2 else a[:,:,0],np.float32([[1,0,-shadow],[0,1,shadow]]),(W,H)); cv[:]=cv*(1-.55*cv2.GaussianBlur(sh,(0,0),3)[:,:,None])
    cv[:]=cv*(1-a)+o[:,:,:3]*al
def cut(img,mask,pop=1.0,lo=.12,hi=.5):
    im=cv2.cvtColor(img,cv2.COLOR_BGR2RGB).astype('f4'); m=mask.astype('f4')/255; ys,xs=np.where(m>.3); p=40
    y0,y1,x0,x1=max(0,ys.min()-p),ys.max()+p,max(0,xs.min()-p),xs.max()+p; im=im[y0:y1,x0:x1]; m=m[y0:y1,x0:x1]; m=np.clip((m-lo)/(hi-lo),0,1)
    c=im/255; l=c.mean(2,keepdims=True); c=np.clip(l+(c-l)*1.12,0,1); c=np.clip((c-.5)*1.18+.5+pop*.04,0,1)
    m=cv2.GaussianBlur(m,(0,0),.8); return np.dstack([c*255,m*255])
eo=lambda x:1-(1-min(1,max(0,x)))**4
def frames(kind,N):
    for i in range(N):
        t=i/24; cv=P[20+int(6*np.sin(i*1.7)):,20+int(6*np.cos(i*2.3)):][:H,:W].copy()
        yield from kind(cv,t,i,N)
def out(name,kind,N):
    p=S.Popen(f'ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -vf noise=alls=7:allf=t,format=yuv420p -c:v libx264 -crf 13 -preset veryfast -video_track_timescale 12288 {name}'.split(),stdin=S.PIPE)
    for f in frames(kind,N): p.stdin.write(f.clip(0,255).astype('u1').tobytes())
    p.stdin.close(); p.wait()
def whole(c,w): h=int(c.shape[0]*w/c.shape[1]); return cv2.resize(c,(w,h),interpolation=cv2.INTER_AREA if w<c.shape[1] else cv2.INTER_LANCZOS4)
def tall(im,k): return cv2.resize(im,(im.shape[1],int(im.shape[0]*k)),interpolation=cv2.INTER_CUBIC).clip(0,255)
def stamp(t,size,col=(190,28,24),font='Karantina'):
    x=text(t,font,size,col); h,w=x.shape[:2]; b=Image.new('RGBA',(w+90,h+70),(*col,0)); d=ImageDraw.Draw(b); d.rounded_rectangle((6,6,w+83,h+63),14,outline=(*col,255),width=13)
    b=np.array(b).astype('f4'); b[35:35+h,45:45+w]=np.maximum(b[35:35+h,45:45+w],0)*(1-x[:,:,3:]/255)+x*(x[:,:,3:]/255)
    b[:,:,:3]=col; n=cv2.GaussianBlur(rng.normal(0,1,b.shape[:2]).astype('f4'),(0,0),2.2); n/=n.std(); b[:,:,3]*=np.clip(1.25-np.clip(n-.9,0,1)*1.1,0,1).clip(0,1); return b
def tagbox(t,size,bg=(200,30,24),fg=(250,244,232)):
    x=text(t,'Karantina',size,fg); h,w=x.shape[:2]; b=np.zeros((h+50,w+80,4),'f4'); b[:,:]=(*bg,255); a=x[:,:,3:]/255; b[25:25+h,40:40+w,:3]=b[25:25+h,40:40+w,:3]*(1-a)+x[:,:,:3]*a; return b
