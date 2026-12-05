// =====================================================================
// TEST ONLY · fake @mediapipe/tasks-vision for engineering tests.
// It does NOT look at the camera image: it returns synthetic landmarks from a
// script that the test page broadcasts (BroadcastChannel 'fake-mp', Date.now()
// clock shared by page and worker). Real recognition accuracy is never measured here.
// =====================================================================
import { synthHand } from './synth-hand.js';
let script = { segs: [], cost: 6 };
const bc = new BroadcastChannel('fake-mp');
bc.onmessage = e => { if (e.data && e.data.script) script = e.data.script; };
const inWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
export const FilesetResolver = {
  async forVisionTasks(base, useModule) { bc.postMessage({ ev: 'fileset', base, useModule, worker: inWorker }); return { base }; },
};
export const HandLandmarker = {
  async createFromOptions(files, o) {
    bc.postMessage({ ev: 'create', worker: inWorker, delegate: o.baseOptions.delegate, bytes: o.baseOptions.modelAssetBuffer ? o.baseOptions.modelAssetBuffer.byteLength : 0, numHands: o.numHands, mode: o.runningMode });
    let last = -1;
    return {
      detectForVideo(img, ts) {
        if (ts <= last) throw new Error('timestamps must increase'); last = ts;
        const t = Date.now(), end = performance.now() + (script.cost || 0);
        while (performance.now() < end) { /* emulate inference cost */ }
        bc.postMessage({ ev: 'detect', ts, w: img.width, h: img.height, worker: inWorker, t });
        const segs = script.segs || [];
        const seg = segs.find(s => t >= s.t0 && t < s.t1) || segs[segs.length - 1];
        if (!seg || seg.absent) return { landmarks: [], worldLandmarks: [], handedness: [] };
        const span = Math.max(1, seg.t1 - seg.t0), st = seg.stagger || 0, mv = seg.move || span;
        const u = i => { const x = Math.min(1, Math.max(0, (t - seg.t0 - i * st) / mv)); return x * x * (3 - 2 * x); };
        const e0 = seg.ext0 || seg.ext, e1 = seg.ext1 || seg.ext;
        const ext = e0.map((v, i) => v + (e1[i] - v) * u(i));
        const up = Math.min(1, Math.max(0, (t - seg.t0) / span));
        const cx = (seg.cx0 ?? seg.cx ?? 0.5) + ((seg.cx1 ?? seg.cx ?? 0.5) - (seg.cx0 ?? seg.cx ?? 0.5)) * up;
        const cy = (seg.cy0 ?? seg.cy ?? 0.55) + ((seg.cy1 ?? seg.cy ?? 0.55) - (seg.cy0 ?? seg.cy ?? 0.55)) * up;
        const h = synthHand({ ext, cx, cy, roll: seg.roll || 0, scale: seg.scale || 2 });
        return { landmarks: [h.image.map(p => ({ x: p[0], y: p[1], z: p[2] }))], worldLandmarks: [h.world.map(p => ({ x: p[0], y: p[1], z: p[2] }))],
          handedness: [[{ categoryName: 'Right', score: 0.95 }]] };
      },
      close() {},
    };
  },
};
