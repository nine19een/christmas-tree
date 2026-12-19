//@ ornaments: suspended grain shell (A) and reflected garland (A+B)
const finish={value:1};
/*@dev*/
if(Q.get('orn')==='a')finish.value=0;
/*@enddev*/

// Project the local string of bulbs onto the bauble, not onto the screen. Pick its nearest
// real bulb and two neighbours on that same strand once at load, no per-frame CPU search.
function garlandSamples(p){
  let at=0,d=Infinity;
  for(let i=0;i<lights.length;i++){
    const [x,y,z,,,strand]=lights[i];
    if(strand<0)continue;
    const r=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;
    if(r<d){at=i;d=r;}
  }
  const l=lights[at];
  const sample=sign=>{
    let j=at;
    while(lights[j+sign]?.[5]===l[5]){
      j+=sign;
      const q=lights[j];
      if((l[0]-q[0])**2+(l[1]-q[1])**2+(l[2]-q[2])**2>.12)break;
    }
    const [x,y,z,h]=lights[j];
    return [x-p.x,y-p.y,z-p.z,h];
  };
  return [sample(-1),[l[0]-p.x,l[1]-p.y,l[2]-p.z,l[3]],sample(1)];
}
const jg=new THREE.BufferGeometry();
{
  const p=new Float32Array(NJ*3),a=new Float32Array(NJ*4),id=new Float32Array(NJ*2);
  const jGal=new Float32Array(NJ*4),samples=Array.from({length:3},()=>new Float32Array(NJ*4));
  jewels.forEach((j,i)=>{
    p.set([j.p.x,j.p.y,j.p.z],i*3);
    a.set([j.r,j.col,j.h,rand()],i*4);
    id.set([i,0],i*2);
    garlandSamples(j.p).forEach((value,k)=>samples[k].set(value,i*4));
    // Interleave the spiral arms so that neighbours on the tree don't form a train of beads.
    jGal.set([i%4,.04+.9*((i*.618034+.25)%1),(rand()-.5)*1.2,gauss()*.6],i*4);
  });
  for(const [name,data,size] of [['position',p,3],['aJ',a,4],['aId',id,2],['aGal',jGal,4],
    ['aBefore',samples[0],4],['aBulb',samples[1],4],['aAfter',samples[2],4]]){
    jg.setAttribute(name,new THREE.BufferAttribute(data,size));
  }
}
// Start the bulbs, snow and sky on their own reproducible stream, matching the reviewed
// V2.0 reference in Chromium. Their appearance must not depend on an ornament edit.
rnd=LITE?971237579:463615703;
const JG=attachGreet(jg,NJ);
const JEW=`attribute vec4 aJ,aGal;
ST stateOf(float k,float t){ST o=ST(vec3(0.),1.,0.,0.);
  if(k<0.5){o.p=position+vec3(0.01*sin(t*0.7+aJ.w*20.0),0.0,0.0);o.s=1.0;}
  else if(k<1.5){float br,fade;o.p=galaxyPos(aGal,t,aJ.w,br,fade);o.s=(.60+.12*aJ.w)*fade;}
  else{vec4 G=gSel(k);o.p=G.xyz+0.006*vec3(sin(t*0.9+aJ.w*40.0),sin(t*0.7+aJ.w*31.0),0.0);o.s=hSel(k);}
  return o;}
float delayOf(float k){if(k<0.5)return 0.55+0.3*aJ.z+0.1*aJ.w;if(k<1.5)return 0.25+0.3*aJ.w;return gSel(k).w*1.15+0.06*aJ.w;}
vec3 seedPos(){return position+vec3(0.0,2.5,0.0);}
`;
{const d=new THREE.BufferGeometry();for(const n in bg.attributes)d.setAttribute(n,bg.attributes[n]);
 const perm=new Uint32Array(NN);for(let i=0;i<NN;i++)perm[i]=i;let s=977;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=NN-1;i>0;i--){const j=Math.floor(r()*(i+1));const t=perm[i];perm[i]=perm[j];perm[j]=t;}
 d.setIndex(new THREE.BufferAttribute(perm,1));body.pts.geometry=d;body.dgeo=d;}
