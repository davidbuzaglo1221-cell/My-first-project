import json
from PIL import ImageFont
e=json.load(open('edl.json')); E={x['id']:x for x in e['E']}; T=e['T']; PX=104; F=ImageFont.truetype('../fonts/Heebo-ExtraBold.ttf',PX); FS=PX*3008/2048; SP=F.getlength(' ')*1.15
V=json.load(open('at6.json')); L=[]
def voice(k,ws): L.append([(w,V[k][0]+a*V[k][1],V[k][0]+b*V[k][1]) for w,a,b in ws])
voice('hook',[('למה',0,.5),('כולם',.5,.82),('רודפים',.82,1.2),('אחרי',1.2,1.5),('סבתא?',1.5,1.9)])
voice('min',[('דקה',0,.4),('קודם',.4,.72),('לכן',.72,1.12)])
voice('sav',[('קודם',0,.50),('תתפסו',.50,1.24),('אותי,',1.24,1.70)]); voice('sav',[('יא',1.72,1.95),('חלשים!',1.95,3.0)])
voice('door',[('הדלת',0,.52),('נפתחת',.52,1.12),('לצד',1.12,1.50),('השני,',1.50,1.95)]); voice('door',[('חמודים!',1.96,3.1)])
voice('gua',[('זה',0,.35),('של',.35,.7),('הלקוחות',.7,1.25),('שלך,',1.25,1.6),('נכון?',1.6,2.0)]); voice('gua',[('אתה',2.18,2.55),('צודק.',2.55,2.9)])
voice('cut',[('נכנסים',0,.78),('עם',.78,.96),('בלגן.',.96,1.63)]); voice('cut',[('יוצאים',1.81,2.58),('עם',2.58,2.82),('נוכחות.',2.82,3.7)])
voice('end',[('הסבתא',0,.52),('כבר',.52,.72),('קבעה',.72,1.18),('תור.',1.18,1.5)]); voice('end',[('עכשיו',1.72,2.3),('תורך.',2.3,3.2)])
voice('go',[('שלח',0,.27),('הודעה,',.27,.80),('ונקבע.',1.0,1.53)])
def dv(ws):
    o=[]
    for w,a,b in ws:
        s=next(x for x in e['E'] if x['k']=='d1' and x['a']/30+.9-.04<=a<x['b']/30+.9-.02); t=s['at']+a-(s['a']/30+.9); o.append((w,t,t+b-a))
    L.append(o)
dv([('הלו,',1.14,1.86),('היי,',2.0,2.38)]); dv([('היי,',2.40,2.74),('היי,',2.74,3.28)]); dv([('מה',3.32,3.92),('זה?',3.92,4.2)])
dv([('מי',4.48,4.98),('הסכים',4.98,5.24),('לכם',5.24,5.48),('לגעת',5.48,5.84)]); dv([('לי',5.84,5.96),('בחבילה',5.97,6.42),('שלי?',6.42,6.8)])
dv([('זו',7.06,7.5),('חבילה',7.5,7.8),('פרטית',7.8,8.16),('שלי.',8.16,8.6)])
dv([('אתה',16.02,16.38),('יודע',16.38,16.62),('מה?',16.62,17.0)])
dv([('אם',17.32,17.84),('כבר',17.84,18.14),('הגעת',18.14,18.52)]); dv([('עד',18.54,18.72),('לכאן,',18.72,19.15)])
dv([('לפחות',19.66,20.02),('תצא',20.02,20.22),('מכאן',20.22,20.48)]); dv([('כמו',20.48,20.64),('שצריך.',20.64,21.35)])
dv([('בוא,',21.82,22.2),('תשב.',22.26,22.9)])
L.sort(key=lambda w:w[0][1]); t=lambda x:f"0:{int(x//60):02d}:{x%60:05.2f}"
o=f"[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\nScaledBorderAndShadow: yes\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: C,Heebo ExtraBold,{FS:.1f},&HFFFFFF,&HFFFFFF,&H000000,&H64000000,0,0,0,0,100,100,0,0,1,8,3,5,0,0,0,1\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
for j,q in enumerate(L):
    hook=q[0][0]=='למה'; rows=[q[:3],q[3:]] if hook else [q]; k=1.12 if hook or len(q)<=2 else 1.0
    end=min(q[-1][2]+.28,L[j+1][0][1]-.05 if j+1<len(L) else 9e9); cu=[x['at'] for x in e['E'] if q[-1][2]-.12<=x['at']<end]; end=cu[0] if cu else end; st=max(0,q[0][1]-.05)
    for r,row in enumerate(rows):
        wd=[F.getlength(x[0]) for x in row]; z=min(k,960/(sum(wd)+SP*(len(row)-1))); wd=[w*z for w in wd]; sp=SP*z; x0=540+(sum(wd)+sp*(len(row)-1))/2; y=(1510 if 'gua' in V and V['gua'][0]-.1<q[0][1]<V['gua'][0]+2.5 else 1545 if V['go'][0]-.1<q[0][1] else 1400)+r*135
        for x,w in zip(row,wd):
            px=x0-w/2; x0-=w+sp; i=q.index(x); on=max(st,x[1]-.03); on=st if on-st<.06 else on; off=q[i+1][1]-.03 if i+1<len(q) else end; S=int(100*z)
            for lo,hi,act in((st,on,0),(on,off,1),(off,end,0)):
                if hi-lo<.02: continue
                pop=rf'\1c&H2EC4FF&\fscx{S-12}\fscy{S-12}\t(0,80,\fscx{S+7}\fscy{S+7})\t(80,150,\fscx{S+3}\fscy{S+3})' if act else rf'\fscx{S}\fscy{S}'
                o+=f"Dialogue: {act},{t(lo)},{t(hi)},C,,0,0,0,,{{\\pos({px:.0f},{y}){pop}}}\u200f{x[0]}\u200f\n"
a=E['end']['at']+.12
for y,t1,sz in((1290,'MAISON DE',74),(1398,'BUZAGLO',128)): o+=f"Dialogue: 2,{t(a)},{t(T)},C,,0,0,0,,{{\\pos(540,{y})\\fnFrank Ruhl Libre Black\\b0\\fs{sz}\\fsp6\\bord4\\shad2\\fad(120,0)}}{t1}\n"
open('all6.ass','w').write(o); print(len(L),'captions')
