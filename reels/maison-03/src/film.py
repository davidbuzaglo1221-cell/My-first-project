"""film.py p t1,t2 | film.py out.mp4 a b   cuts on the beat; clips in clips/<name>.mp4"""
import sys; sys.path.insert(0,'ch')
from tl import *
import cv2,numpy as np,os,subprocess
from PIL import Image,ImageDraw,ImageFont
W,H,F=1080,1920,30
# start, end, clip, first src second, speed, flags
b=lambda x:x*B
SH=[(0,b(1.5),'gran',.5,1.25,'p'),(b(1.5),b(2.5),'air',.3,1.3,''),(b(2.5),b(3.5),'pile',.1,1.3,'s'),
(b(3.5),b(4.1),'pile',1.4,-2.6,'r'),(b(4.1),b(4.6),'air',1.6,-3,'r'),(b(4.6),b(5),'gran',1.8,-3,'r'),
(b(5),b(7),'skid',0,1.5,'s'),(b(7),b(9.5),'cop',.1,1.25,''),(b(9.5),b(11),'men',.1,1.4,'s'),(b(11),b(13),'fruit',.1,1.4,'s'),(b(13),b(15.5),'radio',.1,1.2,''),
(b(15.5),b(18),'gran',0,1.3,''),(b(18),b(20.5),'air',0,.75,''),(b(20.5),b(22),'land',.1,1.5,'s'),(b(22),T0,'pile',0,1.3,'s'),
(T0,T0+2.42,'L_d1',0,1,'z'),(T0+2.42,T0+3.86,'L_v3',0,1,'z'),(T0+3.86,T0+5.3,'open',0,.5,'zv'),(T0+5.3,T0+5.92,'pile',1.5,.6,''),
(T0+5.92,T0+6.88,'L_v1',0,1,'z'),(T0+6.88,T0+8.42,'L_v0',0,1,'z'),(T0+8.42,T1,'L_v4',0,1,'z'),
(T1,T1+b(2),'fade',.1,1.4,'p'),(T1+b(2),T1+b(4),'fade3',0,.8,'p'),(T1+b(4),END,'hero',0,1,'z'),(END,DUR+1,None,0,1,'')]
if len(sys.argv)>3 or True:
    SH=[s for s in SH if s[5]!='F']; 
    for i in range(len(SH)-1): SH[i]=SH[i][:1]+(SH[i+1][0],)+SH[i][2:]
C={}
def clip(n):
    if n not in C:
        p=f'hd/{n}.mp4' if os.path.exists(f'hd/{n}.mp4') else f'clips/{n}.mp4'; v=cv2.VideoCapture(p); fp=v.get(5) or 24; L=[]
        while 1:
            k,x=v.read()
            if not k: break
            h,w=x.shape[:2]; cw=min(w,h*9/16); ch=cw*16/9; x=x[int((h-ch)/2):int((h+ch)/2),int((w-cw)/2):int((w+cw)/2)]; L.append(x)
        C[n]=(L,fp)
        if len(C)>4: C.pop(next(iter(C)))
    return C[n]
def src(n,s):
    L,fp=clip(n); q=np.clip(s*fp,0,len(L)-1.001); i=int(q); f=q-i; a=L[i].astype('f4'); 
    if .3<f<.7: a=(a+L[min(i+1,len(L)-1)])/2
    elif f>=.7: a=L[min(i+1,len(L)-1)].astype('f4')
    return a/255
