# חותמת "התיק נסגר" שנוחתת על השוטר
from poster import *
import json
K=[k for k,x in enumerate(json.load(open('cuts3.json'))) if x['id']=='closed'][0]
S.run(f'cp seg3/{K:02d}.mp4 seg3/_c.mp4',shell=True)
F=np.frombuffer(S.run('ffmpeg -nostdin -v error -i seg3/_c.mp4 -f rawvideo -pix_fmt rgb24 -'.split(),capture_output=True).stdout,'u1').reshape(-1,H,W,3)
st=stamp('התיק נסגר',300,(240,44,34)); T0=.40
p=S.Popen(f'ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -an -c:v libx264 -crf 13 -preset veryfast -pix_fmt yuv420p -video_track_timescale 12288 seg3/{K:02d}.mp4'.split(),stdin=S.PIPE)
for i,f in enumerate(F):
    t=i/24; cv=f.astype('f4').copy()
    if t>=T0:
        e=eo((t-T0)/.13); q=np.exp(-(t-T0)*16)*16; cv=cv2.warpAffine(cv,np.float32([[1.02,0,-11+q*np.sin(i*2.6)],[0,1.02,-19+q*np.cos(i*3.1)]]),(W,H),borderMode=cv2.BORDER_REFLECT)
        put(cv,st,555,1380,1.9-.9*e,-8,min(1,.5+e))
    p.stdin.write(cv.clip(0,255).astype('u1').tobytes())
p.stdin.close(); p.wait()
