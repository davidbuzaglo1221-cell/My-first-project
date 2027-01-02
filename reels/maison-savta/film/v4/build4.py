import subprocess as S,json,sys,os
from concurrent.futures import ThreadPoolExecutor as P
B=60/184.57; M='st/c/'; I='../ign/c/'
# name,file,src-in,dur(s),speed,cx0,cx1,zoom0,zoom1,cy,shake,flip,grade
D='d';n=[]
def s(f,t,d,sp=1,a=.5,b=None,z0=1,z1=None,cy=.5,sh=0,fl=0,g='d'): n.append(dict(f=f,t=t,d=d,sp=sp,a=a,b=a if b is None else b,z0=z0,z1=z1 or z0,cy=cy,sh=sh,fl=fl,g=g))
DV="huesaturation=hue=-8:saturation=-0.62:intensity=-0.22:colors=g:strength=2,curves=all='0/0 0.2/0.15 0.5/0.52 0.78/0.77 1/0.91',colorbalance=rs=-.03:bs=.05:rm=.03:bm=-.03:rh=.05:bh=-.06"
def L(x): n[-1]['id']=x
R=[(10.85,12.75),(1.0,4.3),(4.38,6.9),(6.98,8.75),(17.2,19.27),(19.55,21.45),(21.68,23.1),(23.0,23.72)]
def dav(a,b,z0,z1,cx,cy,sh=3,id=None,mute=0):
    k=[i for i,(p,q) in enumerate(R) if p<=a and b<=q+.001][0]
    n.append(dict(dav=1,t=a,src='d1.mp4',off=a,d=b-a,z0=z0,z1=z1,a=cx,b=cx,cy=cy,sh=sh,mute=mute))
    if id: L(id)
