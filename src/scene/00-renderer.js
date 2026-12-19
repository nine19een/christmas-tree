//@ renderer, post-processing (bloom), quality tier inputs
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
// The classic UI script checks WebGL 2 before this deferred module executes.
// In poster mode the context is unavailable, so never construct a renderer.
if (!document.getElementById('veil').classList.contains('nogl')) {
// =====================================================================================================
// Public builds always use the approved calibration, regardless of URL.
let DEV=false,Q=new URLSearchParams();
/*@dev*/
const options=new URLSearchParams(location.search);
DEV=options.get('dev')==='1';
if(DEV)Q=options;
/*@enddev*/
const LITE=Q.get('lite')==='1'||innerWidth*innerHeight<600000;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:DEV,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,+(Q.get('pr')||2)));renderer.setSize(innerWidth,innerHeight);
const TM={aces:THREE.ACESFilmicToneMapping,neutral:THREE.NeutralToneMapping,agx:THREE.AgXToneMapping};
// Neutral keeps the emerald saturated. Exposure follows the blended light mood in update().
renderer.toneMapping=TM[Q.get('tm')||'neutral'];
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,0.1,600);scene.add(camera);
const rtMain=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});
const composer=new EffectComposer(renderer,rtMain);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),+(Q.get('bs')||0.5),+(Q.get('br')||0.38),+(Q.get('bt')||0.82));composer.addPass(bloom);composer.addPass(new OutputPass());

