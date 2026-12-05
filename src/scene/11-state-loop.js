//@ state machine, transitions, rotation, camera, render loop and the public window.XmasScene API
// ================= state, transitions, rotation, camera, loop =================
const MODES=['tree','galaxy','g1','g2','g3'];
const S={t:0,mode:'tree',intro:0,yaw:0,pitch:0.04,vy:0,vp:0,drag:false,last:-9,rc:false,ty:0,tp:0.04,front:0,w:[1,0,0,0,0],wv:[0,0,0,0,0],
  snow:Q.get('snow')!=='0',snowK:1,spinK:1,snR:1,snB:0,snT0:0,sP0:new THREE.Vector3(),sV0:new THREE.Vector3(),sQ0:new THREE.Quaternion(),sS0:0,sT0:0,sD:0,sW:2.3,lastStar:new THREE.Vector3(),starVel:new THREE.Vector3(),transitions:0};
const por=()=>innerWidth/innerHeight<0.85;
const DEFP=()=>({tree:0.04,galaxy:por()?0.95:0.6,g1:0,g2:0,g3:0});
const GY=0.35,GP=0.21;// greeting limits: about ±20° yaw, ±12° pitch
const isG=m=>m==='g1'||m==='g2'||m==='g3';
const range=()=>S.mode==='galaxy'?[-0.1,1.45]:(isG(S.mode)?[-GP,GP]:[-0.25,0.5]);
function recenter(full){const m=S.mode;S.tp=DEFP()[m];const front=isG(m)||full;S.ty=front?Math.round(S.yaw/(2*Math.PI))*2*Math.PI:S.yaw;if(isG(m))S.front=S.ty;S.rc=true;S.rcT=S.t;S.rcFull=!!full||isG(m);S.rcFree=false;if(full){S.adir=1;S.spin=0;S.spinUp=true;S.coast=false;}emit('recenter',{full:!!full,mode:m});}
function starSnap(delay,W){S.sP0.copy(star.position);S.sV0.copy(S.starVel).clampLength(0,2.5);S.sQ0.copy(subject.quaternion).multiply(star.quaternion);// world-space orientation
  S.sS0=star.scale.x;S.sT0=S.t;S.sD=delay;S.sW=W;}
// retarget: snapshot every particle where it is right now, then head for state k
function retarget(k,spread=1.5,dur=1.9){for(const pt of PTS)capture(pt,false);U.uT0.value=S.t;U.uTo.value=k;U.uSpread.value=spread;U.uDur.value=dur;starSnap(0,2.3);S.transitions++;}
function setMode(m){if(!MODES.includes(m)||m===S.mode)return;S.mode=m;retarget(MODES.indexOf(m));recenter(false);
  emit('mode',{mode:m});}
function setSnow(on){S.snow=!!on;emit('snow',{snow:S.snow});}
function setSpinSpeed(k){k=Math.max(0,Math.min(2,+k||0));if(k===S.spinK)return;S.spinK=k;S.spinUp=true;emit('spinspeed',{k});}
function setSnowSpeed(k){k=Math.max(0.25,Math.min(2,+k||1));if(k===S.snR)return;S.snB=S.snB+(S.t-S.snT0)*S.snR;S.snT0=S.t;S.snR=k;emit('snowspeed',{k});}
const emit=(t,d)=>dispatchEvent(new CustomEvent('xmas:'+t,{detail:d}));
const cv=renderer.domElement;let px0=0,py0=0,pt0=0;
cv.addEventListener('pointerdown',e=>{S.drag=true;S.rc=false;S.rcFree=false;S.spin=0;S.spinUp=true;S.coast=false;px0=e.clientX;py0=e.clientY;pt0=performance.now();cv.setPointerCapture(e.pointerId);S.last=S.t;});
cv.addEventListener('pointermove',e=>{if(!S.drag)return;const now=performance.now(),dt=Math.max(8,now-pt0)/1000;const G=isG(S.mode);const k=G?0.55:1;
  let dx=(e.clientX-px0)/innerWidth*Math.PI*1.7*k,dy=(e.clientY-py0)/innerHeight*Math.PI*0.9*k;
  if(G){const oy=S.yaw-S.front,op=S.pitch;if(Math.sign(dx)===Math.sign(oy)){if(Math.abs(oy)>GY*1.25)dx=0;else if(Math.abs(oy)>GY)dx*=0.2;}
    if(Math.sign(dy)===Math.sign(op)){if(Math.abs(op)>GP*1.25)dy=0;else if(Math.abs(op)>GP)dy*=0.2;}}
  S.yaw+=dx;S.pitch+=dy;S.vy=S.vy*0.5+dx/dt*0.5;S.vp=S.vp*0.5+dy/dt*0.5;px0=e.clientX;py0=e.clientY;pt0=now;S.last=S.t;});
