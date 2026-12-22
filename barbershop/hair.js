/* שיער חי: עשרות אלפי שערות ב-WebGL2. מפת אורכים אחת קובעת כמה כל שערה ארוכה.
   הכותרת, המחיר, הדירוג והגילוח של המבקר הם כולם ציור על אותה מפה. */
window.Hair = (() => {
  const SEG = 9, VERTS = (SEG + 1) * 2, M = 70;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 aRoot; layout(location=1) in vec4 aR;
  uniform vec2 uRes, uWhorl, uComb, uPtr, uVel; uniform vec3 uLight, uColA, uColB, uSpec;
  uniform float uSwirl, uCombW, uMax, uWave, uCurl, uClump, uGloss, uOver, uTime, uWind, uW;
  uniform sampler2D uMap;
  out vec3 vCol;
  float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  vec2 dir,side,toC,root0; float len,ph,groove;
  vec3 P(float t){
    float lift=.17+.05*aR.z;
    float bend=(n(root0*.008+3.)-.5)*.8+(aR.w-.5)*.07;
    float cu=uCurl*(.6+.8*aR.y);
    vec2 p=dir*len*(t-.16*t*t)+side*len*bend*t*t;
    p+=side*sin(t*(5.+4.*uCurl)+ph)*len*.13*cu*t+dir*cos(t*(5.+4.*uCurl)+ph)*len*.09*cu*t;
    p+=toC*uClump*pow(t,1.4)*smoothstep(10.,45.,len);
    p+=side*uWind*len*.07*t*t*sin(uTime*1.5+ph*.35+dot(dir,vec2(2.)));
    return vec3(p,len*lift*sin(t*2.7)+min(len,90.)*(.1*aR.x+.16*groove));
  }
  void main(){
    float t=float(gl_VertexID/2)/${SEG}.; float s=float(gl_VertexID%2)*2.-1.;
    vec2 root=root0=aRoot*(uRes+${2 * M}.)-${M}.;
    float L=textureLod(uMap,root/uRes,0.).r;
    len=pow(L,1.35)*uMax*(.8+.4*aR.x);
    if(len<.9){gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0);return;}
    // קווצות: כל שערה נמשכת למרכז התא שלה
    float cs=34.; vec2 c=floor(root/cs+vec2(aR.y,aR.z)*.35); vec2 cc=(c+.5+.7*(vec2(h(c),h(c+7.3))-.5))*cs;
    toC=clamp(cc-root,-26.,26.);
    vec2 q=mix(root,cc,.6*uClump*uClump);
    vec2 d=q-uWhorl; float r=length(d)+1.;
    float a=atan(d.y,d.x)+uSwirl;
    vec2 w=vec2(cos(a),sin(a));
    dir=normalize(w*(1.-uCombW)+uComb*uCombW+1e-4);
    float na=(n(q*.0055)-.5)*uWave+(n(q*.016+9.)-.5)*.14+(aR.w-.5)*.05;
    dir=mat2(cos(na),sin(na),-sin(na),cos(na))*dir;
    float pf=exp(-dot(root-uPtr,root-uPtr)/9000.); dir=normalize(dir+uVel*pf);
    side=vec2(-dir.y,dir.x);
    // שערה לא נשכבת על אזור מגולח: היא נעצרת קצת אחרי הגבול, וכך האותיות נשארות חדות
    for(int i=1;i<=16;i++){ float f=len*float(i)/16.; vec2 q2=root+dir*f+side*f*f/len*(n(root0*.008+3.)-.5)*.8;
      if(textureLod(uMap,q2/uRes,0.).r<.06){ len=max(1.,f-len/16.+uOver*(.2+aR.w)); break; } }
    // חריצי מסרק: פסים ארוכים לאורך הזרימה, ישרים בסירוק ולולייניים במערבולת
    vec2 cp=vec2(-uComb.y,uComb.x); float th=a-uSwirl-tan(min(uSwirl,1.4))*log(r);
    float g1=n(vec2(dot(root,cp)*.11,dot(root,uComb)*.0035)), g2=n(vec2(cos(th),sin(th))*9.+20.);
    groove=smoothstep(.15,.85,mix(g2,g1,step(.5,uCombW))); ph=h(c+3.)*6.28+aR.y*.7;
    vec3 p=P(t),p2=P(t+.04); vec3 T=normalize(p2-p+vec3(0,0,1e-4));
    vec2 nn=normalize(vec2(-T.y,T.x)+1e-5);
    float wd=uW*(.7+.6*aR.z)*(1.-.75*t*t)*mix(.75,1.,smoothstep(3.,20.,len));
    vec2 xy=root+p.xy+nn*s*wd*.5;
    // תאורת שיער (קאג'ייה-קיי): שני פסי ברק, אחד חם ואחד בהיר
    vec3 W=vec3(root+p.xy,p.z);
    vec3 Ld=normalize(vec3(uLight.xy-W.xy,uLight.z)); vec3 H=normalize(Ld+vec3(0,0,1));
    vec3 T1=normalize(T+vec3(0,0,.03+(aR.y-.5)*.13)); vec3 T2=normalize(T+vec3(0,0,-.17+(aR.w-.5)*.2));
    float sh1=sqrt(max(0.,1.-pow(dot(T1,H),2.))), sh2=sqrt(max(0.,1.-pow(dot(T2,H),2.)));
    float df=sqrt(max(0.,1.-pow(dot(T,Ld),2.)));
    float fall=1.15/(1.+dot(uLight.xy-W.xy,uLight.xy-W.xy)/(uRes.x*uRes.y*.42));
    float ao=mix(mix(.8,.22,smoothstep(8.,45.,len)),1.,smoothstep(0.,.6,t))*(.82+.3*aR.x)*mix(1.,.35,smoothstep(.75,1.,t)*smoothstep(30.,90.,len))*mix(1.,.3+groove,smoothstep(20.,70.,len));
    vec3 col=mix(uColA,uColB,aR.x*aR.x*.8+.2*n(q*.02));
    float lock=mix(1.,.25+1.2*groove,smoothstep(10.,60.,len)); vec3 o=col*(.16+.5*df*fall);
    o+=uColB*1.7*pow(sh2,46.)*fall*lock;
    o+=uSpec*pow(sh1,mix(90.,260.,uGloss))*fall*(.25+.8*uGloss)*(.6+.4*aR.z)*lock;
    vCol=o*ao;
    gl_Position=vec4(xy.x/uRes.x*2.-1.,1.-xy.y/uRes.y*2.,-clamp((p.z+aR.x*5.)/260.,0.,.98),1.);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec3 vCol; out vec4 o;
  void main(){ vec3 c=vCol/(1.+vCol*.35); o=vec4(pow(c,vec3(.4545)),1.); }`;
  const BVS = `#version 300 es
  out vec2 uv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,.999,1.);}`;
  // מתחת לשערות: קרקפת כהה שנעלמת עם הדירוג, וצל רך שהשיער מטיל על הדף
  const BFS = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uMap; uniform vec2 uRes; uniform vec3 uScalp;
  void main(){ float L=texture(uMap,uv).r; float a=smoothstep(.01,.3,L); float s=0.;
    for(int i=1;i<=6;i++){s+=texture(uMap,uv-vec2(1.6,3.4)*float(i)/uRes*1.6).r;}
    float sh=smoothstep(0.,1.,s/6.)*.42*(1.-a); vec3 c=mix(vec3(.05,.07,.09),uScalp,a/(a+sh+1e-4));
    float al=a*.96+sh; o=vec4(c*al,al); }`;
  const CVS = `#version 300 es
  precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; uniform vec2 uRes; out vec2 v; out float k;
  void main(){ float t=float(gl_VertexID/2)/3.-.5; float s=float(gl_VertexID%2)*2.-1.; float c=cos(aP.z),n=sin(aP.z);
    vec2 p=vec2(t*aP.w,(t*t-.1)*aP.w*aQ.y+s*.75); p=mat2(c,n,-n,c)*p+aP.xy; k=aQ.x; v=vec2(t,s);
    gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,-.99,1.);}`;
  const CFS = `#version 300 es
  precision mediump float; in vec2 v; in float k; out vec4 o; void main(){ vec3 c=mix(vec3(.07,.05,.045),vec3(.46,.33,.25),smoothstep(.3,0.,abs(v.x))*.6); o=vec4(c,1.)*k; }`;

  let gl, cv, W, H, dpr, pH, pB, pC, tex, vH, vC, cBuf, N = 0, draw = 0, gw, gh, cell;
  let cur, goal, hold, bytes, sweep = 1, P = null, Q = null, reduce = false, raf = 0, last = 0, busy = 0, time = 0, slow = 0, good = 0;
  const light = { x: 0, y: 0, tx: 0, ty: 0 }, ptr = { x: -999, y: -999, vx: 0, vy: 0 };
  const CN = 320, bits = [], cData = new Float32Array(CN * 8); let onTick = () => {};

  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  function setup() {
    pH = prog(VS, FS); pB = prog(BVS, BFS); pC = prog(CVS, CFS);
    const MAX = 150000, d = new Float32Array(MAX * 6); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < MAX; i++) { d[i * 6] = (.5 + i * .7548776662466927) % 1; d[i * 6 + 1] = (.5 + i * .5698402909980532) % 1; for (let k = 2; k < 6; k++) d[i * 6 + k] = r(); }
    const inst = (data, a, b, use) => {
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, data, use);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, a, gl.FLOAT, false, (a + b) * 4, 0); gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, b, gl.FLOAT, false, (a + b) * 4, a * 4); gl.vertexAttribDivisor(1, 1); return [v, bf];
    };
    [vH] = inst(d, 2, 4, gl.STATIC_DRAW); [vC, cBuf] = inst(cData, 4, 4, gl.DYNAMIC_DRAW);
    tex = null;
  }
  function resize() {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cell = Math.max(1.5, Math.sqrt(W * H / 190000)); gw = Math.ceil(W / cell); gh = Math.ceil(H / cell);
    cur = new Float32Array(gw * gh); goal = new Float32Array(gw * gh); hold = new Float32Array(gw * gh); bytes = new Uint8Array(gw * gh);
    if (tex) gl.deleteTexture(tex);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gw, gh, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    N = Math.min(150000, Math.round(26000 + W * H * .105)); draw = N;
    light.x = light.tx = W * .3; light.y = light.ty = H * .12;
  }
  function init(canvas, opts) {
    cv = canvas; reduce = opts.reduce; onTick = opts.onTick || onTick;
    gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    setup();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
    cv.addEventListener('webglcontextrestored', () => { const c = cur; setup(); resize(); if (c.length === cur.length) cur.set(c); opts.onRestore(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(1); });
    return true;
  }
  const wake = (s = 1) => { busy = Math.max(busy, s); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  function spawn(x, y, dx, dy, L) {
    if (reduce || bits.length >= CN) return;
    bits.push({ x, y, a: Math.random() * 6.3, l: 5 + L * 24 * Math.random(), vx: dx * .5 + (Math.random() - .5) * 90, vy: dy * .3 - 60 * Math.random() - 20, va: (Math.random() - .5) * 9, c: Math.random() * 2 - 1, t: 0 });
  }
  function sim(dt) {
    let moving = false; if (sweep < 1.25) { sweep = reduce ? 1.3 : sweep + dt / .85; moving = true; }
    const cutK = 1 - Math.exp(-dt * 20), front = gw * (1 - sweep); let i = 0;
    for (let y = 0; y < gh; y++) {
      const f = front + Math.sin(y * .05) * gw * .05;
      for (let x = 0; x < gw; x++, i++) {
        const c = cur[i], g = goal[i];
        if (hold[i] > 0) { hold[i] -= dt; if (c <= g) { moving = true; continue; } }
        const d = g - c; if (d > -.003 && d < .003) { if (d) cur[i] = g; continue; }
        if (reduce) cur[i] = g;
        else if (d > 0) { cur[i] = c + Math.min(d, dt * (.12 + d * 1.5)); moving = true; }
        else { moving = true; if (x >= f) { if (d < -.35 && Math.random() < .003) spawn(x * cell, y * cell, 160, 0, c); cur[i] = c + d * cutK; } }
      }
    }
    return moving;
  }
  const lerpP = k => { for (const key in Q) { const a = P[key], b = Q[key]; if (Array.isArray(b)) for (let j = 0; j < b.length; j++) a[j] += (b[j] - a[j]) * k; else P[key] += (b - a) * k; } };

  function render() {
    for (let i = 0; i < bytes.length; i++) bytes[i] = cur[i] * 255;
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gw, gh, gl.RED, gl.UNSIGNED_BYTE, bytes);
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(pB.p); gl.bindVertexArray(null); gl.uniform2f(pB.u.uRes, W, H); gl.uniform3fv(pB.u.uScalp, P.scalp); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.useProgram(pH.p); const u = pH.u;
    gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uWhorl, P.whorl[0] * W, P.whorl[1] * H); gl.uniform2fv(u.uComb, P.comb);
    gl.uniform2f(u.uPtr, ptr.x, ptr.y); gl.uniform2f(u.uVel, ptr.vx, ptr.vy); gl.uniform3f(u.uLight, light.x, light.y, Math.min(W, H) * .5);
    gl.uniform3fv(u.uColA, P.a); gl.uniform3fv(u.uColB, P.b); gl.uniform3fv(u.uSpec, P.spec);
    gl.uniform1f(u.uSwirl, P.swirl); gl.uniform1f(u.uCombW, P.combW); gl.uniform1f(u.uMax, P.max); gl.uniform1f(u.uWave, P.wave); gl.uniform1f(u.uOver, W < 700 ? 5 : 9); gl.uniform1f(u.uCurl, P.curl); gl.uniform1f(u.uClump, P.clump); gl.uniform1f(u.uGloss, P.gloss);
    gl.uniform1f(u.uTime, time); gl.uniform1f(u.uWind, reduce ? 0 : Math.min(1, busy)); gl.uniform1f(u.uW, W < 700 ? 1.1 : 1.35);
    gl.bindVertexArray(vH); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, VERTS, draw);
    if (bits.length) {
      bits.forEach((b, i) => cData.set([b.x, b.y, b.a, b.l, Math.min(1, (1.5 - b.t) * 3), b.c, 0, 0], i * 8));
      gl.bindVertexArray(vC); gl.bindBuffer(gl.ARRAY_BUFFER, cBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cData, 0, bits.length * 8);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pC.p); gl.uniform2f(pC.u.uRes, W, H); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, bits.length);
    }
  }
  function tick(now) {
    raf = 0; const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; time += dt;
    // איכות מסתגלת: מכשיר איטי מצייר פחות שערות, לא פחות פריימים
    if (raw > .024 && raw < .5) { good = 0; if (++slow > 10 && draw > N * .38) { draw = Math.round(draw * .85); slow = 0; } } else { slow = Math.max(0, slow - 1); if (++good > 240 && draw < N) { draw = Math.min(N, Math.round(draw * 1.08)); good = 0; } }
    const moving = sim(dt); lerpP(reduce ? 1 : 1 - Math.exp(-dt * 3.2));
    light.x += (light.tx - light.x) * (1 - Math.exp(-dt * 4)); light.y += (light.ty - light.y) * (1 - Math.exp(-dt * 4));
    ptr.vx *= Math.exp(-dt * 3); ptr.vy *= Math.exp(-dt * 3);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.vy += 900 * dt; b.vx *= 1 - dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.t > 1.5 || b.y > H + 30) bits.splice(i, 1); }
    render(); onTick();
    if (moving || bits.length) busy = Math.max(busy, 1.2); else busy -= dt * .5;
    if (busy > 0 && !document.hidden) raf = requestAnimationFrame(tick);
  }
  return {
    init, resize, wake,
    get grid() { return { gw, gh, cell, W, H }; },
    get stats() { return { draw, N, running: !!raf }; },
    scene(map, params, instant) { goal = map; Q = params; hold.fill(0); if (!P || instant) P = structuredClone(params); if (instant) cur.set(map); sweep = instant ? 2 : 0; wake(5); },
    settle() { cur.set(goal); P = structuredClone(Q); bits.length = 0; draw = N; light.x = light.tx; light.y = light.ty; busy = 0; render(); },
    at(x, y) { return cur[Math.min(gh - 1, Math.max(0, y / cell | 0)) * gw + Math.min(gw - 1, Math.max(0, x / cell | 0))] || 0; },
    light(x, y) { light.tx = x; light.ty = y; wake(1); },
    cut(x0, y0, x1, y1, R, guard) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (R * .3))), r = R / cell, dx = x1 - x0, dy = y1 - y0;
      for (let k = 1; k <= n; k++) {
        const cx = (x0 + dx * k / n) / cell, cy = (y0 + dy * k / n) / cell;
        for (let y = Math.max(0, cy - r | 0); y <= Math.min(gh - 1, cy + r); y++) for (let x = Math.max(0, cx - r | 0); x <= Math.min(gw - 1, cx + r); x++) {
          const d = Math.hypot(x - cx, y - cy) / r; if (d > 1) continue; const e = Math.max(0, (d - .6) / .4), lim = guard + e * e * (3 - 2 * e) * (1 - guard), i = y * gw + x;
          if (cur[i] > lim) { if (cur[i] - lim > .25 && Math.random() < .02) spawn(x * cell, y * cell, dx * 8, dy * 8, cur[i]); cur[i] = lim; hold[i] = 4; } else if (d < .7 && goal[i] > .1) hold[i] = 4;
        }
      }
      ptr.x = x1; ptr.y = y1; const l = Math.hypot(dx, dy) || 1, s = Math.min(1.2, l / 14); ptr.vx = dx / l * s; ptr.vy = dy / l * s; wake(2);
    },
    shaved() { let a = 0, b = 0; for (let i = 0; i < cur.length; i += 3) if (goal[i] > .45) { a++; if (cur[i] < goal[i] * .55) b++; } return a ? b / a : 0; },
  };
})();
