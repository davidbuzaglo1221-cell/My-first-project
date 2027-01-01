import subprocess as S,json,sys,os
from concurrent.futures import ThreadPoolExecutor as P
B=60/184.57; M='st/c/'; I='../ign/c/'
# name,file,src-in,dur(s),speed,cx0,cx1,zoom0,zoom1,cy,shake,flip,grade
D='d';n=[]
def s(f,t,d,sp=1,a=.5,b=None,z0=1,z1=None,cy=.5,sh=0,fl=0,g='d'): n.append(dict(f=f,t=t,d=d,sp=sp,a=a,b=a if b is None else b,z0=z0,z1=z1 or z0,cy=cy,sh=sh,fl=fl,g=g))
DV="huesaturation=hue=-8:saturation=-0.62:intensity=-0.22:colors=g:strength=2,curves=all='0/0 0.2/0.15 0.5/0.52 0.78/0.77 1/0.91',colorbalance=rs=-.03:bs=.05:rm=.03:bm=-.03:rh=.05:bh=-.06"
def L(x): n[-1]['id']=x
def dav(a,b,z0,z1,cx,cy,sh=3,id=None,mute=0):   # קטע של דוד מתוך המקור, לפי זמני המקור
    n.append(dict(dav=1,t=a,d=b-a,z0=z0,z1=z1,a=cx,b=cx,cy=cy,sh=sh,mute=mute))
    if id: L(id)
s(M+'43108.mp4',2.3,2*B,1.3,.335,.42,1.12,1.3,.5,12,0,'h')
s(M+'43107.mp4',2,3*B,1,.56,.505,1.25,1.8,.0,10,0,'h')
s(M+'4781.mp4',11.45,3*B,1,.59,.59,1.0,1.28,.22,5,0,'g')
s(M+'42130.mp4',.15,1.35,1,.50,.47,1.15,1.35,.55,4,0,'y');L('pack')
s('box.mp4',.25,1.75,1,.412,.408,1.7,1.0,.60,2,0,'x');L('label')
dav(10.95,12.65,1.3,1.62,.38,.34,4,'gone',1)
s(M+'4727.mp4',8.65,1.80,1,.35,.35,1.0,1.30,.05,2,0,'p');L('cop')
s(M+'4781.mp4',1.85,1.75,1,.58,.58,1,1.22,.40,2,0,'g');L('shrug')
s(M+'43095.mp4',.1,1.15,1,.62,.60,1,1.08,.5,0,1,'s');L('lied')
s(M+'43095.mp4',1.25,2*B,1,.60,.58,1.1,1.0,.5,5,1,'s');L('drop')
s(M+'43095.mp4',2.1,2*B,1.3,.40,.38,1.75,2.0,.93,8,1,'s')
s(M+'43101.mp4',.55,3*B,1.3,.20,.38,1.0,1.15,.4,10,0,'t')
s(M+'17376.mp4',7.86,1*B,1,.50,.50,1.0,1.2,.5,14,0,'l');L('p1')
s(M+'43090.mp4',1.0,4*B,1.1,.33,.41,1.0,1.1,.55,4,1,'d');L('side')
s(M+'17376.mp4',10.74,1*B,1,.48,.52,1.2,1.0,.5,14,0,'l');L('p2')
s(M+'43111.mp4',1.0,2*B,1.2,.38,.42,1.3,1.45,.45,4,0,'t')
s(M+'43107.mp4',7.6,1*B,1,.52,.52,1.5,1.6,.05,10)
s(M+'43108.mp4',3.75,2*B,1.0,.52,.70,1.0,1.12,.5,10)
n.append(dict(blk=.6));L('crash')
s('box.mp4',.05,1.3,1,.42,.412,1.0,1.06,.50,3,0,'x');L('touch')
dav(1.02,2.38,1.22,1.34,.33,.42,5,'d1')
dav(2.38,3.30,1.46,1.56,.34,.34,6)
dav(3.30,4.26,1.66,1.74,.32,.30,4)
s('box.mp4',2.05,.55,1,.40,.40,1.0,1.10,.45,4,0,'x');L('hands')
dav(4.42,5.97,1.30,1.46,.29,.36,4,'d2')
dav(5.97,6.86,1.60,1.74,.28,.30,4)
dav(7.02,7.79,1.34,1.42,.29,.38,4)
dav(7.79,8.68,1.62,1.78,.29,.30,4)
s(I+'43240.mp4',0.1,2.0,1,.5,.5,1.25,1.75,.10,2,0,'w');L('wait')
s(M+'42124.mp4',1.6,.90,1,.58,.58,1.15,1.35,.5,3,0,'b');L('inside')
s(I+'40127.mp4',1.5,1.45,1,.5,.5,1,1.25,.55,3,0,'k');L('clip')
dav(17.24,18.56,1.28,1.42,.36,.38,4,'d3')
dav(18.56,19.22,1.60,1.68,.36,.31,4)
dav(19.60,20.45,1.34,1.40,.36,.38,4)
dav(20.45,21.40,1.54,1.66,.36,.32,4)
dav(21.72,23.02,1.36,1.60,.38,.36,4,'d4')
for q,(f,t,k) in enumerate((('40128',1.5,2),('43232-4k',2,1),('43222-4k',1.5,2),('43227-4k',2,1),('43238-4k',2,1),('43242',2.5,2),('43238-4k',4,2))):
    s(I+f+'.mp4',t,k*B,1,.5,.5,1.06,1.22,.45,3,0,'k')
    if q==0: L('boom')