const endDrag=()=>{if(S.drag&&performance.now()-pt0>90){S.vy=0;S.vp=0;}if(S.drag&&Math.abs(S.vy)>0.3){S.coast=true;S.adir=Math.sign(S.vy);}S.drag=false;S.last=S.t;};
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);cv.addEventListener('dblclick',()=>recenter(true));
// rotation from an external source (Stage 3 gesture tracking) — same limits as a pointer drag
// Stage 3.1: src==='gesture' yields to a pointer drag and to a running view transition (recenter / mode change),
// so a trembling hand can no longer cancel the galaxy's tilt or a greeting's return to the front.
function viewSettling(){if(!S.rc||S.t-(S.rcT||0)>2.5)return false;if(isG(S.mode))return Math.abs(S.front-S.yaw)>0.02||Math.abs(S.pitch)>0.02||Math.abs(S.vy)>0.05||Math.abs(S.vp)>0.05;return (!S.rcFree&&Math.abs(S.ty-S.yaw)>0.03)||Math.abs(S.tp-S.pitch)>0.03;}
// Stage 3.2: in tree / galaxy the transition after a mode change is about pitch; a gesture may already turn the yaw
// (the pitch spring keeps running). A full recenter (R, double-click) and greetings still win completely.
function grab(){S.spin=0;S.spinUp=true;S.coast=false;}
function rotateBy(dx,dy,src){if(src==='gesture'){if(S.drag)return false;if(viewSettling()){if(isG(S.mode)||S.rcFull)return false;S.rcFree=true;S.yaw+=dx;S.vy=0;S.last=S.t;grab();return true;}}
  const G=isG(S.mode);S.rc=false;S.rcFree=false;grab();
  if(G){const oy=S.yaw-S.front,op=S.pitch;if(Math.sign(dx)===Math.sign(oy)){if(Math.abs(oy)>GY*1.25)dx=0;else if(Math.abs(oy)>GY)dx*=0.2;}
    if(Math.sign(dy)===Math.sign(op)){if(Math.abs(op)>GP*1.25)dy=0;else if(Math.abs(op)>GP)dy*=0.2;}}
  S.yaw+=dx;S.pitch+=dy;S.vy=0;S.vp=0;S.last=S.t;return true;}
// Stage 3.1: hand a gesture swipe's angular speed to the existing inertia (rotateBy always zeroes it). Not in greetings.
function fling(vy,vp){if(S.drag||isG(S.mode))return false;vy=+vy||0;
  if(viewSettling()){if(S.rcFull)return false;S.rcFree=true;vp=0;}else S.rc=false;
  S.vy=vy;S.vp=+vp||0;S.last=S.t;S.spin=0;S.spinUp=true;S.coast=true;if(Math.abs(vy)>0.3)S.adir=Math.sign(vy);return true;}
function fit(rx,ry,rz){const a=camera.aspect;return Math.max(ry/(tanV*0.88),rx/(tanV*a*0.9))+rz*0.6;}
function frame(){const a=innerWidth/innerHeight;camera.aspect=a;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
  U.uVH.value=renderer.getDrawingBufferSize(new THREE.Vector2()).y/(2*tanV);U.uAsp.value=a;}
