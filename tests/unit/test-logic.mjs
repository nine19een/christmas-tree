// =====================================================================
// Stage 3.0 · engineering-logic tests (Node 18+):  node test-logic.mjs
// Synthetic hands check that the state machine, hysteresis and rotation gates
// do what the design says. They are NOT evidence of recognition accuracy.
// =====================================================================
import { GesturePipeline, DEFAULTS, ROT_DEFAULTS, FingerClassifier, features } from '../../src/gesture/core.js';
import { synthHand, POSE, rng, jitter } from '../fixtures/synth-hand.js';

let pass = 0, fail = 0; const rows = [];
function check(name, ok, info = '') { (ok ? pass++ : fail++); rows.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); }
const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const clamp01 = x => Math.max(0, Math.min(1, x));

/**
 * Drive a pipeline with a timeline. seg(t) → hand options or null. Inference at `hz`, rendering at 60 Hz.
 * Returns events with timestamps, total applied rotation and per-render-frame outputs.
 */
function run(seg, { ms, hz = 30, seed = 7, noise = 0.0015, p = new GesturePipeline() } = {}) {
  const r = rng(seed), ev = [], fl = [], frames = [];
  let yaw = 0, pitch = 0, nextInf = 0;
  for (let t = 0; t <= ms; t += 1000 / 60) {
    if (t >= nextInf) {
      nextInf += 1000 / hz;
      const o = seg(t);
      const hand = o ? jitter(synthHand(o), noise, r) : null;
      const out = p.frame({ t, hand });
      for (const e of out.events) ev.push({ t, ...e });
      if (out.fling) fl.push({ t, v: out.fling });
    }
    const d = p.rot.step(1000 / 60);
    frames.push(d);
    if (d) { yaw += d[0]; pitch += d[1]; }
  }
  return { ev, fl, yaw, pitch, frames, confirms: ev.filter(e => e.type === 'confirm'), p };
}
const deg = r => (r * 180 / Math.PI).toFixed(1) + '°';

// ---- 1. static poses across orientations (geometry sanity, not accuracy) ----
{
  const ors = [{}, { roll: 35 }, { roll: -70 }, { yaw: 55 }, { pitch: -45 }, { yaw: 180 }, { roll: 90 }, { pitch: 35, yaw: -40 }];
  let ok = 0, n = 0;
  for (const [g, e] of Object.entries(POSE)) for (const o of ors) {
    const lab = new FingerClassifier().update(features(synthHand({ ext: e, ...o })).ext, 0).label; n++; if (lab === g) ok++;
    const lab2 = new FingerClassifier().update(features((h => ({ image: h.image, aspect: h.aspect }))(synthHand({ ext: e, ...o }))).ext, 0).label;
    if (lab2 === g) ok++; n++;
  }
  check('static: 5 poses × 8 orientations, world + image-only features', ok === n, `${ok}/${n}`);
  const weak3 = new FingerClassifier().update(features(synthHand({ ext: [1, 1, 0.55, 0.3] })).ext, 0).label;
  const lazy2 = new FingerClassifier().update(features(synthHand({ ext: [1, 1, 0.2, 0.1] })).ext, 0).label;
  check('three tolerance: ring half-straight, pinky partly up → three', weak3 === 'three', weak3);
  check('two stays two when ring/pinky curled loosely', lazy2 === 'two', lazy2);
}

// ---- 2. transitions: open ↔ fist must not trigger greetings ----
// fingers move with a stagger: index leads, pinky trails (the usual case that passes through 1/2/3)
function morph(from, to, t0, dur, stagger) {
  return t => POSE[from].map((v, i) => {
    const u = clamp01((t - t0 - i * stagger) / dur); const s = u * u * (3 - 2 * u);
    return v + (POSE[to][i] - v) * s;
  });
}
for (const [a, b] of [['fist', 'open'], ['open', 'fist'], ['three', 'one'], ['one', 'three'], ['two', 'fist'], ['fist', 'three'], ['open', 'two']]) {
  for (const [dur, stg, hz] of [[160, 40, 30], [220, 70, 30], [300, 90, 30], [220, 70, 15]]) {
    const m = morph(a, b, 900, dur, stg);
    const R = run(t => ({ ext: m(t), cx: 0.5, cy: 0.55 }), { ms: 2200, hz });
    const gs = R.confirms.map(c => c.g);
    const ok = gs.length === 2 && gs[0] === a && gs[1] === b;
    const lat = R.confirms[1] ? Math.round(R.confirms[1].t - (900 + dur + 3 * stg)) : NaN;
    check(`transition ${a}→${b} (${dur}ms, stagger ${stg}ms, ${hz}Hz)`, ok, `confirms ${gs.join(' → ')}; settle→confirm ${lat}ms`);
  }
}

