import subprocess as sp, os, json, time, urllib.request as u, shutil, glob, traceback, base64, threading
W='/kaggle/working/'; T='/kaggle/tmp/'; C=T+'ComfyUI/'; os.makedirs(T,exist_ok=True); t0=time.time()
def log(*a):
    s=f'[{int(time.time()-t0)}s] '+' '.join(map(str,a)); print(s,flush=True); open(W+'log.txt','a').write(s+'\n')
def sh(c): r=sp.run(c,shell=True,capture_output=True,text=True); log(c[:90],r.returncode,(r.stderr[-600:] if r.returncode else '')); return r.stdout
def setup():
    log(sh('nvidia-smi --query-gpu=name,memory.total --format=csv,noheader; df -h /kaggle/tmp | tail -1; free -g | head -2; nproc'))
    sh(f'git clone -q --depth 1 https://github.com/comfyanonymous/ComfyUI {C} && git clone -q --depth 1 https://github.com/city96/ComfyUI-GGUF {C}custom_nodes/ComfyUI-GGUF && git clone -q --depth 1 https://github.com/Lightricks/ComfyUI-LTXVideo {C}custom_nodes/ComfyUI-LTXVideo')
    sh(f"cat {C}requirements.txt {C}custom_nodes/ComfyUI-LTXVideo/requirements.txt | grep -vE '^(torch|torchvision|torchaudio)([=<>~ ]|$)' > {T}r.txt; pip install -q -r {T}r.txt gguf")
def get(F):
    P=[]
    for a,b in F:
        os.makedirs(os.path.dirname(C+'models/'+b),exist_ok=True); P.append((b,sp.Popen(['curl','-sfL','--retry','5','--retry-all-errors','-C','-','-o',C+'models/'+b,'https://huggingface.co/'+a])))
    log('models',[(b,p.wait(),round(os.path.getsize(C+'models/'+b)/1e9,2) if os.path.exists(C+'models/'+b) else 0) for b,p in P])
class Srv:
    def __init__(s,gpu,port,extra=()): s.gpu,s.port,s.extra=gpu,port,list(extra); s.A=f'http://127.0.0.1:{port}/'; s.start()
    def start(s):
        env=dict(os.environ,CUDA_VISIBLE_DEVICES=str(s.gpu),PYTORCH_CUDA_ALLOC_CONF='expandable_segments:True')
        s.p=sp.Popen(['python','main.py','--port',str(s.port),'--disable-auto-launch','--output-directory',f'{C}output{s.port}','--temp-directory',f'{T}t{s.port}']+s.extra,cwd=C,env=env,stdout=open(f'{W}comfy{s.port}.txt','a'),stderr=sp.STDOUT)
        for _ in range(200):
            try: u.urlopen(s.A+'system_stats',timeout=3); log('up',s.port); return
            except Exception: time.sleep(3)
        log('no server',s.port)
    def run(s,g,out):
        if s.p.poll() is not None: log('restart',s.port); s.start()
        try:
            i=json.load(u.urlopen(u.Request(s.A+'prompt',json.dumps({'prompt':g}).encode(),{'Content-Type':'application/json'})))['prompt_id']
            while True:
                try: h=json.load(u.urlopen(s.A+'history/'+i,timeout=60))
                except Exception:
                    if s.p.poll() is not None: log('server died',s.port); return []
                    time.sleep(3); continue
                if i in h: break
                if s.p.poll() is not None: log('server died',s.port); return []
                time.sleep(3)
            o=h[i]['outputs'].get(out)
            if not o: log('fail',json.dumps(h[i]['status'])[-1500:]); return []
            return [f'{C}output{s.port}/{x.get("subfolder","")}/{x["filename"]}' for k in o for x in (o[k] if isinstance(o[k],list) else []) if isinstance(x,dict)]
        except u.HTTPError as e: log('http',e.read()[:1500])
        except Exception: log(traceback.format_exc()[-800:])
        return []
N=lambda c,**k:{'class_type':c,'inputs':k}
