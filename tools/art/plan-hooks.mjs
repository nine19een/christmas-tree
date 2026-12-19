#!/usr/bin/env node
// Recreate the two offline hook layouts. No writes. From the project root run
// node tools/art/plan-hooks.mjs, then review the printed tables against 03-layouts.
// Search weights below describe the art direction, not a runtime visibility test.
import { readFileSync } from 'node:fs';
import * as THREE from '../../public/vendor/three/0.182.0/build/three.module.js';

const read = name => readFileSync(new URL('../../src/scene/'+name+'.js',import.meta.url),'utf8');
const layout = read('03-layouts');
const start = layout.indexOf('const hooks=');
if(start<0) throw new Error('Cannot find the hook layout');
const init = read('02-tree')+'\n'+layout.slice(0,start);
const make = new Function('THREE','scene','window','LITE','Q',init+'\nreturn {fr:window.__fr2,fp,lights,env,TP}');
const current = new Function('LITE',layout.slice(start,layout.indexOf('const jewels=hooks'))+'\nreturn hooks;');
const rad=Math.PI/180, sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,clamp=n=>min(1,max(0,n)),pow2=x=>x*x
let seed=51257,rand=()=>(seed=seed*16807%2147483647)/2147483647
for(const lite of [false,true]){
  const {fr,fp,lights,env,TP}=make(THREE,new THREE.Scene(),{},lite,new URLSearchParams())
  const bulbs=lights.filter(l=>l[5]>=0)
  // Measure frontal visibility, then also inspect the lower viewpoint.
  const views=Array.from({length:36},(_,i)=>[i*10*rad,.04,i===0?6:i%9===0?2:1])
  views.push(...Array.from({length:12},(_,i)=>[(i*30)*rad,-.105,i===0?3:.55]))
  function projected(x,y,z,angle,pitch){
    let s=sin(angle),c=cos(angle),v=y-TP.y,xx=x*c+z*s,zz=z*c-x*s
    let depth=v*sin(pitch)+zz*cos(pitch), yy=v*cos(pitch)-zz*sin(pitch)
    const S=1/(1-depth/18.9),f=zz/Math.hypot(x,z)
    return {x:xx*S,y:yy*S,z:depth,s:S,f,front:clamp(.4+f*1.14)}
  }
  const screens=views.map(([a,p])=>bulbs.map(([x,y,z])=>projected(x,y,z,a,p)).sort((l,r)=>l.y-r.y))
  // Height-indexed bulb neighbourhoods keep the per-pair search small.
  const cand=[]
  for(const [id,f] of fr.entries()){
    if(f.h>.84||f.h<.07)continue
    for(const s of [.8,.86,.92,.98,1]){
      const p=fp(f,s,new THREE.Vector3())
      const h=(p.y+3.5-.087)/7.2
      const R=Math.hypot(p.x,p.z)
      const embed=R/env(h)
      if(h<.017||h>.804||embed<.68||embed>1.01)continue
      const map=views.map(([a,q,w],k)=>{
        const g=projected(p.x,p.y-.104,p.z,a,q)
        const row=screens[k];let lo=0,hi=row.length
        while(lo<hi){let m=lo+hi>>1;if(row[m].y<g.y-.53)lo=m+1;else hi=m}
        const near=[]
        for(let i=lo;i<row.length&&row[i].y<g.y+.59;i++){
          const l=row[i]
          if(abs(g.x-l.x)>.53)continue
          const w=(.24+l.front*.76)*(.55+.45*abs(l.f))*(l.z>g.z-.23?1:.41)
          near.push({xx:pow2(g.x-l.x),dy:g.y-l.y,w})
        }
        return {...g,near,w}
      })
      cand.push({id,s,p,h,R,embed,az:Math.atan2(p.z,p.x),map})
    }
  }
  // Count, colour, radius, relative prominence. Heights follow the canopy.
  const kinds=lite?
   [[11,0,.159,1],[4,1,.115,.55],[4,2,.084,.48],[6,0,.106,.62],[3,1,.076,.28],[2,2,.067,.28]]:
   [[14,0,.148,1],[5,1,.109,.61],[5,2,.087,.45],[10,0,.098,.54],[4,1,.073,.3],[3,2,.061,.23],[3,0,.071,.29]]
  let specs=[]
  for(let [n,col,r,w] of kinds)for(let i=0;i<n;i++){
    specs.push({col,r:r*(.9+.2*rand()),w,ideal:Math.pow((i+.5)/n,.98)*.62+.075,rank:i})
  }
  const choices=specs.map(({r,col,w,ideal})=>{
    const big=w>.95
    return cand.map(c=>{
      const {p,h,id,s,embed}=c
      if(abs(h-ideal)>(big?.136:.24)||h>.769||h<.044-(1-w)*.028)return null
      const radius=+((1.065-.385*h)*r).toFixed(3)
      const drop=radius*.94
      let glare=0,front=0,d0=1
      const map=c.map.map(g=>{
        const {x,z,f}=g,y=g.y+(.104-drop)*g.s
        const rr=radius*1.1*g.s
        let harm=0,d=1
        if(g.front>.06){
          for(const l of g.near){
            const ds=Math.sqrt(l.xx+pow2(l.dy+y-g.y))
            const m=clamp(1-(ds-.50*rr)/(rr+.14))
            harm=max(harm,l.w*m*m)
            d=min(d,ds)
          }
        }
        glare+=harm*g.front*g.w
        front+=g.w*g.front
        return {x,y,z,f,rr,front:g.front,d,harm}
      })
      const q=map[0],e=(big?.857:.79)
      const cost=6*glare/front+(q.harm*q.front*2.2+pow2(max(0,.21-q.d))*q.front*5)+pow2((embed-e)/.16)*.26+
        pow2((h-ideal)/.14)*(big?.64:.32)+(s===1?.06:0)+pow2(max(0,h-(big?.705:.745))/.064)*1.4
      return {id,s,h,az:c.az,p:[p.x,p.y-drop,p.z],r:radius,col,w,cost,map,front:front/24,glare:glare/front}
    }).filter(Boolean)
  })
  const priority=specs.map((s,i)=>i).sort((i,j)=>specs[j].w-specs[i].w)
  // Enforce one ornament per frond, then price physical and screen proximity.
  function penalty(x,y){
    if(x.id===y.id)return 10000
    const w=x.w*y.w
    const d2=pow2(x.p[0]-y.p[0])+pow2(x.p[1]-y.p[1])+pow2(x.p[2]-y.p[2])
    const space=.48+.62*w+.06*(x.col===y.col)
    const dh=abs(x.p[1]-y.p[1])
    if(dh>space*1.8)return 0
    let sum=0
    const left=space-Math.sqrt(d2)
    if(left>0)sum+=pow2(left)*(10+15*w)
    let coll=0
    for(let i=0;i<views.length;i++){
      const a=x.map[i],b=y.map[i],front=a.front*b.front
      if(!front && i)continue
      const maxR=a.rr+b.rr+.28+.55*w
      const dx=a.x-b.x,dy=a.y-b.y
      if(abs(dx)>maxR||abs(dy)>maxR)continue
      const d=Math.sqrt(dx*dx+dy*dy),touch=a.rr+b.rr+.085
      const gap=max(0,1-(d-touch)/(maxR-touch))
      let k=front*views[i][2]
      coll+=k*gap*gap*(.094+.138*w)
      if(d<touch)coll+=k*pow2((touch-d)/touch)*3.4
      if(!i)coll+=max(a.front,b.front)*pow2(max(0,1-d/(touch+.16)))*1.45
    }
    return sum+coll
  }
  choices.forEach((list,i)=>{
    for(const c of list){
      const v=c.map[0],s=specs[i]
      const bias= s.w===1?.55:s.w*.29
      // Alternate the most prominent rubies across the front, sides and rear.
      const slot=lite?[.25,.88,.68,-.36,-.45,-.92,.21,.76,-.82,-.38,.65]:[-.9,.54,.97,-.35,-.65,.95,.18,-.96,.77,-.18,.62,-.57,-.9,.7]
      const f=slot[i]
      if(f!=null)c.cost+=bias*pow2((v.f-f)/.7)
      const left=lite?[0,1,-1,0,0,0,1,-1,0,0,1]:[0,-1,1,0,0,1,1,0,-1,0,1,0,0,-1]
      if(left[i]&&left[i]*v.x<0)c.cost+=bias*.62
      c.cst=c.cost*(.36+.64*c.w)
    }
    list.sort((a,b)=>a.cst-b.cst)
  })
  console.log(lite, cand.length,choices.map(c=>c.length).join(' '))
  let top=1e6,result
  for(let run=0;run<6;run++){
    const arr=Array(specs.length).fill(null)
    const order=[...priority]
    for(let iter=0;iter<6;iter++){
      if(iter){
       for(let i=1;i<order.length;i++){let j=Math.floor(rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      }
      for(const i of order){
        let best=100000
        for(const c of choices[i]){
          let v=c.cst
          if(v>best)break
          if(iter<4)v+=rand()*(4-iter)*.08
          for(let k=0;k<arr.length&&v<best;k++)if(i!==k&&arr[k])v+=penalty(c,arr[k])
          if(v<best)arr[i]=c,best=v
        }
      }
    }
    let score=0
    for(let i=0;i<arr.length;i++){
      score+=arr[i].cst
      for(let j=0;j<i;j++)score+=penalty(arr[i],arr[j])
    }
    console.log(run,score.toFixed(4))
    if(score<top)result=arr,top=score
  }
  // Two small colour changes chosen by eye after the first render.
  // The same branch positions remain fixed.
  const arr=result.map(({id,s,r,col})=>[id,s,r,col])
  const accent=arr.find(row=>row[0]===(lite?38:111));
  if(accent)accent[3]=lite?0:1;
  const fmt=arr.map((v,i)=>(i%4?' ':'  ')+JSON.stringify(v).replace(/,0\./g,',.')+(i==arr.length-1?'':',')+(i%4===3?'\n':'')).join('').trimEnd()
  console.log(fmt)
  const match=JSON.stringify(arr)===JSON.stringify(current(lite));
  console.log(lite?'Lite':'Full',match?'matches shipped layout':'differs from shipped layout');
  if(!match)process.exitCode=1;
}
