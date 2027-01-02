import cv2,numpy as np,json,os,subprocess as S,sys
W,H,FPS=1080,1920,30; E=[]
def src(k,i):
    i=int(round(i))
    if k=='d1': return cv2.imread(f'd1f/{min(i,690)+1:04d}.jpg')
    if k=='d2': return cv2.imread(f'd2f/{min(i,38)+1:04d}.jpg')
    for d in ('mx','cl') if k=='g' else ():
        p=f'{d}/{i:04d}.png'
        if os.path.exists(p): return cv2.imread(p)
    return cv2.imread(f'fr/{i+1:05d}.png')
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
# 3 the shop
seg('in','f',291,296,.20,(140,560,3.3),(200,560,3.3),10,wi=1)
seg('slam','f',318,327,.36,(381,820,1.88),(372,830,1.88),14,hit=1)
seg('box','f',339,358,.72,(360,640,1.0),(420,760,1.25),5,hit=.6)
seg('blink','f',358,371,.50,(505,845,2.5),(505,840,2.8),1)
# 4 David
D('d1',1.02,2.38,(235,596,1.22),(240,584,1.34),4)
D('d1b',2.38,3.28,(245,571,1.5),(245,564,1.6),5)
D('d1c',3.28,4.24,(225,553,1.78),(225,548,1.9),3)
seg('faces','f',356,371,.62,(260,690,2.05),(260,680,2.3),2,hit=.3)
D('d2',4.40,5.97,(215,592,1.26),(215,577,1.42),3)
D('d2b',5.97,6.90,(205,560,1.66),(205,552,1.8),3)
D('d3',6.98,7.80,(215,586,1.32),(215,579,1.4),3)
D('d3b',7.80,8.86,(210,560,1.66),(210,550,1.84),3)
# 5 the box opens
seg('open','f',581,604,.86,(400,800,1.18),(400,760,1.05),2)
seg('clip','f',604,624,.86,(385,830,1.10),(385,840,1.32),1,ease=1)
seg('tilt','f',627,652,.62,(360,640,1.0),(360,640,1.0),2)
seg('guard','g',654,700,1.55,(360,600,1.03),(390,560,1.12),2)
seg('guard2','g',700,727,.95,(400,545,1.16),(420,540,1.22),1)
# 6 you know what
D('y1',15.92,17.06,(225,588,1.3),(230,576,1.44),2)
D('y2',17.16,18.54,(240,592,1.26),(240,581,1.38),3)
D('y3',18.54,19.24,(245,560,1.66),(245,556,1.74),2)
D('y4',19.56,21.50,(245,592,1.26),(245,574,1.46),3)
D('y5',21.50,23.06,(260,599,1.2),(265,579,1.4),3)
# 7 the cut
seg('cut1','f',906,923,.62,(360,640,1.0),(420,520,1.16),3,hit=1)
seg('cut2','f',926,951,.74,(380,560,1.06),(470,560,1.22),4,wi=1)
seg('cut3','f',959,985,.80,(330,620,1.06),(330,560,1.24),4,wi=1)
seg('mir','f',988,1006,.50,(360,640,1.0),(360,600,1.05),2,wi=1)
seg('mir2','f',1006,1029,.90,(330,560,1.05),(300,520,1.34),1,ease=1)
# 8 out
seg('walk','f',1032,1078,1.55,(360,640,1.0),(360,600,1.08),3,hit=1)
seg('walk2','f',1078,1126,1.90,(350,560,1.06),(350,470,1.30),2)
seg('end','d2',4,38,1.75,(330,520,1.20),(345,515,1.42),2,hit=.4)
t=0
for e in E: e['at']=t/FPS; t+=e['n']
T=t/FPS; json.dump(dict(T=T,E=E),open('edl.json','w')); print('total',round(T,2),{e['id']:round(e['at'],2) for e in E})
if __name__=='__main__' and len(sys.argv)>1:
    P,N=int(sys.argv[1]),int(sys.argv[2]); rng=np.random.default_rng(5); yy,xx=np.mgrid[0:H,0:W]; 
    fr=[(e,q) for e in E for q in range(e['n'])]; lo,hi=len(fr)*P//N,len(fr)*(P+1)//N; cv2.setNumThreads(1)
    pr=S.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','11','-pix_fmt','yuv420p',f'part{P}.mp4'],stdin=S.PIPE)
    for g in range(lo,hi):
        e,q=fr[g]; n=e['n']; u=q/max(1,n-1); v=1-(1-u)**2 if e['ease'] else u; im=src(e['k'],e['a']+(e['b']-e['a'])*u)
        cx,cy,z=[a+(b-a)*v for a,b in zip(e['c0'],e['c1'])]; ts=q/FPS
        if e['hit']: z*=1+.10*e['hit']*np.exp(-ts*11)
        A=e['sh']*(1+4*e['hit']*np.exp(-ts*9)); gt=g/FPS
        dx=A*(np.sin(gt*9.1)+.6*np.sin(gt*23.7+1))/1.6; dy=A*(np.sin(gt*7.7+2)+.6*np.sin(gt*19.3))/1.6; rot=.02*A*np.sin(gt*6.3)
        w=720/z; h=1280/z; dx*=.4;dy*=.4; cx=np.clip(cx+dx,w/2,720-w/2); cy=np.clip(cy+dy,h/2,1280-h/2); s=W/w
        M=np.array([[s,0,W/2-s*cx],[0,s,H/2-s*cy]],'f4'); o=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT)
        if e['k'] in('d1','d2'): o=cv2.addWeighted(o,1.25,cv2.GaussianBlur(o,(0,0),2.0),-.25,0)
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
