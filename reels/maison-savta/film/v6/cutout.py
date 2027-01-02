import cv2,numpy as np,onnxruntime as o
O='/home/user/My-first-project/reels/maison-savta/gen/out/'
s=o.InferenceSession('pu/seg.onnx',providers=['CPUExecutionProvider']); n=s.get_inputs()[0]; print(n.name,n.shape,n.type)
sh=[]
for k,f in dict(kiss='m_kiss_5',cream='m_cream_4',glass='m_glass_5',flour='m_flour_3').items():
    im=cv2.imread(O+f+'.png'); im=cv2.resize(im,(720,1280),interpolation=cv2.INTER_LANCZOS4); x=cv2.resize(im,(1024,1024))[...,::-1].astype('f4')/255
    x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4'); y=s.run(None,{n.name:x})[-1].squeeze(); y=1/(1+np.exp(-y)) if y.min()<-.01 or y.max()>1.01 else y
    a=cv2.resize(y.astype('f4'),(720,1280)); cv2.imwrite(f'pu/{k}.png',im); cv2.imwrite(f'pu/{k}_a.png',(a*255).clip(0,255).astype('u1'))
    m=(cv2.dilate(a,np.ones((21,21)))>.08).astype('u1')*255; sm=cv2.inpaint(cv2.resize(im,(180,320)),cv2.resize(m,(180,320)),6,cv2.INPAINT_TELEA); sm=cv2.GaussianBlur(sm,(0,0),3); b=cv2.resize(sm,(720,1280),interpolation=cv2.INTER_CUBIC)
    w=cv2.GaussianBlur(m.astype('f4')/255,(0,0),6)[...,None]; bg=(im*(1-w)+b*w).astype('u1'); cv2.imwrite(f'pu/{k}_b.png',bg); sh.append(np.hstack([cv2.resize(z,(288,512)) for z in(im,cv2.merge([(a*255).astype('u1')]*3),bg)]))
cv2.imwrite('f/pu.jpg',np.vstack([np.hstack(sh[:2]),np.hstack(sh[2:])]))
