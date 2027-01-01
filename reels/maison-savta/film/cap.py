import json
from PIL import ImageFont
FS=138; F=ImageFont.truetype('fonts/Heebo-ExtraBold.ttf',int(FS*.682)); SP=F.getlength(' ')+6
V={int(k):v for k,v in json.load(open('v/at.json')).items()}; w=json.load(open('v/w.json'))
G={0:[2,2,1],1:[3],2:[2,3,1],3:[1,2],4:[2],5:[3,2],6:[2,1,2],7:[2,2]}
TX={0:'למה כולם רודפים אחרי סבתא?!',1:'דקה קודם לכן',2:'השוטר שאל אם היא ראתה חבילה',3:'סבתא אמרה שלא',4:'סבתא שיקרה',5:'היום היא בת שבעים ושלוש',6:'כל זה בשביל מכונת תספורת',7:'השוטר כבר לא כועס'}
CUT=[a for a,_ in json.load(open('cuts.json'))]
HEAD=open('a.ass').read().split('[Events]')[0]+"[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
t=lambda x:f"0:{int(x//60):02d}:{x%60:05.2f}"; o=HEAD
for i,g in G.items():
    T=[[a,b] for _,a,b in w[str(i)]]
    if i==5: T=T[:3]+[[.92,1.36],[1.36,1.8]]
    tx=TX[i].split(); assert len(tx)==len(T)==sum(g),i; k=0
    for n in g:
        c=tx[k:k+n]; q=T[k:k+n]; k+=n; big=2.1 if i==0 and n==1 else 1.25; PP=SP*1.2
        wd=[F.getlength(x)*big for x in c]; x0=540+(sum(wd)+PP*(n-1))/2; st=0 if i==0 and k==n else max(0,V[i]+q[0][0]-.04); end=V[i]+(T[k][0]-.05 if k<len(T) else q[-1][1]+.3); mid=V[i]+q[-1][1]-.12; end=min([end]+[x-.01 for x in CUT if x>mid])
        for m,x in enumerate(c):
            px=x0-wd[m]/2; x0-=wd[m]+PP; on=st if m==0 else V[i]+q[m][0]-.04; off=V[i]+q[m+1][0]-.04 if m+1<n else end
            for lo,hi,col in((st,on,'&HF4F8FA&'),(on,off,'&H35B6E8&'),(off,end,'&HF4F8FA&')):
                if hi-lo<.02: continue
                s=int(100*big); pop=rf'\fscx{s-14}\fscy{s-14}\t(0,90,\fscx{s}\fscy{s})' if lo==on else rf'\fscx{s}\fscy{s}'
                o+=f"Dialogue: 0,{t(lo)},{t(hi)},C,,0,0,0,,{{\\pos({px:.0f},{1445 if i in(2,7) else 1335})\\1c{col}{pop}}}\u200f{x}\u200f\n"
open('all.ass','w').write(o)
