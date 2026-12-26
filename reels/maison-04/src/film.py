"""film.py p t1,t2 | film.py out.mp4 a b : re-cut of the owner's generated film, his recorded voice drives the picture timing"""
import sys,os,cv2; cv2.setNumThreads(1)
import numpy as np,subprocess
from PIL import Image,ImageDraw,ImageFont
W,H,F=1080,1920,24; V=2.95+.8  # length of cold open + rewind
# dialogue anchor: source seconds -> seconds of his recording
M=14.0+V  # film time where the dialogue block starts
SEG=[(0,.75,6.15,6.95,''),(.75,1.6,8.55,9.4,''),(1.6,2.95,11.05,12.35,''),(2.95,3.25,9.6,8.0,'r'),(3.25,3.5,6.9,5.2,'r'),(3.5,V,3.0,.1,'r'),(V,V+14.0,0,14.0,'')]
K=[(14.0,0),(14.12,.12),(14.66,.65),(15.08,1.17),(15.88,2.27),(16.04,2.36),(17.34,3.82),(17.5,4.0)]
for (a,b),(c,d) in zip(K,K[1:]): SEG.append((M+b,M+d,a,c,'d'))
CT=503/24
O=M+4.0; SEG+=[(O,O+4.3,17.5,CT-1/24,'d'),(O+4.3,O+5.3,CT,CT+1,''),(O+5.3,O+6.3,536/24,545.5/24,'c'),(O+6.3,O+4.3+28.1-CT,CT+2,28.1,''),(O+4.3+28.1-CT,O+4.3+30.6-CT,28.1,28.1,'e')]; X=O+4.3; DUR=X+30.6-CT; EC=X+28.1-CT
C={}
def raw(i):
    i=int(np.clip(i,1,720))
    if i not in C:
        c=cv2.resize(cv2.imread(f'gem/src/{i:04d}.jpg'),(W,H),interpolation=cv2.INTER_LANCZOS4).astype('f4'); x=(c+.55*(c-cv2.GaussianBlur(c,(0,0),1.6))).clip(0,255).astype('u1'); C[i]=x
        if len(C)>8: C.pop(next(iter(C)))
    return C[i]
DI=cv2.DISOpticalFlow_create(1); gx,gy=np.meshgrid(np.arange(W,dtype='f4'),np.arange(H,dtype='f4')); FL={}
def flow(i):
    if i not in FL:
        g=[cv2.cvtColor(cv2.resize(raw(k),(540,960)),6) for k in(i,i+1)]; f=lambda a,b:cv2.resize(DI.calc(a,b,None),(W,H))*2
        FL[i]=(f(g[0],g[1]),f(g[1],g[0]))
        if len(FL)>3: FL.pop(next(iter(FL)))
    return FL[i]
CUT=[118,243,336,528,552,588]
def src(s,mc):
    q=s*24+1; i=int(q); f=q-i
    if not mc or f<.08 or f>.92: return raw(round(q)).astype('f4')/255
    a,b=flow(i); A=cv2.remap(raw(i),(gx-a[...,0]*f).astype('f4'),(gy-a[...,1]*f).astype('f4'),1,borderMode=1).astype('f4'); B=cv2.remap(raw(i+1),(gx-b[...,0]*(1-f)).astype('f4'),(gy-b[...,1]*(1-f)).astype('f4'),1,borderMode=1).astype('f4'); return (A*(1-f)+B*f)/255
def txt(t,f,sz):
    Fo=ImageFont.truetype(f'font/{f}.ttf',sz); k={'direction':'rtl'}; i=Image.new('L',(W,300)); d=ImageDraw.Draw(i); q=d.textbbox((0,0),t,font=Fo,**k); assert q[2]-q[0]<940,t; d.text(((W-q[2]+q[0])/2-q[0],150-(q[1]+q[3])/2),t,font=Fo,fill=255,**k); return np.array(i,'f4')/255
IV=(.98,.96,.92);GO=(1.,.84,.45)
CP=[(0,1.55,'מה יש במזוודה הזאת?!','H900',92,IV),(1.6,2.92,'ולמה כולם רוצים אותה?!','H900',84,GO),(2.97,V,'דקה קודם','H900',128,IV),
(V+.02,V+1.95,'תתפסו אותי אם אתם יכולים, בנים!','H700',62,IV),(V+2.9,V+3.55,'תעצרי!','H700',74,IV),(V+3.75,V+4.85,'המזוודה שלי!','H700',74,IV),(V+6.45,V+7.95,'אל תתנו לה לברוח!','H700',72,IV),
(M+.12,M+.63,'הלו.','H700',78,GO),(M+.65,M+1.15,'היי, היי.','H700',78,GO),(M+1.17,M+2.3,'זו חבילה שלי.','H700',78,GO),(M+2.36,M+3.9,'מי הסכים לכם לגעת בה?','H700',78,GO),
(O+.1,O+.95,'אתה יודע מה?','H700',78,GO),(O+1.0,O+2.5,'אם כבר הגעת עד לכאן,','H700',78,GO),(O+2.58,O+3.6,'לפחות תצא מכאן','H700',78,GO),(O+3.6,O+4.3,'כמו שצריך.','H700',86,GO)]
CP=[(s,e,txt(t,f,z),c,960 if t=='דקה קודם' else 1440) for s,e,t,f,z,c in CP]
def put(x,m,c,cy,o,sc):
    if sc!=1: m=cv2.warpAffine(m,cv2.getRotationMatrix2D((W/2,150),0,sc),(W,300))
    r=x[cy-150:cy+150]; ol=np.clip(cv2.GaussianBlur(cv2.dilate(m,np.ones((7,7))),(0,0),4)*1.2,0,1)[...,None]*o; r*=1-.7*ol; r[:]=r*(1-m[...,None]*o)+np.array(c[::-1],'f4')*m[...,None]*o
