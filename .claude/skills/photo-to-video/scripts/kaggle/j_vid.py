setup(); get(LTX); os.makedirs(C+'input',exist_ok=True)
for k,b in AUD.items(): open(C+'input/'+k+'.mp3','wb').write(base64.b64decode(b))
Q=[]
for n,src,fr,seed,aud,p in JOBS:
    i=glob.glob(f'/kaggle/input/**/{src}',recursive=True); log(src,i)
    if not i: log('missing',src); continue
    shutil.copy(i[0],C+'input/'+n+'.png'); Q.append((n,fr,seed,aud,p,0))
L=threading.Lock(); LIM=11*3600; first=threading.Event()
def work(gpu):
    if gpu: first.wait(1500)
    s=Srv(gpu,8188+gpu,['--disable-pinned-memory','--cache-none'])
    if gpu==0: threading.Timer(420,first.set).start()
    bad=0
    while time.time()-t0<LIM and bad<2:
        with L:
            if not Q: break
            j=Q.pop(0)
        n,fr,seed,aud,p,t=j; w,h=((448,800),(416,736))[min(t,1)]
        t1=time.time(); r=s.run(ltx(p,n+'.png',fr,w,h,seed,audio=(aud+'.mp3' if aud else None),name=n),'sv'); log(n,gpu,(w,h),bool(r),int(time.time()-t1))
        if r: shutil.copy(r[0],W+n+'.mp4'); bad=0
        else:
            bad+=1
            if t<2:
                with L: Q.append((n,fr,seed,aud,p,t+1))
    first.set(); s.p.terminate()
X=[threading.Thread(target=work,args=(g,)) for g in (0,1)]; [x.start() for x in X]; [x.join() for x in X]; log(sh('free -g | head -2')); log('done')
