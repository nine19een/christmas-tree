//@ shared uniforms, GLSL helpers, transition and capture machinery
// ================= shared shader code =================
const U={uT:{value:0},uT0:{value:-100},uTo:{value:0},uSpread:{value:1.5},uDur:{value:1.9},uIntro:{value:0},uGain:{value:+(Q.get('gain')||2.8)},
 uGC:{value:new THREE.Vector4(0.3,0.15,-2.65,3.25)},uPivot:{value:new THREE.Vector3()},uVH:{value:500},uAsp:{value:1},uGw:{value:0},uCrest:{value:0},uTw:{value:1},uSnow:{value:1},uSnT:{value:0},uTreeW:{value:1},uHalo:{value:1},uG1t:{value:new THREE.Vector2(1,1)},uG2L:{value:new THREE.Vector4(-3.7,4.3,0,0)},uShade:{value:+(Q.get('shade')??1)},uTier:{value:+(Q.get('tier')??.56)},...PU};
const COMMON=`
uniform float uHalo;uniform vec2 uG1t;uniform vec4 uG2L;uniform float uT,uT0,uTo,uSpread,uDur,uIntro,uGain,uVH,uAsp,uGw,uCrest,uTw,uTreeW,uShade,uTier;uniform vec4 uGC;uniform vec3 uPivot;
uniform vec3 cEm1,cEm2,cGold,cFrost,cWarm,cRuby,cJgold,cIce;
uniform sampler2D uFromP,uFromV;uniform float uTexW,uTexH,uMode;
#define PI 3.14159265
const vec3 GS=vec3(0.0,0.4,0.0);const vec3 TP=vec3(0.0,0.35,0.0);
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
float h1(float k){return fract(sin(k*12.9898)*43758.5453);}
struct ST{vec3 p;float b;float s;float e;};// e: how much this particle behaves as a light source (white-hot core) in the current state
attribute vec2 aId;attribute vec4 aG1,aG2,aG3;attribute vec3 aR,aH;
vec4 fetchP(){return texelFetch(uFromP,ivec2(int(mod(aId.x,uTexW)),int(floor(aId.x/uTexW))),0);}
vec4 fetchV(){return texelFetch(uFromV,ivec2(int(mod(aId.x,uTexW)),int(floor(aId.x/uTexW))),0);}
vec2 texPos(){return vec2((mod(aId.x,uTexW)+0.5)/uTexW,(floor(aId.x/uTexW)+0.5)/uTexH)*2.0-1.0;}
vec4 gSel(float k){return k<2.5?aG1:(k<3.5?aG2:aG3);}
float rSel(float k){return k<2.5?aR.x:(k<3.5?aR.y:aR.z);}
float hSel(float k){return k<2.5?aH.x:(k<3.5?aH.y:aH.z);}
// Stage 4.4 · crest: three overlapping radial waves, each born dim at the centre and fading out before the arm tips,
// a third of a period apart, so energy leaves the centre continuously (no pause, no restart, no jump)
float radialWaves(float rr,float t,float R){float s=0.0;for(int i=0;i<3;i++){float ph=fract(t*0.15+float(i)/3.0);
  float dr=rr-ph*R*.8;s+=pow(sin(3.14159*ph),1.5)*exp(-dr*dr*5.);}return s;}
// Stage 4.4 · winter night: two comets of light travel the underline towards the star, half a period apart; each
// rises before the line starts and fades after it passes the star, so none ever appears or vanishes on the line
float g2Comets(float x,float t){float s=0.0;for(int i=0;i<2;i++){float ph=fract(t*0.085+float(i)*0.5);
  float hx=mix(uG2L.x-0.4,uG2L.y+0.45,ph);float d=x-hx;float tr=d<0.0?exp(d*1.1):exp(-d*d*25.0);
  s+=tr*smoothstep(0.0,0.1,ph)*smoothstep(1.0,0.88,ph);}return s;}
float sweepX(vec3 p,float t,float sp){float x=mod(t*sp,26.0)-13.0;float d=p.x-x+.35*p.y;return exp(-d*d*.6);}
float garlandWave(float h,float t){
  float d=h-(fract(t/9.)*1.5-.25);
  return exp(-d*d*45.)*uTw;
}
// Two long arms and two shorter ones. The core stays porous. A thin golden
// dust lane follows the inside of each arm, distinct from its broad green wake.
float portrait(){return 1.-smoothstep(.72,1.18,uAsp);}
float galaxyWeight(){return max(0.,1.-uTreeW-uGw);}
float gHold=0.0;// 1 while this particle is still flying into the galaxy: its arm recycle waits until it lands
float armTh(float arm){return arm*1.5708+(mod(arm,2.0)>0.5?0.45:0.0);}
vec3 galaxyPos(vec4 G,float t,float seed,out float br,out float fade){
  float kind=floor(G.x/8.0+0.01),arm=G.x-kind*8.0;fade=1.0;float pat=t*0.035;vec3 p;
  if(kind<1.5){bool minor=mod(arm,2.0)>0.5;float rmin=kind<0.5?1.15:0.8,rmax=minor?6.4:8.6;
    float v=minor?0.02:0.016;float s=gHold>0.5?min(G.y+t*v-floor(G.y+v*uT0),0.99999):fract(G.y+t*v);float r=rmin*exp(s*log(rmax/rmin));
    float upright=portrait();
    float w=(.16+.10*r)*(1.-.24*upright);
    float off=kind<.5?G.z*w:(-.67*w+G.z*.115*w);
    float rr=r+off;
    float th=armTh(arm)+log(r/0.8)*2.45+pat+G.z*0.03;
    float y=G.w*(0.06+0.022*r)*(kind<0.5?1.0:0.5)+0.28*sin(th+0.6)*smoothstep(4.5,8.5,rr);
    p=vec3(cos(th)*rr,y,sin(th)*rr);float clearCore=mix(smoothstep(0.,.2,s),smoothstep(.035,.235,s),upright);
    fade=clearCore*(1.-smoothstep(.85-.043*upright,1.,s));
    float reach=smoothstep(2.,6.6,r);
    br=kind<.5?.55+.72*exp(-G.z*G.z*1.6):.96;
    br*=mix(1.-.17*smoothstep(4.,8.6,r),1.+1.47*reach,upright)*(minor?.76:1.);}
  else if(kind<2.5){float r=G.y;float th=G.z*6.2832+t*0.5*pow(r+0.6,-1.5)+pat;float y=G.w*(0.1+0.02*r)+0.28*sin(th+0.6)*smoothstep(4.5,8.5,r);
    p=vec3(cos(th)*r,y,sin(th)*r);br=0.45*exp(-r*0.12);}
  else if(kind<3.5){float r=G.y;float ct=G.w;float st=sqrt(max(0.0,1.0-ct*ct));float ph=G.z*6.2832+t*0.28*pow(r+0.4,-0.8);
    p=vec3(cos(ph)*st*r,ct*r*0.5,sin(ph)*st*r);br=(.42*smoothstep(.35,1.2,r)+.12)*(1.-.4*portrait());}
  else{float r=G.y;float ct=G.w;float st=sqrt(max(0.0,1.0-ct*ct));float ph=G.z*6.2832+t*0.012;
    p=vec3(cos(ph)*st*r,ct*r*0.4+0.15*sin(t*0.2+seed*30.0),sin(ph)*st*r);br=0.3;}
  return p+GS;}
// transition from a captured (position, velocity) to a live target: C1-continuous start, no common waypoint
vec3 transit(vec3 P0,vec3 V0,vec3 T,float t,float delay,float dur,float rr,vec3 C,float swirl,out float b){
  float W=delay+dur;float u=clamp((t-uT0)/W,0.0,1.0);float a=delay/W;float x=clamp((u-a)/(1.0-a),0.0,1.0);b=x*x*(3.0-2.0*x);
  vec3 drift=P0+V0*W*u*(1.0-u)*(1.0-u);vec3 p=mix(drift,T,b);
  vec3 d=T-P0;float L=length(d);vec3 side=normalize(cross(d+vec3(1e-3,0.0,0.0),normalize(vec3(rr-0.5,0.8,0.5-h1(rr*7.0)))));
  p+=side*sin(PI*b)*min(L,6.0)*(0.06+0.12*h1(rr*13.0));
  float ang=sin(PI*b)*swirl*(0.5+h1(rr*3.7));p=C+rotY(ang)*(p-C);return p;}
`;
// each particle type supplies stateOf(k,t), delayOf(k), seedPos(); this assembles the current position
const CUR=`
ST cur(float t){float rr=h1(aId.x*0.6180339+0.31);float d=uSpread*delayOf(uTo),du=uDur*(0.82+0.36*rr);
  gHold=(uTo>0.5&&uTo<1.5&&t-uT0<d+du)?1.0:0.0;ST to=stateOf(uTo,t);vec4 F=fetchP(),Fv=fetchV();vec3 C=uTo<0.5?TP:(uTo<1.5?GS:vec3(0.0,0.2,0.0));float sw=uTo<0.5?-0.55:(uTo<1.5?0.75:0.22);
  float b;vec3 p=transit(F.xyz,Fv.xyz,to.p,t,d,du,rr,C,sw,b);float hq=floor(Fv.w/16.0);float Fs=Fv.w-hq*16.0;ST o;o.p=p;o.b=mix(F.w,to.b,b);o.s=mix(Fs,to.s,b);o.e=mix(hq/63.0,to.e,b);return o;}
`;
const CAPV=`varying vec4 vO;void main(){ST a=cur(uT);
  if(uMode>2.5)vO=vec4(0.0);else if(uMode>1.5)vO=vec4(seedPos(),0.0);
  else if(uMode>0.5){ST c=cur(uT-0.03);vec3 v=(a.p-c.p)/0.03;float l=length(v);if(l>2.5)v*=2.5/l;vO=vec4(v,floor(clamp(a.e,0.0,1.0)*63.0+0.5)*16.0+min(a.s,15.99));}
  else vO=vec4(a.p,a.b);
  gl_Position=vec4(texPos(),0.0,1.0);gl_PointSize=1.0;}`;
