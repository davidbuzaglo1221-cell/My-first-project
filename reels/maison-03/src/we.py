import sys,json,time,torch,numpy as np,gguf
from transformers import AutoTokenizer,UMT5EncoderModel,UMT5Config
torch.set_num_threads(4); J=json.load(open(sys.argv[1])); r=gguf.GGUFReader('wan/umt5-xxl-encoder-Q5_K_M.gguf'); G={t.name:t for t in r.tensors}
def ten(n,dt=torch.bfloat16):
    t=G[n]; return torch.from_numpy(np.ascontiguousarray(gguf.quants.dequantize(t.data,t.tensor_type))).to(dt)
nb=len({n.split('.')[2] for n in G if n.startswith('enc.blk.')}); ff=G['enc.blk.0.ffn_gate.weight'].shape; print(nb,ff,[n for n in G if 'blk.0.' in n],flush=True)
cfg=UMT5Config(vocab_size=256384,d_model=4096,d_kv=64,d_ff=10240,num_layers=nb,num_heads=64,feed_forward_proj='gated-gelu',dropout_rate=0.0,tie_word_embeddings=False)
with torch.device('meta'): m=UMT5EncoderModel(cfg)
m.eval(); st=m.encoder
MP={'attn_q':'layer.0.SelfAttention.q','attn_k':'layer.0.SelfAttention.k','attn_v':'layer.0.SelfAttention.v','attn_o':'layer.0.SelfAttention.o','attn_rel_b':'layer.0.SelfAttention.relative_attention_bias','attn_norm':'layer.0.layer_norm','ffn_gate':'layer.1.DenseReluDense.wi_0','ffn_up':'layer.1.DenseReluDense.wi_1','ffn_down':'layer.1.DenseReluDense.wo','ffn_norm':'layer.1.layer_norm'}
P=lambda x:torch.nn.Parameter(x,requires_grad=False)
def load(i):
    def f(mod,*a,**k):
        for g,h in MP.items(): mod.get_submodule(h).weight=P(ten(f'enc.blk.{i}.{g}.weight'))
    return f
def drop(mod,*a):
    for h in MP.values(): mod.get_submodule(h).weight=P(torch.empty(0,device='meta'))
for i,b in enumerate(st.block): b.register_forward_pre_hook(load(i)); b.register_forward_hook(drop)
e=P(ten('token_embd.weight')); st.embed_tokens.weight=e; m.shared.weight=e; st.final_layer_norm.weight=P(ten('enc.output_norm.weight'))
tok=AutoTokenizer.from_pretrained('wan/d/tokenizer'); t=time.time()
T=tok([j['prompt'] for j in J],max_length=160,padding='max_length',truncation=True,return_tensors='pt')
with torch.inference_mode(): h=m(input_ids=T.input_ids,attention_mask=T.attention_mask).last_hidden_state
E=[]
for k in range(len(J)):
    n=int(T.attention_mask[k].sum()); z=torch.zeros(1,512,4096,dtype=torch.bfloat16); z[0,:n]=h[k,:n]; E.append(z); print(J[k]['name'],n,float(z[0,:n].float().std()))
torch.save(E,sys.argv[2]); print('text ok',round(time.time()-t),flush=True)
