/* מתכת חיה: שיידר אחד מצייר רוז גולד מוברש ומלוטש, לוח שעון ומחוגים.
   הקשר גרפי יחיד מצייר לכל קנבס בתורו, כדי לא להעמיס על הטלפון. */
window.Metal = (() => {
  const VS = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;
  const FS = `precision highp float;varying vec2 v;
  uniform vec2 uTilt,uSize;uniform float uMode,uPx,uRot,uHand,uSec,uLit;uniform sampler2D uImg;
  const vec3 F0=vec3(1.,.47,.31);
  float h1(float x){return fract(sin(x*127.1)*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  // סטודיו: אור עליון רך, שני סופטבוקסים צרים ודגל שחור ביניהם
  float env(vec3 d){d.xy+=uTilt;
    float e=.035+.34*smoothstep(-.35,.95,d.y);
    e+=1.5*smoothstep(.30,.16,abs(d.x+.34+.25*d.y))*smoothstep(-.35,.25,d.y);
    e+=.85*smoothstep(.17,.07,abs(d.x-.52))*smoothstep(-.7,.1,d.y);
    e+=.35*smoothstep(.25,.0,abs(d.y+.62));
    return e;}
  vec3 pol(vec3 N,vec2 p){vec3 V=normalize(vec3(-p*.32,1.));float e=env(reflect(-V,normalize(N)));return F0*e*1.15+vec3(.6,.5,.42)*pow(max(e-.8,0.),1.5);}
  // הברשה: ממוצע השתקפויות לאורך הכיוון הניצב לשריטות
  vec3 bru(vec3 N,vec2 p,vec2 g,float st){vec3 V=normalize(vec3(-p*.55,1.));float s=0.;
    for(int i=0;i<7;i++){float k=(float(i)-3.)/3.;s+=env(reflect(-V,normalize(N+vec3(g*(k*.42+(st-.5)*.16),0.))));}
    s/=7.;return F0*(s*.75+s*s*.55)*(.78+.44*st)*1.12+vec3(.0,.05,.045)*s*s;}
  void put(inout vec3 c,vec3 n,float d){c=mix(c,n,clamp(.5-d/uPx,0.,1.));}
  float dod(vec2 p,float ap,out vec2 fn){float s=.5235988,a=atan(p.y,p.x),k=floor(a/s+.5)*s;fn=vec2(cos(k),sin(k));return dot(p,fn)-ap;}
  // מוט עם גג משופע: מחוגים ואינדקסים
  void bar(inout vec3 c,vec2 p,float a,float r0,float r1,float w0,float w1,float sh,float lit){
    vec2 q=p*R(a);float t=clamp((q.y-r0)/(r1-r0),0.,1.),w=mix(w0,w1,t);
    vec2 qs=(p-vec2(sh*.5,-sh))*R(a);float ds=max(abs(qs.x)-w,max(r0-qs.y,qs.y-r1));c*=1.-.55*smoothstep(sh*.9+.004,-.004,ds);
    float d=max(abs(q.x)-w,max(r0-q.y,q.y-r1));vec2 nn=R(a)*vec2(sign(q.x)*.62,0.);
    put(c,pol(vec3(nn,1.),p*1.6)*(1.+lit)+lit*vec3(.25,.12,.08),d);}
  void screw(inout vec3 c,vec2 p,float k){float a=k*1.0471976+.2617994;vec2 o=vec2(cos(a),sin(a))*.822,q=p-o;float r=length(q);
    c*=1.-.5*smoothstep(.062,.044,r);put(c,vec3(.05,.02,.015),r-.047);
    float ed=smoothstep(.030,.042,r);vec2 dr=q/max(r,1e-4);
    vec3 m=mix(bru(vec3(0,0,1),q*3.+o*.4,vec2(1,0),n1(q.y*900.)),pol(vec3(dr*.8,1.),p),ed);
    vec2 s=R(h1(k+3.)*3.14)*q;m=mix(m,vec3(.035,.015,.01),smoothstep(.0085+uPx,.0085-uPx,abs(s.y)));
    m+=F0*.5*smoothstep(uPx*1.6,0.,abs(s.y+.0105))*step(r,.036);put(c,m,r-.042);}
  vec3 dialc(vec2 p){float r=length(p);
    // גיושה: פסים אלכסוניים, כמו עמוד הספרים
    float u=(p.x+p.y)*.7071/.034,f=fract(u);float sl=(f<.78)?(f/.78-.5)*.75:1.4;
    vec3 N=normalize(vec3(-sl*.7071,-sl*.7071,1.));vec3 V=normalize(vec3(-p*.6,1.));
    float e=env(reflect(-V,N));vec3 c=vec3(.050,.066,.022)*(.35+1.5*e)+vec3(.05,.055,.03)*pow(e,3.)*.25;
    return c*mix(1.08,.45,smoothstep(.1,.72,r));}
  void main(){vec3 c;float al=1.;
    if(uMode>1.5){vec2 p=v*vec2(uSize.x/uSize.y,1.);vec2 px=(v*.5+.5)*uSize;
      float st=.55*n2(vec2(px.x*.006,px.y*.85))+.45*n2(vec2(px.x*.03+7.,px.y*.42));
      vec2 q=v*vec2(1.1,.8);vec3 m=bru(vec3(0,0,1),q+vec2(0.,.25*v.x),vec2(.25,1.),st);
      c=mix(m,(F0*.66+vec3(0.,.07,.06))*(.86+.28*st),.55);
    }else{vec2 p=v,fn;float r=length(p);vec2 dr=p/max(r,1e-4);c=vec3(0.);
      al=clamp(.5-(r-.985)/uPx,0.,1.);
      // גוף
      c=bru(vec3(dr*.5,1.),p,vec2(-dr.y,dr.x),n1(r*700.));put(c,pol(vec3(dr*1.1,1.),p),-(r-.962)*1.);
      vec2 b=R(uRot)*p;float d=dod(b,.915,fn);vec2 fw=fn*R(uRot);
      c*=1.-.6*smoothstep(.03,-.0,d);
      {float s=.5235988,a=atan(b.y,b.x),k=floor(a/s+.5)*s,f=a-k,o=k+(f<0.?-s:s);vec2 f2=vec2(cos(o),sin(o))*R(uRot);
        float sm=.5*smoothstep(uPx*1.3,0.,(s*.5-abs(f))*r);put(c,mix(pol(vec3(fw*.95,1.),p),pol(vec3(f2*.95,1.),p),sm),d);}
      float st=.6*n1(p.x*430.+n1(p.y*3.)*2.)+.4*n1(p.x*1100.);
      put(c,bru(vec3(0.,0.,1.),p,vec2(1.,0.),st),d+.052);
      c+=F0*.35*smoothstep(uPx*1.5,0.,abs(d+.052));
      for(int i=0;i<6;i++)screw(c,b,float(i));
      put(c,pol(vec3(-dr*.95,1.),p),r-.748);
      put(c,vec3(.02,.012,.009),r-.708);
      vec3 in_;
      if(uMode<.5){vec2 q=p/.70;q=q*(.97)+uTilt*.045;vec3 t=texture2D(uImg,clamp(q*.5+.5,0.,1.)).rgb;t=pow(t,vec3(2.2));
        float g=dot(t,vec3(.3,.6,.1));t=mix(vec3(g),t,.94)*vec3(1.12,.98,.86);t=t*1.12;
        in_=t*mix(1.,.22,smoothstep(.40,.72,r));
      }else{in_=dialc(p);
        for(int i=0;i<12;i++){float k=float(i),a=k*.5235988;bool sv=(i==10||i==11||i==1||i==2);
          if(i==6)continue; float sel=sv?smoothstep(.16,.04,abs(mod(a-uHand+3.14159,6.28318)-3.14159)):0.;
          float w=sv?.024:.012;bar(in_,p,a,sv?.47:.53,.625,w,w,.018,sel*.55);}
        // מסילת דקות
        float ma=atan(p.x,p.y)/6.2831853*60.;float mt=abs(fract(ma+.5)-.5)/60.*6.2831853*r;in_=mix(in_,F0*.5,smoothstep(.0028+uPx,.0028,mt)*smoothstep(.652-uPx,.652,r)*smoothstep(.674+uPx,.674,r));
        bar(in_,p,uHand,-.10,.44,.026,.010,.03,0.);
        bar(in_,p,uSec,-.17,.60,.0055,.0035,.035,0.);
        put(in_,pol(vec3(p*22.,1.),p),r-.036);
      }
      in_*=1.-.75*smoothstep(.06,0.,.70-r)*(.55+.45*dr.y); // צל הטבעת
      in_+=vec3(.055,.045,.04)*smoothstep(.05,.0,abs(p.x*.8+p.y*.6-.33+uTilt.x*.9))*step(uMode,.5);
      put(c,in_,r-.70);
    }
    c=c*1.12;c=c*(1.+c*.12)/(1.+c*.62);c=pow(max(c,0.),vec3(.4545));c+=(h2(gl_FragCoord.xy)-.5)/170.;
    gl_FragColor=vec4(c*al,al);}`;
  let gl, cv, U = {}, img;
  const items = [], tilt = { x: 0, y: 0, tx: 0, ty: 0 }; let reduce = false, raf = 0, last = 0, t0 = 0; const st = { hand: 0, handT: 0, rot: 0, rotV: 0 };
  function init(o) {
    reduce = o.reduce; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) return false; build(o.img);
    cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { build(o.img); wake(); });
    for (const el of document.querySelectorAll('[data-gl]')) { const it = { el, c: el.getContext('2d'), mode: { hero: 0, dial: 1, plate: 2 }[el.dataset.gl], on: false }; items.push(it); new IntersectionObserver(e => { it.on = e[e.length - 1].isIntersecting; wake(); }, { rootMargin: '80px' }).observe(el); }
    document.addEventListener('visibilitychange', wake); addEventListener('resize', () => { items.forEach(i => i.dirty = true); wake(); }); return true;
  }
  function build(im) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    for (const n of ['uTilt', 'uSize', 'uMode', 'uPx', 'uRot', 'uHand', 'uSec', 'uImg']) U[n] = gl.getUniformLocation(p, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  function draw(it, now) {
    const w0 = it.el.clientWidth, h0 = it.el.clientHeight; if (!w0) return; const d = Math.min(devicePixelRatio || 1, it.mode === 2 ? 1.5 : 2, 1100 / Math.min(w0, 1100) > 1 ? 9 : 1.3), w = Math.round(w0 * d), h = Math.round(h0 * d);
    if (it.el.width !== w || it.el.height !== h) { it.el.width = w; it.el.height = h; }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    const r = it.el.getBoundingClientRect(), sc = (r.top + r.height / 2) / innerHeight - .5, dt = new Date();
    gl.uniform2f(U.uTilt, tilt.x + sc * .55, tilt.y - sc * .18); gl.uniform2f(U.uSize, w0, h0); gl.uniform1f(U.uMode, it.mode); gl.uniform1f(U.uPx, 2 / w * 1.2);
    gl.uniform1f(U.uRot, it.mode === 1 ? st.rot : 0); gl.uniform1f(U.uHand, st.hand);
    const s = dt.getSeconds() + dt.getMilliseconds() / 1000; gl.uniform1f(U.uSec, (reduce ? 0 : Math.floor(s * 6) / 6) / 60 * Math.PI * 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3); it.c.clearRect(0, 0, w, h); it.c.drawImage(cv, 0, 0); it.dirty = false; api.frames++;
  }
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!reduce) { const s = now / 1000; tilt.x += (tilt.tx + Math.sin(s * .55) * .09 - tilt.x) * Math.min(1, dt * 3.5); tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 3.5);
      const a = (st.handT - st.hand) * 190 - st.rotV * 17; st.rotV += a * dt; st.hand += st.rotV * dt; st.rot = -st.hand * .5; } else { st.hand = st.handT; st.rot = 0; }
    for (const it of items) if (it.on) draw(it, now);
    if (!reduce && !document.hidden && items.some(i => i.on)) raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf && gl) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  const api = { init, wake, frames: 0, tilt(x, y) { tilt.tx = x; tilt.ty = y; }, hand(a) { st.handT = a; wake(); } };
  return api;
})();
