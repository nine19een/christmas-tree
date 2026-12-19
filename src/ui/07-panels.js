//@ settings sheet, overlays, immersive, fullscreen, keyboard shortcuts
// ---------------- sheet / overlays / immersive / fullscreen ----------------
const bMenu=$('#bMenu'),panel=$('#sheet'),panelBody=$('#sheet .in'),expandColours=$('#expandColours');
// Keep keyboard hit areas in step with the fading chrome. On a phone the
// preview replaces the title, and the bottom sheet replaces the form rail.
function syncChrome(){
  const hidden=imm||!!ovOpen||root.classList.contains('veiled');
  const por=root.dataset.l==='por', menu=root.classList.contains('menu-open');
  const orb=preview&&(cam==='on'||cam==='starting');
  $('#mark').inert=hidden||(por&&orb);
  rail.inert=hidden||(por&&menu);
  $('#tools').inert=hidden||(menu&&(root.dataset.l!=='desk'||previewing()));
  for(const el of $$('#tools>.tool:not(.t-menu),#tools>.musgrp'))el.inert=menu;
  $('#immx').inert=!imm||!!ovOpen;
}
// Also collapse on tablets and near-square laptops, where a full panel would
// hide the outer branches. Leave the complete mixer visible on wide desktops.
const compactMenu=()=>root.dataset.l!=='desk'||innerWidth<Math.max(1190,836+(curMode==='tree'?.82:curMode==='g2'?1.34:1.01)*innerHeight);
const previewing=()=>root.classList.contains('menu-open')&&root.classList.contains('colour-preview');
let panelMove;
function previewColours(on,animate=true){
  const was=previewing();
  const before=on!==was&&animate?panelBody.getBoundingClientRect():null;
  on=!!on&&compactMenu()&&root.classList.contains('menu-open');
  root.classList.toggle('colour-preview',on);
  expandColours.setAttribute('aria-expanded',String(!on));
  expandColours.setAttribute('aria-label',on?'展开设置':'只看配色');
  if(on!==was){
    panelBody.scrollTop=0;
    panelMove?.cancel();
    if(before&&panelBody.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      const after=panelBody.getBoundingClientRect();
      const dy=root.dataset.l==='por'?before.top-after.top:0;
      panelMove=panelBody.animate([{opacity:.55,translate:'0 '+dy+'px'},{opacity:1,translate:'0 0'}],
        {duration:360,easing:'cubic-bezier(.22,.8,.24,1)'});
    }
  }
  syncChrome();
  frameInsets();
}
function sheet(on){
  if(on===root.classList.contains('menu-open'))return;
  panel.inert=!on;
  root.classList.toggle('menu-open',on);
  syncChrome();
  bMenu.setAttribute('aria-expanded',on);bMenu.setAttribute('aria-pressed',on);
  if(on){
    hideHint();
    root.classList.remove('colour-preview');
    panelBody.scrollTop=0;
    previewColours(false,false);
    if(kbdNav)$('#sheetX').focus({preventScroll:true});
  }else{
    panelMove?.cancel();
    frameInsets();
    if(kbdNav)bMenu.focus({preventScroll:true});
  }
}
let swiped=false;
expandColours.onclick=e=>{if(!swiped||e.detail===0)previewColours(!previewing());};
// Swipe the short handle, leaving native scrolling and all colour controls to the browser.
let handleStart=null;
expandColours.addEventListener('pointerdown',e=>{
  swiped=false;
  handleStart=e.clientY;
  expandColours.setPointerCapture(e.pointerId);
});
expandColours.addEventListener('pointercancel',()=>{handleStart=null;});
expandColours.addEventListener('pointerup',e=>{
  if(handleStart===null)return;
  const dy=e.clientY-handleStart;
  handleStart=null;
  if(Math.abs(dy)<15)return;
  previewColours(dy>0);
  // The synthetic click following a swipe must not toggle the panel a second time.
  swiped=true;
});
bMenu.onclick=()=>sheet(!root.classList.contains('menu-open'));$('#sheetX').onclick=()=>sheet(false);
let ovOpen=null,ovReturn=null;
function openOv(id){sheet(false);if(ovOpen)closeOv();ovReturn=document.activeElement;ovOpen=$('#'+id);ovOpen.inert=false;ovOpen.classList.add('on');root.classList.add('ov-open');syncChrome();
  if(kbdNav)setTimeout(()=>ovOpen&&ovOpen.querySelector('.x').focus({preventScroll:true}),50);}
