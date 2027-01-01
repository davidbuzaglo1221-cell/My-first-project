// The chase: world, light, motion, camera, film finish. Everything computed here.
#include "models.h"
#include <omp.h>
const float FPS=24,DUR=13.5f;const int SL=64;
enum{I_WORLD,I_CAR,I_W0,I_W1,I_W2,I_W3,I_HELI,I_ROT,I_TROT,NI};
BVH bWorld,bCar,bWheel,bHeli,bRot,bTrot;vector<float>uS,uL;
// ---------- road path
const float DS=.25f;vector<float>PX,PZ,PH;float BEND=330;
float kap(float s){float k=.0045f*sinf(s/38+1.2f)*(1-ss(BEND-50,BEND-10,s));k+=(1/25.f)*ss(BEND-8,BEND+10,s)*(1-ss(BEND+58,BEND+78,s));return k;}
void path(){float x=0,z=0,h=0;for(float s=-80;s<600;s+=DS){PX.push_back(x);PZ.push_back(z);PH.push_back(h);x+=cosf(h)*DS;z+=sinf(h)*DS;h+=kap(s)*DS;}}
M fr(float s,float y=0,float l=0){float q=cl((s+80)/DS,0,PX.size()-2.f);int i=q;float f=q-i,h=mix(PH[i],PH[i+1],f);V d(cosf(h),0,sinf(h)),r(-sinf(h),0,cosf(h));M m{d,{0,1,0},r,{mix(PX[i],PX[i+1],f),y,mix(PZ[i],PZ[i+1],f)}};m.t=m.t+r*l;return m;}
// ---------- timing
Curve rate{{{0,1},{3.0,1},{3.75,.085},{7.1,.085},{7.75,1},{20,1}}};
Curve spd{{{0,52},{9.3,54},{10.3,27},{12.3,25},{13.5,42}}};
vector<float>TS,TT;void timing(){float s=0,T=0;for(float t=0;t<DUR+1;t+=.005f){TS.push_back(s);TT.push_back(T);float r=rate(t);s+=spd(t)*r*.005f;T+=r*.005f;}}
float look(vector<float>&a,float t){float q=cl(t/.005f,0,a.size()-2.f);int i=q;return mix(a[i],a[i+1],q-i);}
// ---------- camera keys (path frame: ahead, up, right)
struct K{float t;V p,a;float roll,fov;};
vector<K>CK={{0,{7.6,.42,1.5},{0,1.75,-.1},.05,66},{1.3,{5.0,.34,-1.2},{0,1.35,0},-.16,70},{2.4,{4.1,.62,2.1},{.2,.95,0},.20,70},{3.1,{1.55,1.30,2.15},{-.1,1.22,0},.10,70},
{3.75,{.34,1.10,1.12},{-.18,1.10,-.37},.02,70},{4.8,{.24,1.065,.62},{-.24,1.01,-.37},-.03,74},{5.9,{.16,1.07,.10},{-.30,1.03,-.75},-.05,76},{6.7,{.0,1.095,-.42},{.05,1.55,-4.},-.02,74},{7.3,{.0,1.12,-1.25},{.3,1.9,-6},.06,72},
{8.1,{-4.4,1.9,-3.2},{.5,2.2,-4.6},-.22,74},{9.0,{-9.0,2.1,-2.4},{1,2.1,-1.6},-.10,68},{9.7,{-6.6,1.0,-3.3},{1,1.5,-.8},.14,70},{10.35,{-1.2,.60,-4.0},{.1,1.05,-.4},.10,76},{10.95,{5.0,.55,-3.7},{-.5,1.25,-.5},-.12,72},{11.55,{5.9,.48,-3.3},{-.8,1.3,-.5},-.17,70},{12.05,{1.2,.50,-3.9},{-.2,1.0,-.5},-.02,76},{12.6,{-5.6,.55,-3.5},{.8,1.3,-.3},.10,70},{13.5,{-10.,.60,-1.9},{2,2.05,-.2},.0,60}};
struct HK{float t;V p;float pitch,roll;};
vector<HK>HKs={{0,{-7.5,4.7,.3},-.16,.05},{1.5,{-6.2,4.4,-.8},-.18,-.10},{3.0,{-4.0,4.3,-3.6},-.14,-.18},{3.8,{-2.0,3.2,-7.0},-.10,-.06},{6.9,{1.2,2.9,-8.0},-.12,.03},{7.8,{.8,3.6,-6.8},-.22,.10},{9.0,{-1.2,4.9,-2.8},-.26,.12},{10.3,{-4.0,4.6,-.6},-.10,.34},{12.0,{-5.0,4.3,1.0},-.08,.42},{13.5,{-1.5,5.2,-.2},-.26,.05}};
template<class T,class F>float kc(const vector<T>&k,float t,F f){Curve c;for(auto&q:k)c.k.push_back({q.t,f(q)});return c(t);}
struct Light{V p,d,c;float ci,co;int ty;};// 0 spot,1 sun,2 point
struct Slice{float dr=0;M m[NI];V cp;M cm;float fov;Light L[8];int nL;V lo[NI],hi[NI];float s,T,lat;M fr0;float v;};
Slice S[SL];
Curve yawC{{{0,0},{9.9,0},{10.5,.62},{11.9,.72},{12.7,.05},{13.5,0}}},stC{{{0,0},{9.9,.05},{10.5,-.42},{11.9,-.46},{12.7,0},{13.5,0}}},latC{{{0,.2},{1.0,-.5},{2.2,.45},{3.3,0},{9,0},{10.4,-.3},{11.4,-.7},{12.6,-.3},{13.5,0}}};
Slice mk(float t){Slice q;float s=look(TS,t),T=look(TT,t);q.s=s;q.T=T;q.v=spd(t);float lat=latC(t);q.lat=lat;q.dr=ss(9.9,10.5,t)*(1-ss(12.0,12.7,t));
 float yw=yawC(t)+.030f*cosf(T*2.9f)*(1-ss(3,3.5,t))*1.2f,b=.006f*sinf(T*31)+.005f*sinf(T*47+1);
 M c=mul(fr(s,.0f+b,lat),mul(ry(-yw),mul(rz(.006f*sinf(T*9)),rx(.022f*sinf(T*2.9f)*(1-ss(3,3.5,t))-.045f*ss(10,10.6,t)*(1-ss(12,12.7,t))))));
 q.m[I_WORLD]=rx(0);q.m[I_CAR]=c;float sp=s/WR;
 for(int i=0;i<4;i++){float x=i<2?AXF:AXR,z=(i&1)?-1:1;M w=rx(0,V(x,WR,z*.775f));w=mul(w,ry(i<2?-stC(t):0));w=z>0?mul(w,rz(-sp)):mul(w,mul(ry(3.14159265f),rz(sp)));q.m[I_W0+i]=mul(c,w);}
 V hp(kc(HKs,t,[](const HK&k){return k.p.x;}),kc(HKs,t,[](const HK&k){return k.p.y;}),kc(HKs,t,[](const HK&k){return k.p.z;}));
 hp=hp+V(.12f*sinf(T*1.7f),.07f*sinf(T*2.3f+1),.10f*sinf(T*1.3f));
 M h=mul(fr(s+hp.x,hp.y+.3f,hp.z),mul(rz(kc(HKs,t,[](const HK&k){return k.pitch;})),rx(kc(HKs,t,[](const HK&k){return k.roll;})+.03f*sinf(T*1.9f))));
 q.m[I_HELI]=h;q.m[I_ROT]=mul(h,ry(T*41,V(-.3f,1.80f,0)));q.m[I_TROT]=mul(h,rz(T*190,V(-6.98f,1.28f,.14f)));
 V cp(kc(CK,t,[](const K&k){return k.p.x;}),kc(CK,t,[](const K&k){return k.p.y;}),kc(CK,t,[](const K&k){return k.p.z;})),ca(kc(CK,t,[](const K&k){return k.a.x;}),kc(CK,t,[](const K&k){return k.a.y;}),kc(CK,t,[](const K&k){return k.a.z;}));
 float out=1-ss(3.2,3.7,t)*(1-ss(7.2,7.7,t));float sh=.022f*out;cp=cp+V(sh*(noise(V(T*9,1,0))-.5f),sh*1.3f*(noise(V(T*11,5,0))-.5f),sh*(noise(V(T*8,9,0))-.5f));ca=ca+V(0,sh*2*(noise(V(T*7,15,0))-.5f),sh*2*(noise(V(T*6,19,0))-.5f));
 // inside/near the car the camera follows the car body, farther away it follows the road
 float w=ss(2.9,3.6,t)*(1-ss(7.5,8.2,t));auto pt=[&](V a){V rd=fr(s+a.x,a.y,a.z+lat*0).t;V ld=fr(s).p(a);return mix(mix(ld,rd,ss(4,12,fabsf(a.x))),c.p(a),w);};
 V P=pt(cp),A=pt(ca);V f=norm(A-P),r=norm(cross(f,V(0,1,0))),u=cross(r,f);float ro=kc(CK,t,[](const K&k){return k.roll;});V r2=r*cosf(ro)+u*sinf(ro),u2=u*cosf(ro)-r*sinf(ro);q.cp=P;q.cm={r2,u2,f,P};q.fov=kc(CK,t,[](const K&k){return k.fov;});
 if(const char*db=getenv("DBG")){float a[7];sscanf(db,"%f,%f,%f,%f,%f,%f,%f",a,a+1,a+2,a+3,a+4,a+5,a+6);const M&bm=getenv("DH")?h:c;P=bm.p(V(a[0],a[1],a[2]));f=norm(bm.p(V(a[3],a[4],a[5]))-P);r=norm(cross(f,V(0,1,0)));q.cp=P;q.cm={r,cross(r,f),f,P};q.fov=a[6];}
 // lights
 q.nL=0;for(float z:{-.655f,.655f})q.L[q.nL++]={c.p(V(1.98f,.70f,z)),norm(c.d(V(1,-.055f,z*.05f))),V(1,.90f,.74f)*25,.985f,.80f,0};
 V sp0=h.p(V(1.80f,-.96f,0)),aim=c.p(V(.9f+.5f*sinf(T*1.5f),.3f,.4f*sinf(T*2.1f)));q.L[q.nL++]={sp0,norm(aim-sp0),V(.86f,.94f,1)*120,.992f,.968f,0};
 for(float z:{-.7f,.7f})q.L[q.nL++]={c.p(V(-2.42f,.73f,z)),norm(c.d(V(-1,0,0))),V(1,.035f,.02f)*1.1f,.6f,-.1f,0};
 q.L[q.nL++]={c.p(V(.34f,.90f,-.37f)),norm(c.d(V(-1,.25f,0))),V(1,.58f,.27f)*.30f,.1f,-.5f,0};
 q.L[q.nL++]={V(),norm(V(.35f,.16f,-1)),V(1,.50f,.28f)*.42f,0,0,1};
 BVH*B[NI]={&bWorld,&bCar,&bWheel,&bWheel,&bWheel,&bWheel,&bHeli,&bRot,&bTrot};
 for(int i=0;i<NI;i++){V L(1e9),H(-1e9);for(int k=0;k<8;k++){V a=B[i]->N[0].lo,b=B[i]->N[0].hi;V p=q.m[i].p(V(k&1?a.x:b.x,k&2?a.y:b.y,k&4?a.z:b.z));L={min(L.x,p.x),min(L.y,p.y),min(L.z,p.z)};H={max(H.x,p.x),max(H.y,p.y),max(H.z,p.z)};}q.lo[i]=L;q.hi[i]=H;}
 return q;}
