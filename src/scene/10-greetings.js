//@ the three greeting compositions (wreath, winter night, crest)
// ================= greetings: compositions made by assigning each family to its natural role =================
// roles: 0 composition, 1 lettering, 2 ribbon, 3 surplus halo
const MK={};
async function loadMasks(){for(const k of Object.keys(MASKS)){const im=new Image();im.src=MASKS[k];await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
  const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data;const W=c.width,Hh=c.height;const on=(x,y)=>x>=0&&y>=0&&x<W&&y<Hh&&d[(y*W+x)*4]>127;
  const fill=[],edge=[];for(let y=0;y<Hh;y++)for(let x=0;x<W;x++)if(on(x,y)){fill.push(x,y);if(!on(x+1,y)||!on(x-1,y)||!on(x,y+1)||!on(x,y-1))edge.push(x,y);}
  MK[k]={w:W,h:Hh,fill:new Uint16Array(fill),edge:new Uint16Array(edge)};}}
let gr=1;const grand=()=>(gr=(gr*16807)%2147483647)/2147483647;
const shuffle=(arr,seed)=>{gr=seed;const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(grand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const FS=[shuffle(FAM[0],7),shuffle(FAM[1],8),shuffle(FAM[2],9)];const PLs=shuffle([...Array(NL).keys()],11),PJs=shuffle([...Array(NJ).keys()],13);
const LD=new THREE.Vector3(-0.45,0.5,0.75).normalize();
let V=0;
const setB=(i,x,y,z,d,role,sh)=>{BG.G[V].set([x,y,z,d],i*4);BG.R[i*3+V]=role;BG.Hh[i*3+V]=sh;};
const setL=(i,x,y,z,d,role)=>{LGr.G[V].set([x,y,z,d],i*4);LGr.R[i*3+V]=role;};
const setJ=(i,p,s,d)=>{JG.G[V].set([p.x,p.y,p.z,d],i*4);JG.Hh[i*3+V]=s;};
const hh2=k=>{const x=Math.sin(k*91.345+7.13)*43758.5453;return x-Math.floor(x);};
const aura=(i,b)=>{const a=hh2(i)*6.2832,rr=b.hw*(0.95+0.75*Math.pow(hh2(i+0.3),0.7)),z=-0.8-3.2*hh2(i+0.6);setB(i,Math.cos(a)*rr*1.05,b.cy+Math.sin(a)*rr*b.hh/b.hw,z,0.3+0.2*hh2(i+0.9),3,0.55+0.45*hh2(i+0.1));};
const auraL=(i,b)=>{const a=hh2(i+0.5)*6.2832,rr=b.hw*(1.0+0.7*hh2(i+0.8));setL(i,Math.cos(a)*rr,b.cy+Math.sin(a)*rr*b.hh/b.hw,-1-3*hh2(i+0.2),0.35,3);};
function textPt(M,cx,cy,w,z0,T){const s=w/M.w;let px,py,z,sh;
  if(grand()<0.52){const i=Math.floor(grand()*M.edge.length/2);px=M.edge[2*i]+grand();py=M.edge[2*i+1]+grand();if(grand()<0.5){z=z0+T/2;sh=1.25;}else{z=z0+T/2-grand()*T;sh=0.6+0.25*grand();}}
  else{const i=Math.floor(grand()*M.fill.length/2);px=M.fill[2*i]+grand();py=M.fill[2*i+1]+grand();if(grand()<0.78){z=z0+T/2;sh=0.95;}else{z=z0-T/2;sh=0.45;}}
  return {x:cx+(px-M.w/2)*s,y:cy-(py-M.h/2)*s,z,u:px/M.w,sh};}
function torPt(cx,cy,R,a,rt,m){return new THREE.Vector3(cx+Math.cos(a)*(R+Math.sin(m)*rt),cy+Math.sin(a)*(R+Math.sin(m)*rt),Math.cos(m)*rt);}
const angD=(cx,cy)=>(x,y)=>{const a=Math.atan2(y-cy,x-cx);return Math.abs(((a-Math.PI/2)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)/Math.PI;};
function wreath(idx,cx,cy,R,tube,delayOf,frostIdx){const per=40;let k=0;const n=new THREE.Vector3(),dir=new THREE.Vector3(),side=new THREE.Vector3(),p=new THREE.Vector3();const nS=Math.ceil(idx.length/per);const tips=[];
  for(let s=0;s<nS;s++){const a=grand()*6.2832,m=(grand()*2-1)*Math.PI*0.9;const out=new THREE.Vector3(Math.cos(a),Math.sin(a),0),tan=new THREE.Vector3(Math.sin(a),-Math.cos(a),0);
    n.copy(out).multiplyScalar(Math.sin(m)).add(new THREE.Vector3(0,0,Math.cos(m))).normalize();const base=new THREE.Vector3(cx,cy,0).addScaledVector(out,R).addScaledVector(n,tube*(0.1+0.55*Math.sqrt(grand())));
    dir.copy(tan).multiplyScalar(0.95).addScaledVector(n,0.22).add(new THREE.Vector3(grand()-0.5,grand()-0.5,grand()-0.5).multiplyScalar(0.25)).normalize();side.crossVectors(dir,n).normalize();
    const L=tube*(0.8+0.8*grand());const lit=Math.max(0,n.dot(LD));const d=delayOf(a);
    for(let j=0;j<per&&k<idx.length;j++,k++){const t=Math.pow(grand(),0.8);const sd=grand()<0.5?-1:1;p.copy(base).addScaledVector(dir,L*t).addScaledVector(side,sd*(0.03+0.05*grand())*(1-0.5*t));
      setB(idx[k],p.x,p.y,p.z,d+0.04*grand(),0,0.45+0.7*lit*(0.4+0.6*t)+0.25*t);}
    tips.push([base.clone().addScaledVector(dir,L),d]);}
  if(frostIdx)frostIdx.forEach((i,k)=>{const T=tips[k%tips.length];setB(i,T[0].x+(grand()-0.5)*0.08,T[0].y+(grand()-0.5)*0.08,T[0].z+(grand()-0.5)*0.06,T[1],0,1.0);});
  return k;}
function catmull(P,n){const out=[];const m=P.length;for(let i=0;i<n;i++){const t=i/(n-1)*(m-1);const k=Math.min(m-2,Math.floor(t)),f=t-k;
  const p0=P[Math.max(0,k-1)],p1=P[k],p2=P[k+1],p3=P[Math.min(m-1,k+2)];const c=(a,b,cc,d)=>0.5*((2*b)+(-a+cc)*f+(2*a-5*b+4*cc-d)*f*f+(-a+3*b-3*cc+d)*f*f*f);
  out.push(new THREE.Vector3(c(p0[0],p1[0],p2[0],p3[0]),c(p0[1],p1[1],p2[1],p3[1]),c(p0[2],p1[2],p2[2],p3[2])));}return out;}
function ribbonPts(idx,P,width,delay0,role=2){const T=new THREE.Vector3(),B=new THREE.Vector3(),zf=new THREE.Vector3(0,0,1);
  idx.forEach(i=>{const u=grand();const k=Math.min(P.length-2,Math.floor(u*(P.length-1)));T.subVectors(P[k+1],P[k]).normalize();B.crossVectors(T,zf).normalize();
    const s=grand()*2-1;const tw=Math.sin(u*25)*0.5;const p=P[k].clone().addScaledVector(B,s*width*0.5*Math.cos(tw)).add(new THREE.Vector3(0,0,s*width*0.5*Math.sin(tw)+0.03*(s*s-0.4)));
    setB(i,p.x,p.y,p.z,delay0+0.4*u,role,(Math.abs(s)>0.82?1.25:0.85)*(0.8+0.3*Math.cos(tw)));});}
const split=(arr,fr)=>{const out=[];let o=0;for(const f of fr){const n=Math.round(arr.length*f);out.push(arr.slice(o,o+n));o+=n;}out.push(arr.slice(o));return out;};
const GST=[{},{},{}],GB=[{},{},{}];
const G1L={land:0.0031277,por:0.0030223,dx:0.045,dy:-0.04,z:0.4},G1I={};// units per mask pixel (= Stage 4.1 lab, 留白 1.10), vertical offset, depth
// projected clearance between the wreath lettering and the wreath's inner silhouette, in world units at the wreath plane
function g1Clear(){const g=G1I;if(!g.M)return null;const M=g.M,s=g.tw/M.w;camera.updateMatrixWorld();inner.updateMatrixWorld(true);
  const P=v=>v.applyMatrix4(inner.matrixWorld).project(camera);const C=P(new THREE.Vector3(0,g.cy,0));const asp=camera.aspect;
  const E=P(new THREE.Vector3(1,g.cy,0));const unit=Math.hypot((E.x-C.x)*asp,E.y-C.y);const NB=360,inR=new Float32Array(NB).fill(1e9);
  for(let k=0;k<720;k++){const a=k/720*6.2832;for(let j=0;j<48;j++){const m=j/48*6.2832;const v=P(torPt(0,g.cy,g.R,a,g.tube,m));
    const dx=(v.x-C.x)*asp,dy=v.y-C.y;const b=Math.floor(((Math.atan2(dy,dx)/6.2832)+1)%1*NB);const d=Math.hypot(dx,dy);if(d<inR[b])inR[b]=d;}}
  let worst=1e9;for(let i=0;i<M.edge.length;i+=6)for(const z of [g.tz+g.T/2,g.tz-g.T/2]){const v=P(new THREE.Vector3(g.tcx+(M.edge[i]-M.w/2)*s,g.tcy-(M.edge[i+1]-M.h/2)*s,z));
    const dx=(v.x-C.x)*asp,dy=v.y-C.y;const b=Math.floor(((Math.atan2(dy,dx)/6.2832)+1)%1*NB);const c=(inR[b]-Math.hypot(dx,dy))/unit;if(c<worst)worst=c;}
  return {clear:+worst.toFixed(3),inner:+(g.R-g.tube).toFixed(3),textW:+g.tw.toFixed(3),textH:+(g.tw*M.h/M.w).toFixed(3)};}
function buildGreets(){const por=innerWidth/innerHeight<0.85;
  // ---------- 1 · wreath and lettering ----------
  V=0;gr=101;{const R=por?2.6:2.7,tube=por?0.5:0.56,cx=0,cy=por?0.55:0.3;const M=MK.wreath;
    // Stage 1.7: in landscape the lettering now sits inside the wreath instead of crossing the ring; brightness and particle size
    // are compensated for the smaller lettering area so the same particles do not crowd into an over-bright blur
    // Stage 4.2: 'Merry' / 'Christmas' in two equal lines inside the wreath, in both orientations, at the Stage 4.1 lab scale
    // '留白 1.10' (lettering reach ≈ inner radius / 1.10); a little nearer the wreath plane so a turned view does not push the
    // outer swashes onto the wreath; brightness and particle size follow the lettering area as in the lab
    const tw=M.w*(por?G1L.por:G1L.land);const tcx=G1L.dx,tcy=cy+G1L.dy,tz=G1L.z,T=0.26;
    {const area=tw*tw*M.h/M.w,ref=5.3*5.3*578/1009;const f=Math.min(1,Math.sqrt(area/ref)*1.05);U.uG1t.value.set(Math.pow(f,0.45),Math.pow(f,0.95));}
    G1I.M=M;G1I.tw=tw;G1I.tcx=tcx;G1I.tcy=tcy;G1I.tz=tz;G1I.T=T;G1I.R=R;G1I.tube=tube;G1I.cy=cy;
    const b=GB[0]=por?{hw:3.4,hh:4.3,hd:1.3,cy:0.15}:{hw:4.3,hh:4.2,hd:1.3,cy:-0.1};U.uGC.value.x=cy;
    const [gw,gaux]=split(FS[0],[0.86]);const [tx,bow,gold2]=split(FS[1],[0.7,0.16]);const [ft,frest]=split(FS[2],[0.35]);
    const used=wreath(gw,cx,cy,R,tube,a=>0.02+0.3*angD(0,0)(Math.cos(a),Math.sin(a)),ft);gw.slice(used).forEach(i=>aura(i,b));
    tx.forEach(i=>{const t=textPt(M,tcx,tcy,tw,tz,T);setB(i,t.x,t.y,t.z,0.32+0.22*t.u,1,t.sh*1.1);});
    const by=cy-R-tube*0.2,bs=por?0.95:1.08;const bowP=[[-0.6,-1.15,0.1],[-0.38,-0.55,0.15],[-0.08,-0.05,0.25],[-0.55,0.38,0.38],[-1.0,0.28,0.32],[-0.95,-0.12,0.25],[-0.45,-0.04,0.3],[0,0,0.38],[0.45,-0.04,0.3],[0.95,-0.12,0.25],[1.0,0.28,0.32],[0.55,0.38,0.38],[0.08,-0.05,0.25],[0.38,-0.55,0.15],[0.62,-1.2,0.1]];
    ribbonPts(bow,catmull(bowP.map(p=>[cx+p[0]*bs,by+p[1]*bs,tube*0.9+p[2]*bs*0.6]),240),0.2,0.2);
    [...gaux,...gold2,...frest].forEach(i=>aura(i,b));
    PLs.forEach((i,k)=>{const f=k/NL;if(f<0.38){const a=f/0.38*6.2832;const p=torPt(cx,cy,R,a,tube*0.95,Math.sin(a*11)*1.2);setL(i,p.x,p.y,p.z+0.03,0.05+0.3*angD(0,0)(Math.cos(a),Math.sin(a)),0);}
      else if(f<0.78){const t=textPt(M,tcx,tcy,tw,tz,T);setL(i,t.x,t.y,tz+T/2+0.02,0.36+0.22*t.u,1);}else auraL(i,b);});
    const groups=[[-Math.PI/2,0.5,12,1.0],[Math.PI*0.78,0.3,8,0.85],[Math.PI*0.22,0.3,8,0.85]];let oi=0;
    for(const [ac,sp,n,s] of groups)for(let k=0;k<n&&oi<NJ;k++,oi++){const a=ac+(grand()-0.5)*sp*2;const p=torPt(cx,cy,R,a,tube*0.8,(grand()-0.5)*1.4);p.z+=0.12;setJ(PJs[oi],p,s*(0.55+0.5*grand())*1.15,0.28+0.15*grand());}
    for(;oi<NJ;oi++){const a=oi/NJ*6.2832*3.1+0.4;const p=torPt(cx,cy,R,a,tube*0.85,(grand()-0.5)*1.6);setJ(PJs[oi],p,0.6,0.25+0.25*grand());}
    GST[0]={pos:new THREE.Vector3(cx,cy+R+tube+0.36,0.15),scale:1.1};}
  // ---------- 2 · lettering above a winter forest (rebuilt: continuous conical volumes, two depth rows) ----------
  V=1;gr=202;const G2S={gap:0.3,scale:0.5};{const M=por?MK.two:MK.line;const tw=por?6.6:10.2,ty=por?2.35:1.55,tz=0.35,T=0.32;const ground=por?-3.55:-2.65;const th=tw*M.h/M.w;U.uGC.value.z=ground;
    const b=GB[1]=por?{hw:3.6,hh:4.6,hd:1.6,cy:0.0}:{hw:5.9,hh:3.4,hd:1.8,cy:-0.1};
    const fract1=x=>x-Math.floor(x);const trees=[];const NTr=por?7:11;const span=por?6.8:11.8;
    for(let k=0;k<NTr;k++){const f=(k+0.5)/NTr;const edge=Math.abs(f-0.5)*2;const back=(k%3===1)||grand()<0.2;
      const z=back?-2.5-grand()*1.3:-0.7+grand()*1.2;trees.push({x:(f-0.5)*span+(grand()-0.5)*span/NTr*0.7,z,h:(por?1.35:1.45)*(0.68+0.62*edge+0.32*grand())*(back?0.85:1.0),f,dim:back?0.72:1.0,ph:grand()});}
    const tr=t=>0.05+0.35*t.ph;U.uG2L.value.set(-tw*0.36,tw*0.42,0,0);const wsum=trees.reduce((a,t)=>a+t.h*t.h,0);const pick=()=>{let r=grand()*wsum;for(const t of trees){r-=t.h*t.h;if(r<=0)return t;}return trees[0];};
    const firPt=(t,shellOnly)=>{const y=1-Math.sqrt(grand());const R=(t.h*0.36*Math.pow(1-y,0.92)+0.025)*(0.88+0.2*Math.pow(fract1(y*4.2+t.ph),1.6));const phi=grand()*6.2832;const shell=shellOnly||grand()<0.74;
      const ridge=1+0.1*Math.sin(phi*7+y*17+t.ph*6)+0.05*Math.sin(phi*13-y*9);const rf=shell?(0.82+0.18*Math.sqrt(grand()))*ridge:Math.sqrt(grand())*0.8;const r=R*rf;
      const yy=ground+0.1+t.h*(0.05+0.95*y)-0.09*rf*R;const n=new THREE.Vector3(Math.cos(phi),0.6,Math.sin(phi)).normalize();
      return [t.x+Math.cos(phi)*r,yy+(grand()-0.5)*0.04,t.z+Math.sin(phi)*r,(0.32+0.85*Math.max(0,n.dot(LD))*(0.4+0.6*rf)+0.25*rf)*t.dim,rf,y];};
    const [fo,gaux]=split(FS[0],[0.88]);const [tx,ul,gold2]=split(FS[1],[0.8,0.1]);const [snowT,ground2,frest]=split(FS[2],[0.3,0.5]);
    fo.forEach(i=>{const t=pick();const p=firPt(t);setB(i,p[0],p[1],p[2],0.16+0.24*t.f+0.12*p[5],tr(t),p[3]);});
    tx.forEach(i=>{const t=textPt(M,0,ty,tw,tz,T);setB(i,t.x,t.y,t.z,0.06+0.5*t.u+0.02*grand(),1,t.sh*1.1);});
    const sw=[];for(let k=0;k<=60;k++){const u=k/60;sw.push([-tw*0.36+u*tw*0.78,ty-th*0.62-0.1*th*Math.sin(u*Math.PI)+0.11*th*Math.sin(u*Math.PI*2.0),tz+0.1]);}
    ribbonPts(ul,catmull(sw,200),0.12,0.35);
    snowT.forEach(i=>{const t=pick();const p=firPt(t,true);setB(i,p[0],p[1]+0.035,p[2],0.2+0.24*t.f+0.12*p[5],tr(t),0.75*t.dim);});
    ground2.forEach(i=>{const x=(grand()-0.5)*(por?8.5:14),z=-5+grand()*6.5;setB(i,x,ground+0.1*Math.sin(x*0.7+z*0.5)+0.03*grand()-0.04,z,0.1+0.25*grand(),0,0.25+0.35*Math.pow(grand(),3));});
    const tops=gold2.slice(0,Math.min(gold2.length,NTr*45));tops.forEach((i,k)=>{const t=trees[k%NTr];const a=grand()*6.2832,r=0.06*Math.pow(grand(),1.5);
      setB(i,t.x+Math.cos(a)*r,ground+0.12+t.h+0.03+Math.sin(a)*r,t.z+0.02,0.3+0.24*t.f,tr(t),1.1*t.dim);});
    [...gaux,...gold2.slice(tops.length),...frest].forEach(i=>aura(i,b));
    PLs.forEach((i,k)=>{const f=k/NL;if(f<0.42){const t=textPt(M,0,ty,tw,tz,T);setL(i,t.x,t.y,tz+T/2+0.02,0.08+0.5*t.u,1);}
      else if(f<0.84){const t=trees[k%NTr];const u=grand();const y=0.08+0.84*u;const R=t.h*0.36*Math.pow(1-y,0.92)+0.03;const a=u*6.2832*2.6+t.ph*6+(grand()-0.5)*0.3;
        setL(i,t.x+Math.cos(a)*R,ground+0.1+t.h*(0.05+0.95*y)-0.1*R,t.z+Math.sin(a)*R,0.25+0.25*t.f,tr(t));}else auraL(i,b);});
    for(let oi=0;oi<NJ;oi++){const t=trees[oi%trees.length];const y=0.12+0.6*grand();const R=t.h*0.36*Math.pow(1-y,0.92);const a=(grand()-0.5)*2.6+Math.PI/2;
      setJ(PJs[oi],new THREE.Vector3(t.x+Math.cos(a)*R,ground+0.1+t.h*(0.05+0.95*y)-0.1*R-0.04,t.z+Math.sin(a)*R),0.34*t.dim+0.06,0.3+0.25*t.f);}
    // Stage 4.2: the star no longer hovers above the lettering; it closes the underline's rising right end, a small flourish
    {const e=sw[sw.length-1],e0=sw[sw.length-4];const dx=e[0]-e0[0],dy=e[1]-e0[1],dl=Math.hypot(dx,dy);
     GST[1]={pos:new THREE.Vector3(e[0]+dx/dl*G2S.gap,e[1]+dy/dl*G2S.gap,e[2]+0.08),scale:G2S.scale};}}
  // ---------- 3 · domed snowflake crest ----------
  V=2;gr=303;{const Rm=por?3.0:3.25,cx=0,cy=0.15;const dome=r=>0.55*Math.max(0,1-Math.pow(r/(0.72*Rm),2));const ad=angD(cx,cy);U.uGC.value.y=cy;U.uGC.value.w=Rm;
    const b=GB[2]={hw:Rm*1.24,hh:Rm*1.24,hd:0.9,cy};
    const flake=()=>{const k=Math.floor(grand()*6);const th=Math.PI/2+k*Math.PI/3;const d=[Math.cos(th),Math.sin(th)],pp=[-d[1],d[0]];const La=0.64*Rm;let x,y,off,half;const r=grand();
      if(r<0.45){const t=grand();half=(0.075*(1-t)+0.025)*Rm;off=(grand()-0.5)*2*half;x=d[0]*t*La+pp[0]*off;y=d[1]*t*La+pp[1]*off;}
      else if(r<0.9){const bi=Math.floor(grand()*3);const t0=[0.32,0.55,0.76][bi],Lb=[0.36,0.27,0.16][bi]*La;const sd=grand()<0.5?-1:1;const ba=th+sd*Math.PI/3;const bd=[Math.cos(ba),Math.sin(ba)];const s=grand();half=0.022*Rm;off=(grand()-0.5)*2*half;
        x=d[0]*t0*La+bd[0]*s*Lb-bd[1]*off;y=d[1]*t0*La+bd[1]*s*Lb+bd[0]*off;}
      else{const a=grand()*6.2832;const hr=0.17*Rm*(0.9+0.1*grand());const hx=Math.floor(a/(Math.PI/3));const a0=hx*Math.PI/3+Math.PI/6,a1=a0+Math.PI/3,f=(a-hx*Math.PI/3)/(Math.PI/3);
        x=hr*(Math.cos(a0)*(1-f)+Math.cos(a1)*f);y=hr*(Math.sin(a0)*(1-f)+Math.sin(a1)*f);half=0.02*Rm;off=0;}
      const rr=Math.hypot(x,y);const bevel=1-Math.min(1,Math.abs(off)/half);return [cx+x,cy+y,dome(rr)+0.25+(grand()-0.5)*0.07*(0.4+bevel),rr/Rm,0.55+0.65*bevel];};
    const [fl,frest]=split(FS[2],[0.92]);const [rt,band,gold2]=split(FS[1],[0.6,0.25]);const [gw,gaux]=split(FS[0],[0.86]);
    fl.forEach(i=>{const p=flake();setB(i,p[0],p[1],p[2],0.02+0.3*p[3],0,p[4]*1.1);});
    rt.forEach(i=>{const t=textPt(MK.ring,cx,cy,Rm*0.86/470*MK.ring.w,0.22,0.18);setB(i,t.x,t.y,t.z,0.3+0.26*ad(t.x,t.y),1,t.sh*1.1);});
    const ring=[];for(let k=0;k<=96;k++){const a=Math.PI/2-k/96*6.2832;ring.push([cx+Math.cos(a)*Rm*0.966,cy+Math.sin(a)*Rm*0.966,0.14]);}ribbonPts(band,catmull(ring,260),0.14,0.15,0);
    const used=wreath(gw,cx,cy,Rm*1.08,Rm*0.1,a=>0.2+0.28*ad(cx+Math.cos(a),cy+Math.sin(a)),null);gw.slice(used).forEach(i=>aura(i,b));
    [...gaux,...gold2,...frest].forEach(i=>aura(i,b));
    PLs.forEach((i,k)=>{const f=k/NL;if(f<0.26){const a=f/0.26*6.2832;setL(i,cx+Math.cos(a)*Rm*0.73,cy+Math.sin(a)*Rm*0.73,0.2,0.25+0.25*ad(cx+Math.cos(a),cy+Math.sin(a)),2);}
      else if(f<0.42){const p=flake();setL(i,p[0],p[1],p[2]+0.04,0.05+0.3*p[3],2);}
      else if(f<0.58){const t=textPt(MK.ring,cx,cy,Rm*0.86/470*MK.ring.w,0.22,0.18);setL(i,t.x,t.y,0.32,0.3+0.26*ad(t.x,t.y),1);}
      else if(f<0.86){const a=grand()*6.2832;const p=torPt(cx,cy,Rm*1.08,a,Rm*0.1,(grand()-0.5)*2.6);setL(i,p.x,p.y,p.z+0.04,0.25+0.28*ad(p.x,p.y),0);}else auraL(i,b);});
    let oi=0;for(let k=0;k<6&&oi<NJ;k++,oi++){const th=Math.PI/2+k*Math.PI/3;setJ(PJs[oi],new THREE.Vector3(cx+Math.cos(th)*Rm*0.68,cy+Math.sin(th)*Rm*0.68,dome(Rm*0.68)+0.4),1.1,0.3);}
    for(let k=0;k<12&&oi<NJ;k++,oi++){const th=Math.PI/2+(k+0.5)*Math.PI/6;const p=torPt(cx,cy,Rm*1.08,th,Rm*0.1,0.2);p.z+=0.1;setJ(PJs[oi],p,0.85,0.4+0.1*grand());}
    for(;oi<NJ;oi++){const th=Math.PI/2+(oi-18)/Math.max(1,NJ-18)*6.2832+0.13;setJ(PJs[oi],torPt(cx,cy,Rm*1.08,th,Rm*0.1,-0.4),0.55,0.45+0.1*grand());}
    GST[2]={pos:new THREE.Vector3(cx,cy,dome(0)+0.45),scale:1.08};}
  for(const X of [BG,LGr,JG]){for(const a of ['aG1','aG2','aG3','aR','aH'])X.geo.attributes[a].needsUpdate=true;}}

