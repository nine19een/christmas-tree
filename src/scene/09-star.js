//@ the S3 particle-condensed star and its per-state orientation
// ================= the star: crystal star with gilded ridges, a moderate warm heart and a fine gold outline =================
function starOutline(R,r){const o=[];for(let i=0;i<10;i++){const rr=i%2?r:R,a=Math.PI/2+i*Math.PI/5;o.push([Math.cos(a)*rr,Math.sin(a)*rr]);}return o;}
function starGeo(R=0.5,r=0.2,depth=0.17,wall=0.035){const o=starOutline(R,r);const v=[];const P=(x,y,z)=>v.push(x,y,z);
  for(let i=0;i<10;i++){const a=o[i],b=o[(i+1)%10];const m=[(a[0]+b[0])*0.5*0.55,(a[1]+b[1])*0.5*0.55];
    P(0,0,depth);P(a[0],a[1],wall);P(m[0],m[1],depth*0.55);P(0,0,depth);P(m[0],m[1],depth*0.55);P(b[0],b[1],wall);
    P(0,0,-depth);P(m[0],m[1],-depth*0.55);P(a[0],a[1],-wall);P(0,0,-depth);P(b[0],b[1],-wall);P(m[0],m[1],-depth*0.55);
    P(a[0],a[1],wall);P(m[0],m[1],depth*0.55);P(b[0],b[1],wall);P(a[0],a[1],-wall);P(b[0],b[1],-wall);P(m[0],m[1],-depth*0.55);
    P(a[0],a[1],wall);P(a[0],a[1],-wall);P(b[0],b[1],-wall);P(a[0],a[1],wall);P(b[0],b[1],-wall);P(b[0],b[1],wall);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;}
const starMat=new THREE.ShaderMaterial({uniforms:{uT:U.uT,cGold:PU.cGold,cWarm:PU.cWarm,cFrost:PU.cFrost,uPulse:{value:0}},
 vertexShader:`varying vec3 vN,vW,vL;void main(){vN=normalize(mat3(modelMatrix)*normal);vL=position;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float uT,uPulse;uniform vec3 cGold,cWarm,cFrost;varying vec3 vN,vW,vL;
 void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float r=clamp(length(vL.xy)/0.5,0.0,1.0);float an=atan(vL.y,vL.x);
  float k=floor((an-1.5708)/1.25664+0.5);float ridgeA=1.5708+k*1.25664;float ridge=exp(-pow(sin(an-ridgeA)*length(vL.xy)*22.0,2.0));
  vec3 L=normalize(vec3(sin(uT*0.6),0.55,cos(uT*0.6)));vec3 L2=normalize(vec3(-0.6,0.4,0.7));
  float facet=0.25+0.75*pow(max(dot(N,L),0.0),1.5);float facet2=max(dot(N,L2),0.0);
  vec3 body=mix(cGold*0.55,mix(cGold,cWarm,0.5)*0.95,facet)*(0.6+0.4*facet2);
  float fr=pow(1.0-abs(dot(N,V)),2.5);vec3 irid=0.55+0.45*cos(6.2832*(vec3(0.0,0.33,0.67)+fr*1.2+r*0.7+uT*0.04));
  float heart=exp(-r*r*16.0)*(0.75+0.35*uPulse);
  vec3 c=body+mix(cGold,cWarm,0.6)*ridge*(0.35+0.25*uPulse)+mix(cGold,irid,0.6)*fr*0.55+cWarm*heart*0.75
    +mix(cWarm,cFrost,0.5)*pow(max(dot(reflect(-V,N),L),0.0),60.0)*0.7;
  gl_FragColor=vec4(c,1.0);}`});
// ================= Stage 4.2 · the star, condensed from points of light (final art: Stage 4.1 candidate S3, refined) =================
// A crisp outline rail gives the silhouette; a finer inset rail on both faces gives the edge its thickness; ridges carry
// light flowing out towards the tips; a sparse facet fill and a soft star-shaped inner light give it volume and a centre
// of energy; a small gilded faceted core is the heart. Everything is additive except the core.
const STAR_MATS=[];
function starPointsGeo(R,r,depth,n){const o=starOutline(R,r);const p=[],a=[];let s=4242;const rr=()=>(s=(s*16807)%2147483647)/2147483647;
  const push=(x,y,z,type,u)=>{p.push(x,y,z);a.push(rr(),type,u,rr());};
  const nO=Math.round(n*0.34),nI=Math.round(n*0.16),nR=Math.round(n*0.26),nF=n-nO-nI-nR;
  for(let i=0;i<10;i++){const A=o[i],B=o[(i+1)%10];
    for(let j=0;j<nO/10;j++){const t=rr();push(A[0]+(B[0]-A[0])*t+(rr()-0.5)*0.004,A[1]+(B[1]-A[1])*t+(rr()-0.5)*0.004,(rr()-0.5)*0.012,0,t);}
    for(let j=0;j<nI/10;j++){const t=rr(),k=0.88;push((A[0]+(B[0]-A[0])*t)*k,(A[1]+(B[1]-A[1])*t)*k,(rr()<0.5?1:-1)*depth*(1-k),1,t);}}
  for(let i=0;i<10;i++){const T=o[i];const m=Math.round(nR/20*(i%2?0.6:1.4));
    for(let j=0;j<m;j++){const t=rr();push(T[0]*t,T[1]*t,depth*(1-t),2,t);}
    for(let j=0;j<Math.round(m*0.5);j++){const t=rr();push(T[0]*t,T[1]*t,-depth*(1-t),2,t);}}
  for(let j=0;j<nF;j++){const i=Math.floor(rr()*10);const A=o[i],B=o[(i+1)%10];let u=rr(),v=rr();if(u+v>1){u=1-u;v=1-v;}
    push(A[0]*u+B[0]*v,A[1]*u+B[1]*v,depth*(1-u-v)*(rr()<0.5?1:-1),3,1-u-v);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aS',new THREE.Float32BufferAttribute(a,4));return g;}
const starPtsMat=new THREE.ShaderMaterial({uniforms:{uT:U.uT,uVH:U.uVH,cGold:PU.cGold,cWarm:PU.cWarm,uPulse:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec4 aS;uniform float uT,uVH,uPulse;uniform vec3 cGold,cWarm;varying vec3 vC;varying float vA;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;float sc=length(modelMatrix[0].xyz);
    float type=aS.y;float tw=0.5+0.5*sin(uT*(1.1+aS.x*2.2)+aS.w*40.0);float rad=length(position.xy)/0.52;
    float flow=type>1.5&&type<2.5?pow(0.5+0.5*sin(aS.z*9.0-uT*1.6),6.0):0.0;
    float sz=(type<0.5?0.026:type<1.5?0.017:type<2.5?0.02:0.014)*(0.7+0.6*aS.w)*sc;float raw=sz*uVH/max(.3,-mv.z);
    // On a small screen the two filigree outlines need subpixel coverage.
    // Fade out before the first point can turn into a bright pin in the intro.
    gl_PointSize=clamp(raw,type<.5?1.75:1.24,24.);
    vec3 gold=mix(cGold,cWarm,0.4);vec3 hot=mix(gold,vec3(1.0,0.96,0.88),0.6);
    vC=type<0.5?mix(gold,hot,0.25):type<1.5?gold:type<2.5?hot:mix(gold*0.75,hot,pow(max(0.,1.-rad),2.0));
    vA=(type<0.5?1.05*(0.72+0.28*tw):type<1.5?0.55*(0.6+0.4*tw):type<2.5?0.8*(0.6+0.4*tw)+flow*0.55:(0.22+0.75*pow(max(0.,1.-rad),2.2))*(0.6+0.4*tw))+0.15*uPulse;
    vA*=smoothstep(.02,.25,sc)*clamp(raw/gl_PointSize,.42,1.);}`,
  fragmentShader:`varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-0.5;float r=length(q)*2.0;if(r>1.0)discard;
    float core=exp(-r*r*10.0),soft=exp(-r*r*3.5)*0.35;vec3 c=mix(vC,vec3(1.0,0.97,0.9),core*0.7)*(core+soft)*vA;gl_FragColor=vec4(c,1.0);}`});
STAR_MATS.push(starPtsMat);
// the inner light: a flat star-shaped additive veil, brightest at the centre, faint up to the outline
function starVeilGeo(R,r){const o=starOutline(R,r);const v=[],b=[];for(let i=0;i<10;i++){const A=o[i],B=o[(i+1)%10];v.push(0,0,0,A[0],A[1],0,B[0],B[1],0);b.push(1,0,0,0,1,0,0,0,1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('aBary',new THREE.Float32BufferAttribute(b,3));return g;}
const starVeilMat=new THREE.ShaderMaterial({uniforms:{cGold:PU.cGold,cWarm:PU.cWarm,uPulse:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`attribute vec3 aBary;varying vec3 vB;varying vec2 vL;void main(){vB=aBary;vL=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`uniform vec3 cGold,cWarm;uniform float uPulse;varying vec3 vB;varying vec2 vL;void main(){float r=length(vL)/0.52;
    float a=0.05*smoothstep(0.0,0.08,vB.x)+0.30*exp(-r*r*9.0)*(0.85+0.3*uPulse);gl_FragColor=vec4(mix(cGold,cWarm,0.55)*a,1.0);}`});
STAR_MATS.push(starVeilMat);
// the heart: a small faceted star of polished gold (Stage 4.1 S1 shading) with hairline ridges
function starFacetGeo(R,r,depth){const o=starOutline(R,r);const v=[],b=[];const P=(x,y,z,bx,by,bz)=>{v.push(x,y,z);b.push(bx,by,bz);};
  for(let i=0;i<10;i++){const a=o[i],c=o[(i+1)%10];P(0,0,depth,1,0,0);P(a[0],a[1],0,0,1,0);P(c[0],c[1],0,0,0,1);P(0,0,-depth,1,0,0);P(c[0],c[1],0,0,1,0);P(a[0],a[1],0,0,0,1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('aBary',new THREE.Float32BufferAttribute(b,3));g.computeVertexNormals();return g;}
const starCoreMat=new THREE.ShaderMaterial({uniforms:{uT:U.uT,cGold:PU.cGold,cWarm:PU.cWarm,cFrost:PU.cFrost,cEm2:PU.cEm2,uPulse:{value:0}},
  vertexShader:`attribute vec3 aBary;varying vec3 vN,vW,vL,vB;void main(){vN=normalize(mat3(modelMatrix)*normal);vL=position;vB=aBary;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uT,uPulse;uniform vec3 cGold,cWarm,cFrost,cEm2;varying vec3 vN,vW,vL,vB;
  vec3 env(vec3 d){d=normalize(d);float y=d.y;vec3 c=mix(vec3(0.008,0.016,0.026),vec3(0.05,0.042,0.034),smoothstep(0.7,-0.2,abs(y-0.05)));
    c+=cWarm*1.5*smoothstep(0.70,0.97,dot(d,normalize(vec3(0.55,0.62,0.56))));c+=cWarm*0.45*smoothstep(0.80,0.99,dot(d,normalize(vec3(-0.75,0.15,0.64))));
    c+=mix(cWarm,cFrost,0.7)*1.1*smoothstep(0.93,0.995,dot(d,normalize(vec3(0.05,0.95,0.3))));c+=cEm2*0.05*smoothstep(0.1,-0.7,y);return c;}
  void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float a=uT*0.25;mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));
    vec3 R=reflect(-V,N)+vec3(vL.xy,0.0)*1.1;R.xz=rot*R.xz;vec3 gold=mix(cGold,cWarm,0.3);float fr=pow(1.0-max(dot(N,V),0.0),5.0);
    vec3 c=gold*env(R)*1.3+gold*0.16+mix(gold,vec3(1.0),0.4)*fr*0.22;float e=min(vB.y,vB.z),o=vB.x;
    float line=max(1.0-smoothstep(0.0,fwidth(e)*1.4,e),1.0-smoothstep(0.0,fwidth(o)*1.4,o));
    c+=mix(gold,vec3(1.0,0.96,0.88),0.5)*line*(0.55+0.35*uPulse);gl_FragColor=vec4(c,1.0);}`});
STAR_MATS.push(starCoreMat);
const star=new THREE.Group();
{const pts=new THREE.Points(starPointsGeo(0.52,0.205,0.15,LITE?1700:3000),starPtsMat);pts.renderOrder=5;
 const veil=new THREE.Mesh(starVeilGeo(0.52,0.205),starVeilMat);veil.renderOrder=5;
 const core=new THREE.Mesh(starFacetGeo(0.52,0.205,0.15),starCoreMat);core.scale.setScalar(0.34);
 for(const o of [core,veil,pts]){o.frustumCulled=false;star.add(o);}}
const STAR_HALO=0.5;// the analytic halo and rays of Stage 4.0, reduced: the points now carry most of the light
// Stage 4.2 · orientation: in the crest the star is part of the crest (rigid in the subject frame, turning with the
// crest's slowly rotating band); elsewhere it is a scene object that follows the subject's turn and tilt in part
// (a compressed, bounded share) and keeps a camera-friendly front. Blended by the same view weights as everything else.
const STARO={phi:0,yawK:0.38,pitchK:0.5};// Stage 4.4: phi stays 0 (no spin in the crest)
inner.add(star);
// halo and rays: analytic additive billboards (replaces Stage 1.4 sprites)
const haloMat=new THREE.ShaderMaterial({uniforms:{cWarm:PU.cWarm,cGold:PU.cGold,uO:{value:0},uRays:{value:0},uRot:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`varying vec2 vU;void main(){vU=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform vec3 cWarm,cGold;uniform float uO,uRays,uRot;varying vec2 vU;void main(){float r=length(vU);if(r>1.0)discard;float an=atan(vU.y,vU.x)+uRot;
  float halo=exp(-r*r*14.0)*0.5+exp(-r*5.5)*0.16;float ray=pow(abs(cos(an*4.0)),160.0)*exp(-r*6.0)*0.45+pow(abs(cos(an*4.0+0.7854)),240.0)*exp(-r*9.0)*0.2;
  vec3 c=mix(cGold,cWarm,0.6)*(halo*uO+ray*uRays)*smoothstep(1.0,0.7,r);gl_FragColor=vec4(c,1.0);}`});
const glow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),haloMat);glow.renderOrder=4;scene.add(glow);const rays={material:{}};
function onPal(){}