let rsT=null,lastPor=null;addEventListener('resize',()=>{frame();const p=por();if(p!==lastPor){clearTimeout(rsT);rsT=setTimeout(()=>{lastPor=p;buildGreets();if(isG(S.mode))retarget(MODES.indexOf(S.mode),0.6,1.4);},150);}});
const piv=new THREE.Vector3(),tmpv=new THREE.Vector3(),camDir=new THREE.Vector3(),qInv=new THREE.Quaternion(),qTmp=new THREE.Quaternion(),eTmp=new THREE.Euler();
function starTarget(k){if(k===0)return [STAR,1.2];if(k===1)return [GS,1.4];const g=GST[k-2];return [g.pos,g.scale];}
function update(dt){S.t+=dt;const t=S.t;S.intro=Math.min(1,S.intro+dt/5);
  const mi=MODES.indexOf(S.mode);
  // view weights: a critically damped spring per state, continuous under interruption
  const om=2.3;for(let k=0;k<5;k++){const tg=k===mi?1:0;const a=om*om*(tg-S.w[k])-2*om*S.wv[k];S.wv[k]+=a*dt;S.w[k]+=S.wv[k]*dt;}
  const w=S.w.map(clamp01);const wsum=w.reduce((a,b)=>a+b,0)||1;const wn=w.map(x=>x/wsum);const eg=wn[2]+wn[3]+wn[4];
  // rotation: free for tree and galaxy; greetings get a small springy range that returns to the front
  const G=isG(S.mode);
  // re-centring uses a critically damped spring on (yaw, pitch) so it starts from the current angular velocity: no kink
  const spring=(ty,tp,om)=>{S.vy+=(om*om*(ty-S.yaw)-2*om*S.vy)*dt;S.vp+=(om*om*(tp-S.pitch)-2*om*S.vp)*dt;S.yaw+=S.vy*dt;S.pitch+=S.vp*dt;};
  if(!S.drag){if(G){if(S.t-S.last>0.35||S.rc)spring(S.front,0,2.6);else{S.vy*=Math.exp(-6*dt);S.vp*=Math.exp(-6*dt);S.yaw+=S.vy*dt;S.pitch+=S.vp*dt;}}
    else if(S.rc&&S.rcFree){S.yaw+=S.vy*dt;S.vy*=Math.exp(-2.0*dt);S.vp+=(2.8*2.8*(S.tp-S.pitch)-2*2.8*S.vp)*dt;S.pitch+=S.vp*dt;
      if(Math.abs(S.tp-S.pitch)<0.002&&Math.abs(S.vp)<0.01){S.rc=false;S.rcFree=false;}}
    else if(S.rc){spring(S.ty,S.tp,2.8);if(Math.abs(S.ty-S.yaw)<0.002&&Math.abs(S.tp-S.pitch)<0.002&&Math.abs(S.vy)<0.01)S.rc=false;}
    else{S.yaw+=S.vy*dt;S.pitch+=S.vp*dt;S.vy*=Math.exp(-2.0*dt);S.vp*=Math.exp(-3.0*dt);
      // Stage 3.2: the idle spin follows the last spin direction; after input it fades in instead of switching on, and a coast
      // hands over to it once it has slowed to about the spin speed (no stop, no jump, no reversal). Without input it is
      // exactly the Stage 2.1 spin (same frames).
      const au=(S.mode==='galaxy'?0.05:0.12)*(S.adir||1)*S.spinK;
      const handover=S.coast&&Math.sign(S.vy)===Math.sign(au)&&Math.abs(S.vy)<Math.abs(au)*3;
      const want=(t-S.last>2.5&&Math.abs(S.vy)<0.2)||handover?au:0;
      if(!S.spinUp||S.spin==null)S.spin=want;
      else{S.spin+=(want-S.spin)*(1-Math.exp(-dt/0.8));if(want!==0&&Math.abs(want-S.spin)<0.002){S.spin=want;S.spinUp=false;S.coast=false;}else if(S.spinK===0&&Math.abs(S.spin)<0.002)S.spin=0;}
      S.yaw+=S.spin*dt;}
    if(!G&&!S.rc){const [lo,hi]=range();if(S.pitch<lo)S.pitch+=(lo-S.pitch)*(1-Math.exp(-6*dt));if(S.pitch>hi)S.pitch+=(hi-S.pitch)*(1-Math.exp(-6*dt));}}
  else if(!G){const [lo,hi]=range();S.pitch=Math.max(lo-0.15,Math.min(hi+0.15,S.pitch));}
  U.uT.value=t;U.uIntro.value=S.intro;U.uGw.value=eg;U.uTreeW.value=clamp01(wn[0]);
  // Stage 1.7: each state has its own light mood (exposure, bloom, gain, emitter halo), blended by the same view weights
  {const M=[MOOD.tree,MOOD.galaxy,MOOD.greet];const w3=[wn[0],wn[1],eg];const mix=i=>w3[0]*M[0][i]+w3[1]*M[1][i]+w3[2]*M[2][i];
   renderer.toneMappingExposure=mix(0);bloom.strength=mix(1);bloom.radius=mix(2);bloom.threshold=mix(3);U.uGain.value=Q.get('gain')?+Q.get('gain'):mix(4);U.uHalo.value=mix(5);}
  S.snowK+=((S.snow?1:0)-S.snowK)*(1-Math.exp(-2.5*dt));U.uSnow.value=S.snowK;
  U.uSnT.value=S.snB+(t-S.snT0)*S.snR;snow.visible=S.snow||S.snowK>0.001;
  const p=S.pitch,cp=Math.abs(Math.cos(p)),sp=Math.abs(Math.sin(p));
  const gR=por()?6.9:8.0;const D=[fit(3.35,4.45*cp+3.3*sp,1.2),fit(gR,gR*sp*0.95+1.0*cp,1.6)];const PV=[TP,GS];
  for(let v=0;v<3;v++){const b=GB[v];D.push(fit(b.hw,b.hh*cp+b.hd*sp,b.hd));PV.push(new THREE.Vector3(0,b.cy,0));}
  let d=0;piv.set(0,0,0);for(let k=0;k<5;k++){d+=wn[k]*D[k];piv.addScaledVector(PV[k],wn[k]);}
  U.uPivot.value.copy(piv);subject.position.copy(piv);inner.position.copy(piv).negate();subject.rotation.set(S.pitch,S.yaw,0,'XYZ');
  camera.position.set(piv.x+0.1*Math.sin(t*0.07)*(1-eg),piv.y+0.05*Math.sin(t*0.11)*(1-eg),piv.z+d);camera.lookAt(piv);
  if(window.__camOv){const o=window.__camOv;camera.position.set(...o.pos);camera.lookAt(...o.look);}
  camera.updateMatrixWorld();subject.updateMatrixWorld(true);camera.getWorldDirection(camDir);
  // star: snapshot -> target, same path family as the particles; always turned towards the viewer with a slow sway
  const [tp,ts]=starTarget(U.uTo.value);const Wst=S.sD+S.sW;const u=clamp01((t-S.sT0)/Wst);const a0=S.sD/Wst;const b=ease(clamp01((u-a0)/(1-a0)));
  const drift=S.sP0.clone().addScaledVector(S.sV0,Wst*u*(1-u)*(1-u));const spos=drift.lerp(tp,b);const L=S.sP0.distanceTo(tp);
  spos.add(new THREE.Vector3(0,0.9,0.6).multiplyScalar(Math.sin(Math.PI*b)*Math.min(1,L/4)));
  S.starVel.subVectors(spos,star.position).divideScalar(Math.max(dt,1e-3));if(t-S.sT0<dt*1.5)S.starVel.copy(S.sV0);star.position.copy(spos);
  const ssc=THREE.MathUtils.lerp(S.sS0,ts,b);star.scale.setScalar(Math.max(ssc,1e-4));
  qInv.copy(subject.quaternion).invert();
  // Stage 4.2 target orientation (world): hybrid = camera-friendly front that takes a bounded share of the subject's turn and
  // tilt; crest = rigid in the subject frame, spinning in its plane with the crest's band. Blended by the crest's view weight.
  // Stage 4.4: in the crest the star and the snowflake are one structure: no spin of its own, rigid in the crest's frame,
  // so it turns only when the whole view turns. Elsewhere unchanged (Stage 4.2 hybrid). Blended by the crest's view weight.
  {const wc=clamp01(wn[4]);const dp=DEFP();const refP=wn[0]*dp.tree+wn[1]*dp.galaxy;
   qTmp.setFromEuler(eTmp.set(STARO.pitchK*(S.pitch-refP)+0.03*Math.sin(t*0.37),STARO.yawK*Math.sin(S.yaw)+0.08*Math.sin(t*0.3),0,'XYZ'));
   if(wc>0.0005)qTmp.slerp(subject.quaternion,wc);}
  star.quaternion.copy(qInv).multiply(S.sQ0.clone().slerp(qTmp,b));
  let echo=0;if(wn[3]>0.01){const L=U.uG2L.value,sx=GST[1].pos?GST[1].pos.x:L.y;for(let i=0;i<2;i++){const ph=((t*0.085+i*0.5)%1+1)%1;const hx=L.x-0.4+(L.y+0.45-(L.x-0.4))*ph;
    echo+=Math.exp(-Math.pow((hx-sx)/0.7,2))*Math.min(1,ph/0.1)*Math.min(1,(1-ph)/0.12);}}
  const pulse=Math.pow(0.5+0.5*Math.sin(t*0.9),3)*(wn[4]*0.9+0.25)+wn[3]*0.8*echo;for(const m of STAR_MATS)m.uniforms.uPulse.value=pulse;
  const sw=star.getWorldPosition(tmpv);const vis=clamp01(ssc/0.6);
  glow.position.copy(sw).addScaledVector(camDir,0.5);glow.quaternion.copy(camera.quaternion);glow.scale.setScalar(ssc*(2.8+0.1*Math.sin(t*1.3)));
  haloMat.uniforms.uO.value=(0.85+0.3*pulse)*vis*STAR_HALO;haloMat.uniforms.uRays.value=(0.55+0.25*pulse)*vis*STAR_HALO;haloMat.uniforms.uRot.value=t*0.03;
  floorM.material.uniforms.uK.value=wn[0]*S.intro;}