function closeOv(){if(ovOpen){ovOpen.classList.remove('on');ovOpen.inert=true;ovOpen=null;}root.classList.remove('ov-open');syncChrome();if(kbdNav&&ovReturn&&ovReturn.focus)ovReturn.focus({preventScroll:true});ovReturn=null;}
for(const o of $$('.ov'))o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-close]'))closeOv();});
$('#lGuide').onclick=()=>openOv('guide');$('#lAbout').onclick=()=>openOv('about');
$('#mark').onclick=()=>openOv('about');$('#mark').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openOv('about');}};
let imm=false,wkT=null;
function wake(ms){root.classList.add('wake');document.body.classList.remove('nocursor');clearTimeout(wkT);wkT=setTimeout(()=>{root.classList.remove('wake');if(imm&&!coarse)document.body.classList.add('nocursor');},ms);}
function setImm(on){imm=on;root.classList.toggle('imm',on);frameInsets();
  syncChrome();
  $('#sImm').setAttribute('aria-checked',on);sheet(false);closeOv();
  if(on){hideHint();wake(SHOT?1e9:2600);}else{clearTimeout(wkT);root.classList.remove('wake');document.body.classList.remove('nocursor');}}
$('#bImm').onclick=()=>setImm(true);$('#sImm').onclick=()=>setImm(!imm);$('#immx').onclick=()=>setImm(false);
const fsEl=document.documentElement,fsOK=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const inFs=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function toggleFs(){if(!fsOK){whisper('此设备不支持网页全屏 · 可使用沉浸模式');return;}
  if(inFs())(document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else{const r=(fsEl.requestFullscreen||fsEl.webkitRequestFullscreen).call(fsEl);if(r&&r.catch)r.catch(()=>whisper('浏览器拒绝了全屏请求'));}}
for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,()=>$('#sFs').setAttribute('aria-checked',inFs()));
$('#sFs').onclick=toggleFs;
if(!fsOK){$('#rowFs').classList.add('dis');$('#rowFs .r').innerHTML='<span>此设备不支持 · 可用沉浸模式</span>';}
function setSnow(on){if(!scene)return;scene.setSnow(on);prefs.snow=on;save();$('#rowSnowV').classList.toggle('dim',!on);}
$('#sSnow').onclick=()=>setSnow(!scene.snow);
// Stage 4.0 · speeds. Snowfall speed is remembered while the snow is off and comes back with it.
function markSeg(el,v){for(const b of el.children)b.setAttribute('aria-checked',b.dataset.v===v);}
function setSpin(k){if(!(k in SPIN))return;prefs.spin=k;save();markSeg($('#spinSeg'),k);if(scene)scene.setSpinSpeed(SPIN[k]);}
function setSnowSpeed(k){if(!(k in SNOWV))return;prefs.snowSpeed=k;save();markSeg($('#snowSeg'),k);if(scene)scene.setSnowSpeed(SNOWV[k]);}
$('#spinSeg').onclick=e=>{const b=e.target.closest('button');if(b)setSpin(b.dataset.v);};
$('#snowSeg').onclick=e=>{const b=e.target.closest('button');if(b)setSnowSpeed(b.dataset.v);};
const doRecenter=()=>{if(scene)scene.recenter(true);dragged=false;};
$('#recenter').onclick=doRecenter;$('#sRc').onclick=doRecenter;

// ---------------- keyboard (scene shortcuts live here too) ----------------
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;const k=e.key.toLowerCase(),t=e.target;
  if(k==='escape'){if(ovOpen)closeOv();else if(root.classList.contains('menu-open'))sheet(false);else if(imm)setImm(false);return;}
  if(t&&(t.isContentEditable||(t.tagName==='INPUT'&&t.type!=='range')||t.tagName==='TEXTAREA'))return;
  if(!scene)return;
  const mk={t:'tree',g:'galaxy','1':'g1','2':'g2','3':'g3'}[k];if(mk){go(mk);hideHint();return;}
  if(k==='r'){doRecenter();return;}if(k==='s'){setSnow(!scene.snow);return;}
  if(k==='c'){cam==='on'||cam==='starting'?camOff():camOn();return;}
  if(k==='v'&&cam==='on'){setPreview(!preview);return;}
  if(k==='m'){toggleMusic();return;}if(k==='i'){setImm(!imm);return;}if(k==='f'){toggleFs();return;}
  if(k==='h'||k==='?'){ovOpen?closeOv():openOv('guide');}});

