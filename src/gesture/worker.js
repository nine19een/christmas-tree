// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · hand-landmark inference
// Runs as a module Web Worker; the same file is imported on the main thread
// as the fallback (createEngine). Everything is loaded from the self-hosted
// vendor/ folder — no CDN, no Google storage.
//   main → worker: {type:'init', bundle, wasm, model, delegate, hands, minDetect, minPresence, minTracking}
//                  {type:'frame', bitmap, t, seq}      (bitmap is transferred and closed here)
//   worker → main: {type:'ready', info} | {type:'error', where, message, seq?}
//                  {type:'result', t, seq, ms, hands:[{image, world, handed, score}]}
// =====================================================================

export async function createEngine(o) {
  const t0 = performance.now();
  const inWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
  let V;
  try { V = await import(o.bundle); } catch (e) { throw new Error(`runtime: ${o.bundle} (${e && e.message || e})`); }
  const files = await V.FilesetResolver.forVisionTasks(o.wasm, inWorker);
  const r = await fetch(o.model).catch(e => { throw new Error(`model: ${o.model} (${e.message})`); });
  if (!r.ok) throw new Error(`model: ${o.model} (HTTP ${r.status})`);
  const buf = new Uint8Array(await r.arrayBuffer());
  const opts = {
    baseOptions: { modelAssetBuffer: buf, delegate: o.delegate || 'CPU' }, runningMode: 'VIDEO', numHands: o.hands || 1,
    minHandDetectionConfidence: o.minDetect ?? 0.5, minHandPresenceConfidence: o.minPresence ?? 0.5, minTrackingConfidence: o.minTracking ?? 0.5,
  };
  if (o.delegate === 'GPU' && inWorker && typeof OffscreenCanvas !== 'undefined') opts.canvas = new OffscreenCanvas(1, 1);
  const task = await V.HandLandmarker.createFromOptions(files, opts);
  const info = { delegate: o.delegate || 'CPU', worker: inWorker, modelBytes: buf.byteLength, initMs: Math.round(performance.now() - t0) };
  let lastTs = -1;
  return {
    info,
    run(img, t) {
      const ts = Math.max(lastTs + 1, Math.round(t)); lastTs = ts;     // VIDEO mode: strictly increasing timestamps
      const a = performance.now();
      const res = task.detectForVideo(img, ts);
      const ms = performance.now() - a;
      const hands = (res.landmarks || []).map((lm, i) => ({
        image: lm.map(p => [p.x, p.y, p.z]),
        world: res.worldLandmarks && res.worldLandmarks[i] ? res.worldLandmarks[i].map(p => [p.x, p.y, p.z]) : null,
        handed: res.handedness && res.handedness[i] && res.handedness[i][0] ? res.handedness[i][0].categoryName : null,
        score: res.handedness && res.handedness[i] && res.handedness[i][0] ? res.handedness[i][0].score : null,
      }));
      return { ms, hands };
    },
    close() { try { task.close(); } catch (e) { /* already closed */ } },
  };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let eng = null;
  self.onmessage = async e => {
    const m = e.data;
    if (m.type === 'init') {
      try { eng = await createEngine(m); self.postMessage({ type: 'ready', info: eng.info }); }
      catch (err) { self.postMessage({ type: 'error', where: 'init', message: String(err && err.message || err) }); }
    } else if (m.type === 'frame') {
      if (!eng) { m.bitmap.close(); self.postMessage({ type: 'error', where: 'run', message: 'not ready', seq: m.seq }); return; }
      try { self.postMessage({ type: 'result', t: m.t, seq: m.seq, ...eng.run(m.bitmap, m.t) }); }
      catch (err) { self.postMessage({ type: 'error', where: 'run', message: String(err && err.message || err), seq: m.seq }); }
      finally { m.bitmap.close(); }
    } else if (m.type === 'close') { if (eng) eng.close(); eng = null; self.close(); }
  };
}
