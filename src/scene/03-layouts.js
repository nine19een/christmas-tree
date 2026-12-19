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

// ---------- Branch tips selected against the three garlands, separately for the two tree meshes. ----------
// [frond index in the visible canopy, distance along it, radius, finish (ruby / gold / ice)].
// Leave air around the principal rubies in projection, including at the sides of the tree.
// All searching is done offline. The order also gives particles stable identities during a morph.
const hooks=LITE?[
  [186,.98,.172,0], [189,.98,.153,0], [158,.8,.153,0], [115,.92,.14,0],
  [130,.98,.138,0], [91,.98,.13,0], [63,.98,.124,0], [74,1,.149,0],
  [52,.98,.144,0], [26,.98,.128,0], [32,1,.137,0], [169,.98,.109,1],
  [101,1,.102,1], [111,1,.1,1], [67,1,.097,1], [213,.98,.08,2],
  [118,.98,.08,2], [51,.92,.067,2], [17,.98,.06,2], [193,.92,.117,0],
  [162,.92,.111,0], [121,.98,.104,0], [64,.98,.086,0], [41,.98,.095,0],
  [20,.86,.078,0], [196,1,.073,1], [94,.92,.076,1], [38,.86,.058,0],
  [155,.8,.066,2], [53,1,.052,2]
]:[
  [316,.86,.148,0], [242,.98,.137,0], [304,.92,.137,0], [272,.86,.133,0],
  [211,.98,.129,0], [202,.98,.132,0], [191,.98,.136,0], [146,.98,.136,0],
  [129,.92,.137,0], [114,1,.131,0], [97,.98,.119,0], [70,.98,.128,0],
  [39,.98,.124,0], [58,.98,.11,0], [332,.98,.108,1], [248,1,.114,1],
  [169,.92,.092,1], [77,.98,.093,1], [28,.98,.088,1], [354,.98,.085,2],
  [279,.86,.079,2], [175,1,.087,2], [95,1,.07,2], [130,.98,.076,2],
  [349,.98,.113,0], [252,.92,.102,0], [326,1,.109,0], [195,.98,.1,0],
  [205,.98,.1,0], [149,.92,.096,0], [153,.92,.086,0], [59,1,.088,0],
  [94,.98,.085,0], [48,.86,.084,0], [363,.92,.075,1], [163,.98,.065,1],
  [126,.86,.06,1], [55,.98,.057,1], [309,.98,.064,2], [185,1,.053,2],
  [30,1,.047,2], [310,.98,.074,0], [186,.86,.065,0], [111,.8,.065,1]
];
const jewels=hooks.map(([i,s,r,col])=>{
  const f=window.__fr2[i],p=fp(f,s,new THREE.Vector3());
  p.y-=r*.94;
  return {p,r,col,h:f.h};
});
const NJ=jewels.length;

// Soft occlusion where a bauble sits against the needles. The field is fixed in
// object space. Bucket by height once and reuse aF.z (the old pre-frond height,
// now stored in aT.w), so no extra attribute, draw call or per-frame search.
{
  const rows=Array.from({length:28},()=>[]);
  const row=y=>Math.min(rows.length-1,Math.max(0,Math.floor((y-Y0)*3.5)));
  for(const {p,r} of jewels){
    const len=Math.hypot(p.x,p.z);
    const s={p,inv:1/r,nx:p.x/len,nz:p.z/len};
    for(let j=row(p.y-r*4);j<=row(p.y+r*4);j++)rows[j].push(s);
  }
  for(let i=0;i<NN*4;i+=4){
    const x=bT[i],y=bT[i+1],z=bT[i+2];
    let cover=0;
    for(const {p,inv,nx,nz} of rows[row(y)]){
      const a=(x-p.x)*inv,b=(z-p.z)*inv;
      const u=nz*a-nx*b,v=(y-p.y)*inv+.21,w=nx*a+nz*b+.76;
      const d2=u*u+v*v+w*w*.34;
      if(d2<12)cover=Math.max(cover,ease(1-d2/12));
    }
    bF[i+2]=cover;
  }
}

