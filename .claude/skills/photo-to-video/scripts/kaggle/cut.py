# Final edit: shots -> 1080x1920@24 with captions, native scene sound, recorded sfx, licensed music, -14 LUFS
import cv2,numpy as np,librosa,soundfile as sf,subprocess as S,glob,base64,sys
F=24; SR=48000; W,H=1080,1920
# shot: file, in frame, frames, zoom from, zoom to
C=[('gm-vid1/a_chase',0,108,1,1.03),('gm-vid2/b_talk',4,133,1,1.05),('gm-vid2/d_chair',3,107,1,1.06),
   ('still/f_clip',0,30,1,1),('gm-vid2/e_hero',2,116,1,1.03),('gm-vid2/g_boys',4,90,1,1.06)]
END=60
exec(open('over.py').read()) if glob.glob('over.py') else None
st=[0]
for c in C: st.append(st[-1]+c[2])
K=[c[0].split('/')[1][0] for c in C]; T={k:st[i]/F for i,k in enumerate(K)}; T['end']=st[-1]/F; TOT=T['end']+END/F; T.setdefault('c',T['d'])
off={k:C[i][1]/F for i,k in enumerate(K)}
vt=T['b']-off['b']+.3; vc=T['d']-off['d']+.3
CAP=[(vt,vt+2.9,'שלושים שנה אני מחכה<br><b>לתור הזה!</b>'),(vt+3.2,vt+5.2,'אף אחד לא לוקח<br><b>לי אותו!</b>'),(vc,vc+1.35,'<b>דירוג נמוך.</b>'),(vc+1.45,vc+3.95,'ותזדרז, יש לי<br><b>ריקודים בשמונה.</b>')]
exec(open('cap.py').read()) if glob.glob('cap.py') else None
fd='/home/user/My-first-project/reels/ad-01/public/fonts/'; b=lambda f:base64.b64encode(open(fd+f,'rb').read()).decode()
css=f"@font-face{{font-family:H;src:url(data:font/woff2;base64,{b('heebo-hebrew-800-normal.woff2')})}}@font-face{{font-family:R;src:url(data:font/woff2;base64,{b('frank-ruhl-libre-hebrew-900-normal.woff2')})}}body{{margin:0;width:1080px;height:1920px;direction:rtl;text-align:center;position:relative;font-family:H}}.c{{position:absolute;left:60px;right:60px;bottom:430px;font-size:78px;line-height:1.12;color:#fff;text-shadow:0 3px 6px #000c,0 0 34px #000b}}.c b{{color:#FFD15C}}.t{{position:absolute;top:760px;width:100%;font:900 172px/1 R;color:#F3ECDD}}.s{{position:absolute;top:1130px;width:100%;font-size:44px;color:#C9A15C}}.f{{position:absolute;bottom:300px;width:100%;font-size:28px;color:#8b857a}}"
HT=[f'<div class=c>{h}</div>' for _,_,h in CAP]+['<div class=t>סבתא<br>במשימה</div><div class=s>דוד בוזגלו</div><div class=f>סרטון שנוצר בבינה מלאכותית</div>']
import json; json.dump([f'<style>{css}</style>{h}' for h in HT],open('ov.json','w'))
S.run(['node','ov.js'],check=True); O=[(a,z,cv2.imread(f'o{i}.png',-1).astype(np.float32)) for i,(a,z,_) in enumerate(CAP)]; E=cv2.imread(f'o{len(CAP)}.png',-1).astype(np.float32)
def over(f,o,a,s=1.):
    if s!=1: o=cv2.warpAffine(o,np.float32([[s,0,W/2*(1-s)],[0,s,1400*(1-s)]]),(W,H))
    m=o[...,3:]/255*a; return f*(1-m)+o[...,:3]*m
R=np.random.default_rng(3); G=[R.normal(0,1.6,(H,W,1)).astype(np.float32) for _ in range(6)]
def enc(k): return S.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(F),'-i','-','-c:v','libx264','-threads','2','-crf','19','-maxrate','16M','-bufsize','24M','-preset','fast','-pix_fmt','yuv420p',f'p{k}.mp4'],stdin=S.PIPE)
def part(k):  # one shot per process
    cv2.setNumThreads(1); ff=enc(k); n=st[k]
    if k==len(C):
        for i in range(END): ff.stdin.write(np.clip(over(np.full((H,W,3),9,np.float32),E,min(1,i/8),1+.02*i/END)+G[i%6],0,255).astype(np.uint8).tobytes())
    else:
        f,i0,d,z0,z1=C[k]; v=cv2.VideoCapture(f'd/{f}.mp4'); last=None
        for i in range(i0): v.read()
        for i in range(d):
            ok,x=v.read(); x=x if ok else last; last=x
            if not ok: print('short',f,i)
            z=max(W/x.shape[1],H/x.shape[0])*(z0+(z1-z0)*i/d); y=cv2.warpAffine(x,np.float32([[z,0,(W-x.shape[1]*z)/2],[0,z,(H-x.shape[0]*z)*.45]]),(W,H),flags=cv2.INTER_LANCZOS4).astype(np.float32)
            y=y+.45*(y-cv2.GaussianBlur(y,(0,0),1.6)); t=n/F
            for a,e,o in O:
                if a<=t<e: q=min(1,(t-a)/.13+.25); y=over(y,o,q,.9+.1*q)
            ff.stdin.write(np.clip(y+G[n%6],0,255).astype(np.uint8).tobytes()); n+=1
    ff.stdin.close(); ff.wait()
