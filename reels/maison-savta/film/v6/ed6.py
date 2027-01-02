import cv2,numpy as np,json,os,subprocess as S,sys
W,H,FPS=1080,1920,30; E=[]
def src(k,i):
    if k[:2]=='p_':
        import pup; return pup.get(k[2:],i)
    if k=='d2e': return cv2.imread(f'd2e/{min(int(round(i)),95)+1:04d}.jpg')
    i=int(round(i))
    if k=='d1': return cv2.imread(f'd1f/{min(i,690)+1:04d}.jpg')
    if k=='d2': return cv2.imread(f'd2f/{min(i,38)+1:04d}.jpg')
    for d in ('mx','cl') if k=='g' else ():
        p=f'{d}/{i:04d}.png'
        if os.path.exists(p): return cv2.imread(p)
    return cv2.imread(f'fr/{i+1:05d}.png')
def src_p(k,x):
    import pup; return pup.get(k[2:],x)
_d=None
def src2(k,x):
    global _d
    i=int(np.floor(x+1e-6)); f=x-i; a=src(k,i)
    if k[:2]=='p_': return src_p(k,x)
    if f<.04 or k in('d1','d2','d2e'): return src(k,round(x))
    b=src(k,i+1)
    if _d is None: _d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    ga,gb=[cv2.cvtColor(z,cv2.COLOR_BGR2GRAY) for z in(a,b)]
    if abs(ga.astype(int)-gb).mean()>28: return a if f<.5 else b
    F=_d.calc(ga,gb,None); G=_d.calc(gb,ga,None); hh,ww=ga.shape; X,Y=np.meshgrid(np.arange(ww,dtype='f4'),np.arange(hh,dtype='f4'))
    A=cv2.remap(a,X-F[...,0]*f,Y-F[...,1]*f,1,borderMode=1); B=cv2.remap(b,X-G[...,0]*(1-f),Y-G[...,1]*(1-f),1,borderMode=1)
    return cv2.addWeighted(A,1-f,B,f,0)
def seg(id,k,a,b,d,c0,c1=None,sh=0,ease=0,wi=0,fl=0,hit=0):
    """source frames a..b over d seconds; c=(centre x, centre y, zoom) in 720x1280 source"""
    E.append(dict(id=id,k=k,a=a,b=b,n=max(1,int(round(d*FPS))),c0=c0,c1=c1 or c0,sh=sh,ease=ease,wi=wi,fl=fl,hit=hit))