BVH*BB[NI]={&bWorld,&bCar,&bWheel,&bWheel,&bWheel,&bWheel,&bHeli,&bRot,&bTrot};
// ---------- sky and sea
const V SUN=norm(V(.35f,.03f,-1));
V skyF(V d,bool cloud=true){float h=max(d.y,0.f);float a=max(0.f,dot(norm(V(d.x,0,d.z)),norm(V(SUN.x,0,SUN.z))));float w=powf(a,2.2f);
 V hz=mix(V(.13f,.20f,.31f),V(1.05f,.50f,.24f),w),md=mix(V(.085f,.15f,.27f),V(.36f,.27f,.33f),w),ze(.022f,.050f,.115f);V c=mix(hz,md,ss(0,.16f,h));c=mix(c,ze,ss(.08f,.75f,h));c=c+V(1.3f,.45f,.15f)*expf(-h*26)*powf(a,14)*.9f;
 if(cloud&&d.y>-.02f){V p=d*(1/(h+.16f));float n=fbm(V(p.x*.9f+3,p.z*2.2f,1.7f),5),n2=fbm(V(p.x*2.6f,p.z*5.f,8),4);float k=ss(.43f,.68f,n+.22f*(n2-.5f));V cc=mix(V(.050f,.072f,.115f),V(.60f,.25f,.19f),w*ss(.5f,.05f,h));c=mix(c,cc,k*.85f*ss(-.01f,.06f,d.y));
  float az=atan2f(d.z,d.x);float r=.030f*fbm(V(az*3+9,0,0),4)+.018f*fbm(V(az*14,2,0),3)-.014f+.03f*(1-w);if(d.y<r)c=mix(V(.040f,.060f,.095f),c,.30f);}
 return c;}
const int SW=3072,SH=1024;vector<V>ST[2];
void skyTable(){for(int c=0;c<2;c++){ST[c].resize(SW*SH);
 #pragma omp parallel for
 for(int y=0;y<SH;y++)for(int x=0;x<SW;x++){float v=(y+.5f)/SH*2-1,h=v*fabsf(v),a=(x+.5f)/SW*6.2831853f,q=sqrtf(max(0.f,1-h*h));ST[c][y*SW+x]=skyF(V(cosf(a)*q,h,sinf(a)*q),c);}}}
V sky(V d,bool c=true){float h=cl(d.y,-1,1),v=(copysignf(sqrtf(fabsf(h)),h)+1)*.5f*SH-.5f,a=atan2f(d.z,d.x)/6.2831853f;a=(a-floorf(a))*SW-.5f;v=cl(v,0,SH-1.001f);int Y=v,X=floorf(a);float fx=a-X,fy=v-Y;int x0=(X+SW)%SW,x1=(X+1)%SW;const V*t=ST[c].data()+Y*SW;const V*u=t+(Y+1<SH?SW:0);return mix(mix(t[x0],t[x1],fx),mix(u[x0],u[x1],fx),fy);}
V sea(V o,V d,float&T){T=1e9;if(d.y>=-1e-4f)return V();T=(-25-o.y)/d.y;V p=o+d*T;float f=expf(-T*.0011f);float a=.10f/(1+T*.004f);V n=norm(V(a*(fbm(V(p.x*.35f,p.z*.35f,S[0].T*.6f))-.47f)*6,1,a*(fbm(V(p.x*.35f+40,p.z*.35f,S[0].T*.6f))-.47f)*6));
 V r=d-n*(2*dot(d,n));r.y=fabsf(r.y)+.01f;r=norm(r);float F=.03f+.97f*powf(1-cl(-dot(d,n)),5);V c=V(.006f,.018f,.028f)+sky(r,false)*F;float foam=ss(.63f,.75f,fbm(V(p.x*.16f,p.z*.16f,0)))*ss(.5,.7,fbm(V(p.x*1.4f,p.z*1.4f,S[0].T)));c=c+V(.10f,.13f,.16f)*foam;V hz=d;hz.y=.004f;return mix(sky(norm(hz),false)*.9f,c,f);}
