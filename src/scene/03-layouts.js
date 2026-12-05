//@ galaxy, garland and ornament layouts (per-particle targets)
// ---------- galaxy layout parameters (fixed per particle; the shader animates them) ----------
// aGal = (kind*8+arm, s0 | radius, perpendicular offset | azimuth, vertical gauss | polar)
// kinds: 0 arm, 1 gold lane on the arm's inner edge, 2 diffuse disk, 3 bulge, 4 halo
const pickArm=()=>{const u=rand();return u<0.36?0:(u<0.72?2:(u<0.86?1:3));};
const galArm=(o,i,kind,perpS)=>o.set([kind*8+pickArm(),rand(),Math.max(-2.6,Math.min(2.6,gauss()*perpS)),gauss()],i*4);
const galDisk=(o,i)=>o.set([16,1.4+7.8*Math.pow(rand(),0.75),rand(),gauss()],i*4);
const galBulge=(o,i)=>o.set([24,0.5+1.45*Math.pow(rand(),1.4),rand(),rand()*2-1],i*4);
const galHalo=(o,i)=>o.set([32,3.2+8.5*Math.pow(rand(),0.8),rand(),rand()*2-1],i*4);
for(let i=0;i<NN;i++){const fam=bF[i*4];const u=rand();
  if(fam===0){if(u<0.7)galArm(bGal,i,0,1.0);else if(u<0.93)galDisk(bGal,i);else galHalo(bGal,i);}
  else if(fam===1){if(u<0.22)galBulge(bGal,i);else if(u<0.74)galArm(bGal,i,1,1.0);else galDisk(bGal,i);}
  else{if(u<0.5)galArm(bGal,i,0,0.7);else if(u<0.8)galHalo(bGal,i);else galBulge(bGal,i);}}

// ---------- garlands: irregular draped strands (catenary swags between anchor points), plus frond-tip glints ----------
const lights=[];// [x,y,z,h,u,strand]
{const spacing=LITE?0.115:0.075;const nStr=3;
 for(let k=0;k<nStr;k++){let a=k*2.09+rand()*0.6,h=0.9-0.04*k;const pts=[];
   while(h>0.07){const a2=a+0.85+0.8*rand(),h2=Math.max(0.05,h-(0.055+0.065*rand()));const sag=0.18+0.22*rand();
     for(let f=0;f<1;f+=0.02){const aa=a+(a2-a)*f,hh=h+(h2-h)*f;const r=env(hh)*(1.0-0.05*Math.sin(Math.PI*f))+0.05;
       const y=Y0+0.15+hh*H*0.97-sag*Math.sin(Math.PI*f)*(0.5+env(hh)*0.25);pts.push([Math.cos(aa)*r,y,Math.sin(aa)*r,hh]);}
     a=a2;h=h2;}
   // walk the strand by arc length, with density that breathes along it
   let acc=0,next=0,total=0;for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);
   for(let i=1;i<pts.length;i++){const A=pts[i-1],B=pts[i];const L=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
     while(next<=acc+L){const f=(next-acc)/L;const x=A[0]+(B[0]-A[0])*f,y=A[1]+(B[1]-A[1])*f,z=A[2]+(B[2]-A[2])*f;const u=next/total;
       lights.push([x+(rand()-0.5)*0.03,y+(rand()-0.5)*0.03,z+(rand()-0.5)*0.03,A[3],u,k]);
       next+=spacing*(0.75+0.55*(0.5+0.5*Math.sin(u*31+k*2)))*(0.7+0.6*rand());}
     acc+=L;}}
 const p=new THREE.Vector3();for(let i=0;i<(LITE?140:260);i++){const f=fronds[Math.floor(rand()*NF)];fp(f,0.82+0.18*rand(),p);lights.push([p.x,p.y+0.03,p.z,f.h,rand(),-1]);}}
const NL=lights.length;
// ---------- Stage 1.6 garland: the same NL lights (same identities, so the other states are untouched) get new tree positions ----------
// three continuous helices that follow the cone: unequal phase and turns, pitch tightening towards the crown, smooth sin^2 drape,
// set slightly into the foliage, a narrow ribbon of bulbs; the rest are fine glints at frond tips, crown included
{const nTip=Math.round(NL*0.11),nStr=NL-nTip;const SPEC=[[0.0,3.45,2.6,0.93,1.38],[2.3,3.9,3.1,0.9,1.45],[4.15,3.15,2.3,0.86,1.3]];
 const paths=SPEC.map(([ph,turns,nsw,h0,pw])=>{const pts=[];let len=0,prev=null;
   for(let i=0;i<=3000;i++){const t=i/3000;const h=h0-(h0-0.06)*Math.pow(t,pw);const th=ph+6.2832*turns*(t+0.03*Math.sin(6.2832*t*1.4+ph));const e=env(h);
     const r=e*0.965+0.035;const y=Y0+0.15+h*H*0.97-(0.035+0.045*e)*Math.pow(Math.sin(th*nsw*0.5),2);const q=[Math.cos(th)*r,y,Math.sin(th)*r,h,t];
     if(prev)len+=Math.hypot(q[0]-prev[0],q[1]-prev[1],q[2]-prev[2]);q.push(len);pts.push(q);prev=q;}return {pts,len};});
 const total=paths.reduce((a,b)=>a+b.len,0);let k=0;
 paths.forEach((P,si)=>{const n=si<paths.length-1?Math.round(nStr*P.len/total):nStr-k;let j=0;
   for(let m=0;m<n;m++){const d=(m+0.35+0.3*rand2())/n*P.len;while(j<P.pts.length-2&&P.pts[j+1][5]<d)j++;const A=P.pts[j],B=P.pts[j+1];const f=(d-A[5])/Math.max(1e-6,B[5]-A[5]);
     const w=0.035;const x=A[0]+(B[0]-A[0])*f,y=A[1]+(B[1]-A[1])*f,z=A[2]+(B[2]-A[2])*f,h=A[3]+(B[3]-A[3])*f,t=A[4]+(B[4]-A[4])*f;
     lights[k++]=[x+(rand2()-0.5)*w,y+(rand2()-0.5)*w*0.8,z+(rand2()-0.5)*w,h,t,si];}});
 for(;k<NL;k++){const fr=window.__fr2[Math.floor(rand2()*window.__fr2.length)];const p=new THREE.Vector3();fp(fr,0.82+0.18*rand2(),p);lights[k]=[p.x,p.y+0.025,p.z,fr.h,rand2(),-1];}}

// ---------- jewels: faceted gems in small clusters (berries of red, a few antique gold, a few clear crystal) ----------
const jewels=[];{const p=new THREE.Vector3(),o=new THREE.Vector3();const cand=fronds.filter(f=>f.h<0.86&&f.h>0.04).sort(()=>rand()-0.5);const target=LITE?30:44;
 for(const f of cand){if(jewels.length>=target)break;fp(f,0.84+0.1*rand(),p);const c=rand();const col=c<0.62?0:(c<0.84?1:2);
  const n=1+Math.floor(rand()*(col===0?3.2:2));const big=(0.085+0.06*rand())*(1.15-0.45*f.h);
  if(jewels.some(j=>j.p.distanceTo(p)<0.75))continue;
  for(let k=0;k<n&&jewels.length<target;k++){const r=k===0?big:big*(0.45+0.25*rand());o.copy(p);if(k>0)o.add(new THREE.Vector3(rand()-0.5,rand()-0.8,rand()-0.5).normalize().multiplyScalar(big+r*0.9));
    o.y-=r*0.8;jewels.push({p:o.clone(),r,col,h:f.h,cl:jewels.length});}}}
const NJ=jewels.length;

