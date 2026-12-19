//@ the rotating subject and the tree body (Stage 1.5 generation + Stage 1.6 tree-state layout)
// ---------- the subject: everything that rotates; the camera stays ----------
const subject=new THREE.Group();scene.add(subject);const inner=new THREE.Group();subject.add(inner);
let rnd=20251224;const rand=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
const gauss=()=>{const u=Math.max(1e-6,rand()),v=rand();return Math.sqrt(-2*Math.log(u))*Math.cos(6.2832*v);};
const ease=x=>x*x*(3-2*x);const clamp01=x=>Math.max(0,Math.min(1,x));
const H=7.4,Y0=-3.75,RMAX=3.1;const env=h=>RMAX*Math.pow(Math.max(0,1-h),0.95)+0.06;const up=new THREE.Vector3(0,1,0);
const STAR=new THREE.Vector3(0,Y0+H+0.5,0);
const GS=new THREE.Vector3(0,0.4,0);   // galaxy centre (local)
const TP=new THREE.Vector3(0,0.35,0);  // tree pivot (local)

// ================= the tree body =================
// fronds in a golden-angle spiral; gold runs along frond veins as fine filigree (gold is line);
// a deep emerald inner volume gives depth; frost is a sparse silver dust that flashes rarely (white is flash).
// Every body particle is born with a family (0 emerald, 1 gold, 2 frost), a subtype, an outerness s, a height h.
// SUBTYPE: 0 leaf, 1 vein, 2 tip, 3 fill, 4 spine
const NN=LITE?42000:+(Q.get('n')||90000);
const bPos=new Float32Array(NN*3),bF=new Float32Array(NN*4),bS1=new Float32Array(NN*4),bS2=new Float32Array(NN*4),bId=new Float32Array(NN*2),bGal=new Float32Array(NN*4);
const NF=LITE?200:320;const fronds=[];
for(let i=0;i<NF;i++){const h=1-Math.sqrt((i+0.5)/NF)*0.975;const az=i*2.39996+rand()*0.2;const L=env(h)*(0.88+0.22*rand());
  fronds.push({h,az,L,out:new THREE.Vector3(Math.cos(az),0,Math.sin(az)),base:new THREE.Vector3(0,Y0+0.15+h*H*0.97,0)});}
const fp=(f,s,o)=>o.copy(f.base).addScaledVector(f.out,f.L*s).addScaledVector(up,f.L*(0.16*s*(1-s)-0.2*s*s));
{const nFr=Math.round(NN*0.78),nFill=Math.round(NN*0.18);const wsum=fronds.reduce((a,f)=>a+Math.pow(f.L,1.6),0);
 let idx=0;const p=new THREE.Vector3(),side=new THREE.Vector3();
 const put=(x,y,z,fam,s,h,b,sub)=>{bPos.set([x,y,z],idx*3);bF.set([fam,s,h,b],idx*4);bS1.set([rand(),rand(),rand(),rand()],idx*4);bS2.set([rand(),rand(),rand(),rand()],idx*4);bId.set([idx,sub],idx*2);idx++;};
 for(const f of fronds){const cnt=Math.round(nFr*Math.pow(f.L,1.6)/wsum);side.crossVectors(up,f.out).normalize();
  for(let j=0;j<cnt&&idx<nFr;j++){
    if(rand()<0.115){const s=0.15+0.8*rand();fp(f,s,p);p.addScaledVector(side,(rand()-0.5)*0.03);p.y+=(rand()-0.5)*0.025;put(p.x,p.y,p.z,1,s,f.h,0.6+0.4*rand(),1);continue;}
    const s=Math.pow(rand(),0.55);fp(f,s,p);const lat=(rand()*2-1);const w=(0.05+0.3*s)*Math.min(1,f.L/1.6+0.35);
    p.addScaledVector(side,lat*w);p.y+=-0.12*lat*lat*w+(rand()-0.5)*0.1*(0.3+s);p.addScaledVector(f.out,(rand()-0.5)*0.08);
    const r=rand();const fam=(s>0.8&&r<0.035)?1:((s>0.45&&r>0.875)?2:0);
    put(p.x,p.y,p.z,fam,s,f.h,0.55+0.45*rand(),fam===1?2:0);}}
 while(idx<nFr+nFill){const h=Math.pow(rand(),1.15);const r=env(h)*0.84*Math.sqrt(rand());const a=rand()*6.2832;const q=rand();const fam=q<0.05?1:(q<0.24?2:0);
   put(Math.cos(a)*r,Y0+0.15+h*H*0.96,Math.sin(a)*r,fam,0.25*r/Math.max(0.2,env(h)),h,0.3+0.3*rand(),3);}
 while(idx<NN){const h=rand();const a=rand()*6.2832,r=0.3*env(h)*Math.sqrt(rand());put(Math.cos(a)*r,Y0+0.15+h*H*0.96,Math.sin(a)*r,1,0.1,h,0.35+0.3*rand(),4);}}