def W(i=1,o=0): n[-1]['wi']=i; n[-1]['wo']=o    # מריחת תנועה בכניסה וביציאה
def clip(f,d,id): n.append(dict(clip=f,lim=d)); L(id)
# ---- פתיחה
s(M+'43108.mp4',2.07,2*B,1.3,.325,.365,1.10,1.42,.42,12,0,'h')
clip('p1.mp4',4*B,'p1')
s(M+'4781.mp4',11.45,6*B,1,.60,.585,1.0,1.30,.20,4,0,'g');L('laugh')
s(M+'17376.mp4',7.80,1.5*B,1,.50,.50,1.0,1.25,.5,16,0,'l');L('cops');W()
s(M+'43107.mp4',2,2*B,1,.56,.52,1.25,1.8,.0,12,0,'h')
s(M+'43108.mp4',3.75,2*B,1.0,.52,.70,1.0,1.12,.5,10,0,'h');W(0,1)
# ---- החבילה
s(M+'42130.mp4',.10,1.72,1,.50,.47,1.12,1.32,.55,4,0,'y');L('pack');W()
s('box.mp4',.25,1.45,1,.412,.39,1.0,1.75,.72,2,0,'x');L('label')
clip('p2.mp4',.92,'david')
dav(10.95,12.25,1.30,1.72,.36,.33,4,'gone',1)
s(M+'4727.mp4',.1,.78,1,.40,.37,1.0,1.06,.05,3,0,'p');L('cop')
s(M+'4727.mp4',8.65,.72,1,.35,.35,1.30,1.42,.05,3,0,'p')
s(M+'4781.mp4',1.55,1.75,1,.44,.60,1.12,1.0,.80,2,0,'g');L('cake')
s(M+'43095.mp4',.1,1.10,1,.62,.60,1,1.10,.5,0,1,'s');L('lied')
# ---- מרדף
s(M+'43095.mp4',1.25,2*B,1,.60,.58,1.1,1.0,.5,6,1,'s');L('drop')
s(M+'43095.mp4',2.1,2*B,1.3,.40,.38,1.75,2.0,.93,10,1,'s')
s(M+'17376.mp4',7.86,1*B,1,.50,.50,1.0,1.2,.5,14,0,'l');L('p1c')
s(M+'43101.mp4',.55,3*B,1.4,.20,.38,1.0,1.18,.4,12,0,'t');W(1,0)
s(M+'43090.mp4',1.0,3*B,1.1,.33,.40,1.0,1.1,.55,5,1,'d');L('side');W(1,0)
s(M+'17376.mp4',10.74,1*B,1,.48,.52,1.2,1.0,.5,14,0,'l');L('p2c')
s(M+'43111.mp4',1.0,2*B,1.2,.38,.42,1.15,1.3,.45,5,0,'t')
s(M+'43107.mp4',7.6,1*B,1,.52,.52,1.5,1.7,.05,12,0,'h')
s(M+'43108.mp4',3.95,1.5*B,1.0,.56,.74,1.0,1.25,.5,14,0,'h');W(0,1)
n.append(dict(blk=.55));L('crash')
# ---- הלו היי היי
s('box.mp4',.05,1.15,1,.42,.412,1.0,1.06,.50,3,0,'x');L('touch')
dav(1.08,2.38,1.20,1.34,.33,.42,6,'d1')
dav(2.38,3.28,1.46,1.58,.34,.34,7)
dav(3.28,4.20,1.68,1.80,.32,.30,4)
s('box.mp4',2.05,.42,1,.40,.40,1.0,1.10,.45,4,0,'x');L('hands')
dav(4.42,5.97,1.28,1.46,.29,.36,4,'d2')
dav(5.97,6.74,1.62,1.76,.28,.30,4)
dav(7.06,7.79,1.34,1.42,.29,.38,4)
dav(7.79,8.60,1.64,1.82,.29,.30,4)
# ---- הסיבה
s(M+'42124.mp4',1.6,1.05,1,.58,.58,1.15,1.35,.5,3,0,'b');L('inside')
s(M+'4781.mp4',12.55,1.10,1,.61,.60,1.25,1.42,.28,2,0,'g');L('sly')
s(M+'4781.mp4',5.9,1.64,1,.60,.60,1.12,1.25,.25,2,0,'g');L('wanted')
s(M+'4781.mp4',4.62,.86,1,.345,.335,1.15,1.45,.06,4,0,'g');L('grandson')
s(M+'4727.mp4',9.55,1.00,1,.37,.355,1.02,1.62,.06,3,0,'p');L('andcop');W(1,0)
dav(17.24,18.54,1.26,1.42,.36,.38,4,'d3')
dav(18.54,19.16,1.62,1.70,.36,.31,4)
dav(19.62,20.45,1.34,1.40,.36,.38,4)
dav(20.45,21.32,1.56,1.70,.36,.32,4)
dav(21.74,22.90,1.34,1.64,.38,.36,4,'d4')
# ---- תספורת
def cutx(f,t,k,z0=1.04,z1=1.24,cx=.5,cy=.45,w=0): s(I+f+'.mp4',t,k*B,1,cx,cx,z0,z1,cy,5,0,'k'); W(w,0)
cutx('40128',1.0,2,1.0,1.30);L('boom')
cutx('40122',.3,1,1.0,1.2)
dav(23.04,23.58,1.55,1.75,.37,.32,4,'work',1)
cutx('43232-4k',1.5,1,1.02,1.2,w=1);L('sciss')
cutx('40127',.25,1.5,1.25,1.0);L('buzz2')
cutx('43222-4k',3.3,1.5,1.0,1.2,w=1)
cutx('43242',5.0,1,1.25,1.1)
n.append(dict(dav=1,t=7.95,src='d2.mp4',off=7.95,d=.72,z0=1.62,z1=1.82,a=.50,b=.50,cy=.33,sh=3,mute=1));L('proud')
s(M+'4727.mp4',8.65,1.35,1,.365,.365,1.2,1.36,.05,2,0,'p');L('closed')
s(M+'4781.mp4',.52,1.55,.6,.60,.60,1.08,1.30,.25,0,0,'g');L('plan')
clip('p3.mp4',3.15,'end')
G=dict(
 y="huesaturation=colors=c+b+g:saturation=-.5:strength=2,colorbalance=rm=.09:gm=-.02:bm=-.17:bh=-.24:gh=-.05,curves=all='0/0 .5/.37 1/.82'",
 w="curves=all='0/0 .1/.14 .3/.44 .5/.68 1/1',colorbalance=rm=.03:bm=-.03",
 x="huesaturation=colors=c+b+g:saturation=-.55:strength=2,colorbalance=rm=.03:bm=-.04:bh=-.03,curves=all='0/0 .1/.05 .5/.47 .85/.87 1/.97'",
 l="curves=all='0/0 .1/.05 .5/.55 1/1',eq=saturation=.85",
 h="huesaturation=colors=c+b:saturation=-.2:strength=1.5,eq=gamma=1.14:saturation=1.1,colorbalance=rm=.04:bm=-.04:rh=.03:bh=-.04,curves=all='0/0 .1/.06 .5/.53 .85/.93 1/1'",
 d="huesaturation=colors=c+b:saturation=-.3:strength=1.5,colorbalance=rm=.04:bm=-.04:rh=.03:bh=-.04:bs=.02,curves=all='0/0 .1/.06 .5/.5 .85/.9 1/.98'",
 t="huesaturation=hue=26:colors=c+b:saturation=-.4:strength=2.5,colorbalance=rm=.02:gm=.02:bm=-.05:bh=-.03,curves=all='0/0 .1/.06 .5/.56 .85/.9 1/.98'",
 s="colorbalance=rm=.03:bm=-.04,curves=all='0/0 .1/.08 .5/.55 1/1'",
 p="curves=all='0/0 .1/.06 .5/.49 1/.97',colorbalance=rm=.02:bm=-.03",
 g="curves=all='0/0 .1/.05 .5/.47 .8/.79 1/.95',colorbalance=rm=.03:bm=-.03",
 b="huesaturation=colors=m+b:saturation=-.75:strength=3,colorbalance=rm=.02:gm=.03,curves=all='0/0 .2/.1 .5/.45 1/1'",
 k="curves=all='0/0 .1/.13 .25/.34 .5/.62 .85/.93 1/.99',eq=saturation=.95,colorbalance=rm=.02:bm=-.02")
