import cv2,numpy as np,json,os,glob
from off import OFF,P,T,ST
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); yy,xx=np.mgrid[0:1280,0:720].astype(np.float32)
w=lambda im,f,k:cv2.remap(im,xx-f[...,0]*k,yy-f[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def rd(i,d=(0,0)):
    _,v,n=T[i]; r=[cv2.imread(f"src/{v}/{n:05d}.jpg"),cv2.resize(cv2.imread(f"src/{v}/{n:05d}.png",0),(720,1280),interpolation=cv2.INTER_CUBIC)]
    M=np.float32([[1,0,d[0]],[0,1,d[1]]]); return [cv2.warpAffine(x,M,(720,1280),borderMode=cv2.BORDER_REPLICATE) for x in r]
os.makedirs("mo",exist_ok=True)
for f in glob.glob("mo/*"): os.unlink(f)
for s in range(2,len(ST)):
    i=ST[s]; p,q=P["S"][s-1],P["S"][s]
    if p[0]!=q[0] or q[0]=="E" or abs(q[1]-p[2])<.03: continue
    oa,ob=OFF(i-3),OFF(i+2); A,am=rd(i-3); B,bm=rd(i+2,(oa[0]-ob[0],oa[1]-ob[1])); g=[cv2.cvtColor(x,6) for x in(A,B)]
    diff=float(cv2.absdiff(*[cv2.GaussianBlur(x,(0,0),6) for x in g]).mean())
    if diff>12.5: print(s,"hard",round(diff,1)); continue
    fab,fba=[cv2.GaussianBlur(dis.calc(*z,None),(0,0),4) for z in((g[0],g[1]),(g[1],g[0]))]
    for k in range(4):
        p=(k+1)/5; p=p*p*(3-2*p)
        for a,b,e in((A,B,"jpg"),(am,bm,"png")):
            o=w(a,fab,p).astype(np.float32)*(1-p)+w(b,fba,1-p).astype(np.float32)*p; cv2.imwrite(f"mo/{i-2+k:05d}.{e}",np.clip(o,0,255).astype(np.uint8),[1,97] if e=="jpg" else [])
    print(s,"morph",round(diff,1))
