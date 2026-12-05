// =====================================================================
// Stage 3.1 · additional engineering-logic tests (Node):  node test-gesture-31.mjs
// Synthetic hands only — checks the state machine and parameter handling,
// never recognition accuracy.
// =====================================================================
import { GesturePipeline, GESTURES } from '../../src/gesture/core.js';
import { PARAMS, GESTURE, ROTATION, INFERENCE, mergeInto, resetParams, defaults } from '../../src/gesture/params.js';
import { synthHand, POSE, rng, jitter } from '../fixtures/synth-hand.js';

let pass = 0, fail = 0;
const check = (n, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? '  — ' + info : ''}`); };
const clamp01 = x => Math.max(0, Math.min(1, x));
function run(seg, ms, hz = 30, noise = 0.0015, seed = 5) {
  const p = new GesturePipeline(GESTURE, ROTATION), r = rng(seed), conf = [];
  for (let t = 0; t <= ms; t += 1000 / hz) {
    const o = seg(t); const out = p.frame({ t, hand: o ? jitter(synthHand(o), noise, r) : null });
    for (const e of out.events) if (e.type === 'confirm') conf.push({ g: e.g, t });
  }
  return conf;
}
const morph = (a, b, t0, dur, stg) => t => POSE[a].map((v, i) => { const u = clamp01((t - t0 - i * stg) / dur); const s = u * u * (3 - 2 * u); return v + (POSE[b][i] - v) * s; });

// ---- all 20 directed transitions × 3 movement speeds × 3 inference rates ----
{
  let okN = 0, n = 0; const bad = [];
  for (const a of GESTURES) for (const b of GESTURES) if (a !== b)
    for (const [dur, stg] of [[150, 30], [230, 60], [320, 100]]) for (const hz of [30, 20, 15]) {
      const m = morph(a, b, 900, dur, stg); const c = run(t => ({ ext: m(t) }), 2400, hz).map(x => x.g).join('>');
      n++; if (c === `${a}>${b}`) okN++; else bad.push(`${a}→${b} ${dur}/${stg}/${hz}Hz: ${c}`);
    }
  check('20 directed transitions × 3 speeds × 3 rates: exactly start → target, no intermediate', okN === n, `${okN}/${n}${bad.length ? ' · ' + bad.slice(0, 3).join(' | ') : ''}`);
}
// ---- rapid chain: open → fist → three → one → two, each held ~350 ms ----
{
  const seq = ['open', 'fist', 'three', 'one', 'two'];
  const seg = t => { const k = Math.min(seq.length - 1, Math.floor(t / 600)); const u = t - k * 600; return { ext: k === 0 ? POSE.open : morph(seq[k - 1], seq[k], k * 600, 180, 40)(t) }; };
  const c = run(seg, 3300).map(x => x.g).join('>');
  check('rapid chain (≈0.6 s per gesture) → every gesture once, in order', c === seq.join('>'), c);
}
// ---- interruption before confirmation: a pose shorter than its confirm time never fires ----
{
  const seg = t => t < 800 ? { ext: POSE.fist } : t < 880 ? { ext: POSE.two } : { ext: morph('two', 'three', 880, 120, 0)(t) };
  const c = run(seg, 2000).map(x => x.g).join('>');
  check('pose abandoned before its confirm time (two, 80 ms) → only the final gesture fires', c === 'fist>three', c);
}
// ---- each gesture held: one confirm, any of 8 orientations ----
{
  const ors = [{}, { roll: 35 }, { roll: -70 }, { yaw: 55 }, { pitch: -40 }, { yaw: 180 }, { roll: 90 }, { pitch: 35, yaw: -40 }];
  let okN = 0, n = 0;
  for (const g of GESTURES) for (const o of ors) { n++; const c = run(() => ({ ext: POSE[g], ...o }), 2500); if (c.length === 1 && c[0].g === g) okN++; }
  check('each of the 5 gestures held in 8 orientations → exactly one correct confirm', okN === n, `${okN}/${n}`);
}
// ---- slow inference (≈3 Hz, e.g. a starved device): jumps and gaps never turn into rotation ----
{
  const rot = (seg, ms, hz) => { const p = new GesturePipeline(GESTURE, ROTATION); let y = 0; for (let t = 0; t <= ms; t += 1000 / hz) { const o = seg(t); p.frame({ t, hand: o ? synthHand(o) : null }); let d; while ((d = p.rot.step(16.7))) y += d[0]; } return y; };
  const jump = rot(t => ({ ext: POSE.fist, cx: t < 3000 ? 0.75 : 0.25 }), 5000, 3);
  check('3 Hz inference: tracking jump to another hand → no rotation', Math.abs(jump) < 0.02, `${(jump * 57.3).toFixed(1)}°`);
  const slow = rot(t => ({ ext: POSE.fist, cx: 0.62 - Math.min(1, Math.max(0, (t - 2000) / 1500)) * 0.24 }), 5000, 3);
  check('3 Hz inference: frames > maxGapMs apart are not integrated into rotation', Math.abs(slow) < 0.02, `${(slow * 57.3).toFixed(1)}°`);
  const ok30 = rot(t => ({ ext: POSE.fist, cx: 0.62 - Math.min(1, Math.max(0, (t - 2000) / 1500)) * 0.24 }), 5000, 30);
  check('…while the same motion at 30 Hz still rotates normally', ok30 > 0.4, `${(ok30 * 57.3).toFixed(1)}°`);
}
// ---- parameters: one place, live, mergeable ----
{
  const t0 = run(t => ({ ext: morph('open', 'fist', 500, 150, 20)(t) }), 2000).find(x => x.g === 'fist').t;
  GESTURE.confirmMs.fist = 450;
  const t1 = run(t => ({ ext: morph('open', 'fist', 500, 150, 20)(t) }), 2000).find(x => x.g === 'fist').t;
  check('a live parameter edit changes behaviour (confirmMs.fist 150 → 450 ms)', t1 - t0 > 250, `confirm at ${Math.round(t0)} → ${Math.round(t1)} ms`);
  resetParams();
  check('resetParams restores defaults without replacing the objects', GESTURE.confirmMs.fist === 150 && PARAMS.gesture === GESTURE);
  const log = mergeInto(PARAMS, { gesture: { extOn: 0.7, nope: 1 }, rotation: { gainYaw: 'x' } });
  check('mergeInto applies known keys and reports unknown / mistyped ones', GESTURE.extOn === 0.7 && ROTATION.gainYaw === defaults().rotation.gainYaw && log.length === 2, log.join(', '));
  resetParams();
  const keys = ['extOn', 'extOff', 'three', 'confirmMs', 'settleSpeed', 'fastPalm', 'lossGraceMs', 'acquireMs', 'latchResetMs'].every(k => k in GESTURE)
    && ['gainYaw', 'deadSpeed', 'filterMinCutoff', 'outTau', 'handoffGain', 'pushMargin', 'coastPauseMs', 'shapeHoldMs', 'accelKnee'].every(k => k in ROTATION)
    && ['hz', 'inputW', 'hzSteps', 'slowFps', 'idleHz', 'delegate'].every(k => k in INFERENCE);
  check('every tunable group requested for Stage 3.2 lives in params.js', keys);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
