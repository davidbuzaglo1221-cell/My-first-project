# v7: the real footage, never cut out and re-pasted. Camera is locked, so the crop per shot is fixed.
import sys,os,json,random
from gfx import *
import caps
from off import OFF as OFFf
cv2.setNumThreads(1)
P=json.load(open("plan.json")); SG=P["S"]; T=P["T"]; ST=P["start"]; N=len(T); TAIL=72; NT=N+TAIL; HX=540
OP=json.load(open("plan_old.json")); CS=next(i for i,x in enumerate(SG) if x[0]=="C"); FZ=[i for i,x in enumerate(SG) if isinstance(x[3],str)]; NF=lambda s:(ST+[N])[s+1]-ST[s]
PK=dict(zip(FZ,("a","b","d","c",None))); CA=caps.build(); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def pw(t,p): return float(np.interp(t,[a for a,_ in p],[b for _,b in p]))
# --- framing: (centre x, top y, width) in source pixels; every cut alternates wide / closer so a jump reads as a second camera
BASE=dict(A=(305,150,600),B=(384,205,600),C=(330,128,584))
TIGHT={3,5,7,9, 28,30,32,34,36}
HEAD=dict(A=(300,650),B=(384,700))
def crop(s,v):
    cx,y,w=BASE[v]
    if s in TIGHT and v in HEAD: hx,hy=HEAD[v]; k=.885; return hx+(cx-hx)*k,hy+(y-hy)*k-4,w*k
    return cx,y,w
# --- tidying: clean wall only where the clutter is, only where he is not
HJ=json.load(open("H.json")); PLA=cv2.imread("plA.png"); PLC=cv2.imread("plA_clean.png"); PM=np.zeros((1280,720),np.uint8)
for p in ([(40,0),(200,0),(345,120),(322,218),(238,222),(50,85)],[(322,55),(392,55),(360,190),(322,190)],[(541,560),(720,520),(720,1080),(578,1080),(578,1036),(478,1036),(478,905),(500,880),(528,870),(532,830),(541,815)]): cv2.fillPoly(PM,[np.int32(p)],255)
PM=cv2.GaussianBlur(cv2.dilate(PM,np.ones((5,5),np.uint8)),(0,0),2.5)
SC={}
def plates(v):
    if v not in SC:
        L=HJ[v]; q=np.median(np.float32([x[1] for x in L]),0); g=np.median(np.float32([x[2] for x in L]),0); M=cv2.getPerspectiveTransform(np.float32([[230,480],[700,480],[230,1000],[700,1000]]),q.astype(np.float32)); w=lambda x:cv2.warpPerspective(x,M,(720,1280),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        SC[v]=(np.clip(w(PLC)*g,0,255).astype(np.float32),cv2.warpPerspective(PM,M,(720,1280)).astype(np.float32)/255,np.clip(w(PLA)*g,0,255).astype(np.float32))
    return SC[v]
def person(im,m,pl,v):
    d=cv2.GaussianBlur(np.abs(im.astype(np.float32)-pl).max(2),(0,0),1.3); dark=(pl.max(2)<70)&(im.max(2)<70)
    p=m*np.where(dark,1,ss((d-9)/14)); p=np.maximum(p,ss((d-38)/22)*cv2.dilate(m,np.ones((25,25),np.uint8)))
    p=cv2.morphologyEx(p.astype(np.float32),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)); q=cv2.morphologyEx((p>.4).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,lb,sv,_=cv2.connectedComponentsWithStats(q)
    red=((im[...,2]>55)&(im[...,1]<.45*im[...,2])&(im[...,0]<.55*im[...,2])).astype(np.uint8); red[:860]=0; red[:,:470]=0; red=cv2.dilate(cv2.morphologyEx(red,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)),np.ones((9,9),np.uint8)); p=p*(1-red)
    keep=np.isin(lb,[k for k in range(1,n) if sv[k,4]>1500]).astype(np.float32); p=p*cv2.dilate(keep,np.ones((5,5),np.uint8))
    # sleeve = one big smooth shape: drop what sticks out (broom, hooks) and even the outline; keep skin exactly as is
    big=cv2.morphologyEx((np.maximum(p,m*(p>.15))>.45).astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(21,21))); big=cv2.morphologyEx(big,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(61,61)))
    big=ss((cv2.GaussianBlur(big.astype(np.float32),(0,0),6)-.36)/.28)
    iz=im.astype(np.int16); sk=((iz[...,2]>75)&(iz[...,2]-iz[...,0]>16)&(iz[...,1]<.93*iz[...,2])&(iz[...,1]>.5*iz[...,2])).astype(np.uint8); sk=cv2.morphologyEx(sk,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); sk=cv2.GaussianBlur(cv2.dilate(sk,np.ones((7,7),np.uint8)).astype(np.float32),(0,0),1.5)
    return np.maximum(cv2.GaussianBlur(big,(0,0),.8),cv2.GaussianBlur(p,(0,0),.9)*sk)