static thread_local int depthG=0;
// ---------- hits
struct Surf{V p,n,ng,alb,emi;float rough,F0;int mat,inst;V lp;float s,l,t;bool thru;};
float Cw(float x,float y){float C=mix(.755f,.555f,cl((y-.86f)/.40f,-.3,1.1));C*=1-.34f*ss(-.5f,-2.0f,x);return C*(1-.06f*ss(.3f,.9f,x));}
bool isWS(V p){return p.x>.235f&&p.y>.895f&&p.y>cR(p.x)-.13f&&fabsf(p.z)<Cw(p.x,p.y)-.045f&&p.x<.84f;}
bool trace(const Slice&q,V o,V d,Hit&h,bool any,int depth=0){bool r=false;V iv(1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z));
 for(int k=NI-1;k>=0;k--){Node n{q.lo[k],q.hi[k],0,0};if(BVH::box(n,o,iv,h.t)>1e8f)continue;const M&m=q.m[k];V lo=k?m.ip(o):o,ld=k?m.id(d):d;bool z;
  if(k==I_CAR&&any)z=BB[k]->hit(lo,ld,h,any,[&](int id,V p){return bCar.me.m[id]==PAINT&&isWS(p);});else z=BB[k]->hit(lo,ld,h,any,[](int,V){return false;});
  if(z){h.inst=k;r=true;if(any)return true;}}return r;}