s(M+'4727.mp4',7.55,1.60,1,.365,.365,1.2,1.38,.05,2,0,'p');L('happy')
s(M+'4781.mp4',12.35,1.75,1,.60,.60,1.05,1.32,.30,0,0,'g');L('plan')
n.append(dict(clip='De.mp4',lim=3.2));L('end')
G=dict(
 y="huesaturation=colors=c+b+g:saturation=-.5:strength=2,colorbalance=rm=.06:gm=.02:bm=-.24:bh=-.30:gh=-.03,curves=all='0/0 .5/.37 1/.82'",
 w="curves=all='0/0 .1/.08 .5/.64 1/1',colorbalance=rm=.03:bm=-.03",
 x="huesaturation=colors=c+b+g:saturation=-.55:strength=2,colorbalance=rm=.03:bm=-.04:bh=-.03,curves=all='0/0 .1/.05 .5/.47 .85/.87 1/.97'",
 l="curves=all='0/0 .1/.05 .5/.55 1/1',eq=saturation=.85",
 h="huesaturation=colors=c+b:saturation=-.2:strength=1.5,eq=gamma=1.14:saturation=1.1,colorbalance=rm=.04:bm=-.04:rh=.03:bh=-.04,curves=all='0/0 .1/.06 .5/.53 .85/.93 1/1'",
 d="huesaturation=colors=c+b:saturation=-.3:strength=1.5,colorbalance=rm=.04:bm=-.04:rh=.03:bh=-.04:bs=.02,curves=all='0/0 .1/.06 .5/.5 .85/.9 1/.98'",
 t="huesaturation=hue=26:colors=c+b:saturation=-.4:strength=2.5,colorbalance=rm=.02:gm=.02:bm=-.05:bh=-.03,curves=all='0/0 .1/.06 .5/.56 .85/.9 1/.98'",
 s="colorbalance=rm=.03:bm=-.04,curves=all='0/0 .1/.08 .5/.55 1/1'",
 p="curves=all='0/0 .1/.06 .5/.49 1/.97',colorbalance=rm=.02:bm=-.03",
 g="curves=all='0/0 .1/.05 .5/.47 .8/.79 1/.95',colorbalance=rm=.03:bm=-.03",
 b="huesaturation=colors=m+b:saturation=-.75:strength=3,colorbalance=rm=.02:gm=.03,curves=all='0/0 .2/.1 .5/.45 1/1'",
 k="curves=all='0/0 .1/.07 .5/.53 .85/.9 1/.98',eq=saturation=.95,colorbalance=rm=.02:bm=-.02")
