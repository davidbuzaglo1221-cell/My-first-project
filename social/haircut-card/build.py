import base64
R='../../reels/'
b=lambda f:base64.b64encode(open(R+f,'rb').read()).decode()
t=open('tpl.html',encoding='utf-8').read()
for k,f in {'__FR__':'reel-02/public/frank-ruhl-libre-hebrew-900-normal.woff2','__H5__':'reel-01/public/heebo-hebrew-500-normal.woff2','__L5__':'reel-02/public/heebo-latin-500-normal.woff2'}.items(): t=t.replace(k,b(f))
open('index.html','w',encoding='utf-8').write(t)
