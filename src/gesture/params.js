// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · ALL gesture tuning parameters
// One place for every number that Stage 3.2 may need to change.
// The core classes keep references to these objects, so in dev mode a
// live edit (diagnostics panel → 参数) takes effect immediately.
// Values are the Stage 3.0 starting points — not yet tuned on real devices.
// =====================================================================

export const GESTURE = {
  // ---- finger extension (classification) ----
  flexStraight: 40,    // deg, summed flexion at MCP+PIP+DIP that still counts as fully straight
  flexCurled: 170,     // deg, summed flexion that counts as fully curled
  wAngle: 0.65,        // blend: joint-angle score vs tip-distance score
  extOn: 0.62,         // hysteresis: curled → extended above this
  extOff: 0.38,        // hysteresis: extended → curled below this
  smoothMs: 60,        // EMA on extension scores (classification + finger speed)
  three: { ringMin: 0.45, ringOverPinky: 0.25, pinkyMax: 0.5 }, // number 3: ring/pinky tendon coupling
  alias3: false,       // also accept middle+ring+pinky (OK-sign style 3) — off by decision
  // ---- frame quality ----
  minPalm: 0.075,      // palm length / frame height below this → "too far"
  edge: 0.035,         // a landmark this close to the frame border → partly out
  // ---- confirmation (ms, real time) ----
  confirmMs: { fist: 150, open: 150, one: 210, two: 210, three: 230 },
  preStableMs: 60,     // a candidate is shown only after this long
  challengerMs: 60,    // a different label must persist this long before it replaces the candidate
  acquireMs: 120,      // ignore the first frames after the hand is (re)acquired
  lossGraceMs: 250,    // dropouts shorter than this are invisible
  latchResetMs: 900,   // hand away longer than this: the next pose counts as new even if identical
  jumpPalms: 1.5,      // palm jump between two frames (in palm lengths) treated as a different hand
  // ---- motion gates ----
  settleSpeed: 3.0,    // finger-extension speed (sum of 4 fingers, 1/s) above which fingers are "moving"
  fastPalm: 3.2,       // palm speed (palm lengths / s) above which the pose is not trusted
  // ---- "why nothing happens" hints ----
  stuckMs: 1600,       // hand present, nothing confirmable for this long → one hint per episode
  hintGapMs: 9000,
  darkLuma: 0.14,      // mean frame brightness below this → "too dark" hint
  darkNoHandMs: 6000,  // …when no hand has been found for this long
};

export const ROTATION = {
  // ---- sensitivity (Stage 3.2 vs 3.1: ≈+20 % slow, ≈+25–35 % medium, ≈+45 % fast; acceleration only above a knee) ----
  gainYaw: 1.25,        // rad per palm length at slow speed (3.1: 0.95)
  gainPitch: 0.38,      // relative to yaw (3.1: 0.5 → absolute vertical sensitivity unchanged)
  accel: 0.5,           // extra gain per palm/s above accelKnee
  accelKnee: 0.5,       // palm/s: slower moves get no acceleration (fine control)
  accelMax: 2.0,        // cap of the gain multiplier (3.1: 1.8)
  deadSpeed: 0.28,      // palm/s: slower than this is tremor
  axisLock: 2.0,        // one axis this many times faster than the other → the other is damped to 25 %
  filterMinCutoff: 1.2, // One Euro filter on the palm position
  filterBeta: 0.6,
  sizeSmooth: 0.08,     // per-frame EMA factor for palm size (~1 s at 30 Hz)
  maxGapMs: 250,        // two results further apart than this: no rotation is derived across the gap
  glitchSpeed: 25,      // palm/s: a jump of > ½ jumpPalms in one frame at this speed is a tracking glitch, not motion
  // ---- when rotation is paused ----
  settleMs: 220,        // after (re)acquisition: no rotation
  armSpeed: 0.8,        // …and none until the palm has paused below this (palm/s)
  armMs: 100,
  shapeHoldMs: 150,     // after a finger actually changes state (hysteresis flip): pause rotation this long
  shapeFastSpeed: 6.0,  // finger-extension speed (sum, 1/s) above which a shape change is under way (3.1 gated from 1.5)
  pitchFast: 2.2,       // vertical motion faster than this (palm/s) is an arm raise/drop: pitch fades out
  edgeZone: 0.08,       // palm this close to the top/bottom border → rotation fades (arm raised / dropped)
  // ---- output ----
  outTau: 45,           // ms, render-rate release of pending rotation
  minStep: 2e-5,        // rad; smaller outputs are dropped (every rotate call cancels the scene's idle spin)
  // ---- inertia hand-over (Stage 3.2: always at the speed the scene is visibly turning → no jump) ----
  handoffGain: 1.0,     // × current visible angular speed
  handoffMin: 0.6,      // rad/s: slower than this → no coast
  maxSpeed: 9.0,        // rad/s: one limit for dragging and coasting, so a hand-over never has to slow down (≈ 1.4 turns/s)
  handoffAvgMs: 60,     // ms, moving average of the visible output used as the hand-over speed
  flickSpeed: 2.6,      // palm/s peak that counts as a swipe
  flickDrop: 0.35,      // swipe ends when speed falls below this fraction of its peak
  flickWindowMs: 220,
  exitZone: 0.16,       // last palm position this close to the left/right edge = the hand left sideways
  pushMargin: 1.05,     // while coasting, a same-direction stroke faster than the scene (× this) pushes it
  coastPauseMs: 400,    // ms the hand must hold still to take a coasting scene back (a shorter stop at a stroke's end does not)
  coastEnd: 0.15,       // rad/s: coast this slow → normal dragging again (the idle spin has taken over)
  mode: 'drag',         // 'drag' | 'drag+edge'
  edgeRate: 0.9,        // rad/s at the very edge in 'drag+edge'
};

