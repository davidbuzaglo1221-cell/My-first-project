import torch
from transformers import T5EncoderModel,AutoTokenizer
from shots import S,NEG
t=AutoTokenizer.from_pretrained("ltx/tokenizer"); m=T5EncoderModel.from_pretrained("ltx/text_encoder",dtype=torch.bfloat16)
o={}
with torch.no_grad():
  for k,(r,q,mo) in S.items():
    if not mo: continue
    x=t([mo+" Photorealistic cinematic film footage, natural realistic motion, 35mm."],padding="max_length",max_length=128,truncation=True,return_tensors="pt")
    o[k]=(m(x.input_ids,attention_mask=x.attention_mask)[0].clone(),x.attention_mask)
torch.save(o,"ltx_emb.pt"); print("ok")
