//@ tree-body particles (crystals)
// ================= body crystals =================
const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(bPos,3));bg.setAttribute('aF',new THREE.BufferAttribute(bF,4));
bg.setAttribute('aS1',new THREE.BufferAttribute(bS1,4));bg.setAttribute('aS2',new THREE.BufferAttribute(bS2,4));bg.setAttribute('aId',new THREE.BufferAttribute(bId,2));bg.setAttribute('aT',new THREE.BufferAttribute(bT,4));bg.setAttribute('aGal',new THREE.BufferAttribute(bGal,4));
const BG=attachGreet(bg,NN);
U.uSparse={value:0};
const BODY=`attribute vec4 aF,aS1,aS2,aGal,aT;
uniform float uSparse;
// Stage 1.6 tree state: own layout (aT), own size factors and an emerald interior with mid-tone volume.
// Sizes grow only here; ST.s carries them, so every transition interpolates them smoothly and no other state changes.
ST bodyTree(float t){ST o;o.e=0.0;float fam=aF.x,s=aF.y,b=aF.w,sub=aId.y;float h=aT.w;
  vec3 p=aT.xyz;float sw=0.014*sin(t*0.55+h*5.0+aS1.z*3.0)*(0.3+s);p.x+=sw;p.z+=0.6*sw;o.p=p;
  float dy=h-(fract(t/9.0)*1.5-.25);float wave=exp(-dy*dy*40.)*uTw;
  float crown=smoothstep(0.5,0.92,h);float bb=0.,sz=0.;
  if(fam<0.5){if(sub>2.5){bb=${F(T16.fb)}*(0.7+0.6*b);sz=${F(T16.fsz)};}else{bb=b*(${F(T16.lb0)}+${F(T16.lb1)}*pow(s,${F(T16.lg)}));sz=${F(T16.lsz)}+${F(T16.lsk)}*s;}bb*=1.0+0.55*wave;}
  else if(fam<1.5){bb=sub<1.5?0.3*b:(sub<2.5?0.75*b:(sub<3.5?0.13:0.07));bb*=1.0+0.45*wave;sz=sub<1.5?0.95:(sub<2.5?1.35:1.1);o.e=sub>1.5&&sub<2.5?0.35:0.0;}
  else{float tw=pow(0.5+0.5*sin(t*(0.5+aS2.z*1.3)+aS1.x*60.0),12.0);bb=(sub>2.5?0.05:0.1)*b+tw*(aS2.y>0.55?0.85:0.18);sz=1.25;}
  // soft branch tiers (P1, A/B): a gentle brightness swell along each tier, never a gap
  float tier=fract(h*6.5+0.12*sin(atan(p.z,p.x)*3.0));bb*=mix(1.0,(1.0-${F(T16.ta)})+${F(T16.ta*2)}*smoothstep(0.15,0.8,tier)*smoothstep(1.0,0.85,tier),uTier);
  bb*=1.0+${F(T16.cr)}*crown;
  bb*=1.-.86*aF.z;
  // The smaller tree has fewer needles. Give its canopy enough area to read
  // behind the gold filaments at phone size, without raising bulb exposure.
  if(fam<.5)sz*=${LITE?'1.16':'1.'};
  o.b=bb;o.s=sz;return o;}
ST bodyGal(float t){ST o;o.e=0.0;float br,fade;o.p=galaxyPos(aGal,t,aS1.z,br,fade);float fam=aF.x;
  float tw=pow(0.5+0.5*sin(t*(0.6+aS2.z*1.4)+aS1.x*50.0),10.0);
  o.b=(br*(fam<0.5?0.85:(fam<1.5?0.6:0.45))*(0.75+0.25*aF.w)+(fam>1.5?tw*0.75:0.0))*fade;float arm=1.-step(16.,aGal.x);
  float ivory=smoothstep(.45,.77,dot(cGold,vec3(.21,.72,.07)));
  o.b*=1.-(.31*ivory+.09)*portrait();
  o.s=(.85+.25*aS1.y)*(1.+portrait()*(arm*${LITE?'.52':'.32'}-.065))*fade+1e-4;
  return o;}
ST bodyGreet(float k,float t){ST o;o.e=0.0;vec4 G=gSel(k);float role=rSel(k),sh=hSel(k),fam=aF.x,seed=aS1.x;vec3 p=G.xyz;
  float base=(fam<0.5?0.3:(fam<1.5?0.4:0.36))*sh;float sz=role>2.5?0.7:(role>0.5&&role<1.5?0.85:0.95);
  // Stage 1.7: lettering is a light source (larger, white-hot cores); the ribbon is half a light source
  if(role>.5&&role<1.5){
    float kc=k>3.5?.72:1.;
    sz*=1.+(${T17.ts.toFixed(3)}-1.)*kc;
    base*=${T17.tb.toFixed(3)}*mix(1.,.8,step(3.5,k))*${(+(Q.get('txb')??1.0)).toFixed(3)};
    float metal=smoothstep(.46,.8,dot(cGold,vec3(.21,.72,.07)));
    base*=1.-.23*metal;
    if(k<2.5){sz*=uG1t.x*${LITE?'1.25':'1.'};base*=uG1t.y;}
    else if(k<3.5){sz*=${LITE?'1.21':'1.02'};base*=${LITE?'1.16':'.92'};}
    else sz*=${LITE?'1.105':'1.'};
    o.e=1.;
  }else if(role>1.5&&role<2.5){
    bool bow=k<2.5;
    o.e=bow?.51:.62;
    sz*=bow?${LITE?'1.60':'1.29'}:1.19;
    float pale=smoothstep(.46,.78,dot(cGold,vec3(.21,.72,.07)));
    base*=bow?(1.-.34*pale)*${LITE?'.96':'.86'}:1.06;
  }
  float tw=pow(0.5+0.5*sin(t*(0.7+aS2.z*1.6)+seed*60.0),8.0);float boost=1.0;
  if(role>2.5){base*=0.55;boost=0.7+0.6*tw;}
  else if(k<2.5){vec2 c=vec2(0.0,uGC.x);float a=atan(p.y-c.y,p.x-c.x);
    if(role<1.5&&role>0.5)boost=1.+.48*sweepX(p,t,1.25);
    else if(role>1.5)boost=1.0+0.8*pow(0.5+0.5*sin(p.x*2.6-t*1.4),6.0);
    else if(fam<0.5)boost=${LITE?'1.28':'1.05'}+0.16*sin(t*0.85-a*2.0)+0.4*pow(0.5+0.5*cos(a-t*0.42),14.0);
    else boost=0.7+1.4*tw;}
  else if(k<3.5){float sh2=0.5+0.5*sin(t*(0.55+aS2.z*0.9)+seed*50.0);
    if(role<1.5&&role>0.5)boost=0.9+0.2*sh2+0.35*sweepX(p,t,0.8);
    else if(role>1.5)boost=0.95+0.3*pow(0.5+0.5*sin(p.x*2.2-t*1.2),6.0)+0.25*tw+1.7*g2Comets(p.x,t);
    else{float gy=p.y-uGC.z;float tph=clamp((role-0.05)/0.35,0.0,1.0);
      float br=0.8+0.25*sin(t*(0.32+0.22*tph)+tph*6.2832);float rise=pow(0.5+0.5*sin(gy*2.4-t*(0.5+0.3*tph)+tph*12.0),5.0);
      float flow=0.08*sin(p.x*0.45-t*0.22);boost=(br+0.65*rise*step(0.2,gy)+flow)+0.15*tw;
      if(fam>1.5&&gy<0.25)boost=0.55+1.2*tw;
      else if(fam>0.5)boost=0.75+0.55*(0.5+0.5*sin(t*(0.8+0.6*tph)+tph*20.0))+0.4*sweepX(p,t,0.8);}}// Stage 1.7: tree-top stars and snow glitter catch the lettering's light as it sweeps past
  else{vec2 c=vec2(0.0,uGC.y);vec2 d=p.xy-c;float rr=length(d);float a=atan(d.y,d.x);float Rm=uGC.w;
    if(role<1.5&&role>0.5)boost=1.+.4*pow(.5+.5*cos(a-1.5708+t*.5),14.);
    else if(fam>1.5){
      boost=1.+.65*radialWaves(rr,t,Rm)+.47*tw*step(.90,aS2.y);
      base*=${LITE?'.96':'.68'};
      sz*=${LITE?'1.32':'1.04'};
    }
    else if(fam>0.5&&abs(rr-Rm*0.966)<0.3){float ang=t*0.06;float cs=cos(ang),sn=sin(ang);p.xy=c+mat2(cs,sn,-sn,cs)*d;boost=1.0+0.7*pow(0.5+0.5*cos(a+ang-t*0.6),10.0);}
    else if(fam<0.5)boost=1.0+0.15*sin(t*0.8+a*3.0);}
  p+=0.007*vec3(sin(t*0.9+seed*40.0),sin(t*0.7+seed*31.0),0.0);o.p=p;o.b=base*boost;o.s=sz;return o;}
ST stateOf(float k,float t){
  ST o=ST(vec3(0.),0.,0.,0.);
  if(k<.5)o=bodyTree(t);
  else if(k<1.5)o=bodyGal(t);
  else o=bodyGreet(k,t);
  return o;}
float delayOf(float k){float r=aS1.z;if(k<0.5)return 0.6*aT.w+0.25*r;
  if(k<1.5){float kind=floor(aGal.x/8.0+0.01);float rn=kind<1.5?aGal.y:(kind<2.5?aGal.y/9.0:(kind<3.5?0.0:0.7));return 0.55*rn+0.25*r;}
  return gSel(k).w*1.15+0.08*r;}
vec3 seedPos(){return vec3(0.0,aT.y,0.0);}
`;
const body=particleType('body',bg,NN,BODY,[`varying vec3 vCol;varying float vSpark,vHot;
void main(){ST a=cur(uT);float fam=aF.x,s=aF.y;
  vec3 col=fam<0.5?mix(cEm1,cEm2,pow(s,1.25)*(0.5+0.5*aS1.x)):(fam<1.5?mix(cGold,cWarm,aS1.x*0.45):cFrost);if(fam<0.5&&aId.y>2.5)col=mix(cEm1,cEm2,0.15);
  if(fam<.5)col=mix(col,mix(cGold,cWarm,.35),a.e);
  vec4 mvp=modelViewMatrix*vec4(a.p,1.0);vec4 mvc=modelViewMatrix*vec4(uPivot,1.0);float back=clamp((mvc.z-mvp.z)/4.0,0.0,1.0);float depthK=1.0-0.45*back;
  float big=step(0.972,aS2.w);float spark=step(0.985,aS2.w);float tw=pow(0.5+0.5*sin(uT*(1.0+aS2.z*1.6)+aS1.x*60.0),6.0);
  vec3 nrm=normalize(mat3(modelViewMatrix)*vec3(a.p.x,0.45*length(a.p.xz),a.p.z)+1e-5);float key=max(dot(nrm,normalize(vec3(-0.55,0.45,0.7))),0.0);float rim=pow(1.0-abs(nrm.z),3.0);
  float shade=mix(1.0,(1.0-${F(T16.sa)})+${F(T16.sa*1.3)}*key+0.3*rim,uShade*uTreeW);
  float bb=a.b*shade*(1.0+0.6*big)*depthK+spark*tw*0.8*min(a.s,1.0)*(1.0-0.5*uGw);
  bb*=mix(1.,.60+.49*smoothstep(-.3,.64,nrm.z),uTreeW);
  float sp=uTo<2.5?1.25:1.0;float glint=uTo>3.5?pow(0.5+0.5*cos(atan(a.p.y-uGC.y,a.p.x)-1.5708+uT*0.5),14.0):sweepX(a.p,uT,sp);
  vCol=col*bb*uGain*mix(1.0,${(+(Q.get('btk')||1.0)).toFixed(3)},uTreeW*(1.0-a.e));vHot=a.e;
  vSpark=.48*max(spark*tw,a.e*step(.972,aS2.w)*glint*uGw);
  gl_Position=projectionMatrix*mvp;float sz=0.03*(0.55+0.95*aS1.y*aS1.y)*(1.0+0.75*big)*a.s;
  // The smooth tier thins the cloud by 30–45%. Share some of the missing
  // ink between the remaining points, including sub-pixel strokes.
  float ink=1.+.36*uSparse*a.e*uGw;
  float raw=sz*uVH/max(.5,-mvp.z)*ink;
  float arm=galaxyWeight()*(1.-step(16.,aGal.x))*smoothstep(.05,.6,a.s);
  // The disc compresses into a single stripe when seen edge-on.
  vCol*=1.-.62*galaxyWeight()*(1.-smoothstep(.0,.34,abs(modelViewMatrix[1].z)));
  float ice=uCrest*step(1.5,fam)*(1.-step(2.5,aR.z));
  float leaf=uTreeW*(1.-step(.5,fam))*smoothstep(.5,1.,a.s);
  float diameter=max(max(raw,1.56*leaf),max(2.45*ink*a.e,max(1.5*arm,1.93*ice)));
  // Sample small hot strokes with a wider footprint, compensating the energy to
  // keep the counters open. No abrupt switch at the density or device pixel boundary.
  vCol*=mix(1.,clamp(raw/max(2.45,raw),.5,1.),a.e);
  vCol*=mix(1.,clamp(raw/max(diameter,.01),.4,1.),max(max(arm*.85,ice*.75),leaf*.66));
  gl_PointSize=min(diameter,22.);if(a.s<.02)gl_Position=vec4(2.,2.,2.,1.);}`,
`varying vec3 vCol;varying float vSpark,vHot;void main(){vec2 q=gl_PointCoord-0.5;float r=length(q)*2.0;
  float hk=smoothstep(0.7,0.95,vHot);float a=exp(-r*r*6.5)*0.6*(1.0-${(+(Q.get('txh')??0.55)).toFixed(3)}*hk)+smoothstep(0.34,0.0,r)*0.85*(1.0+${(+(Q.get('txc')??0.3)).toFixed(3)}*hk);a+=(exp(-abs(q.x)*60.0)*exp(-abs(q.y)*6.0)+exp(-abs(q.y)*60.0)*exp(-abs(q.x)*6.0))*vSpark*1.1;
  if(a<0.01)discard;
  // light-source gold: white-hot core -> champagne -> saturated amber edge; pigment gold (vHot=0) unchanged
  float m=max(vCol.r,max(vCol.g,vCol.b));vec3 hot=vec3(1.0,0.94,0.84)*m*1.2;vec3 amber=vCol*vec3(1.0,0.8,0.52);
  vec3 c=mix(vCol,mix(amber,hot,smoothstep(0.45,0.05,r)),vHot);gl_FragColor=vec4(c*a,1.0);}`],'add');
body.pts.renderOrder=2;inner.add(body.pts);

