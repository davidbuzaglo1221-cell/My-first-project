# fill the text area with real pixels carried along the motion from neighbouring frames; LaMa only where none exist
import cv2,numpy as np,pickle,glob,os,sys
F=sorted(glob.glob('fr/*.png')); M=pickle.load(open('mask.pkl','rb')); os.makedirs('ok',exist_ok=True)
a,b,maxage=[int(x) for x in sys.argv[1:4]]; I=list(range(a-1,b+2)); cv2.setNumThreads(1)
O={i:cv2.imread(F[i]) for i in I}; K={}; L={}
for i in I:
    k=np.zeros((1280,720),'u1')
    if i in M: k[M[i][0]:M[i][1]]=M[i][2]
    K[i]=k>0; p=f'cl/{i:04d}.png'; L[i]=cv2.imread(p) if K[i].any() else O[i]
D=cv2.DISOpticalFlow_create(1); G={i:cv2.cvtColor(L[i],cv2.COLOR_BGR2GRAY) for i in I}
yy,xx=np.mgrid[0:1280,0:720].astype('f4')
def flow(i,j):
    f=D.calc(G[i],G[j],None); bad=K[i]|cv2.dilate(K[j].astype('u1'),np.ones((5,5)))>0; g=(~bad).astype('f4'); n=cv2.GaussianBlur(f*g[...,None],(0,0),11); d=cv2.GaussianBlur(g,(0,0),11)[...,None]
    n2=cv2.GaussianBlur(f*g[...,None],(0,0),40)/(cv2.GaussianBlur(g,(0,0),40)[...,None]+1e-4); s=np.where(d>.03,n/(d+1e-6),n2); f=np.where(K[i][...,None],s,f); return f.astype('f4')
def go(seq):
    P={};A={}; p=None
    for i in seq:
        im=O[i].astype('f4'); age=np.zeros((1280,720),'f4')
        if K[i].any():
            if p is None: age[K[i]]=99; im[K[i]]=L[i][K[i]]
            else:
                f=flow(i,p); w=cv2.remap(P[p],xx+f[...,0],yy+f[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); g=cv2.remap(A[p],xx+f[...,0],yy+f[...,1],cv2.INTER_LINEAR,borderValue=99)+1
                e=abs(w-O[i]).mean(2)*(~K[i]); e=cv2.GaussianBlur(e.astype('f4'),(0,0),9)/(cv2.GaussianBlur((~K[i]).astype('f4'),(0,0),9)+1e-3); g+=np.clip(e-14,0,30)*1.5
                im=np.where(K[i][...,None],w,im); age=np.where(K[i],g,0)
        P[i]=im; A[i]=age.astype('f4'); p=i
    return P,A
Pf,Af=go(I); Pb,Ab=go(I[::-1]); st=[]
for i in I[1:-1]:
    wf=1/(1+Af[i])**3; wb=1/(1+Ab[i])**3; c=(Pf[i]*wf[...,None]+Pb[i]*wb[...,None])/(wf+wb)[...,None]; ag=np.minimum(Af[i],Ab[i]); l=np.clip((ag-maxage)/6,0,1); l=cv2.GaussianBlur(l.astype('f4'),(0,0),3)[...,None]
    r=c*(1-l)+L[i].astype('f4')*l; e=cv2.GaussianBlur(K[i].astype('f4'),(0,0),1.2)[...,None]; e=np.maximum(e,K[i][...,None]); cv2.imwrite(f'ok/{i:04d}.png',np.clip(O[i]*(1-e)+r*e,0,255).astype('u1')); st.append(float((ag[K[i]]>maxage).mean()))
print(a,b,'from LaMa',round(np.mean(st),2))
