"""Comedy inserts: cut-out people moved over their background (head, hands, body), 720x1280."""
import cv2,numpy as np
C={}; Y,X=np.mgrid[0:1280,0:720].astype('f4')
def L(k):
    if k not in C: C[k]=[cv2.imread(f'pu/{k}{s}.png').astype('f4') for s in('','_b')]+[cv2.imread(f'pu/{k}_a.png',0).astype('f4')/255]
    return C[k]
def g(cx,cy,rx,ry,p=4): return np.exp(-((abs(X-cx)/rx)**p+(abs(Y-cy)/ry)**p))
def rot(w,cx,cy,deg,dx=0,dy=0,sc=1):
    a=np.deg2rad(deg); c,s=np.cos(a),np.sin(a); x,y=X-cx,Y-cy; return w*((c*x+s*y)/sc-x-dx),w*((-s*x+c*y)/sc-y-dy)
def comp(k,mx,my,bg,bl=0):
    im,_,a=L(k); U,V=(X+mx).astype('f4'),(Y+my).astype('f4'); f=cv2.remap(im,U,V,1,borderMode=1); m=cv2.remap(a,U,V,1,borderMode=1); m=np.clip((m-.12)/.8,0,1)[...,None]
    if bl: f=cv2.blur(f,(bl,bl)); m=cv2.blur(m,(bl,bl))[...,None]
    return f*m+bg*(1-m)
def shift(b,dx,bl=1): o=cv2.warpAffine(b,np.array([[1.25,0,-90+dx],[0,1.06,-38]],'f4'),(720,1280),borderMode=4); return cv2.blur(cv2.blur(o,(bl,21)),(bl,9)) if bl>1 else o
S=np.sin
def frame(k,t):
    im,b,a=L('glass' if k=='glass2' else k)
    if k=='kiss':
        bob=5*S(t*26)+2*S(t*41); e=np.clip(t/.55,0,1); e=e*e*(3-2*e); H=g(330,290,190,250); hx,hy=rot(H,330,430,-4+7*e+1.2*S(t*9),4*e,6*(1-e)); A=g(540,520,135,160); ax,ay=rot(A,620,760,-9+13*e,26*e-8,14*(1-e),1+.10*e)
        return comp(k,hx+ax*(1-H*.6),hy+ay*(1-H*.6)-bob,shift(b,60-190*t,75))
    if k=='cream':
        gg=S(t*30)*np.clip(1.2-t*.5,0,1); H=g(350,260,190,250); hx,hy=rot(H,370,420,3*S(t*5.5)+.8*gg,0,3*gg); B=g(360,620,400,330); A=g(290,470,110,190); ax,ay=rot(A,260,700,4*S(t*5.5+.6),0,-5*S(t*5.5))
        return comp(k,hx+ax*(1-H*.5),hy+ay*(1-H*.5)+B*4*gg,b)
    if k in('glass','glass2'):
        k2='glass'; t0=t if k=='glass' else t+1.05; im,b,a=L(k2); s=.80+.27*min(1,t0/.10) if t0<.10 else 1+.07*np.exp(-(t0-.1)*9)*np.cos((t0-.1)*26)
        sl=34*np.clip((t0-.45)/1.6,0,1)
        x=(X-360)/s+360-X; y=(Y-620)/s+620-Y-sl; l=g(190,390,170,230); r=g(520,390,170,230)
        lx,ly=rot(l,200,560,3.5*S(t0*4.2)*(t0>.35)); rx,ry=rot(r,520,560,-3.5*S(t0*4.2+.7)*(t0>.35)); o=comp(k2,x+lx+rx,y+ly+ry,b,7 if t0<.08 else 0)
        # the door frame stays put in front of them
        for q0,q1 in((0,24),(686,720)): o[:,q0:q1]=im[:,q0:q1]
        o=door(o,t0); fog=(g(235,430,70,48,2)+g(455,450,62,44,2))*(.5+.5*S(t0*7))*(t0>.3)*.38; return o*(1-fog[...,None])+238*fog[...,None]
    if k=='flour':
        H=g(255,160,110,150); J=g(520,330,140,170); hx,hy=rot(H,255,280,2.6*S(t*3.1)*(t>.3)); jx,jy=rot(J,520,470,-3*S(t*3.1+1)*(t>.3)); cough=5*np.exp(-((t-.62)/.05)**2); o=comp(k,hx+jx,hy+jy-cough*(J+H),b)
        f=cloud(t); return o*(1-f)+np.array([236,241,244],'f4')*f
def door(o,t):
    j=6*np.exp(-t*7)*np.cos(t*60)*(t>.08); d=(X+.55*Y)
    sh=.20*np.exp(-((d-330)/70)**4)+.12*np.exp(-((d-500)/26)**4)+.15*np.exp(-((d-1010)/95)**4); o=o*(1-sh[...,None])+245*sh[...,None]
    def bar(v,c,h,lo,hi):                     # brushed steel, lit from above
        q=(v-c)/h; return np.clip((1-abs(q))*h/1.2,0,1),150+80*np.exp(-((q+.45)/.25)**2)-85*np.clip(q,0,1)
    for v,c,h in((Y,1030+j,19),(X,11,15),(X,709,15),(Y,10,16)):
        if h==19: k=np.clip(1-abs((Y-c-24)/26),0,1)[...,None]*.45; o=o*(1-k)
        m,col=bar(v,c,h,0,0); m=m[...,None]; o=o*(1-m)+(col[...,None]*np.array([.98,1,1.0],'f4'))*m
    return o
N=[cv2.resize(np.random.default_rng(i).random((h,w)).astype('f4'),(1100,1700),interpolation=cv2.INTER_CUBIC) for i,(h,w) in enumerate(((14,9),(34,22),(80,52)))]
def cloud(t):
    n=sum(c*z[max(0,int(200-60*t*(i+1))):][:1280,int(150+50*t*i):][:,:720] for i,(c,z) in enumerate(zip((.55,.3,.15),N))); n=np.clip((n-.38)*2.6,0,1)
    d=np.clip(1.35*np.exp(-t*4.2)+.18*np.exp(-t*.8),0,1.3); f=np.clip(n*d+np.clip(d-.75,0,1),0,1)
    r=np.random.default_rng(3); p=np.zeros((1280,720),'f4')
    for x,y,v,s in zip(r.uniform(0,720,150),r.uniform(-300,1280,150),r.uniform(60,260,150),r.uniform(.8,2.8,150)): cv2.circle(p,(int(x+12*S(t*3+x)),int((y+v*t)%1300)),int(np.ceil(s)),.75,-1,cv2.LINE_AA)
    return np.clip(np.maximum(f,cv2.GaussianBlur(p,(0,0),.9)),0,1)[...,None]
def get(k,i): return np.clip(frame(k,i/30),0,255).astype('u1')
