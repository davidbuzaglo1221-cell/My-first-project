from poster import *
r=whole(cut(cv2.imread('fz/g.png'),cv2.imread('fz/gm.png',0)),1130); hh=r.shape[0]
yy,xx=np.mgrid[0:110,0:r.shape[1]]; ro=np.where(r[40,:,3]>128)[0]; cx=(ro.min()+ro.max())/2; rw=(ro.max()-ro.min())/2+14; tp=np.where(r[:,int(cx),3]>128)[0].min(); m=((xx-cx)/rw)**2+((yy-110)/(110-tp+2))**2<1; r[:110,:,3]*=cv2.GaussianBlur(m.astype('f4'),(0,0),1.5)
print(tp,cx,rw); print(r.shape)
l1=tall(fitw('הסבתא כבר','Karantina',900),1.0); l2=tall(fitw('קבעה תור.','Karantina',900),1.0); st=tagbox('ומה לגביך?',215)
f=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',62)
w=sum(f.getlength(c)+12 for c in 'MAISON DE BUZAGLO'); im=Image.new('RGBA',(int(w)+20,90),(18,14,10,0)); d=ImageDraw.Draw(im); x=10
for c in 'MAISON DE BUZAGLO': d.text((x,8),c,font=f,fill=(18,14,10,255)); x+=f.getlength(c)+12
br=np.array(im).astype('f4')
def k(cv,t,i,N):
    a=eo(t/.18); s=.96+.06*a+.012*t; put(cv,r,560,H-hh*s/2+95,s,0,shadow=14)
    put(cv,l1,540,360-400*(1-a),1+.006*t); b=eo((t-.12)/.18)
    if t>.12: put(cv,l2,540,600,(1.25-.25*b)+.006*t,0,min(1,b*1.5))
    c=eo((t-.95)/.16)
    if t>.95: put(cv,st,545,845,(1.8-.8*c)+.006*t,-4,shadow=10)
    e=eo((t-1.5)/.4)
    if t>1.5:
        put(cv,br,540,175,1,0,e)
    if i==0: cv[:]=255-(255-cv)*.25
    yield cv
out('p3.mp4',k,int(sys.argv[1]) if len(sys.argv)>1 else 78)
