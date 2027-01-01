# תווית משלוח שנדבקת לקופסה ועוקבת אחרי התנועה שלה
import cv2,numpy as np,subprocess as S
from PIL import Image,ImageDraw,ImageFont,ImageFilter
W,H=900,620
im=Image.new('RGBA',(W,H),(236,232,222,255)); d=ImageDraw.Draw(im)
f=lambda n,s:ImageFont.truetype(n,s)
R=dict(direction='rtl',anchor='mm')
d.rectangle((26,26,W-26,H-26),outline=(40,38,36,255),width=7); d.line((26,150,W-26,150),fill=(40,38,36,255),width=5)
d.text((W-180,90),'משלוח',font=f('fonts/Heebo-ExtraBold.ttf',74),fill=(40,38,36,255),**R)
d.text((W//2-20,300),'לדוד',font=f('hand.ttf',300),fill=(24,30,62,255),**R)
st=Image.new('RGBA',(520,190),(0,0,0,0)); q=ImageDraw.Draw(st); q.rounded_rectangle((8,8,512,182),16,outline=(176,28,24,235),width=12); q.text((260,92),'פרטי',font=f('fonts/Heebo-ExtraBold.ttf',128),fill=(176,28,24,235),**R)
st=st.rotate(7,expand=True,resample=3); im.alpha_composite(st,(60,350))
n=np.random.default_rng(3).normal(0,5,(H,W,1)); a=np.array(im).astype(float); a[...,:3]=np.clip(a[...,:3]+n,0,255); a=a[:,:,[2,1,0,3]]
lab=a.astype('f4'); cv2.imwrite('label.png',a.astype('u1'))
cap=cv2.VideoCapture('st/c/42122.mp4'); w,h=1920,1080; N=76
out=S.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','2880x1620','-r','24000/1001','-i','-','-c:v','libx264','-crf','12','-preset','veryfast','-pix_fmt','yuv420p','box.mp4'],stdin=S.PIPE)
# מיקום התווית על הפאה בפריים הראשון, ביחידות 1920
k=1920/900; Q=np.float32([[232,205],[500,201],[505,385],[236,390]])*k; prev=None; M=np.eye(3)
for i in range(N):
    ok,fr=cap.read()
    if not ok: break
    g=cv2.cvtColor(cv2.resize(fr,(w,h),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
    if prev is not None:
        q0=cv2.perspectiveTransform(Q[None],M)[0]; x0,y0=q0.min(0);x1,y1=q0.max(0)
        mk=np.zeros_like(g); cv2.rectangle(mk,(int(x0-130),int(y0-150)),(int(x1+215),h-1),255,-1); mk[int(y1+60):,:int(x0-60)]=0; mk[int(y0+240):,int(x1+180):]=0
        p=cv2.goodFeaturesToTrack(prev,300,.004,8,mask=mk)
        if p is not None and len(p)>8:
            p2,s,_=cv2.calcOpticalFlowPyrLK(prev,g,p,None,winSize=(31,31)); b,_,_2=cv2.calcOpticalFlowPyrLK(g,prev,p2,None,winSize=(31,31)); ok2=(s[:,0]==1)&(np.linalg.norm(b-p,axis=2)[:,0]<.5)
            A,inl=cv2.estimateAffinePartial2D(p[ok2],p2[ok2],ransacReprojThreshold=1.0)
            if A is not None: M=np.vstack([A,[0,0,1]])@M
    prev=g; F=cv2.resize(fr,(2880,1620),interpolation=cv2.INTER_AREA).astype('f4'); q1=cv2.perspectiveTransform(Q[None],M)[0]*1.5
    P=cv2.getPerspectiveTransform(np.float32([[0,0],[W,0],[W,H],[0,H]]),q1.astype('f4'))
    x0r,y0r=np.maximum(q1.min(0).astype(int)-40,0); x1r=min(2880,int(q1[:,0].max())+40); y1r=min(1620,int(q1[:,1].max())+40)
    L=cv2.warpPerspective(lab,np.float64([[1,0,-x0r],[0,1,-y0r],[0,0,1]])@P,(int(x1r-x0r),int(y1r-y0r)),flags=cv2.INTER_AREA); al=cv2.GaussianBlur(L[...,3:]/255,(0,0),1.1)[...,None]
    sh=cv2.GaussianBlur(np.roll(al[...,0],(7,4),(0,1)),(0,0),7)[...,None]
    sm=cv2.resize(F,(144,81),interpolation=cv2.INTER_AREA); face=cv2.resize(cv2.GaussianBlur(sm,(0,0),3),(2880,1620))[y0r:y1r,x0r:x1r]
    lum=face.mean(2,keepdims=True); tint=(face/(lum+1e-3))**.45; col=cv2.GaussianBlur(L[...,:3],(0,0),1.1)/255*lum*1.62*tint
    X=F[y0r:y1r,x0r:x1r]; X=X*(1-.45*sh*(1-al)); F[y0r:y1r,x0r:x1r]=X*(1-al)+np.clip(col,0,255)*al
    out.stdin.write(np.clip(F,0,255).astype('u1').tobytes())
    if i in(0,20,40,60,75): cv2.imwrite(f'bx_{i}.jpg',cv2.resize(F,(960,540)))
out.stdin.close();out.wait()
cv2.imwrite('BX.jpg',np.vstack([np.hstack([cv2.imread(f'bx_{i}.jpg') for i in p]) for p in((0,20),(40,75))]))