float ring(float x,float c,float w){return 1-ss(w*.5f,w,fabsf(x-c));}
Surf surf(const Slice&q,V o,V d,const Hit&h){Surf s;s.t=h.t;s.p=o+d*h.t;s.inst=h.inst;const Mesh&me=BB[h.inst]->me;int a=me.f[3*h.tri],b=me.f[3*h.tri+1],c=me.f[3*h.tri+2];float w=1-h.u-h.v;
 V n=norm(me.n[a]*w+me.n[b]*h.u+me.n[c]*h.v);V p=q.m[h.inst].ip(s.p);V ld=q.m[h.inst].id(d);s.lp=p;s.mat=me.m[h.tri];s.emi=V();s.rough=.5;s.F0=.04f;s.alb=V(.5f);s.thru=false;s.s=s.l=0;
 if(h.inst==I_WORLD){s.s=uS[a]*w+uS[b]*h.u+uS[c]*h.v;s.l=uL[a]*w+uL[b]*h.u+uL[c]*h.v;}
 float z=fabsf(p.z);
 if(h.inst==I_CAR&&p.x<.12f&&p.x>-.55f&&p.z<-.05f&&p.z>-.69f&&(s.mat==HELMET||s.mat==VISOR||s.mat==SUIT||s.mat==GLOVE||s.mat==BLACK)){int k=s.mat;if(driver(p,k)<.01f)s.mat=k;}
 switch(s.mat){
 case PAINT:{s.alb=V(.58f,.59f,.61f);s.rough=.03f;s.F0=.085f;
  if(isWS(p)){s.thru=true;s.rough=.0f;s.alb=V(.02f);break;}
  float top=cR(p.x);bool blk=false;
  if(p.x<-.62f&&p.x>-1.80f&&p.y>top-.10f&&z<Cw(p.x,p.y)-.07f&&p.y>.90f){blk=true;if(p.x<-1.28f)s.alb=V(.012f)*(1+2*ss(.3,.7,fabsf(sinf(p.x*70))));}
  if(sideWin(p.x,p.y,-.012f)&&z>Cw(p.x,p.y)-.09f&&z<Cw(p.x,p.y)+.05f)blk=true;
  if(blk){s.alb=V(.010f);break;}
  float side=ss(.55,.70,z)*ss(.5f,.3f,fabsf(n.y));float ln=0;
  float de=.60f+.10f*(p.y-.5f);if(p.y<.92f&&p.y>.20f)ln=max(ln,side*max(ring(p.x,de,.006f),ring(p.x,-.52f-.10f*(p.y-.6f),.006f)));if(p.x<de&&p.x>-.55f)ln=max(ln,side*ring(p.y,.205f,.007f));
  if(n.y>.4f&&p.x>.95f&&p.x<1.98f)ln=max(ln,ring(z,.50f-.10f*(p.x-1),.006f));if(n.y>.3f&&z<.50f)ln=max(ln,ring(p.x,1.975f,.007f));
  if(z>.5f)ln=max(ln,ring(p.x,-1.93f+.1f*p.y,.006f)*ss(.3,.35,p.y));if(z>.6f&&p.y<.62f)ln=max(ln,ring(p.x,1.78f,.006f));
  s.alb=s.alb*(1-.95f*ln);if(ln>.4f)s.rough=.4f;
  if(p.y<.195f||(p.x<-1.9f&&p.y<.36f)||(p.x>1.9f&&p.y<.18f)){s.alb=V(.018f);s.rough=.30f;}
  {V hq=p-V(-.28f,.72f,0);if(z>.6f&&fabsf(hq.x)<.10f&&fabsf(hq.y)<.017f)s.alb=V(.25f);}
  // tail light bar
  if(p.x<-1.98f){float yb=.765f+.02f*ss(.6,.85,z);float hh2=mix(.010f,.026f,ss(.55f,.80f,z));if(fabsf(p.y-yb)<hh2+.014f){s.alb=V(.02f,.002f,.002f);if(fabsf(p.y-yb)<hh2)s.emi=V(1,.04f,.018f)*4.2f;}}
  // headlights
  {V c0(1.80f,.735f,.66f);V e=V(p.x,p.y,z)-c0;V ax=norm(V(.80f,.55f,.10f)),uu=norm(cross(V(0,0,1),ax)),vv=cross(ax,uu);float x=dot(e,uu),y=dot(e,vv);float r=sqrtf(x*x/(.112f*.112f)+y*y/(.108f*.108f));if(p.x>1.5f&&p.y>.5f&&z>.48f&&r<1.06f&&dot(n,V(ax.x,ax.y,n.z>0?ax.z:-ax.z))>.1f){s.alb=V(.02f);s.rough=.02f;if(r<.97f){float fw=powf(max(0.f,-ld.x),4);float dt=1e9;for(float i:{-1.f,1.f})for(float j:{-1.f,1.f})dt=min(dt,hypotf(x-i*.048f,y-j*.036f));
    s.emi=V(1,.93f,.80f)*(ss(.030f,.018f,dt)*(1.5f+26*fw)+.10f+.9f*fw*ss(.9,.2,r));s.alb=V(.15f);}}}
  float dirt=ss(.62f,.15f,p.y+.25f*(fbm(p*9)-.5f))*ss(.5,.7,z);s.alb=mix(s.alb,V(.11f,.10f,.085f),dirt*.45f);
  {V g=p*165.f;float bd=noise(g);if(bd>.76f&&s.t<4.5f){n=norm(n+(V(noise(g+V(.35f,0,0)),noise(g+V(0,.35f,0)),noise(g+V(0,0,.35f)))-V(bd))*1.1f);}}
  break;}
 case BLACK:s.alb=V(.016f);s.rough=.22f;break; case RUBBER:s.alb=V(.018f);s.rough=.55f;s.F0=.03f;break; case RIM:s.alb=V(.05f);s.rough=.25f;s.F0=.35f;break; case DISC:s.alb=V(.06f);s.rough=.35f;s.F0=.4f;break;
 case CALIPER:s.alb=V(.75f,.50f,.02f);s.rough=.2f;break;
 case INTER:s.alb=V(.055f,.053f,.052f)*(0.7f+.6f*noise(p*260));s.rough=.8f;s.F0=.0f;if(fabsf(p.y-.898f)<.0035f&&p.x<.40f&&p.x>.30f)s.alb=V(.5,.06,.03);break;
 case GAUGE:{float y=(p.y-.88f)/.036f,zz=(p.z+.37f)/.036f;s.alb=V(.01f);s.rough=.1f;V e;for(int i=-1;i<=1;i++){float X=zz-i*2.15f,r=hypotf(X,y),an=atan2f(y,X);float R=i?.85f:1.f;e=e+V(1,.62f,.30f)*(.9f*ring(r,R,.09f));float tk=fabsf(an*6/3.14159f-roundf(an*6/3.14159f));if(r<R&&r>R*.72f&&tk<.10f)e=e+V(1.0f,.85f,.65f)*1.6f;float na=2.4f-i*.9f+.1f*sinf(q.T*6);float nd=fabsf(X*sinf(na)-y*cosf(na));if(nd<.045f&&X*cosf(na)+y*sinf(na)>0&&r<R*.8f)e=e+V(2.2f,.25f,.08f);}s.emi=e*.8f;break;}
 case HELMET:s.alb=V(.78f);s.rough=.05f;if(fabsf(p.z+.37f)<.022f&&p.y>1.07f)s.alb=V(.03f);if(fabsf(fabsf(p.z+.37f)-.036f)<.006f&&p.y>1.07f)s.alb=V(.62f,.36f,.08f);break;
 case VISOR:s.alb=V(.01f,.012f,.016f);s.rough=.02f;s.F0=.10f;break; case SUIT:{s.alb=V(.20f,.21f,.225f)*(.75f+.5f*noise(V(p.x*700,p.y*700,p.z*700)));s.rough=.9f;s.F0=.02f;V g=p*26.f;n=norm(n+(V(noise(g),noise(g+V(9)),noise(g+V(19)))-V(.5f))*.38f);break;}
 case GLOVE:s.alb=V(.03f);s.rough=.6f;break;
 case HBODY:{s.alb=V(.040f,.042f,.046f);s.rough=.42f;bool gl=(p.x>.95f&&p.y>-.42f+.28f*(p.x-.95f)&&z>.035f&&p.y<.80f)||(p.x<.72f&&p.x>-.35f&&p.y>-.08f&&p.y<.50f&&z>.5f)||(p.x<-.47f&&p.x>-1.3f&&p.y>-.02f&&p.y<.46f&&z>.5f);if(p.x>.95f&&fabsf(p.x-1.02f)<.05f)gl=false;
   if(gl){s.alb=V(.006f,.010f,.014f);s.rough=.015f;s.F0=.42f;s.emi=V(.030f,.046f,.050f)*(.3f+1.4f*fbm(p*3.f))*ss(-.5f,.35f,p.y);if(p.x>.95f&&p.y<.05f)s.alb=V(.02f,.022f,.026f);}else{float ln=max(ring(p.x,.83f,.008f),ring(p.x,-.41f,.008f))*ss(.3,.5,z);ln=max(ln,ring(p.y,-.25f,.006f)*ss(0.9f,.8f,p.x));float rv=ss(.16f,.08f,hypotf((p.x*6-roundf(p.x*6)),fabsf(p.y*18-roundf(p.y*18))*.35f));if(p.x<.95f&&p.x>-6.3f){float yc=-.27f+.16f*max(0.f,-1.2f-p.x);if(fabsf(p.y-yc)<.075f*(1-ss(-3.f,-6.3f,p.x)*.6f)&&z>.05f)s.alb=V(.48f,.50f,.53f);}s.alb=s.alb*(1-.7f*ln)+V(.02f)*rv*(p.x<-1.4f);}break;}
 case SKID:s.alb=V(.03f);s.rough=.3f;break; case BLADE:s.alb=V(.025f);s.rough=.4f;break; case SEARCH:s.alb=V(.3f);if(depthG>0)break;s.emi=V(.86f,.94f,1)*(1.5f+22*powf(max(0.f,-dot(d,q.L[2].d)),3));break; case NAVR:s.alb=V(.1f);s.emi=V(4,.15f,.1f)*(sinf(q.T*9)>.2f?1.6f:.3f);break;
 case ROAD:{float pu=fbm(V(s.p.x*.22f,s.p.z*.22f,4),4);float wet=ss(.40f,.56f,pu);float gr=noise(s.p*90.f);s.alb=V(.040f,.041f,.044f)*(.55f+.9f*gr)*(.8f+.5f*fbm(s.p*1.3f));float tr=gs(fabsf(fabsf(s.l)-2.05f)-.78f,.30f);s.alb=s.alb*(1-.25f*tr);
   float wr=.35f+.75f*ss(.30,.55,fbm(s.p*6.f));bool mk2=false;if(fabsf(fabsf(s.l)-.13f)<.055f){s.alb=mix(s.alb,V(.52f,.33f,.05f),wr*.8f);mk2=true;}if(fabsf(fabsf(s.l)-3.95f)<.065f){s.alb=mix(s.alb,V(.52f),wr*.85f);mk2=true;}
   s.alb=s.alb*(1-.25f*wet);float dist=s.t;float am=mix(.16f,.018f,wet)/(1+dist*.02f);V g=s.p*34.f;V rp=s.p*V(5,1,5);n=norm(n+V(noise(g)-.5f,0,noise(g+V(31))-.5f)*am+V(noise(rp+V(0,q.T*9,0))-.5f,0,noise(rp+V(7,q.T*9,3))-.5f)*.022f*wet);s.rough=mix(.30f,.07f,wet);s.F0=mix(.02f,.035f,wet);break;}
 case ROCK:{float f=fbm(s.p*1.1f,5),f2=fbm(s.p*V(3,9,3),4);s.alb=mix(V(.060f,.057f,.056f),V(.125f,.112f,.10f),f)*(.55f+.9f*f2);V g=s.p*4.3f;n=norm(n+(V(fbm(g),fbm(g+V(9)),fbm(g+V(23)))-V(.47f))*.5f+(V(noise(g*4),noise(g*4+V(5)),noise(g*4+V(7)))-V(.5f))*.22f);s.rough=.55f;s.F0=.04f;if(n.y>.55f)s.alb=mix(s.alb,V(.035f,.048f,.022f),ss(.45,.6,fbm(s.p*2.3f))*.8f);break;}
 case VERGE:{float g=fbm(s.p*2.f);s.alb=mix(V(.07f,.065f,.055f),V(.035f,.050f,.020f),ss(.4,.6,g))*(.5f+noise(s.p*26.f));n=norm(n+V(noise(s.p*19.f)-.5f,0,noise(s.p*19.f+V(8))-.5f)*.8f);s.rough=.7f;break;}
 case RAIL:s.alb=V(.30f,.31f,.32f)*(.6f+.6f*fbm(s.p*5.f));s.rough=.28f;s.F0=.4f;break;
 }
 s.ng=q.m[h.inst].d(norm(cross(me.v[b]-me.v[a],me.v[c]-me.v[a])));if(dot(s.ng,d)>0)s.ng=-s.ng;s.n=q.m[h.inst].d(n);if(dot(s.n,s.ng)<0&&s.inst!=I_WORLD)s.n=-s.n;if(dot(s.n,d)>-.02f)s.n=norm(s.n-d*(dot(s.n,d)+.03f));return s;}
