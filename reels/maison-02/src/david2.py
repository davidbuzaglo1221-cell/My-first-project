import cv2,numpy as np,glob,os,sys
K=sys.argv[1]; fs=sorted(glob.glob(f'me/fr/{K}*.png')); os.makedirs('me/o'+K,exist_ok=True)
Y0,CH,CX={'K':(215,1010,335),'D':(330,950,372)}[K]
W,H=1080,1920
bg=cv2.imread('chair.jpg'); h,w=bg.shape[:2]; cw=int(h*.62*9/16); x0=int(w*.1); bg=bg[int(h*.08):int(h*.08)+int(h*.62),x0:x0+cw]
bg=cv2.resize(bg,(1200,2133),interpolation=cv2.INTER_AREA).astype('f4')/255
g=bg.mean(-1,keepdims=True); gm=np.clip((bg[...,1:2]-np.maximum(bg[...,0:1],bg[...,2:3]))*6,0,1); bg=bg*(1-gm*.8)+g*np.array([.75,.9,1.05],'f4')*gm*.8*.7
bg=cv2.GaussianBlur(bg,(0,0),15 if K=='K' else 13); bg=np.clip(bg,0,1)**1.6*np.array([.50,.62,.80],'f4')*.95
yy,xx=np.mgrid[0:2133,0:1200].astype('f4'); bg*=(1-.55*np.clip(((xx-600)/760)**2+((yy-900)/1250)**2,0,1))[...,None]
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
YY,XX=np.mgrid[0:1280,0:720].astype('f4'); prev=None
R=range(len(fs)) if len(sys.argv)<3 else [int(q) for q in sys.argv[2].split(',')]
for i in R:
    f=fs[i]; mf=f.replace('/fr/','/ma/')
    if not os.path.exists(mf): continue
    im=cv2.imread(f).astype('f4')/255; m=cv2.imread(mf,0).astype('f4')/255; sg=cv2.imread(f.replace('/fr/','/sg/')).astype('f4')/255; hair,cl,skin=sg[...,0],sg[...,1],sg[...,2]
    m=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3))),(0,0),1.1); m=ss(m,.25,.95)
    # clothes -> black
    chin=np.nonzero((skin>.6).sum(1)>40)[0]; mid=np.nonzero((hair>.5).any(1))[0].max() if (hair>.5).any() else 500
    body=(1-ss(np.maximum(skin,hair*(YY<mid+20)),.35,.7))*ss(YY,mid+90,mid+150); 
    lum=im@np.array([.114,.587,.299],'f4'); G=lum[...,None]*np.array([1.0,.97,.95],'f4')
    im=im*(1-body[...,None])+np.clip(G*.55-.03+1.5*np.clip(lum-cv2.GaussianBlur(lum,(0,0),6)-.035,0,.3)[...,None],0,1)*body[...,None]
    # hair volume: stretch the hair band upward, smooth across the head
    hm=(hair*m)>.5; cols=np.nonzero(hm.sum(0)>12)[0]
    top=np.array([np.argmax(m[:,c]>.5) for c in range(720)],'f4'); xa,xb=cols.min(),cols.max(); th=np.median(hm.sum(0)[cols]); 
    P=np.array([xa,xb,th],'f4'); prev=P if prev is None else prev*.7+P*.3; xa,xb,th=prev
    u=np.clip((np.arange(720)-xa)/(xb-xa),0,1); bump=np.sin(np.pi*u)**.8; d=(.25*th*bump).astype('f4'); band=max(th*1.0,30)
    top=cv2.GaussianBlur(top[None],(0,0),6)[0]; d=cv2.GaussianBlur(d[None],(0,0),8)[0]
    b=top+band; nt=top-d; s=(band)/(band+d); my=np.where(YY<b, np.where(YY>=nt-60, b-(b-YY)*s, YY+0), YY).astype('f4')
    im=cv2.remap(im,XX,my,cv2.INTER_CUBIC); m=cv2.remap(m,XX,my,cv2.INTER_LINEAR)
    s_=1920/CH*(1+i/24*.014); A=np.float32([[s_,0,540-CX*s_],[0,s_,-Y0*s_]]); P_=lambda a: cv2.warpAffine(a,A,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    fg=np.clip(P_(im),0,1); al=P_(m)[...,None].clip(0,1); fg=np.clip((fg-.03)*1.04,0,1)**1.18
    X=np.mgrid[0:H,0:W][1].astype('f4')/W; fg=fg*(.98-.36*ss(X,.45,.95))[...,None]*np.array([.86,.95,1.03],'f4')
    rim=al[...,0]*(1-cv2.GaussianBlur(al[...,0],(0,0),9))*ss(1-X,.3,.9); fg+=rim[...,None]*np.array([.25,.45,.7],'f4')*.6
    q=60-int(i*.4); b_=bg[100:100+H,q:q+W]; o=b_*(1-al)+fg*al
    cv2.imwrite(f'me/o{K}/{i:03d}.png',(o.clip(0,1)*255).astype('u1'))