// ---- 3. a deliberately slow, hesitant transition: does a held intermediate get confirmed? ----
{
  // open → fist, but the user pauses 400 ms with index+middle still up (a real "two")
  const seq = t => t < 800 ? POSE.open : t < 950 ? lerp(POSE.open, POSE.two, (t - 800) / 150) : t < 1350 ? POSE.two : t < 1500 ? lerp(POSE.two, POSE.fist, (t - 1350) / 150) : POSE.fist;
  const R = run(t => ({ ext: seq(t) }), { ms: 2400 });
  check('a pose actually held 400 ms is honoured (open → two → fist)', R.confirms.map(c => c.g).join() === 'open,two,fist', R.confirms.map(c => c.g).join(' → '));
}

// ---- 4. holding a gesture: exactly one confirm; no restart ----
{
  const R = run(() => ({ ext: POSE.fist }), { ms: 6000 });
  check('hold fist 6 s → exactly 1 confirm', R.confirms.length === 1, `confirm at ${Math.round(R.confirms[0]?.t)}ms`);
  const R2 = run(() => ({ ext: POSE.three }), { ms: 3000, noise: 0.004 });
  check('hold three with 3× landmark jitter → exactly 1 confirm', R2.confirms.length === 1);
}

// ---- 5. dropouts and re-acquisition ----
{
  const short = run(t => (t > 1500 && t < 1700) ? null : { ext: POSE.two }, { ms: 3000 });
  check('200 ms dropout while holding: no hand-lost event, no re-confirm',
    short.confirms.length === 1 && !short.ev.some(e => e.type === 'hand' && !e.present), `${short.confirms.length} confirm(s)`);
  const long = run(t => (t > 1500 && t < 2800) ? null : { ext: POSE.two }, { ms: 4200 });
  check('1.3 s away, same pose on return → confirmed again (new intent)', long.confirms.length === 2 && long.ev.some(e => e.type === 'hand' && !e.present));
  const mid = run(t => (t > 1500 && t < 2000) ? null : { ext: POSE.two }, { ms: 3400 });
  check('0.5 s away, same pose on return → treated as the same hold', mid.confirms.length === 1);
}

// ---- 6. palm moving fast: shape noise during the move must not switch ----
{
  // hand sweeps 0.5 of the frame in 250 ms while the classifier sees a flickering ring finger (blur)
  const r = rng(3);
  const R = run(t => {
    const mv = t > 1200 && t < 1450; const x = 0.7 - clamp01((t - 1200) / 250) * 0.5;
    return { ext: mv ? [1, 1, r() > 0.5 ? 0.9 : 0.1, 0] : POSE.two, cx: x, cy: 0.55 };
  }, { ms: 2600 });
  check('fast sweep with blurred ring finger: stays on "two"', R.confirms.map(c => c.g).join() === 'two', R.confirms.map(c => c.g).join(' → '));
}

