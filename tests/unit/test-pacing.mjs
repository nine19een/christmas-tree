// A camera timestamp can be quantised even if the average is exactly 30 frames/s.
// Exercise the production frame pump without a model, screen or actual camera.
import assert from 'node:assert/strict';
import { FramePump } from '../../src/gesture/recognizer.js';

function sample({ hz, fps=30, quant=0, main=false, hand=true, stall=0 }) {
  const send=[];
  const context={drawImage(){},getImageData:()=>({data:new Uint8Array(16*12*4)})};
  const p=Object.assign(Object.create(FramePump.prototype),{
    hz,mainThread:main,handPresent:hand,nCap:0,lastSend:-1e9,lastMediaTime:-1,
    video:{readyState:4, videoWidth:640, videoHeight:480},
    cv:{},cx:context,lx:context,
    stats:{newFrames:0,dupFrames:0,sent:0,skippedBusy:0,skippedRate:0},
    eng:{busy:false,send(){send.push(p.lastMediaTime);}}
  });
  for(let i=0;i<fps*10;i++){
    let mt=i/fps;
    if(quant)mt=Math.round(mt/quant)*quant;
    if(stall && i>=5*fps)mt+=stall;
    p.onFrame(mt);
    p.onFrame(mt);
  }
  return { count:send.length,dups:p.stats.dupFrames,
    minGap:Math.min(...send.slice(1).map((x,i)=>x-send[i])) };
}

const cases=[
  ['live', {hz:30}, 300],
  ['low power', {hz:20}, 200],
  ['balanced', {hz:24}, 240],
  ['15 Hz with 1/64 s clock', {hz:15,quant:1/64}, 150],
  ['idle with 16 ms clock', {hz:30,quant:.016,hand:false}, 100],
  ['main thread capped', {hz:30,main:true,fps:60}, 150],
  ['camera slower than target', {hz:30,fps:18}, 180],
  ['no backlog after stall', {hz:15,fps:60,stall:4}, 150],
];
let failed=0;
for(const [name,params,expected] of cases){
  const r=sample(params);
  try{
    assert.equal(r.dups,(params.fps??30)*10);
    assert.ok(Math.abs(r.count-expected)<=1);
    if(params.stall)assert.ok(r.minGap>.06);
    console.log('PASS',name,'·',r.count,'samples');
  }catch{
    failed++;
    console.log('FAIL',name,'·',r.count,'expected',expected);
  }
}
console.log(cases.length-failed+' passed, '+failed+' failed');
process.exitCode=failed?1:0;
