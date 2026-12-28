import json,cv2,numpy as np,math
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
W,H=1080,1920; CREAM=(244,234,216); AMB=(255,190,112)
F=lambda n,s:ImageFont.truetype(f"fonts/{n}.ttf",s,layout_engine=ImageFont.Layout.RAQM)
def spr(txt,font,size,col,sh=.75,glow=0,pad=46):
    f=F(font,size); l,t,r,b=f.getbbox(txt,direction="rtl",language="he"); asc,desc=f.getmetrics()
    w,h=r-l+2*pad,asc+desc+2*pad; m=Image.new("L",(w,h)); ImageDraw.Draw(m).text((pad-l,pad),txt,font=f,fill=255,direction="rtl",language="he")
    a=np.asarray(m).astype(np.float32)/255; s=cv2.GaussianBlur(np.roll(a,5,0),(0,0),13)*1.5+cv2.GaussianBlur(np.roll(a,3,0),(0,0),4)*.6
    s=np.clip(s,0,1)*sh; al=a+(1-a)*s; c=np.zeros((h,w,3),np.float32); bgr=np.float32(col[::-1])/255
    c[:]=bgr*a[...,None]   # premultiplied
    if glow: g=cv2.GaussianBlur(a,(0,0),18)*glow; c+=g[...,None]*np.float32((.35,.62,1))
    return c,al,w-2*pad
def put(im,c,al,cx,cy,sc=1.,op=1.,occ=None,mask=None):
    """premultiplied sprite centred at cx,cy; occ = person alpha hiding it"""
    h,w=al.shape
    if op<=.003: return
    if abs(sc-1)>.002 or cx%1 or cy%1 :
        nw,nh=int(w*sc)+2,int(h*sc)+2; x0,y0=math.floor(cx-nw/2),math.floor(cy-nh/2)
        M=np.float32([[sc,0,cx-x0-w*sc/2],[0,sc,cy-y0-h*sc/2]]); c=cv2.warpAffine(c,M,(nw,nh)); al=cv2.warpAffine(al,M,(nw,nh)); h,w=nh,nw
    else: x0,y0=int(cx-w/2),int(cy-h/2)
    X0,Y0,X1,Y1=max(x0,0),max(y0,0),min(x0+w,W),min(y0+h,H)
    if X1<=X0 or Y1<=Y0: return
    c=c[Y0-y0:Y1-y0,X0-x0:X1-x0]*op; al=al[Y0-y0:Y1-y0,X0-x0:X1-x0]*op
    if mask is not None: m=mask[Y0:Y1,X0:X1]; c=c*m[...,None]; al=al*m
    if occ is not None: m=1-occ[Y0:Y1,X0:X1]; c=c*m[...,None]; al=al*m
    r=im[Y0:Y1,X0:X1]; r*=1-al[...,None]; r+=c
def card(img,w,rad=26,rot=0,border=True,blur=0):
    h=int(w*1.25); im=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)
    if im.max()>2: im/=255
    P=90; m=Image.new("L",(w*2,h*2)); ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,h*2-1),rad*2,fill=255); a=np.asarray(m.resize((w,h),Image.LANCZOS)).astype(np.float32)/255
    if border:
        m=Image.new("L",(w*2,h*2)); ImageDraw.Draw(m).rounded_rectangle((3,3,w*2-4,h*2-4),rad*2-3,outline=255,width=5); b=np.asarray(m.resize((w,h),Image.LANCZOS)).astype(np.float32)/255*np.linspace(.95,.25,h)[:,None]
        im=im*(1-b[...,None])+b[...,None]*np.float32((.78,.90,1))
    A=np.zeros((h+2*P,w+2*P),np.float32); A[P:-P,P:-P]=a; C=np.zeros((*A.shape,3),np.float32); C[P:-P,P:-P]=im*a[...,None]
    s=cv2.GaussianBlur(np.roll(A,26,0),(0,0),28)*.8; al=A+(1-A)*s
    if rot: 
        M=cv2.getRotationMatrix2D((A.shape[1]/2,A.shape[0]/2),rot,1); C=cv2.warpAffine(C,M,A.shape[::-1]); al=cv2.warpAffine(al,M,A.shape[::-1])
    return C,al
def eo(x): x=min(max(x,0),1); return 1-(1-x)**3
def ss(x): x=min(max(x,0),1); return x*x*(3-2*x)
def spring(x):
    if x<=0: return 0
    return 1-math.exp(-7*x)*math.cos(11*x)
def star(r):
    n=r*2+1; y,x=np.mgrid[-r:r+1,-r:r+1].astype(np.float32)/r; d=np.abs(x)**.5+np.abs(y)**.5
    a=np.clip((1-d)*6,0,1); a=np.maximum(a,np.exp(-(x*x+y*y)*14)*.55); return a[...,None]*np.float32((.72,.90,1)),a*.0+a*.2

def card2(img,w,h,rad,g):
    im=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32); m=Image.new("L",(w,h)); ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),max(rad,0),fill=255); a=np.asarray(m).astype(np.float32)/255
    P=70; A=np.pad(a,P); C=np.pad(im*a[...,None],((P,P),(P,P),(0,0))); s=cv2.GaussianBlur(np.roll(A,22,0),(0,0),24)*.8 if g<.95 else A*0; return C,A+(1-A)*s
def num(word,digits,size):
    f=F("frank",size); d=F("frankl",size); l,t,r,b=f.getbbox(word,direction="rtl",language="he"); l2,t2,r2,b2=d.getbbox(digits); pad=46; gap=int(size*.24); w=(r-l)+(r2-l2)+gap+2*pad; asc,desc=f.getmetrics(); h=asc+desc+2*pad
    m=Image.new("L",(w,h)); D=ImageDraw.Draw(m); D.text((pad+(r2-l2)+gap-l,pad),word,font=f,fill=255,direction="rtl",language="he"); D.text((pad-l2,pad+asc),digits,font=d,fill=255,anchor="ls")
    a=np.asarray(m).astype(np.float32)/255; s=np.clip(cv2.GaussianBlur(np.roll(a,5,0),(0,0),13)*1.5+cv2.GaussianBlur(np.roll(a,3,0),(0,0),4)*.6,0,1)*.9; c=np.zeros((h,w,3),np.float32); c[:]=np.float32(CREAM[::-1])/255*a[...,None]; c+=cv2.GaussianBlur(a,(0,0),18)[...,None]*.35*np.float32((.35,.62,1)); return c,a+(1-a)*s,w-2*pad
