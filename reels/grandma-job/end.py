import cv2,numpy as np,onnxruntime as ort,glob
s=cv2.imread(glob.glob('/root/.claude/uploads/*/84d53387-image.jpg')[0]); k=s.shape[1]/919
a,b=int(390*k),int(1605*k); ph=s[a:b]
pad=int(105*k); H,W=ph.shape[:2]
c=np.zeros((H+pad,W,3),np.uint8); c[pad:]=ph
# only the empty strip above the photo is painted in; nothing on the person is touched
q=c[:W].copy(); m=np.zeros((W,W),np.float32); m[:pad+3]=1; q[:pad+3]=ph[:pad+3][::-1]
x=cv2.resize(q,(512,512),interpolation=cv2.INTER_AREA)[...,::-1].astype(np.float32)/255; mm=(cv2.resize(m,(512,512))>0).astype(np.float32)
o=ort.InferenceSession('/root/.cache/photo3d/lama.onnx'); o=o.run(None,{i.name:v for i,v in zip(o.get_inputs(),(x.transpose(2,0,1)[None],mm[None,None]))})[0][0].transpose(1,2,0)
if o.max()<2:o=o*255
o=cv2.resize(np.clip(o,0,255)[...,::-1],(W,W),interpolation=cv2.INTER_CUBIC); c[:pad+3]=o[:pad+3]
h=c.shape[0]; w=int(h*9/16); x0=int(492*k-w/2); x0=max(0,min(W-w,x0)); c=cv2.resize(c[:,x0:x0+w],(1080,1920),interpolation=cv2.INTER_LANCZOS4)
cv2.imwrite('david_end.png',c)
v=cv2.VideoWriter('tmp.avi',cv2.VideoWriter_fourcc(*'FFV1'),30,(1080,1920))
for i in range(130):
    z=1+.05*i/129; v.write(cv2.warpAffine(c,np.float32([[z,0,540*(1-z)],[0,z,250*(1-z)]]),(1080,1920),flags=cv2.INTER_CUBIC))
v.release()
