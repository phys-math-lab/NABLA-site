/* トップのバナー：シュワルツシルト・ブラックホールと、そのまわりを回るガスの円盤（WebGL2）。
   光の道筋 u(φ)=1/r は u'' + u = (3/2) r_s u^2（r_s = 1）を最初に一度だけ数値積分して表にし、
   毎フレームは「画素ごとの光線が円盤と交わる位置」を表から引いて色を付ける。だから軽い。
   ガスの回転はケプラー則 ω ∝ r^(-3/2)。動きを減らす設定の人には静止画1枚だけを描く。 */
(function () {
  'use strict';
  var banner = document.querySelector('.js-banner'), cv = document.querySelector('.js-blackhole');
  if (!banner || !cv) return;
  var gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;                                        // 使えない環境では背景の静止画のまま

  var D = 62, BC = 2.598, XM = 22.5, VC = 0.35, NA = 1024, NP = 512, PMAX = 3 * Math.PI;

  /* ---- 光の道筋の表：行 = 衝突径数 b、列 = 角度 φ、値 = (u, du/dφ)。最後の列は遠方へ抜ける角度 ---- */
  function table() {
    var w = NP + 1, t = new Float32Array(w * NA * 2), h = PMAX / (NP - 1);
    function f(u) { return 1.5 * u * u - u; }
    for (var j = 0; j < NA; j++) {
      var v = j / (NA - 1), x = v < VC ? -Math.pow((VC - v) / VC, 3) : Math.pow((v - VC) / (1 - VC), 3) * XM;
      var b = Math.max(BC * (1 + x), 1e-3), s = Math.min(b / D, 0.9999);
      var u = 1 / D, p = Math.sqrt(1 - s * s) / (D * s), end = 0, inf = -1;
      for (var i = 0; i < NP; i++) {
        var k = (j * w + i) * 2; t[k] = u; t[k + 1] = p;
        if (end) { if (end < 0) u = Math.max(u + p * h, -0.3); continue; }
        var k1 = p, l1 = f(u), k2 = p + h / 2 * l1, l2 = f(u + h / 2 * k1), k3 = p + h / 2 * l2, l3 = f(u + h / 2 * k2), k4 = p + h * l3, l4 = f(u + h * k3);
        var un = u + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4), pn = p + h / 6 * (l1 + 2 * l2 + 2 * l3 + l4);
        if (un > 1.2) { end = 1; un = 1.2; pn = 0; }
        else if (un < 0) { end = -1; inf = (i + u / (u - un)) * h; }
        u = un; p = pn;
      }
      t[(j * w + NP) * 2] = inf;
    }
    return t;
  }

  var VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';

  /* ---- ガスの濃淡（最初に一度だけ描いておく模様）：横 = 角度（つなぎ目なし）、縦 = log r ---- */
  var FS_GAS = '#version 300 es\nprecision highp float;precision highp int;out vec4 o;uniform vec2 S;\n' +
    'float hf(ivec3 p){uvec3 q=uvec3(p+4096);uint h=q.x*374761393u+q.y*668265263u+q.z*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2246822519u;h^=h>>13;return float(h&0xffffffu)/16777215.;}\n' +
    'float ns(float u,float v,int per,int s){ivec2 i=ivec2(floor(vec2(u,v)));vec2 f=fract(vec2(u,v));f=f*f*(3.-2.*f);int a=((i.y%per)+per)%per,b=(a+1)%per;' +
    'return mix(mix(hf(ivec3(i.x,a,s)),hf(ivec3(i.x+1,a,s)),f.x),mix(hf(ivec3(i.x,b,s)),hf(ivec3(i.x+1,b,s)),f.x),f.y);}\n' +
    'float fb(float u,float v,int per,int oc,int sd){float a=.5,s=0.,t=0.;for(int i=0;i<oc;i++){s+=a*ns(u,v,per,sd+i);t+=a;u=u*2.03+7.1;v*=2.;per*=2;a*=.56;}return s/t;}\n' +
    'void main(){vec2 q=gl_FragCoord.xy/S;float L=mix(1.0986,3.6109,q.y),sw=q.x+.16*L;' +
    'float wp=fb(L*3.,sw*3.,3,3,50)-.5,U=L+.11*wp;' +
    'float br=smoothstep(.18,.82,fb(U*7.,sw*2.,2,3,10));' +
    'float fi=smoothstep(.27,.74,fb(U*30.,(sw+.05*wp)*6.,6,5,20));' +
    'float cl=smoothstep(.25,.75,fb(U*3.4,sw*7.,7,3,70));' +
    'float hz=fb(U*9.,sw*22.,22,3,40);o=vec4(br,fi,cl,hz);}';

  var FS = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;out vec4 o;\n' +
    'uniform sampler2D T,G;uniform vec2 C;uniform float unit,time,inc,roll,px;\n' +
    '#define PI 3.14159265\n' +
    'const float D=62.,BC=2.598,XM=22.5,VC=.35;\n' +
    'float row(float b){float x=b/BC-1.;return (x<0.?VC-VC*pow(-x,1./3.):VC+(1.-VC)*pow(x/XM,1./3.))*1023.;}\n' +
    'vec2 look(float v,float c){vec2 q=vec2(c,v),f=fract(q);ivec2 i=ivec2(q);ivec2 m=ivec2(511,1023);ivec2 a=min(i,m),b=min(i+1,m);' +
    'return mix(mix(texelFetch(T,a,0).xy,texelFetch(T,ivec2(b.x,a.y),0).xy,f.x),mix(texelFetch(T,ivec2(a.x,b.y),0).xy,texelFetch(T,b,0).xy,f.x),f.y);}\n' +
    'float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    // 回転：内側ほど速い。模様が巻きすぎないよう、2枚を時間をずらして交代でなじませる
    'vec4 gas(float r,float ph,vec2 gx,vec2 gy){float L=log(r),y=(L-1.0986)/2.5123,w=.80*pow(3./r,1.5)/(2.*PI);vec4 s=vec4(0.);float P=13.;' +
    'for(int k=0;k<2;k++){float c=time/P+.5*float(k)+.23*L,f=fract(c),a=1.-abs(2.*f-1.);float turn=w*(f-.5)*P+.137*floor(c);' +
    's+=a*textureGrad(G,vec2(ph/(2.*PI)-turn,y),gx,gy);}return s;}\n' +
    'void main(){vec2 s=(gl_FragCoord.xy-C)*unit;float cr=cos(roll),sr=sin(roll);s=vec2(cr*s.x-sr*s.y,sr*s.x+cr*s.y);' +
    'vec3 e1=vec3(0.,sin(inc),-cos(inc)),up=vec3(0.,cos(inc),sin(inc));' +
    'float l=length(s)+1e-5;vec2 n2=s/l;vec3 e2=vec3(n2.x,0.,0.)+up*n2.y;float sa=(l/D)/sqrt(1.+l*l/(D*D)),b=D*sa,v=row(b);' +
    'float p0=atan(e1.y,-e2.y);vec3 col=vec3(0.);float tr=1.;' +
    'for(int i=0;i<3;i++){float p=p0+PI*float(i);vec2 U=look(v,p/(3.*PI)*511.);float u=max(U.x,.012),r=1./u;' +
    'float c=cos(p),q=sin(p);vec3 er=c*e1+q*e2,ef=-q*e1+c*e2;vec2 X=er.xz*r,gx=dFdx(X),gy=dFdy(X);float r2=r*r;' +
    'vec2 a1=vec2((X.x*gx.y-X.y*gx.x)/(r2*2.*PI),dot(X,gx)/(r2*2.5123)),a2=vec2((X.x*gy.y-X.y*gy.x)/(r2*2.*PI),dot(X,gy)/(r2*2.5123));' +
    'vec4 g4=gas(clamp(r,3.,37.),atan(X.y,X.x),a1,a2);if(U.x<.027||U.x>.34)continue;' +
    'vec3 dir=normalize(-U.y*r2*er+r*ef);float vv=sqrt(.5/(r-1.));vec3 t=vec3(-er.z,0.,er.x)/length(er.xz);' +
    'float g=sqrt(1.-1.5/r)/(1.+vv*dot(t,dir));' +
    'float n=(.34*g4.x+.66*g4.y)*(.16+1.42*g4.z)*(.80+.36*g4.w),ed=smoothstep(14.,37.,r);n=mix(n,n*n*1.2,ed);' +
    'float I=pow(3./r,1.45)*smoothstep(2.955,3.66,r)*(1.-smoothstep(9.,37.,r))*(.10+1.45*n*sqrt(n))*pow(g,2.2)*4.4;' +
    'float h=pow(3./r,.62)*pow(g,.9)*(.86+.28*n),w=smoothstep(.62,1.26,h),k=smoothstep(.20,.62,h);' +
    'vec3 cc=vec3(.045+.06*k+.80*w,.13+.55*k+.27*w,.50+.42*k+.08*w)*(1.+.8*w);' +
    'float al=(1.-smoothstep(12.,37.,r))*smoothstep(3.,3.36,r)*(.72+.27*min(n,1.));' +
    'float thin=i==2?min(1.,1.2/(1.+length(vec2(length(gx),length(gy)))*.25))*mix(.2,1.,smoothstep(-.3,.2,n2.y)):1.;' +
    'col+=tr*I*cc*thin;tr*=1.-al*thin;}' +
    // 星：位置は重力レンズで曲げ、大きさは画面上でそろえる
    'float i0=texelFetch(T,ivec2(512,int(v)),0).x,i1=texelFetch(T,ivec2(512,min(int(v)+1,1023)),0).x,inf=min(i0,i1)<0.?-1.:mix(i0,i1,fract(v));{float psi=PI-inf;vec2 q=n2*tan(clamp(psi,-1.3,1.3))*40.;mat2 J=mat2(dFdx(q),dFdy(q));float dt=determinant(J);' +
    'if(inf>0.&&abs(dt)>1e-7){vec2 id=floor(q),f=fract(q);float k=hs(id+3.7);if(k<.42){vec2 c=.2+.6*vec2(hs(id+11.3),hs(id+27.1));vec2 d=inverse(J)*(f-c)/px;float m=pow(hs(id+51.9),5.);' +
    'col+=tr*smoothstep(5.,9.,b)*exp(-dot(d,d)/(.35+.55*m))*(.10+.95*m)*vec3(.80,.92,1.);}}}' +
    // ごく控えめな光のにじみ
    'float gl=exp(-abs(l-3.4)*.55)*.030+exp(-l*.16)*.016;col+=vec3(.10,.62,.85)*gl*smoothstep(3.1,4.2,l);' +
    'col=1.-exp(-max(col-.002,0.)*1.2);col=pow(col,vec3(1./1.6));col+=(hs(gl_FragCoord.xy*.37+.5)-.5)/255.;o=vec4(col,1.);}';

  function prog(fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (a) { var s = gl.createShader(a[0]); gl.shaderSource(s, a[1]); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    return p;
  }
  var main, loc;
  function init() {
    gl.bindVertexArray(gl.createVertexArray());
    var gw = 1024, gh = 2048, gas = gl.createTexture(), fb = gl.createFramebuffer(), pg = prog(FS_GAS);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gas);
    gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, gw, gh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gas, 0);
    gl.viewport(0, 0, gw, gh); gl.useProgram(pg); gl.uniform2f(gl.getUniformLocation(pg, 'S'), gw, gh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(pg);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, NP + 1, NA, 0, gl.RG, gl.FLOAT, table());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    main = prog(FS); gl.useProgram(main); loc = {};
    ['T', 'G', 'C', 'unit', 'time', 'inc', 'roll', 'px'].forEach(function (n) { loc[n] = gl.getUniformLocation(main, n); });
    gl.uniform1i(loc.T, 0); gl.uniform1i(loc.G, 1);
  }
  try { init(); } catch (e) { return; }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W = 0, H = 0, clock = 0, last = 0, raf = 0, visible = true, lost = false, mx = 0, my = 0, tx = 0, ty = 0;
  function size() {
    W = banner.clientWidth; H = banner.clientHeight;
    var k = Math.min(window.devicePixelRatio || 1, 2); k = Math.min(k, Math.sqrt(2.4e6 / Math.max(W * H, 1)));
    cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(H * k));
    draw();
  }
  function draw() {
    if (lost || !W) return;
    var k = cv.width / W, deg = Math.PI / 180;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(loc.C, cv.width / 2, cv.height * 0.575);
    gl.uniform1f(loc.unit, Math.max(17.5 / H, 21 / W) / k);
    gl.uniform1f(loc.px, Math.max(k, 1)); gl.uniform1f(loc.time, clock);
    gl.uniform1f(loc.inc, (6 + my * 1.6) * deg); gl.uniform1f(loc.roll, (-4 + mx * 1.4) * deg);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(t) {
    raf = 0; var dt = last ? Math.min((t - last) / 1000, 0.1) : 0; last = t; clock += dt;
    var e = 1 - Math.exp(-dt * 2.5); mx += (tx - mx) * e; my += (ty - my) * e;
    draw(); go();
  }
  function go() { if (!raf && visible && !lost && !reduce.matches && !document.hidden) raf = requestAnimationFrame(frame); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }

  size(); cv.style.opacity = '1';
  if (window.ResizeObserver) new ResizeObserver(size).observe(banner); else window.addEventListener('resize', size);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; visible ? go() : stop(); }).observe(banner);
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : go(); });
  if (reduce.addEventListener) reduce.addEventListener('change', function () { reduce.matches ? stop() : go(); });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; stop(); cv.style.opacity = '0'; });
  cv.addEventListener('webglcontextrestored', function () { try { init(); lost = false; size(); cv.style.opacity = '1'; go(); } catch (e) {} });
  banner.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var r = banner.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2; }, { passive: true });
  banner.addEventListener('pointerleave', function () { tx = ty = 0; });
  cv.nablaSeek = function (s) { stop(); clock = s; draw(); };   // 確認用
  go();
})();