// ---- 7. rotation: still hand, tremor only ----
{
  const R = run(() => ({ ext: POSE.open, cx: 0.5, cy: 0.55 }), { ms: 4000, noise: 0.003 });
  const calls = R.frames.filter(Boolean).length;
  check('still hand with tremor → no rotation calls', calls === 0 && Math.abs(R.yaw) < 1e-3, `${calls} calls, yaw ${deg(R.yaw)}`);
}
// ---- 8. rotation: changing the gesture in place ----
{
  const m = morph('fist', 'open', 1200, 200, 60);
  const R = run(t => ({ ext: m(t), cx: 0.5, cy: 0.55 }), { ms: 2400 });
  check('fist → open in place → |rotation| < 1°', Math.abs(R.yaw) < 0.0175 && Math.abs(R.pitch) < 0.0175, `yaw ${deg(R.yaw)} pitch ${deg(R.pitch)}`);
}
// ---- 9. rotation: direction and mirror ----
{
  // the user moves the hand to THEIR right: raw camera x decreases
  const R = run(t => ({ ext: POSE.open, cx: 0.62 - clamp01((t - 1000) / 900) * 0.24, cy: 0.55 }), { ms: 2600 });
  check("hand to the user's right → positive yaw (same as dragging the mouse right)", R.yaw > 0.2, `yaw ${deg(R.yaw)}, pitch ${deg(R.pitch)}`);
  check('horizontal move barely tilts (axis lock)', Math.abs(R.pitch) < Math.abs(R.yaw) * 0.08, `pitch/yaw ${(R.pitch / R.yaw).toFixed(3)}`);
  // distance invariance: same physical motion, hand twice as far (half size)
  const far = run(t => ({ ext: POSE.open, scale: 1.0, cx: 0.56 - clamp01((t - 1000) / 900) * 0.12, cy: 0.55 }), { ms: 2600 });
  check('same arm motion at 2× distance → similar yaw (palm-size normalisation)', Math.abs(far.yaw / R.yaw - 1) < 0.2, `near ${deg(R.yaw)} far ${deg(far.yaw)}`);
}
// ---- 10. entering the frame from the bottom ----
{
  const R = run(t => t < 1000 ? null : { ext: POSE.open, cx: 0.5, cy: Math.max(0.6, 1.02 - (t - 1000) / 400 * 0.42) }, { ms: 2400 });
  check('hand rising into frame from the bottom → |pitch| < 2°', Math.abs(R.pitch) < 0.035, `pitch ${deg(R.pitch)} yaw ${deg(R.yaw)}`);
}
// ---- 11. leaving the frame downwards (dropping the arm) ----
{
  const R = run(t => {
    if (t < 1500) return { ext: POSE.open, cx: 0.5, cy: 0.6 };
    const y = 0.6 + (t - 1500) / 300 * 0.5; return y > 1.0 ? null : { ext: POSE.open, cx: 0.5, cy: y };
  }, { ms: 2600 });
  check('dropping the arm out of frame → |pitch| < 4°', Math.abs(R.pitch) < 0.07, `pitch ${deg(R.pitch)}`);
}
// ---- 12. swipe → inertia hand-off, return stroke damped ----
{
  const sw = t => {
    if (t < 1000) return 0.62;
    if (t < 1180) return 0.62 - (t - 1000) / 180 * 0.3;        // fast swipe to the user's right
    if (t < 1300) return 0.32;
    if (t < 1900) return 0.32 + (t - 1300) / 600 * 0.3;         // slow return
    return 0.62;
  };
  const R = run(t => ({ ext: POSE.open, cx: sw(t), cy: 0.55 }), { ms: 2400 });
  const before = run(t => ({ ext: POSE.open, cx: Math.min(sw(t), t > 1300 ? 0.32 : 1), cy: 0.55 }), { ms: 2400 });
  check('fast swipe → one fling with positive yaw speed', R.fl.length === 1 && R.fl[0].v[0] > 0, R.fl.map(f => f.v[0].toFixed(2) + ' rad/s').join(', '));
  check('slow return stroke right after a swipe undoes < 30% of it', R.yaw > before.yaw * 0.7, `net ${deg(R.yaw)} vs swipe ${deg(before.yaw)}`);
}
// ---- 13. smooth output at render rate even at 15 Hz inference ----
for (const hz of [30, 15]) {
  const R = run(t => ({ ext: POSE.open, cx: 0.65 - clamp01((t - 1000) / 1200) * 0.3, cy: 0.55 }), { ms: 2400, hz });
  const span = R.frames.slice(Math.round(1350 / (1000 / 60)), Math.round(2100 / (1000 / 60)));
  const nz = span.filter(Boolean).map(d => d[0]);
  const ratio = nz.length / span.length;
  const mx = Math.max(...nz), mn = Math.min(...nz);
  check(`continuous drag at ${hz} Hz inference → rotation on every 60 Hz frame`, ratio > 0.98, `${(ratio * 100).toFixed(0)}% frames, per-frame step ${deg(mn)}–${deg(mx)}`);
}
// ---- 14. recenter protection ----
{
  const p = new GesturePipeline();
  const R = run(t => { if (Math.abs(t - 1500) < 9) p.rot.holdOff(t, 900); return { ext: POSE.open, cx: 0.5 + 0.004 * Math.sin(t / 90), cy: 0.55 }; }, { ms: 2600, p, noise: 0.002 });
  const after = R.frames.slice(Math.round(1500 / (1000 / 60)), Math.round(2400 / (1000 / 60))).filter(Boolean).length;
  check('after recenter: small hand drift cannot cancel it', after === 0, `${after} rotate calls within 0.9 s`);
}
// ---- 15. tracking jumps to another hand (second person / other hand) ----
{
  const R = run(t => t < 1500 ? { ext: POSE.open, cx: 0.7, cy: 0.55 } : { ext: POSE.two, cx: 0.25, cy: 0.5 }, { ms: 2600 });
  check('tracking jumps to a different hand → no rotation spike, new pose confirmed normally', Math.abs(R.yaw) < 0.02 && R.confirms.map(c => c.g).join() === 'open,two', `yaw ${deg(R.yaw)}; ${R.confirms.map(c => c.g).join(' → ')}`);
}
// ---- 16. confirmation latency summary ----
{
  const lat = {};
  for (const g of ['fist', 'open', 'one', 'two', 'three']) for (const hz of [30, 20, 15]) {
    const from = g === 'fist' ? 'open' : 'fist';
    const m = morph(from, g, 1000, 180, 40);
    const R = run(t => ({ ext: m(t) }), { ms: 2500, hz });
    const c = R.confirms.find(c => c.g === g); lat[g] = lat[g] || {}; lat[g][hz] = c ? Math.round(c.t - 1000) : null;
  }
  rows.push('\nLatency from the start of the hand movement to confirm (ms) — synthetic, excludes camera + inference latency:');
  rows.push('gesture   30Hz  20Hz  15Hz');
  for (const g in lat) rows.push(`${g.padEnd(8)}  ${String(lat[g][30]).padStart(4)}  ${String(lat[g][20]).padStart(4)}  ${String(lat[g][15]).padStart(4)}`);
}

console.log(rows.join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
