# out.sh slug [pattern] : log tail + download matching files into d/slug
mkdir -p d/$1; curl -s -m 60 "https://www.kaggle.com/api/v1/kernels/output?userName=davidbuzaglo20269&kernelSlug=$1&pageSize=200" -o d/$1/o.json
python3 - $1 "${2:-.}" <<'P'
import json,sys,re,subprocess as S
from concurrent.futures import ThreadPoolExecutor as T
s,p=sys.argv[1:]; d=json.load(open(f'd/{s}/o.json'))
L=json.loads(d['log']) if d.get('log') else []
print(''.join(x['data'] for x in L if x['stream_name']=='stdout')[-3500:])
f=[x for x in d['files'] if re.search(p,x['fileName']) and 'ComfyUI' not in x['fileName']]
list(T(6).map(lambda x:S.run(['curl','-sL','-m','100','-o',f'd/{s}/'+x['fileName'].replace('/','_'),x['url']]),f)); print([x['fileName'] for x in f])
P
