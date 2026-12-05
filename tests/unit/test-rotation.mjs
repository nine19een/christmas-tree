// =====================================================================
// Stage 3.2 · rotation feel — engineering-logic tests (Node):  node test-rotation-32.mjs
// Synthetic hands + a tiny scene model (inertia e^-2t, rotateBy zeroes it, fling sets it) — the same rules as
// scene.js. Checks mechanisms, not how it feels: that is Stage 3.2 manual testing.
// =====================================================================
import { GesturePipeline } from '../../src/gesture/core.js';
import { GESTURE, ROTATION } from '../../src/gesture/params.js';
import { synthHand, POSE, rng } from '../fixtures/synth-hand.js';

let pass = 0, fail = 0;
const check = (n, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? '  — ' + info : ''}`); };
const D = r => (r * 57.2958).toFixed(1) + '°';
const clamp01 = x => Math.max(0, Math.min(1, x));
// realistic-ish landmark noise: image ±0.004, world ±3 mm (MediaPipe jitter on a moving hand)
const noisy = (h, r, a = 0.004) => ({ ...h, image: h.image.map(p => [p[0] + (r() - .5) * 2 * a, p[1] + (r() - .5) * 2 * a, p[2]]), world: h.world.map(p => p.map(v => v + (r() - .5) * 0.006)) });

/** run a timeline through pipeline + a scene model; render at 60 Hz, inference at hz */
function sim(seg, { ms, hz = 30, noise = 0.004, seed = 9, cfg = ROTATION } = {}) {
  const p = new GesturePipeline(GESTURE, cfg), r = rng(seed);
  const sc = { yaw: 0, vy: 0 }, trace = [], flings = [], exits = [];
  let next = 0, prevYaw = 0;
  for (let t = 0; t <= ms; t += 1000 / 60) {
    if (t >= next) {
      next += 1000 / hz;
      const o = seg(t);
      const out = p.frame({ t, hand: o ? (noise ? noisy(synthHand(o), r, noise) : synthHand(o)) : null, sceneV: sc.vy });
      if (out.fling) { sc.vy = out.fling[0]; flings.push({ t, v: out.fling[0], kind: out.kind, visible: p.rot.lastOut }); }
      if (!o && p.lastExit && !exits.length) exits.push(p.lastExit);
    }
    const d = p.rot.step(1000 / 60);
    if (d) { sc.yaw += d[0]; sc.vy = 0; }                       // rotateBy: drag semantics
    else { sc.yaw += sc.vy / 60; sc.vy *= Math.exp(-2 / 60); }   // coast
    trace.push({ t, speed: (sc.yaw - prevYaw) * 60, why: p.rot.why }); prevYaw = sc.yaw;
  }
  return { p, sc, trace, flings, exits };
}
const at = (tr, t) => tr.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

// ---------- 1. rotation no longer depends on the hand shape ----------
{
  const shapes = { fist: POSE.fist, open: POSE.open, two: POSE.two, 'relaxed 0.5': [0.5, 0.55, 0.5, 0.45], 'loose 0.7': [0.75, 0.7, 0.65, 0.6], 'unsupported 0100': [0.1, 0.95, 0.1, 0.1] };
  const res = {};
  for (const [n, ext] of Object.entries(shapes)) {
    const R = sim(t => ({ ext, cx: 0.62 - clamp01((t - 1500) / 1500) * 0.24, cy: 0.55 }), { ms: 4000 });
    res[n] = R.sc.yaw;
  }
  const v = Object.values(res), spread = (Math.max(...v) - Math.min(...v)) / mean(v);
  check('same arm motion → same rotation for fist, open, two, relaxed, loose and unsupported shapes (±10 %)', spread < 0.1, Object.entries(res).map(([k, y]) => `${k} ${D(y)}`).join(', '));
}
// ---------- 2. …but an actual shape change in place still does not rotate ----------
{
  const m = t => POSE.fist.map((v, i) => v + (POSE.open[i] - v) * clamp01((t - 1500 - i * 50) / 200));
  const R = sim(t => ({ ext: m(t), cx: 0.5, cy: 0.55 }), { ms: 2600 });
  check('fist → open in place (with landmark noise) → |rotation| < 2°', Math.abs(R.sc.yaw) < 0.035, D(R.sc.yaw));
}
// ---------- 3. leaving sideways while turning → the scene keeps its visible speed ----------
{
  // drag to the subject's right and out of the right edge (raw camera x decreasing to 0)
  const R = sim(t => { if (t < 1500) return { ext: [0.6, 0.6, 0.5, 0.5], cx: 0.5, cy: 0.55 }; const x = 0.5 - (t - 1500) / 1000 * 0.55; return x < 0.0 ? null : { ext: [0.6, 0.6, 0.5, 0.5], cx: x, cy: 0.55 }; }, { ms: 4000, noise: 0.002 });
  const f = R.flings.find(f => f.kind === 'exit');
  const before = mean(R.trace.filter(s => f && s.t > f.t - 120 && s.t < f.t - 20).map(s => s.speed));
  const after = mean(R.trace.filter(s => f && s.t > f.t + 20 && s.t < f.t + 120).map(s => s.speed));
  check('hand leaves through the side while turning → coast hand-over (exit)', !!f && f.v > 0, f ? `v ${f.v.toFixed(2)} rad/s` : R.exits.join());
  check('…at the speed it was visibly turning (no stop, no jump: ±20 %)', f && Math.abs(after / before - 1) < 0.2, f ? `${D(before)}/s before → ${D(after)}/s after` : '');
  check('…and it keeps coasting (still turning 1 s later)', f && at(R.trace, f.t + 1000).speed > 0.3, f ? `${D(at(R.trace, f.t + 1000).speed)}/s` : '');
}
// ---------- 4. still hand, then leaves sideways → nothing ----------
{
  const R = sim(t => { if (t < 1500) return { ext: POSE.open, cx: 0.5, cy: 0.55 }; if (t < 2500) return { ext: POSE.open, cx: 0.5 - (t - 1500) / 1000 * 0.42, cy: 0.55 }; if (t < 3300) return { ext: POSE.open, cx: 0.08, cy: 0.55 }; return null; }, { ms: 4500, noise: 0.002 });
  check('hand stopped near the edge, then leaves → no coast', !R.flings.some(f => f.kind === 'exit'), R.exits.join() || 'no exit fling');
}
// ---------- 5. arm dropped out of the bottom → nothing ----------
{
  const R = sim(t => { if (t < 1500) return { ext: [0.6, 0.6, 0.5, 0.5], cx: 0.55, cy: 0.6 }; const y = 0.6 + (t - 1500) / 300 * 0.5; return y > 1.05 ? null : { ext: [0.6, 0.6, 0.5, 0.5], cx: 0.55 - (t - 1500) / 300 * 0.05, cy: y }; }, { ms: 3000, noise: 0.002 });
  check('arm dropped out of the bottom → no coast, |yaw| < 3°', !R.flings.length && Math.abs(R.sc.yaw) < 0.05, `${R.exits.join()} · yaw ${D(R.sc.yaw)}`);
}
// ---------- 6. dropouts in the middle of the picture ----------
{
  const move = t => ({ ext: POSE.open, cx: 0.65 - clamp01((t - 1500) / 1800) * 0.3, cy: 0.55 });
  const R = sim(t => (t > 2200 && t < 2400) ? null : move(t), { ms: 4000, noise: 0.002 });
  check('200 ms dropout mid-drag (centre of picture) → no coast, drag continues', !R.flings.length && R.sc.yaw > 0.5, `${R.exits.join()} · yaw ${D(R.sc.yaw)}`);
  const R2 = sim(t => (t > 2200 && t < 3600) ? null : move(t), { ms: 4000, noise: 0.002 });
  check('tracking lost mid-drag for 1.4 s (centre) → no coast', !R2.flings.length, R2.exits.join());
}
// ---------- 6b. tracking glitch: the palm jumps ~1.1 palm lengths in one frame (video cut, landmark glitch) ----------
{
  const seg = t => ({ ext: POSE.open, cx: t < 1500 ? 0.62 : 0.42, cy: 0.55 });   // 0.2 = 1.1 palm lengths, between two frames
  const R = sim(seg, { ms: 3000, noise: 0.002 });
  const off = sim(seg, { ms: 3000, noise: 0.002, cfg: { ...ROTATION, glitchSpeed: 1e9 } });
  check('palm jumps 1.1 palm lengths in one frame → no rotation spike (|yaw| < 3°)', Math.abs(R.sc.yaw) < 3 / 57.3 && !R.flings.length, `${D(R.sc.yaw)} (without the guard ${D(off.sc.yaw)}, ${off.flings.length} fling)`);
}
// ---------- 7. swipe: hand-over at visible speed, return ignored, repeated swipes keep it spinning ----------
{
  // swipe right, immediate return, swipe right again, return, then pause
  const xs = [[1000, 0.62], [1180, 0.32], [1650, 0.62], [1830, 0.32], [2300, 0.62], [3800, 0.62]];
  const cx = t => { for (let i = 1; i < xs.length; i++) if (t <= xs[i][0]) { const [t0, a] = xs[i - 1], [t1, b] = xs[i]; return a + (b - a) * clamp01((t - t0) / (t1 - t0)); } return xs[xs.length - 1][1]; };
  const R = sim(t => ({ ext: POSE.open, cx: t < 1000 ? 0.62 : cx(t), cy: 0.55 }), { ms: 3800, noise: 0.002 });
  const sw = R.flings.filter(f => f.kind === 'swipe'), pu = R.flings.filter(f => f.kind === 'push');
  const s0 = sw[0];
  const before = s0 ? mean(R.trace.filter(s => s.t > s0.t - 80 && s.t < s0.t - 10).map(s => s.speed)) : 0;
  const after = s0 ? mean(R.trace.filter(s => s.t > s0.t + 10 && s.t < s0.t + 80).map(s => s.speed)) : 0;
  check('swipe → coast at the speed the scene was visibly turning (±25 %)', s0 && Math.abs(after / before - 1) < 0.25, s0 ? `${D(before)}/s → ${D(after)}/s` : 'no swipe');
  const minSpeed = Math.min(...R.trace.filter(s => s.t > (s0 ? s0.t : 0) + 30 && s.t < 2700).map(s => s.speed));
  check('return strokes do nothing and never reverse the spin', minSpeed > 0 && !R.flings.some(f => f.v < 0), `slowest ${D(minSpeed)}/s between swipes`);
  check('the second swipe (no pause in between) pushes the spin again', pu.length >= 1 || sw.length >= 2, `swipes ${sw.length}, pushes ${pu.length}`);
  // same, but instead of the second swipe the hand stays still at the far end
  const R1 = sim(t => ({ ext: POSE.open, cx: t < 1000 ? 0.62 : t < 1180 ? 0.62 - (t - 1000) / 180 * 0.3 : t < 1650 ? 0.32 + (t - 1180) / 470 * 0.3 : 0.62, cy: 0.55 }), { ms: 3800, noise: 0.002 });
  check('a second swipe keeps it spinning faster than letting the first coast die down', at(R.trace, 2300).speed > at(R1.trace, 2300).speed * 1.3, `${D(at(R1.trace, 2300).speed)}/s → ${D(at(R.trace, 2300).speed)}/s at t=2.3 s`);
}
// ---------- 8. a pause gives the scene back to the hand ----------
{
  const cx = t => t < 1000 ? 0.62 : t < 1180 ? 0.62 - (t - 1000) / 180 * 0.3 : t < 1430 ? 0.32 : t < 2530 ? 0.32 + (t - 1430) / 1100 * 0.3 : 0.62;
  const R = sim(t => ({ ext: POSE.open, cx: cx(t), cy: 0.55 }), { ms: 3000, noise: 0.002 });
  const back = R.trace.filter(r => r.t > 1450 && r.t < 2530 && r.speed < -0.02);
  check('swipe, short stop (250 ms) at the end, slow return → the return is still ignored', R.flings.length === 1 && back.length === 0, `flings ${R.flings.length}, frames turning back ${back.length}`);
}
{
  const cx = t => t < 1000 ? 0.62 : t < 1180 ? 0.62 - (t - 1000) / 180 * 0.3 : t < 1800 ? 0.32 : 0.32 + (t - 1800) / 1500 * 0.2;
  const R = sim(t => ({ ext: POSE.open, cx: cx(t), cy: 0.55 }), { ms: 3400, noise: 0.002 });
  const s = at(R.trace, 2600);
  check('after a coast, hand pauses then moves slowly back → it drags (catches the spin)', R.flings.length === 1 && s.speed < 0 && s.why === 'drag', `why ${s.why}, speed ${D(s.speed)}/s`);
}
// ---------- 9. sensitivity: more reach, slow moves still fine ----------
{
  const drag = (dur, dist) => sim(t => ({ ext: POSE.open, cx: 0.62 - clamp01((t - 1500) / dur) * dist, cy: 0.55 }), { ms: 1500 + dur + 600, noise: 0 }).sc.yaw;
  const g31 = { ...ROTATION, gainYaw: 0.95, gainPitch: 0.5, accel: 0.35, accelKnee: 0, accelMax: 1.8, maxSpeed: 1e9 };
  const saved = { ...ROTATION };
  const slow = drag(3000, 0.18), fast = drag(600, 0.3);
  Object.assign(ROTATION, g31); const slow31 = drag(3000, 0.18), fast31 = drag(600, 0.3); Object.assign(ROTATION, saved);
  check('slow precise drag (≈0.3 palm/s): +15–30 % vs Stage 3.1', slow / slow31 > 1.15 && slow / slow31 < 1.3, `${D(slow31)} → ${D(slow)}`);
  check('fast drag (≈3 palm/s): +30–60 % vs Stage 3.1 (less arm travel for a big turn)', fast / fast31 > 1.3 && fast / fast31 < 1.6, `${D(fast31)} → ${D(fast)}`);
}
// ---------- 10. camera off mid-drag: no hand-over at all ----------
{
  const p = new GesturePipeline(GESTURE, ROTATION); let fl = 0;
  for (let t = 0; t < 2400; t += 33.3) { const o = p.frame({ t, hand: synthHand({ ext: POSE.open, cx: 0.62 - clamp01((t - 1000) / 1500) * 0.4 }) }); if (o.fling) fl++; }
  p.reset(); for (let t = 2400; t < 3000; t += 33.3) { const o = p.frame({ t, hand: null }); if (o.fling) fl++; }
  check('camera off (pipeline reset) mid-drag → no coast', fl === 0 && p.rot.pendY === 0);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
