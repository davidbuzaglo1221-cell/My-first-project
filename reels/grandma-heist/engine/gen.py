# still frames with Z-Image-Turbo: python gen.py seed key,key
import sys,os,torch,time,re,gc
src=open("/tmp/claude-0/s/859457835183/scratchpad/img.py").read()
ns={};exec(src.split("\nc=Client(")[0].replace("from gradio_client import Client",""),ns);P=ns["P"];L=ns["L"]
import json
if os.path.exists("over.json"): P.update(json.load(open("over.json")))
seed=int(sys.argv[1]);keys=sys.argv[2].split(",") if len(sys.argv)>2 else list(P)
from diffusers import ZImagePipeline,ZImageTransformer2DModel,AutoencoderKL,FlowMatchEulerDiscreteScheduler
torch.set_num_threads(4);b=torch.bfloat16;R="/root/vid/zi"
W,H=(int(x) for x in os.environ.get("SZ","576x1024").split("x"))
with torch.inference_mode():
    p=ZImagePipeline.from_pretrained(R,transformer=None,vae=None,torch_dtype=b)
    E={k:p.encode_prompt(P[k][0].upper()+P[k][1:]+L,do_classifier_free_guidance=False)[0] for k in keys}
    p.text_encoder=None;gc.collect()
    tr=ZImageTransformer2DModel.from_pretrained(R,subfolder="transformer",torch_dtype=b,low_cpu_mem_usage=True)
    vae=AutoencoderKL.from_pretrained(R,subfolder="vae",torch_dtype=torch.float32)
    p.register_modules(transformer=tr,vae=vae)
    for k in keys:
        t=time.time()
        im=p(prompt_embeds=E[k],height=H,width=W,num_inference_steps=9,guidance_scale=0.0,generator=torch.Generator().manual_seed(seed)).images[0]
        im.save(f"/root/vid/im/{k}_{seed}.png");print(k,round(time.time()-t),"s",flush=True)
