// A single same-origin scene. Only this local workbench uses the documented development clock.
const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const number = (key, fallback) => query.has(key) && Number.isFinite(+query.get(key)) ? +query.get(key) : fallback;
const forms = ['tree', 'galaxy', 'g1', 'g2', 'g3'];
const versions = ['old', 'a', 'ab'];
const frame = $('work');
// A 2× capture at 780 × 1688 still starts a *390 × 844* scene. Present each
// render pixel once without triggering the large cold-start mesh by resizing.
const captureScale = query.get('native')==='2' ? 2 : 1;
if (captureScale===2) {
  Object.assign(frame.style,{width:'50%',height:'50%',transform:'scale(2)',transformOrigin:'0 0'});
}
const defaultTime = 12.5;
const pitchFor = form => form === 'tree' ? .04 : form === 'galaxy' ? (innerWidth / innerHeight < .85 ? .95 : .6) : 0;
const pose = {
  version: versions.includes(query.get('v')) ? query.get('v') : 'ab',
  form: forms.includes(query.get('form')) ? query.get('form') : 'tree',
  t: Math.max(0, number('t', defaultTime)), yaw: number('y', 0),
  moving: !query.has('still')
};
pose.pitch = number('p', pitchFor(pose.form));
for (const key of ['color','quality','spin']) {
  if ([...$(key).options].some(o => o.value === query.get(key))) $(key).value = query.get(key);
}
$('snow').checked = query.get('snow') !== '0';
$('match').checked = query.get('match') === '1';
document.body.classList.toggle('clear', query.has('clean'));
let scene, cap, last, handle, measured = false, loaded = false, loadId=0;
let savedSpin;
// Keep the starting pose of an explicit fixed-step study. Rebuild the actual
// transition in each scene, even when a switch to the archived page replaces the iframe.
function studyPose(from, target, elapsed, t=defaultTime, yaw=0, pitch=pitchFor(from)) {
  return {from, target, elapsed, t, yaw, pitch};
}
const from = query.get('from');
let study = forms.includes(from) && from !== pose.form && !query.has('detail')
  ? studyPose(from,pose.form, Math.max(0,Math.min(8,number('elapsed',1.5))),
    pose.t,pose.yaw,number('p',pitchFor(from))) : null;
