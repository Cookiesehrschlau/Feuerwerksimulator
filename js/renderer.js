'use strict';
// ---------- WebGL2 Renderer: Formen, Schatten, AO, Funkenstreifen, Bloom ----------
const MAXL = 32;
const QUALITY = {
  ultra: { shadow: 4096, tap: 24, vol: 1, ao: true, msaa: 4, dpr: 2, grass: 1 },
  hoch: { shadow: 2048, tap: 16, vol: 1, ao: true, msaa: 4, dpr: 1.5, grass: 1 },
  mittel: { shadow: 1024, tap: 8, vol: 1, ao: false, msaa: 2, dpr: 1, grass: 0.5 },
  niedrig: { shadow: 0, tap: 0, vol: 0, ao: false, msaa: 0, dpr: 0.75, grass: 0 }
};
const CULL = { p: null, f: null };
const R = (() => {
  let gl, canvas, progBox, progShadow, progSpark, progSmoke, progSky, progDown, progUp, progAO, progComp, triVAO;
  let fbo = null, shadow = null, W = 0, H = 0, key = '', hdr = false;
  const INST = 19;
  // Gruppen: 0 Quader, 1 Zylinder, 2 Kugel/Laub, 3 Kegel, 4 Glas, 5 Gras
  const groups = [];
  let sparkVAO, sparkBuf, smokeVAO, smokeBuf;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function prog(vs, fs) {
    const p = gl.createProgram();
    const head = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n';
    gl.attachShader(p, sh(gl.VERTEX_SHADER, head + vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, head + fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  const NOISE = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.0),f.x), f.y); }
float fbm(vec2 p){ return noise(p)*0.55+noise(p*2.3)*0.3+noise(p*5.1)*0.15; }`;

  const AIR = `
uniform int uNL, uVol; uniform vec4 uLP[${MAXL}]; uniform vec3 uLC[${MAXL}]; uniform float uScat;
vec3 inscatter(vec3 ro, vec3 rd, float dmax){
  vec3 sum = vec3(0.0);
  if(uVol==0) return sum;
  for(int i=0;i<uNL;i++){
    vec3 q = uLP[i].xyz - ro; float b = dot(q,rd); float h = sqrt(max(dot(q,q)-b*b, 0.0)+0.6);
    float a = (atan((dmax-b)/h)+atan(b/h))/h;
    float fall = 1.0/(1.0+h*h/(uLP[i].w*3.0+4.0));
    sum += uLC[i]*uLP[i].w*a*fall*fall;
  }
  return sum*uScat;
}`;
  const VSCOMMON = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN;
layout(location=2) in vec3 iP; layout(location=3) in vec4 iQ; layout(location=4) in vec3 iS;
layout(location=5) in vec4 iC; layout(location=6) in vec2 iM; layout(location=7) in vec3 iO;
uniform mat4 uVP; uniform float uT, uWind; uniform int uRound;
vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
vec3 worldPos(){
  vec3 w = rot(iQ, aPos*iS)+iP;
  if(int(iM.x+0.5)==10){ float k=(aPos.y+0.5); w.x+=sin(uT*1.7+iP.x*0.9+iP.z*0.6)*k*k*(0.02+uWind*0.02); w.z+=cos(uT*1.3+iP.x*0.4+iP.z)*k*k*0.02; }
  return w;
}`;
  const boxVS = VSCOMMON + `
out vec3 vW, vL, vNL, vH, vO; flat out vec4 vQ; out vec4 vC; flat out vec2 vM;
void main(){
  vec3 w = worldPos();
  vW=w; vL=aPos*iS; vH=iS*0.5; vO=iO; vQ=iQ; vC=iC; vM=iM;
  vNL = uRound==1 ? normalize(aN/max(iS,vec3(0.001))) : aN;
  gl_Position = uVP*vec4(w,1.0);
}`;
  const boxFS = `
in vec3 vW, vL, vNL, vH, vO; flat in vec4 vQ; in vec4 vC; flat in vec2 vM;
uniform vec3 uCam, uAmb, uSunDir, uSunCol, uFogCol, uZen; uniform float uFog, uWet, uTexel, uRefl; uniform int uRound, uShadowOn;
uniform mat4 uShadowM; uniform sampler2DShadow uSh;
uniform int uTap;
out vec4 o;
${NOISE}
${AIR}
vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
void main(){
  int pat = int(vM.x+0.5);
  vec3 nl = normalize(vNL);
  // Texturkoordinaten: am Teil "festgeklebt", über Nachbarteile hinweg nahtlos
  vec3 tc = vL + vO;
  vec3 an = abs(nl);
  vec2 uv = an.x>0.6 ? tc.zy : an.y>0.6 ? tc.xz : tc.xy;
  // Abgerundete Kanten
  if(uRound==0){
    float bw = pat==1?0.025 : pat==2?0.02 : pat==3?0.012 : (pat==4||pat==11)?0.004 : pat==6?0.0 : 0.018;
    if(pat==5||pat==7||pat==12) bw=0.0;
    if(bw>0.0){ vec3 d = clamp((abs(vL)-(vH-bw))/bw, 0.0, 1.0); nl = normalize(nl + sign(vL)*d*d*(1.0-an)*0.9); }
  }
  vec3 n = normalize(rot(vQ, nl));
  vec3 base = vC.rgb; float gloss=0.06, spow=16.0, refl=0.0; float grain = fbm(uv*9.0);
  if(pat==1){ // Ziegel mit Fugen
    vec2 b = vec2(uv.x/0.3, uv.y/0.11); b.x += 0.5*mod(floor(b.y),2.0); vec2 f=fract(b);
    float fw = max(fwidth(b.y),0.02);
    float m = 1.0 - smoothstep(0.03,0.03+fw*0.4,f.x)*smoothstep(0.09,0.09+fw,f.y);
    float id = hash(floor(b));
    base *= 0.72+0.5*id + (grain-0.5)*0.35;
    base.r *= 0.96+0.1*hash(floor(b)+7.0);
    base = mix(base, vec3(0.66,0.62,0.55)*(0.85+0.3*grain), m*0.85);
    n = normalize(n + rot(vQ, vec3(0,1,0))*(f.y<0.2?0.25:f.y>0.9?-0.25:0.0)*(1.0-m));
  } else if(pat==2){ // Dachziegel, gewölbt
    vec2 b = vec2(vL.x/0.18, vL.z/0.2) + vO.xz*5.0; float cx = fract(b.x)-0.5;
    base *= 0.75+0.3*fract(b.y) + 0.12*cos(cx*3.14159) - 0.18*step(0.44,abs(cx));
    base *= 0.85+0.3*hash(floor(b)); base = mix(base, vec3(0.2,0.27,0.14), smoothstep(0.66,0.9,fbm(vO.xz*1.7+uv))*0.45);
    n = normalize(n + rot(vQ, vec3(1,0,0))*cx*0.9); gloss=0.18; spow=24.0;
  } else if(pat==3){ // Holz
    float g = noise(vec2(uv.x*2.5, uv.y*38.0)+vO.xy*3.0);
    base *= 0.74+0.36*g + 0.14*noise(vec2(uv.x*11.0,uv.y*120.0));
    gloss=0.12; spow=20.0;
  } else if(pat==4){ // Putz: fein körnig, große Flecken, Schmutz unten
    base *= 0.9+0.14*grain+0.1*fbm(uv*1.3);
    base *= 1.0-0.22*(1.0-smoothstep(0.05,0.8,vW.y))*fbm(uv*4.0);
    n = normalize(n + (vec3(noise(uv*55.0), noise(uv*55.0+9.0), noise(uv*55.0+23.0))-0.5)*0.16);
  } else if(pat==11){ // Naturstein-Quader
    vec2 b = vec2(uv.x/0.46, uv.y/0.34); b.x += 0.5*mod(floor(b.y),2.0); vec2 f=fract(b);
    float m = 1.0 - smoothstep(0.02,0.05,f.x)*smoothstep(0.03,0.08,f.y);
    base *= 0.78+0.3*hash(floor(b)) + (fbm(uv*7.0)-0.5)*0.5;
    base *= 1.0-m*0.4;
  } else if(pat==5){ // Asphalt
    base *= 0.78+0.3*noise(vW.xz*14.0)+0.2*fbm(vW.xz*0.45)-0.08;
    base *= 1.0 - 0.12*smoothstep(0.62,0.8,fbm(vW.xz*0.7+3.0)); // Flickstellen
    gloss=0.1;
  } else if(pat==6){ // Kopfsteinpflaster
    vec2 b=vW.xz/0.42; b.x+=0.5*mod(floor(b.y),2.0); vec2 f=fract(b)-0.5;
    float e = smoothstep(0.34,0.5,max(abs(f.x),abs(f.y)));
    base *= (0.74+0.42*hash(floor(b)) + 0.2*noise(vW.xz*11.0)-0.1) * (1.0-0.45*e);
    n = normalize(n + vec3(f.x,0.0,f.y)*e*1.4); gloss=0.14; spow=22.0;
  } else if(pat==7){ // Wiese / Laub
    float a = fbm(vW.xz*5.0+vW.y*4.0), big = fbm(vW.xz*0.22);
    base *= 0.6+0.75*a; base = mix(base, base*vec3(1.35,1.1,0.55), smoothstep(0.5,0.8,big)*0.55);
    if(uRound==1){ n = normalize(n + (vec3(noise(vW.xy*13.0), noise(vW.yz*13.0), noise(vW.zx*13.0))-0.5)*1.8); base*=0.7+0.6*noise(vW.xz*17.0+vW.y*11.0); }
  } else if(pat==8){ // Metall mit Rillen
    float r = fract(uv.x*5.0)-0.5; n = normalize(n + rot(vQ, vec3(1,0,0))*r*0.35*an.z);
    base *= 0.9+0.12*grain; base = mix(base, vec3(0.3,0.16,0.08), smoothstep(0.72,0.9,fbm(uv*2.6))*0.35);
    gloss=0.55; spow=40.0; refl=0.22;
  } else if(pat==9){ gloss=1.2; spow=90.0; refl=0.5; }
  else if(pat==10||pat==12){ base *= 0.65+0.6*smoothstep(-0.5,0.5,vL.y/(vH.y*2.0+0.001)); gloss=0.0; }
  else { base *= 0.96+0.08*grain; gloss=0.4; spow=45.0; refl=0.1; }

  vec3 Vd = normalize(uCam - vW);
  float sun = max(dot(n,uSunDir),0.0), vis = 1.0;
  if(uShadowOn==1 && sun>0.0){
    vec4 s = uShadowM*vec4(vW + n*0.045,1.0); vec3 p = s.xyz*0.5+0.5;
    if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0&&p.z<1.0){
      float a=0.0, w0=hash(gl_FragCoord.xy)*6.283;
      for(int i=0;i<uTap;i++){ float r=sqrt((float(i)+0.5)/float(uTap)), an=float(i)*2.39996+w0;
        a+=texture(uSh, vec3(p.xy+vec2(cos(an),sin(an))*r*uTexel*2.8, p.z-0.0014)); }
      vis = a/float(max(uTap,1));
      float edge = max(abs(p.x-0.5),abs(p.y-0.5)); vis = mix(vis,1.0,smoothstep(0.42,0.5,edge));
    }
  }
  float up = n.y*0.5+0.5;
  vec3 amb = uAmb*mix(vec3(0.62,0.52,0.45), vec3(1.0,1.08,1.22), up);
  if(uRound==0 && pat!=5&&pat!=6&&pat!=7) amb *= 0.72+0.28*smoothstep(0.0,0.9,vW.y);
  if(pat==14){ float nz = sin(vW.x*0.19+sin(vW.z*0.11)*2.0)*sin(vW.z*0.23)+0.5*sin(vW.x*0.7+vW.y*0.9)*sin(vW.z*0.8);
    vec3 wald = vec3(0.10,0.19,0.09), fels = mix(vec3(0.30,0.27,0.24), vec3(0.45,0.43,0.41), 0.5+0.5*sin(vW.y*0.7+nz*3.0));
    base = mix(wald, fels, smoothstep(14.0, 26.0, vW.y + nz*7.0 + (1.0-n.y)*9.0));
    base = mix(base, vec3(0.92,0.94,0.98), smoothstep(44.0, 52.0, vW.y + nz*8.0) * smoothstep(0.12, 0.45, n.y + nz*0.12));
    base *= 0.9 + 0.2*fract(sin(dot(floor(vW*1.3), vec3(12.9,78.2,37.7)))*43758.5); }
  float nah = 1.0-smoothstep(12.0,40.0,length(uCam-vW));
  vec3 g3 = floor(vW*26.0+0.5*n); base *= 1.0 + (fract(sin(dot(g3,vec3(12.9,78.2,37.7)))*43758.5)-0.5)*0.16*nah;
  vec3 col = base*(amb + uSunCol*sun*vis);
  if(pat!=7) col += base*(uZen*0.8+uSunCol*0.15*vis)*pow(1.0-clamp(dot(n,Vd),0.0,1.0),3.0);
  col += base*uSunCol*vec3(0.12,0.08,0.04)*max(-n.y,0.0);
  float rough = clamp(sqrt(2.0/(spow+2.0)), 0.08, 1.0), a2 = rough*rough*rough*rough;
  vec3 hs = normalize(uSunDir+Vd); float nh = max(dot(n,hs),0.0), dd = nh*nh*(a2-1.0)+1.0;
  float fs = 0.04+0.96*pow(1.0-max(dot(Vd,hs),0.0),5.0);
  vec3 spec = uSunCol*sun*vis*min(a2/(3.14159*dd*dd),24.0)*(0.25+fs)*gloss*0.9;
  float wet = uWet*(n.y>0.7?1.0:0.35);
  if(wet>0.0){ col*=1.0-0.25*wet; }
  for(int i=0;i<uNL;i++){
    vec3 L = uLP[i].xyz - vW; float d2 = dot(L,L); vec3 l = L*inversesqrt(d2+1e-4);
    float att = uLP[i].w / (1.0 + d2*0.6);
    att *= clamp(1.0 - d2/(uLP[i].w*40.0+60.0), 0.0, 1.0);
    float nd = max(dot(n,l),0.0)*0.92+0.08;
    col += base*uLC[i]*att*nd;
    vec3 h = normalize(l+Vd);
    spec += uLC[i]*att*pow(max(dot(n,h),0.0), mix(spow,70.0,wet))*(gloss+wet*1.3)*0.7;
  }
  col += spec;
  vec3 r = reflect(-Vd,n);
  float fr = 0.12+0.88*pow(1.0-max(dot(n,Vd),0.0),4.0);
  vec3 sky = mix(uFogCol,uZen,clamp(r.y,0.0,1.0));
  sky += uSunCol*pow(max(dot(r,uSunDir),0.0),180.0)*2.0*vis + uFogCol*0.6*exp(-abs(r.y)*14.0);
  col = mix(col, sky, clamp((refl*fr*1.6 + wet*fr*0.6)*uRefl, 0.0, 0.9));
  float alpha = vC.a;
  if(pat==9){ col = col + sky*0.12; alpha = clamp(vC.a + fr*0.35, 0.0, 1.0); }
  if(pat==9 && vM.y>0.0){ // erleuchtetes Fenster mit Vorhängen
    float c = 0.75+0.25*sin(uv.x*38.0); float side = smoothstep(0.12,0.34,abs(fract(uv.x*1.1)-0.5));
    base = mix(base, base*vec3(1.0,0.55,0.4)*c, side); alpha=max(alpha,0.75); }
  col += base*vM.y;
  float dist = length(uCam-vW);
  float f = 1.0 - exp(-dist*uFog*(pat==14 ? 0.3 : 1.0));
  float tief = 1.0+1.4*exp(-max(vW.y,0.0)*0.45); // Bodennebel
  f = 1.0 - exp(-dist*uFog*(pat==14 ? 0.3 : tief*0.75));
  vec3 rd = (vW-uCam)/max(dist,0.001);
  vec3 fc = uFogCol + uSunCol*pow(max(dot(rd,uSunDir),0.0),8.0)*0.35;
  col = mix(col, fc, f);
  col += inscatter(uCam, rd, dist);
  o = vec4(col, alpha);
}`;
  const shadowVS = VSCOMMON + `void main(){ gl_Position = uVP*vec4(worldPos(),1.0); }`;
  const shadowFS = `void main(){}`;

  // Funken als Streifen entlang ihrer Flugrichtung
  const sparkVS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aS; layout(location=3) in vec3 aV;
uniform mat4 uVP; uniform vec2 uRes; uniform float uScale;
out vec4 vC; out vec2 vQ; out float vLen;
void main(){
  vec2 c = vec2((gl_VertexID&1)*2-1, (gl_VertexID>>1)*2-1);
  vec4 a = uVP*vec4(aP,1.0), b = uVP*vec4(aP - aV*0.028,1.0);
  if(a.w<0.1){ gl_Position=vec4(2,2,2,1); return; }
  if(b.w<0.1) b=a;
  vec2 sa = a.xy/a.w*uRes*0.5, sb = b.xy/b.w*uRes*0.5;
  float rad = aS*uScale/a.w*0.5; float al = aC.a;
  if(rad<1.1){ al*=max(rad/1.1,0.4); rad=1.1; } rad=min(rad,uRes.y*0.45);
  vec2 d = sa-sb; float len = min(length(d), 140.0); d = len>0.5 ? normalize(d) : vec2(1,0);
  vec2 p = sa + d*(c.x>0.0 ? rad : -len-rad) + vec2(-d.y,d.x)*c.y*rad;
  gl_Position = vec4(p/(uRes*0.5)*a.w, a.z, a.w);
  vLen = len/rad; vQ = vec2(c.x>0.0 ? 1.0 : -vLen-1.0, c.y); vC = vec4(aC.rgb, al);
}`;
  const sparkFS = `
in vec4 vC; in vec2 vQ; in float vLen; out vec4 o;
void main(){
  float dx = vQ.x>0.0 ? vQ.x : (vQ.x<-vLen ? -vLen-vQ.x : 0.0);
  float r2 = dx*dx+vQ.y*vQ.y; if(r2>1.0) discard;
  float tail = vQ.x<0.0 ? 1.0-0.75*clamp(-vQ.x/max(vLen,0.001),0.0,1.0) : 1.0;
  float core = exp(-r2*14.0), halo = exp(-r2*2.8)*0.22*(1.0-r2);
  vec3 c = vC.rgb*(core+halo) + vec3(core*core*0.6)*min(max(vC.r,max(vC.g,vC.b)),2.0);
  o = vec4(c*vC.a*tail, 0.0);
}`;
  const smokeVS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aS; layout(location=3) in vec3 aV;
uniform mat4 uVP; uniform float uScale, uMax; out vec4 vC; out float vSeed;
void main(){ gl_Position=uVP*vec4(aP,1.0); gl_PointSize=min(aS*uScale*1.25/max(gl_Position.w,0.1),uMax); vC=aC; vSeed=aV.x; }`;
  const smokeFS = `
in vec4 vC; in float vSeed; out vec4 o;
${NOISE}
void main(){ vec2 p=gl_PointCoord*2.0-1.0; float r=length(p);
  float n = fbm(p*2.2+vSeed*17.0);
  float a = smoothstep(1.0,0.15,r+(n-0.5)*0.85)*vC.a*(0.55+0.9*n);
  a = clamp(a,0.0,1.0);
  o=vec4(vC.rgb*(0.8+0.35*n-0.2*p.y)*a, a); }`;

  const triVS = `out vec2 vUV; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUV=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;
  const skyFS = `
in vec2 vUV; uniform vec3 uF,uRt,uUp,uZen,uHor,uSunDir; uniform float uNight,uCloud,uT,uFlash; uniform vec3 uFlashCol, uCam; out vec4 o;
${NOISE}
${AIR}
void main(){
  vec2 p = vUV*2.0-1.0; vec3 d = normalize(uF + uRt*p.x + uUp*p.y);
  float h = max(d.y,0.0);
  vec3 c = mix(uHor,uZen,pow(h,0.45));
  float m = dot(d,uSunDir);
  c += uHor*pow(max(m,0.0),6.0)*0.35*(1.0-uCloud);
  // Sterne und Milchstraße
  vec2 sp = vec2(atan(d.z,d.x)*180.0, d.y*190.0);
  vec2 cell=floor(sp), f=fract(sp)-0.5; float s=hash(cell);
  float star = step(0.989,s)*smoothstep(0.35,0.0,length(f))*(0.4+hash(cell+3.0)*1.8)*(0.75+0.25*sin(uT*3.0+s*900.0));
  float band = exp(-pow(dot(d,normalize(vec3(0.5,0.6,0.62)))*4.0,2.0));
  float vis = uNight*(1.0-uCloud)*smoothstep(0.02,0.25,d.y);
  c += vec3(0.9,0.95,1.0)*star*vis;
  c += vec3(0.02,0.025,0.045)*band*vis*(0.4+1.2*fbm(sp*0.05));
  // Mond bzw. Sonne
  float disc = smoothstep(0.99935,0.99952,m);
  vec3 moon = vec3(1.25,1.28,1.4)*(0.65+0.45*fbm(d.xy*140.0));
  c = mix(c, mix(vec3(6.0,4.6,2.8),moon,uNight), disc*(1.0-uCloud));
  c += (1.0-uCloud)*pow(max(m,0.0),350.0)*mix(vec3(0.5,0.35,0.15),vec3(0.07,0.09,0.14),uNight);
  // Wolken
  if(d.y>0.0){ vec2 cp = d.xz/(d.y+0.14)*1.4 + uT*0.008;
    float n = fbm(cp)*0.7+fbm(cp*3.1)*0.3;
    float cl = smoothstep(0.56-uCloud*0.42, 0.9-uCloud*0.3, n)*smoothstep(0.0,0.12,d.y);
    vec3 cc = uHor*(0.85+0.5*fbm(cp*2.0+5.0))+0.015 + uHor*pow(max(m,0.0),8.0)*0.6;
    c = mix(c, cc, cl*(0.35+uCloud*0.55)); c += uFlashCol*uFlash*cl*0.35; }
  // Hügelketten am Horizont mit fernen Lichtern
  float az = atan(d.z,d.x);
  for(int i=0;i<2;i++){
    float fi=float(i);
    float hh = (i==0?0.085:0.042)*fbm(vec2(az*(3.0+fi*4.0)+fi*9.0, 1.0+fi)) + (i==0?0.012:0.004);
    if(d.y<hh){ vec3 hc = mix(uHor, uZen*0.25+uHor*0.12, 0.45+fi*0.3);
      vec2 w = vec2(az*260.0, d.y*420.0); vec2 wc=floor(w);
      float lit = step(0.985,hash(wc+fi*31.0))*smoothstep(0.4,0.1,length(fract(w)-0.5))*step(d.y,hh-0.008)*step(0.0,d.y);
      c = hc + vec3(1.0,0.7,0.35)*lit*uNight*(0.5+fi); }
  }
  c += uFlashCol*uFlash*0.05;
  c += inscatter(uCam, d, 220.0);
  o = vec4(c,1.0);
}`;
  const downFS = `
in vec2 vUV; uniform sampler2D uT; uniform vec2 uD; uniform int uFirst; uniform float uTh; out vec4 o;
vec3 g(float x, float y){ return min(texture(uT,vUV+vec2(x,y)*uD).rgb, vec3(24.0)); }
float kw(vec3 c){ return 1.0/(1.0+dot(c,vec3(0.2126,0.7152,0.0722))); }
void main(){
  vec3 a=g(-2.,2.), b=g(0.,2.), c=g(2.,2.), d=g(-2.,0.), e=g(0.,0.), f=g(2.,0.), h=g(-2.,-2.), i=g(0.,-2.), k=g(2.,-2.);
  vec3 j=g(-1.,1.), l=g(1.,1.), m=g(-1.,-1.), n=g(1.,-1.);
  vec3 g0=(j+l+m+n)*0.25, g1=(a+b+d+e)*0.25, g2=(b+c+e+f)*0.25, g3=(d+e+h+i)*0.25, g4=(e+f+i+k)*0.25;
  vec3 r;
  if(uFirst==1){ // Karis-Mittel gegen Flimmern, weiche Schwelle
    float w0=0.5*kw(g0), w1=0.125*kw(g1), w2=0.125*kw(g2), w3=0.125*kw(g3), w4=0.125*kw(g4);
    r=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
    float lu=max(r.r,max(r.g,r.b)); r*=smoothstep(uTh,uTh+1.1,lu);
  } else r=g0*0.5+(g1+g2+g3+g4)*0.125;
  o=vec4(r,1.0);
}`;
  const upFS = `
in vec2 vUV; uniform sampler2D uT; uniform vec2 uD; out vec4 o;
void main(){
  vec3 r = texture(uT,vUV).rgb*4.0;
  r += (texture(uT,vUV+vec2(uD.x,0)).rgb+texture(uT,vUV-vec2(uD.x,0)).rgb+texture(uT,vUV+vec2(0,uD.y)).rgb+texture(uT,vUV-vec2(0,uD.y)).rgb)*2.0;
  r += texture(uT,vUV+uD).rgb+texture(uT,vUV-uD).rgb+texture(uT,vUV+vec2(uD.x,-uD.y)).rgb+texture(uT,vUV+vec2(-uD.x,uD.y)).rgb;
  o = vec4(r/16.0*0.85, 1.0);
}`;
  const aoFS = `
in vec2 vUV; uniform sampler2D uD; uniform vec2 uHalf; out vec4 o;
const float N=0.08, F=600.0;
vec3 pos(vec2 uv){ float z = 2.0*F*N/(F+N-(texture(uD,uv).r*2.0-1.0)*(F-N)); return vec3((uv*2.0-1.0)*uHalf*z, -z); }
void main(){
  vec3 p = pos(vUV); float z=-p.z;
  if(z>70.0){ o=vec4(1); return; }
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  float a = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;
  vec2 rad = vec2(0.55)/(uHalf*z)*0.5; rad = min(rad, vec2(0.12));
  float occ=0.0;
  for(int i=0;i<20;i++){
    float t=(float(i)+0.5)/20.0, an=a+float(i)*2.4;
    vec3 q = pos(vUV+vec2(cos(an),sin(an))*rad*t);
    vec3 v = q-p; float l=length(v);
    occ += max(dot(n,v/max(l,0.001))-0.12,0.0) * smoothstep(1.1,0.2,l);
  }
  float ao = clamp(1.0-occ/20.0*2.1, 0.25, 1.0);
  o = vec4(vec3(mix(ao,1.0,smoothstep(40.0,70.0,z))),1.0);
}`;
  const compFS = `
in vec2 vUV; uniform sampler2D uS,uB0,uAO; uniform float uK, uSat, uCon, uExpo, uNight; uniform int uUseAO; out vec4 o;
void main(){
  vec3 c = texture(uS,vUV).rgb;
  if(uUseAO==1){ vec2 px = 1.0/vec2(textureSize(uAO,0)); float a=0.0;
    for(int x=-1;x<=2;x++) for(int y=-1;y<=2;y++) a+=texture(uAO, vUV+(vec2(x,y)-0.5)*px).r;
    a/=16.0; float l=max(c.r,max(c.g,c.b)); c *= mix(a,1.0,smoothstep(0.7,1.6,l)); }
  vec2 sp = 1.0/vec2(textureSize(uS,0));
  vec3 nb = (texture(uS,vUV+vec2(sp.x,0)).rgb+texture(uS,vUV-vec2(sp.x,0)).rgb+texture(uS,vUV+vec2(0,sp.y)).rgb+texture(uS,vUV-vec2(0,sp.y)).rgb)*0.25;
  c += clamp(c-nb, -0.08, 0.08)*0.6; c = max(c, 0.0);
  vec2 q = vUV-0.5;
  c += texture(uB0,vUV).rgb*uK*mix(0.2,0.38,uNight);
  c *= uExpo*mix(0.66, 1.0, uNight); // Tag nicht mehr überstrahlt
  // ACES-Filmkurve, Farbton der hellen Funken bleibt erhalten
  float pk = max(c.r,max(c.g,c.b));
  vec3 kanal = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  float tp = (pk*(2.51*pk+0.03))/(pk*(2.43*pk+0.59)+0.14);
  c = mix(kanal, c*(tp/max(pk,1e-4)), 0.35);
  float lum = dot(c,vec3(0.299,0.587,0.114)); c = max(mix(vec3(lum),c,uSat), 0.0);
  c = mix(c, c*c*(3.0-2.0*c), uCon + (1.0-uNight)*0.14);
  c *= mix(mix(vec3(0.95,0.98,1.04), vec3(0.88,0.97,1.14), uNight), vec3(1.05,1.01,0.95), smoothstep(0.08,0.7,lum));
  c *= 1.0-dot(q,q)*0.55;
  c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  o = vec4(pow(clamp(c,0.0,1.0), vec3(0.93)),1.0);
}`;

  // ---- Geometrie ----
  function cubeMesh() {
    const v = [];
    for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const a = n[0] ? [0, 1, 0] : n[1] ? [0, 0, 1] : [1, 0, 0];
      const b = V.cross(n, a);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) v.push(...[0, 1, 2].map(i => (n[i] + a[i] * s + b[i] * t) * 0.5), ...n);
    }
    return v;
  }
  function cylMesh(seg, topR) { // topR 0 = Kegel
    const v = [], ring = (i, y, r) => { const a = i / seg * TAU; return [Math.cos(a) * r, y, -Math.sin(a) * r]; };
    for (let i = 0; i < seg; i++) {
      const nr = k => { const a = k / seg * TAU; return V.norm([Math.cos(a), (0.5 - topR), -Math.sin(a)]); };
      const b0 = ring(i, -0.5, 0.5), b1 = ring(i + 1, -0.5, 0.5), t0 = ring(i, 0.5, topR), t1 = ring(i + 1, 0.5, topR);
      v.push(...b0, ...nr(i), ...b1, ...nr(i + 1), ...t1, ...nr(i + 1), ...b0, ...nr(i), ...t1, ...nr(i + 1), ...t0, ...nr(i));
      v.push(0, -0.5, 0, 0, -1, 0, ...b1, 0, -1, 0, ...b0, 0, -1, 0);
      if (topR) v.push(0, 0.5, 0, 0, 1, 0, ...t0, 0, 1, 0, ...t1, 0, 1, 0);
    }
    return v;
  }
  function sphereMesh() { // leicht knubbelig, damit Laub natürlich wirkt
    const t = (1 + Math.sqrt(5)) / 2;
    const P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(f => f.map(i => P[i]));
    F = F.flatMap(([a, b, c]) => { const ab = V.norm(V.add(a, b)), bc = V.norm(V.add(b, c)), ca = V.norm(V.add(c, a)); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
    const v = [];
    for (const f of F) for (const p of f) { const k = 0.5 * (1 + 0.13 * Math.sin(p[0] * 11 + p[1] * 7) * Math.cos(p[2] * 9 + p[0] * 5)); v.push(p[0] * k, p[1] * k, p[2] * k, ...p); }
    return v;
  }
  function mesh(tris) { const v = []; for (const t of tris) { const n = V.norm(V.cross(V.sub(t[1], t[0]), V.sub(t[2], t[0]))); for (const p of t) v.push(...p, ...n); } return v; }
  function rockMesh() { const S = 64, H = 22, P = (i, j) => { const t = i / H, a = j % S / S * 6.2832;
      const ridge = 1 + 0.24 * Math.abs(Math.sin(a * 3 + Math.sin(t * 5))) + 0.14 * Math.sin(a * 9 + t * 13) + 0.07 * Math.sin(a * 23 - t * 31), r = 0.5 * Math.pow(1 - t, 1.25) * ridge;
      return [Math.cos(a) * r, t - 0.5 + (i && i < H ? 0.022 * Math.sin(a * 7 + t * 19) : 0), Math.sin(a) * r]; };
    const T = []; for (let i = 0; i < H; i++) for (let j = 0; j < S; j++) { T.push([P(i, j), P(i + 1, j), P(i, j + 1)]); if (i < H - 1) T.push([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]); } return mesh(T); }
  function roundMesh() { const N = 6, r = 0.2, v = [];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + (s > 0 ? 1 : 2)) % 3, w = (ax + (s > 0 ? 2 : 1)) % 3;
      const P = (i, j) => { const p = [0, 0, 0]; p[ax] = s * 0.5; p[u] = i / N - 0.5; p[w] = j / N - 0.5; const c = p.map(x => Math.max(r - 0.5, Math.min(0.5 - r, x))), n = V.norm(V.sub(p, c)); return [...V.add(c, V.mul(n, r)), ...n]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const q of [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i, j + 1)]) v.push(...q); }
    return v; }
  function makeGroup(mesh, max, round, shadowCast) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    let off = 0;
    [[2, 3], [3, 4], [4, 3], [5, 4], [6, 2], [7, 3]].forEach(([loc, size]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, INST * 4, off); gl.vertexAttribDivisor(loc, 1); off += size * 4; });
    return { vao, ib, verts: mesh.length / 6, data: new Float32Array(max * INST), n: 0, round, shadowCast };
  }
  function particleVAO(instanced) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [[0, 3, 0], [1, 4, 12], [2, 1, 28], [3, 3, 32]].forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 44, off); if (instanced) gl.vertexAttribDivisor(loc, 1); });
    return [vao, buf];
  }

  let maxPt = 64, maxSamples = 0;
  function init(cv) {
    canvas = cv;
    gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 wird von diesem Browser nicht unterstützt.');
    hdr = !!gl.getExtension('EXT_color_buffer_float');
    maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    maxSamples = gl.getParameter(gl.MAX_SAMPLES);
    progBox = prog(boxVS, boxFS); progShadow = prog(shadowVS, shadowFS); progSpark = prog(sparkVS, sparkFS); progSmoke = prog(smokeVS, smokeFS);
    progSky = prog(triVS, skyFS); progDown = prog(triVS, downFS); progUp = prog(triVS, upFS); progAO = prog(triVS, aoFS); progComp = prog(triVS, compFS);
    const cube = cubeMesh();
    groups.push(makeGroup(cube, 30000, 0, true), makeGroup(cylMesh(14, 0.5), 12000, 1, true), makeGroup(sphereMesh(), 14000, 1, true),
      makeGroup(cylMesh(14, 0), 4000, 1, true), makeGroup(cube, 4000, 0, false), makeGroup(cylMesh(4, 0), 9000, 1, false), makeGroup(rockMesh(), 200, 1, false), makeGroup(roundMesh(), 12000, 0, true));
    [sparkVAO, sparkBuf] = particleVAO(true);
    [smokeVAO, smokeBuf] = particleVAO(false);
    triVAO = gl.createVertexArray();
    gl.bindVertexArray(null);
  }

  function tex(w, h, internal, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  function target(w, h, depth) {
    const t = tex(w, h, hdr ? gl.RGBA16F : gl.RGBA8, gl.LINEAR);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let d = null;
    if (depth) { d = tex(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); }
    return { f, t, d, w, h };
  }
  function multisample(w, h, n) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const rb = [hdr ? gl.RGBA16F : gl.RGBA8, gl.DEPTH_COMPONENT24].map((fmt, i) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); return r; });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { rb.forEach(r => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(f); return null; }
    return { f, rb };
  }
  function resize() {
    const q = QUALITY[SET.gfx] || QUALITY.hoch;
    const ratio = SET.gfx === 'ultra' ? Math.max(window.devicePixelRatio || 1, 1.35) : window.devicePixelRatio || 1; // Ultra: Überabtastung
    const dpr = Math.min(ratio, q.dpr, Math.sqrt(3.7e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight))) * SET.scale;
    const w = Math.max(2, Math.floor(canvas.clientWidth * dpr)), h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    const k = w + 'x' + h + SET.gfx;
    if (k === key) return q;
    key = k; W = w; H = h; canvas.width = w; canvas.height = h;
    if (fbo) {
      for (const t of [fbo.scene, fbo.ao, ...fbo.a]) { gl.deleteFramebuffer(t.f); gl.deleteTexture(t.t); if (t.d) gl.deleteTexture(t.d); }
      if (fbo.ms) { gl.deleteFramebuffer(fbo.ms.f); fbo.ms.rb.forEach(r => gl.deleteRenderbuffer(r)); }
    }
    fbo = { scene: target(w, h, true), ao: target(Math.max(1, w >> 1), Math.max(1, h >> 1)), a: [], ms: q.msaa && maxSamples >= 2 ? multisample(w, h, Math.min(q.msaa, maxSamples)) : null };
    for (let i = 0; i < 6; i++) { const s = 2 << i; fbo.a.push(target(Math.max(1, w / s | 0), Math.max(1, h / s | 0))); }
    if (shadow && shadow.size !== q.shadow) { gl.deleteFramebuffer(shadow.f); gl.deleteTexture(shadow.t); shadow = null; }
    if (!shadow) {
      const size = q.shadow || 1;
      const t = tex(size, size, gl.DEPTH_COMPONENT24, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      shadow = { f, t, size: q.shadow };
    }
    return q;
  }

  function begin() { for (const g of groups) g.n = 0; }
  // shape: 0 Quader, 1 Zylinder, 2 Kugel, 3 Kegel, 5 Gras
  function box(p, q, sx, sy, sz, col, alpha, pat, emis, shape = 0, uvo = p) {
    if (CULL.f && sx < 8 && sy < 8 && sz < 8) {
      const dx = p[0] - CULL.p[0], dy = p[1] - CULL.p[1], dz = p[2] - CULL.p[2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 625) { // Nahbereich bleibt komplett (Schatten)
        const t = dx * CULL.f[0] + dy * CULL.f[1] + dz * CULL.f[2], m = sx + sy + sz, lim = Math.max(t, 0) * 2.2 + 6 + m;
        if (d2 > SET.sicht * SET.sicht && m < 4) return;
        if (t < -m - 6 || d2 - t * t > lim * lim) return;
        if ((m < .6 && d2 > 2500) || (m < 1.1 && d2 > 4900)) return; // kleiner als ein paar Pixel
      }
    }
    const g = groups[alpha < 1 ? 4 : shape];
    let o = g.n * INST; const a = g.data;
    if (o >= a.length) return;
    a[o++] = p[0]; a[o++] = p[1]; a[o++] = p[2];
    a[o++] = q[0]; a[o++] = q[1]; a[o++] = q[2]; a[o++] = q[3];
    a[o++] = sx; a[o++] = sy; a[o++] = sz;
    a[o++] = col[0]; a[o++] = col[1]; a[o++] = col[2]; a[o++] = alpha;
    a[o++] = pat; a[o++] = emis;
    a[o++] = uvo[0]; a[o++] = uvo[1]; a[o] = uvo[2];
    g.n++;
  }

  function shadowMatrix(cam, yaw, L) {
    const S = 34, D = 70;
    const center = [cam[0] - Math.sin(yaw) * 16, 0, cam[2] - Math.cos(yaw) * 16];
    const r = V.norm(V.cross([0, 1, 0], L)), u = V.cross(L, r);
    const texel = 2 * S / shadow.size;
    const cx = Math.round(V.dot(r, center) / texel) * texel, cy = Math.round(V.dot(u, center) / texel) * texel, cz = V.dot(L, center);
    return new Float32Array([r[0] / S, u[0] / S, -L[0] / D, 0, r[1] / S, u[1] / S, -L[1] / D, 0, r[2] / S, u[2] / S, -L[2] / D, 0, -cx / S, -cy / S, cz / D, 1]);
  }
  function drawGroup(g, u) {
    if (!g.n) return;
    if (u.uRound) gl.uniform1i(u.uRound, g.round);
    gl.bindVertexArray(g.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, g.verts, g.n);
  }

  function draw(scene) {
    const q = resize();
    const { cam, yaw, pitch, env, lights, pts, smoke, time, fov } = scene;
    const proj = M4.persp(fov, W / H, 0.08, 600), view = M4.view(cam, yaw, pitch), vp = M4.mul(proj, view);
    for (const g of groups) if (g.n) { gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferData(gl.ARRAY_BUFFER, g.data.subarray(0, g.n * INST), gl.DYNAMIC_DRAW); }
    // 1) Schattenkarte
    let sm = null;
    if (q.shadow) {
      sm = shadowMatrix(cam, yaw, env.sunDir);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.f); gl.viewport(0, 0, shadow.size, shadow.size);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      gl.useProgram(progShadow.p); gl.uniformMatrix4fv(progShadow.u.uVP, false, sm);
      gl.uniform1f(progShadow.u.uT, time); gl.uniform1f(progShadow.u.uWind, SET.wind);
      for (const g of groups) if (g.shadowCast) drawGroup(g, progShadow.u);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2) Szene
    const sceneFB = fbo.ms ? fbo.ms.f : fbo.scene.f;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFB); gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false);
    const t = Math.tan(fov / 2);
    const f = lookDir(yaw, pitch);
    const rt = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = V.cross(rt, f);
    const nl = Math.min(lights.length, MAXL), lp = new Float32Array(MAXL * 4), lc = new Float32Array(MAXL * 3);
    for (let i = 0; i < nl; i++) { const l = lights[i]; lp.set([l.p[0], l.p[1], l.p[2], l.i], i * 4); lc.set(l.c, i * 3); }
    const scat = (0.0011 + env.fog * 0.12) * (0.06 + 0.94 * env.night) * (hdr ? 1 : 0.6);
    const air = u => { gl.uniform1i(u.uNL, nl); gl.uniform1i(u.uVol, q.vol); gl.uniform1f(u.uScat, scat); gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc); };
    let u = progSky.u; gl.useProgram(progSky.p); gl.bindVertexArray(triVAO);
    air(u); gl.uniform3fv(u.uCam, cam);
    gl.uniform3fv(u.uF, f); gl.uniform3fv(u.uRt, V.mul(rt, t * W / H)); gl.uniform3fv(u.uUp, V.mul(up, t));
    gl.uniform3fv(u.uZen, env.zen); gl.uniform3fv(u.uHor, env.hor); gl.uniform3fv(u.uSunDir, env.sunDir);
    gl.uniform1f(u.uNight, env.night); gl.uniform1f(u.uCloud, env.cloud); gl.uniform1f(u.uT, time);
    gl.uniform1f(u.uFlash, env.flash); gl.uniform3fv(u.uFlashCol, env.flashCol);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); // depthMask muss vor dem Leeren an sein
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.useProgram(progBox.p); u = progBox.u;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform1f(u.uT, time); gl.uniform1f(u.uWind, SET.wind);
    gl.uniform3fv(u.uAmb, env.amb); gl.uniform3fv(u.uSunDir, env.sunDir); gl.uniform3fv(u.uSunCol, env.sunCol);
    gl.uniform3fv(u.uFogCol, env.hor); gl.uniform3fv(u.uZen, env.zen); gl.uniform1f(u.uFog, env.fog); gl.uniform1f(u.uWet, Math.max(env.wet, SET.nass)); gl.uniform1f(u.uRefl, SET.refl);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow.t); gl.uniform1i(u.uSh, 0);
    gl.uniform1i(u.uShadowOn, sm ? 1 : 0); gl.uniform1i(u.uTap, q.tap); gl.uniform1f(u.uTexel, 1 / Math.max(1, shadow.size));
    if (sm) gl.uniformMatrix4fv(u.uShadowM, false, sm);
    air(u);
    for (const i of [0, 1, 2, 3, 6, 7]) drawGroup(groups[i], u);
    gl.disable(gl.CULL_FACE); drawGroup(groups[5], u); gl.enable(gl.CULL_FACE);
    // Glas
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    drawGroup(groups[4], u);
    gl.disable(gl.CULL_FACE);
    // Rauch, dann leuchtende Funken
    if (smoke.n) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(progSmoke.p); u = progSmoke.u;
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uScale, H / (2 * t)); gl.uniform1f(u.uMax, maxPt);
      gl.bindVertexArray(smokeVAO); gl.bindBuffer(gl.ARRAY_BUFFER, smokeBuf); gl.bufferData(gl.ARRAY_BUFFER, smoke.data.subarray(0, smoke.n * 11), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, smoke.n);
    }
    if (pts.n) {
      gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(progSpark.p); u = progSpark.u;
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uScale, H / (2 * t));
      gl.bindVertexArray(sparkVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, pts.data.subarray(0, pts.n * 11), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pts.n);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (fbo.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo.scene.f);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (q.ao) gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindVertexArray(triVAO); gl.activeTexture(gl.TEXTURE0);
    // 3) Umgebungsverdeckung
    if (q.ao) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.ao.f); gl.viewport(0, 0, fbo.ao.w, fbo.ao.h);
      gl.useProgram(progAO.p); gl.bindTexture(gl.TEXTURE_2D, fbo.scene.d); gl.uniform1i(progAO.u.uD, 0);
      gl.uniform2f(progAO.u.uHalf, t * W / H, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // 4) Bloom: stufenweise verkleinern, dann weich aufaddieren
    gl.useProgram(progDown.p); u = progDown.u; gl.uniform1i(u.uT, 0);
    let src = fbo.scene;
    fbo.a.forEach((a, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, a.w, a.h); gl.bindTexture(gl.TEXTURE_2D, src.t);
      gl.uniform2f(u.uD, 1 / src.w, 1 / src.h); gl.uniform1i(u.uFirst, i ? 0 : 1); gl.uniform1f(u.uTh, hdr ? 0.45 + (1 - env.night) * 0.95 : 0.6 + (1 - env.night) * 0.3); gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = a;
    });
    gl.useProgram(progUp.p); u = progUp.u; gl.uniform1i(u.uT, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = fbo.a.length - 1; i > 0; i--) {
      const from = fbo.a[i], to = fbo.a[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.t);
      gl.uniform2f(u.uD, 1 / from.w, 1 / from.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.useProgram(progComp.p); u = progComp.u;
    [fbo.scene, fbo.a[0], fbo.ao].forEach((tx, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx.t); });
    gl.uniform1i(u.uS, 0); gl.uniform1i(u.uB0, 1); gl.uniform1i(u.uAO, 2); gl.uniform1f(u.uNight, env.night);
    gl.uniform1i(u.uUseAO, q.ao ? 1 : 0); gl.uniform1f(u.uK, SET.bloom); gl.uniform1f(u.uSat, SET.sat); gl.uniform1f(u.uCon, SET.con); gl.uniform1f(u.uExpo, SET.expo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.depthMask(true);
  }
  return { init, begin, box, draw, get count() { return groups.reduce((s, g) => s + g.n, 0); }, get error() { return gl.getError(); } };
})();

