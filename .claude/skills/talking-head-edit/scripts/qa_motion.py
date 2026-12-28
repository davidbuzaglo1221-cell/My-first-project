import cv2,json,numpy as np
P=json.load(open("plan.json")); c=cv2.VideoCapture("out.mp4"); ST=P["start"]; n=0; pv=None; sg=-1; w=cv2.createHanningWindow((100,300),cv2.CV_32F); mv={}; lum=[]; F={}
want=set()
for s in range(1,len(ST)): want|=set(range(ST[s]-3,ST[s]+3))
while 1:
    ok,im=c.read()
    if not ok: break
    i=n; n+=1
    if i in want: F[i]=cv2.resize(im,(180,320),interpolation=cv2.INTER_AREA)
    if i>=len(P["T"]): continue
    s,v,_=P["T"][i]; g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)[640:940,800:900]
    if s==sg and v in "AB": mv.setdefault(s,[]).append(np.hypot(*cv2.phaseCorrelate(pv,g,w)[0]))
    pv=g; sg=s
print("frames",n); print("bg motion px/frame, max per shot:",{s:round(float(np.percentile(x,95)),2) for s,x in mv.items()})
R=[np.hstack([F[k] for k in range(ST[s]-3,ST[s]+3)]) for s in range(1,len(ST))]; R+=[R[0]*0]*(-len(R)%2); half=len(R)//2
for j,a in enumerate((R[:len(R)//2],R[len(R)//2:])): a+=[a[0]*0]*(-len(a)%2); cv2.imwrite(f"cuts{j}.png",np.vstack([np.hstack([a[k],np.zeros((320,14,3),np.uint8),a[k+1]]) for k in range(0,len(a),2)]))