if 'snd' not in sys.argv:
    from multiprocessing import get_context
    with get_context('fork').Pool(4) as pool: pool.map(part,range(len(C)+1),chunksize=1)
    open('p.txt','w').write(''.join(f"file 'p{k}.mp4'\n" for k in range(len(C)+1))); S.run('ffmpeg -y -v error -f concat -i p.txt -c copy pic.mp4',shell=True,check=True)
# ---- sound
N=int(TOT*SR); A=lambda p:'/home/user/My-first-project/reels/ad-01/sfx/'+p+'.wav'
def ld(p,a=0,d=None):
    y=np.frombuffer(S.run(['ffmpeg','-v','error','-ss',str(a),*(['-t',str(d)] if d else []),'-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).T.astype(float); return y
def fade(y,i,o):
    e=np.ones(y.shape[1]); a,b=int(i*SR),int(o*SR); 
    if a:e[:a]*=np.linspace(0,1,a)
    if b:e[-b:]*=np.linspace(1,0,b)
    return y*e
mus,sfx,nat,vo=[np.zeros((2,N)) for _ in range(4)]
def put(B,y,t):
    i=max(0,int(t*SR)); y=y[:,:N-i]; B[:,i:i+y.shape[1]]+=y
rms=lambda y,r:y*r/np.sqrt((y**2).mean()+1e-9)
def music(p,a,t0,t1,r,i=.02,o=.03): put(mus,fade(rms(ld(glob.glob(f'/root/film/mus/*{p}*')[0],a,t1-t0),r),i,o),t0)
def fx(p,t,pk,a=0,d=None,i=.005,o=.05):
    y=ld(p if '/' in p else f'/root/film/sfx/{p}.wav',a,d); put(sfx,fade(y/np.abs(y).max()*pk,i,o),t)
NG=dict(a=.5,c=.8,f=.4,e=.75,g=.8)
for i,c in enumerate(C):
    if K[i] in NG:
        y=ld(f'd/{c[0]}.mp4',c[1]/F,c[2]/F); put(nat,fade(y/max(.05,np.abs(y).max())*NG[K[i]],.02,.04),T[K[i]])
music('intermezzo',0,0,T['c']+.35,.2,.01,.02)
music('Dances',14,T['d']-.15,T['e'],.075,.4,.04)
music('Zarathustra',68.2-1.0,T['e'],T['g'],.2,.02,.03)
music('Faster',0,T['g']+1.6,TOT,.12,.02,.9)
fx('passby',T['b'],.10,0,5,.1,.2); fx(A('wind_371719'),T['b'],.10,1,T['c']-T['b'],.1,.05)
for t in ('b','e'): fx(A('whoosh_389690'),T[t]-.25,.35)
fx(A('thump_114182'),T['c']+(.35 if 'c' in K else 0),.9); fx('tubular',T['d'],.25,o=2); fx('clipper',T['f'],.3,.5,min(2,T['e']-T['f']),.03,.05)
fx(A('thump_114182'),T['end'],.8); fx('scissors',T['end']+.5,.4)
exec(open('snd.py').read()) if glob.glob('snd.py') else None
for k,t in (('g_talk',vt),('g_chair',vc)): put(vo,rms(ld(f'vo/{k}.wav'),.17),t)
e=np.abs(vo).max(0); w=int(.15*SR); e=np.convolve((e>.02).astype(float),np.ones(w)/w,'same'); e=np.convolve(np.clip(e*1.6,0,1),np.ones(w)/w,'same')
x=mus*(1-.66*e)+sfx*(1-.4*e)+nat+vo*1.15
sf.write('mix.wav',(np.tanh(x*.9)/.9*.8).T,SR)
S.run("ffmpeg -y -v error -i pic.mp4 -i mix.wav -af loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000 -c:v copy -c:a aac -b:a 224k -movflags +faststart final.mp4",shell=True,check=True); print(T,TOT)
