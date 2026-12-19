//@ interface layer: shared helpers and constants (one classic-script scope across src/ui/*.js)
// =====================================================================
// Gesture 3D Christmas Tree · Stage 4.4 (music preference migration v3) · Stage 4.0 · interface layer (Stage 2.1 + real-gesture feedback + 4.0 speeds & music)
// Talks to the scene only through window.XmasScene (scene.js) and to gesture
// recognition only through window.XmasGesture (defined here; Stage 3 plugs in).
// =====================================================================
(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const root=$('#ui');
let SHOT=false;
/*@dev*/
const Qs=new URLSearchParams(location.search),DEV=Qs.get('dev')==='1';
SHOT=DEV&&Qs.has('shot');
/*@enddev*/
const MODES=['tree','galaxy','g1','g2','g3'];
const FORMS={
  tree:{zh:'圣诞树',en:'Tree',key:'T',g:'握拳',gk:'fist'},
  galaxy:{zh:'螺旋银河',en:'Galaxy',key:'G',g:'张开手掌',gk:'open'},
  g1:{zh:'花环祝福',en:'Wreath',key:'1',g:'一根手指',gk:'one'},
  g2:{zh:'冬夜祝福',en:'Winter Night',key:'2',g:'两根手指',gk:'two'},
  g3:{zh:'雪花纹章',en:'Snow Crest',key:'3',g:'三根手指',gk:'three'}};
const G2M={fist:'tree',open:'galaxy',one:'g1',two:'g2',three:'g3'};
const isG=m=>m==='g1'||m==='g2'||m==='g3';
const hover=matchMedia('(hover:hover)').matches,coarse=matchMedia('(pointer:coarse)').matches;
if(hover)root.classList.add('hover');
const IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(coarse)$('#immx').lastChild.textContent='轻点此处退出沉浸';

