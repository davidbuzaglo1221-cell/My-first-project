// Own ray tracer core: vectors, noise, BVH, surface-nets mesher. No libraries.
#pragma once
#include <cmath>
#include <vector>
#include <algorithm>
#include <functional>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <string>
using namespace std;
struct V{float x=0,y=0,z=0;V(){}V(float a):x(a),y(a),z(a){}V(float a,float b,float c):x(a),y(b),z(c){}
 float operator[](int i)const{return (&x)[i];}};
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}
static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline V operator*(V a,float s){return{a.x*s,a.y*s,a.z*s};}
static inline V operator-(V a){return{-a.x,-a.y,-a.z};}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline float len(V a){return sqrtf(dot(a,a));}
static inline V norm(V a){return a*(1.f/max(1e-12f,len(a)));}
static inline float cl(float x,float a=0,float b=1){return x<a?a:x>b?b:x;}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline V mix(V a,V b,float t){return a+(b-a)*t;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
static inline float lum(V c){return .2126f*c.x+.7152f*c.y+.0722f*c.z;}
static inline float gs(float x,float s){return expf(-x*x/(s*s));}
struct Rng{uint32_t s;float f(){s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1.f/16777216.f);}};
static inline uint32_t hh(uint32_t x){x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;return x^(x>>16);}
static inline float h3(int x,int y,int z){return (hh(x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u)>>8)*(1.f/16777216.f);}
static inline float noise(V p){int X=floorf(p.x),Y=floorf(p.y),Z=floorf(p.z);float a=p.x-X,b=p.y-Y,c=p.z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 return mix(mix(mix(h3(X,Y,Z),h3(X+1,Y,Z),a),mix(h3(X,Y+1,Z),h3(X+1,Y+1,Z),a),b),mix(mix(h3(X,Y,Z+1),h3(X+1,Y,Z+1),a),mix(h3(X,Y+1,Z+1),h3(X+1,Y+1,Z+1),a),b),c);}
static inline float fbm(V p,int o=4){float a=.5,s=0;for(int i=0;i<o;i++){s+=a*noise(p);p=V(p.y*2.03f+7.1f,p.z*2.01f+3.7f,p.x*2.02f+1.3f);a*=.5;}return s;}
struct M{V r0,r1,r2,t; // columns x,y,z axes + translation (rigid)
 V p(V a)const{return r0*a.x+r1*a.y+r2*a.z+t;} V d(V a)const{return r0*a.x+r1*a.y+r2*a.z;}
 V ip(V a)const{a=a-t;return{dot(a,r0),dot(a,r1),dot(a,r2)};} V id(V a)const{return{dot(a,r0),dot(a,r1),dot(a,r2)};}};
static inline M mul(const M&a,const M&b){return{a.d(b.r0),a.d(b.r1),a.d(b.r2),a.p(b.t)};}
static inline M rx(float a,V t=V()){float c=cosf(a),s=sinf(a);return{{1,0,0},{0,c,s},{0,-s,c},t};}
static inline M ry(float a,V t=V()){float c=cosf(a),s=sinf(a);return{{c,0,-s},{0,1,0},{s,0,c},t};}
static inline M rz(float a,V t=V()){float c=cosf(a),s=sinf(a);return{{c,s,0},{-s,c,0},{0,0,1},t};}
struct Mesh{vector<V>v,n;vector<int>f;vector<uint8_t>m;
 void quad(V a,V b,V c,V d,int mat){int i=v.size();V N=norm(cross(b-a,d-a));for(V q:{a,b,c,d}){v.push_back(q);n.push_back(N);}for(int k:{0,1,2,0,2,3})f.push_back(i+k);m.push_back(mat);m.push_back(mat);}};
