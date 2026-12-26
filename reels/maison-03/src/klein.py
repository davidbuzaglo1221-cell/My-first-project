"""klein.py jobs.json : [{name, prompt, refs:[paths], w,h, seed}] -> gen/<name>.png (text encoded first, then the image model alone in memory)"""
import sys,json,gc,time,torch
from PIL import Image
from diffusers import Flux2KleinPipeline
R='models/klein'; jobs=json.load(open(sys.argv[1])); torch.set_num_threads(4)
p=Flux2KleinPipeline.from_pretrained(R,transformer=None,vae=None,torch_dtype=torch.bfloat16); t=time.time()
with torch.inference_mode():
    emb=[p.encode_prompt(prompt=j['prompt'],device='cpu')[0].clone() for j in jobs]
torch.save(emb,'ngt/emb.pt'); print('text',round(time.time()-t),flush=True); del p; gc.collect()
p=Flux2KleinPipeline.from_pretrained(R,text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
for j,e in zip(jobs,emb):
    import os
    if os.path.exists(f"gen2/{j['name']}.png"): continue
    t=time.time(); refs=[Image.open(r).convert('RGB') for r in j.get('refs',[])]
    im=p(image=refs or None,prompt_embeds=e,width=j.get('w',576),height=j.get('h',1024),num_inference_steps=4,guidance_scale=1.0,generator=torch.Generator().manual_seed(j.get('seed',1))).images[0]
    im.save(f"gen2/{j['name']}.png"); print('OK',j['name'],round(time.time()-t),flush=True)