yy,xx=np.mgrid[0:H,0:W].astype('f4'); V=(1-.24*np.clip(((xx/W-.5)/.75)**2+((yy/H-.5)/.75)**2,0,1))[...,None]
rg=np.random.default_rng(3); GR=[cv2.resize(rg.normal(0,1,(H//2,W//2)).astype('f4'),(W,H))[...,None]*.018 for _ in range(8)]
def up(x,z=1,dx=0,dy=0,rot=0):
    h,w=x.shape[:2]; s=W/w*z; M=cv2.getRotationMatrix2D((w/2,h/2),rot,s); M[0,2]+=W/2-w/2+dx; M[1,2]+=H/2-h/2+dy
    y=cv2.warpAffine(x,M,(W,H),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT); y=y+.55*(y-cv2.GaussianBlur(y,(0,0),1.6)); return np.clip(y,0,1)
def txt(t,f,sz,rtl=True,w=W):
    Fo=ImageFont.truetype(f'font/{f}.ttf',sz); k={'direction':'rtl'} if rtl else {}; i=Image.new('L',(W,300)); d=ImageDraw.Draw(i); q=d.textbbox((0,0),t,font=Fo,**k); d.text(((W-q[2]+q[0])/2-q[0],150-(q[1]+q[3])/2),t,font=Fo,fill=255,**k); return np.array(i,'f4')/255
IV=(.97,.95,.90);GO=(1.,.80,.36);RD=(1.,.27,.2)
CP=[(0,b(1.75),'מה יש במזוודה הזאת?!','H900',92,IV,1390),(b(1.75),b(3.5),'ולמה כולם רוצים אותה?!','H900',84,GO,1390),(b(3.5),b(5),'דקה קודם','H900',120,IV,960),
(b(7)+.05,b(9.4),'"אף אחד לא נוגע במזוודה!"','H900',74,RD,1400),(b(13)+.05,b(15.45),'"היא אצל הסבתא!"','H900',84,IV,1400),(b(15.6),b(17.9),'"איזו סבתא?!"','H900',92,GO,1400)]
DV=[(.25,1.10,'הלו.'),(.78,1.3,'היי. היי.'),(1.30,2.40,'זו חבילה שלי.'),(2.44,3.84,'מי הסכים לכם לגעת בה?'),(5.98,6.85,'אתה יודע מה?'),(6.95,8.40,'אם כבר הגעת עד לכאן,'),(8.50,9.52,'לפחות תצא מכאן'),(9.52,10.38,'כמו שצריך.')]
DV[0]=(.25,.78,'הלו.')
for s,e,t in DV: CP.append((T0+s,T0+e,t,'H900',78,GO,1420))
CP=[(s,e,txt(t,f,z),c,y) for s,e,t,f,z,c,y in CP]; LG=txt('MAISON DE BUZAGLO','bodoni',82,False); SB=txt('הסבתא כבר קבעה תור.','H900',72)
def put(x,m,c,cy,o=1,sc=1):
    if sc!=1: m=cv2.warpAffine(m,cv2.getRotationMatrix2D((W/2,150),0,sc),(W,300))
    r=x[int(cy)-150:int(cy)+150]; ol=np.clip(cv2.GaussianBlur(cv2.dilate(m,np.ones((9,9))),(0,0),2.5)*1.3,0,1)[...,None]*o; r*=1-.82*ol; r[:]=r*(1-m[...,None]*o)+np.array(c[::-1],'f4')*m[...,None]*o
def frame(t):
    s=[k for k in SH if k[0]<=t+1e-6][-1]; t0,t1,n,a,sp,fl=s; u=t-t0; q=u/(t1-t0)
    if n is None:
        x=np.zeros((H,W,3),'f4'); g=np.exp(-(((xx-W/2)/520)**2+((yy-900)/420)**2)); x+=g[...,None]*np.array([.03,.05,.085],'f4'); e=min(1,u/.12); k=1+.05*max(0,1-u/.5)
        put(x,LG,(.95,.88,.74),880,e,k); x[968:970,W//2-int(110*min(1,u/.6)):W//2+int(110*min(1,u/.6))]=np.array([.5,.72,.9]); put(x,SB,IV,1045,np.clip((u-.45)/.3,0,1)); return np.clip(x+GR[int(t*F)%8]*.6,0,1)
    x=src(n,a+u*sp); z=1.02; dx=dy=ro=0
    if u<.17 and 'r' not in fl: z+=.10*(1-u/.17)**2 if t<T0 or t>=T1 else .03*(1-u/.17)
    if 'z' in fl: z+=.07*q
    if 'p' in fl: z+=.12*q
    if 's' in fl and u<.4: k=16*(1-u/.4); dx=k*np.sin(u*95); dy=k*np.cos(u*83); ro=.5*(1-u/.4)*np.sin(u*70)
    if 'v' in fl: dx+=3*np.sin(t*190); dy+=3*np.cos(t*173)
    if 'f' in fl: x=x[:,::-1].copy()
    x=up(x,z+abs(ro)*.02+(.02 if dx else 0),dx,dy,ro)
    x=np.clip(x,0,1); x=x**(.70 if T0<=t<T1 else .80); x=x*x*(3-2*x)*.30+x*.70; g=x.mean(-1,keepdims=True); x=g+(x-g)*.94; x=x*np.array([1.03,1,.985],'f4') if t<T0 else x*np.array([.96,1,1.04],'f4'); x*=V
    if 'r' in fl:
        x=np.dstack([np.roll(x[...,0],9,1),x[...,1],np.roll(x[...,2],-9,1)]); o=(yy*.012+t*9)%1; x+=(.10*(np.abs(o-.5)<.05))[...,None]
        for c in range(3): y=int((t*2.7+c*.37)%1*(H-60)); x[y:y+46]=np.roll(x[y:y+46],70-50*c,1)+.07
    if u<.05 and t>.1 and (t<T0 or t>=T1): x=x+.16
    if 0<=t-T1<.1: x=x+.3
    for s_,e_,m,c,y in CP:
        if s_<=t<e_: k=min(1,(t-s_)/.09); put(x,m,c,y,k,.88+.12*k)
    return np.clip(x+GR[int(t*F)%8],0,1)
if __name__=='__main__':
    if sys.argv[1]=='p':
        for q in sys.argv[2].split(','): cv2.imwrite(f'ch/f_{float(q):05.2f}.jpg',(frame(float(q))*255).astype('u1'))
    else:
        i0,i1=int(sys.argv[2]),min(int(DUR*F),int(sys.argv[3])); p=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r {F} -i - -c:v libx264 -preset medium -threads 2 -crf 17 -pix_fmt yuv420p {sys.argv[1]}',shell=True,stdin=subprocess.PIPE)
        for i in range(i0,i1): p.stdin.write((frame(i/F)*255).astype('u1').tobytes())
        p.stdin.close(); p.wait()
