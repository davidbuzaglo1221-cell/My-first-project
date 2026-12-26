# final edit: python edit.py [preview]  -> out/שוד-הסבתא.mp4
import cv2,numpy as np,json,subprocess,os,sys
from PIL import Image
W,H,F=1080,1920,24
CL=os.environ.get("CL","/root/vid/up/");PH=os.environ.get("PH","/tmp/claude-0/s/859457835183/scratchpad/png/");SC=os.environ.get("SC","/tmp/claude-0/s/859457835183/scratchpad/book.mp4")
T=json.load(open("timeline.json"));rng=np.random.default_rng(3)
CAP=[tuple(c) for c in T["caps"]]   # png number, start, end
caps={i:np.array(Image.open(f"out/כתוביות/{i:02d}.png")).astype(np.float32) for i,_,_ in CAP}
end=cv2.cvtColor(np.array(Image.open("out/מסך-סיום.png").convert("RGB")),cv2.COLOR_RGB2BGR)
def vid(p):
    c=cv2.VideoCapture(p);o=[]
    while 1:
        ok,f=c.read()
        if not ok: break
        o.append(f)
    return o
def cover(im,z,cx=.5,cy=.5):
    h,w=im.shape[:2];s=max(W/w,H/h)*z;cw,ch=W/s,H/s;x=(w-cw)*cx;y=(h-ch)*cy
    M=np.float32([[s,0,-x*s],[0,s,-y*s]]);return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
_pl={}
def plate(i):   # dark soft plate behind a caption that sits on the light booking page
    if i not in _pl:
        r=np.where(caps[i][...,3].max(1)>40)[0];c=np.where(caps[i][...,3].max(0)>40)[0]
        m=np.zeros((H,W),np.float32);y0,y1,x0,x1=r[0]-34,r[-1]+34,c[0]-48,c[-1]+48
        cv2.rectangle(m,(x0+26,y0),(x1-26,y1),1,-1);cv2.rectangle(m,(x0,y0+26),(x1,y1-26),1,-1)
        for p in((x0+26,y0+26),(x1-26,y0+26),(x0+26,y1-26),(x1-26,y1-26)): cv2.circle(m,p,26,1,-1,cv2.LINE_AA)
        _pl[i]=m[...,None]*.93
    return _pl[i]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);vig=(1-.30*np.clip(((xx/W-.5)**2*1.4+(yy/H-.5)**2)/.5,0,1)**1.3)[...,None]
grains=[cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),.9)[...,None] for _ in range(8)]
def grade(f,n,real=False):
    f=f.astype(np.float32)/255;l=f@np.float32([.114,.587,.299]);l=l[...,None]
    f=l+(f-l)*(.86 if real else .72)
    f=f*np.float32([.92,.99,1.035]);f=np.clip(f,0,1);f=f+(f*f*(3-2*f)-f)*.30;f=f*.97+.012
    return f*vig+grains[n%8]*.016
def shot(name,a,b):
    n=round(b*F)-round(a*F)
    if name=="end":
        for i in range(n): yield end.astype(np.float32)/255
    elif name=="book":
        v=vid(SC)
        for i in range(n):
            u=i/n;yield cover(v[min(i,len(v)-1)],1.0+.05*u,.5,.55).astype(np.float32)/255
    elif name.startswith("s") and name[1:].isdigit():
        v=vid(f"{CL}{name}.mp4");j=json.load(open("cuts.json")).get(name,{});i0=j.get("from",0);hold=j.get("z",[1,1]);cx,cy=j.get("c",[.5,.5])
        for i in range(n):
            z=hold[0]+(hold[1]-hold[0])*i/n;yield grade(cover(v[min(i0+i,len(v)-1)],z,cx,cy),i)
    else:
        im=cv2.imread(PH+name+".png");k=dict(david=(1.02,1.12,.46,.35),**{"work-a":(1.0,1.07,.55,.5),"work-b":(1.07,1.0,.62,.5),"work-c":(1.0,1.09,.52,.5)})[name]
        big=cv2.resize(im,None,fx=2,fy=2,interpolation=cv2.INTER_LANCZOS4)
        for i in range(n):
            f=cover(big,k[0]+(k[1]-k[0])*i/n,k[2],k[3]);g=grade(f,i,True)
            if name=="david": l=g.mean(2,keepdims=True);g=l*np.float32([.80,.94,1.06])*.86   # tint only, the photo itself is untouched
            yield g
pv="preview" in sys.argv;os.makedirs("out",exist_ok=True)
out="/tmp/claude-0/s/859457835183/scratchpad/pv.mp4" if pv else "out/שוד-הסבתא.mp4"
sz=(540,960) if pv else (W,H)
p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s",f"{sz[0]}x{sz[1]}","-r",str(F),"-i","-","-i","audio/mix.wav","-map","0:v","-map","1:a","-c:v","libx264","-preset","veryfast" if pv else "slow","-crf","24" if pv else "17","-maxrate","14M","-bufsize","20M","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-c:a","aac","-b:a","192k","-movflags","+faststart","-shortest",out],stdin=subprocess.PIPE)
fr=0
for name,a,b in T["shots"]:
    for f in shot(name,a,b):
        t=fr/F
        for i,s,e in CAP:
            if s<=t<e:
                c=caps[i];o=min(1,(t-s)/.09+.35);al=c[...,3:]/255*o;f=f*(1-plate(i)*o) if name=='book' else f;f=f*(1-al)+c[...,2::-1]/255*al
        q=(np.clip(f,0,1)*255+.5).astype(np.uint8)
        if pv: q=cv2.resize(q,sz,interpolation=cv2.INTER_AREA)
        p.stdin.write(q.tobytes());fr+=1
p.stdin.close();p.wait();print(out,fr/F)
