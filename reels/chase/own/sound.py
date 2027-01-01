# All sound made from scratch: flat-six engine by firing pulses, rotor, turbine, tyres, wind, water.
import numpy as np, wave, sys
SR=48000; D=13.5; n=int(SR*D); t=np.arange(n)/SR; rng=np.random.default_rng(7)
def cv(k,x=t): a=np.array(k,float); return np.interp(x,a[:,0],a[:,1])
def ss(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
rate=np.ones(n); rate=1-(1-.085)*ss(3.0,3.75,t)*(1-ss(7.1,7.75,t))
T=np.cumsum(rate)/SR
def filt(x,f):                       # frequency-domain filter with a given magnitude curve
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X*f(fr),len(x))
def bp(x,lo,hi,o=2): return filt(x,lambda f:1/np.sqrt(1+(lo/np.maximum(f,1))**(2*o))/np.sqrt(1+(f/hi)**(2*o)))
def noise(): return rng.standard_normal(n)
def res(f0,q,g): return lambda f: g/np.sqrt((1-(f/f0)**2)**2+(f/f0/q)**2+1e-9)*(f/f0)
# --- distances follow the camera path
car_d=cv([(0,7.7),(1.3,5),(2.4,4.4),(3.1,3),(3.75,1.6),(4.8,1),(6.7,.8),(7.3,1.5),(8.1,5.5),(9,9.5),(9.7,7),(10.35,3.6),(11,5.7),(11.55,6.4),(12.05,3.4),(12.6,6.2),(13.5,10.3)])
heli_d=cv([(0,15),(1.5,12),(3,8),(3.8,9),(5,8.5),(6.9,8),(7.8,6),(9,8.5),(10.35,6),(11.5,11),(12.2,8),(13.5,10)])
pan_h=cv([(0,0),(3,.1),(3.8,-.1),(7,.0),(8,-.35),(9,-.15),(10.5,.25),(11.5,.15),(12.5,.35),(13.5,.1)])
pan_c=cv([(0,0),(3,-.05),(3.75,0),(7.2,.1),(8.1,.5),(9,.45),(10.3,0),(12,0),(12.6,.3),(13.5,.1)])
inside=ss(3.45,3.85,t)*(1-ss(6.9,7.35,t))
# --- engine: rpm in scene time, gear shifts, slowed with the picture
rpm=cv([(0,6900),(1.15,8650),(1.20,6950),(2.6,8700),(2.66,7100),(3.6,7800),(7.1,8100),(7.7,8300),(8.5,8900),(8.56,7200),(9.6,8600),(9.75,7400),(9.95,8300),(10.05,6100),(10.3,7000),(10.8,8300),(11.1,7600),(11.5,8400),(11.9,7900),(12.3,8750),(12.36,7000),(13.5,8800)])
load=cv([(0,1),(1.14,1),(1.16,.2),(1.21,1),(2.59,1),(2.61,.2),(2.67,1),(8.49,1),(8.51,.2),(8.57,1),(9.58,1),(9.65,.25),(10.15,.3),(10.35,.9),(11,.85),(11.1,.55),(11.3,1),(12.29,1),(12.31,.2),(12.37,1),(13.5,1)])
dop=1+.045*(-np.gradient(car_d,1/SR))/10
jit=1+.006*bp(noise(),1,14)/.02*.12
ph=np.cumsum(rpm/60*3*rate*dop*jit)/SR       # six cylinders: three fires a turn
ex=np.zeros(n); k=np.floor(ph).astype(int); idx=np.flatnonzero(np.diff(k))+1
amp=np.array([1,.86,1.07,.92,1.1,.9]); L=int(.012*SR)
pt=np.arange(L)/SR
for i,q in enumerate(idx):
    r=rate[q]; a=amp[i%6]*(.93+.14*rng.random())*(.35+.65*load[q])
    w=np.arange(min(int(L/max(r,.35)),n-q)); x=w/SR*max(r,.35)
    p=np.exp(-x*900)*np.sin(2*np.pi*210*x)+.55*np.exp(-x*1500)*np.sin(2*np.pi*640*x)+.35*np.exp(-x*2600)*rng.standard_normal(len(x))*load[q]
    ex[q:q+len(w)]+=a*p
