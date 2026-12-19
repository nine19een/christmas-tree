// A quick arm drop accelerates before the One Euro position has caught up.
// Sweep camera sampling phases, including devices that sustain only 15 Hz.
import assert from 'node:assert/strict';
import { GesturePipeline } from '../../src/gesture/core.js';
import { synthHand, POSE } from '../fixtures/synth-hand.js';

function traverse(hz, phase, distance, duration) {
  const p = new GesturePipeline(), step = 1000 / hz;
  let t = phase, tilt = 0;
  for (let frame = 0; frame < 185; ++frame) {
    const now = frame * 1000 / 60;
    while (now >= t) {
      const cy = .6 + Math.min(1, Math.max(0, (t-1300)/duration))*distance;
      const hand = cy > 1 ? null : synthHand({ext: POSE.open, cx:.5, cy});
      p.frame({t,hand});
      t += step;
    }
    tilt += p.rot.step(1000/60)?.[1] ?? 0;
  }
  return tilt*180/Math.PI;
}

for (const hz of [15,20,24,30]) {
  const sweep = (dist, ms) => Array.from({length:20},(_,i)=>traverse(hz,i*50/hz,dist,ms));
  const worst = Math.max(...sweep(.5,330).map(Math.abs));
  const drag = Math.min(...sweep(.14,950));
  assert.ok(worst < 4, hz+' Hz drop tilted the scene by '+worst);
  console.log('PASS '+hz+' Hz arm drop across 20 phases < 4° · '+worst.toFixed(2)+'°');
  assert.ok(drag > 11 && drag < 16, hz+' Hz gentle tilt: '+drag);
  console.log('PASS '+hz+' Hz intentional vertical drag remains responsive · '+drag.toFixed(2)+'°');
}