t=0;ed=[]
for x in n:
    if 'clip' in x: x['d']=min(x.get('lim',99),float(S.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=duration','-of','csv=p=0',x['clip']],capture_output=True,text=True).stdout))
    if 'blk' in x: x['d']=x['blk']
    a=round(t*24);t+=x['d'];x['n']=round(t*24)-a;x['a0']=a/24
    ed.append(dict(at=a/24,n=x['n'],id=x.get('id'),dav=x.get('dav',0),t=x.get('t',0),mute=x.get('mute',0)))
json.dump(ed,open('cuts2.json','w')); print(t,[(k,e['id'],round(e['at'],2)) for k,e in enumerate(ed)])
def r(k):
    x=n[k];o=f'seg2/{k:02d}.mp4';N=x['n'];enc=['-an','-r','24','-frames:v',str(N),'-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-video_track_timescale','12288',o]
    if 'blk' in x: c=['-f','lavfi','-i','color=black:s=1080x1920:r=24']
    elif 'dav' in x:
        T=N/24; on=f'min(1,on/{N})'; sh=x['sh']; zz=f"({x['z0']}+({x['z1']-x['z0']})*(1-pow(1-{on},2)))"
        vf=(f"fps=24,scale=2160:3840:flags=lanczos,zoompan=z='{zz}':x='max(0,min(iw-iw/zoom,iw*{x['a']}-iw/zoom/2+{sh}*sin(on*.9)+{sh*.7}*sin(on*.37)))':y='max(0,min(ih-ih/zoom,ih*{x['cy']}-ih/zoom*.36+{sh}*cos(on*.7)))':d=1:s=1080x1920:fps=24,"
            f"unsharp=5:5:0.6,{DV},vignette=PI/6,noise=alls=6:allf=t,setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p")
        c=['-ss',str(x['t']),'-t',str(T+.3),'-i','d1.mp4','-vf',vf]
    elif 'clip' in x: c=['-i',x['clip'],'-vf','fps=24,setsar=1,tpad=stop_mode=clone:stop_duration=1']
    else:
        T=N/24; u=f'min(1,n/{N})'
        W,H=map(int,S.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',x['f']],capture_output=True,text=True).stdout.strip().split(','))
        sh=x['sh']
        pre=f"setpts=(PTS-STARTPTS)/{x['sp']},fps=24,"+('hflip,' if x['fl'] else '')
        # zoompan keeps source aspect of output: pad window by using full-height 9:16 strip that follows cx, slightly wider than needed
        Hs=2560; cwz=1440; Wc=min(W,int(H*9/16/2)*2)
        on=f'min(1,on/{N})'; zz=f"({x['z0']}+({x['z1']-x['z0']})*{on})"; cc=f"({x['a']}+({x['b']-x['a']})*{u})"
        k0=1.02 if sh else 1.0
        pre+=f"crop={Wc}:{H}:x='max(0,min({W-Wc},{W}*{cc}-{Wc/2}))':y=0,scale={cwz}:{Hs}:flags=bicubic,zoompan=z='{zz}*{k0}':x='max(0,min(iw-iw/zoom,(iw-iw/zoom)/2+{sh}*sin(on*2.1)+{sh*.6}*sin(on*3.7)))':y='max(0,min(ih-ih/zoom,(ih-ih/zoom)*{x['cy']}+{sh}*cos(on*2.7)))':d=1:s=1080x1920:fps=24,"
        vf=pre+G[x['g']]+",vignette="+('PI/8' if x['g'] in 'hdtgpsxlyw' else 'PI/5.5')+",noise=alls=6:allf=t,setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p"
        c=['-ss',str(x['t']),'-t',str(T*x['sp']+.3),'-i',x['f'],'-vf',vf]
    q=S.run(['ffmpeg','-nostdin','-v','error','-y']+c+enc,capture_output=True,text=True); 
    if q.returncode or q.stderr: print(k,q.stderr[-400:])
ks=[int(v) for v in sys.argv[1:]] or range(len(n))
with P(3) as e: list(e.map(r,ks))
open('seg2/l.txt','w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(n))))
S.run('ffmpeg -nostdin -v error -y -f concat -safe 0 -i seg2/l.txt -c copy raw2.mp4',shell=True)
