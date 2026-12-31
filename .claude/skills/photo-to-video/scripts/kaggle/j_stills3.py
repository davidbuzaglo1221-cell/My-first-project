setup()
z='Comfy-Org/z_image_turbo/resolve/main/split_files/'
get([(z+'diffusion_models/z_image_turbo_bf16.safetensors','diffusion_models/z.safetensors'),(z+'text_encoders/qwen_3_4b.safetensors','text_encoders/zq.safetensors'),(z+'vae/ae.safetensors','vae/zv.safetensors')])
GR='a tiny wiry 82-year-old Mediterranean grandmother with deeply wrinkled tanned skin, sharp dark eyes, big round thick black glasses, silver hair escaping from a floral red silk headscarf tied under her chin, and a purple knitted cardigan'
MEN='two big sweating men in black suits with loosened ties'
CAM=' Real photograph from an action movie set, shot on ARRI Alexa with anamorphic lens, authentic skin with pores and age spots, slight motion blur, natural film grain, realistic practical lighting, vertical composition. No text, no signs, no logos.'
SH='a raw concrete barbershop with one vintage green leather barber chair with chrome details and a big round backlit mirror, warm tungsten light'
J={'c_in':f'Night. Low angle medium-wide shot from the floor inside {SH}. {GR} rides an electric kick scooter indoors straight toward the camera, standing on it, leaning back as she brakes hard, both hands on the handlebar, wild triumphant grin, headscarf flying forward, face sharp and well lit. Smoke rises from the tire on the dark floor. Behind her the open door to a black night street with blue police light and rain, two men in black suits tumble through the doorway. On the right a bearded young barber in a black apron jumps back in shock with arms up.'+CAM,
'c_air':f'Night. Low angle shot inside {SH}. {GR} is in mid-air on an electric kick scooter, jumping through the open glass door of the barbershop, both feet on the scooter, both hands on the handlebar, shouting with joy, face sharp and well lit, headscarf flying. Sparkling glass shards and rain drops hang in the air around her, blue police light from the black night street behind her, warm light on her face.'+CAM}
S=[Srv(0,8188),Srv(1,8189)]
Q=[(n,s) for s in (3,14,159,2653,77,808,42,7) for n in J]; L=threading.Lock()
def work(s):
    while True:
        with L:
            if not Q: return
            n,seed=Q.pop(0)
        g={'1':N('UNETLoader',unet_name='z.safetensors',weight_dtype='default'),'2':N('CLIPLoader',clip_name='zq.safetensors',type='lumina2',device='default'),'3':N('VAELoader',vae_name='zv.safetensors'),'4':N('ModelSamplingAuraFlow',model=['1',0],shift=3.0),'5':N('CLIPTextEncode',clip=['2',0],text=J[n]),'6':N('ConditioningZeroOut',conditioning=['5',0]),'7':N('EmptySD3LatentImage',width=1088,height=1920,batch_size=1),'8':N('KSampler',model=['4',0],seed=seed,steps=9,cfg=1.0,sampler_name='res_multistep',scheduler='simple',positive=['5',0],negative=['6',0],latent_image=['7',0],denoise=1.0),'9':N('VAEDecode',samples=['8',0],vae=['3',0]),'10':N('SaveImage',images=['9',0],filename_prefix=n)}
        r=s.run(g,'10'); log(n,seed,bool(r))
        if r: shutil.copy(r[0],f'{W}{n}_{seed}.png')
X=[threading.Thread(target=work,args=(s,)) for s in S]; [x.start() for x in X]; [x.join() for x in X]
from PIL import Image
f=sorted(glob.glob(W+'*_*.png')); s=Image.new('RGB',(8*272,((len(f)+7)//8)*480))
for k,p in enumerate(f): s.paste(Image.open(p).convert('RGB').resize((272,480)),((k%8)*272,(k//8)*480))
s.save(W+'sheet.jpg',quality=90); [x.p.terminate() for x in S]; log('done')
