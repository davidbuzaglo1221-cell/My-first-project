import subprocess as S,re,sys
from PIL import ImageFont
FS=138
F=ImageFont.truetype('fonts/Heebo-ExtraBold.ttf',int(FS*.682)); SP=F.getlength(' ')+6
W=[];J=[]
for l in open('tr.txt').read().split('== 2')[0].splitlines():
    if '[' in l: W+=[(a,float(b),float(c)) for a,b,c in re.findall(r'(\S+?)\[([\d.]+)-([\d.]+)\]',l)]
def t(x): return f"{int(x//3600)}:{int(x%3600//60):02d}:{x%60:05.2f}"
# groups = word counts per cue, meaning stays whole
P=dict(a=(0.95,8.75,[4,2,3,2,2,2,2]),b=(17.15,23.05,[3,2,2,3,2]))
HEAD="""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: C,Heebo ExtraBold,138,&H00F4F8FA,&H00F4F8FA,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,5,4,5,40,40,0,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""
for k,(s,e,G) in P.items():
    w=[x for x in W if s<=x[1] and x[2]<=e]; assert sum(G)==len(w),(k,len(w),[x[0] for x in w])
    o=HEAD; i=0
    for gi,n in enumerate(G):
        g=w[i:i+n]; i+=n; nxt=w[i][1] if i<len(w) else e
        cl=[y[0].strip(",.?") for y in g]; wd=[F.getlength(c) for c in cl]; tot=sum(wd)+SP*(n-1); x0=540+tot/2; cs=[]
        for q in wd: cs.append(x0-q/2); x0-=q+SP
        end=min(g[-1][2]+.25,nxt-.04); st=g[0][1]-.04
        for m,c in enumerate(cl):
            on=g[m][1]-.04; off=(g[m+1][1]-.04) if m+1<n else end
            for lo,hi,col in((st,on,'&HF4F8FA&'),(on,off,'&H35B6E8&'),(off,end,'&HF4F8FA&')):
                if hi-lo<.02: continue
                pop=r'\fscx86\fscy86\t(0,90,\fscx100\fscy100)' if lo==on else ''
                o+=f"Dialogue: 0,{t(lo-s)},{t(hi-s)},C,,0,0,0,,{{\\pos({cs[m]:.0f},1235)\\1c{col}{pop}}}{c}\n"
    open(k+'.ass','w').write(o)
    d=e-s; N=int(d*24)
    # slow push in on him; crop follows his side of the room
    z={'a':'1.36+0.16*on/%d'%N,'b':'1.38+0.20*on/%d'%N}[k]; cx={'a':'0.30','b':'0.34'}[k]
    vf=(f"fps=24,scale=2160:3840:flags=lanczos,zoompan=z='{z}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2))':y='max(0,min(ih-ih/zoom,ih*0.50-ih/zoom/2))':d=1:s=1080x1920:fps=24,"
        "unsharp=5:5:0.5,huesaturation=hue=-8:saturation=-0.62:intensity=-0.22:colors=g:strength=2,curves=all='0/0 0.2/0.13 0.5/0.49 0.78/0.74 1/0.88',colorbalance=rs=-.03:bs=.05:rm=.03:bm=-.03:rh=.05:bh=-.06,"
        f"vignette=PI/4.8,ass={k}.ass:fontsdir=fonts,noise=alls=6:allf=t,format=yuv420p")
    af="highpass=f=85,afftdn=nr=10:nf=-42,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=48000"
    J.append(S.Popen(['ffmpeg','-nostdin','-v','error','-y','-ss',str(s),'-t',str(d),'-i','d1.mp4','-vf',vf,'-af',af,'-c:v','libx264','-crf','17','-preset','veryfast','-c:a','aac','-b:a','256k','-ac','2',f'D{k}.mp4']))
[j.wait() for j in J]