function draw(){composer.render();}
function setQuality(q){const pr=Math.max(0.5,Math.min(3,q.pr||1));renderer.setPixelRatio(pr);composer.setPixelRatio(pr);frame();
  const dn=Math.max(0.2,Math.min(1,q.density==null?1:q.density));body.dgeo.setDrawRange(0,Math.round(NN*dn));emit('quality',{pr,density:dn});}
let last=performance.now(),manual=false;
const fpsEl=DEV&&Q.get('fps')==='1'?Object.assign(document.body.appendChild(document.createElement('div')),{className:'note',style:'top:30px'}):null;let fN=0,fT=performance.now();
function loop(now){if(!manual){const dt=Math.min(0.05,(now-last)/1000);last=now;update(dt);draw();
  if(fpsEl){fN++;if(now-fT>500){fpsEl.textContent=`${(fN*1000/(now-fT)).toFixed(1)} fps · ${LITE?'轻量档':'全量档'} ${NN} 粒子 · ${renderer.getPixelRatio()}x`;fN=0;fT=now;}}}requestAnimationFrame(loop);}
setPal(Q.get('pal')||'emerald');frame();lastPor=por();setSnow(S.snow);
// probe: read the current local positions of a particle type (verification only)
function probe(pt,stride=1){const rt=mkRT(pt.W,pt.H);const prev=renderer.getRenderTarget();pt.capMat.uniforms.uMode.value=0;renderer.setRenderTarget(rt);renderer.render(pt.capScene,capCam);
  const buf=new Float32Array(pt.W*pt.H*4);renderer.readRenderTargetPixels(rt,0,0,pt.W,pt.H,buf);renderer.setRenderTarget(prev);rt.dispose();const out=[];for(let i=0;i<pt.n;i+=stride)out.push(buf[i*4],buf[i*4+1],buf[i*4+2],buf[i*4+3]);return out;}