HIT=[(.05,.6),(1.22,1),(V+2.72,.8),(V+6.2,.6),(V+9.02,1),(V+10.42,1.1)]  # film time, strength
yy=np.arange(H,dtype='f4')[:,None]
def frame(t):
    s=[k for k in SEG if k[0]<=t+1e-6][-1]; t0,t1,a,b,fl=s; q=np.clip((t-t0)/(t1-t0),0,1); st=a+(b-a)*q; x=src(st,fl in 'dc' and fl!='')
    if fl=='e': return card(t-t0)
    # reframe: the tight crop also leaves the stray arm of the scissors shot outside the picture
    cx,cy,cw=(50+14*q,440+10*q,640-14*q) if fl=='c' else (62,0,956)
    x=cv2.warpAffine(x,np.float32([[W/cw,0,-cx*W/cw],[0,W/cw,-cy*W/cw]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=2)
    z=1;dx=dy=0
    for h,k in HIT:
        if 0<=t-h<.35: w=k*(1-(t-h)/.35)**2; dx+=15*w*np.sin((t-h)*95); dy+=15*w*np.cos((t-h)*83); z+=.02*k
    if M+2.33<=t<O: z=1.16; dy=60   # punch in on the question
    if t<2.95 and t-t0<.13: z+=.07*(1-(t-t0)/.13)**2
    if z!=1 or dx or dy:
        A=cv2.getRotationMatrix2D((W/2,H/2),0,z); A[0,2]+=dx; A[1,2]+=dy; x=cv2.warpAffine(x,A,(W,H),flags=2,borderMode=2)
    x=np.clip(x,0,1); c=x*x*(3-2*x); x=.82*x+.18*c; g=x.mean(-1,keepdims=True); x=g+(x-g)*1.05
    if fl=='r':
        x=np.dstack([np.roll(x[...,0],10,1),x[...,1],np.roll(x[...,2],-10,1)]); x=x*.85+(.10*(np.abs((yy*.012+t*9)%1-.5)<.05))[...,None]
        for k in range(3): y=int((t*2.7+k*.37)%1*(H-60)); x[y:y+46]=np.roll(x[y:y+46],80-60*k,1)+.07
    x=np.ascontiguousarray(x,'f4')
    for s_,e_,m,c,y in CP:
        if s_<=t<e_: k=min(1,(t-s_)/.10); put(x,m,c,y,k,.92+.08*k)
    return np.clip(x,0,1)
def lat(t,f,sz,sp=0):
    Fo=ImageFont.truetype(f'font/{f}.ttf',sz); w=sum(Fo.getlength(c)+sp for c in t)-sp; i=Image.new('L',(W,300)); d=ImageDraw.Draw(i); x=(W-w)/2
    for c in t: d.text((x,150),c,font=Fo,fill=255,anchor='lm'); x+=Fo.getlength(c)+sp
    return np.array(i,'f4')/255
NM=lat('MAISON DE BUZAGLO','bodoni',74,4); L1=txt('הסבתא כבר קבעה תור.','H700',62); L2=txt('ואתה?','H900',104)
def card(u):
    x=np.full((H,W,3),.028,'f4'); y=(np.arange(H)-840)[:,None]/900; k=(np.arange(W)-540)[None]/700; x+=(.05*np.exp(-(y*y+k*k)*2))[...,None]*np.array([.6,.8,1.],'f4')
    o=lambda a:float(np.clip((u-a)/.18,0,1)); put(x,NM,IV,800,o(0),1.04-.04*min(1,u/2.4)); put(x,L1,IV,960,o(.35),1)
    if u>1.0: put(x,L2,GO,1110,o(1.0),1+.12*max(0,1-(u-1.0)/.12))
    return np.clip(x,0,1)
if __name__=='__main__':
    if sys.argv[1]=='p': cv2.imwrite('gem/p.jpg',np.vstack([np.hstack([cv2.resize((frame(float(q))*255).astype('u1'),(270,480),interpolation=3) for q in r.split(',')]) for r in sys.argv[2:]]))
    elif sys.argv[1]!='t':
        i0,i1=int(sys.argv[2]),min(int(DUR*F),int(sys.argv[3])); p=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r {F} -i - -c:v libx264 -preset medium -threads 1 -crf 16 -pix_fmt yuv420p {sys.argv[1]}',shell=True,stdin=subprocess.PIPE)
        for i in range(i0,i1): p.stdin.write((frame(i/F)*255).astype('u1').tobytes())
        p.stdin.close(); p.wait()

import json; json.dump(dict(V=V,M=M,O=O,X=X,DUR=DUR,CT=CT,EC=EC),open('gem/t.json','w'))
