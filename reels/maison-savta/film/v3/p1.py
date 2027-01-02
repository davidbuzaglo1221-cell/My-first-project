from poster import *
r=whole(cut(cv2.imread('fz/r.png'),cv2.imread('fz/rm.png',0)),760)
big=tall(fitw('סבתא','Karantina',980),1.45); st=tagbox('מבוקשת',210)
def k(cv,t,i,N):
    e=eo(t/.20); put(cv,big,540,480-320*(1-e),1+.03*t)
    put(cv,r,560+16*t,1200,(.90+.12*e)+.05*t,2*(1-e)-1.5*t,shadow=16)
    e2=eo((t-.30)/.16)
    if t>.30: put(cv,st,300,1490,1.7-.7*e2,-7,shadow=10)
    if i==0: cv[:]=255-(255-cv)*.25
    yield cv
out('p1.mp4',k,int(sys.argv[1]) if len(sys.argv)>1 else 27)
