//@ ornaments: A · 光粒凝珠 (condensed bauble)
// ================= jewels: brilliant-cut impostors =================
const jg=new THREE.BufferGeometry();const jGal=new Float32Array(NJ*4);{const p=new Float32Array(NJ*3),a=new Float32Array(NJ*4),id=new Float32Array(NJ*2);
  let cl=-1,cs=0,ca=0;jewels.forEach((j,i)=>{p.set([j.p.x,j.p.y,j.p.z],i*3);a.set([j.r,j.col,j.h,rand()],i*4);id.set([i,0],i*2);
    if(i===0||jewels[i-1].col!==j.col||rand()<0.45){cs=rand()*0.8+0.05;ca=pickArm();}
    jGal.set([ca,cs+(rand()-0.5)*0.03,(rand()-0.5)*1.2,gauss()*0.6],i*4);});
  jg.setAttribute('position',new THREE.BufferAttribute(p,3));jg.setAttribute('aJ',new THREE.BufferAttribute(a,4));jg.setAttribute('aId',new THREE.BufferAttribute(id,2));jg.setAttribute('aGal',new THREE.BufferAttribute(jGal,4));}
const JG=attachGreet(jg,NJ);
const JEW=`attribute vec4 aJ,aGal;
ST stateOf(float k,float t){ST o;o.e=0.0;o.b=1.0;
  if(k<0.5){o.p=position+vec3(0.01*sin(t*0.7+aJ.w*20.0),0.0,0.0);o.s=1.0;}
  else if(k<1.5){float br,fade;o.p=galaxyPos(aGal,t,aJ.w,br,fade);o.s=0.75*fade;}
  else{vec4 G=gSel(k);o.p=G.xyz+0.006*vec3(sin(t*0.9+aJ.w*40.0),sin(t*0.7+aJ.w*31.0),0.0);o.s=hSel(k);}
  return o;}
float delayOf(float k){if(k<0.5)return 0.55+0.3*aJ.z+0.1*aJ.w;if(k<1.5)return 0.25+0.3*aJ.w;return gSel(k).w*1.15+0.06*aJ.w;}
vec3 seedPos(){return position+vec3(0.0,2.5,0.0);}
`;
{const d=new THREE.BufferGeometry();for(const n in bg.attributes)d.setAttribute(n,bg.attributes[n]);
 const perm=new Uint32Array(NN);for(let i=0;i<NN;i++)perm[i]=i;let s=977;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=NN-1;i>0;i--){const j=Math.floor(r()*(i+1));const t=perm[i];perm[i]=perm[j];perm[j]=t;}
 d.setIndex(new THREE.BufferAttribute(perm,1));body.pts.geometry=d;body.dgeo=d;}
const jewel=particleType('jewels',jg,NJ,JEW,[`varying vec3 vCol;varying float vSeed,vKind,vPx;
void main(){ST a=cur(uT);float rad=aJ.x*a.s;vec4 mv=modelViewMatrix*vec4(a.p,1.0);gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(2.2*rad*uVH/max(0.5,-mv.z),0.0,160.0);if(a.s<0.03)gl_Position=vec4(2.0,2.0,2.0,1.0);
  vCol=aJ.y<0.5?cRuby:(aJ.y<1.5?cJgold:cIce);vSeed=aJ.w;vKind=aJ.y;vPx=gl_PointSize;}`,
`uniform float uT;varying vec3 vCol;varying float vSeed,vKind,vPx;
// Stage 4.4 · ornaments, final: A · 光粒凝珠 (condensed bauble), from the Stage 4.3 study and review lab.
// A shell of light grains, the same grain as the tree: the sphere is read from the denser limb (a shell seen edge-on
// piles up more grains) and one soft highlight; back grains dimmer; slow turn and twinkle. Premultiplied output:
// light of its own plus a partial veil over the particles behind, so red stays red over the green body.
// Grain density 3.0 = the lowest the Stage 4.3 lab allowed (chosen in review); every other value = the A default.
uniform vec3 cWarm;
float jh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
vec3 jcol(){vec3 c=vCol;if(vKind>1.5)c=mix(vCol,cWarm,0.22);return c;}
vec3 ry(vec3 n,float a){float c=cos(a),s=sin(a);return vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);}
float grains(vec3 N,float S,float sharp,float tt,out float hot){vec3 p=N*S;vec3 b=floor(p-0.5);float best=0.0;hot=0.0;
  for(int i=0;i<8;i++){vec3 c=b+vec3(float(i&1),float((i>>1)&1),float((i>>2)&1));vec3 o=c+vec3(jh(c),jh(c+7.1),jh(c+3.3));
    vec3 on=normalize(o)*S;float d=length(p-on);float tw=0.55+0.45*sin(tt*2.2+jh(c+1.9)*30.0);float s=exp(-d*d*sharp)*tw;
    if(s>best){best=s;hot=step(0.84,jh(c+5.5));}}return best;}
const float GRAIN=3.0,HILITE=0.5;
vec4 ornA(vec2 q,float r,float tt){float z=sqrt(max(0.0,1.0-r*r));vec3 Nf=ry(vec3(q,z),tt*0.3),Nb=ry(vec3(q,-z),tt*0.3);
  float h1,h2;float gf=grains(Nf,GRAIN,22.0,tt,h1),gb=grains(Nb,GRAIN,22.0,tt+3.0,h2);float limb=min(2.6,1.0/(z+0.30));
  float res=smoothstep(6.0,20.0,vPx);vec3 col=jcol();
  float L=mix(0.55,(gf+gb*0.45)*1.25,res)*limb;vec2 hl=q-vec2(-0.36,0.40);float sp=exp(-dot(hl,hl)*16.0);
  vec3 c=col*L*0.95+mix(col,vec3(1.0,0.95,0.86),0.65)*h1*gf*0.7*res+vec3(1.0,0.95,0.86)*sp*HILITE+col*0.30*exp(-r*r*1.6);
  float e=smoothstep(1.0,0.84,r);return vec4(c*e,0.5*smoothstep(1.0,0.45,r));}
void main(){vec2 q=(gl_PointCoord-0.5)*2.0;q.y=-q.y;float r=length(q);if(r>1.0)discard;float tt=uT*(0.35+0.25*vSeed)+vSeed*30.0;
  gl_FragColor=ornA(q,r,tt);}`],'add');
// premultiplied: rgb is added, alpha veils what lies behind (drawn after the body, before the garland lights)
jewel.mat.blending=THREE.CustomBlending;jewel.mat.blendEquation=THREE.AddEquation;jewel.mat.blendSrc=THREE.OneFactor;jewel.mat.blendDst=THREE.OneMinusSrcAlphaFactor;
jewel.pts.renderOrder=2.5;inner.add(jewel.pts);

