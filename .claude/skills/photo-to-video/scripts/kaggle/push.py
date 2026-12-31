import sys,json,subprocess as S
slug,*files=sys.argv[1:]; src=[a[4:] for a in files if a.startswith('src=')]; files=[a for a in files if not a.startswith('src=')]
t='\n'.join(open(f).read() for f in files); compile(t,slug,'exec')
b=dict(slug='davidbuzaglo20269/'+slug,newTitle=slug,text=t,language='python',kernelType='script',isPrivate=True,enableGpu=True,enableTpu=False,enableInternet=True,machineShape='NvidiaTeslaT4',datasetDataSources=[],competitionDataSources=[],kernelDataSources=['davidbuzaglo20269/'+s for s in src],modelDataSources=[],categoryIds=[])
open('b.json','w').write(json.dumps(b)); print(len(t),S.run(['curl','-s','-m','60','-X','POST','-H','Content-Type: application/json','-d','@b.json','https://www.kaggle.com/api/v1/kernels/push'],capture_output=True,text=True).stdout[:600])
