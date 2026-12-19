// Exercise the actual scene fragments without a browser. Only target generation
// and projection are tested here. Shading is covered by real/art_frames.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../../public/vendor/three/0.182.0/build/three.module.js';

const read = name => readFileSync(new URL('../../src/scene/' + name + '.js', import.meta.url), 'utf8');
const library = read('04-shader-lib');
const layout = new Function('THREE','LITE','window','Q','scene',[
  read('02-tree'),read('03-layouts'),
  library.slice(library.indexOf('function attachGreet(')),
  read('06-ornaments').split('const JEW=')[0],
  read('10-greetings').split('function buildGreets(')[0],
  'V=0;gr=101;holly(0,0,2.7,.56);',
  'V=2;gr=303;crestInlays(0,0,3,r=>.55*Math.max(0,1-(r/2.16)**2));',
  'return {NN,hooks,jewels,lights,jg,JG};'
].join('\n'));

let passed=0;
function verify(name,condition){
  assert.ok(condition,name);
  console.log('PASS',name);
  passed++;
}
for(const lite of [true,false]){
  const make=()=>layout(THREE,lite,{},new URLSearchParams(),new THREE.Scene());
  const {NN,hooks,jewels,lights,jg,JG}=make();
  const title=lite?'light':'full';
  verify(title+' particle budget',NN===(lite?42000:90000)&&jewels.length===(lite?30:44));
  verify(title+' one bead per branch',new Set(hooks.map(h=>h[0])).size===jewels.length);
  const colors=[0,1,2].map(c=>jewels.filter(j=>j.col===c).length);
  verify(title+' ruby / gold / ice',colors.join() === (lite?'18,6,6':'26,10,8'));
  verify(title+' seeded layout',JSON.stringify(make().jewels)===JSON.stringify(jewels));
  verify(title+' distinct hanging positions',jewels.every(({p,r},i)=>
    [p.x,p.y,p.z,r].every(Number.isFinite) && r>0 &&
    jewels.slice(0,i).every(b=>p.distanceTo(b.p)>r+b.r)));
  const bulbs=lights.filter(l=>l[5]>=0);
  const distance=(p,l)=>Math.hypot(l[0]-p.x,l[1]-p.y,l[2]-p.z);
  verify(title+' reflected samples lie on the nearest physical strand',jewels.every(({p},i)=>{
    const nearest=bulbs.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b);
    return ['aBefore','aBulb','aAfter'].every(key=>{
      const data=jg.getAttribute(key).array.slice(4*i,4*i+4);
      const f=l=>l[5]===nearest[5] && Math.abs(l[3]-data[3]) < 1e-6 &&
        Math.hypot(l[0]-p.x-data[0],l[1]-p.y-data[1],l[2]-p.z-data[2]) < 1e-5;
      return key==='aBulb'?f(nearest):bulbs.some(f);
    });
  }));
  const mapped=v=>jewels.map(({r,col},i)=>{
    const [x,y,z,t]=JG.G[v].subarray(i*4,i*4+4);
    return {x,y,z,t,col,r:r*JG.Hh[i*3+v]};
  });
  const ring=mapped(2), tips=ring.filter(j=>Math.hypot(j.x,j.y)<2.1);
  verify(title+' all beads arrive at wreath and crest',[...mapped(0),...ring].every(j=>
    Object.values(j).every(Number.isFinite) && j.t>0 && j.t<1 && j.r>0));
  verify(title+' six equal ruby points',tips.length===6 && tips.every(j=>
    j.col===0 && Math.abs(j.r-.0975)<1e-5 && Math.abs(Math.hypot(j.x,j.y)-1.998)<1e-5));
  verify(title+' matched antipodes',ring.every(j=>ring.some(k=>
    j.col===k.col && Math.hypot(j.x+k.x,j.y+k.y,j.z-k.z,j.r-k.r)<1e-5)));
  // Guard against regressing to clustered rubies during a full turn. Use the
  // reference perspective and a conservative visible radius of .84 of each sprite.
  let overlaps=0;
  const pitch=.04, cp=Math.cos(pitch), sp=Math.sin(pitch), tan=Math.tan(16*Math.PI/180);
  const distanceToPivot=Math.max((4.45*cp+3.3*sp)/(tan*.88),3.35/(tan*.9*(lite?390/844:1280/720)))+.72;
  for(let k=0;k<72;k++){
    const yaw=Math.PI*k/36, c=Math.cos(yaw),s=Math.sin(yaw);
    const points=jewels.map(({p,r})=>{
      const z=c*p.z-s*p.x, y=p.y-.35;
      const f=1/(distanceToPivot-sp*y-cp*z);
      return [(c*p.x+s*p.z)*f,(cp*y-sp*z)*f,.84*1.1*r*f];
    });
    points.forEach(([x,y,r],i)=>{
      for(const [u,v,s] of points.slice(0,i))if(Math.hypot(x-u,y-v)<r+s)overlaps++;
    });
  }
  verify(title+' projected bead pairs per turn < 4 per view ('+(overlaps/72).toFixed(2)+')',overlaps<4*72);
}
console.log(passed+' passed, 0 failed');
