import onnxruntime as ort,cv2,numpy as np,pickle,glob,sys,os
F=sorted(glob.glob('fr/*.png')); M=pickle.load(open('mask.pkl','rb')); k,n=int(sys.argv[1]),int(sys.argv[2])
o=ort.SessionOptions(); o.intra_op_num_threads=2; S=ort.InferenceSession('m/lama.onnx',o,providers=['CPUExecutionProvider']); N=[i.name for i in S.get_inputs()]
for i in [i for i in sorted(M) if M[i][2].any()][k::n]:
    if os.path.exists(f'cl/{i:04d}.png'): continue
    im=cv2.imread(F[i]); y0,y1,m=M[i]; full=np.zeros(im.shape[:2],'u1'); full[y0:y1]=m; Y=int(np.clip((y0+y1)//2-360,0,560)); c=im[Y:Y+720]; fm=full[Y:Y+720]
    a=cv2.cvtColor(cv2.resize(c,(512,512),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype('f4').transpose(2,0,1)[None]/255; mm=(cv2.resize(fm,(512,512),interpolation=cv2.INTER_AREA)>0).astype('f4')[None,None]
    r=S.run(None,{N[0]:a,N[1]:mm})[0][0].transpose(1,2,0)[...,::-1]; r=r if r.max()>2 else r*255
    r=cv2.resize(np.ascontiguousarray(r),(720,720),interpolation=cv2.INTER_CUBIC); w=np.maximum(cv2.GaussianBlur((fm>0).astype('f4'),(0,0),1.5),(fm>0))[...,None]
    im=im.astype('f4'); im[Y:Y+720]=c*(1-w)+r*w; cv2.imwrite(f'cl/{i:04d}.png',np.clip(im,0,255).astype('u1'))
