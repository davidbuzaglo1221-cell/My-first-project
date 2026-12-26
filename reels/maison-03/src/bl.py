import sys,pickle,cv2,numpy as np,subprocess
for n in sys.argv[1:]:
    C=pickle.load(open(f'ngt/ca_{n}.pkl','rb')); H,W=C[0][0].shape[:2]
    P=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r 25 -i - -c:v libx264 -crf 10 -pix_fmt yuv420p clips/{n}.mp4',shell=True,stdin=subprocess.PIPE); S=[]
    for x,r,(a,b,c,d),l in C:
        h,w=r.shape[:2]; mx=(l[10]+l[12])/2-a; my=(l[11]+l[13])/2-b; mw=np.hypot(l[12]-l[10],l[13]-l[11]); o=x[b:d,a:c].astype('f4'); r=r.astype('f4'); r=np.clip(r+.6*(r-cv2.GaussianBlur(r,(0,0),1.4)),0,255)
        Y,X=np.mgrid[0:h,0:w].astype('f4'); lip=my-.10*mw+.10*mw*((X-mx)/(.5*mw))**2  # above this line his own moustache stays untouched
        E=np.exp(-(((X-mx)/(.42*mw))**2+((Y-my-.08*mw)/(.2*mw))**2))[...,None]; mo=(o*E).sum((0,1))/E.sum(); mr=(r*E).sum((0,1))/E.sum(); r=r+(mo/mo.mean()-mr/mr.mean())*r.mean(-1,keepdims=True)*.85*np.clip(E*1.6,0,1)
        g=np.clip((Y-my-.24*mw)/(.10*mw),0,1)[...,None]; r=r*(1-g)+np.minimum(r,o)*g
        M=np.zeros((h,w),'f4'); cv2.ellipse(M,(int(mx),int(my+.10*mw)),(int(.60*mw),int(0.38*mw)),0,0,360,1,-1); M=cv2.GaussianBlur(M,(0,0),.09*mw)*np.clip((Y-lip)/(.07*mw)+.5,0,1); M=M[...,None]
        y=x.copy(); y[b:d,a:c]=(r*M+o*(1-M)).clip(0,255); P.stdin.write(y.tobytes()); S.append(np.hstack([cv2.resize(z[b:d,a:c],(300,360)) for z in (x,y)]))
    P.stdin.close(); P.wait(); k=np.linspace(0,len(S)-1,5).astype(int); cv2.imwrite(f'ngt/b_{n}.jpg',np.hstack([S[i] for i in k]))
