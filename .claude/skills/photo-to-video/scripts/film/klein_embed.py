import torch,sys
from diffusers import Flux2KleinPipeline
from shots import S
p=Flux2KleinPipeline.from_pretrained("klein",transformer=None,vae=None,torch_dtype=torch.bfloat16)
o=torch.load("klein_emb.pt")
with torch.no_grad():
  for k in sys.argv[1:]: o[k]=p.encode_prompt(prompt=S[k][1])[0].clone()
torch.save(o,"klein_emb.pt")
