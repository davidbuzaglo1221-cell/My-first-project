import sys; A=sys.argv[1:]; sys.argv=['x','n']
import render9 as r, cv2, numpy as np, subprocess
# (first frame, last frame, captions on)
CUT=[(864,1027,1),(1090,1220,1),(1330,1493,1),(1585,1597,0),(1601,1613,0),(1613,1625,0),(1640,1838,1)]
FR=[(f,c) for a,b,c in CUT for f in range(a,b)]
CN=[(L,(44.28 if abs(t0-44.08)<.03 else 28.6 if abs(t0-28.68)<.03 else t0),t1) for L,t0,t1 in r.CN if not (42.9<t0<43 or 27<t0<28)]
r.HERO[:]=[h for h in r.HERO if not 22<h[0]<24]
_w=r.warp
def warp(im,s,v):   # closer framing after the cut inside the story
    o=_w(im,s,v)
    if s==31: k=1.13; o=cv2.warpAffine(o,np.float32([[k,0,540-540*k],[0,k,1000-1000*k]]),(1080,1920),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    return o
r.warp=warp
def patch():
    r.hero(24.36,26.5,[(r.spr("שתקת","frank",300,r.CREAM,.9,.25),400),(r.spr("אצל הספר","frank",190,r.AMB,.9,.3),610)])
patch()
def fr(k):
    f,c=FR[k]; r.CN[:]=CN if c else []; return r.frame(f)
if __name__=="__main__":
    if A[0]=="t": cv2.imwrite(A[1],np.hstack([cv2.resize(fr(int(k)),(324,576),interpolation=cv2.INTER_AREA) for k in A[2:]]))
    elif A[0]=="n": print(len(FR),len(FR)/30,[sum(b-a for a,b,_ in CUT[:i]) for i in range(len(CUT))])
    else:
        a,b=int(A[1]),min(int(A[2]),len(FR)); p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","1080x1920","-r","30","-i","-","-c:v","libx264","-preset","veryfast","-crf","12","-pix_fmt","yuv420p",A[3]],stdin=subprocess.PIPE)
        for k in range(a,b): p.stdin.write(np.clip(fr(k),0,255).astype(np.uint8).tobytes())
        p.stdin.close(); p.wait()
