# Local image-to-video. ltx_gen.py id:frames ...
import torch,sys,time,os,cv2,numpy as np,imageio
from PIL import Image
from diffusers import LTXVideoTransformer3DModel,AutoencoderKLLTXVideo,FlowMatchEulerDiscreteScheduler,LTXConditionPipeline
from diffusers.pipelines.ltx.pipeline_ltx_condition import LTXVideoCondition
f="ltx/ltxv-2b-0.9.8-distilled.safetensors"
T=LTXVideoTransformer3DModel.from_single_file(f,config="ltx/transformer",torch_dtype=torch.bfloat16)
V=AutoencoderKLLTXVideo.from_single_file(f,config=os.environ.get("VCFG","ltx/vae95"),torch_dtype=torch.bfloat16); V.enable_tiling()
p=LTXConditionPipeline(scheduler=FlowMatchEulerDiscreteScheduler.from_pretrained("ltx/scheduler",use_dynamic_shifting=False,shift=1.0,shift_terminal=None),vae=V,text_encoder=None,tokenizer=None,transformer=T)
E=torch.load("ltx_emb.pt"); os.makedirs("vid",exist_ok=True)
W,H=int(os.environ.get("W","576")),int(os.environ.get("H","1024"))
for a in sys.argv[1:]:
  k,n=a.split(":"); n=int(n); t=time.time()
  im=cv2.imread(f"img/{k}.png"); im=cv2.fastNlMeansDenoisingColored(im,None,4,4,5,15)
  im=Image.fromarray(cv2.cvtColor(cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB))
  e,m=E[k]
  with torch.no_grad():
    r=p(conditions=[LTXVideoCondition(image=im,frame_index=0)]+([LTXVideoCondition(image=im,frame_index=n-1)] if os.environ.get("HOLD") else []),prompt_embeds=e,prompt_attention_mask=m,width=W,height=H,num_frames=n,frame_rate=24,
      timesteps=[1000,993,987,981,975,909,725],guidance_scale=1.0,decode_timestep=.05,decode_noise_scale=.025,image_cond_noise_scale=0.0,
      generator=torch.Generator().manual_seed(int(os.environ.get("SEED","3"))),output_type="np").frames[0]
  imageio.mimwrite(f"vid/{k}.mp4",(r*255).round().astype(np.uint8),fps=24,codec="libx264",quality=None,output_params=["-crf","10"])
  print(k,n,round(time.time()-t),flush=True)