eng=sum(filt(ex,res(f,qq,g)) for f,qq,g in [(150,1.6,.7),(420,2.2,.9),(950,2.6,.75),(1900,3,.5),(3600,2.5,.28)])
eng/=np.sqrt(np.mean(eng**2)); eng=np.tanh(1.7*eng)
saw=np.zeros(n)                                # intake howl: harmonics of the firing note
for h,g in [(.5,.35),(1,1),(1.5,.3),(2,.55),(3,.4),(4,.22),(5,.14),(6,.1)]: saw+=g*np.sin(2*np.pi*h*ph+h*1.7+.35*np.sin(2*np.pi*.5*ph))
engine=.62*eng+.30*np.tanh(saw)*(.3+.7*load)
for a in (1.16,2.61,8.51,9.66,9.78,9.92,12.31): # lift-off crackle
    for j in range(5):
        q=int((a+.02+.035*j+.02*rng.random())*SR); m=int(.05*SR); x=np.arange(m)/SR
        engine[q:q+m]+=(.9-.12*j)*np.exp(-x*85)*bp(rng.standard_normal(m),180,2600)*2.4
muf=filt(engine,lambda f:1/np.sqrt(1+(f/620)**4))
engine=engine*(1-inside)+inside*(1.15*muf+.12*engine)
engine*=(1/(1+.20*car_d))*1.9
# --- helicopter: three blades, slap, turbine, tail rotor
fb=41/(2*np.pi)*3; bph=np.cumsum(fb*rate)/SR; fr_=bph%1
slap=np.zeros(n); q0=np.flatnonzero(np.diff(np.floor(bph)))+1
for q in q0:
    r=max(rate[q],.22); m=min(int(.11*SR/r),n-q); x=np.arange(m)/SR*r; a=.9+.2*rng.random()
    slap[q:q+m]+=a*(np.sin(2*np.pi*58*x)*np.exp(-x*34)*1.5+np.sin(2*np.pi*118*x+.6)*np.exp(-x*50)*.9+.5*np.exp(-x*75)*bp(rng.standard_normal(m),200,1700)*2.2)
wash=bp(noise(),120,1500)*(.35+.65*np.exp(-fr_*3.2))*1.2
tail=sum(g*np.sin(2*np.pi*h*np.cumsum(60.5*rate)/SR) for h,g in [(1,.5),(2,.6),(3,.35),(4,.22)])
turb=np.sin(2*np.pi*np.cumsum(5200*(.55+.45*rate)*(1+.0015*np.sin(2*np.pi*3*t)))/SR)*.025+bp(noise(),3800,7200)*.10
heli=.95*slap+.42*wash+.13*tail+turb
hm=filt(heli,lambda f:1/np.sqrt(1+(f/480)**4)); heli=heli*(1-.72*inside)+hm*.72*inside*1.2
heli*=1/(1+.13*heli_d)*1.75
# --- road, wind, spray
fast=cv([(0,1),(3,1),(3.75,.25),(7.1,.25),(7.7,1),(9.8,1),(10.4,.55),(12.3,.5),(13.5,.85)])
wind=(bp(noise(),90,700)*1.3+bp(noise(),900,5200)*.35)*(.8+.5*bp(noise(),.3,3)/.01*.05)*fast*.42*(1-.55*inside)
spray=bp(noise(),2200,9500)*(1/(1+.22*car_d))*fast*.55*(1-.8*inside)
water=bp(noise(),500,8000)*ss(10.1,10.6,t)*(1-ss(12.2,12.7,t))*.42
# tyre slide on wet road: a low moan with a thin squeal that breaks up
en=ss(9.95,10.4,t)*(1-ss(12.1,12.5,t)); f0=640+70*bp(noise(),.5,5)/.02*.1+90*np.sin(2*np.pi*1.1*t); sph=np.cumsum(f0)/SR
sq=sum(g*np.sin(2*np.pi*h*sph+.6*np.sin(2*np.pi*31*t)) for h,g in [(1,1),(2,.55),(3,.35),(4.03,.2)])
sq*=np.clip(.55+bp(noise(),2,18)/.05*.32,0,1.4); slide=en*(.15*sq+.5*bp(noise(),300,1400))
# --- time bending: deep drop into slow motion, rush back out; passes and water on the lens
def rush(c,pre,post,lo,hi,g):
    e=np.where(t<c,np.exp(-((t-c)/pre)**2),np.exp(-((t-c)/post)**2)); return g*e*bp(noise(),lo,hi)
