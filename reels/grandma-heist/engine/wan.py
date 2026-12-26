# Wan 2.2 I2V A14B, 4-step distilled int8 weights streamed block by block on CPU (AMX bf16)
import torch,math,glob,time,sys,os,json,gc
import torch.nn.functional as F
from safetensors import safe_open
from safetensors.torch import load_file
torch.set_num_threads(4);B=torch.bfloat16
D="/root/vid/wan";HI=D+"/wan2.2_i2v_A14b_high_noise_int8_lightx2v_4step_1030_split";LO=D+"/wan2.2_i2v_A14b_low_noise_int8_lightx2v_4step_split"
def lt(f):
    t=load_file(f);o={}
    for k,v in t.items():
        if k.endswith("weight_scale"): continue
        o[k]=(v.to(torch.float32)*t[k[:-6]+"weight_scale"].float()).to(B) if v.dtype==torch.int8 else v
    return o
rms=lambda x,w:(x.float()*torch.rsqrt(x.float().pow(2).mean(-1,keepdim=True)+1e-6)*w.float()).to(B)
ln=lambda x:F.layer_norm(x.float(),(x.shape[-1],),eps=1e-6)
def sinu(t,d=256):
    h=d//2;s=t.double()[:,None]*torch.pow(10000,-torch.arange(h,dtype=torch.float64)/h)[None];return torch.cat([s.cos(),s.sin()],1).float()
def rope(f,h,w,d=128):
    c=d-4*(d//6),2*(d//6),2*(d//6)
    a=[torch.outer(torch.arange(n,dtype=torch.float64),1/torch.pow(10000,torch.arange(0,m,2,dtype=torch.float64)/m)) for n,m in zip((f,h,w),c)]
    q=torch.cat([a[0][:,None,None].expand(f,h,w,-1),a[1][None,:,None].expand(f,h,w,-1),a[2][None,None].expand(f,h,w,-1)],-1).reshape(f*h*w,-1)
    return q.cos().float(),q.sin().float()
def ar(x,cs):
    c,s=cs;a,b=x.float().unflatten(-1,(-1,2)).unbind(-1);return torch.stack([a*c-b*s,a*s+b*c],-1).flatten(-2).to(B)
def lin(x,o,k): return F.linear(x.to(B),o[k+".weight"].to(B),o[k+".bias"].to(B))
hd=lambda x:x.view(1,-1,40,128).transpose(1,2)
def dit(dirn,x,t,ctx):
    g=lt(glob.glob(dirn+"/non_block*")[0]);_,_,f,h,w=x.shape
    y=F.conv3d(x.float(),g["patch_embedding.weight"].float(),g["patch_embedding.bias"].float(),stride=(1,2,2));_,_,f,h,w=y.shape
    y=y.flatten(2).transpose(1,2).to(B)
    fl=lambda x,k:F.linear(x.float(),g[k+".weight"].float(),g[k+".bias"].float())
    e=fl(F.silu(fl(sinu(t),"time_embedding.0")),"time_embedding.2");e0=fl(F.silu(e),"time_projection.1").view(1,6,5120)
    c=fl(F.gelu(fl(ctx,"text_embedding.0"),approximate="tanh"),"text_embedding.2").to(B);cs=rope(f,h,w)
    for i in range(40):
        o={k.split(".",2)[2]:v for k,v in lt(f"{dirn}/block_{i}.safetensors").items()}
        m=(o["modulation"].float()+e0).unbind(1);m=[q[:,None] for q in m]
        z=(ln(y)*(1+m[1])+m[0]).to(B)
        q=ar(hd(rms(lin(z,o,"self_attn.q"),o["self_attn.norm_q.weight"])),cs);k=ar(hd(rms(lin(z,o,"self_attn.k"),o["self_attn.norm_k.weight"])),cs)
        a=F.scaled_dot_product_attention(q,k,hd(lin(z,o,"self_attn.v"))).transpose(1,2).flatten(2);del q,k
        y=y.float()+lin(a,o,"self_attn.o").float()*m[2];del a
        z=F.layer_norm(y,(5120,),o["norm3.weight"].float(),o["norm3.bias"].float(),1e-6).to(B)
        q=hd(rms(lin(z,o,"cross_attn.q"),o["cross_attn.norm_q.weight"]));k=hd(rms(lin(c,o,"cross_attn.k"),o["cross_attn.norm_k.weight"]))
        y=y+lin(F.scaled_dot_product_attention(q,k,hd(lin(c,o,"cross_attn.v"))).transpose(1,2).flatten(2),o,"cross_attn.o").float()
        z=(ln(y)*(1+m[4])+m[3]).to(B)
        y=(y+lin(F.gelu(lin(z,o,"ffn.0"),approximate="tanh"),o,"ffn.2").float()*m[5]).to(B);del o,z
    m=(g["head.modulation"].float()+e[:,None]).unbind(1)
    y=fl(ln(y)*(1+m[1][:,None])+m[0][:,None],"head.head").view(f,h,w,1,2,2,16)
    return torch.einsum("fhwpqrc->cfphqwr",y).reshape(1,16,f,h*2,w*2)
def main(k,img,frames,seed,W=480,H=832,out=None):
    from diffusers import AutoencoderKLWan
    from PIL import Image,ImageOps;import numpy as np,imageio_ffmpeg,subprocess
    vae=AutoencoderKLWan.from_pretrained(D+"/vae",torch_dtype=torch.float32)
    M=torch.tensor(vae.config.latents_mean).view(1,16,1,1,1);S=torch.tensor(vae.config.latents_std).view(1,16,1,1,1)
    ctx=torch.load(f"/root/vid/emb/{k}.pt").float();T=time.time()
    im=ImageOps.fit(Image.open(img).convert("RGB"),(W,H),Image.LANCZOS)
    v=torch.zeros(1,3,frames,H,W);v[0,:,0]=torch.from_numpy(np.array(im)).permute(2,0,1).float()/127.5-1
    fl=(frames-1)//4+1
    with torch.inference_mode():
        lat=(vae.encode(v.to(B) if 0 else v).latent_dist.mode()-M)/S
        msk=torch.zeros(1,4,fl,H//8,W//8);msk[:,:,0]=1
        x=torch.randn(1,16,fl,H//8,W//8,generator=torch.Generator().manual_seed(seed))
        s=torch.tensor([1,.75,.5,.25,0]);sg=5*s/(1+4*s)
        for i in range(4):
            u=dit(HI if i<2 else LO,torch.cat([x,msk,lat],1),sg[i:i+1]*1000,ctx);x=x+u*(sg[i+1]-sg[i])
            print(k,"step",i+1,round(time.time()-T),"s",flush=True)
        torch.save(x,f"/root/vid/out/{k}_{seed}.pt")
        y=vae.decode(x*S+M).sample[0].clamp(-1,1)
    y=((y.permute(1,2,3,0)+1)*127.5).round().byte().numpy()
    p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r","16","-i","-","-crf","8","-pix_fmt","yuv420p",f"/root/vid/out/{k}_{seed}.mp4"],stdin=subprocess.PIPE)
    p.communicate(y.tobytes());print(k,"DONE",round(time.time()-T),flush=True)
if __name__=="__main__":
    for j in json.load(open(sys.argv[1])): main(**j)
