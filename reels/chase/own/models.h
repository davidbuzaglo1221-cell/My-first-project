// Own models, all from formulas: car, wheel, helicopter, rotors.
#pragma once
#include "core.h"
enum{PAINT,BLACK,GLASS,RUBBER,RIM,HEADL,TAILL,INTER,HELMET,VISOR,SUIT,GLOVE,HBODY,HGLASS,ROAD,ROCK,RAIL,VERGE,DROP,GAUGE,SEARCH,CALIPER,NAVR,BLADE,DISC,SKID};
static float smin(float a,float b,float k){float h=max(k-fabsf(a-b),0.f)/k;return min(a,b)-h*h*k*.25f;}
static float smax(float a,float b,float k){return -smin(-a,-b,k);}
static float box(V p,V b,float r=0){V q(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(V(max(q.x,0.f),max(q.y,0.f),max(q.z,0.f)))+min(max(q.x,max(q.y,q.z)),0.f)-r;}
static float ell(V p,V r){float k0=len(V(p.x/r.x,p.y/r.y,p.z/r.z)),k1=len(V(p.x/r.x/r.x,p.y/r.y/r.y,p.z/r.z/r.z));return k0<1e-4?-min(r.x,min(r.y,r.z)):k0*(k0-1)/k1;}
static float cap(V p,V a,V b,float r,float r2=-1){V pa=p-a,ba=b-a;float h=cl(dot(pa,ba)/dot(ba,ba));return len(pa-ba*h)-(r2<0?r:mix(r,r2,h));}
static const float AXF=1.23f,AXR=-1.23f,WR=.345f;
static Curve cT{{{-2.33,.70},{-2.22,.84},{-2.0,.90},{-1.5,.93},{-.8,.91},{0,.89},{.7,.875},{1.1,.80},{1.5,.715},{1.85,.61},{2.1,.50},{2.25,.36}}};
static Curve cW{{{-2.36,.60},{-2.25,.80},{-1.9,.915},{-1.3,.945},{-.7,.895},{0,.87},{.6,.875},{1.23,.915},{1.65,.885},{1.95,.79},{2.15,.62},{2.28,.34}}};
static Curve cR{{{-2.45,-.9},{-2.05,.72},{-1.8,.905},{-1.4,1.03},{-1.0,1.14},{-.5,1.24},{-.05,1.275},{.18,1.255},{.5,1.10},{.9,.86},{1.02,.72},{1.4,-.9}}};
static float lowerB(V p){float z=fabsf(p.z);float T=cT(p.x);
 T+=.105f*gs(z-.66f,.17f)*ss(.45f,1.0f,p.x)*(1-ss(1.72f,2.12f,p.x)); T-=.03f*gs(z,.38f)*ss(.8f,1.2f,p.x);
 T-=.06f*ss(.72f,.95f,z);
 T-=.05f*ss(-.5,-1.5,p.x)*(1-ss(.55,.75,z))*0;
 float W=cW(p.x);W-=.16f*powf(max(0.f,(p.y-.60f)/.34f),2.f)*.55f+.10f*powf(max(0.f,(.38f-p.y)/.26f),2.f);
 W-=.028f*gs(p.y-.46f,.13f)*ss(.95f,.55f,fabsf(p.x+.05f)); // door scallop
 float B=.115f+.07f*ss(-1.7,-2.3,p.x);
 float d=smax((p.y-T)*.85f,(z-W)*.9f,.13f);d=smax(d,B-p.y,.05f);
 d=smax(d,(p.x-(2.27f-.30f*z*z-.9f*powf(max(0.f,p.y-.40f),2.f)-.5f*powf(max(0.f,.24f-p.y),2.f)*4))*.9f,.10f);d=smax(d,(-2.33f+.20f*z*z*z+1.1f*powf(max(0.f,p.y-.62f),2.f)*0+.35f*max(0.f,.42f-p.y)-p.x)*.9f,.10f);return d;}
static float cabF(V p,float in=0){float z=fabsf(p.z);float C=mix(.755f,.555f,cl((p.y-.86f)/.40f,-.3,1.1));C*=1-.34f*ss(-.5f,-2.0f,p.x);C*=1-.06f*ss(.3f,.9f,p.x);
 float dr=(p.y-cR(p.x))*.78f+.06f*z*z; return smax(dr+in,z-C+in,.14f);}
static bool sideWin(float x,float y,float g=0){return y>.915f+g&&y<cR(x)-.085f-g&&x>-1.02f+g;}
static float carBody(V p){float a=lowerB(p),c=cabF(p);float d=smin(a,c,.06f);float z=fabsf(p.z);
 // cabin cavity
 float cav=max(max(cabF(p,.035f),.80f-p.y),max(p.x-.80f,-.80f-p.x));cav=min(cav,box(p-V(-.08f,.66f,0),V(.62f,.24f,.69f),.08f));d=smax(d,-cav,.015f);
 // open side windows
 float w=max(max(.915f-p.y,(p.y-(cR(p.x)-.085f))*.8f),max(-.42f-p.x,.38f-z));d=smax(d,-w,.012f);
 // wheel arches
 for(float ax:{AXF,AXR}){V q=p-V(ax,WR+.01f,0);float r=sqrtf(q.x*q.x+q.y*q.y)-.392f;float cut=max(r,.50f-z);d=smax(d,-cut,.022f);}
 // front intakes
 d=smax(d,-box(V(p.x-2.2f,p.y-.285f,p.z),V(.17f,.065f,.34f),.03f),.02f);
 d=smax(d,-box(V(p.x-2.06f,p.y-.30f,z-.62f),V(.16f,.075f,.155f),.03f),.02f);
 // hood outlets
 d=smax(d,-box(V(p.x-1.48f,p.y-.74f,z-.24f),V(.09f,.06f,.15f),.02f),.015f);
 // rear quarter intake
 d=smax(d,-box(V(p.x+.72f-.2f*(p.y-.6f),p.y-.63f,z-.93f),V(.045f,.13f,.06f),.02f),.02f);
 // rear bumper vent + diffuser
 d=smax(d,-box(V(p.x+2.28f,p.y-.50f,z-.66f),V(.10f,.045f,.11f),.02f),.015f);
 d=smax(d,-box(V(p.x+2.32f,p.y-.20f,p.z),V(.16f,.09f,.55f),.02f),.02f);
 return d;}
static float carExtra(V p,int&m){float z=fabsf(p.z),d=1e9;auto U=[&](float a,int k){if(a<d){d=a;m=k;}};
 {V q=p-V(-2.10f,1.235f,0);float c=q.x*.985f-q.y*.17f,t=q.x*.17f+q.y*.985f+.10f*c*c*4;float th=.018f*cl(1-fabsf(c)/.19f,.15f,1);U(max(max(fabsf(t)-th,fabsf(c)-.175f),z-.90f)*.9f,BLACK);}
 U(box(V(p.x+2.10f,p.y-1.235f,z-.91f),V(.18f,.060f,.009f),.006f),BLACK);
 {V q(p.x,p.y,z-.36f);U(max(min(cap(q,V(-1.90,.88,0),V(-1.86,1.20,0),.03f),min(cap(q,V(-1.86,1.20,0),V(-1.97,1.325,0),.028f),cap(q,V(-1.97,1.325,0),V(-2.08,1.25,0),.026f))),fabsf(q.z)-.013f),BLACK);}
 U(box(p-V(2.05f,.105f,0),V(.28f,.012f,.72f-.25f*ss(1.9,2.33,p.x)),.006f),BLACK);
 for(int i=0;i<3;i++)U(box(V(p.x-2.10f,p.y-.25f-.035f*i,p.z),V(.06f,.004f,.33f),.003f),BLACK);U(box(V(p.x-2.02f,p.y-.30f,z-.62f),V(.07f,.004f,.14f),.003f),BLACK);
 U(box(V(p.x,p.y-.135f,z-.875f),V(.80f,.030f,.035f),.015f),BLACK);
 {V q(p.x-.57f,p.y-.985f,z-.965f);float h=smax(ell(q,V(.105f,.062f,.118f)),-(q.x+.030f),.012f);h=smax(h,fabsf(q.y)-.046f,.02f);U(h*.9f,PAINT);U(box(q-V(-.030f,0,0),V(.004f,.036f,.085f),.003f),RIM);}U(cap(V(p.x,p.y,z),V(.60f,.90f,.80f),V(.58f,.965f,.93f),.014f),BLACK);
 for(float s:{-.10f,.10f})U(max(fabsf(sqrtf((p.y-.33f)*(p.y-.33f)+(p.z-s)*(p.z-s))-.055f)-.006f,fabsf(p.x+2.30f)-.07f),RIM);U(max(hypotf(p.y-.33f,fabsf(p.z)-.10f)-.050f,fabsf(p.x+2.25f)-.07f),BLACK);
 // underbody fill in arches
 for(float ax:{AXF,AXR}){U(max(fabsf(p.x-ax)-.41f,max(z-.52f,max(.16f-p.y,p.y-(ax>0?.50f:.66f)))),BLACK);U(max(box(p-V(ax-.17f,WR+.05f,p.z),V(.055f,.13f,1)),fabsf(z-.80f)-.035f),CALIPER);}
 // interior
 {V q=p-V(.56f,.84f,0);U(max(smax(box(q,V(.20f,.085f,.66f),.05f),cabF(p,.03f),.02f),-1.f),INTER);}
 U(box(p-V(.395f,.875f,-.37f),V(.03f,.05f,.15f),.02f),INTER);U(box(p-V(.364f,.88f,-.37f),V(.005f,.038f,.125f),.004f),GAUGE);
 U(box(p-V(.1f,.60f,0),V(.5f,.11f,.09f),.04f),INTER);
 {V q=p-V(.13f,.835f,-.37f);float ca=cosf(.42f),sa=sinf(.42f);V r(q.x*ca+q.y*sa,-q.x*sa+q.y*ca,q.z);float a=sqrtf(r.y*r.y+r.z*r.z);U(sqrtf((a-.165f)*(a-.165f)+r.x*r.x)-.016f,INTER);U(max(box(r,V(.012f,.016f,.16f),.006f),-1.f),RIM);U(max(box(r+V(0,.07f,0),V(.012f,.08f,.014f),.006f),-1.f),RIM);U(len(V(r.x*1.5f,r.y,r.z))-.045f,BLACK);U(cap(r,V(0,0,0),V(.25f,-.02f,0),.03f),BLACK);}
 for(float s:{-.37f,.37f}){V q=p-V(-.42f,.78f,s);V r(q.x*.96f+q.y*.26f,-q.x*.26f+q.y*.96f,q.z);U(smin(box(r,V(.055f,.34f,.20f-.06f*ss(.1,.34,r.y)),.05f),box(q-V(.25f,-.25f,0),V(.25f,.07f,.22f),.05f),.05f),INTER);}
 U(min(cap(V(p.x,p.y,z),V(-.60f,.75f,.60f),V(-.60f,1.14f,.50f),.02f),min(cap(p,V(-.60f,1.15f,-.50f),V(-.60f,1.15f,.50f),.02f),cap(p,V(-.60f,1.14f,-.50f),V(-.60f,.75f,.55f),.018f))),RIM);
 return d;}
static float driver(V p,int&m){float d=1e9;auto U=[&](float a,int k){if(a<d){d=a;m=k;}};V h=p-V(-.29f,1.035f,-.37f);
 {float a=ell(h,V(.142f,.140f,.122f));a=smin(a,ell(h-V(.055f,-.075f,0),V(.095f,.065f,.088f)),.05f);a=smin(a,box(h-V(-.118f,.070f,0),V(.045f,.006f,.055f),.005f),.05f);
  float sl=max(fabsf(h.y-.010f)-.050f+.10f*max(0.f,.05f-h.x),-h.x-.045f);float vis=ell(h,V(.136f,.134f,.116f));
  U(smax(a,-sl,.008f),HELMET);U(vis,VISOR);U(max(hypotf(h.x+.035f,h.y-.010f)-.020f,fabsf(fabsf(h.z)-.110f)-.014f),BLACK);U(box(h-V(.125f,-.085f,0),V(.02f,.010f,.03f),.006f),BLACK);}
 {V q=p-V(-.33f,.70f,-.37f);float t=smin(ell(q,V(.13f,.25f,.20f)),ell(V(q.x,q.y-.16f,fabsf(q.z)-.15f),V(.085f,.075f,.085f)),.08f);t+=.004f*sinf(p.y*70+5*sinf(p.z*20))*ss(.1f,-.2f,q.y);U(t,SUIT);U(cap(q,V(0,.2f,0),V(.01f,.27f,0),.065f),SUIT);
  for(float s:{-1.f,1.f}){V sh(.02f,.16f,s*.19f),el(.20f,-.03f,s*.235f),ha(.445f,.165f,s*.155f);U(smin(cap(q,sh,el,.062f,.052f),cap(q,el,ha-(ha-el)*.12f,.050f,.040f),.03f)+.0025f*sinf((q.x+q.y)*90),SUIT);
   U(smin(ell(q-ha,V(.045f,.045f,.036f)),cap(q,ha-(ha-el)*.3f,ha,.044f,.036f),.02f),GLOVE);V f=q-ha;for(int i=0;i<4;i++)U(cap(f,V(.01f,.032f-i*.019f,-s*.01f),V(.045f,.030f-i*.019f,-s*.030f),.011f),GLOVE);}
  U(smin(cap(q,V(.05f,-.18f,-.10f),V(.42f,-.10f,-.12f),.085f,.07f),cap(q,V(.05f,-.18f,.10f),V(.42f,-.10f,.12f),.085f,.07f),.03f),SUIT);
  U(max(fabsf(fabsf(q.z)-.085f)-.022f,fabsf(t+.0f)-.006f)+(q.y<-.15||q.x<0?1:0),BLACK);}
 return d;}
static float wheelF(V p,int&m){float r=sqrtf(p.x*p.x+p.y*p.y),z=p.z,d=1e9;auto U=[&](float a,int k){if(a<d){d=a;m=k;}}; // axis z, outer side +z
 float ty=len(V(max(fabsf(r-.300f)-.030f,0.f),max(fabsf(z)-.120f,0.f),0))-.017f;ty=max(ty,-(max(fabsf(fabsf(z)-.045f)-.006f,.340f-r)));U(ty,RUBBER);
 U(max(fabsf(r-.262f)-.010f,fabsf(z)-.135f),RIM);
 float a=atan2f(p.y,p.x),sec=6.2831853f/10;float b=(a/sec-floorf(a/sec)-.5f)*sec;float w=.030f-.045f*r;float off=fabsf(b)*r;float sp=fabsf(off-.030f*ss(.06f,.25f,r)*1.1f)-max(.009f,w*.45f);U(max(max(sp,fabsf(z-(.118f-.06f*ss(.20f,.05f,r)))-.016f),max(r-.262f,.03f-r))*.9f,RIM);
 U(max(r-.045f,fabsf(z-.085f)-.03f),BLACK);U(max(r-.215f,max(.07f-r,fabsf(z-.02f)-.015f)),DISC);return d;}
static float heliF(V p,int&m){float d=1e9,z=fabsf(p.z);auto U=[&](float a,int k){if(a<d){d=a;m=k;}};
 float f=ell(p-V(.75f,.05f,0),V(1.75f,.90f,.86f));f=smin(f,ell(p-V(-.5f,.15f,0),V(1.9f,.82f,.80f)),.35f);f=smin(f,cap(p,V(-1.6f,.42f,0),V(-7.0f,.80f,0),.34f,.13f),.45f);
 f=smin(f,ell(p-V(-.35f,1.02f,0),V(1.35f,.36f,.44f)),.18f);f=smax(f,-ell(p-V(.85f,1.08f,0),V(.28f,.13f,.24f)),.05f);f=smax(f,-.80f-p.y,.25f);f=smax(f,-(max(fabsf(p.x+.15f)-.008f,fabsf(z-.8f)-.5f)),.01f);U(f,HBODY);
 U(cap(p,V(-.3f,1.1f,0),V(-.3f,1.78f,0),.075f),BLACK);U(box(p-V(-.3f,1.42f,0),V(.16f,.05f,.16f),.03f),BLACK);
 {V q=p-V(-6.95f,1.25f,0);float s=q.y*.55f;U(box(V(q.x+s,q.y,q.z),V(.26f-.06f*q.y,.78f,.035f),.03f),HBODY);}
 {V q=p-V(-6.75f,.35f,0);U(box(V(q.x-q.y*.6f,q.y,q.z),V(.17f,.42f,.03f),.025f),HBODY);}
 U(box(p-V(-5.4f,.72f,0),V(.20f,.025f,1.15f),.02f),HBODY);U(box(V(p.x+5.45f,p.y-.78f,z-1.15f),V(.26f,.20f,.02f),.015f),HBODY);
 V q(p.x,p.y,z);U(min(cap(q,V(1.55f,-1.42f,1.06f),V(-1.75f,-1.42f,1.06f),.045f),cap(q,V(1.55f,-1.42f,1.06f),V(1.95f,-1.22f,1.06f),.045f)),SKID);
 U(min(cap(q,V(.85f,-.62f,.45f),V(.85f,-1.40f,1.06f),.042f),cap(q,V(-.95f,-.55f,.45f),V(-.95f,-1.40f,1.06f),.042f)),SKID);
 U(cap(p,V(1.55f,-.78f,0),V(1.72f,-.90f,0),.15f,.17f),BLACK);U(max(len(p-V(1.72f,-.90f,0))-.155f,dot(p-V(1.72f,-.90f,0),norm(V(.8,-.6,0)))-.15f),BLACK);U(len(p-V(1.80f,-.96f,0))-.115f,SEARCH);
 U(len(p-V(-7.2f,2.0f,0))-.05f,NAVR);U(len(p-V(-.6f,-.84f,0))-.05f,NAVR);
 for(float s:{.25f,-.25f})U(box(V(p.x-1.0f,p.y-.9f,p.z-s),V(.02f,.06f,.02f),.01f),BLACK);return d;}
static float rotorF(V p,int&m){m=BLADE;float d=box(p,V(.22f,.06f,.22f),.04f);for(int i=0;i<3;i++){float a=i*2.0943951f;V q(p.x*cosf(a)+p.z*sinf(a),p.y,-p.x*sinf(a)+p.z*cosf(a));float dr=.05f*ss(1,5.3,q.x);d=min(d,box(V(q.x-2.8f,q.y-dr*3,q.z),V(2.55f,.022f,.15f),.015f));}return d;}
static float trotF(V p,int&m){m=BLADE;float d=len(p)-.08f;for(int i=0;i<2;i++){float a=i*1.5707963f;V q(p.x*cosf(a)+p.y*sinf(a),-p.x*sinf(a)+p.y*cosf(a),p.z);d=min(d,box(q,V(.88f,.07f,.014f),.01f));}return d;}
