import onnxruntime as ort,cv2,glob,numpy as np,json
s=ort.InferenceSession("/root/.cache/photo3d/lama.onnx"); A=cv2.imread("plA.png"); M=np.zeros((1280,720),np.uint8)
P=lambda *p:cv2.fillPoly(M,[np.int32(p)],255)
P((40,0),(200,0),(345,120),(322,218),(238,222),(50,85)); P((322,55),(392,55),(360,190),(322,190))
P((484,618),(540,618),(545,665),(585,900),(590,1032),(478,1032),(490,810)); P((400,800),(520,800),(520,885),(430,885)); P((570,535),(720,535),(720,1075),(570,1075))
M=cv2.dilate(M,np.ones((9,9),np.uint8)); out=A.copy()
def fill(x,y,m,o,it=1):
    c=o[y:y+512,x:x+512]; k=(m[y:y+512,x:x+512]>0).astype(np.float32); r=s.run(None,{"image":(c[...,::-1].transpose(2,0,1)[None]/255.).astype(np.float32),"mask":k[None,None]})[0][0].transpose(1,2,0)[...,::-1]
    if r.max()<2: r=r*255
    o[y:y+512,x:x+512]=np.where(k[...,None]>0,np.clip(r,0,255),c).astype(np.uint8)
fill(0,0,M,out); fill(208,575,M,out)
# upper wall slice just above 575
fill(208,330,np.where(np.arange(1280)[:,None]<600,M,0).astype(np.uint8),out)
cv2.imwrite("plA_clean.png",out); cv2.imwrite("plM.png",M)
def reg(im,mask=None):
    o=cv2.SIFT_create(6000); g=[cv2.cvtColor(x,6) for x in(A,im)]; a=o.detectAndCompute(g[0],None); b=o.detectAndCompute(g[1],mask); m=cv2.BFMatcher().knnMatch(b[1],a[1],k=2); m=[x for x,y in m if x.distance<.75*y.distance]
    S=np.float32([a[0][x.trainIdx].pt for x in m]); D=np.float32([b[0][x.queryIdx].pt for x in m]); H,i=cv2.findHomography(S,D,cv2.USAC_MAGSAC,3); return H,int(i.sum()),len(m)
def fr(v,n):
    return cv2.imread(f"src/{v}/{n:05d}.jpg"),255-cv2.dilate((cv2.resize(cv2.imread(f"src/{v}/{n:05d}.png",0),(720,1280))>40).astype(np.uint8)*255,np.ones((25,25),np.uint8))
pl=json.load(open("plan.json")); r=[]
for v in "ABC":
    ns=[n for _,k,n in pl["T"] if k==v]; ns=[ns[len(ns)*q//6] for q in(1,3,5)]
    for n in ns:
        im,m=fr(v,n); H,i,t=reg(im,m); print(v,n,i,t,np.round(H,3).tolist()); w=cv2.warpPerspective(out,H,(720,1280)); r+= [im,w] if n==ns[1] else []
cv2.imwrite("pl.png",cv2.resize(np.hstack([out]+r),None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
if 1:
    M2=np.zeros_like(M); cv2.ellipse(M2,(354,785),(88,62),0,0,360,255,-1); cv2.rectangle(M2,(395,795),(515,880),255,-1); M2[826:,:395]=0; cv2.fillPoly(M2,[np.int32([(395,800),(440,800),(480,905),(478,985),(440,985),(425,880)])],255)
    fill(150,560,M2,out); cv2.imwrite("plA_clean.png",out); M=np.maximum(M,cv2.dilate(M2,np.ones((5,5),np.uint8))); cv2.imwrite("plM.png",M)
    Hs={}
    def gain(im,m,H):
        w=cv2.warpPerspective(A,H,(720,1280)); k=(m>0)&(cv2.warpPerspective(np.full((1280,720),255,np.uint8),H,(720,1280))>250); return [float(np.median(im[k][:,c].astype(np.float32))/np.median(w[k][:,c].astype(np.float32))) for c in range(3)]
    for v in "ABC":
        ns=sorted({n for _,k,n in pl["T"] if k==v}); 
        if v=="C": ns=[n for n in ns if n%6==0 or n==ns[-1]]
        else: ns=ns[len(ns)//12::max(1,len(ns)//6)][:6]
        L=[]
        for n in ns:
            im,m=fr(v,n); H,i,t=reg(im,m)
            if H is None or i<25: continue
            q=cv2.perspectiveTransform(np.float32([[[230,480],[700,480],[230,1000],[700,1000]]]),H)[0]; L.append((n,q.tolist(),gain(im,m,H)))
        Hs[v]=L; print(v,len(L),np.std([x[1][0] for x in L],0).round(1),np.mean([x[2] for x in L],0).round(2))
    json.dump(Hs,open("H.json","w"))