const FAM=[[],[],[]];for(let i=0;i<NN;i++)FAM[bF[i*4]].push(i);

// ================= Stage 1.6 · tree-state layout =================
// Every body particle is re-placed for the TREE STATE ONLY, with its own random stream, after the Stage 1.5 generation has run
// unchanged. Identity, family, colour (outerness s, subtype), seeds, galaxy and greeting targets are therefore exactly as in 1.5.
// The new frond set rebalances screen density so the crown and upper body carry real weight.
let rnd2=161224;const rand2=()=>(rnd2=(rnd2*16807)%2147483647)/2147483647;
// Stage 1.7 light & mood configuration (query overrides for calibration)
const T17={ts:+(Q.get('ts')||1.5),tb:+(Q.get('tb')||1.25),g1y:Q.get('g1y'),g1w:Q.get('g1w')};
const MOOD={tree:[1.0,0.52,0.4,0.82,2.9,1.0],galaxy:[1.0,0.5,0.38,0.82,2.8,0.45],greet:[1.0,0.44,0.18,0.82,3.4,0.6]};// exposure, bloom strength, radius, threshold, gain, emitter halo
for(const k of ['tree','galaxy','greet']){const v=Q.get('m_'+k);if(v)MOOD[k]=v.split(',').map(Number);}
const T16={fh:+(Q.get('tfh')||0.6),fw:+(Q.get('tfw')||0.75),lsz:+(Q.get('lsz')||1.35),lsk:+(Q.get('lsk')||0.3),lb0:+(Q.get('lb0')||0.07),lb1:+(Q.get('lb1')||0.5),lg:+(Q.get('lg')||2.2),fb:+(Q.get('fb')||0.07),fsz:+(Q.get('fsz')||1.8),cr:+(Q.get('cr')||0.28),lw:+(Q.get('lw')||0.65),ta:+(Q.get('ta')||0.3),sa:+(Q.get('sa')||0.75)};const F=x=>x.toFixed(4);
const bT=new Float32Array(NN*4);
const branches=[];
{const NF2=LITE?260:430;const fr=branches;
 for(let i=0;i<NF2;i++){const u=(i+0.5)/NF2;const h=1-Math.pow(u,T16.fh)*0.975;const az=i*2.39996+rand2()*0.25;const L=env(h)*(0.86+0.24*rand2());
   fr.push({h,az,L,out:new THREE.Vector3(Math.cos(az),0,Math.sin(az)),base:new THREE.Vector3(0,Y0+0.15+h*H*0.97,0)});}
 const cw=[];let tot=0;for(const f of fr){tot+=Math.pow(f.L,T16.fw)*(f.h>0.93?0.55:1.0);cw.push(tot);}
 const pick=()=>{const r=rand2()*tot;let lo=0,hi=cw.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cw[m]<r)lo=m+1;else hi=m;}return fr[lo];};
 const p=new THREE.Vector3(),side=new THREE.Vector3();
 for(let i=0;i<NN;i++){const sub=bId[i*2+1],s=bF[i*4+1];let h;
   if(sub<=2){const f=pick();h=f.h;side.crossVectors(up,f.out).normalize();fp(f,s,p);
     if(sub===1){p.addScaledVector(side,(rand2()-0.5)*0.03);p.y+=(rand2()-0.5)*0.025;}
     else{const lat=rand2()*2-1;const w=(0.05+0.3*s)*Math.min(1,f.L/1.6+0.35)*T16.lw;p.addScaledVector(side,lat*w);p.y+=-0.12*lat*lat*w+(rand2()-0.5)*0.1*(0.3+s);p.addScaledVector(f.out,(rand2()-0.5)*0.08);}}
   else if(sub===3){h=1-Math.sqrt(rand2())*0.98;const r=env(h)*0.86*Math.sqrt(rand2());const a=rand2()*6.2832;p.set(Math.cos(a)*r,Y0+0.15+h*H*0.96,Math.sin(a)*r);}
   else{h=rand2();const a=rand2()*6.2832,r=0.3*env(h)*Math.sqrt(rand2());p.set(Math.cos(a)*r,Y0+0.15+h*H*0.96,Math.sin(a)*r);}
   bT.set([p.x,p.y,p.z,h],i*4);}
}