if(query.has('detail')){
  pose.form='tree';
  pose.pitch=.04;
  pose.yaw=0;
  pose.t=10.65;
  savedSpin=$('spin').value;
  $('spin').value='0';
}
const loupe={z:number('z',1),x:number('x',.5),y:number('cy',.60)};
if(query.has('detail'))Object.assign(loupe,{z:4,x:.46,y:.522});
function magnify(z) {
  z=loupeScale(z);
  const bound=v=>Math.max(.5/z,Math.min(1-.5/z,v));
  if(z===1)Object.assign(loupe,{x:.5,y:.60});
  else Object.assign(loupe,{x:bound(loupe.x),y:bound(loupe.y)});
  loupe.z=z;
  const style=scene.canvas.style;
  style.transformOrigin='0 0';
  style.transform=z===1?'':`translate(${50-100*z*loupe.x}%,${50-100*z*loupe.y}%) scale(${z})`;
  $('zoom').textContent=z===1?'放大':z===2?'2× → 4×':'还原';
}
function loupeScale(z) { return [1,2,4].includes(z)?z:1; }
function pan(canvas) {
  let start;
  canvas.addEventListener('pointerdown',e=>{
    if(loupe.z===1)return;
    e.stopImmediatePropagation();
    start={cx:e.clientX,cy:e.clientY,...loupe,id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!start || start.id!==e.pointerId)return;
    e.stopImmediatePropagation();
    if(loupe.z!==start.z)return;
    loupe.x=start.x-(e.clientX-start.cx)/(frame.clientWidth*loupe.z);
    loupe.y=start.y-(e.clientY-start.cy)/(frame.clientHeight*loupe.z);
    magnify(loupe.z);
  },true);
  canvas.addEventListener('lostpointercapture',()=>{start=null;});
  canvas.addEventListener('dblclick',e=>{
    if(loupe.z!==1){e.stopImmediatePropagation();magnify(1);}
  },true);
}
function renderControls() {
  document.querySelectorAll('[data-version]').forEach(b => b.setAttribute('aria-pressed', b.dataset.version === pose.version));
  document.querySelectorAll('[data-form]').forEach(b => b.setAttribute('aria-pressed', b.dataset.form === pose.form));
  $('play').textContent = pose.moving ? '定格' : '播放';
  const target = pose.form==='tree' ? 'galaxy' : pose.form;
  $('study').textContent = '树 → '+document.querySelector('[data-form="'+target+'"]').textContent+'中段';
  $('open').href = pose.version === 'old' ? 'original/' : pose.version === 'a' ? 'current/?dev=1&orn=a' : 'current/';
}
function display() {
  const name = {old:'5.0',a:'A',ab:'A+B'}[pose.version];
  const count=cap.objs.body.geometry.drawRange.count;
  const info = (scene.info.lite ? '轻量 ' : '全量 ') + Math.min(scene.info.particles,count) + '  ·  ' + scene.pixelRatio + '×';
  const angle = cap.S.yaw * 180 / Math.PI;
  const phase = study ? '   转场 +'+study.elapsed.toFixed(2)+' s' : '';
  const text = name + '   ' + info + '\n' + cap.S.t.toFixed(2) + ' s   ' + (angle % 360).toFixed(1) + '°' + phase;
  if ($('meter').textContent !== text) $('meter').textContent = text;
  if ($('options').open) $('readout').textContent = text + '  ·  ' + scene.canvas.width + ' × ' + scene.canvas.height;
}
function syncPose() {
  if (loaded) Object.assign(pose, {t:cap.S.t, yaw:cap.S.yaw, pitch:cap.S.pitch, form:scene.mode});
}
function quality() {
  const q = $('quality').value;
  if (+q) scene.setQuality({pr:+q, density:1});
  else frame.contentWindow.XmasUI._dev.tier(q);
}
function freezeAtPose() {
  study = null;
  // Settle all view springs and emission weights at the requested target. A real transition still uses setMode.
  const k = forms.indexOf(pose.form);
  const snow = $('snow').checked;
  scene.setSnow(snow);
  cap.U.uTo.value = k;
  cap.U.uT0.value = -100;
  cap.set({mode:pose.form, t:pose.t, yaw:pose.yaw, pitch:pose.pitch, front:0,
    vy:0,vp:0,rc:false,rcFree:false,drag:false,coast:false,spin:0,spinUp:true,adir:1,
    sT0:-100, last:pose.t, intro:1, snowK:+snow, snB:0, snT0:0, snR:1,
    w:forms.map((_,i)=>+(i===k)), wv:[0,0,0,0,0]});
  cap.adv(1,0);
  cap.step(1,0);
  last = performance.now();
  display();
}
// For a matched transition study, start from the same settled pose and run
// the real interruption / easing path in fixed 60 Hz steps, drawing only once.
function initialFrame() {
  if (!study) return freezeAtPose();
  const start = study;
  const {target,elapsed} = start;
  Object.assign(pose,{form:start.from,t:start.t,yaw:start.yaw,pitch:start.pitch});
  freezeAtPose();
  if (!pose.moving) study = start;
  cap.mode(target);
  const steps = Math.floor(elapsed*60);
  cap.adv(steps, 1/60);
  const tail=elapsed-steps/60;
  if(tail>1e-7)cap.adv(1,tail);
  cap.draw();
  Object.assign(pose, {form:target,t:cap.S.t,yaw:cap.S.yaw,pitch:cap.S.pitch});
  display();
  last=performance.now();
}
function animate(now) {
  if (loaded && !measured && pose.moving) {
    cap.step(1, Math.min(.05, Math.max(0, (now-last)/1000)));
    if (Math.floor(last/100) !== Math.floor(now/100)) display();
  }
  last = now;
  handle = requestAnimationFrame(animate);
}
function play(yes) {
  if (yes) study = null;
  pose.moving = yes;
  last = performance.now();
  syncPose();
  renderControls();
  display();
}
function version(k) {
  if (measured || (loaded && pose.version === k)) return;
  const hot = loaded && k !== 'old' && pose.version !== 'old' && cap.setFinish;
  syncPose();
  pose.version = k;
  renderControls();
  if (hot) {
    cap.setFinish(k);
    cap.draw();
    display();
    return;
  }
  loaded = false;
  ++loadId;
  cancelAnimationFrame(handle);
  $('pending').hidden = false;
  const url = new URL(k === 'old' ? 'original/' : 'current/', location.href);
  url.search = new URLSearchParams({dev:'1',shot:'1',skip:'1',orn:k});
  frame.src = url;
}
function setForm(m) {
  if (!loaded || measured || m === pose.form) return;
  exitDetail();
  syncPose();
  pose.form = m;
  renderControls();
  if (pose.moving) cap.mode(m);
  else {
    pose.yaw = 0;
    pose.pitch = pitchFor(m);
    freezeAtPose();
  }
}
function keyboard(e) {
  if (!loaded || measured || e.altKey || e.ctrlKey || e.metaKey || $('options').open || e.repeat) return;
  if (!['1','2','3',' ','h','H','z','Z'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === ' ') play(!pose.moving);
  else if (e.key.toLowerCase() === 'h') $('hide').click();
  else if (e.key.toLowerCase() === 'z') $('zoom').click();
  else version(versions[+e.key-1]);
}
frame.onload = () => {
  const request=loadId;
  const child = frame.contentWindow;
  if (child.location.href==='about:blank') return;
  const start = performance.now();
  async function connect() {
    if (request!==loadId) return;
    if (!child.__cap || !child.XmasUI?._dev) {
      if (performance.now() - start > 30000) $('pending').textContent = '场景未就绪，请确认浏览器支持 WebGL 2。';
      else requestAnimationFrame(connect);
      return;
    }
    scene = child.XmasScene;
    cap = child.__cap;
    cap.manual(true);
    if (!query.has('ui')) {
      const ui=child.document.getElementById('ui');
      ui.hidden=true;
      ui.style.display='none';
      scene.setInsets?.(0,0,true);
    }
    cap.matchFrame?.($('match').checked);
    child.document.getElementById('veil').style.display = 'none';
    if(query.has('ui')){
      // Optional UI comparison uses the app's own controls. The preview is
      // always synthetic and can never request permission for a real camera.
      const demo=query.get('panel');
      const ui=child.XmasUI;
      ui._dev.unveil();
      if(pose.form!==scene.mode){
        cap.set({mode:pose.form});
        // Let the app update its active label before capturing a menu or HUD.
        await new Promise(child.requestAnimationFrame.bind(child));
        if(request!==loadId)return;
      }
      ui.setPalette($('color').value);
      if (demo==='menu'||demo==='palette'){
        ui.sheet(true);
        if(demo==='palette')child.document.querySelector('#swatches [data-k="'+$('color').value+'"]')?.click();
      }else if(demo==='eye'||demo==='orb'){
        await child.__dev.synthCam();
        ui.setPreview(demo==='orb');
      }
      await child.document.fonts.ready;
      if (request!==loadId) return;
      for(const a of child.document.getAnimations()){
        if(Number.isFinite(a.effect.getComputedTiming().endTime))a.finish();
      }
      ui._dev.frameInsets?.(true);
    }
    cap.pal($('color').value);
    scene.setSpinSpeed(+$('spin').value);
    quality();
    initialFrame();
    child.addEventListener('keydown', e => {
      keyboard(e);
      // The hidden UI must never start music or open the camera through a scene shortcut.
      if (!e.ctrlKey && !e.altKey && !e.metaKey) e.stopImmediatePropagation();
    }, true);
    scene.canvas.addEventListener('pointerdown', e => {
      if (document.body.classList.contains('clear') && e.clientX < 90 && e.clientY < 90) {
        document.body.classList.remove('clear');
        e.stopImmediatePropagation();
      } else if (loupe.z===1) study = null;
    }, true);
    magnify(loupe.z);
    pan(scene.canvas);
    scene.canvas.addEventListener('pointermove', () => {
      if (scene.dragging && !pose.moving) {
        cap.set({vy:0,vp:0});
        cap.step(1,0);
        display();
      }
    });
    child.addEventListener('resize', () => {
      if (!pose.moving) setTimeout(() => {if (loaded && !pose.moving && child.__cap === cap) {syncPose();initialFrame();}},200);
    });
    loaded = true;
    $('pending').hidden = true;
    renderControls();
    handle = requestAnimationFrame(animate);
  }
  connect();
};
document.addEventListener('keydown', keyboard);
document.querySelectorAll('[data-version]').forEach(b => b.onclick = () => version(b.dataset.version));
document.querySelectorAll('[data-form]').forEach(b => b.onclick = () => setForm(b.dataset.form));
$('hide').onclick = () => {
  const clean = document.body.classList.toggle('clear');
  if (clean) document.body.focus({preventScroll:true});
  else $('hide').focus({preventScroll:true});
};
$('play').onclick = () => play(!pose.moving);
$('home').onclick = () => {
  play(false);
  exitDetail();
  magnify(1);
  Object.assign(pose, {yaw:0,pitch:pitchFor(pose.form),t:defaultTime});
  freezeAtPose();
};
$('turn').onclick = () => {
  play(false);
  pose.yaw += Math.PI/4;
  freezeAtPose();
};
$('tick').onclick = () => {
  play(false);
  if(study){
    study.elapsed += .25;
    if(study.elapsed>8)study=null;
  }
  cap.step(15,1/60);
  display();
};
$('color').onchange = () => {cap.pal($('color').value);cap.draw();};
$('quality').onchange = () => {quality();cap.step(1,0);display();};
$('match').onchange = () => {
  cap.matchFrame?.($('match').checked);
  cap.step(1,0);
};
$('snow').onchange = () => {
  scene.setSnow($('snow').checked);
  cap.set({snowK:+$('snow').checked});
  cap.step(1,0);
};
$('spin').onchange = () => {
  savedSpin=null;
  scene.setSpinSpeed(+$('spin').value);
  if(study)initialFrame();
};
$('more').onclick = () => {
  $('time').value = cap.S.t.toFixed(2);
  $('speedResult').textContent = '';
  $('options').showModal();
  display();
};
function exitDetail(){
  if(savedSpin==null)return;
  $('spin').value=savedSpin;
  scene.setSpinSpeed(+savedSpin);
  savedSpin=null;
  magnify(1);
}
$('macro').onclick=()=>{
  if(measured)return;
  $('options').close();
  savedSpin ??= $('spin').value;
  $('spin').value='0';
  scene.setSpinSpeed(0);
  Object.assign(pose,{form:'tree',t:10.65,yaw:0,pitch:.04});
  freezeAtPose();
  Object.assign(loupe,{x:.46,y:.522});
  magnify(4);
  play(true);
};
$('study').onclick=()=>{
  $('options').close();
  play(false);
  exitDetail();
  magnify(1);
  study = studyPose('tree',pose.form==='tree'?'galaxy':pose.form,1.6);
  initialFrame();
  renderControls();
};
$('remember').onclick=()=>{
  syncPose();
  const qs=new URLSearchParams({v:pose.version,form:pose.form,t:pose.t.toFixed(4),
    y:pose.yaw.toFixed(5),p:pose.pitch.toFixed(5),color:$('color').value,quality:$('quality').value,
    snow:+$('snow').checked,spin:$('spin').value,match:+$('match').checked,z:loupe.z,
    x:loupe.x.toFixed(5),cy:loupe.y.toFixed(5),still:1});
  if(study){
    qs.set('from',study.from);
    qs.set('elapsed',String(study.elapsed));
    qs.set('t',String(study.t));
    qs.set('y',String(study.yaw));
    qs.set('p',String(study.pitch));
  }
  for(const key of ['native','ui','panel']) if(query.has(key))qs.set(key,query.get(key));
  history.replaceState(null,'','?'+qs);
  $('speedResult').textContent=study?'已记录转场起点与经过时间。复制网址即可重现此帧。':'已写入地址栏。复制网址即可回到此时刻、视角和目标形态。';
};
$('lock').onclick = () => {
  play(false);
  pose.t = Math.max(0,Math.min(9999, +$('time').value || 0));
  freezeAtPose();
  $('options').close();
};
$('close').onclick = () => $('options').close();
$('options').addEventListener('cancel', () => { if(measured) measured='cancelled'; });
$('zoom').onclick = () => magnify(loupe.z === 4 ? 1 : loupe.z * 2);
$('save').onclick = () => {
  cap.draw();
  const link = document.createElement('a');
  link.download = ['tree',pose.version,scene.mode,$('color').value,cap.S.t.toFixed(2)].join('-') + '.png';
  scene.canvas.toBlob(blob => {
    if (!blob) return;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
};
async function sample() {
  if (!loaded || measured) return;
  measured = true;
  const gl = cap.objs.renderer.getContext();
  const pixel = new Uint8Array(4);
  const t = [];
  const wasMoving = pose.moving;
  play(false);
  const echo = $('speedResult');
  const initial = { ...pose };
  const controls=[...$('options').querySelectorAll('button:not(#close),input,select')];
  for(const el of controls)el.disabled=true;
  try {
    for (let i=-8;i<36;i++) {
      await new Promise(requestAnimationFrame);
      if (measured !== true || !$('options').open) break;
      const start = performance.now();
      cap.step(1,1/60);
      gl.readPixels(0,0,1,1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i>=0) t.push(performance.now()-start);
      echo.textContent = i<0 ? '预热中' : '正在采样 ' + (i+1) + ' / 36';
    }
    t.sort((x,y)=>x-y);
    if (t.length === 36) {
      echo.textContent = '固定步长含读回，36 帧中位数 ' + ((t[17]+t[18])/2).toFixed(2)
        + ' ms，P95 ' + t[34].toFixed(2) + ' ms。仅供同机对照。';
    }
  } finally {
    measured = false;
    for(const el of controls)el.disabled=false;
    Object.assign(pose,initial);
    initialFrame();
    play(wasMoving);
  }
}
$('speed').onclick = sample;
version(pose.version);
