import subprocess as S,json,sys,os
from concurrent.futures import ThreadPoolExecutor as P
B=60/184.57; M='st/c/'; I='../ign/c/'
# name,file,src-in,dur(s),speed,cx0,cx1,zoom0,zoom1,cy,shake,flip,grade
D='d';n=[]
def s(f,t,d,sp=1,a=.5,b=None,z0=1,z1=None,cy=.5,sh=0,fl=0,g='d'): n.append(dict(f=f,t=t,d=d,sp=sp,a=a,b=a if b is None else b,z0=z0,z1=z1 or z0,cy=cy,sh=sh,fl=fl,g=g))
s(M+'43108.mp4',2.3,2*B,1.3,.335,.42,1.12,1.3,.5,12,0,'h')
s(M+'43107.mp4',2,3*B,1,.56,.505,1.25,1.8,.0,10,0,'h')
s(M+'4781.mp4',11.45,3*B,1,.59,.59,1.0,1.28,.22,5,0,'g')
s(M+'4727.mp4',.1,1.45,1,.40,.40,1,1.03,.5,0,0,'p')
s(M+'4727.mp4',8.65,2.40,1,.35,.35,1.25,1.38,.05,0,0,'p')
s(M+'4781.mp4',1.85,1.5,1,.58,.58,1,1.06,.45,0,0,'g')
s(M+'43095.mp4',.1,1.2+2*B,1,.62,.60,1,1.0,.5,0,1,'s')
s(M+'43095.mp4',2.1,2*B,1.3,.40,.38,1.75,2.0,.93,8,1,'s')
s(M+'43101.mp4',.55,4*B,1.15,.24,.50,1.0,1.25,.4,8,0,'t')
s(M+'43090.mp4',1.0,4*B,1.1,.33,.41,1.0,1.1,.55,4,1,'d')
s(M+'43111.mp4',1.0,2*B,1.2,.38,.42,1.3,1.45,.45,4,0,'t')
s(M+'43103.mp4',6.5,2*B,1.3,.52,.64,1.0,1.1,.5,6)
s(M+'43107.mp4',7.6,1*B,1,.52,.52,1.5,1.6,.05,10)
s(M+'43108.mp4',3.75,2*B,1.0,.52,.70,1.0,1.12,.5,10)
n.append(dict(blk=.75))
n.append(dict(clip='Da.mp4'))
s(M+'42124.mp4',1.5,1.45,1,.58,.58,1.15,1.35,.5,0,0,'b')
s(I+'40127.mp4',1.5,1.45,1,.5,.5,1,1.12,.55,0,0,'k')
n.append(dict(clip='Db.mp4'))
for f,t,k in(('43240',2.0,1),('40128',1.5,2),('43232-4k',2,1),('43222-4k',1.5,2),('43227-4k',2,1),('43238-4k',2,1),('43242',2.5,2),('43238-4k',4,2)): s(I+f+'.mp4',t,k*B,1,.5,.5,1.06,1.16,.45,3,0,'k')
s(M+'4727.mp4',7.55,1.65,1,.365,.365,1.25,1.36,.05,0,0,'p')
s(M+'4781.mp4',12.35,1.25,1,.60,.60,1.12,1.2,.35,0,0,'g')
n.append(dict(clip='De.mp4',lim=3.5))
G=dict(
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
    ed.append((round(a/24,3),x.get('f',x.get('clip','שחור'))))
json.dump(ed,open('cuts.json','w')); print(t,[e[0] for e in ed])
def r(k):
    x=n[k];o=f'seg/{k:02d}.mp4';N=x['n'];enc=['-an','-r','24','-frames:v',str(N),'-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-video_track_timescale','12288',o]
    if 'blk' in x: c=['-f','lavfi','-i','color=black:s=1080x1920:r=24']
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
        vf=pre+G[x['g']]+",vignette="+('PI/8' if x['g'] in 'hdtgps' else 'PI/5.5')+",noise=alls=6:allf=t,setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p"
        c=['-ss',str(x['t']),'-t',str(T*x['sp']+.3),'-i',x['f'],'-vf',vf]
    q=S.run(['ffmpeg','-nostdin','-v','error','-y']+c+enc,capture_output=True,text=True); 
    if q.returncode or q.stderr: print(k,q.stderr[-400:])
ks=[int(v) for v in sys.argv[1:]] or range(len(n))
with P(3) as e: list(e.map(r,ks))
open('seg/l.txt','w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(n))))
S.run('ffmpeg -nostdin -v error -y -f concat -safe 0 -i seg/l.txt -c copy raw.mp4',shell=True)
