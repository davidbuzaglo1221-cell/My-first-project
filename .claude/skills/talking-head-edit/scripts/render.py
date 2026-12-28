import sys,os,json,random
from gfx import *
import caps
from off import OFF as OFFf
cv2.setNumThreads(1)
P=json.load(open("plan.json")); T=P["T"]; ST=P["start"]; N=len(T); TAIL=42; NT=N+TAIL; S=1.75; HX,HY=540,940
MO={int(f[:5]) for f in os.listdir("mo") if f.endswith("jpg")}
CA=caps.build(); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
G=lambda cx,cy,r,ry=None:np.exp(-(((xx-cx)/r)**2+((yy-cy)/(ry or r))**2))
LAMP=G(860,560,560,640); LAMP2=G(120,1000,420,700); TOP=np.clip((yy-0)/620,0,1)**.8*.22+.78; VIG=1-.24*np.clip(((xx-540)/760)**2+((yy-960)/1250)**2,0,1.3)
SIDE=np.clip(.86+.26*(xx/W),0,2)
rg=np.random.default_rng(3); GR=[cv2.resize(rg.normal(0,1,(H//2+8,W//2+8)).astype(np.float32),None,fx=2,fy=2)[:H,:W] for _ in range(5)]
DU=[(rg.uniform(0,W),rg.uniform(0,H),rg.uniform(4,13),rg.uniform(8,30),rg.uniform(0,6.3)) for _ in range(26)]
def disc(r): 
    n=int(r*2+4); y,x=np.mgrid[0:n,0:n]-n/2; return np.clip(r-np.hypot(x,y),0,1.5).astype(np.float32)/1.5
DS=[cv2.GaussianBlur(disc(d[2]),(0,0),1.6) for d in DU]
HERO=[]
def hero(t0,t1,items): HERO.append((t0,t1,items))
hero(1.02,4.3,[(spr("זה רשמי","frank",290,CREAM,.85,.35),470)])
hero(7.84,8.5,[(spr("עצמאי","frank",330,CREAM,.85,.35),500)])
hero(10.18,11.72,[(spr("דוד בוזגלו","frank",236,CREAM,.85,.35),440),(spr("ספר גברים","heebo8",92,AMB,.95,.1),640)])
hero(22.56,24.28,[(spr("בול","frank",430,CREAM,.85,.45),470)])
hero(43.86,44.56,[(spr("אין","frank",250,CREAM,.85,.35),360),(spr("ניחושים","frank",290,AMB,.85,.45),590)])
PH={k:cv2.imread(f"card_{k}.png") for k in "abcd"}; CD={k:card(v,w) for (k,v),w in zip(PH.items(),(400,400,440,400))}
CTA=[(num("<רחוב>","12",196),1330),(spr("<עיר>","heebo8",92,AMB,.9,.2),1478)]
nm=cv2.imread("name.png",-1); nm=cv2.resize(nm,(760,int(760*nm.shape[0]/nm.shape[1])),interpolation=cv2.INTER_AREA).astype(np.float32)/255; NA=np.pad(nm[...,3],40); NC=np.pad(nm[...,:3]*nm[...,3:],((40,40),(40,40),(0,0))); NS=cv2.GaussianBlur(NA,(0,0),14); NC=NC+NS[...,None]*np.float32((.10,.2,.32)); NAL=np.clip(NA+(1-NA)*NS*.6,0,1)
WS={}
def wspr(t,em,act): 
    k=(t,em,act)
    if k not in WS: WS[k]=spr(t,"frank" if em else "heebo8",132 if em else 92,AMB if (em or act) else CREAM,.95,.28 if em else 0)
    return WS[k]
TIP=[(7.80,1180),(7.9,995),(8.03,1010),(8.15,985),(8.28,915),(8.4,800),(8.53,655),(8.65,540),(8.78,405),(8.9,270),(9.03,150),(9.2,-80)]
tip=lambda t:float(np.interp(t,[a for a,_ in TIP],[b for _,b in TIP]))
random.seed(5); STARS=[]
for q in range(74):
    b=7.85+1.3*q/74; STARS.append((b,tip(b)+random.uniform(-30,60),1300+random.uniform(-110,240),random.uniform(-40,60),random.uniform(10,120),random.choice((13,18,24,34)),random.uniform(.5,1.25)))
for q in range(16): STARS.append((9.0+random.uniform(0,2.8),random.uniform(120,960),random.uniform(1210,1560),0,-12,random.choice((14,20,30)),random.uniform(.5,.9)))
HJ=json.load(open("H.json")); PLA=cv2.imread("plA.png"); PLC=cv2.imread("plA_clean.png"); PLM=cv2.GaussianBlur(cv2.imread("plM.png",0),(0,0),4)
def hom(v,n):
    L=HJ[v]; Q=np.float32([x[1] for x in L]); g=np.median(np.float32([x[2] for x in L]),0)
    if v!="C": q=np.median(Q,0)
    else:
        ns=np.float32([x[0] for x in L]); w=np.exp(-((ns-n)/7.)**2)+1e-9; q=(Q*w[:,None,None]).sum(0)/w.sum()
    return cv2.getPerspectiveTransform(np.float32([[230,480],[700,480],[230,1000],[700,1000]]),q.astype(np.float32)),g
SC={}
def plates(v,n):
    if v in SC: return SC[v]
    H0,g=hom(v,n); w=lambda x:cv2.warpPerspective(x,H0,(720,1280),borderMode=cv2.BORDER_REPLICATE); r=(np.clip(w(PLC).astype(np.float32)*g,0,255),cv2.warpPerspective(PLM,H0,(720,1280)).astype(np.float32)/255,np.clip(w(PLA).astype(np.float32)*g,0,255).astype(np.int16))
    if v!="C": SC[v]=r
    return r
RNG=np.random.default_rng(11); NB=np.interp(np.arange(4000)/4000*40,np.arange(41),RNG.uniform(0,1,41)); NB=np.clip((cv2.GaussianBlur(NB[None].astype(np.float32),(0,0),22)[0]-.38)/.34,0,1)
RU=(xx*.60+yy*.80)*.62+700; RF=np.clip(1.15-np.hypot((xx-1250)/1250,(yy+80)/1750),0,1)**1.1
def rays(rt):
    b=.5*NB[np.clip(RU+rt*9,0,3999).astype(np.int32)]+.5*NB[np.clip(RU*1.35-rt*6+300,0,3999).astype(np.int32)]; return b.astype(np.float32)*RF
PLATE=cv2.imread('src/A/%05d.jpg'%T[0][2]).astype(np.int16)
SR={r:star(r) for r in(13,14,18,20,24,30,34)}
OP=json.load(open("plan_old.json")); CS=next(i for i,x in enumerate(P["S"]) if x[0]=="C")
def clock(i):
    s,v,n=T[i]; src=n/60; k=i-ST[s]; q=P["S"][s]
    if v=="E":
        if not q[4]: return 20.278
        v,src=q[4][0],q[4][1]+k/30
    if s==FZ[-1]: return 20.2
    if v=="C": return 44.77+(i-ST[CS])/30
    for (ov,a,b,sp),st in zip(OP["S"],OP["start"]):
        if ov==v and a-.02<=src<=b+.02: return st/30+max(0,src-a)/sp
    raise SystemExit((s,v,src))
FZ=[i for i,x in enumerate(P["S"]) if x[0]=="A" and x[3]<.1]; NF=lambda i:ST[i+1]-ST[i]
PK=dict(zip(FZ,("a","b","d","c",None)))
POS=dict(a=(800,590),b=(280,590),d=(540,1490),c=(540,430)); ROT=dict(a=3,b=-3,d=-2,c=2)
BIG={k:card(PH[k],470 if k!="d" else 450,rot=ROT[k]) for k in PH}
EM={}
def eimg(n):
    n=min(max(n,9),105); im=cv2.resize(cv2.imread(f"src/E/{n:05d}.jpg"),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    a=cv2.resize(cv2.imread(f"src/E/{n:05d}.png",0),(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; a=np.clip((a-.05)/.88,0,1)*ss((n-32)/8)+(1-ss((n-32)/8))
    g=im.mean(2,keepdims=True); q=cv2.resize(1-a,(W//4,H//4))+1e-3; h=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); b=cv2.GaussianBlur(h*q[...,None],(0,0),20)/cv2.GaussianBlur(q,(0,0),20)[...,None]; b=cv2.resize(b,(W,H)); b=b.mean(2,keepdims=True)**1.6
    bg=b*(.42+.40*LAMP+.4*rays(n/30))[...,None]*np.float32((.66,.86,1.03)); f=g+(im-g)*.80; f=np.clip(f,0,1)**1.35; f=f*f*(3-2*f)*.35+f*.65; f=f*SIDE[...,None]*np.float32((.84,.91,.95))*(.82+.18*ss((n-30)/12))
    ab=cv2.GaussianBlur(a,(0,0),9); rim=np.clip(a-np.roll(ab,-13,1),0,1)*a; rim[:,-24:]=0; f+=(rim*.4)[...,None]*np.float32((.3,.62,1)); A=a[...,None]; return bg*(1-A)+f*A
CHK=None
def pw(t,pts): return float(np.interp(t,[p[0] for p in pts],[p[1] for p in pts]))
def frame(f):
    i=min(f,N-1); s,v,n=T[i]; t=clock(i)+(f-i)/30; rt=f/30; src=n/60; k=i-ST[s]; fz=s in PK
    if v=="E": 
        out=eimg(n//2); z=1+.05*(i-ST[s])/60; end=0; a=np.zeros((H,W),np.float32); out*=VIG[...,None]
        return post(out,a,f,t,rt,1.,0.,0.,i,s,v,src,k)
    if i in MO:
        a=cv2.imread(f"mo/{i:05d}.png",0); im=cv2.imread(f"mo/{i:05d}.jpg"); c=next(c for c in ST if c-2<=i<=c+1); o=OFFf(c-3)
    else: a=cv2.resize(cv2.imread(f"src/{v}/{n:05d}.png",0),(720,1280),interpolation=cv2.INTER_CUBIC); im=cv2.imread(f"src/{v}/{n:05d}.jpg"); o=OFFf(i)
    if i<=80 and s<=2:
        ch=cv2.imread('ent/%05d.png'%ST[1],0); ch[:740]=0
        a=(ch*ss((rt-1.08)/.06)).astype(np.uint8) if s==0 else cv2.imread(f'ent/{i:05d}.png',0)
        if 0<i-ST[1]<11: a=np.maximum(a,ch)
    else:
        nc,lb,stt,_=cv2.connectedComponentsWithStats((cv2.resize(a,(180,320))>70).astype(np.uint8)); keep=np.zeros((320,180),np.uint8)
        for q in range(1,nc):
            if stt[q,4]>260: keep[lb==q]=255
        keep=cv2.GaussianBlur(cv2.dilate(keep,np.ones((5,5),np.uint8)),(0,0),1.5); a=(a*(cv2.resize(keep,(720,1280)).astype(np.float32)/255)).astype(np.uint8)
    pc,pm,PLATE=plates(v,n); a0=a.copy()
    if v in "AB" and i>80 and i not in MO:
        d=np.abs(im.astype(np.int16)-PLATE).max(2).astype(np.uint8)
        if 1:
            q=((PLATE.max(2)>105)&(cv2.GaussianBlur(d,(0,0),2)<22)).astype(np.float32); q[:480]=0; q[1060:]=0; iq=im.astype(np.int16); sk=((iq[...,2]>90)&(iq[...,2]-iq[...,0]>22)&(iq[...,1]<.92*iq[...,2])).astype(np.uint8); q[cv2.morphologyEx(cv2.morphologyEx(sk,cv2.MORPH_OPEN,np.ones((9,9),np.uint8)),cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))>0]=0; a=(a*(1-cv2.GaussianBlur(q,(0,0),1.5))).astype(np.uint8)
    if v in "AB":
        z=im.astype(np.float32); rd=((z[...,2]>60)&(z[...,1]<z[...,2]*.45)&(z[...,0]<z[...,2]*.55)).astype(np.uint8)*255; rd[:860]=0; rd[1080:]=0; rd[:,:470]=0
        rd=cv2.dilate(cv2.morphologyEx(rd,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)),np.ones((9,9),np.uint8)); a=(a.astype(np.float32)*(1-cv2.GaussianBlur(rd,(0,0),1.2)/255.)).astype(np.uint8)
    if v in "AB" and i>80:
        core=cv2.dilate(cv2.morphologyEx((a>110).astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(2,(41,41))),np.ones((3,3),np.uint8)); pu=np.clip(PLATE,0,255).astype(np.uint8); kk=np.ones((11,11),np.uint8); lo=cv2.erode(pu,kk).astype(np.int16)-14; hi=cv2.dilate(pu,kk).astype(np.int16)+14; iz=im.astype(np.int16)
        z=(((iz>=lo)&(iz<=hi)).all(2)&(core==0)&(a>8)).astype(np.uint8); z[:480]=0; z[900:]=0; skin=(iz[...,2]>105)&(iz[...,2]-iz[...,0]>28)&(iz[...,1]>.55*iz[...,2])&(iz[...,1]<.88*iz[...,2]); z[cv2.morphologyEx(skin.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))>0]=0
        z=cv2.morphologyEx(z,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); z=cv2.dilate(z,np.ones((5,5),np.uint8))*(core==0)
        a=(a*(1-cv2.GaussianBlur(z.astype(np.float32),(0,0),1.3))).astype(np.uint8); nl,lb,stt,_=cv2.connectedComponentsWithStats((a>50).astype(np.uint8))
        for c in range(1,nl):
            if stt[c,4]<2600: a[cv2.dilate((lb==c).astype(np.uint8),np.ones((7,7),np.uint8))>0]=0
    if v in "AB" and i>80:
        iq=im.astype(np.int16); sk=((iq[...,2]>70)&(iq[...,2]-iq[...,0]>16)&(iq[...,1]<.94*iq[...,2])&(iq[...,1]>.5*iq[...,2])&(a0>170)).astype(np.uint8); sk=cv2.morphologyEx(sk,cv2.MORPH_OPEN,np.ones((13,13),np.uint8)); sk=cv2.morphologyEx(sk,cv2.MORPH_CLOSE,np.ones((41,41),np.uint8))
        nl,lb,stt,_=cv2.connectedComponentsWithStats(sk)
        for c in range(1,nl):
            if stt[c,4]<3500: sk[lb==c]=0
        g0=cv2.GaussianBlur(sk.astype(np.float32),(0,0),1.2); a=np.maximum(a,(a0*g0)).astype(np.uint8)
    if CHK is not None: CHK[0]=(im,a0,a); raise StopIteration
    bgs=(im*(1-pm[...,None])+pc*pm[...,None]).astype(np.uint8)
    hx,hy,s2=(500,720,1.72) if v=="C" else (HX,HY,S); 
    ox=min(max(o[0],hx/s2+1),720-(W-hx)/s2-1); oy=max(min(o[1],1280-(H-hy)/s2-1),hy/s2+1)
    if v=="C": 
        M=cv2.getRotationMatrix2D((ox,oy),-3.5,s2); M[0,2]+=hx-ox; M[1,2]+=hy-oy
    else: M=np.float32([[s2,0,hx-ox*s2],[0,s2,hy-oy*s2]])
    bgs=cv2.warpAffine(bgs,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255
    im=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255; a=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255
    a=np.clip((a-.07)/.86,0,1); im=np.clip(im,0,1); im=np.clip(im+.55*(im-cv2.GaussianBlur(im,(0,0),2.2)),0,1)
    # light cues: 0..1 room lamp, mood (cold)
    lv=pw(t,[(0,.46),(1.0,.46),(1.08,.25),(1.12,1.3),(1.20,.6),(1.28,1.35),(1.6,1.),(24.2,1),(24.7,.74),(34.75,.68),(34.95,1.45),(35.6,1.05),(50.4,1),(50.8,.8),(53,.8),(54.2,.5)])
    cold=.7*pw(t,[(24.2,0),(24.8,1),(34.7,1),(34.95,0)]); lv*=1+.02*math.sin(rt*2.1)
    if fz: lv*=1-.22*ss(k/4)*(1-ss((k-NF(s)+4)/4))
    # background: the real room, tidied, in warm side light
    h2=cv2.resize(bgs,(W//4,H//4),interpolation=cv2.INTER_AREA); q=cv2.resize(1-a,(W//4,H//4),interpolation=cv2.INTER_AREA)+1e-3; sg=1.5
    bl=cv2.GaussianBlur(h2*q[...,None],(0,0),sg)/cv2.GaussianBlur(q,(0,0),sg)[...,None]; bg=cv2.resize(bl,(W,H),interpolation=cv2.INTER_CUBIC)
    if s<=1: q=.85*(1-ss((i-ST[1])/9)); bg=bg*(1-q)+bgs*q
    B,Gc,R=cv2.split(np.clip(bg,0,1)); gr=np.clip(Gc-np.maximum(R,B),0,1); Gc=Gc-.55*gr; R=R+.12*gr; g=.11*B+.55*Gc+.34*R
    sat=.86-.25*cold; bg=cv2.merge([g+(B-g)*sat,g+(Gc-g)*sat,g+(R-g)*sat]); bg=np.clip(bg,0,1)**1.28
    RY=rays(rt)*min(lv,1.2)*(1-.75*cold); gain=(.66+.28*LAMP+.95*RY)*lv*TOP; tint=np.float32((.70,.885,1.05))*(1-cold)+np.float32((.92,.95,.95))*cold
    bg=bg*(gain[...,None]*tint)+(RY*.12)[...,None]*np.float32((.42,.74,1))
    out=bg
    # behind-the-person layer
    for t0,t1,it in HERO:
        if t0<=t<=t1+.2:
            for j,((c,al,w),y) in enumerate(it):
                p=(t-t0-.07*j)/.42; e=eo(p); op=min(1,max(0,p*3))*(1-ss((t-t1)/.18)); fit=min(1,1000/w)
                sw=np.arange(c.shape[1])[None]-np.arange(c.shape[0])[:,None]*.45; gl=np.clip(1-np.abs(sw-((t-t0-.30-.07*j)/.62*(w+420)-160))/95,0,1)**2; c=c+(gl*(al>.97)*.55)[...,None].astype(np.float32)*np.float32((.70,.88,1)) if gl.max()>0 else c
                ty=y==640; put(out,c,al,HX,y+(0 if ty else (1-e)*70),fit*(1 if ty else 1.10-.10*e+.012*(t-t0)),op if not ty else float(t<t1+.1),a,(xx>HX+w/2+10-(w+20)*min(1,max(0,int((t-10.92)*24)/16))).astype(np.float32) if ty else None)
    cards=[]; VFQ=[]
    pj=s if fz else (s-1 if s-1 in PK and k<4 and P["S"][s][0]=="A" else None)
    if pj is not None:
        key=PK[pj]; kk=i-ST[pj]; n0=NF(pj)
        if key and kk>=1:
            e=min(1,(kk/4)**.6); go=ss((kk-n0+1)/4); C,al=BIG[key]; x,y=POS[key]; dr=.0016*kk
            sc=(1.42-.42*e+dr)*(1-.35*go); op=min(1,kk/2)*(1-go); y2=y+(60 if key=="d" else -50)*go
            if kk<n0:
                z=eo((kk-1)/7); hw,hh=(C.shape[1]-180)*.5*(1.42-.30*z)+0,(C.shape[0]-180)*.5*(1.36-.27*z); L=46; vf=np.zeros((H,W),np.float32); y3=y2
                for sx in(-1,1):
                    for sy in(-1,1):
                        X,Y=x+sx*hw,y3+sy*hh; cv2.polylines(vf,[(np.float32([(X-sx*L,Y),(X,Y),(X,Y-sy*L)])*16).astype(np.int32)],False,1.,3,cv2.LINE_AA,4)
                VFQ.append(vf*(1 if key=='d' else 1-a)*min(1,kk/3)*(1-ss((kk-n0+5)/4))*.9)
            (cards.append((C,al,x,y2,sc,op)) if key=="d" else put(out,C,al,x,y2,sc,op,a))
        elif key is None and kk>=2 and fz:
            g=ss((kk-13)/12); e=min(1,((kk-1)/5)**.6); im2=eimg(int(9+kk)); w=int(430+(W-430)*g); hh=int(w*1.25+(H-W*1.25)*g)
            cx,cy=290+(540-290)*g,500+(960-500)*g; src2=im2 if g>.98 else im2[int((1-g)*200):int((1-g)*200)+int(W*(hh/w))]
            C,al=card2(src2,w,hh,int(26*(1-g)),g); cards.append((C,al,cx,cy,(1.3-.3*e) if g==0 else 1,min(1,(kk-1)/2)))
    if 29.72<=t<34.86:   # the mirror: his own live reflection
        e=eo((t-29.8)/.45)*(1-ss((t-34.55)/.25)); m=cv2.flip(im[640:1240,300:780],1); mg=m.mean(2,keepdims=True); m=(mg+(m-mg)*.35)*np.float32((.80,.86,.90))*.85
        C,al=card(cv2.GaussianBlur(m,(0,0),1.2),340); 
        gl=np.clip(1-np.abs((np.arange(al.shape[1])[None]-np.arange(al.shape[0])[:,None]*.5)-(t-29.8)*330+60)/70,0,1)[...,None]*.10*(al>.97)[...,None]
        put(out,C+gl.astype(np.float32),al,212,560+(1-e)*60,.9+.1*e,e,a)
    # person: keep the skin real, shape the light
    B,Gc,R=cv2.split(im); g=.11*B+.59*Gc+.3*R; sat=1.02-.45*cold
    fg=cv2.merge([g+(B-g)*sat,g+(Gc-g)*sat,g+(R-g)*sat]); fg=np.clip(fg,0,1); fg=fg*fg*(3-2*fg)*.42+fg*.58
    kl=(.50+.56*min(lv,1.15)); warm=np.float32((.93,.985,1.02))*(1-cold)+np.float32((.98,.98,.97))*cold
    fg=fg*(SIDE*kl)[...,None]*warm
    ab=cv2.GaussianBlur(a,(0,0),9); rim=np.clip(a-np.roll(ab,-13,1),0,1)*a; rim[:,-24:]=0; rim=cv2.GaussianBlur(rim,(0,0),2); fg+=(rim*.42*min(lv,1.2)*(1-.8*cold))[...,None]*np.float32((.30,.62,1))
    A=a[...,None]; 
    fg=fg*(1+.24*RY)[...,None]+(RY*.028)[...,None]*np.float32((.42,.74,1)); out=out*(1-A)+fg*A
    # face-structure lines
    if v=='B' and 40.7<=t<=41.72 and str(i) in LM: faceline(out,i,t,o,ox,oy)
    out*=VIG[...,None]
    for C,al,X,Y,sc,op in cards: put(out,C,al,X,Y,sc,op)
    for vf in VFQ: out=out*(1-.35*cv2.GaussianBlur(vf,(0,0),3))[...,None]; out+=vf[...,None]*np.float32((.80,.93,1))
    return post(out,a,f,t,rt,lv,cold,0,i,s,v,src,k)
BEATS=[(1.12,.05),(8.0,.0)]; WHIP=(); LEAK=()
def post(out,a,f,t,rt,lv,cold,end,i,s,v,src,k):
    # camera feel
    z=1.; 
    for b,amt in BEATS:
        d=rt-b
        if 0<=d<.6: z+=amt*math.exp(-d*8)*min(1,d*30+.35)
    if s in PK: z+=.028*eo(k/26)
    if z>1.0008: M=np.float32([[z,0,HX*(1-z)],[0,z,860*(1-z)]]); out=cv2.warpAffine(out,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); a=cv2.warpAffine(a,M,(W,H))
    for c in WHIP:
        d=i-ST[c]
        if -3<=d<=3: q=(1-abs(d+.0 if d>=0 else d+1)/4.); kn=int(170*q)|1; out=cv2.blur(out,(kn,1)) if kn>3 else out
    for c in LEAK:
        d=(i-ST[c]+5)/22.
        if 0<d<1: cxl=W*(1.35-1.7*d); lk=np.exp(-((xx+.35*(yy-900)-cxl)/330)**2)*math.sin(math.pi*d); out+=lk[...,None].astype(np.float32)*np.float32((.10,.30,.62))*.75
    if s in PK and 0<k<5: q=int(9*(1-k/5.)); out[...,2]=np.roll(out[...,2],q,1); out[...,0]=np.roll(out[...,0],-q,1)
    # bloom + dust
    sm=cv2.resize(out,(W//4,H//4),interpolation=cv2.INTER_AREA); out+=.20*cv2.resize(cv2.GaussianBlur(np.clip(sm-.52,0,1),(0,0),13),(W,H))*np.float32((.7,.9,1.1))
    for (x,y,r,sp,ph),d in zip(DU,DS):
        X=int((x+18*math.sin(rt*.5+ph)-60)%(W+40)-20); Y=int((y-sp*rt)%(H+40)-20); h,w=d.shape
        if 0<=X<W-w and 0<=Y<H-h: out[Y:Y+h,X:X+w]+=(d*(1-.65*a[Y:Y+h,X:X+w])*(.07+.05*math.sin(rt*1.3+ph))*min(lv,1)*(1-.7*cold))[...,None]*np.float32((.45,.75,1))
    if s in PK and k<4: out+=(.55,.34,.16,.06)[k]*np.float32((.82,.93,1))
    if v=="B" and s and P["S"][s-1][0]=="E" and k<4: out+=(.4,.2,.1,.04)[k]*np.float32((.4,.7,1))
    end=ss((f-N+4)/14)
    if end>0: out=cv2.GaussianBlur(out,(0,0),.1+16*end)*(1-.45*end)
    # captions
    for L,t0,t1 in CA:
        if not t0<=t<t1: continue
        cy=1400 if len(L)>1 else 1450
        if 16.2<=t0<16.6: cy=1640
        ex=ss((t-t1+.08)/.08)
        yc=cy-10+64*(len(L)-1); out*=(1-.46*ss((t-t0)/.15)*(1-ex)*np.exp(-(np.abs(xx-HX)/430)**4-(np.abs(yy-yc)/(105+60*(len(L)-1)))**4))[...,None]
        for li,row in enumerate(L):
            sp=[wspr(w.replace(',',''),em,False) for w,em,_ in row]; gap=24; tot=sum(x[2] for x in sp)+gap*(len(row)-1); fit=min(1,930/tot); x=HX+tot*fit/2; y=cy+li*128
            for wi,(w,em,ts) in enumerate(row):
                w=w.replace(',','')
                nx=[q[2] for r2 in L for q in r2 if q[2]>ts]; act=t<(min(nx) if nx else t1) and not em
                c,al,ww=wspr(w,em,act); z=(t-ts+.04)/.2; e=eo(z)
                put(out,c,al,x-ww*fit/2,y+(1-e)*34-ex*16,fit*(1.14-.14*e),min(1,max(0,z*2.2))*(1-ex)); x-=(ww+gap)*fit
    if v=="C" and src>=7.80:
        sr=src+(f-i)/30 if i<N-1 else 10.5+(f-i)/30; tx=tip(sr); m=np.clip((xx-tx)/70,0,1) if sr<9.25 else None
        out*=1-.42*np.clip((yy-1130)/220,0,1)[...,None]*ss((sr-7.8)/.4)*(1-.5*end)
        for (c,al,w),y in CTA: put(out,c,al,HX,y-190*end,min(1,1000/w)*(1+.03*ss((sr-9.2)/2)),1,None,m)
        for b,x,y,vx,vy,r,lf in STARS:
            z=(sr-b)/lf
            if 0<=z<1: c,al=SR[r]; put(out,c,al,x+vx*z*lf,y-190*end+vy*z*lf+60*(z*lf)**2*(vy>0),.25+math.sin(math.pi*min(1,z*1.2+.08))*.95,1-z**2)
    if end>0: put(out,NC,NAL,HX,700,.92+.08*eo(end),end)
    out+=GR[f%5][...,None]*.011*(1-.3*out.mean())
    out=np.clip(out,0,None); out=np.where(out>.8,.8+.2*np.tanh((out-.8)/.2),out)
    return (np.clip(out,0,1)*255+.5).astype(np.uint8)
LM=json.load(open("lm.json")) if os.path.exists("lm.json") else {}
OV=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10]
LN=[OV,[10,168,4,152],[234,50,4,280,454],[127,107,336,356],[172,152,397],[33,133],[362,263]]
def faceline(out,i,t,o,ox,oy):
    p=[((x-ox)*S+HX,(y-oy)*S+HY) for x,y in LM[str(i)]]; k=eo((t-40.7)/.5); op=1-ss((t-41.55)/.15); g=np.zeros((H,W),np.float32)
    for l in LN:
        q=np.float32([p[j] for j in l]); m=max(2,int(len(q)*k+.5)) if len(q)>2 else 2
        cv2.polylines(g,[(q[:m]*16).astype(np.int32)],False,1.,2,cv2.LINE_AA,4)
    for j in (10,152,234,454,172,397,4,127,356): cv2.circle(g,(int(p[j][0]),int(p[j][1])),6,1.,-1,cv2.LINE_AA)
    g=(np.clip(g,0,1)*.5+cv2.GaussianBlur(g,(0,0),7)*.9)*op; out+=g[...,None]*np.float32((.42,.74,1))
def newt(u): return next((i/30 for i in range(N) if T[i][1]!="E" and i>30 and clock(i)>=u-.001),0)
BEATS=[(1.12,.055)]+[(newt(u),.045) for u in (7.86,10.2,22.58,43.88)]+[(ST[i]/30,.05) for i in PK]+[(ST[32]/30,.055)]
WHIP=(CS,); LEAK=(24,32,CS)
if __name__=="__main__":
    if sys.argv[1]=="t":
        fs=[int(float(x)*30) for x in sys.argv[3:]]; r=[]
        for f in fs: c=cv2.resize(frame(f),(360,640),interpolation=cv2.INTER_AREA); cv2.putText(c,f"{f/30:.1f}",(6,22),0,.6,(0,255,255),2); r.append(c)
        w=6; r+=[r[0]*0]*(-len(r)%w); cv2.imwrite(sys.argv[2],np.vstack([np.hstack(r[k:k+w]) for k in range(0,len(r),w)]))
    else:
        import subprocess; a,b,o=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
        p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r","30","-i","-","-c:v","libx264","-preset","veryfast","-crf","12","-pix_fmt","yuv420p","-threads","1",o],stdin=subprocess.PIPE)
        for f in range(a,min(b,NT)): p.stdin.write(frame(f).tobytes())
        p.stdin.close(); p.wait(); print(o,"ok")
