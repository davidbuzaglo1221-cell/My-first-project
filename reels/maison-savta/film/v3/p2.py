from poster import *
r=cut(cv2.imread('fz/dc.png'),cv2.erode(cv2.imread('fz/dcm.png',0),np.ones((7,7))),lo=.5,hi=.95); r=whole(r,800); print(r.shape)
g=r[:,:,1]; mx=np.maximum(r[:,:,0],r[:,:,2]); r[:,:,1]=np.minimum(g,mx)
big=tall(fitw('דוד','Karantina',960),1.5); st=tagbox('הבעלים של החבילה',150)
hh=r.shape[0]
def k(cv,t,i,N):
    e=eo(t/.20); put(cv,big,540,480-320*(1-e),1+.03*t)
    s=(.94+.08*e)+.05*t; put(cv,r,500+14*t,H-hh*s/2+130,s,0,shadow=16)
    e2=eo((t-.22)/.16)
    if t>.22: put(cv,st,540,1500,1.6-.6*e2,-4,shadow=10)
    if i==0: cv[:]=255-(255-cv)*.25
    yield cv
out('p2.mp4',k,int(sys.argv[1]) if len(sys.argv)>1 else 22)
