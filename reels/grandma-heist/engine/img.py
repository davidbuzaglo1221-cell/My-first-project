import sys,time,shutil
sys.path.insert(0,"/home/user/My-first-project/reels/grandma-heist")
from gradio_client import Client
L=" Realistic 35mm film still from a live-action heist movie, warm muted sepia-leaning colours, low golden sun, soft grain, real wrinkled skin and fabric texture, natural hands. No text, no letters, no logos."
G="a 76-year-old grandmother with short silver curly hair, black cat-eye sunglasses, a matte black scooter helmet, a long camel wool coat and black leather gloves"
Gi="a 76-year-old grandmother with short silver curly hair, black cat-eye sunglasses, small pearl earrings, a long camel wool coat and black leather gloves"
H="huge overgrown uneven frizzy dark curly hair"
N="a 24-year-old man with olive skin, light stubble, an oversized plain grey hoodie, black track pants, white socks and black rubber slides"
ST="a quiet residential street in Tel Aviv with pale plaster apartment buildings, balconies and ficus trees"
SH="a dark premium barbershop with raw concrete walls, wooden shelves, a round backlit mirror with warm glow and one vintage barber chair of polished chrome and dark green leather"
P={
"s1":f"Low-angle front view. {G}, face deadly serious, rides a matte black electric kick scooter straight toward the camera, both hands on the handlebar, coat blowing in the wind. A black gift box tied with an ivory ribbon is strapped to the front of the scooter stem. Ten metres behind her, slightly out of focus, {N}, wearing a beige bucket hat, runs after her with arms out. {ST}, sun behind them, long shadows.",
"s2":f"Floor-level shot inside a dim apartment entrance, the front door open to a bright stairwell with terrazzo floor. In the foreground a matte black gift box tied with an ivory ribbon stands on the doormat. Behind it {N}, wearing a beige bucket hat, crouches down and reaches one hand toward the box, curious. From the right edge of the frame an arm in a camel wool coat sleeve and a black leather glove reaches toward the ribbon.",
"s3":f"Extreme low close-up at asphalt level, side view. An elderly woman's polished black low-heeled leather shoe and beige stocking stand on the deck of a matte black electric kick scooter, her other shoe pushes off the asphalt behind. The hem of a long camel wool coat. A black gift box tied with an ivory ribbon is strapped to the scooter stem. {ST}, dust glowing in hard side light.",
"s4":f"Side view medium close-up. {N}, with {H} exploding in the wind, sprints along {ST}, panicked, out of breath, one hand reaching up to his head, a beige bucket hat flying in the air just behind him. Golden backlight glowing through the hair, motion blur in the background.",
"s5":f"Perfectly symmetrical shot from behind. {G}, seen from the back, stands upright and still on a matte black electric kick scooter, waiting at an empty pedestrian crossing in front of a red traffic light, red glow on her helmet and shoulders. Far in the background on the street a small out-of-focus young man in a grey hoodie with huge messy hair runs. {ST}, last sun, dusk.",
"s6":f"View from inside {SH} toward the glass entrance door. {N}, with {H}, bursts in through the door, backlit by bright daylight, one hand still on the door, breathing hard, confused. A matte black electric kick scooter is neatly parked beside the wall in the foreground.",
"s7":f"Close-up of a barber's two hands and forearms in a black turtleneck, no face visible, lifting a folded black barber cape out of an open matte black gift box with an ivory ribbon, on a wooden counter in {SH}. One hard warm side light, deep shadows, dust in the light.",
"s8":f"Over-the-shoulder shot from behind {Gi}. Her black-gloved finger points straight at {N}, with {H}, who sits in the chair facing her, eyes wide, slowly understanding. {SH}. Single warm overhead beam on the chair, deep shadows around.",
"s11":f"Tight close-up portrait of {Gi}. She holds the sunglasses halfway down her nose with one gloved hand and looks over them at someone beside the camera, lips closed, sharp proud eyes. Behind her, out of focus, {SH}.",
}
c=Client("https://mrfakename-z-image-turbo.hf.space",verbose=False)
seed=int(sys.argv[1])
for k in (sys.argv[2].split(",") if len(sys.argv)>2 else P):
    t=time.time()
    try:
        r=c.predict(P[k][0].upper()+P[k][1:]+L,1280,720,9,seed,False,api_name="/generate_image")
        shutil.copy(r[0],f"im/{k}_{seed}.png");print(k,round(time.time()-t,1),flush=True)
    except Exception as e: print(k,"ERR",str(e)[:300],flush=True);break