V lightAt(const Light&l,V p,V&dir,float&dist){if(l.ty==1){dir=l.d;dist=1e6;return l.c;}V e=l.p-p;dist=len(e);dir=e*(1/dist);float c=-dot(dir,l.d);float k=ss(l.co,l.ci,c);return l.c*(k*k/(dist*dist+.15f));}
V cosd(V n,Rng&r){float a=6.2831853f*r.f(),z=2*r.f()-1,q=sqrtf(max(0.f,1-z*z));return norm(n+V(cosf(a)*q,sinf(a)*q,z)*.999f);}
struct G{V alb,n;float d;int inst;};
V rad(const Slice&q,V o,V d,int depth,Rng&r,G*g,int thru=0){Hit h;V c;trace(q,o,d,h,false);float T;V sc=sea(o,d,T);
 if(h.tri<0||h.t>T){if(g){g->alb=V(1);g->n=-d;g->d=min(T,2000.f);g->inst=-1;}return T<1e8f?sc:sky(d);}
 depthG=depth;Surf s=surf(q,o,d,h);if(g){g->alb=s.thru?V(1):s.alb+V(.02f);g->n=s.n;g->d=h.t;g->inst=h.inst*32+s.mat;}
 float cv=cl(-dot(s.n,d));float F=s.F0+(1-s.F0)*powf(1-cv,5)*(1-s.rough*.75f);
 if(s.thru){if(thru>3)return V();V rc;V rd=d-s.n*(2*dot(d,s.n));if(depth<1)rc=rad(q,s.p+s.ng*.002f,rd,depth+1,r,nullptr,thru+1);return rc*F+rad(q,s.p-s.ng*.002f,d,depth,r,g,thru+1)*(.86f*(1-F));}
 V po=s.p+s.ng*.003f;
 // direct light: pick one of all lights in proportion to what it would give
 V cb[8],ds[8];float di[8],w[8],W=0;float a2=max(.0025f,s.rough*s.rough);a2*=a2;for(int i=0;i<q.nL;i++){w[i]=0;V li=lightAt(q.L[i],s.p,ds[i],di[i]);float nl=dot(s.n,ds[i]);if(nl<=0||lum(li)<1e-6f)continue;V H=norm(ds[i]-d);float nh=cl(dot(s.n,H)),dd=nh*nh*(a2-1)+1;float D=a2/(3.14159f*dd*dd);float k=s.rough*.5f+.05f,vis=1/(4*(nl*(1-k)+k)*(cv*(1-k)+k));float fh=s.F0+(1-s.F0)*powf(1-cl(dot(H,-d)),5);
  cb[i]=li*(s.alb*.3183f+V(min(D*vis*fh,i<2?1.1f:3.f)))*nl;if(!(lum(cb[i])>=0))continue;w[i]=lum(cb[i]);W+=w[i];}
 if(W>0){float x=r.f()*W;int i=0;while(i<q.nL-1&&(x-=w[i])>0)i++;if(w[i]>0){Hit sh;sh.t=di[i]-(q.L[i].ty==1?0:.06f);if(i<3&&q.L[i].ty==0)sh.t=di[i]-.30f;if(sh.t<=0||!trace(q,po,ds[i],sh,true))c=c+cb[i]*(W/w[i]);}}
 // sky light, one bounce
 {V dd=cosd(s.n,r);if(dot(dd,s.ng)>0){if(depth<2){Hit b;b.t=30;if(!trace(q,po,dd,b,true)){V sk=dd.y>-.02f?sky(dd,false):V(.05f,.07f,.10f);c=c+s.alb*sk;}else c=c+s.alb*(h.inst==I_CAR&&fabsf(s.lp.x)<.9f&&fabsf(s.lp.z)<.72f&&s.lp.y<1.22f?V(.050f,.066f,.095f):V(.022f,.028f,.038f));}}}
 // mirror part
 if(depth<2&&(F>.012f)){V rn=s.n;float ro=s.rough*s.rough*.9f;V rd=norm(d-rn*(2*dot(d,rn))+(cosd(rn,r)-rn*.6f)*ro);if(dot(rd,s.ng)<0)rd=norm(rd-s.ng*(2*dot(rd,s.ng)));float pr=depth==0?cl(F*4+.15f):cl(F*1.5f);if(s.rough>.5f)pr*=.4f;if(r.f()<pr){V rr=rad(q,po,rd,depth+1,r,nullptr,thru);float m=max(rr.x,max(rr.y,rr.z));if(m>6)rr=rr*(6/m);V tint=s.F0>.2f?mix(V(1),s.alb*2.f,.3f):V(1);c=c+rr*tint*(F/pr);}}
 if(depth>0){float m=max(s.emi.x,max(s.emi.y,s.emi.z));if(m>1.8f)s.emi=s.emi*(1.8f/m);}
 c=c+s.emi;
 float f=1-expf(-h.t*.0022f);return mix(c,sky(norm(V(d.x,.03f,d.z)),false)*.75f,f);}
// ---------- spray in the air
float spray(const Slice&q,V p){V a=q.fr0.ip(p);if(a.x>2.6f||a.x<-34||a.y>6.f||a.y<0)return 0;float k=kap(q.s);float lat=a.z+ -q.lat+0;lat=a.z-k*a.x*a.x*.5f;float d=0;V w(p.x*.9f,p.y*1.3f-q.T*.7f,p.z*.9f);float yw=yawC(0);(void)yw;
 V cl2=q.m[I_CAR].ip(p);if(cl2.x>-1.95f&&cl2.x<2.2f&&fabsf(cl2.z)<.80f)return 0;
 for(int i=0;i<4;i++){V wc=q.fr0.ip(q.m[I_W0+i].t);float x=wc.x-a.x-.15f;if(x<0)continue;float z=lat-wc.z;float fr=i<2?.45f:1.f;float wd=.20f+(.095f+.10f*q.dr)*x,ht=(.22f+.16f*min(x,12.f))*(1-q.dr)+q.dr*(i<2?.35f+.18f*x:.75f+.62f*min(x,5.f));d+=fr*(1+(i<2?2.f:6.5f)*q.dr)*expf(-z*z/(wd*wd)-a.y*a.y/(ht*ht))*expf(-x/8.5f)*ss(0,.5f,x)/(.35f+wd);}
 if(d<.004f)return 0;float n=mix(fbm(w*1.7f,4),fbm(V(w.x*5.f,w.y*3.2f,w.z*5.f),3)*1.15f,.38f);return d*ss(.30f-.08f*q.dr,.62f-.04f*q.dr,n)*.95f;}