_c={}
def source(s,v,n):
    if (v,n) in _c: return _c[v,n]
    im=cv2.imread(f"src/{v}/{n:05d}.jpg"); m=cv2.resize(cv2.imread(f"src/{v}/{n:05d}.png",0),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
    if v in "AB":
        e=f"ent/{next((i for i in range(ST[1],ST[3]) if T[i][2]==n),-1):05d}.png"
        if s==0: m*=0
        elif s<=2 and EN.get(n) is not None and os.path.exists(EN[n]): m=cv2.imread(EN[n],0).astype(np.float32)/255
        c,k,pl=plates(v); p=person(im,m,pl,v) if s else m; k=(k*(1-p))[...,None]; im=(im*(1-k)+c*k)
    _c.clear(); _c[v,n]=(im.astype(np.float32),m); return _c[v,n]
OT=json.load(open("../plan.json")); EN={OT["T"][i][2]:f"ent/{i:05d}.png" for i in range(OT["start"][1],OT["start"][2]+4)}
def warp(x,s,v,cr=None):
    cx,y,w=cr or crop(s,v); k=W/w; return cv2.warpAffine(x,np.float32([[k,0,HX-cx*k],[0,k,-y*k]]),(W,H),flags=cv2.INTER_LANCZOS4 if x.ndim==3 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
# --- light: static warm key and soft shafts from the right; nothing travels
RNG=np.random.default_rng(11); NB=np.clip((cv2.GaussianBlur(np.interp(np.arange(4000)/100,np.arange(41),RNG.uniform(0,1,41))[None].astype(np.float32),(0,0),26)[0]-.40)/.30,0,1)
RU=(xx*.60+yy*.80)*.62+700; RAY=NB[np.clip(RU,0,3999).astype(int)].astype(np.float32)*np.clip(1.2-np.hypot((xx-1250)/1150,(yy+80)/1500),0,1)
KEY=np.exp(-(((xx-1000)/760)**2+((yy-520)/900)**2)); VIG=1-.26*np.clip(((xx-540)/760)**2+((yy-960)/1250)**2,0,1.3)
def light(im,m,lv,cold,br):
    im=np.clip(im/255,0,1); B,G_,R=cv2.split(im); gr=np.clip(G_-np.maximum(R,B)-.015,0,1); G_=G_-.62*gr; R=R+.10*gr; B=B-.02*gr
    im=cv2.merge([B,G_,R]); g=(im@np.float32((.11,.55,.34)))[...,None]; im=g+(im-g)*(1.0-.38*cold)
    sm=cv2.GaussianBlur(cv2.resize(m,(270,480),interpolation=cv2.INTER_AREA),(0,0),15); sm=cv2.resize(sm,(W,H),interpolation=cv2.INTER_CUBIC); ry=RAY*(1-.8*cold)*br
    room=(.46+.40*KEY+.95*ry); him=(.98+.24*xx/W+.16*ry); f=(room*(1-sm)+him*sm)*lv*VIG
    im=np.clip(im,0,1)**(1.10-.06*sm[...,None]); wb=np.float32((.64,.89,1.11))*(1-cold)+np.float32((.94,.96,.96))*cold; wh=np.float32((.86,.965,1.05))*(1-cold)+np.float32((.97,.98,.98))*cold
    s3=sm[...,None]; im=im*f[...,None]*(wb*(1-s3)+wh*s3); im+=(ry*.085*(1-.65*sm)*lv)[...,None]*np.float32((.42,.74,1)); return im
def finish(o,f):
    b=cv2.GaussianBlur(o,(0,0),1.6); o=o+(o-b)*.38
    s=cv2.resize(o,(W//4,H//4),interpolation=cv2.INTER_AREA); return o+.13*cv2.resize(cv2.GaussianBlur(np.clip(s-.60,0,1),(0,0),14),(W,H))*np.float32((.75,.92,1.08))
def eimg(n):
    im=cv2.imread(f"src/E/{min(n,109):05d}.jpg"); m=cv2.imread(f"src/E/{min(n,109):05d}.png",0); m=cv2.resize(m,(W,H)).astype(np.float32)/255; im=cv2.resize(im,(W,H)).astype(np.float32)
    k=np.interp(n,[37,57,100],[1.0,1.32,1.46]); cx,cy=np.interp(n,[37,57,100],[540,640,640]),np.interp(n,[37,57,100],[960,1010,1060]); M=np.float32([[k,0,540-cx*k],[0,k,960-cy*k]])
    M[0,2]=np.clip(M[0,2],W-W*k,0); M[1,2]=np.clip(M[1,2],H-H*k,0); im=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC); m=cv2.warpAffine(m,M,(W,H))
    im=np.clip(im/255,0,1)**1.32; g=im@np.float32((.11,.55,.34)); g=g[...,None]; im=(g+(im-g)*.80)*np.float32((.90,.965,1.0))*.93; return im*(1-.75*(1-VIG))[...,None]   # natural skin: neutral white balance, no orange
# --- time: new frame -> old caption clock
def clock(i):
    s,v,n=T[i]; src=n/60; k=i-ST[s]; q=SG[s][4]
    if v=="E":
        if not q: return 20.278
        v,src=q[0],q[1]+k/30
    elif s==FZ[-1]: src+=min(k/30,.53)
    if v=="C": return 44.77+COLD(src)
    best=None
    for (ov,a,b,sp),st in zip(OP["S"],OP["start"]):
        if ov!=v: continue
        if a-.02<=src<=b+.02: return st/30+max(0,src-a)/sp
        if b<src: best=(st+(b-a)/sp*30)/30
    return best or 0
def COLD(x):
    o=0
    for v,a,b,sp,_ in SG[CS:]:
        if x<=b+.001: return o+max(0,x-a)/sp
        o+=(b-a)/sp
    return o
LK=[next(i for i,x in enumerate(SG) if x[0]=='B')]; LK+=[LK[0]+1 if SG[LK[0]+1][1]>SG[LK[0]][2]+.5 else LK[0]+2,CS]
def newt(u): return next((i/30 for i in range(N) if T[i][1]!="E" and i>30 and clock(i)>=u-.001),0)
def newt2(u): return next((i/30 for i in range(N) if (i>30 or u<1) and clock(i)>=u-.001),(N-1)/30)
FIXT=[("כאן",14.4,14.9,14.90),("כאן",16.2,16.7,16.63),("גם",18,19,18.50),("פה",18,19,18.82),("למעלה",20,22,21.07),("לא",38.2,38.4,38.12)]   # onsets measured on the finished voice
def fixt(w,x): return next((v for a,lo,hi,v in FIXT if a==w and lo<=x<=hi),x)
def capnew():
    o=[]
    for L,t0,t1 in CA:
        L2=[[(w,em,fixt(w,newt2(ts))) for w,em,ts in row] for row in L]; o.append([L2,L2[0][0][2]-.05,newt2(t1)])
    for a,b in zip(o,o[1:]): a[2]=min(a[2],b[1])
    return o
CN=capnew()
HERO=[]
# --- his work, full screen: one portrait with the lines of the face, then three results on the promise
FULL=[("a",45.70,47.93,(550,0)),("b",52.80,53.34,(560,0)),("c",53.34,53.76,(520,0)),("d",53.76,54.60,(600,40))]
LINES=[[(782,462),(745,436),(699,421),(640,421),(594,426),(562,436),(548,470),(538,506),(505,520),(471,526)],[(362,690),(358,760),(366,838),(396,898),(446,938),(500,964),(556,982),(604,986),(640,972)]]
_F={}
UP=dict(a=300,b=385,c=235,d=290)
def fimg(k,cx,y0):
    if k not in _F:
        im=cv2.imread(f"../ph/photo-{k}.png"); hh=im.shape[0]-y0*2; hh=min(hh,int(im.shape[1]*16/9)); ww=hh*9/16; x0=min(max(cx-ww/2,0),im.shape[1]-ww); K=1.10*W/ww
        im=cv2.warpAffine(im,np.float32([[K,0,-x0*K],[0,K,-y0*K]]),(int(W*1.10),int(H*1.10)),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT).astype(np.float32)/255
        im+=(im-cv2.GaussianBlur(im,(0,0),2.2))*.45; g=(im@np.float32((.11,.55,.34)))[...,None]; im=np.clip(g+(im-g)*.88,0,1)*np.float32((.93,.985,1.02))
        if k=="d":
            B,G_,R_=cv2.split(im); g=im@np.float32((.11,.55,.34)); bad=((g<.26)&((R_>1.32*G_+.012)|(B>1.06*G_+.008))).astype(np.float32); bad[1000:]=0; bad=cv2.GaussianBlur(cv2.dilate(bad,np.ones((5,5),np.uint8)),(0,0),3)*np.clip((.34-g)/.08,0,1); im=im+(g[...,None]*np.float32((.90,.98,1.08))-im)*bad[...,None]
        _F[k]=(np.clip(im,0,1),x0,K)
    return _F[k]
def full(out,rt):
    for k,a,b,(cx,y0) in FULL:
        if not a<=rt<b+.17: continue
        nxt=any(abs(b-q[1])<.02 for q in FULL)
        if nxt and rt>=b: continue
        u=(rt-a)/(b-a); im,x0,K=fimg(k,cx,y0); im=im.copy()
        if k=="a":
            ov=np.zeros((*im.shape[:2],1),np.float32)
            for j,l in enumerate(LINES):
                p=ss((rt-a-.10-.50*j)/.75); q=np.float32([((x-x0)*K,(y-y0)*K) for x,y in l]); 
                t_=np.linspace(0,1,len(q)); tt=np.linspace(0,1,160); c=np.stack([np.interp(tt,t_,q[:,0]),np.interp(tt,t_,q[:,1])],1); c=cv2.GaussianBlur(c.astype(np.float32),(1,0),1e-6+0,sigmaY=5,borderType=cv2.BORDER_REPLICATE); m_=max(2,int(160*p)); 
                if p>0:
                    o1=np.zeros(im.shape[:2],np.float32); cv2.polylines(o1,[np.int32(c[:m_]*8)],False,1.,3,cv2.LINE_AA,3); e_=c[m_-1]; cv2.circle(o1,(int(c[0][0]),int(c[0][1])),7,1.,-1,cv2.LINE_AA); cv2.circle(o1,(int(e_[0]),int(e_[1])),7,1.,-1,cv2.LINE_AA); ov[...,0]=np.maximum(ov[...,0],o1)
            gl=cv2.GaussianBlur(ov[...,0],(0,0),9)[...,None]; im=im*(1-.95*ov)+ov*.95*np.float32((.55,.83,1.0))+gl*.55*np.float32((.30,.62,1.0))
        z=(1.0+.055*u)/1.10*(1+.05*(1-eo((rt-a)/.22))); hw,hh=im.shape[1]/2,im.shape[0]/2; im=cv2.warpAffine(im,np.float32([[z,0,W/2-hw*z],[0,z,H/2-hh*z-UP[k]]]),(W,H),flags=cv2.INTER_AREA if z<.9 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        im*=(1-.8*(1-VIG))[...,None]*(1-.985*ss((yy-1200)/(640)))[...,None]
        op=(.6 if (rt-a)*30<.9 and not any(abs(a-q[2])<.02 for q in FULL) else 1.)   # photo after photo: never let the shot under them flash through
        if rt>=b: op=.35 if (rt-b)*30<.9 else 0.
        fl_=(.30,.14,.05)[int((rt-a)*30+.01)] if (rt-a)*30<2.95 else 0
        out=out*(1-op)+im*op*(1+fl_)
    return out
def hero(t0,t1,it): HERO.append((t0,t1,it))
hero(1.02,3.9,[(spr("זה רשמי","frank",290,CREAM,.9,.25),420)]); hero(7.84,8.5,[(spr("עצמאי","frank",330,CREAM,.9,.25),430)])
hero(10.18,11.72,[(spr("השם","frank",236,CREAM,.9,.25),380),(spr("ספר גברים","heebo8",92,AMB,.95,.1),570)]); hero(22.56,24.28,[(spr("בול","frank",400,CREAM,.9,.3),420)])
hero(43.86,44.56,[(spr("אין","frank",210,CREAM,.9,.25),290),(spr("ניחושים","frank",270,AMB,.9,.3),500)])
CD={k:card(cv2.imread(f"card_{k}.png"),dict(a=400,b=400,c=390,d=330)[k],rot=dict(a=3,b=-3,d=-2,c=2)[k]) for k in "abcd"}; POS=dict(a=(850,440),b=(230,440),c=(540,380),d=(560,1425))
nm=cv2.imread("name.png",-1); nm=cv2.resize(nm,(760,int(760*nm.shape[0]/nm.shape[1])),interpolation=cv2.INTER_AREA).astype(np.float32)/255; NAL=np.pad(nm[...,3],40); NC=np.pad(nm[...,:3]*nm[...,3:],((40,40),(40,40),(0,0)))
BOOK=spr('לקביעת תור שלחו הודעה','heebo8',74,CREAM,.9,.12)
CTA=[(num("הרחוב","00",196),1295),(spr("העיר","heebo8",92,AMB,.9,.2),1440)]
WS={}
def wspr(t,em,act):
    k=(t,em,act)
    if k not in WS: WS[k]=spr(t,"frank" if em else "heebo8",132 if em else 92,AMB if (em or act) else CREAM,.95,.2 if em else 0)
    return WS[k]
TIP=[(7.80,1180),(7.9,995),(8.03,1010),(8.15,985),(8.28,915),(8.4,800),(8.53,655),(8.65,540),(8.78,405),(8.9,270),(9.03,150),(9.2,-80)]
OFC=json.load(open("../faceC.json"))["f"]
def tip(t):   # finger position measured on the source, moved into the present framing
    x=float(np.interp(t,[a for a,_ in TIP],[b for _,b in TIP])); ox=float(TRC[int(min(t*60,690))]); cx,_,w=BASE["C"]; return ((x-540)/1.75+ox-cx)*W/w+540
_k=sorted(int(a) for a in OFC); TRC=cv2.GaussianBlur(np.interp(np.arange(700),_k,[OFC[str(k)][0] for k in _k]).astype(np.float32)[None],(0,0),7)[0]
random.seed(5); STARS=[(7.85+1.3*q/60,tip(7.85+1.3*q/60)+random.uniform(-30,60),1262+random.uniform(-110,240),random.uniform(-40,60),random.uniform(10,120),random.choice((13,18,24,34)),random.uniform(.5,1.25)) for q in range(60)]
SR={r:star(r) for r in(13,18,24,34)}
def frame(f):
    i=min(f,N-1); s,v,n=T[i]; k=i-ST[s]; t=clock(i)+(f-i)/30; rt=f/30; src=n/60; cold=.58*pw(t,[(24.2,0),(24.9,1),(34.7,1),(34.95,0)]); m=None
    if v=="E": out=eimg(n//2); lv=1
    else:
        im,m0=source(s,v,n); im=warp(im,s,v); m=np.clip(warp(m0,s,v),0,1); lv=pw(rt,[(0,.60),(1.0,.55),(1.08,.24),(1.12,1.2),(1.20,.6),(1.28,1.25),(1.7,1)]) if rt<1.8 else 1; lv*=pw(t,[(24.2,1),(24.9,.86),(34.7,.80),(34.9,1.12),(35.5,1)])
        lm=m if s else np.zeros_like(m)+np.exp(-(((xx-540)/420)**4+((yy-1300)/520)**4))*.6
        out=light(im,lm,lv,cold,pw(t,[(34.7,1),(35,1.35),(37,1)]))
    out=finish(out,f)
    if 45<rt<55: out=full(out,rt)
    for t0,t1,it in HERO:
        if v!="E" and t0<=t<=t1+.2:
            for j,((c,al,w),y) in enumerate(it):
                p=(t-t0-.07*j)/.36; e=eo(p); op=min(1,max(0,p*2.5))*(1-ss((t-t1)/.18)); put(out,c,al,HX,y+(1-e)*46,min(1,1000/w)*(1.06-.06*e),op,m if s<=2 and s else None)
    pj=s if s in PK else (s-1 if s-1 in PK and k<7 and SG[s][0]=="A" else None)
    if pj is not None:
        key=PK[pj]; kk=i-ST[pj]; n0=NF(pj)
        if key:
            e=eo((kk+1)/6); go=ss((kk-n0+1)/7); C,al=CD[key]; x,y=POS[key]; op=min(1,(kk+1)/3)*(1-go); x2=x+(170 if key=="a" else -170 if key=="b" else 0)*go; y2=y+(120 if key=="d" else -120 if key=="c" else 0)*go
            put(out,C,al,x2,y2,1.16-.16*e,op)
        else:
            g=ss((kk-13)/15); im2=eimg(int(round(float(np.interp(kk,[0,13,n0],[27,27,9+n0]))))); e=eo((kk+1)/7); w=int(430+(W-430)*g); hh=int(w*1.25+(H-W*1.25)*g); cx,cy=250+290*g,470+490*g; y0=int((1-g)*60); C,al=card2(im2[y0:y0+int(W*hh/w)] if g<.98 else im2,w,hh,int(26*(1-g)),g); put(out,C,al,cx,cy,1.16-.16*e if g==0 else 1,min(1,(kk+1)/3))
        if s in PK and k<4: a=(.9,.5,.22,.08)[k]; out=out*(1+a)+.05*a*np.float32((.7,.9,1))
    for c0 in LK:   # soft warm light passing the lens over a change of scene
        d=f-ST[c0]
        if -5<=d<=8: a=ss((d+6)/6) if d<0 else 1-ss(d/9); cxl=1250-95*(d+5); out+=(a*.62*np.exp(-((xx+.35*(yy-960)-cxl)/560)**2))[...,None]*np.float32((.38,.70,1))+a*.10*np.float32((.5,.8,1))
    end=ss((f-N+4)/14)
    if end>0: out=cv2.GaussianBlur(out,(0,0),.1+16*end)*(1-.5*end)
    for L,t0,t1 in CN:
        if not t0<=rt<t1 or (s==FZ[-1] and k>20) or (v=='C' and src>=7.80): continue
        cy=1320 if len(L)>1 else 1365
        CX=HX
        if 18<=t0<19: cy=1400; CX=235
        ex=ss((rt-t1+.08)/.08); yc=cy-10+64*(len(L)-1); out*=(1-.42*ss((rt-t0)/.15)*(1-ex)*np.exp(-(np.abs(xx-CX)/430)**4-(np.abs(yy-yc)/(105+60*(len(L)-1)))**4))[...,None]
        for li,row in enumerate(L):
            sp=[wspr(w.replace(',',''),em,False) for w,em,_ in row]; tot=sum(x[2] for x in sp)+24*(len(row)-1); fit=min(1,930/tot); x=CX+tot*fit/2; y=cy+li*128
            for w,em,ts in row:
                w=w.replace(',',''); nx=[q[2] for r2 in L for q in r2 if q[2]>ts]; act=ts-.04<=rt<(min(nx) if nx else t1) and not em; c,al,ww=wspr(w,em,act); z=(rt-ts+.04)/.16; e=eo(z)
                put(out,c,al,x-ww*fit/2,y,fit*(1+.05*math.sin(math.pi*min(1,max(0,z*.7)))),(.42+.58*min(1,max(0,z*2.2)))*min(1,(rt-t0+.034)/.1)*(1-ex)); x-=(ww+24)*fit
    if v=="C" and src>=7.80:
        sr=src+(f-i)/30 if i<N-1 else 10.5+(f-i)/30; tx=tip(sr); ma=np.clip((xx-tx)/70,0,1) if sr<9.25 else None
        out*=1-.42*np.clip((yy-1130)/220,0,1)[...,None]*ss((sr-7.8)/.4)*(1-.5*end)
        for (c,al,w),y in CTA: put(out,c,al,HX-35,y-190*end,min(1,810/w),1,None,ma)
        for b,x,y,vx,vy,r,lf in STARS:
            z=(sr-b)/lf
            if 0<=z<1: c,al=SR[r]; put(out,c,al,x+vx*z*lf,y-190*end+vy*z*lf+60*(z*lf)**2,.25+math.sin(math.pi*min(1,z*1.2+.08))*.95,1-z**2)
    if end>0:
        z_=eo((f-N-14)/12); put(out,*BOOK[:2],HX-35,1440+24*(1-z_),1,z_)
    if end>0: put(out,NC,NAL,HX,700,.94+.06*eo(end),end)
    out=np.clip(out,0,None); out=np.where(out>.82,.82+.18*np.tanh((out-.82)/.18),out); return (np.clip(out,0,1)*255+.5).astype(np.uint8)
if __name__=="__main__":
    if sys.argv[1]=="t":
        r=[]
        for x in sys.argv[3:]: c=cv2.resize(frame(int(float(x)*30+.5)),(360,640),interpolation=cv2.INTER_AREA); cv2.putText(c,x,(6,22),0,.6,(0,255,255),2); r.append(c)
        r+=[r[0]*0]*(-len(r)%6); cv2.imwrite(sys.argv[2],np.vstack([np.hstack(r[k:k+6]) for k in range(0,len(r),6)]))
    elif sys.argv[1]=="r":
        import subprocess; a,b,o=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
        p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r","30","-i","-","-c:v","libx264","-preset","veryfast","-crf","12","-pix_fmt","yuv420p","-threads","1",o],stdin=subprocess.PIPE)
        for f in range(a,min(b,NT)): p.stdin.write(frame(f).tobytes())
        p.stdin.close(); p.wait()
    elif sys.argv[1]=="m":   # motion strip: every frame, from each start time
        R=[]
        for x in sys.argv[3:]: a=int(float(x)*30); R.append(np.hstack([cv2.resize(frame(a+j),(216,384),interpolation=cv2.INTER_AREA) for j in range(12)]))
        cv2.imwrite(sys.argv[2],np.vstack(R))
