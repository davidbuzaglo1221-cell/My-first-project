setup()
z='Comfy-Org/z_image_turbo/resolve/main/split_files/'
get([(z+'diffusion_models/z_image_turbo_bf16.safetensors','diffusion_models/z.safetensors'),(z+'text_encoders/qwen_3_4b.safetensors','text_encoders/zq.safetensors'),(z+'vae/ae.safetensors','vae/zv.safetensors')])
GR='a tiny wiry 82-year-old Mediterranean grandmother with deeply wrinkled tanned skin, sharp dark eyes, big round thick black glasses, silver hair escaping from a floral red silk headscarf tied under her chin, and a purple knitted cardigan'
MEN='two big sweating men in black suits with loosened ties'
CAM=' Real photograph from an action movie set, shot on ARRI Alexa with anamorphic lens, authentic skin with pores and age spots, slight motion blur, natural film grain, realistic practical lighting, vertical composition. No text, no signs, no logos.'
SH='a raw concrete barbershop with one vintage green leather barber chair with chrome details and a big round backlit mirror, warm tungsten light'
J={'a_chase':f'Extreme low angle wide shot, camera almost touching the wet asphalt. {GR} rides an electric kick scooter at full speed straight toward the camera through a narrow night market street, leaning forward over the handlebar, teeth clenched in a fearless grin, headscarf flapping behind her. Behind her {MEN} sprint after her and a fruit cart is bursting, oranges and watermelons flying through the air, water spraying from a puddle. Blue police light and orange market bulbs.'+CAM,
'b_talk':f'Tight close-up, face fills the frame, camera mounted on the handlebar of a speeding scooter at night. {GR} looks straight into the lens and shouts with her mouth open, fierce and funny, headscarf and loose silver hair whipping in the wind. Background is streaking blue and orange city lights in motion blur, {MEN} small and out of focus running behind her.'+CAM,
'c_crash':f'Wide low angle inside {SH}. The glass front door is bursting open and {GR} flies in on an electric kick scooter, airborne, shards of glass and rain glittering in backlight from the blue street outside, a young bearded barber with a black apron jumps back in shock holding a hair clipper.'+CAM,
'd_chair':f'Medium close-up inside {SH}. {GR} sits in the green barber chair wrapped in a black barber cape, perfectly calm like a mafia boss, chin raised, looking straight into the lens, one eyebrow up, small dust particles in warm light. Behind her out of focus the two men in black suits stand exhausted, dripping with sweat, bending over to catch their breath.'+CAM,
'e_hero':'Low angle hero shot at night on a wet street. '+'A tiny wiry 82-year-old Mediterranean grandmother with deeply wrinkled tanned skin and a spectacular fresh haircut: a silver mohawk with razor-sharp skin fade on the sides, black wraparound sunglasses, purple knitted cardigan worn like a cape on her shoulders, strides toward the camera like an action star. Behind her a huge orange fireball explosion lights the street and sparks fall, an electric scooter flies through the air.'+CAM,
'f_clip':'Extreme macro close-up of a chrome hair clipper cutting a razor-sharp skin fade into short silver hair of an old woman, tiny silver hairs flying like sparks in a hard beam of warm light, dark background.'+CAM}
S=[Srv(0,8188),Srv(1,8189)]
Q=[(n,s) for s in (3,14,159,2653) for n in J]; L=threading.Lock()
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
