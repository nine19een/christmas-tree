//@ garland bulbs and glints
// ================= lights: garland bulbs and glints =================
const lg=new THREE.BufferGeometry();{const p=new Float32Array(NL*3),a=new Float32Array(NL*4),s1=new Float32Array(NL*4),s2=new Float32Array(NL*4),id=new Float32Array(NL*2),gl=new Float32Array(NL*4);
  lights.forEach((l,i)=>{p.set([l[0],l[1],l[2]],i*3);a.set([l[3],l[4],l[5],0],i*4);s1.set([rand(),rand(),rand(),rand()],i*4);s2.set([rand(),rand(),rand(),rand()],i*4);id.set([i,0],i*2);
    if(rand()<0.85)galArm(gl,i,0,0.35);else galBulge(gl,i);});
  lg.setAttribute('position',new THREE.BufferAttribute(p,3));lg.setAttribute('aA',new THREE.BufferAttribute(a,4));lg.setAttribute('aS1',new THREE.BufferAttribute(s1,4));lg.setAttribute('aS2',new THREE.BufferAttribute(s2,4));
  lg.setAttribute('aId',new THREE.BufferAttribute(id,2));lg.setAttribute('aGal',new THREE.BufferAttribute(gl,4));}
const LGr=attachGreet(lg,NL);
const LIT=`attribute vec4 aA,aS1,aS2,aGal;
ST stateOf(float k,float t){ST o=ST(vec3(0.),0.,0.,0.);float tw=0.5+0.5*sin(t*(0.8+aS1.y*1.8)+aS1.z*40.0);
  if(k<0.5){o.p=position;
    // Stage 1.6: the garland brightens as the body's rising wave passes, plus a slow shimmer along each strand
    if(aA.z>-0.5){float wave=garlandWave(aA.x,t);float sh=0.5+0.5*sin(aA.y*70.0-t*1.1+aA.z*2.0);
      o.b=${(+(Q.get('gb')||0.58)).toFixed(3)}+0.16*tw+0.12*sh+0.85*wave;o.s=0.95+0.25*aS1.y;}
    else{o.b=0.08+0.85*pow(tw,8.0);o.s=0.55;}}
  else if(k<1.5){float br,fade;o.p=galaxyPos(aGal,t,aS1.z,br,fade);float arm=1.-step(16.,aGal.x);
    o.b=(.45+.55*tw)*fade*(.60+.40*arm);
    o.s=(.8+.44*portrait()*arm)*fade+1e-4;}
  else{vec4 G=gSel(k);float role=rSel(k);vec3 p=G.xyz;o.s=0.8+0.3*aS1.y;
    if(role>2.5){o.b=0.08+0.15*tw;o.s=0.6;}
    else if(role>0.5&&role<1.5){o.b=(k>2.5&&k<3.5)?(.22+.38*pow(tw,3.0))*(1.0+0.3*sweepX(p,t,0.8)):(.32+.67*pow(tw,3.0))*(1.+.48*sweepX(p,t,k<2.5?1.25:0.8))*(k>3.5?0.7:1.0)*(k<2.5?uG1t.y:1.0);o.s=0.7*(k<2.5?uG1t.x:1.0);}
    else if(k<2.5||(k>3.5&&role<0.5)){vec2 c=vec2(0.0,k<2.5?uGC.x:uGC.y);float a=atan(p.y-c.y,p.x-c.x);o.b=0.3+0.2*tw+1.3*pow(0.5+0.5*cos(a-t*0.42),12.0);}
    else if(k>3.5){vec2 c=vec2(0.0,uGC.y);float rr=length(p.xy-c);o.b=0.22+0.3*tw+0.5*radialWaves(rr,t,uGC.w);o.s*=0.85;}
    else{float gy=p.y-uGC.z;float tph=clamp((role-0.05)/0.35,0.0,1.0);float br=0.5+0.5*sin(t*(0.42+0.3*tph)+tph*6.2832+gy*0.9);
      float rise=pow(0.5+0.5*sin(gy*2.4-t*(0.5+0.3*tph)+tph*12.0),5.0);float drift=0.5+0.5*sin(p.x*0.5-t*0.25);
      o.b=0.18+0.3*tw+0.7*br+1.0*rise+0.2*drift+0.35*sweepX(p,t,0.8);}
    if(k<2.5&&role<.5&&p.y<uGC.x-1.68)o.b*=smoothstep(.9,1.53,abs(p.x));
    if(k>2.5&&k<3.5&&role<.5)o.b*=.82;
    o.p=p;}
  return o;}
float delayOf(float k){if(k<0.5)return 0.15+0.6*aA.x+0.1*aS1.w;if(k<1.5)return 0.2+0.4*aS1.w;return gSel(k).w*1.15+0.06*aS1.w;}
vec3 seedPos(){return vec3(0.0,position.y,0.0);}
`;
const light=particleType('lights',lg,NL,LIT,[`varying vec3 vCol;varying float vSpark;
void main(){ST a=cur(uT);vec3 c=mix(cWarm,mix(cGold,vec3(1.0),0.35),step(0.82,aS2.y));
  // Stage 1.6: in the tree the garland wraps the cone, so bulbs behind it dim and bulbs bunched at the silhouette edges are calmed
  vec3 rad=normalize(mat3(modelViewMatrix)*vec3(a.p.x,0.0,a.p.z)+1e-5);float nz=rad.z;float front=smoothstep(-0.6,0.45,nz);float limb=pow(1.0-abs(nz),4.0);
  float att=mix(.215,1.,front)*(1.0-0.5*limb);
  vCol=c*a.b*uGain*mix(1.0,att,uTreeW);vSpark=step(0.93,aS2.y)*clamp(a.b-0.6,0.0,1.0);
  vec4 mv=modelViewMatrix*vec4(a.p,1.0);gl_Position=projectionMatrix*mv;float arm=5.*galaxyWeight()*(1.-step(16.,aGal.x));
  float strand=9.7*uTreeW*step(-.5,aA.z);
  float raw=.136*a.s*uVH/max(.5,-mv.z);
  gl_PointSize=clamp(raw,min(44.,max(arm,strand)*a.s),44.);
  vCol*=mix(1.,clamp(raw/max(gl_PointSize,.01),.63,1.),uTreeW*.84);
  if(a.s<0.02)gl_Position=vec4(2.0,2.0,2.0,1.0);}`,
`uniform float uHalo;uniform vec3 cWarm;varying vec3 vCol;varying float vSpark;void main(){vec2 q=gl_PointCoord-0.5;float r=length(q)*2.0;
  // Stage 1.7 bulb: white-hot core, champagne body, and a soft amber halo of its own (warmth comes from the light, not from a wash)
  float core=smoothstep(0.13,0.0,r);float body=smoothstep(0.3,0.0,r);body=body*body;float halo=exp(-r*r*5.0)*0.13*uHalo*smoothstep(1.0,0.6,r);
  float m=max(vCol.r,max(vCol.g,vCol.b));// A cool lamp casts a pearl halo. Keep the warm presets clear of white spill.
  float cool=clamp((cWarm.b-cWarm.r)*3.6,0.,1.);
  vec3 white=mix(vec3(1.,.95,.86),vec3(.91,.97,1.),cool);
  vec3 edge=mix(vec3(1.,.78,.5),vec3(.69,.86,1.),cool);
  vec3 c=vCol*body*.75+white*m*core*1.05+vCol*edge*halo;
  c+=vCol*(exp(-abs(q.x)*70.0)*exp(-abs(q.y)*6.5)+exp(-abs(q.y)*70.0)*exp(-abs(q.x)*6.5))*vSpark*0.8;
  if(max(c.r,max(c.g,c.b))<0.004)discard;gl_FragColor=vec4(c,1.0);}`],'add');
light.pts.renderOrder=3;inner.add(light.pts);