struct Node{V lo,hi;int a,n;};
struct Hit{float t=1e9,u=0,v=0;int tri=-1,inst=-1;};
struct BVH{Mesh me;vector<Node>N;struct T{V a,e1,e2;int id;};vector<T>t;
 void build(){int n=me.f.size()/3;vector<V>lo(n),hi(n),c(n);vector<int>ix(n);
  for(int i=0;i<n;i++){V a=me.v[me.f[3*i]],b=me.v[me.f[3*i+1]],d=me.v[me.f[3*i+2]];lo[i]={min({a.x,b.x,d.x}),min({a.y,b.y,d.y}),min({a.z,b.z,d.z})};hi[i]={max({a.x,b.x,d.x}),max({a.y,b.y,d.y}),max({a.z,b.z,d.z})};c[i]=(lo[i]+hi[i])*.5;ix[i]=i;}
  N.clear();N.reserve(2*n);N.push_back({});
  function<void(int,int,int)>rec=[&](int nd,int s,int e){V L(1e9),H(-1e9),CL(1e9),CH(-1e9);for(int i=s;i<e;i++){int k=ix[i];L={min(L.x,lo[k].x),min(L.y,lo[k].y),min(L.z,lo[k].z)};H={max(H.x,hi[k].x),max(H.y,hi[k].y),max(H.z,hi[k].z)};CL={min(CL.x,c[k].x),min(CL.y,c[k].y),min(CL.z,c[k].z)};CH={max(CH.x,c[k].x),max(CH.y,c[k].y),max(CH.z,c[k].z)};}
   N[nd].lo=L;N[nd].hi=H;int cnt=e-s;if(cnt<=4){N[nd].a=s;N[nd].n=cnt;return;}
   float best=1e30;int bax=-1,bb=0;const int B=12;auto area=[](V l,V h){V d=h-l;return d.x*d.y+d.y*d.z+d.z*d.x;};
   for(int ax=0;ax<3;ax++){float w=CH[ax]-CL[ax];if(w<1e-6)continue;V bl[B],bh[B];int bc[B]={};for(int i=0;i<B;i++){bl[i]=V(1e9);bh[i]=V(-1e9);}
    for(int i=s;i<e;i++){int k=ix[i],q=min(B-1,int((c[k][ax]-CL[ax])/w*B));bc[q]++;for(int j=0;j<3;j++){(&bl[q].x)[j]=min(bl[q][j],lo[k][j]);(&bh[q].x)[j]=max(bh[q][j],hi[k][j]);}}
    for(int sp=1;sp<B;sp++){V l1(1e9),h1(-1e9),l2(1e9),h2(-1e9);int c1=0,c2=0;for(int q=0;q<B;q++)if(bc[q]){V&l=q<sp?l1:l2;V&h=q<sp?h1:h2;(q<sp?c1:c2)+=bc[q];for(int j=0;j<3;j++){(&l.x)[j]=min(l[j],bl[q][j]);(&h.x)[j]=max(h[j],bh[q][j]);}}
     if(!c1||!c2)continue;float co=area(l1,h1)*c1+area(l2,h2)*c2;if(co<best){best=co;bax=ax;bb=sp;}}}
   int mid;if(bax<0)mid=(s+e)/2;else{float w=CH[bax]-CL[bax];mid=partition(ix.begin()+s,ix.begin()+e,[&](int k){return min(B-1,int((c[k][bax]-CL[bax])/w*B))<bb;})-ix.begin();}
   int l=N.size();N.push_back({});N.push_back({});N[nd].a=l;N[nd].n=0;rec(l,s,mid);rec(l+1,mid,e);};
  rec(0,0,n);t.resize(n);for(int i=0;i<n;i++){int k=ix[i];V a=me.v[me.f[3*k]];t[i]={a,me.v[me.f[3*k+1]]-a,me.v[me.f[3*k+2]]-a,k};}}
 static inline float box(const Node&n,V o,V i,float tm){float a=(n.lo.x-o.x)*i.x,b=(n.hi.x-o.x)*i.x,c=(n.lo.y-o.y)*i.y,d=(n.hi.y-o.y)*i.y,e=(n.lo.z-o.z)*i.z,f=(n.hi.z-o.z)*i.z;
  float t0=max(max(min(a,b),min(c,d)),max(min(e,f),0.f)),t1=min(min(max(a,b),max(c,d)),min(max(e,f),tm));return t0<=t1?t0:1e9f;}
 template<class F>bool hit(V o,V d,Hit&h,bool any,F pass)const{auto sf=[](float x){return fabsf(x)<1e-9f?(x<0?-1e9f:1e9f):1/x;};V i(sf(d.x),sf(d.y),sf(d.z));if(box(N[0],o,i,h.t)>1e8f)return false;int st[64],sp=0;st[sp++]=0;bool r=false;
  while(sp){const Node&n=N[st[--sp]];if(n.n){for(int k=n.a;k<n.a+n.n;k++){const T&q=t[k];V p=cross(d,q.e2);float de=dot(q.e1,p);if(fabsf(de)<1e-14f)continue;float iv=1/de;V s=o-q.a;float u=dot(s,p)*iv;if(u<0||u>1)continue;V c=cross(s,q.e1);float v=dot(d,c)*iv;if(v<0||u+v>1)continue;float tt=dot(q.e2,c)*iv;if(tt>1e-4f&&tt<h.t&&!pass(q.id,o+d*tt)){h.t=tt;h.u=u;h.v=v;h.tri=q.id;r=true;if(any)return true;}}}
   else{float a=box(N[n.a],o,i,h.t),b=box(N[n.a+1],o,i,h.t);if(a<b){if(b<1e8f)st[sp++]=n.a+1;if(a<1e8f)st[sp++]=n.a;}else{if(a<1e8f)st[sp++]=n.a;if(b<1e8f)st[sp++]=n.a+1;}}}
  return r;}
};
// surface nets
template<class F,class G>void nets(Mesh&me,F sdf,G mat,V lo,V hi,float h){int X=(hi.x-lo.x)/h+2,Y=(hi.y-lo.y)/h+2,Z=(hi.z-lo.z)/h+2;vector<float>g((size_t)X*Y*Z);auto I=[&](int x,int y,int z){return ((size_t)z*Y+y)*X+x;};
 #pragma omp parallel for schedule(dynamic)
 for(int z=0;z<Z;z++)for(int y=0;y<Y;y++)for(int x=0;x<X;x++)g[I(x,y,z)]=sdf(lo+V(x,y,z)*h);
 vector<int>id((size_t)X*Y*Z,-1);int base=me.v.size();
 for(int z=0;z<Z-1;z++)for(int y=0;y<Y-1;y++)for(int x=0;x<X-1;x++){float c[8];int s=0;for(int k=0;k<8;k++){c[k]=g[I(x+(k&1),y+(k>>1&1),z+(k>>2))];s+=c[k]<0;}if(s==0||s==8)continue;V p;int n=0;
  for(int a=0;a<8;a++)for(int b:{1,2,4})if(!(a&b)){float u=c[a],w=c[a|b];if((u<0)!=(w<0)){float t=u/(u-w);V q(a&1,a>>1&1,a>>2);if(b==1)q.x=t;else if(b==2)q.y=t;else q.z=t;p=p+q;n++;}}
  id[I(x,y,z)]=me.v.size();me.v.push_back(lo+(V(x,y,z)+p*(1.f/n))*h);}
 int nv=me.v.size();me.n.resize(nv);
 #pragma omp parallel for
 for(int i=base;i<nv;i++){V p=me.v[i];float e=h*.5;V N(sdf(p+V(e,0,0))-sdf(p-V(e,0,0)),sdf(p+V(0,e,0))-sdf(p-V(0,e,0)),sdf(p+V(0,0,e))-sdf(p-V(0,0,e)));me.n[i]=norm(N);}
 auto face=[&](int a,int b,int c,int d){if(a<0||b<0||c<0||d<0)return;V q=(me.v[a]+me.v[b]+me.v[c]+me.v[d])*.25;int m=mat(q);for(int k:{a,b,c,a,c,d})me.f.push_back(k);me.m.push_back(m);me.m.push_back(m);};
 for(int z=1;z<Z-1;z++)for(int y=1;y<Y-1;y++)for(int x=1;x<X-1;x++){bool s=g[I(x,y,z)]<0;
  if(s!=(g[I(x+1,y,z)]<0))face(id[I(x,y-1,z-1)],id[I(x,y,z-1)],id[I(x,y,z)],id[I(x,y-1,z)]);
  if(s!=(g[I(x,y+1,z)]<0))face(id[I(x-1,y,z-1)],id[I(x,y,z-1)],id[I(x,y,z)],id[I(x-1,y,z)]);
  if(s!=(g[I(x,y,z+1)]<0))face(id[I(x-1,y-1,z)],id[I(x,y-1,z)],id[I(x,y,z)],id[I(x-1,y,z)]);}}
struct Curve{vector<pair<float,float>>k;float operator()(float x)const{if(x<=k[0].first)return k[0].second;int n=k.size();if(x>=k[n-1].first)return k[n-1].second;int i=0;while(x>k[i+1].first)i++;
 float h=k[i+1].first-k[i].first,t=(x-k[i].first)/h;auto sl=[&](int j){if(j==0||j==n-1)return 0.f;float a=(k[j].second-k[j-1].second)/(k[j].first-k[j-1].first),b=(k[j+1].second-k[j].second)/(k[j+1].first-k[j].first);return a*b<=0?0.f:2*a*b/(a+b);};
 float m0=sl(i)*h,m1=sl(i+1)*h,t2=t*t,t3=t2*t;if(i==0&&0)m0=0;return (2*t3-3*t2+1)*k[i].second+(t3-2*t2+t)*m0+(-2*t3+3*t2)*k[i+1].second+(t3-t2)*m1;}};