const CAPF=`varying vec4 vO;void main(){gl_FragColor=vO;}`;

// ---------- capture machinery: ping-pong float textures per particle type ----------
const FT=renderer.extensions.has('EXT_color_buffer_float')?THREE.FloatType:THREE.HalfFloatType;
const mkRT=(w,h)=>new THREE.WebGLRenderTarget(w,h,{type:FT,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,stencilBuffer:false});
const capCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);const PTS=[];
function particleType(name,geo,n,body,display,blend,extra={}){const W=Math.min(512,n),Hh=Math.ceil(n/W);
  const T={uFromP:{value:null},uFromV:{value:null},uTexW:{value:W},uTexH:{value:Hh}};
  const rts=[{p:mkRT(W,Hh),v:mkRT(W,Hh)},{p:mkRT(W,Hh),v:mkRT(W,Hh)}];
  const mat=new THREE.ShaderMaterial({uniforms:{...U,...T,...extra,uMode:{value:0}},vertexShader:COMMON+body+CUR+display[0],fragmentShader:display[1],
    transparent:blend!=='opaque',depthWrite:blend==='opaque',depthTest:true,blending:blend==='add'?THREE.AdditiveBlending:THREE.NormalBlending});
  const capMat=new THREE.ShaderMaterial({uniforms:{...U,...T,uMode:{value:0}},vertexShader:COMMON+body+CUR+CAPV,fragmentShader:CAPF,blending:THREE.NoBlending,depthTest:false,depthWrite:false});
  const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;
  const capScene=new THREE.Scene();const cp=new THREE.Points(geo,capMat);cp.frustumCulled=false;capScene.add(cp);
  const pt={name,geo,n,W,H:Hh,T,rts,cur:0,mat,capMat,capScene,pts};PTS.push(pt);T.uFromP.value=rts[0].p.texture;T.uFromV.value=rts[0].v.texture;return pt;}
