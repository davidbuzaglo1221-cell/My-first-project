import cv2,numpy as np,pickle,os
M=pickle.load(open('mask.pkl','rb')); print(type(M[270][2]),M[270][2].shape,M[270][:2])
os.makedirs('cl0',exist_ok=True)
for i in range(262,281):
    p=f'cl/{i:04d}.png'; q=f'cl0/{i:04d}.png'
    if not os.path.exists(q): cv2.imwrite(q,cv2.imread(p))
    im=cv2.imread(q); y0,y1,m=M[i]; full=np.zeros(im.shape[:2],'u1')
    if m.shape==full.shape: full=m.astype('u1')
    else: full[y0:y1]=m[:y1-y0]
    full=cv2.dilate((full>0).astype('u1'),np.ones((25,25)))
    h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); sel=(full>0)&(h[...,2]>165)&(h[...,1]<120)
    a=cv2.GaussianBlur(sel.astype('f4'),(0,0),2)[...,None]; g=cv2.GaussianBlur(im,(0,0),7); gr=g.mean(2,keepdims=True)*np.array([1.03,1.0,.99])
    cv2.imwrite(p,np.clip(im*(1-a)+(.35*im.mean(2,keepdims=True)*[1.03,1,.99]+.65*gr)*a,0,255).astype('u1'))
