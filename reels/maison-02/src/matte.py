import sys,os,numpy as np,subprocess,onnxruntime as ort,time
from PIL import Image
o=ort.SessionOptions(); o.enable_cpu_mem_arena=False; o.enable_mem_pattern=False; o.intra_op_num_threads=4
S=ort.InferenceSession('me/bire.onnx',o,providers=['CPUExecutionProvider']); inp=S.get_inputs()[0].name
os.makedirs('me/fr',exist_ok=True); os.makedirs('me/ma',exist_ok=True)
SEG={'K':(32.2,34.2)}
only=sys.argv[1:] 
for k,(a,b) in SEG.items():
    if only and k not in only[0]: continue
    subprocess.run(f'ffmpeg -v error -y -ss {a} -t {b-a} -i me/me.mp4 -vf fps=24 me/fr/{k}%04d.png',shell=True)
    fs=sorted(f for f in os.listdir('me/fr') if f[0]==k)
    if len(only)>1: fs=fs[::int(only[1])]
    for f in fs:
        if os.path.exists('me/ma/'+f): continue
        im=Image.open('me/fr/'+f).convert('RGB'); x=np.asarray(im.resize((1024,1024),Image.LANCZOS),'f4')/255
        x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4'); t=time.time()
        y=S.run(None,{inp:x})[-1]; y=1/(1+np.exp(-y.reshape(1024,1024))) if y.min()<-0.01 or y.max()>1.01 else y.reshape(1024,1024)
        Image.fromarray((y*255).astype('u1')).resize(im.size,Image.LANCZOS).save('me/ma/'+f)
    print(k,len(fs),round(time.time()-t,1),'s/frame',flush=True)