function capture(pt,seed){const src=pt.rts[pt.cur],dst=pt.rts[1-pt.cur];pt.T.uFromP.value=src.p.texture;pt.T.uFromV.value=src.v.texture;
  const prev=renderer.getRenderTarget();
  pt.capMat.uniforms.uMode.value=seed?2:0;renderer.setRenderTarget(dst.p);renderer.render(pt.capScene,capCam);
  pt.capMat.uniforms.uMode.value=seed?3:1;renderer.setRenderTarget(dst.v);renderer.render(pt.capScene,capCam);
  renderer.setRenderTarget(prev);pt.cur=1-pt.cur;pt.T.uFromP.value=dst.p.texture;pt.T.uFromV.value=dst.v.texture;}

function attachGreet(g,n){const G=[1,2,3].map(()=>new Float32Array(n*4));const R=new Float32Array(n*3),Hh=new Float32Array(n*3).fill(1);
  g.setAttribute('aG1',new THREE.BufferAttribute(G[0],4));g.setAttribute('aG2',new THREE.BufferAttribute(G[1],4));g.setAttribute('aG3',new THREE.BufferAttribute(G[2],4));
  g.setAttribute('aR',new THREE.BufferAttribute(R,3));g.setAttribute('aH',new THREE.BufferAttribute(Hh,3));return {G,R,Hh,geo:g};}