loadMasks().then(()=>{buildGreets();
  // intro: seed every particle on the trunk axis and grow the tree from there
  for(const pt of PTS)capture(pt,true);U.uT0.value=0;U.uTo.value=0;U.uSpread.value=6.0;U.uDur.value=2.4;
  star.position.copy(STAR);star.scale.setScalar(1e-4);S.sP0.copy(STAR);S.sS0=0;S.sT0=0;S.sD=6.2;S.sW=1.6;
  if(Q.get('skip')==='1'){U.uT0.value=-100;S.sT0=-100;S.intro=1;}
  requestAnimationFrame(loop);
  window.XmasScene={MODES:MODES.slice(),
    palettes:Object.fromEntries(Object.entries(PAL).map(([k,p])=>[k,{...p}])),
    setMode,get mode(){return S.mode;},setPalette:setPal,setColors,get palette(){return palKey;},
    setSnow,get snow(){return S.snow;},setSpinSpeed,get spinSpeed(){return S.spinK;},setSnowSpeed,get snowSpeed(){return S.snR;},recenter(full=true){recenter(full);},rotateBy,fling,get yawVelocity(){return S.vy;},get dragging(){return S.drag;},get viewSettling(){return viewSettling();},
    setQuality,info:{lite:LITE,particles:NN,maxPixelRatio:devicePixelRatio},get pixelRatio(){return renderer.getPixelRatio();},
    get greeting(){return isG(S.mode);},canvas:cv};
  emit('ready',{});
  if(DEV)window.__cap={manual(v){manual=v;},step(nf,dt){for(let i=0;i<nf;i++)update(dt);draw();},adv(nf,dt){for(let i=0;i<nf;i++)update(dt);},draw,mode:setMode,S,U,set(o){Object.assign(S,o);},pal:setPal,frame,recenter,setSnow,
    view(y,p){S.yaw=y;S.pitch=p;S.vy=0;S.vp=0;S.rc=false;S.last=S.t+1e4;if(isG(S.mode))S.front=0;},spin(vy,vp){S.vy=vy;S.vp=vp;S.rc=false;S.last=S.t;},
    drag(dy,dp){S.drag=true;S.yaw+=dy;S.pitch+=dp;S.last=S.t;},release(){S.drag=false;S.last=S.t;},
    probe(name,stride){return probe(PTS.find(p=>p.name===name),stride);},star(){return star.position.toArray();},
    innerMatrix(){return inner.matrixWorld.elements.slice();},
    g1Clear(){return g1Clear();},starInfo(){const q=new THREE.Quaternion();star.getWorldQuaternion(q);const s=subject.quaternion;return {star:q.toArray(),subject:s.toArray(),local:star.quaternion.toArray(),phi:STARO.phi,pos:star.position.toArray(),scale:star.scale.x};},
    objs:{glow,star,sky,floorM,snow,bloom,body:body.pts,light:light.pts,jewel:jewel.pts,renderer},counts:{body:NN,emerald:FAM[0].length,gold:FAM[1].length,frost:FAM[2].length,lights:NL,jewels:NJ,floatRT:FT===THREE.FloatType}};window.__ready=true;});
}
