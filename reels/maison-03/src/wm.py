"""wanc.py jobs.json: second image-to-video worker (Wan 2.2 5B Turbo) on this CPU. Jobs: [{name,image,prompt,seconds,seed}] -> clips/<name>.mp4"""
import sys,json,gc,time,os,torch,numpy as np
from PIL import Image
from diffusers import WanTransformer3DModel,WanImageToVideoPipeline,AutoencoderKLWan,GGUFQuantizationConfig,FlowMatchEulerDiscreteScheduler
from diffusers.utils import export_to_video
torch.set_num_threads(4); os.makedirs('clips',exist_ok=True); W,H=480,864
jobs=json.load(open(sys.argv[1]))
from transformers import AutoTokenizer,UMT5EncoderModel
E=torch.load(sys.argv[2])
tr=WanTransformer3DModel.from_single_file('wan/Wan2_2-TI2V-5B-Turbo-Q8_0.gguf',config='wan/d/transformer',quantization_config=GGUFQuantizationConfig(compute_dtype=torch.bfloat16),torch_dtype=torch.bfloat16)
gc.collect()
vae=AutoencoderKLWan.from_pretrained('wan/d/vae',torch_dtype=torch.bfloat16)
p=WanImageToVideoPipeline(tokenizer=None,text_encoder=None,transformer=tr,vae=vae,scheduler=FlowMatchEulerDiscreteScheduler(shift=5.0),expand_timesteps=True)
print('model ok',flush=True)
for j,e in zip(jobs,E):
    if os.path.exists(f"clips/{j['name']}.mp4"): continue
    t=time.time(); n=round(j.get('seconds',2.5)*6)*4+1
    im=Image.open(j['image']).convert('RGB').resize((W,H),Image.LANCZOS)
    z=p(image=im,prompt_embeds=e,height=H,width=W,num_frames=n,num_inference_steps=4,guidance_scale=1.0,output_type='latent',generator=torch.Generator().manual_seed(j.get('seed',11))).frames; t2=time.time(); print('lat',j['name'],tuple(z.shape),round(t2-t),flush=True)
    torch.save(z,f"ngt/z_{j['name']}.pt")
    m=torch.tensor(vae.config.latents_mean).view(1,-1,1,1,1); s=torch.tensor(vae.config.latents_std).view(1,-1,1,1,1)
    with torch.inference_mode(): v=vae.decode((z.float()*s+m).to(torch.bfloat16)).sample[0].float()
    v=((v/2+.5).clamp(0,1)).permute(1,2,3,0).numpy(); gc.collect()
    export_to_video(list(v),f"clips/{j['name']}.mp4",fps=24,quality=9); print('OK',j['name'],round(t2-t),round(time.time()-t2),flush=True)
