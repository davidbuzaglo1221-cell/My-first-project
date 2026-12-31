LTX=[('unsloth/LTX-2.5-GGUF/resolve/main/distilled/ltx-2.5-22b-distilled-UD-Q4_K_XL.gguf','unet/ltx.gguf'),
('comfyicu/LTX-2.5/resolve/main/text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors','text_encoders/gem.safetensors'),
('comfyicu/LTX-2.5/resolve/main/vae/ltx-2.5-video-vae-conv-bf16.safetensors','vae/lv.safetensors'),
('comfyicu/LTX-2.5/resolve/main/vae/ltx-2.5-audio-vae-bf16.safetensors','vae/la.safetensors'),
('comfyicu/LTX-2.5/resolve/main/latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors','latent_upscale_models/up.safetensors')]
def ltx(prompt,img,frames,w,h,seed,audio=None,fps=24,strength=.7,name='v',two=True):
    g={'m':N('UnetLoaderGGUF',unet_name='ltx.gguf'),'c':N('CLIPLoader',clip_name='gem.safetensors',type='ltxv',device='default'),'v':N('VAELoader',vae_name='lv.safetensors'),'a':N('VAELoader',vae_name='la.safetensors'),
    'p':N('CLIPTextEncode',clip=['c',0],text=prompt),'n':N('CLIPTextEncode',clip=['c',0],text=''),'k':N('LTXVConditioning',positive=['p',0],negative=['n',0],frame_rate=fps),
    'i':N('LoadImage',image=img),'ip':N('LTXVPreprocess',image=['i',0],img_compression=18),'e':N('EmptyLTXVLatentVideo',width=w,height=h,length=frames,batch_size=1),
    'iv':N('LTXVImgToVideoInplace',vae=['v',0],image=['ip',0],latent=['e',0],strength=strength,bypass=False),
    'r1':N('RandomNoise',noise_seed=seed),'g1':N('CFGGuider',model=['m',0],positive=['k',0],negative=['k',1],cfg=1.0),'ks':N('KSamplerSelect',sampler_name='euler_ancestral'),
    's1':N('ManualSigmas',sigmas='1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0')}
    if audio:
        g['la']=N('LoadAudio',audio=audio); g['ta']=N('TrimAudioDuration',audio=['la',0],start_index=0.0,duration=frames/fps); g['ae']=N('LTXVAudioVAEEncode',audio=['ta',0],audio_vae=['a',0])
        g['sm']=N('SolidMask',value=0.0,width=1024,height=1024); g['al']=N('SetLatentNoiseMask',samples=['ae',0],mask=['sm',0]); snd=['ta',0]
    else: g['al']=N('LTXVEmptyLatentAudio',frames_number=frames,frame_rate=fps,batch_size=1,audio_vae=['a',0]); snd=['ad',0]
    g['c1']=N('LTXVConcatAVLatent',video_latent=['iv',0],audio_latent=['al',0]); g['x1']=N('SamplerCustomAdvanced',noise=['r1',0],guider=['g1',0],sampler=['ks',0],sigmas=['s1',0],latent_image=['c1',0]); g['d1']=N('LTXVSeparateAVLatent',av_latent=['x1',0]); last='d1'
    if two:
        g['ul']=N('LatentUpscaleModelLoader',model_name='up.safetensors'); g['up']=N('LTXVLatentUpsampler',samples=['d1',0],upscale_model=['ul',0],vae=['v',0])
        g['iv2']=N('LTXVImgToVideoInplace',vae=['v',0],image=['i',0],latent=['up',0],strength=1.0,bypass=False)
        g['c2']=N('LTXVConcatAVLatent',video_latent=['iv2',0],audio_latent=['al',0] if audio else ['d1',1]); g['s2']=N('ManualSigmas',sigmas='0.909375, 0.725, 0.421875, 0.0'); g['r2']=N('RandomNoise',noise_seed=seed+1)
        g['x2']=N('SamplerCustomAdvanced',noise=['r2',0],guider=['g1',0],sampler=['ks',0],sigmas=['s2',0],latent_image=['c2',0]); g['d2']=N('LTXVSeparateAVLatent',av_latent=['x2',0]); last='d2'
    if not audio: g['ad']=N('LTXVAudioVAEDecode',samples=[last,1],audio_vae=['a',0])
    g['vd']=N('VAEDecodeTiled',samples=[last,0],vae=['v',0],tile_size=512,overlap=64,temporal_size=64,temporal_overlap=8)
    g['cv']=N('CreateVideo',images=['vd',0],audio=snd,fps=float(fps)); g['sv']=N('SaveVideo',video=['cv',0],filename_prefix=name,format='auto',codec='auto')
    return g
