//@ renderer, post-processing (bloom), quality tier inputs
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
{
// =====================================================================================================
// Stage 3.2 · coast → idle-spin continuity, gesture yaw during a pitch-only view transition.
// Stage 3.1 · Stage 2.1 scene + gesture seams (patch_scene.py: rotateBy src/arbitration, fling, recenter event).
// Stage 4.4 · final art & motion (see patch_scene44.py)
// Stage 4.2 · final art: wreath lettering, winter-night star, crest ring, star, ornaments, palette guards (see patch_scene42.py)
// Stage 2.1 · scene module = Stage 1.7 scene with integration seams only (public API, live quality,
// no prototype DOM). Visual construction, shaders, palettes, motion and transitions are unchanged.
// Stage 1.7 · unified particle prototype (light and atmosphere calibration on top of Stage 1.6)
// Inherits the Stage 1.4 tree / greeting construction. New in 1.5:
//  - colour & light hierarchy: emerald is the body, gold is the line, red is the point, white is the flash
//  - transitions: every particle starts from where it actually is (snapshot into float textures),
//    so all 20 directed paths are direct, interruptible, and independent of the viewing angle
//  - spiral galaxy, greeting idle motion, rebuilt winter forest, screen-space snowfall
// =====================================================================================================
// V2.0 · the calibration query parameters of the prototype stages are read only in development mode (?dev=1)
const Q0=new URLSearchParams(location.search);const DEV=Q0.get('dev')==='1';const Q=DEV?Q0:new URLSearchParams();
const LITE=Q.get('lite')==='1'||innerWidth*innerHeight<600000;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:DEV,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,+(Q.get('pr')||2)));renderer.setSize(innerWidth,innerHeight);
const TM={aces:THREE.ACESFilmicToneMapping,neutral:THREE.NeutralToneMapping,agx:THREE.AgXToneMapping};
renderer.toneMapping=TM[Q.get('tm')||'neutral'];// Stage 1.7: ACES was tested and rejected (it desaturates the emerald); white-hot cores come from the light-source sprites insteadrenderer.toneMappingExposure=+(Q.get('exp')||1.0);
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,0.1,600);scene.add(camera);
const rtMain=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:4});
const composer=new EffectComposer(renderer,rtMain);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),+(Q.get('bs')||0.5),+(Q.get('br')||0.38),+(Q.get('bt')||0.82));composer.addPass(bloom);composer.addPass(new OutputPass());