V scat(const Slice&q,V p,V d){V c=mix(V(.115f,.150f,.215f),V(.20f,.235f,.30f),q.dr);for(int i=0;i<q.nL;i++){V l;float di;V li=lightAt(q.L[i],p,l,di);if(i==5)continue;float mu=dot(l,d);float g=.55f,ph=.08f*(1-g*g)/powf(1+g*g-2*g*mu,1.5f)+.02f;if(q.L[i].ty==1)ph*=1.2f;float m=max(li.x,max(li.y,li.z));if(m>25)li=li*(25/m);c=c+li*ph;}return c;}
// water beads hanging in the cabin
vector<pair<V,float>>beads;
void world(){Mesh&m=bWorld.me;auto strip=[&](float s0,float s1,float ds,int n,function<V(float,int,float&)>f,int mat){int base=m.v.size(),rows=(s1-s0)/ds;for(int i=0;i<=rows;i++)for(int j=0;j<n;j++){float l;float s=s0+i*ds;V q=f(s,j,l);m.v.push_back(q);m.n.push_back(V(0,1,0));uS.push_back(s);uL.push_back(l);}
  for(int i=0;i<rows;i++)for(int j=0;j<n-1;j++){int a=base+i*n+j,b=a+n;for(int k:{a,b,a+1,a+1,b,b+1})m.f.push_back(k);m.m.push_back(mat);m.m.push_back(mat);}
  vector<V>N(m.v.size()-base);for(size_t t=0;t<m.m.size();t++){int a=m.f[3*t],b=m.f[3*t+1],c=m.f[3*t+2];if(a<base)continue;V g=cross(m.v[b]-m.v[a],m.v[c]-m.v[a]);for(int k:{a,b,c})N[k-base]=N[k-base]+g;}for(size_t i=0;i<N.size();i++){V g=norm(N[i]);if(g.y<-.05f||(mat==ROAD&&g.y<0))g=-g;m.n[base+i]=g;}};
 strip(-70,560,1,11,[](float s,int j,float&l){l=-4.6f+j*.94f;return fr(s,0,l).t;},ROAD);
 strip(-70,560,.6f,26,[](float s,int j,float&l){float u=j/25.f;l=-4.5f-u*u*38;V b=fr(s,0,l).t;float y=-.03f-.25f*ss(0,.05,u)-26*powf(max(0.f,u-.06f),1.15f);b.y=y+(fbm(b*.35f)-.47f)*6*ss(.08f,.4f,u)+(noise(b*2.f)-.5f)*.10f*ss(0,.1,u);return b;},VERGE);
 strip(-70,560,.32f,64,[](float s,int j,float&l){float u=j/63.f;float y=u*u*17+u*6;if(j<5){l=4.5f+j*.22f;V b=fr(s,.0f,l).t;b.y=-.02f+.04f*j*noise(b*3.f);return b;}l=5.45f+y*.24f;V b=fr(s,y,l).t;float big=fbm(V(b.x*.13f,y*.10f,b.z*.13f),3)-.45f,md=fbm(V(b.x*.5f,y*.8f,b.z*.5f),4)-.47f,rd=1-fabsf(2*fbm(V(b.x*.55f,y*.16f,b.z*.55f),4)-1);float e=ss(0,2.5f,y);l+=-big*7*e-md*1.5f*ss(0,1,y)-(rd-.75f)*1.9f*ss(.0,1,y);l=max(l,4.95f);V c=fr(s,y+md*.6f,l).t;return c;},ROCK);
 // guard rail
 Mesh rm;auto put=[&](V a,V b,V c,V d2){rm.quad(a,b,c,d2,RAIL);};const float pr[6][2]={{.42,0},{.50,.05},{.57,.012},{.64,.012},{.71,.05},{.79,0}};
 for(float s=-70;s<555;s+=1){for(int k=0;k<5;k++)for(int sd=0;sd<2;sd++){float o=sd?.006f:0;auto P=[&](float S2,int i){return fr(S2,pr[i][0],-4.98f+pr[i][1]-o).t;};put(P(s,k),P(s+1,k),P(s+1,k+1),P(s,k+1));}
  if(int(s)%3==0){auto C=[&](float ds,float y,float l){return fr(s+ds,y,l).t;};float a=-.05f,b=.05f;put(C(a,-.3,-5.0),C(b,-.3,-5.0),C(b,.74,-5.0),C(a,.74,-5.0));put(C(a,-.3,-5.12),C(a,-.3,-5.0),C(a,.74,-5.0),C(a,.74,-5.12));put(C(b,-.3,-5.0),C(b,-.3,-5.12),C(b,.74,-5.12),C(b,.74,-5.0));put(C(b,-.3,-5.12),C(a,-.3,-5.12),C(a,.74,-5.12),C(b,.74,-5.12));}}
 int b=m.v.size();for(size_t i=0;i<rm.v.size();i++){m.v.push_back(rm.v[i]);m.n.push_back(rm.n[i]);uS.push_back(0);uL.push_back(0);}for(int k:rm.f)m.f.push_back(k+b);for(auto k:rm.m)m.m.push_back(k);}
