import json,re
from PIL import ImageFont
FS=230; F=ImageFont.truetype('fonts/Karantina.ttf',round(FS*0.9200)); SP=F.getlength(' ')+10
C=json.load(open('cuts4.json')); CUT=[x['at'] for x in C]; V=json.load(open('at4.json')); w3=json.load(open('v3/words.json'))
def nw(k): return w3[k[3:]]
TX={'v3/s1':('היום היא חוגגת שבעים ושלוש',[3,2]),'v3/s2':('וכל המשטרה אחריה',[2,1]),'v3/s3':('הכול התחיל בחבילה אחת',[2,2]),'v3/s4':('שלא הייתה שלה',[3]),'v3/s5':('דוד חיפש אותה',[1,2]),'v3/s6':('השוטר שאל שאלות',[2,1]),'v3/s7':('סבתא הציעה לו עוגה',[2,2]),'v3/d8':('ונעלמה',[1]),'v3/s9':('סבתא לא רצתה את החבילה',[3,2]),'v3/s10':('היא רצתה תור לנכד',[3,1]),'v3/s11':('והשוטר',[1]),'v3/s13':('סבתא תכננה הכול',[1,2])}
Q=[] # (words,group sizes,id,hard end)
for k,(x,g) in TX.items():
    T=nw(k)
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
HEAD=re.sub(r'Heebo[^,]*,[\d.]+','Karantina,230',open('a.ass').read().split('[Events]')[0])+"[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
t=lambda x:f"0:{int(x//60):02d}:{x%60:05.2f}"; o=HEAD
OFF=[p['at'] for p in C if p['id'] in('hands','inside','boom','end','crash')]
for W,g,i in Q:
    k=0
    for n in g:
        q=W[k:k+n]; k+=n
        if i=='v3/s5' and n==1: continue
        big=1.35 if i in('v3/d8','v3/s11') or (i=='v3/s10' and n==1) else 1.0
        wd=[F.getlength(x[0])*big for x in q]
        if sum(wd)>930: big*=930/(sum(wd)+SP*n); wd=[F.getlength(x[0])*big for x in q]
        PP=SP*1.2; x0=540+(sum(wd)+PP*(n-1))/2; st=max(0,q[0][1]-.04); end=q[-1][2]+.3
        if k<len(W): end=min(end,W[k][1]-.05)
        for c in (CUT if i!='d' else OFF):
            if c>q[-1][2]-.12: end=min(end,c-.01)
        y=1400
        if i=='v3/s4': y=1590
        for m,x in enumerate(q):
            px=x0-wd[m]/2; x0-=wd[m]+PP; on=st if m==0 else x[1]-.04; off=q[m+1][1]-.04 if m+1<n else end
            for lo,hi,col in((st,on,'&HF4F8FA&'),(on,off,'&H35B6E8&'),(off,end,'&HF4F8FA&')):
                if hi-lo<.02: continue
                z=int(100*big); pop=rf'\fscx{z-14}\fscy{z-14}\t(0,90,\fscx{z}\fscy{z})' if lo==on else rf'\fscx{z}\fscy{z}'
                o+=f"Dialogue: 0,{t(lo)},{t(hi)},C,,0,0,0,,{{\\pos({px:.0f},{y})\\1c{col}{pop}}}\u200f{x[0]}\u200f\n"
open('all4.ass','w').write(o)
