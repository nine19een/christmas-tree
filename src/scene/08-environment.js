//@ night sky, floor halo, snowfall
// ---------- environment (independent of the body): night sky, faint floor halo ----------
const sky=new THREE.Mesh(new THREE.SphereGeometry(300,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{cTop:PU.cTop,cBot:PU.cBot,cHaze:PU.cHaze,uT:U.uT,uIntro:U.uIntro},
 vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform vec3 cTop,cBot,cHaze;uniform float uT,uIntro;varying vec3 vD;float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
 void main(){float h=vD.y;float dh=(h+.03)/.14;vec3 c=mix(cBot,cTop,smoothstep(-.2,.75,h))+cHaze*exp(-dh*dh)*.4;
  vec3 g=vD*160.0;vec3 cell=floor(g);float s=hs(cell);float d=length(fract(g)-0.5);float st=step(0.9965,s)*smoothstep(0.32,0.0,d)*smoothstep(-0.05,0.3,h);
  c+=vec3(0.75,0.82,0.95)*st*(0.25+0.25*sin(uT*(0.5+s*2.0)+s*90.0))*uIntro;
  c+=(hs(vec3(gl_FragCoord.xy,uT))-0.5)/255.0*1.5;gl_FragColor=vec4(c,1.0);}`}));scene.add(sky);
const floorM=new THREE.Mesh(new THREE.CircleGeometry(12,96),new THREE.ShaderMaterial({uniforms:{cEm1:PU.cEm1,cHaze:PU.cHaze,uK:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform vec3 cEm1,cHaze;uniform float uK;varying vec3 vP;void main(){float d=length(vP.xy);vec3 c=(cEm1*0.5*exp(-d*d*0.18)+cHaze*0.35*exp(-d*0.4))*uK;gl_FragColor=vec4(c,1.0);}`}));
floorM.rotation.x=-Math.PI/2;floorM.position.y=Y0+0.05;inner.add(floorM);

// ---------- snowfall: camera-space volume, so it never turns with the subject ----------
const NSN=LITE?650:1400;const snowGeo=new THREE.BufferGeometry();{const a=new Float32Array(NSN*4),b=new Float32Array(NSN*4);
  for(let i=0;i<NSN;i++){const layer=rand();const depth=layer<0.035?2.6+3.0*rand():(layer<0.35?6+10*rand():16+34*rand());a.set([rand(),rand(),depth,rand()],i*4);b.set([rand(),rand(),rand(),rand()],i*4);}
  snowGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NSN*3),3));snowGeo.setAttribute('aA',new THREE.BufferAttribute(a,4));snowGeo.setAttribute('aB',new THREE.BufferAttribute(b,4));}
const tanV=Math.tan(THREE.MathUtils.degToRad(16));
const snowMat=new THREE.ShaderMaterial({uniforms:{uT:U.uSnT,uVH:U.uVH,uAsp:U.uAsp,uSnow:U.uSnow,uGw:U.uGw,uIntro:U.uIntro,uTan:{value:tanV}},transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`attribute vec4 aA,aB;uniform float uT,uVH,uAsp,uSnow,uGw,uIntro,uTan;varying float vA,vBl,vK,vR;
 void main(){float z=aA.z;float hh=z*uTan*1.15,hw=hh*uAsp*1.1;float fall=0.32+0.3*aB.x;
  float y=(fract(aA.y-uT*fall/(2.0*hh))*2.0-1.0)*hh;float x=(aA.x*2.0-1.0)*hw+0.25*sin(uT*(0.3+0.3*aB.y)+aB.z*20.0)+0.12*sin(uT*0.11+aB.w*6.0)*z*0.05;
  vec4 mv=vec4(x,y,-z,1.0);gl_Position=projectionMatrix*mv;float near=smoothstep(6.0,2.5,z);vBl=near;
  float sz=(0.022+0.026*aB.w)*(1.0+1.3*near);gl_PointSize=clamp(sz*uVH/z,0.0,48.0);
  vec2 sc=gl_Position.xy/gl_Position.w;float cen=1.0-smoothstep(0.25,0.85,length(sc*vec2(1.0,1.3)));
  vA=${(+(Q.get('snowk')||1.0)).toFixed(3)}*uSnow*uIntro*(0.35+0.5*aB.z)*smoothstep(52.0,20.0,z)*mix(1.0,0.22,near)*(1.0-uGw*0.55*cen*smoothstep(10.0,4.0,z));
  vK=step(0.82,aB.y)*(1.0-near)*step(5.5,gl_PointSize);vR=aB.x*6.2832+uT*(0.2+aB.z*0.4);}`,
 fragmentShader:`varying float vA,vBl,vK,vR;void main(){vec2 q=gl_PointCoord-0.5;float r=length(q)*2.0;
  float a=mix(smoothstep(1.0,0.15,r),smoothstep(1.0,0.6,r)*0.5+0.5*smoothstep(1.0,0.0,r),vBl);
  if(vK>0.5){float an=atan(q.y,q.x)+vR;float arms=pow(abs(cos(3.0*an)),18.0)*smoothstep(1.0,0.2,r);a=max(a*0.45,arms*0.9+smoothstep(0.25,0.0,r));}
  a*=vA;if(a<0.004)discard;gl_FragColor=vec4(vec3(0.86,0.92,1.0)*a*0.75,a);}`});
const snow=new THREE.Points(snowGeo,snowMat);snow.frustumCulled=false;snow.renderOrder=10;camera.add(snow);