template<class F>void model(BVH&b,F f,V lo,V hi,float h){nets(b.me,[&](V p){int m;return f(p,m);},[&](V p){int m=0;f(p,m);return m;},lo,hi,h);b.build();}
int main(int ac,char**av){int f0=atoi(av[1]),f1=atoi(av[2]),st=atoi(av[3]),W=atoi(av[4]),SPP=atoi(av[5]);string out=av[6];int Hh=W*16/9;int only=ac>7?atoi(av[7]):0;
 path();timing();float s1=look(TS,10.15f);BEND=s1;PX.clear();PZ.clear();PH.clear();path();
 #pragma omp parallel sections
 {
 #pragma omp section
 world();
 }
 bWorld.build();skyTable();
 {auto f=[](V p,int&m){m=PAINT;float d=carBody(p);int k;float e=carExtra(p,k);if(e<d){d=e;m=k;}return d;};
  nets(bCar.me,[&](V p){int m;return f(p,m);},[&](V p){int m;f(p,m);if(m==PAINT){if(p.y<.84f&&p.y>.3f&&fabsf(p.z)<.72f&&p.x<.75f&&p.x>-.82f)m=INTER;else if(cabF(p,.022f)<0&&p.y>.84f&&!isWS(p)&&p.x<.9f&&p.x>-.85f)m=INTER;else {for(float ax:{AXF,AXR})if(hypotf(p.x-ax,p.y-WR-.01f)<.385f&&fabsf(p.z)<.88f)m=BLACK;
    float z=fabsf(p.z);if(box(V(p.x-2.1f,p.y-.285f,p.z),V(.16f,.075f,.35f))<0&&p.x<2.16f)m=BLACK;if(box(V(p.x-1.98f,p.y-.30f,z-.62f),V(.13f,.08f,.16f))<0&&p.x<2.0f)m=BLACK;if(box(V(p.x-1.48f,p.y-.70f,z-.24f),V(.085f,.05f,.145f))<0)m=BLACK;if(box(V(p.x+2.25f,p.y-.20f,p.z),V(.12f,.10f,.55f))<0)m=BLACK;}}return m;},V(-2.45,.06,-1.12),V(2.42,1.38,1.12),.0135f);
  nets(bCar.me,[](V p){int m;return driver(p,m);},[](V p){int m=0;driver(p,m);return m;},V(-.60,.38,-.72),V(.30,1.20,-.02),.0062f);bCar.build();}
 model(bWheel,wheelF,V(-.36,-.36,-.16),V(.36,.36,.16),.0065f);model(bHeli,heliF,V(-7.7,-1.55,-1.3),V(2.7,2.2,1.3),.034f);model(bRot,rotorF,V(-5.5,-.3,-5.5),V(5.5,.2,5.5),.020f);model(bTrot,trotF,V(-1,-1,-.1),V(1,1,.1),.012f);
 fprintf(stderr,"משולשים: עולם %zu רכב %zu גלגל %zu מסוק %zu\n",bWorld.t.size(),bCar.t.size(),bWheel.t.size(),bHeli.t.size());
 {Rng r{777};for(int i=0;i<70;i++){V p(mix(-.15,.75,r.f()),mix(.90,1.20,r.f()),mix(-.62,.62,r.f()));if(fabsf(p.z)<2)beads.push_back({p,mix(.0022f,.0085f,r.f()*r.f())});}}
 int N=W*Hh;vector<V>C(N),A(N),Nn(N);vector<float>D(N);vector<int>Id(N);
 for(int f=f0;f<f1;f+=st){string fn=out+"/"+string(5-min<size_t>(5,to_string(f).size()),'0')+to_string(f)+".ppm";if(FILE*t=fopen(fn.c_str(),"rb")){fclose(t);continue;}
  float t0=f/FPS;for(int i=0;i<SL;i++){S[i]=mk(t0+(i+.5f)/SL*.55f/FPS);S[i].fr0=fr(S[i].s);}
  if(getenv("SPD")){const Slice&q=S[30];for(int i=0;i<4;i++){V w=q.fr0.ip(q.m[I_W0+i].t);printf("w%d %.2f %.2f %.2f\n",i,w.x,w.y,w.z);}printf("k %.3f dr %.2f s %.1f\n",kap(q.s),q.dr,q.s);for(float x:{-1.f,-2.f,-4.f,-8.f}){for(float z:{-2.5f,-1.5f,-.5f,.5f,1.5f,3.f})printf("%.2f ",spray(q,q.fr0.p(V(x,.5,z))));puts("");}exit(0);}
  float cab=ss(2.7,3.6,t0)*(1-ss(7.0,7.5,t0));
  #pragma omp parallel for schedule(dynamic,2)
  for(int y=0;y<Hh;y++)for(int x=0;x<W;x++){int i=y*W+x;Rng r{hh(i*7919+f*104729+1)|1};V c,al,nn;float dd=0;int id=-9;
   for(int k=0;k<SPP;k++){const Slice&q=S[min(SL-1,int((k+r.f())/SPP*SL))];float fl=1/tanf(q.fov*.5f*.0174533f);float px=(2*(x+r.f())-W)/Hh*fl==0?0:(2*(x+r.f())-W)/(float)Hh,py=1-2*(y+r.f())/Hh;V d=norm(q.cm.r0*px+q.cm.r1*py+q.cm.r2*fl);
    G g;V col;bool done=false;
    if(cab>0){V lo=q.m[I_CAR].ip(q.cp),ld=q.m[I_CAR].id(d);float bt=1e9;int bi=-1;for(size_t b=0;b<beads.size();b++){V bp=beads[b].first+V(-.9f*(t0-5.5f)*.05f,.01f*sinf(b+t0),0);V oc=lo-bp;float B=dot(oc,ld),Cc=dot(oc,oc)-beads[b].second*beads[b].second,q2=B*B-Cc;if(q2>0){float t=-B-sqrtf(q2);if(t>.09f&&t<bt){bt=t;bi=b;}}}
     if(bi>=0){Hit h;h.t=bt;if(!trace(q,q.cp,d,h,true)){V bp=beads[bi].first+V(-.9f*(t0-5.5f)*.05f,.01f*sinf(bi+t0),0);V p=lo+ld*bt,n=norm(p-bp);float eta=1/1.33f,ci=-dot(n,ld),kk=1-eta*eta*(1-ci*ci);V rf=norm(ld*eta+n*(eta*ci-sqrtf(kk)));V p2=p+rf*(2*beads[bi].second*-dot(n,rf));V n2=norm(bp-p2);float c2=-dot(n2,rf),k2=1-1.33f*1.33f*(1-c2*c2);V ou=k2>0?norm(rf*1.33f+n2*(1.33f*c2-sqrtf(k2))):rf;float F=.02f+.98f*powf(1-ci,5);V rl=ld-n*(2*dot(ld,n));const M&cm=q.m[I_CAR];col=rad(q,cm.p(p2)+cm.d(ou)*.002f,cm.d(ou),1,r,nullptr)*(1-F)+rad(q,cm.p(p),cm.d(rl),1,r,nullptr)*F+V(.05f,.06f,.07f)*powf(max(0.f,n.y),6);g={V(1),cm.d(n),bt,999};done=true;}}}
    if(!done)col=rad(q,q.cp,d,0,r,&g);
    // air: spray lit by the lamps, and the search beam
    {float Dm=min(g.d,42.f);if(!done||1){float tr=1;V ad;const int nS=q.dr>.1f?6:4;float j=r.f();for(int u=0;u<nS;u++){float a=(u+j)/nS;float tt=Dm*a*a,dl=Dm*2*a/nS;V p=q.cp+d*tt;float de=.0035f;V cp2=q.m[I_CAR].ip(p);bool in=fabsf(cp2.z)<.8f&&fabsf(cp2.x)<1.6f&&cp2.y<1.25f&&cp2.y>0;if(!in)de+=spray(q,p)*.55f;else de=.0015f;if(de>0){float e=expf(-de*dl);ad=ad+scat(q,p,d)*(tr*(1-e));tr*=e;}}col=col*tr+ad;}}
    float m=max(col.x,max(col.y,col.z));if(!(m<1e6))continue;if(m>14)col=col*(14/m);c=c+col;al=al+g.alb;nn=nn+g.n;dd+=min(g.d,300.f);if(k==SPP/2)id=g.inst;}
   float iv=1.f/SPP;C[i]=c*iv;A[i]=al*iv;Nn[i]=nn*iv;D[i]=dd*iv;Id[i]=id;}
  {vector<V>E=C;
   #pragma omp parallel for
   for(int y=1;y<Hh-1;y++)for(int x=1;x<W-1;x++){int i=y*W+x;float l=lum(E[i]),a=-1,b=-1,c=1e9,e=1e9;for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)if(dx||dy){float q=lum(E[i+dy*W+dx]);if(q>a){b=a;a=q;}else if(q>b)b=q;if(q<c){e=c;c=q;}else if(q<e)e=q;}if(l>b)C[i]=E[i]*(b/l);else if(l<e&&l>1e-6f)C[i]=E[i]*min(8.f,e/l);}}
  // denoise: edge-aware wavelet, guided by surface, shape and distance
  {vector<V>I(N),J(N);for(int i=0;i<N;i++){V a=A[i]+V(.01f);I[i]={C[i].x/a.x,C[i].y/a.y,C[i].z/a.z};}
   for(int it=0;it<3;it++){int s=1<<it;
    #pragma omp parallel for schedule(static)
    for(int y=0;y<Hh;y++)for(int x=0;x<W;x++){int i=y*W+x;V su=I[i]*.38f;float ws=.38f;float li=lum(I[i]);for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)if(dx||dy){int X=x+dx*s,Y=y+dy*s;if(X<0||Y<0||X>=W||Y>=Hh)continue;int k=Y*W+X;V e=Nn[i]-Nn[k],a=A[i]-A[k];float w=(dx&&dy)?.5f:.75f;w*=expf(-dot(e,e)*9-dot(a,a)*60-fabsf(D[i]-D[k])/(.02f*D[i]+.01f)*.25f);float dl=fabsf(li-lum(I[k]))/(.10f+.5f*li);w*=expf(-dl*dl*2.5f*(1+it));su=su+I[k]*w;ws+=w;}J[i]=su*(1/ws);}swap(I,J);}
   for(int i=0;i<N;i++)C[i]=I[i]*(A[i]+V(.01f));}
  // water thrown by the tyres: every drop has its own start, speed and gravity
  {const Slice&A0=S[0],&A1=S[SL-1];float T0=A0.T,T1=A1.T;const float RT=620,LIFE=.75f;int k0=ceilf((T0-LIFE)*RT),k1=floorf(T1*RT);vector<float>acc(N),red(N);
   for(int k=k0;k<=k1;k++){float Tb=k/RT;if(Tb<-.7f)continue;float tb;if(Tb<=0)tb=0;else tb=(lower_bound(TT.begin(),TT.end(),Tb)-TT.begin())*.005f;Slice e=mk(tb);float back=Tb<0?-Tb*e.v:0;V fwd=fr(e.s).r0,rt=fr(e.s).r2;
    for(int w=0;w<4;w++)for(int j=0;j<(w<2?5:int(12+75*e.dr));j++){Rng q{hh(k*64u+w*1000003u+j*7919u+17)|1};q.f();V p0=e.m[I_W0+w].t+V(0,-WR+.03f,0)-fwd*(back+.25f*q.f());float sd=(w&1)?-1:1;p0=p0+rt*((q.f()-.5f)*.26f);
     float u=q.f();float vf=e.v*mix(.12f,.72f,u)*(1-.2f*e.dr),up=mix(.5f,5.2f,powf(q.f(),1.6f))*(1+.7f*e.dr),vl=(mix(.1f,2.4f,q.f())*sd)*(1-e.dr)+e.dr*mix(-6.5f,1.5f,q.f());V v=fwd*vf+rt*vl+V(0,up,0);float rad=mix(.0025f,.011f,powf(q.f(),3)),life=LIFE*mix(.4f,1.f,q.f());
     auto at=[&](float T){float a=max(0.f,T-Tb),dg=(1-expf(-1.6f*a))/1.6f;return p0+V(v.x*dg,v.y*a-4.9f*a*a,v.z*dg);};if(T1<Tb||T0>Tb+life)continue;V a=at(T0),b=at(T1);if(a.y<.01f&&b.y<.01f)continue;
     auto pj=[&](const Slice&c,V p,float&x,float&y,float&z){V l=c.cm.ip(p);z=l.z;if(z<.15f)return false;float f=1/tanf(c.fov*.5f*.0174533f);x=(l.x/l.z*f*Hh+W)*.5f;y=(1-l.y/l.z*f)*.5f*Hh;return true;};float x0,y0,z0,x1,y1,z1;if(!pj(A0,a,x0,y0,z0)||!pj(A1,b,x1,y1,z1))continue;
     float f=1/tanf(A0.fov*.5f*.0174533f),z=.5f*(z0+z1),rp=rad/z*f*Hh*.5f,Lg=hypotf(x1-x0,y1-y0);if(Lg>W)continue;float R=max(rp,.62f*W/720.f),cov=min(1.f,rp*rp/(R*R))*min(1.f,2.2f*R/(Lg+2*R))*.85f*(1-ss(.6f,1,(T0-Tb)/life));int n=max(1,int(Lg/(R*.8f)));cov=1-powf(1-min(cov*1.6f,.95f),2.2f*R/max(2.2f*R,1.f*n*R*.8f)*1.f);
     V tl=e.m[I_CAR].ip(e.m[I_CAR].t);(void)tl;V lc=A0.m[I_CAR].ip(a);float rd=ss(-2.2f,-2.8f,lc.x)*ss(-7.f,-3.f,lc.x)*.5f;
     for(int i=0;i<=n;i++){float g=(i+.5f)/(n+1),X=mix(x0,x1,g),Y=mix(y0,y1,g);int q0=ceilf(Y-R-.5f),q1=floorf(Y+R+.5f),p00=ceilf(X-R-.5f),p11=floorf(X+R+.5f);for(int yy=max(0,q0);yy<=min(Hh-1,q1);yy++)for(int xx=max(0,p00);xx<=min(W-1,p11);xx++){int id=yy*W+xx;if(z>D[id]*1.03f)continue;float dd=hypotf(xx-X,yy-Y);float al=cov*cl(R+.5f-dd);if(al<=0)continue;float shd=.75f+.6f*cl((Y-yy)/R*.5f+.3f);acc[id]=acc[id]+(1-acc[id])*al*shd;red[id]=max(red[id],rd);}}}}
   for(int i=0;i<N;i++)if(acc[i]>0){float a=min(1.f,acc[i]);C[i]=C[i]*(1-.75f*a)+(V(.24f,.29f,.38f)+V(.55f,.02f,.01f)*red[i])*a;}}
  for(int i=0;i<N;i++)if(Id[i]==ROAD){float m=max(C[i].x,max(C[i].y,C[i].z));if(m>.20f)C[i]=C[i]*((.20f+.19f*(1-expf(-(m-.20f)/.19f)))/m);}
  // lens glow
  vector<V>B(N);{for(int i=0;i<N;i++){float l=max(C[i].x,max(C[i].y,C[i].z));B[i]=C[i]*(ss(.9f,3.5f,l));}vector<V>acc(N);for(float sg:{W*.006f,W*.022f,W*.075f}){vector<V>a=B,b(N);for(int ps=0;ps<3;ps++){int R=max(1,int(sg));
     #pragma omp parallel for
     for(int y=0;y<Hh;y++){V s;auto at=[&](int x){return x<0||x>=W?V():a[y*W+x];};for(int x=-R;x<=R;x++)s=s+at(x);for(int x=0;x<W;x++){b[y*W+x]=s*(1.f/(2*R+1));s=s+at(x+R+1)-at(x-R);}}
     #pragma omp parallel for
     for(int x=0;x<W;x++){V s;auto at=[&](int y){return y<0||y>=Hh?V():b[y*W+x];};for(int y=-R;y<=R;y++)s=s+at(y);for(int y=0;y<Hh;y++){a[y*W+x]=s*(1.f/(2*R+1));s=s+at(y+R+1)-at(y-R);}}}
    for(int i=0;i<N;i++)acc[i]=acc[i]+a[i]*.14f;}for(int i=0;i<N;i++)C[i]=C[i]+acc[i];}
  {float wet=ss(11.75f,11.95f,t0)*(1-ss(12.5f,13.4f,t0));if(wet>0){vector<V>E=C;Rng q{4242};for(int k=0;k<95;k++){float u=q.f(),v=q.f(),rr=mix(.006f,.034f,powf(q.f(),3))*W,born=11.75f+.35f*q.f(),die=born+.5f+1.2f*q.f();if(t0<born||t0>die)continue;float g=(t0-born);float cx=u*W+(u-.5f)*g*W*.25f,cy=v*Hh+(v-.5f)*g*Hh*.22f;rr*=ss(born,born+.06f,t0)*(1-ss(die-.3f,die,t0));if(rr<1)continue;
    for(int y=max(0,int(cy-rr));y<min(Hh,int(cy+rr)+1);y++)for(int x=max(0,int(cx-rr));x<min(W,int(cx+rr)+1);x++){float dx=(x-cx)/rr,dy=(y-cy)/(rr*1.12f),d=dx*dx+dy*dy;d*=1+.35f*(noise(V(dx*1.6f+k,dy*1.6f,0))-.5f);if(d>1)continue;float e=(1-d);int X=cl(cx-dx*rr*(2+7*d),0,W-1),Y=cl(cy-dy*rr*(2+7*d),0,Hh-1);V a=E[Y*W+X]*(.80f+.35f*cl(-dy))*(.55f+.45f*ss(0,.35f,e));C[y*W+x]=mix(C[y*W+x],a,ss(0,.18f,e));}}}}
  vector<uint8_t>o(N*3);float ex=mix(2.1f,3.3f,cab);if(getenv("DEX"))ex=atof(getenv("DEX"));
  #pragma omp parallel for
  for(int y=0;y<Hh;y++)for(int x=0;x<W;x++){int i=y*W+x;float u=(x+.5f)/W-.5f,v=(y+.5f)/Hh-.5f;V c=C[i]*(ex*(1-.9f*(u*u+v*v)));auto tm=[](float a){return cl((a*(2.51f*a+.03f))/(a*(2.43f*a+.59f)+.14f));};c={tm(c.x*.62f),tm(c.y*.62f),tm(c.z*.62f)};float L=lum(c);c=mix(V(L),c,1.06f);c=c+V(-.006f,.002f,.010f)*(1-L);float gr=(h3(x,y,f)+h3(x+9,y+5,f)-1)*.022f;o[3*i]=cl(powf(max(c.x,0.f),1/2.2f)+gr)*255;o[3*i+1]=cl(powf(max(c.y,0.f),1/2.2f)+gr)*255;o[3*i+2]=cl(powf(max(c.z,0.f),1/2.2f)+gr)*255;}
  FILE*F=fopen((fn+".t").c_str(),"wb");fprintf(F,"P6\n%d %d\n255\n",W,Hh);fwrite(o.data(),1,o.size(),F);fclose(F);rename((fn+".t").c_str(),fn.c_str());}
}
