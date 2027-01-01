import json,re
from PIL import ImageFont
FS=138; F=ImageFont.truetype('fonts/Heebo-ExtraBold.ttf',int(FS*.682)); SP=F.getlength(' ')+6
C=json.load(open('cuts2.json')); CUT=[x['at'] for x in C]; V=json.load(open('at2.json')); w0=json.load(open('v/w.json')); w1=json.load(open('v2/w.json'))
def nw(k): q=w0[k[3]] if k[1]=='/' else w1[k[4]]; return [[a,b] for _,a,b in q]
TX={'v/n0':('למה כולם רודפים אחרי סבתא?!',[2,2,1]),'v2/m0':('דקה קודם לכן לדוד הגיעה חבילה',[3,1,2]),'v2/m1':('והיא נעלמה',[2]),'v2/m2':('השוטר שאל את סבתא',[2,2]),'v2/m3':('סבתא לא ראתה כלום',[2,2]),'v/n4':('סבתא שיקרה',[2]),'v/n5':('היום היא בת שבעים ושלוש',[3,2]),'v2/m4':('הנכד שלה לא מצא תור',[2,3]),'v2/m5':('אז היא לקחה את מכונת התספורת',[3,3]),'v/n7':('השוטר כבר לא כועס',[2,2]),'v2/m6':('סבתא תכננה הכול',[1,2])}
Q=[] # (words,group sizes,id,hard end)
for k,(x,g) in TX.items():
    T=nw(k)
    if k=='v/n5': T=T[:3]+[[.92,1.36],[1.36,1.8]]
    assert len(T)==len(x.split())==sum(g),k
    Q.append(([(a,V[k]+p,V[k]+q) for a,(p,q) in zip(x.split(),T)],g,k))
D=[]
for l in open('tr.txt').read().split('== 2')[0].splitlines():
    for a,b,c in re.findall(r'(\S+?)\[([\d.]+)-([\d.]+)\]',l):
        z0=len(D)
        for p in C:
            if p['dav'] and not p['mute'] and p['t']-.05<=float(b)<p['t']+p['n']/24-.03: del D[z0:]; D.append((a.strip(',.?'),max(p['at'],p['at']+float(b)-p['t']),min(p['at']+p['n']/24+.3,p['at']+float(c)-p['t'])))
assert len(D)==29,(len(D),[d[0] for d in D])
Q.append((D[:17],[4,2,3,2,2,2,2],'d')); Q.append((D[17:],[3,2,2,3,2],'d'))
HEAD=open('a.ass').read().split('[Events]')[0]+"[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
t=lambda x:f"0:{int(x//60):02d}:{x%60:05.2f}"; o=HEAD
OFF=[p['at'] for p in C if p['id'] in('hands','wait','boom','end','crash')]
for W,g,i in Q:
    k=0
    for n in g:
        q=W[k:k+n]; k+=n; big=2.1 if i=='v/n0' and n==1 else 1.25
        wd=[F.getlength(x[0])*big for x in q]
        if sum(wd)>930: big*=930/(sum(wd)+SP*n); wd=[F.getlength(x[0])*big for x in q]
        PP=SP*1.2; x0=540+(sum(wd)+PP*(n-1))/2; st=0 if i=='v/n0' and k==n else max(0,q[0][1]-.04); end=q[-1][2]+.3
        if k<len(W): end=min(end,W[k][1]-.05)
        for c in (CUT if i!='d' else OFF):
            if c>q[-1][2]-.12: end=min(end,c-.01)
        y=1445 if i in('v2/m2','v/n7') else 1335
        if i=='v2/m0' and k>3: y=1560
        for m,x in enumerate(q):
            px=x0-wd[m]/2; x0-=wd[m]+PP; on=st if m==0 else x[1]-.04; off=q[m+1][1]-.04 if m+1<n else end
            for lo,hi,col in((st,on,'&HF4F8FA&'),(on,off,'&H35B6E8&'),(off,end,'&HF4F8FA&')):
                if hi-lo<.02: continue
                z=int(100*big); pop=rf'\fscx{z-14}\fscy{z-14}\t(0,90,\fscx{z}\fscy{z})' if lo==on else rf'\fscx{z}\fscy{z}'
                o+=f"Dialogue: 0,{t(lo)},{t(hi)},C,,0,0,0,,{{\\pos({px:.0f},{y})\\1c{col}{pop}}}\u200f{x[0]}\u200f\n"
open('all2.ass','w').write(o)
