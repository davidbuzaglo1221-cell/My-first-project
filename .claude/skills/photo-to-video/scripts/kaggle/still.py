# macro still -> 1.5s insert: push-in, clipper vibration, drifting hair dust; silent audio track
import cv2,numpy as np,subprocess as S
im=cv2.imread('d/gm-stills/f_clip_3.png').astype(np.float32); h,w=im.shape[:2]; r=np.random.default_rng(1)
p=S.Popen('ffmpeg -y -v error -f rawvideo -pix_fmt bgr24 -s 1080x1920 -r 24 -i - -f lavfi -i anullsrc=r=48000:cl=stereo -shortest -c:v libx264 -crf 12 -pix_fmt yuv420p -c:a aac d/still/f_clip.mp4'.split(),stdin=S.PIPE)
P=r.uniform([0,0,.5,-3,1],[1080,1920,2.2,3,9],(70,5))
for i in range(36):
    z=1920/h*(1.08+.16*i/36); dx,dy=r.normal(0,1.6,2)
    y=cv2.warpAffine(im,np.float32([[z,0,540-w*z/2+dx-i*1.2],[0,z,960-h*z/2+dy]]),(1080,1920),flags=cv2.INTER_LANCZOS4)
    d=np.zeros((1920,1080),np.float32)
    for x0,y0,s,vx,vy in P:
        a=((x0+vx*i)%1080,(y0+vy*i)%1920); cv2.line(d,(int(a[0]),int(a[1])),(int(a[0]+vx*4),int(a[1]+vy*2+4)),1,max(1,int(s)),cv2.LINE_AA)
    d=cv2.GaussianBlur(d,(0,0),1.5)[...,None]*np.float32([150,190,215])*.6
    p.stdin.write(np.clip(y+d,0,255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait()