export const INFERENCE = {
  mpVersion: '1.3.0',                       // @mediapipe/tasks-vision, self-hosted under vendor/
  vendorBase: 'vendor/mediapipe/tasks-vision/1.3.0/',
  model: 'vendor/mediapipe/models/hand_landmarker.task',
  worker: 'gesture-worker.js',
  where: 'worker',     // 'worker' | 'main' (main is also the automatic fallback)
  delegate: 'CPU',     // 'CPU' | 'GPU'
  numHands: 1,
  minDetect: 0.5, minPresence: 0.5, minTracking: 0.5,
  hz: 30,              // target with a hand in view
  idleHz: 10,          // no hand in view
  mainThreadHz: 15,    // cap when running on the main thread
  hzSteps: [30, 24, 20, 15],
  slowFps: 50, slowWindows: 2,   // render below slowFps for N seconds → one step down
  fastFps: 57, fastWindows: 6,   // render above fastFps for N seconds → one step back up
  inputW: 320,         // frame width sent to the model (height follows the camera aspect)
  initTimeoutMs: 45000,
  idleTerminateMs: 60000,        // camera off this long → the worker (and its memory) is released
  camera: { width: 640, height: 480, frameRate: 30 },
};

export const UI = {
  hintMinGapMs: 8000,  // the interface never shows two gesture hints closer than this
};

export const DIAG = {
  seconds: 60,         // dev mode: rolling diagnostic record length
};

export const PARAMS = { gesture: GESTURE, rotation: ROTATION, inference: INFERENCE, ui: UI, diag: DIAG };
const DEFAULT_JSON = JSON.stringify(PARAMS);
export const defaults = () => JSON.parse(DEFAULT_JSON);

/** Deep-merge `src` into `dst` in place (only keys that already exist; types must match). */
export function mergeInto(dst, src, path = '', log = []) {
  for (const k of Object.keys(src || {})) {
    if (!(k in dst)) { log.push(`unknown ${path}${k}`); continue; }
    const a = dst[k], b = src[k];
    if (a && typeof a === 'object' && !Array.isArray(a)) { if (b && typeof b === 'object') mergeInto(a, b, `${path}${k}.`, log); else log.push(`bad ${path}${k}`); }
    else if (typeof a === typeof b || (Array.isArray(a) && Array.isArray(b))) dst[k] = b;
    else log.push(`type ${path}${k}`);
  }
  return log;
}
/** Reset every value back to the shipped defaults, keeping object identity. */
export function resetParams() { mergeInto(PARAMS, defaults()); }