def D(id,t0,t1,c0,c1,sh=2): seg(id,'d1',(t0-.9)*30,(t1-.9)*30,t1-t0,c0,c1,sh)
# 1 hook
seg('hook','g',0,52,1.72,(360,640,1.0),(375,640,1.10),3)
seg('legs','f',60,82,.48,(330,830,1.38),(345,830,1.42),8,wi=1)
seg('crash','f',83,104,.80,(300,815,1.38),(320,815,1.46),12,hit=1)
seg('fell','f',104,123,.62,(262,815,1.38),(215,790,1.62),3)
# rewind
seg('rew','g',122,0,.36,(360,640,1.06),(360,640,1.0),0,fl=2)
# 2 a minute earlier
seg('min','f',126,128,.86,(360,640,1.0),(360,600,1.13),0,ease=1)
seg('ride','f',140,160,.62,(345,772,1.27),(310,772,1.27),4,wi=1)
seg('reach','f',160,184,.74,(300,772,1.27),(290,800,1.36),2)
seg('grab','f',188,216,1.05,(360,640,1.0),(380,560,1.14),3,hit=.4)
seg('catch','g',216,239,.98,(360,640,1.04),(345,600,1.10),5)
seg('trip','g',252,271,.66,(360,640,1.0),(340,660,1.10),6,wi=1)
seg('trip2','g',271,278,.58,(300,760,1.18),(290,800,1.34),8,hit=.8)
def P(id,k,d,c0,c1,t0=0,**o): seg(id,'p_'+k,t0*30,t0*30+d*30-1,d,c0,c1,o.pop('sh',3),**o)
P('flour','flour',1.45,(385,420,1.28),(385,330,1.62),hit=1,sh=5)
P('kiss','kiss',1.12,(360,520,1.12),(380,430,1.36),sh=4,wi=1)
P('glass','glass',1.02,(360,640,1.0),(360,640,1.03),hit=1,sh=8)
P('cream','cream',1.35,(360,480,1.15),(350,400,1.42),sh=2)
P('glass2','glass2',1.45,(360,640,1.0),(360,625,1.05),sh=1)
# 3 the shop
seg('in','f',291,296,.20,(140,560,3.3),(200,560,3.3),10,wi=1)
seg('slam','f',318,327,.36,(381,820,1.88),(372,830,1.88),14,hit=1)
seg('box','f',339,358,.72,(360,640,1.0),(420,760,1.25),5,hit=.6)
seg('blink','f',358,371,.50,(505,845,2.5),(505,840,2.8),1)
# 4 David
D('d1',1.02,2.38,(300,626,1.0),(300,617,1.06),4)
D('d1b',2.38,3.28,(275,609,1.12),(275,602,1.17),5)
D('d1c',3.28,4.24,(275,596,1.22),(275,590,1.28),3)
seg('faces','f',356,371,.62,(260,690,2.05),(260,680,2.3),2,hit=.3)
D('d2',4.40,5.97,(300,626,1.0),(300,616,1.07),3)
D('d2b',5.97,6.90,(275,603,1.16),(275,596,1.22),3)
D('d3',6.98,7.80,(300,620,1.04),(300,614,1.08),3)
D('d3b',7.80,8.86,(275,603,1.16),(275,594,1.24),3)
# 5 the box opens
seg('open','f',581,604,.86,(400,800,1.18),(400,760,1.05),2)
seg('clip','f',604,624,.86,(385,830,1.10),(385,840,1.32),1,ease=1)
seg('tilt','f',627,652,.62,(360,640,1.0),(360,640,1.0),2)
seg('guard','g',654,700,1.55,(360,600,1.03),(390,560,1.12),2)
seg('guard2','g',700,727,.95,(400,545,1.16),(420,540,1.22),1)
# 6 you know what
D('y1',15.92,17.06,(300,626,1.0),(300,617,1.06),2)
D('y2',17.16,18.54,(300,618,1.05),(300,613,1.09),3)
D('y3',18.54,19.24,(275,601,1.18),(275,596,1.22),2)
D('y4',19.56,21.50,(300,622,1.03),(275,611,1.1),3)
D('y5',21.50,23.06,(300,626,1.0),(300,616,1.07),3)
# 7 the cut
seg('cut1','f',906,930,.95,(360,640,1.0),(400,540,1.12),3,hit=1)
seg('cut2','f',933,956,.78,(380,560,1.04),(460,560,1.18),4,wi=1)
seg('cut3','f',962,986,.90,(330,620,1.04),(330,560,1.18),4,wi=1)
seg('mir','f',989,1010,.66,(360,640,1.0),(360,620,1.03),2,wi=1)
seg('mir2','f',1010,1029,1.35,(360,620,1.03),(372,590,1.12),1,ease=1)
# 8 out
seg('walk','f',1032,1078,1.55,(360,640,1.0),(360,600,1.08),3,hit=1)
seg('walk2','f',1078,1126,1.90,(360,640,1.0),(360,610,1.05),2)
seg('end','d2e',0,95,2.35,(345,640,1.0),(400,575,1.12),1,hit=.25)
t=0
for e in E: e['at']=t/FPS; t+=e['n']
T=t/FPS; json.dump(dict(T=T,E=E),open('edl.json','w')); print('total',round(T,2),{e['id']:round(e['at'],2) for e in E})
if __name__=='__main__' and len(sys.argv)>1:
    P,N=int(sys.argv[1]),int(sys.argv[2]); rng=np.random.default_rng(5); yy,xx=np.mgrid[0:H,0:W]; 
    fr=[(e,q) for e in E for q in range(e['n'])]; lo,hi=len(fr)*P//N,len(fr)*(P+1)//N; cv2.setNumThreads(1)
    pr=S.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','11','-pix_fmt','yuv420p',f'part{P}.mp4'],stdin=S.PIPE)
    for g in range(lo,hi):
        e,q=fr[g]; n=e['n']; u=q/max(1,n-1); v=1-(1-u)**2 if e['ease'] else u; x=e['a']+(e['b']-e['a'])*u; im=src2(e['k'],x) if abs(e['b']-e['a'])<.96*n else src(e['k'],x)
        cx,cy,z=[a+(b-a)*v for a,b in zip(e['c0'],e['c1'])]; ts=q/FPS
        if e['hit']: z*=1+.10*e['hit']*np.exp(-ts*11)
        A=e['sh']*(1+4*e['hit']*np.exp(-ts*9)); gt=g/FPS
        dx=A*(np.sin(gt*9.1)+.6*np.sin(gt*23.7+1))/1.6; dy=A*(np.sin(gt*7.7+2)+.6*np.sin(gt*19.3))/1.6; rot=.02*A*np.sin(gt*6.3)
        w=720/z; h=1280/z; dx*=.4;dy*=.4; cx=np.clip(cx+dx,w/2,720-w/2); cy=np.clip(cy+dy,h/2,1280-h/2); s=W/w
        M=np.array([[s,0,W/2-s*cx],[0,s,H/2-s*cy]],'f4'); o=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT)
        if e['k'] in('d1','d2','d2e'): o=cv2.addWeighted(o,1.25,cv2.GaussianBlur(o,(0,0),2.0),-.25,0)
        else: o=cv2.addWeighted(o,1.45,cv2.GaussianBlur(o,(0,0),2.2),-.45,0)
        wb=0
        if e['wi'] and q<3: wb=(160,80,30)[q]                       # whip into the shot
        nx=next((f for f in E if abs(f['at']-(e['at']+n/FPS))<1e-6),None)
        if nx and nx['wi'] and q>=n-2: wb=(60,130)[q-(n-2)]
        if e['id']=='rew': wb=70
        if wb: o=cv2.blur(o,(int(wb),1))
        if e['id']=='rew':
            o=(o.astype('f4')*[1.05,.98,.9]); o[::4]*=.72
            for _ in range(5): yb=rng.integers(0,H-60); o[yb:yb+rng.integers(6,40)]=np.roll(o[yb:yb+1],rng.integers(-90,90),1)*.5+110
            o=np.clip(o,0,255).astype('u1')
        nz=rng.normal(0,2.2,(H//2,W//2)).astype('f4'); nz=cv2.resize(nz,(W,H)); o=np.clip(o.astype('f4')+nz[...,None],0,255).astype('u1')
        pr.stdin.write(o.tobytes())
    pr.stdin.close(); pr.wait()