t=0;ed=[]
for x in n:
    if 'clip' in x: x['d']=min(x.get('lim',99),float(S.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=duration','-of','csv=p=0',x['clip']],capture_output=True,text=True).stdout))
    if 'blk' in x: x['d']=x['blk']
    a=round(t*24);t+=x['d'];x['n']=round(t*24)-a;x['a0']=a/24
    ed.append(dict(at=a/24,n=x['n'],id=x.get('id'),dav=x.get('dav',0),t=x.get('t',0),mute=x.get('mute',0)))
json.dump(ed,open('cuts4.json','w')); print(t,[(k,e['id'],round(e['at'],2)) for k,e in enumerate(ed)])
def r(k):
    x=n[k];o=f'seg4/{k:02d}.mp4';N=x['n'];enc=['-an','-r','24','-frames:v',str(N),'-c:v','libx264','-crf','13','-preset','veryfast','-pix_fmt','yuv420p','-video_track_timescale','12288',o]
    if 'blk' in x: c=['-f','lavfi','-i','color=black:s=1080x1920:r=24']
    elif 'dav' in x:
        T=N/24; on=f'min(1,on/{N})'; sh=x['sh']; zz=f"({x['z0']}+({x['z1']-x['z0']})*(1-pow(1-{on},2)))"
        vf=(f"fps=24,scale=2160:3840:flags=lanczos,zoompan=z='{zz}':x='max(0,min(iw-iw/zoom,iw*{x['a']}-iw/zoom/2+{sh}*sin(on*.9)+{sh*.7}*sin(on*.37)))':y='max(0,min(ih-ih/zoom,ih*{x['cy']}-ih/zoom*.36+{sh}*cos(on*.7)))':d=1:s=1080x1920:fps=24,"
            f"unsharp=5:5:0.55,{DV},vignette=PI/8,noise=alls=2:allf=t,setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p")
        c=['-ss',f"{x['off']:.3f}",'-t',str(T+.3),'-i',x['src'],'-vf',vf]
    elif 'clip' in x: c=['-i',x['clip'],'-vf','fps=24,setsar=1,tpad=stop_mode=clone:stop_duration=1']
    else:
        T=N/24; u=f'min(1,n/{N})'
        W,H=map(int,S.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',x['f']],capture_output=True,text=True).stdout.strip().split(','))
        sh=x['sh']
        wh=''.join(f",gblur=sigma={g}:sigmaV=0.1:steps=2:enable='eq(n,{m})'" for m,g in ([(0,70),(1,38),(2,14)] if x.get('wi') else [])+([(N-2,26),(N-1,64)] if x.get('wo') else []))
        pre=f"setpts=(PTS-STARTPTS)/{x['sp']},fps=24,"+('hflip,' if x['fl'] else '')
        # zoompan keeps source aspect of output: pad window by using full-height 9:16 strip that follows cx, slightly wider than needed
        Hs=2560; cwz=1440; Wc=min(W,int(H*9/16/2)*2)
        on=f'min(1,on/{N})'; zz=f"({x['z0']}+({x['z1']-x['z0']})*{on})"; cc=f"({x['a']}+({x['b']-x['a']})*{u})"
        k0=1.02 if sh else 1.0
        pre+=f"crop={Wc}:{H}:x='max(0,min({W-Wc},{W}*{cc}-{Wc/2}))':y=0,scale={cwz}:{Hs}:flags=bicubic,zoompan=z='{zz}*{k0}':x='max(0,min(iw-iw/zoom,(iw-iw/zoom)/2+{sh}*sin(on*2.1)+{sh*.6}*sin(on*3.7)))':y='max(0,min(ih-ih/zoom,(ih-ih/zoom)*{x['cy']}+{sh}*cos(on*2.7)))':d=1:s=1080x1920:fps=24,"
        vf=pre+G[x['g']]+",vignette="+('PI/10' if x['g'] in 'hdtgpsxlyw' else 'PI/7')+wh+",noise=alls=2:allf=t,setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p"
        c=['-ss',str(x['t']),'-t',str(T*x['sp']+.3),'-i',x['f'],'-vf',vf]
    if x.get('id')=='boom':   # הפיצוץ גם נראה: הבזק ורעידת מצלמה שדועכת
        i=c.index('-vf')+1; c[i]=c[i].replace(',setsar=1',",scale=1188:2112,crop=1080:1920:x='54+50*exp(-n/4)*sin(n*2.6)':y='96+60*exp(-n/4)*cos(n*2.1)',eq=eval=frame:brightness='.55*exp(-n/1.3)':contrast='1+.35*exp(-n/3)',setsar=1",1)
    q=S.run(['ffmpeg','-nostdin','-v','error','-y']+c+enc,capture_output=True,text=True); 
    if q.returncode or q.stderr: print(k,q.stderr[-400:])
ks=[int(v) for v in sys.argv[1:]] or range(len(n))
with P(int(os.environ.get('J','2'))) as e: list(e.map(r,ks))
open('seg4/l.txt','w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(n))))
S.run('ffmpeg -nostdin -v error -y -f concat -safe 0 -i seg4/l.txt -c copy raw4.mp4',shell=True)
