# Kaggle GPU job: renders every chapter not yet recorded, Danit on GPU 0 and Itamar on GPU 1 at the same time.
import json, os, subprocess, sys, urllib.request
BR = 'https://raw.githubusercontent.com/davidbuzaglo1221-cell/My-first-project/claude/ascend-app-build-52sxwe/ascend/voice-lab/'
W = '/kaggle/working/lab'; os.makedirs(W, exist_ok=True)
for f in ['render.py', 'books.json', 'ref-danit.wav', 'ref-itamar.wav']:
    urllib.request.urlretrieve(BR + f, os.path.join(W, f))
torch_pins = subprocess.run([sys.executable, '-m', 'pip', 'freeze'], capture_output=True, text=True).stdout
pins = '\n'.join(l for l in torch_pins.splitlines() if l.split('==')[0] in ('torch', 'torchaudio', 'torchvision'))
open('/tmp/pin.txt', 'w').write(pins + '\n')
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '-c', '/tmp/pin.txt', 'f5-tts', 'phonikud-onnx'], check=True)
subprocess.run([sys.executable, '-m', 'pip', 'uninstall', '-y', '-q', 'torchcodec'])
procs = []
for gpu, v in enumerate(['danit', 'itamar']):
    done = set()
    # Full quality everywhere: re-record chapters the CPU runners made at lower precision.
    try:
        raise RuntimeError('re-record all')
        t = json.load(urllib.request.urlopen(f'https://api.github.com/repos/davidbuzaglo1221-cell/My-first-project/git/trees/voice-{v}'))
        done = {x['path'][:-4] for x in t.get('tree', []) if x['path'].endswith('.mp3')}
    except Exception as e:
        print('no branch yet', v, e)
    open(f'/tmp/skip-{v}.txt', 'w').write('\n'.join(done))
    out = f'/kaggle/working/{v}'; os.makedirs(out, exist_ok=True)
    env = dict(os.environ, DEVICE='cuda', CUDA_VISIBLE_DEVICES=str(gpu), OUTDIR=out, SKIPFILE=f'/tmp/skip-{v}.txt', NFE='32')
    procs.append(subprocess.Popen([sys.executable, os.path.join(W, 'render.py'), v, '0', '1'], env=env, stdout=open(f'/kaggle/working/log-{v}.txt', 'w'), stderr=subprocess.STDOUT))
    print('started', v, 'skipping', len(done), flush=True)
for p in procs: p.wait()
for v in ['danit', 'itamar']:
    print(v, len([f for f in os.listdir(f'/kaggle/working/{v}') if f.endswith('.mp3')]), 'chapters', flush=True)
    print(open(f'/kaggle/working/log-{v}.txt').read()[-1500:], flush=True)