const jewel=particleType('jewels',jg,NJ,JEW,[`
attribute vec4 aBefore,aBulb,aAfter;
varying vec3 vCol;
varying vec4 vLight;
varying vec2 vPole;
varying vec4 vArc,vInfo;
varying vec2 vCenter;
// The visible reflection of a point lies where the normal bisects light and view.
// Project to the tangent plane of the sprite. Bound the grazing case at the limb.
vec2 reflection(vec3 L,vec3 V){
  vec3 h=normalize(mat3(modelViewMatrix)*L)+V;
  return h.xy*(.87/max(length(h),.18));
}
void main(){
  ST a=cur(uT);
  vec4 mv=modelViewMatrix*vec4(a.p,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(2.2*aJ.x*a.s*uVH/max(.5,-mv.z),0.,160.);
  if(a.s<.03)gl_Position=vec4(2.,2.,2.,1.);
  vCol=aJ.y<.5?cRuby:(aJ.y<1.5?cJgold:mix(cIce,cWarm,.22));
  float facing=normalize(mat3(modelViewMatrix)*vec3(position.x,0.,position.z)).z;
  float presence=mix(.105,1.,smoothstep(-.42,.46,facing));
  float tree=smoothstep(.06,.96,uTreeW);
  vInfo=vec4(aJ.w,gl_PointSize,mix(1.,presence,tree),tree);
  vec3 viewDir=normalize(-mv.xyz);
  vArc=vec4(reflection(aBefore.xyz,viewDir),reflection(aAfter.xyz,viewDir));
  vPole=reflection(vec3(0.,${STAR.y.toFixed(3)},0.)-position,viewDir);
  vCenter=reflection(aBulb.xyz,viewDir);
  float falloff=.42+.58/(1.+2.2*dot(aBulb.xyz,aBulb.xyz));
  // Successive lamps pulse with the rising wave. A small stagger preserves the
  // travelling glint even where the neighbouring bulbs are nearly level.
  float delayed=uT-.13;
  vLight.w=(fract(delayed/9.)*1.5-.25-aBulb.w)*-6.;
  vLight.xyz=falloff*vec3(garlandWave(aBefore.w,delayed-.27),garlandWave(aBulb.w,delayed),garlandWave(aAfter.w,delayed+.27));
}`,
`uniform float uT,uFinish;
uniform vec3 cWarm;
varying vec3 vCol;
varying vec4 vLight;
varying vec2 vPole;
varying vec4 vArc,vInfo;
varying vec2 vCenter;
float jh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
vec3 ry(vec3 n,float a){float c=cos(a),s=sin(a);return vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);}
float grains(vec3 N,float S,float sharp,float tt,out float hot){vec3 p=N*S;vec3 b=floor(p-0.5);float best=0.0;hot=0.0;
  for(int i=0;i<8;i++){vec3 c=b+vec3(float(i&1),float((i>>1)&1),float((i>>2)&1));vec3 o=c+vec3(jh(c),jh(c+7.1),jh(c+3.3));
    vec3 on=normalize(o)*S;float d=length(p-on);float tw=0.55+0.45*sin(tt*2.2+jh(c+1.9)*30.0);float s=exp(-d*d*sharp)*tw;
    if(s>best){best=s;hot=step(0.84,jh(c+5.5));}}return best;}
float spot(vec2 p,float k){return exp(-k*dot(p,p));}
// Three small pools of light with a travelling glint, on each half of a reflected arc.
// Let them coalesce gracefully when the sphere covers very few pixels.
float strand(vec2 q,vec2 a,vec2 b,vec2 power,float px,float sweep){
  vec2 d=b-a;
  float u=clamp(dot(q-a,d)/max(.0001,dot(d,d)),0.,1.);
  float line=dot(q-a-u*d,q-a-u*d);
  float detail=smoothstep(11.,38.,px);
  float phase=.5+.5*cos(u*12.5664);
  float dots=mix(.88,.18+1.6*pow(phase,3.),detail);
  float lamps=.23+1.65*mix(power.x,power.y,u);
  float filament=exp(-line*mix(36.,350.,detail))*dots;
  float spark=spot(q-mix(a,b,clamp(sweep,0.,1.)),mix(56.,440.,detail))*exp(-4.*(sweep-.5)*(sweep-.5));
  return lamps*(.86*filament+2.1*spark);
}
void main(){
  vec2 q=(gl_PointCoord-.5)*2.;q.y=-q.y;
  float r=length(q);if(r>1.)discard;
  float tt=uT*(.35+.25*vInfo.x)+vInfo.x*30.;
  float z=sqrt(max(0.,1.-r*r)),px=vInfo.y;
  float res=smoothstep(6.,20.,px);
  float h1,h2,g=.55,fleck=0.;
  if(px>6.){
    float gf=grains(ry(vec3(q,z),tt*.3),3.,22.,tt,h1);
    float gb=grains(ry(vec3(q,-z),tt*.3),3.,22.,tt+3.,h2);
    g=mix(g,(gf+gb*.45)*1.25,res);
    fleck=h1*gf*.7*res;
  }
  vec3 milk=mix(vec3(1.,.95,.86),vec3(.88,.97,1.),clamp((cWarm.b-cWarm.r)*3.6,0.,1.));
  float limb=min(2.6,1./(z+.30));
  vec3 c=vCol*(g*limb*.95+.30*exp(-r*r*1.6))+mix(vCol,milk,.65)*fleck;
  vec2 key=q-vec2(-.36,.40);
  float e=1.-smoothstep(mix(.64,.87,res),1.,r);
  float tree=vInfo.w;
  float a=(.5+.31*tree)*(1.-smoothstep(.55,1.,r));
  float B=tree*uFinish;
  if(B>.001){
    vec3 amber=mix(cWarm,milk,.17);
    float wave=vLight.y;
    vec2 pole=q-vPole;
    float sky=spot((q-vec2(-.35,.47))*vec2(.78,1.),5.);
    float lower=spot(vec2((q.x-.09)*.82,q.y+.62),16.);
    float rim=1.-smoothstep(.29,.69,z);
    // A pool of transmitted colour opposite the crown, separated by a band of dark glass.
    float lens=spot((q+vPole*.86)*vec2(.66,1.),19.);
    c*=mix(1.,.44+.48*sky+.54*lower+.55*rim,B);
    c+=B*(vCol*(.054+.46*lower+.5*lens+.29*sky+.17*rim)
          +milk*(.16*spot(key,23.)+1.15*spot(pole,mix(45.,139.,res))));
    float sweep=vLight.w;
    float glint=max(strand(q,vCenter,vArc.xy,vLight.yx,px,-sweep),
                    strand(q,vCenter,vArc.zw,vLight.yz,px,sweep));
    float pool=spot(q-vCenter,20.)*(.06+.17*wave);
    c+=B*(amber*(glint+pool)+vCol*(.50*wave*lower+.29*spot(q+vCenter*.83,18.)));
    a+=B*.118*(1.-smoothstep(.60,.91,r));
  }
  c+=milk*spot(key,16.+B*15.)*.5*(1.-B);
  gl_FragColor=vec4(c*e,a)*vInfo.z;
}`],'add',{uFinish:finish});
// Premultiplied veil. Front shells occlude the filaments behind them, rear ones recede.
jewel.mat.blending=THREE.CustomBlending;
jewel.mat.blendEquation=THREE.AddEquation;
jewel.mat.blendSrc=THREE.OneFactor;
jewel.mat.blendDst=THREE.OneMinusSrcAlphaFactor;
jewel.pts.renderOrder=3.5;inner.add(jewel.pts);