def drop(c,f1,f2,d,g):
    x=np.clip(t-c,0,None); f=f2+(f1-f2)*np.exp(-x*3.2); return g*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x/d)*(t>=c)*np.minimum(1,x*200)
fx=rush(3.42,.35,.16,200,3500,.95)+drop(3.45,120,31,1.1,.85)+rush(7.5,.42,.14,250,6000,1.05)+drop(7.55,95,38,.55,.7)+rush(10.3,.16,.22,150,2400,.9)+rush(12.05,.16,.25,150,2800,1.0)
splash=np.where(t>11.78,np.exp(-np.clip(t-11.78,0,None)*6),0)*bp(noise(),350,7000)*1.1
for _ in range(34):
    c=11.82+1.3*rng.random()**1.5; q=int(c*SR); m=int(.03*SR); x=np.arange(m)/SR; splash[q:q+m]+=.35*rng.random()*np.sin(2*np.pi*(1300+1500*rng.random())*x*(1+6*x))*np.exp(-x*190)
# heartbeat of the slow part, felt more than heard
hb=np.zeros(n)
for c in (4.25,4.50,5.20,5.45,6.15,6.40):
    q=int(c*SR); m=int(.35*SR); x=np.arange(m)/SR; hb[q:q+m]+=.55*np.sin(2*np.pi*(46+20*np.exp(-x*30))*x)*np.exp(-x*15)
drip=np.zeros(n)
for _ in range(16):
    c=3.9+3.1*rng.random(); q=int(c*SR); m=int(.12*SR); x=np.arange(m)/SR; f=900+1900*rng.random(); drip[q:q+m]+=.07*np.sin(2*np.pi*f*x*(1+1.5*x))*np.exp(-x*45)
def pan(x,p):
    d=p*.0005; ix=np.arange(n); l=np.interp(ix-np.clip(d,0,1)*SR,ix,x)*np.cos((p+1)*np.pi/4); r=np.interp(ix+np.clip(d,-1,0)*SR,ix,x)*np.sin((p+1)*np.pi/4); return np.stack([l,r])*1.35
def wide(x,y): return np.stack([x*.8+y*.35,x*.35+y*.8])
duck=1-.35*inside
mix=pan(engine*.95*duck,pan_c)+pan(heli*.80,pan_h)+pan(slide+splash*.0,pan_c)+wide(wind,np.roll(wind,2311))+wide(spray+water,np.roll(spray+water,1733))+wide(fx,np.roll(fx,997)*.6+fx*.4)+wide(splash,np.roll(splash,411))+hb+drip
# cliff on one side: short echoes, and open-air tail
fade=(1-inside*.8)
for dl,g,lo in [(.031,.20,2600),(.057,.15,2000),(.093,.11,1500),(.151,.07,1000)]:
    k=int(dl*SR); e=np.stack([bp(mix[0],140,lo),bp(mix[1],140,lo)])*fade; mix[:,k:]+=g*np.stack([e[1],e[0]*1.3])[:,:-k]
mix=np.stack([filt(m,lambda f:(f/28)**2/(1+(f/28)**2)) for m in mix])
env=np.sqrt(np.convolve((mix**2).mean(0),np.ones(4800)/4800,'same'))+1e-3; mix*=(env/env.mean())**-.28
mix/=np.percentile(np.abs(mix),99.7); mix=np.tanh(mix*1.05)*.8
mix*=np.minimum(1,t/.03)*(1-ss(13.25,13.5,t))
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix,-1,1).T*32767).astype('<i2').tobytes()); w.close()
for a,b,nm in [(0,3,'פתיחה'),(3.8,6.9,'תא'),(7.7,9.5,'מרדף'),(10.4,12,'החלקה'),(12.4,13.3,'סוף')]:
    s=slice(int(a*SR),int(b*SR)); f=lambda x:20*np.log10(np.sqrt(np.mean(x[s]**2))+1e-9)
    print(nm,'מנוע %.1f מסוק %.1f רוח %.1f התזה %.1f סה"כ %.1f'%(f(engine),f(heli),f(wind),f(spray+water+slide),f(mix[0])))
