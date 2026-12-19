// =====================================================================
// Explicit development mode (?dev=1) — never active for normal visitors.
// Exercises the real Stage 3 interface: a synthetic camera source plus a
// simulated recognizer that reports through window.XmasGesture.
// Stage 3.1: the real recognizer is the default; 「真实识别」 switches back to it after
// using the simulator, 「诊断」 toggles the gesture diagnostics HUD (also key D).
// Keys in dev mode: ` toggles the panel.
// =====================================================================
(()=>{
'use strict';
const Qs=new URLSearchParams(location.search);if(Qs.get('dev')!=='1'||!window.XmasUI||!window.XmasUI._dev)return;
const UI=window.XmasUI,D=UI._dev,XG=window.XmasGesture;
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.devp{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:60;display:none;flex-wrap:wrap;gap:4px;max-width:min(1000px,96vw);padding:8px 10px;
  background:rgba(10,12,14,.9);border:1px dashed rgba(255,255,255,.3);border-radius:6px;font:12px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#ccc}
.devp.on{display:flex}.devp b{color:#9c9;margin-right:6px;align-self:center}.devp i{width:1px;background:rgba(255,255,255,.2);margin:0 4px}
.devp button{all:unset;cursor:pointer;padding:4px 7px;border:1px solid rgba(255,255,255,.18);border-radius:4px;color:#ddd}.devp button:hover{background:rgba(255,255,255,.1)}
.form.force .lab{opacity:1!important;transform:translate(0,-50%)!important}.ui[data-l=por] .form.force .lab{transform:translate(-50%,0)!important}
.force[data-tip]::after{opacity:1!important;transform:translate(-50%,0)!important}`}));

// ---- synthetic hand (21 landmarks) ----
const D2R=Math.PI/180,pol=(a,l)=>[Math.cos(a)*l,Math.sin(a)*l],add=(p,q)=>[p[0]+q[0],p[1]+q[1]];
const EXT={fist:[0,0,0,0],open:[1,1,1,1],one:[1,0,0,0],two:[1,1,0,0],three:[1,1,1,0]};
function shapeOf(g){const P=[[.5,.87]],ext=EXT[g];const mcp=[[.425,.565],[.5,.55],[.575,.565],[.64,.605]],L=[[.12,.072,.06],[.13,.08,.064],[.12,.072,.06],[.094,.056,.05]];
  const dir={open:[-106,-92,-79,-65],fist:[-96,-90,-85,-80],one:[-94,-90,-85,-80],two:[-106,-77,-85,-80],three:[-104,-90,-76,-80]}[g];
  P[1]=[.4,.78];P[2]=[.335,.705];if(g==='open'){P[3]=add(P[2],pol(-140*D2R,.075));P[4]=add(P[3],pol(-130*D2R,.062));}else{P[3]=[.39,.64];P[4]=[.462,.618];}
  for(let f=0;f<4;f++){const a=dir[f]*D2R,b=5+f*4;P[b]=mcp[f];
    if(ext[f]){P[b+1]=add(P[b],pol(a,L[f][0]));P[b+2]=add(P[b+1],pol(a,L[f][1]));P[b+3]=add(P[b+2],pol(a,L[f][2]));}
    else{P[b+1]=add(P[b],pol(a,L[f][0]*.62));P[b+2]=add(P[b+1],pol(a+168*D2R,L[f][1]*.72));P[b+3]=add(P[b+2],pol(a+196*D2R,L[f][2]*.62));}}return P;}
const BONES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
let present=false,shape='open',LM=shapeOf('open').map(p=>p.slice()),hold=null,active=false;

// ---- synthetic camera: a canvas stream through the normal camera path ----
const cv=document.createElement('canvas');cv.width=cv.height=320;const g=cv.getContext('2d');
let simRAF;
function frame(t){const W=320,T=shapeOf(shape);for(let i=0;i<21;i++){LM[i][0]+=(T[i][0]-LM[i][0])*.25;LM[i][1]+=(T[i][1]-LM[i][1])*.25;}
  const ox=.012*Math.sin(t*.9),oy=.01*Math.sin(t*1.3)+.02,P=LM.map(p=>[(p[0]+ox),(p[1]+oy)]);
  const bg=g.createLinearGradient(0,0,0,W);bg.addColorStop(0,'#3a342e');bg.addColorStop(1,'#141210');g.fillStyle=bg;g.fillRect(0,0,W,W);
  const win=g.createRadialGradient(W*.84,W*.18,0,W*.84,W*.18,W*.5);win.addColorStop(0,'rgba(255,240,215,.35)');win.addColorStop(1,'rgba(255,240,215,0)');g.fillStyle=win;g.fillRect(0,0,W,W);
  g.filter='blur(12px)';g.fillStyle='#7a6c60';g.beginPath();g.ellipse(W*.72,W*.4,W*.13,W*.17,0,0,7);g.fill();g.fillStyle='#4d433b';g.beginPath();g.ellipse(W*.7,W*1.02,W*.42,W*.32,0,0,7);g.fill();
  if(present){// the camera image is not mirrored; the bauble mirrors it, so draw the hand mirrored here
    const Q=P.map(p=>[(1-p[0])*W,p[1]*W]);g.filter='blur(4px)';g.strokeStyle='#c2a690';g.fillStyle='#b89c86';g.lineCap='round';g.lineJoin='round';
    g.beginPath();[0,1,2,5,9,13,17].forEach((i,j)=>j?g.lineTo(...Q[i]):g.moveTo(...Q[i]));g.closePath();g.fill();
    for(const [a,b] of BONES){g.lineWidth=W*(a===0||b<5?.085:.062);g.beginPath();g.moveTo(...Q[a]);g.lineTo(...Q[b]);g.stroke();}}
  g.filter='none';if(active){XG.landmarks(present?P:null);}
  if(hold&&!hold.fixed&&active){hold.p=Math.min(1,(t-hold.t0)/0.8);XG.candidate(hold.g,hold.p);if(hold.p>=1){XG.confirm(hold.g);hold=null;}}
  if(active)simRAF=requestAnimationFrame(n=>frame(n/1000));}
const sim={start(){if(!active){active=true;frame(performance.now()/1000);}},stop(){cancelAnimationFrame(simRAF);active=false;present=false;hold=null;}};
function synthCam(){XG.setSource(()=>{const stream=cv.captureStream(30);frame(0);return Promise.resolve(stream);});XG.setRecognizer(sim);return UI.camOn();}
function handToggle(on=!present){present=on;if(active)XG.hand(on);}
function gesture(gk,{p=null}={}){const go=()=>{present=true;shape=gk;XG.hand(true);
    if(p!=null&&p<1){hold={g:gk,p,fixed:true};XG.candidate(gk,p);}else if(p===1){XG.candidate(gk,1);XG.confirm(gk);hold=null;}else hold={g:gk,p:0,t0:performance.now()/1000};};
  if(UI.state.camera!=='on'){synthCam().then(go);}else go();}

// ---- panel ----
const P=document.createElement('div');P.className='devp';P.innerHTML=`<b>DEV</b>
<button data-a="real">真实识别</button><button data-a="diag">诊断</button><i></i>
<button data-a="cam">合成摄像头</button><button data-a="hand">手部出现/离开</button>
<button data-a="g:fist">握拳</button><button data-a="g:open">张手</button><button data-a="g:one">1</button><button data-a="g:two">2</button><button data-a="g:three">3</button><button data-a="rot">旋转</button><i></i>
<button data-a="denied">权限被拒</button><button data-a="none">无摄像头</button><button data-a="perf">性能降档</button><i></i>
<button data-a="loading">加载</button><button data-a="nogl">WebGL 不可用</button><button data-a="fail">加载失败</button><button data-a="hint">首屏提示</button><button data-a="reset">清除偏好</button>`;
document.body.appendChild(P);if(!Qs.has('shot')&&!Qs.has('orn'))P.classList.add('on');
addEventListener('keydown',e=>{if(e.key==='`')P.classList.toggle('on');});
P.onclick=e=>{const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
  if(a==='real'){const R=window.__xmasGesture;if(UI.state.camera==='on')UI.camOff();XG.setSource(null);if(R)XG.setRecognizer(R.recognizer);}
  else if(a==='diag'){const d=document.getElementById('gdiag');if(d)d.classList.toggle('on');}
  else if(a==='cam')UI.state.camera==='on'?UI.camOff():synthCam();else if(a==='hand')handToggle();else if(a.startsWith('g:'))gesture(a.slice(2));
  else if(a==='rot'){let n=0;const f=()=>{XG.rotate(.02,0);if(++n<40)requestAnimationFrame(f);};f();}
  else if(a==='denied'||a==='none'){if(UI.state.camera==='on')UI.camOff();D.camFail(a);}
  else if(a==='perf')D.autoStep();else if(a==='hint')UI.hint();else if(a==='reset'){localStorage.removeItem('xmas-tree.v2.prefs');location.reload();}
  else{D.veilState(a);setTimeout(()=>{if(a==='loading')D.unveil();},2600);if(a!=='loading')document.getElementById('veil').onclick=()=>{D.unveil();document.getElementById('veil').onclick=null;};}};
window.__dev={synthCam,handToggle,gesture,hand:handToggle};
})();
