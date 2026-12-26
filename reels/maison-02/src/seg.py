import cv2,numpy as np,glob,sys,os
from ai_edge_litert.interpreter import Interpreter
I=Interpreter('me/mc.tflite',num_threads=2); I.allocate_tensors(); i=I.get_input_details()[0]['index'];o=I.get_output_details()[0]['index']
os.makedirs('me/sg',exist_ok=True)
for f in sorted(glob.glob(f'me/fr/{sys.argv[1]}*.png')):
    im=cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2RGB); acc=np.zeros((1280,720,6),'f4'); wt=np.zeros((1280,720,1),'f4')
    for y0,s in ((400,720),(300,980),(330,520)):
        x0=(720-s)//2 if s<=720 else 0
        c=im[y0:min(y0+s,1280),max(x0,0):max(x0,0)+min(s,720)]; h,w=c.shape[:2]
        I.set_tensor(i,(cv2.resize(c,(256,256),interpolation=cv2.INTER_AREA)/255.).astype('f4')[None]); I.invoke(); y=I.get_tensor(o)[0]; e=np.exp(y-y.max(-1,keepdims=True)); y=e/e.sum(-1,keepdims=True)
        acc[y0:y0+h,max(x0,0):max(x0,0)+w]+=cv2.resize(y,(w,h),interpolation=cv2.INTER_CUBIC); wt[y0:y0+h,max(x0,0):max(x0,0)+w]+=1
    a=acc/np.maximum(wt,1)
    g=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY).astype('f4')/255
    def gf(p,r=9,eps=2e-3):
        b=lambda z:cv2.blur(z,(2*r+1,2*r+1)); mi,mp=b(g),b(p); A=(b(g*p)-mi*mp)/(b(g*g)-mi*mi+eps); B=mp-A*mi; return b(A)*g+b(B)
    out=np.stack([gf(a[...,1]),gf(a[...,4]),gf(a[...,2]+a[...,3]+a[...,5]*.5)],-1).clip(0,1)
    cv2.imwrite(f.replace('/fr/','/sg/'),(out*255).astype('u1'))
