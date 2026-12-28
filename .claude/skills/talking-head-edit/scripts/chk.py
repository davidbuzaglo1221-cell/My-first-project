import sys; a0,b0=int(sys.argv[1]),int(sys.argv[2]); sys.argv=["x","n"]
import render as r,cv2,numpy as np
r.CHK={}
for i in range(a0,min(b0,r.N),3):
    r.CHK.clear()
    try: r.frame(i)
    except StopIteration: pass
    if 0 not in r.CHK: continue
    im,a,c=r.CHK[0]; q=im.astype(int); sk=((q[...,2]>80)&(q[...,2]-q[...,0]>18)&(q[...,1]>.52*q[...,2])&(q[...,1]<.93*q[...,2])&(a>200)).astype(np.uint8); sk=cv2.morphologyEx(sk,cv2.MORPH_OPEN,np.ones((15,15),np.uint8)); bad=((sk>0)&(c<200)).astype(np.uint8); bad=cv2.morphologyEx(bad,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    if bad.sum()>30: y,x=np.argwhere(bad).mean(0); print(round(i/30,2),int(bad.sum()),int(x),int(y),flush=True)
print("end",a0)
