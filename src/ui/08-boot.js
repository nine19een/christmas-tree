//@ loading veil, WebGL failure fallback, main UI loop
// ---------------- loading veil, WebGL & failure ----------------
const veil=$('#veil'),vm=$('#vm'),vl=$('#vl');
function hasGL(){try{const c=document.createElement('canvas');return !!c.getContext('webgl2');}catch(e){return false;}}
function veilState(kind){veil.classList.remove('gone','err','nogl');root.classList.add('veiled');
  if(kind==='nogl'){veil.classList.add('err','nogl');$('#poster').style.backgroundImage=`url(${window.__POSTER||''})`;vm.innerHTML='WebGL 2 暂不可用，当前为静态画面<br>请尝试更新浏览器或开启硬件加速';}
  else if(kind==='fail'){veil.classList.add('err');
    // Stage 3.1: three.js and MediaPipe are self-hosted, so opening the file directly cannot work
    if(location.protocol==='file:')vm.innerHTML='请用 npm run preview 打开作品<br>直接双击网页文件无法加载本地资源';
    else{vm.innerHTML='部分资源没能加载 · 请检查网络后<a id="reload">重新加载</a>';$('#reload').onclick=()=>location.reload();}}
  else{vm.textContent='正在点亮';}}
function unveil(){veil.classList.add('gone');root.classList.remove('veiled');syncChrome();}
let failed=false;const fail=()=>{if(!scene&&!failed){failed=true;veilState('fail');}};
if(!hasGL()){veilState('nogl');window.XmasUI={veilState};return;}
vl.style.setProperty('--lp','18%');
const failT=SHOT?null:setTimeout(fail,45000);
addEventListener('error',e=>{if(!scene&&/import|fetch|module|three/i.test(String(e.message||'')+String(e.filename||'')))fail();});
addEventListener('unhandledrejection',e=>{if(!scene&&/import|fetch|module/i.test(String(e.reason)))fail();});
(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{if(!scene)vl.style.setProperty('--lp','34%');});
const cvWatch=setInterval(()=>{if(document.querySelector('body>canvas')){vl.style.setProperty('--lp','64%');clearInterval(cvWatch);}},200);

// ---------------- main loop ----------------
let last=performance.now();
function loop(now){const dt=Math.min(.1,(now-last)/1000);last=now;
  if(scene){if(scene.mode!==curMode)syncMode(scene.mode);
    $('#sSnow').setAttribute('aria-checked',scene.snow);
    root.classList.toggle('off-axis',dragged&&!isG(scene.mode));
    let p=0;if(cand){if(cand.fade){cand.fade-=dt*2.6;p=Math.max(0,cand.fade);if(cand.fade<=0)cand=null;}else p=cand.p;}
    for(const b of rail.querySelectorAll('.form'))setProg(b.querySelector('.ring circle'),cand&&b.dataset.m===cand.m?p:0,RC);
    setProg(orbPr,p,ORC);setProg(camPr,p,CRC);
    if(cam==='on'&&preview)drawOrb(dt);// hidden bauble: nothing to draw
    // auto quality: sustained low frame rate steps down; never steps up on its own (no oscillation)
    if(q==='auto'&&!SHOT&&document.visibilityState==='visible'&&now>autoLock){fpsN++;fpsT+=dt;if(fpsT>=2){const f=fpsN/fpsT;fpsN=0;fpsT=0;lowWin=f<40?lowWin+1:0;if(lowWin>=2){lowWin=0;autoStep();}}}}
  requestAnimationFrame(loop);}
document.addEventListener('visibilitychange',()=>{fpsN=0;fpsT=0;autoLock=performance.now()+2000;});
function onReady(){if(scene)return;scene=window.XmasScene;clearTimeout(failT);vl.style.setProperty('--lp','100%');
  frameInsets(true);renderSwatches();setPal(pal);scene.setSnow(prefs.snow);applyTier(q==='auto'?'fine':q);setPreview(preview);syncMode(scene.mode);
  setSpin(prefs.spin);setSnowSpeed(prefs.snowSpeed);$('#rowSnowV').classList.toggle('dim',!prefs.snow);
  setTimeout(()=>{unveil();layout();if(!SHOT)bootMusic();},SHOT?0:450);
  if(!SHOT)setTimeout(()=>{if(!dragged&&cam==='off'&&!imm&&!ovOpen&&!root.classList.contains('menu-open'))hint();},2600);
  const cv=scene.canvas;let down=null;
  cv.addEventListener('pointerdown',e=>{
    down={x:e.clientX,y:e.clientY,preview:previewing(),moved:false};
    if(!down.preview&&root.classList.contains('menu-open'))sheet(false);
    if(imm&&coarse)wake(3200);
  });
  cv.addEventListener('pointermove',e=>{
    if(!down)return;
    if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down.moved=true;
    dragged=true;hideHint();
  });
  addEventListener('pointerup',()=>{
    if(down?.preview&&!down.moved)sheet(false);
    down=null;
  });
  addEventListener('pointercancel',()=>down=null);cv.addEventListener('dblclick',()=>dragged=false);
  poke();}
addEventListener('xmas:ready',onReady);if(window.XmasScene)onReady();
layout();requestAnimationFrame(loop);

