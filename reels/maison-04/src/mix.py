import json; globals().update(json.load(open('gem/t.json')))
s=open('ch/mix.py').read(); i=s.index('mu=np.zeros'); j=s.index('# music'); k=s.index('def duck'); 
src="import numpy as np,librosa,soundfile as sf,subprocess\nfrom scipy.signal import butter,sosfiltfilt\nR=48000;N=int(DUR*R);db=lambda x:10**(x/20)\n"+s[s.index('def L('):j]+s[k:s.index('d1,d2=')]
exec(src)
subprocess.run('ffmpeg -v error -y -i gem/g.mp4 -ar 48000 -ac 2 gem/g48.wav',shell=True); G=L('gem/g48.wav'); B=.5108
g=np.zeros((2,N))
def put(a,b,t,i=.01,o=.02,k=1): add(g,fd(G[:,int(a*R):int(b*R)],i=i,o=o),t,k)
# cold open on the song, tape rewind, then the film's own location sound and score
add(mu,fd(L('ch/song.wav',offset=66.32,duration=2.95),o=.03),0); rw=L('ch/song.wav',offset=66.32,duration=1.3)[:,::-1]; rw=np.vstack([np.interp(np.arange(0,rw.shape[1],1.75),np.arange(rw.shape[1]),c) for c in rw]); add(mu,fd(rw,o=.05),2.95,.7); mu/=np.abs(mu).max(); mu*=db(-5)
S('382963',2.95,-9,1.2,.8); S(W+'whoosh_269316.wav',.0,-13); S('392055',.05,-19,4,.6); S('324645',1.2,-9,.7,.9,.3); S('346694',2.5-.45,-9); S('361592',V-.05,-16,0,1.2,.8)
put(0,14.05,V)
# his lines replace the generated voice; the room under them stays quiet and alive
a=librosa.effects.time_stretch(G[:,int(17.5*R):int((CT-.02)*R)],rate=(CT-17.52)/4.3); add(g,fd(a,i=.05,o=.03),O,db(-2)); put(CT-.01,30.03,X-.01,i=.004,o=.3)
S('346694',V+10.42-.45,-10,rate=.8); S('361592',X-.03,-13,0,1.6,.8); S('324645',EC,-13,.7,.9,.3); S('346694',EC+1.0-.45,-13); S('426423',X,-22,1,3.0,.2)
room=np.random.default_rng(4).normal(0,1,(2,N)); room=sosfiltfilt(butter(2,[90,900],'band',fs=R,output='sos'),room); room/=np.sqrt((room**2).mean()); e=np.zeros(N); e[int((M-.3)*R):int(X*R)]=1; e=np.convolve(e[::480],np.ones(20)/20,'same').repeat(480)[:N]; fx+=room[:,:len(e)]*e*db(-52)
v=L('rec/david_pro.wav'); gn=db(-12)/np.sqrt((v[np.abs(v)>.02]**2).mean())
for a,b,t in((0,2.16,M+.12),(2.24,3.70,M+2.36),(4.9,5.72,O+.1),(6.5,8.02,O+.98),(8.88,10.72,O+2.56)): add(dv,fd(v[:,int(a*R):int(b*R)]),t,gn)
# small room so the voice sits in the shop and not on top of it
ir=np.random.default_rng(1).normal(0,1,(2,int(.22*R)))*np.exp(-np.arange(int(.22*R))/(.045*R)); ir=sosfiltfilt(butter(2,[250,5000],'band',fs=R,output='sos'),ir); from scipy.signal import fftconvolve
wet=np.stack([fftconvolve(dv[c],ir[c])[:N] for c in(0,1)]); wet*=np.sqrt((dv**2).mean()/(wet**2).mean()); d=duck(dv,-28); g/=np.abs(g).max(); g*=db(-1.5)
o=mu+g*db(-9*d)+fx*db(-6*d)+dv+wet*db(-19); o=np.tanh(o*1.05); sf.write('gem/dv.wav',dv.T,R); sf.write('gem/mix.wav',(o/np.abs(o).max()*.97).T,R)
subprocess.run('ffmpeg -v error -y -i gem/mix.wav -af "loudnorm=I=-13.2:TP=-1.2:LRA=11" -ar 48000 gem/final.wav',shell=True); print(round(DUR,2),round(M,2),round(O,2),round(X,2))
