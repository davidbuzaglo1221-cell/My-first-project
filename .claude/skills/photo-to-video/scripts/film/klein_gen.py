import torch,sys,time,os
from PIL import Image,ImageOps
from diffusers import Flux2KleinPipeline
from shots import S
p=Flux2KleinPipeline.from_pretrained("klein",text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
E=torch.load("klein_emb.pt"); os.makedirs("img",exist_ok=True)
seed=int(os.environ.get("SEED","7")); W,H=576,1024
for k in sys.argv[1:]:
  out=f"img/{k}.png"; t=time.time()
  im=[Image.open("salon_src.jpg" if r=="salon" else f"img/{r}.png").convert("RGB") for r in S[k][0]]
  im=[ImageOps.contain(i,(640,640)) for i in im]
  with torch.no_grad():
    r=p(image=im or None,prompt_embeds=E[k],width=W,height=H,num_inference_steps=4,guidance_scale=1.0,generator=torch.Generator().manual_seed(seed)).images[0]
  r.save(out); print(k,round(time.time()-t),flush=True)
