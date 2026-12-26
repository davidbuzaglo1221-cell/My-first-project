import torch,os,sys
from transformers import AutoTokenizer,UMT5EncoderModel
M={
"s1":"The elderly woman on the electric scooter rides fast and steadily toward the camera, her coat flapping in the wind, face completely serious and motionless. Behind her the young man in the bucket hat runs after her waving his arms. The camera glides smoothly backward in front of her at low height. Realistic live-action film.",
"s2":"The young man crouches and reaches curiously toward the black gift box. Suddenly the black leather gloved hand from the right grabs the box by the ribbon and quickly pulls it out of the frame to the right. The young man freezes and looks up, startled. Static camera. Realistic live-action film.",
"s3":"The black leather shoe pushes hard off the asphalt and the electric scooter accelerates away, wheels spinning, the coat hem fluttering. Dust rises in the sunlight. The camera tracks low alongside the wheels. Realistic live-action film.",
"s4":"The young man sprints in panic along the street, his huge frizzy hair bouncing in the wind, the bucket hat flies away behind him, he touches his head, breathing hard. The camera tracks sideways with him at the same speed, background rushing past. Realistic live-action film.",
"s5":"The grandmother stands perfectly still on the scooter waiting at the red traffic light, only the coat hem moves lightly in the breeze. The street is empty. Very slow camera push in. Realistic live-action film.",
"s6":"The young man bursts through the glass door into the barbershop, stops, breathing heavily, and looks around quickly left and right, his huge hair bouncing. Slight handheld camera. Realistic live-action film.",
"s7":"The barber's two hands slowly lift the folded black cape out of the black gift box, the fabric unfolds and hangs down heavily, dust floats in the light beam. Slow camera push in. Realistic live-action film.",
"s8":"The grandmother holds her gloved pointing finger still at the young man. The young man in the chair slowly understands, his eyes widen, he looks up at his own hair and swallows. Slow camera push in toward him. Realistic live-action film.",
"s11":"The grandmother slowly lowers her sunglasses a little further, looks over them, and gives one small approving nod with a barely visible smile, lips closed. Static camera. Realistic live-action film.",
}
with torch.inference_mode():
    t=AutoTokenizer.from_pretrained("/root/vid/wan/tokenizer")
    m=UMT5EncoderModel.from_pretrained("/root/vid/wan/text_encoder",torch_dtype=torch.bfloat16,low_cpu_mem_usage=True).eval()
    for k,p in M.items():
        i=t(p,return_tensors="pt");h=m(**i).last_hidden_state.float();o=torch.zeros(1,512,4096);o[:,:h.shape[1]]=h;torch.save(o.to(torch.bfloat16).clone(),f"/root/vid/emb/{k}.pt");print(k,h.shape,h.std().item(),flush=True)
