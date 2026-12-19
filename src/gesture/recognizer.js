// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · recognizer
// Plugs into Stage 2.1's XmasGesture.setRecognizer({start(video), stop()}).
//   Engine     — MediaPipe Hand Landmarker in a module worker; main thread as fallback
//   FramePump  — newest camera frame only, one frame in flight, rate-limited, adaptive
//   Recognizer — core pipeline → XmasGesture events; rotation at render rate; lifecycle
// =====================================================================
import { GesturePipeline, GESTURES } from './core.js';
import { GESTURE, ROTATION, INFERENCE, DIAG } from './params.js';

const abs = p => new URL(p, document.baseURI).href;
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

// ---------------------------------------------------------------- engine
export class Engine {
  constructor() { this.busy = false; this.seq = 0; this.accept = 0; this.ready = false; this.initP = null; this.info = null; this.inits = 0; this.onResult = () => {}; this.onError = () => {}; }
  initMessage() {
    return { type: 'init', bundle: abs(INFERENCE.vendorBase + 'vision_bundle.mjs'), wasm: abs(INFERENCE.vendorBase + 'wasm'), model: abs(INFERENCE.model),
      delegate: INFERENCE.delegate, hands: INFERENCE.numHands, minDetect: INFERENCE.minDetect, minPresence: INFERENCE.minPresence, minTracking: INFERENCE.minTracking };
  }
  init() {
    if (this.ready) return Promise.resolve(this.info);
    if (this.initP) return this.initP;
    this.initP = (async () => {
      const msg = this.initMessage(); let workerErr = null;
      if (INFERENCE.where === 'worker' && typeof Worker !== 'undefined') {
        try { this.info = await this.initWorker(msg); this.where = 'worker'; }
        catch (e) {
          this.killWorker();
          if (/^model:/.test(e.message)) throw e;     // a missing model fails the same way on the main thread: don't load the runtime twice
          workerErr = e;
        }
      }
      if (!this.info) {
        let mod;
        try { mod = await import(abs(INFERENCE.worker)); } catch (e) { throw new Error(`inference module: ${e && e.message || e}`); }
        this.eng = await mod.createEngine(msg); this.info = { ...this.eng.info }; this.where = 'main';
      }
      this.info.where = this.where; this.info.fallback = workerErr ? String(workerErr.message || workerErr) : null;
      this.ready = true; this.inits++; return this.info;
    })();
    this.initP.catch(() => { this.initP = null; });
    return this.initP;
  }
  initWorker(msg) {
    return new Promise((res, rej) => {
      let w;
      try { w = new Worker(abs(INFERENCE.worker), { type: 'module' }); } catch (e) { rej(e); return; }
      this.w = w;
      const to = setTimeout(() => rej(new Error('worker init timeout')), INFERENCE.initTimeoutMs);
      w.onmessage = e => {
        const m = e.data;
        if (m.type === 'ready') { clearTimeout(to); res(m.info); }
        else if (m.type === 'error' && m.where === 'init') { clearTimeout(to); rej(new Error(m.message)); }
        else if (m.type === 'result') { if (m.seq >= this.accept) { this.busy = false; this.onResult(m); } }
        else if (m.type === 'error') { if (m.seq >= this.accept) { this.busy = false; this.onError(m); } }
      };
      w.onerror = e => { clearTimeout(to); e.preventDefault && e.preventDefault(); rej(new Error(e.message || 'worker failed to start')); };
      w.postMessage(msg);
    });
  }
  killWorker() { if (this.w) { try { this.w.terminate(); } catch (e) {} this.w = null; } }
  async send(canvas, t) {
    const seq = ++this.seq; this.busy = true;
    if (this.where === 'main') {
      try { const r = this.eng.run(canvas, t); this.busy = false; if (seq >= this.accept) this.onResult({ type: 'result', t, seq, ...r }); }
      catch (e) { this.busy = false; this.onError({ message: String(e) }); }
      return;
    }
    try {
      const bmp = await createImageBitmap(canvas);
      if (!this.w || seq < this.accept) { bmp.close(); this.busy = false; return; }
      this.w.postMessage({ type: 'frame', bitmap: bmp, t, seq }, [bmp]);
    } catch (e) { this.busy = false; this.onError({ message: 'createImageBitmap: ' + e }); }
  }
  /** drop whatever is in flight: its result will be ignored */
  cancel() { this.accept = this.seq + 1; this.busy = false; }
  close() { this.cancel(); if (this.w) { try { this.w.postMessage({ type: 'close' }); } catch (e) {} } this.killWorker(); if (this.eng) { this.eng.close(); this.eng = null; } this.ready = false; this.initP = null; this.info = null; this.where = null; }
}

// ---------------------------------------------------------------- frame pump
export class FramePump {
  constructor(video, eng, onResult, mainThread) {
    this.video = video; this.eng = eng; this.mainThread = mainThread;
    this.hz = this.cap(INFERENCE.hz);
    this.cv = document.createElement('canvas'); this.cx = this.cv.getContext('2d');
    this.lum = document.createElement('canvas'); this.lum.width = 16; this.lum.height = 12; this.lx = this.lum.getContext('2d', { willReadFrequently: true });
    this.stats = { newFrames: 0, dupFrames: 0, skippedBusy: 0, skippedRate: 0, sent: 0, done: 0, ms: [], lat: [], luma: null, hzSteps: [] };
    this.lastSend = -1e9; this.lastMediaTime = -1; this.rawMt = NaN; this.rawPf = undefined; this.stuck = 0; this.pageClock = false; this.stats.clock = 'camera'; this.handPresent = false; this.running = false; this.nCap = 0; this.slowWin = 0; this.fastWin = 0; this.gen = 0;
    eng.onResult = r => {
      const s = this.stats; s.done++; this.push(s.ms, r.ms); this.push(s.lat, performance.now() - r.t);
      this.handPresent = r.hands.length > 0; onResult(r);
    };
  }
  cap(hz) { return this.mainThread ? Math.min(hz, INFERENCE.mainThreadHz) : hz; }
  push(a, v) { a.push(v); if (a.length > 150) a.shift(); }
  start() {
    if (this.running) return;
    this.running = true; const gen = ++this.gen, v = this.video;
    if (typeof v.requestVideoFrameCallback === 'function') {
      const cb = (now, meta) => { if (!this.running || gen !== this.gen) return; this.onFrame(this.frameClock(now, meta)); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    } else {
      const loop = () => { if (!this.running || gen !== this.gen) return; this.onFrame(v.currentTime); setTimeout(loop, 8); };
      loop();
    }
  }
  stop() { this.running = false; this.gen++; }
  /** Frames are told apart and paced on the camera's own clock (mediaTime). iOS Safari can report a mediaTime that never
   *  advances for a camera stream; then the presented-frame counter tells new frames apart and the page clock paces them. */
  frameClock(now, meta) {
    const mt = meta.mediaTime, pf = meta.presentedFrames, newPf = pf !== undefined && pf !== this.rawPf;
    if (!this.pageClock && mt === this.rawMt && newPf && ++this.stuck >= 3) { this.pageClock = true; this.stats.clock = 'page'; }
    this.rawMt = mt; this.rawPf = pf; this.stats.mt = mt; this.stats.pf = pf;
    if (!this.pageClock) return mt;
    return newPf ? now / 1000 : this.lastMediaTime;
  }
  onFrame(mediaTime) {
    if (mediaTime === this.lastMediaTime) { this.stats.dupFrames++; return; }     // never run the same camera frame twice
    this.lastMediaTime = mediaTime; this.stats.newFrames++;
    const v = this.video; if (v.readyState < 2 || !v.videoWidth) return;
    if (this.eng.busy) { this.stats.skippedBusy++; return; }                        // one frame in flight, no queue
    // Use deadlines on the camera clock. Starting a new interval at the last actual
    // frame discards its fractional delay (e.g. 20 Hz on a 30 fps camera becomes
    // 15 Hz). Allow the 62.5 ms intervals of a 64 Hz timestamp clock at 15 Hz.
    const target = Math.min(this.hz, this.cap(INFERENCE.hz)), hz = this.handPresent ? target : Math.min(target, INFERENCE.idleHz);
    const period = 1 / hz;
    const due = this.rate === hz ? this.nextSample : this.lastSend + period;
    if (mediaTime >= this.lastSend && mediaTime + .005 < due) { this.stats.skippedRate++; return; }
    // Drop missed slots after stalls or a clock reset. Never enqueue a camera
    // frame, and keep at least half a period between consecutive submissions.
    this.rate = hz;
    this.nextSample = mediaTime < this.lastSend || mediaTime - due >= period
      ? mediaTime + period : Math.max(due + period, mediaTime + .5 * period);
    this.lastSend = mediaTime; const now = performance.now();
    const w = INFERENCE.inputW, h = Math.round(w * v.videoHeight / v.videoWidth);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.cx.drawImage(v, 0, 0, w, h);
    if (++this.nCap % 15 === 0) {
      this.lx.drawImage(this.cv, 0, 0, 16, 12); const d = this.lx.getImageData(0, 0, 16, 12).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      this.stats.luma = s / (d.length / 4) / 255;
    }
    this.stats.sent++;
    this.eng.send(this.cv, now);
  }
  /** once per second: render frame rate decides the inference rate (before the quality system steps in) */
  adapt(renderFps) {
    const S = INFERENCE.hzSteps.map(h => this.cap(h)).filter((h, i, a) => a.indexOf(h) === i);
    const top = this.cap(INFERENCE.hz); if (this.hz > top) this.hz = top;
    let i = S.indexOf(this.hz); if (i < 0) { this.hz = S.find(h => h <= this.hz) || S[S.length - 1]; i = S.indexOf(this.hz); }
    if (renderFps < INFERENCE.slowFps) { this.fastWin = 0; if (++this.slowWin >= INFERENCE.slowWindows && i < S.length - 1) { this.hz = S[i + 1]; this.slowWin = 0; this.stats.hzSteps.push(this.hz); } }
    else if (renderFps > INFERENCE.fastFps) { this.slowWin = 0; if (++this.fastWin >= INFERENCE.fastWindows && this.hz < top && i > 0) { this.hz = S[i - 1]; this.fastWin = 0; this.stats.hzSteps.push(this.hz); } }
    else { this.slowWin = 0; this.fastWin = 0; }
  }
}

// ---------------------------------------------------------------- diagnostics (dev mode only)
export class DiagRecorder {
  constructor() { this.frames = []; this.events = []; this.t0 = performance.now(); }
  frame(o) { this.frames.push(o); const lim = DIAG.seconds * 35; if (this.frames.length > lim) this.frames.splice(0, this.frames.length - lim); }
  event(type, data) { this.events.push({ t: Math.round(performance.now()), type, ...data }); if (this.events.length > 600) this.events.shift(); }
}

// ---------------------------------------------------------------- recognizer
/**
 * @param {object} XG   window.XmasGesture (Stage 2.1 interface + Stage 3.1 additions)
 * @param {object} opt  { diag:boolean }
 */
export function createRecognizer(XG, opt = {}) {
  const eng = new Engine();
  const pipe = new GesturePipeline(GESTURE, ROTATION);
  const diag = opt.diag ? new DiagRecorder() : null;
  let gen = 0, active = false, pump = null, video = null, raf = 0, idleT = null, lastHandT = 0, darkHinted = false;
  let fps = 0, fN = 0, fT = performance.now(), lastFrame = performance.now(), rotAcc = [0, 0], rotRefused = 0, lastRot = null, pushes = 0, lastExitLogged = null;
  const log = (type, data = {}) => { if (diag) diag.event(type, data); };

  function cropLandmarks(img, asp) {
    // the bauble shows a square, centre-cropped (object-fit: cover) view of the mirrored feed
    const vx = Math.min(1, 1 / asp), vy = Math.min(1, asp), ox = (1 - vx) / 2, oy = (1 - vy) / 2;
    return img.map(p => [((1 - p[0]) - ox) / vx, (p[1] - oy) / vy]);
  }

  function onResult(r) {
    if (!active) return;
    const now = performance.now();
    const h = r.hands[0] || null;
    const asp = (video.videoWidth / video.videoHeight) || 4 / 3;
    const XS = window.XmasScene, sceneV = XS && typeof XS.yawVelocity === 'number' ? XS.yawVelocity : null;
    const out = pipe.frame({ t: r.t, hand: h ? { image: h.image, world: h.world, aspect: asp } : null, sceneV });
    XG.landmarks(h ? cropLandmarks(h.image, asp) : null);
    for (const e of out.events) {
      if (e.type === 'hand') { XG.hand(e.present); log('hand', { present: e.present }); }
      else if (e.type === 'candidate') XG.candidate(e.g, e.p);
      else if (e.type === 'confirm') { XG.confirm(e.g); log('confirm', { g: e.g }); }
      else if (e.type === 'hint') { XG.hint(e.code); log('hint', { code: e.code }); }
    }
    if (out.fling) { const ok = XG.fling(out.fling[0], out.fling[1]); if (out.kind !== 'push' || !ok) log('fling', { kind: out.kind, v: +out.fling[0].toFixed(2), accepted: !!ok }); if (out.kind === 'push') pushes++; }
    if (!h && pipe.lastExit && pipe.lastExit !== lastExitLogged) { lastExitLogged = pipe.lastExit; log('exit', { why: pipe.lastExit }); } else if (h) lastExitLogged = null;
    // "too dark": no hand found for a while in a dim picture
    if (h) { lastHandT = now; darkHinted = false; }
    else if (!darkHinted && pump && pump.stats.luma != null && pump.stats.luma < GESTURE.darkLuma && now - lastHandT > GESTURE.darkNoHandMs) { darkHinted = true; XG.hint('dark'); log('hint', { code: 'dark' }); }
    if (diag) {
      const c = out.c, f = out.f, sm = pipe.sm;
      diag.frame({ t: Math.round(r.t), ms: +r.ms.toFixed(2), hand: h ? 1 : 0, label: c ? c.label : null, amb: c ? c.ambiguous : null,
        ext: c ? c.ext.map(v => +v.toFixed(3)) : null, thumb: f ? +f.thumb.toFixed(3) : null, cand: sm.cand ? sm.cand.g : null,
        p: sm.cand && GESTURES.includes(sm.cand.g) && sm.cand.g !== sm.latch ? +Math.min(1, sm.cand.stable / GESTURE.confirmMs[sm.cand.g]).toFixed(2) : null,
        latch: sm.latch, why: sm.why, palm: f ? f.palm.map(v => +v.toFixed(4)) : null, size: f ? +f.palmSize.toFixed(4) : null, edge: f ? +f.edge.toFixed(2) : null,
        fspd: c ? +c.speed.toFixed(2) : null, pspd: pipe.last ? +pipe.last.palmSpeed.toFixed(2) : null, gain: pipe.rot.gain != null ? +pipe.rot.gain.toFixed(2) : null,
        armed: pipe.rot.armed, rot: rotAcc.map(v => +v.toFixed(4)), refused: rotRefused, handed: h ? h.handed : null, hz: pump ? pump.hz : null,
        rwhy: h ? pipe.rot.why : (pipe.lastExit || 'no-hand'), w: +pipe.rot.wYaw.toFixed(3), sv: sceneV == null ? null : +sceneV.toFixed(3), coast: !!pipe.rot.coast,
        out: +pipe.rot.lastOut.toFixed(3), push: pushes });
      rotAcc = [0, 0]; rotRefused = 0; pushes = 0;
    }
  }

  function loop(now) {
    if (!active) return;
    const dt = Math.min(100, now - lastFrame); lastFrame = now; fN++;
    if (now - fT >= 1000) { fps = fN * 1000 / (now - fT); fN = 0; fT = now; if (pump && !document.hidden) pump.adapt(fps); }
    const d = pipe.rot.step(dt);
    if (d) { const ok = XG.rotate(d[0], d[1]); if (ok === false) rotRefused++; else { rotAcc[0] += d[0]; rotAcc[1] += d[1]; } lastRot = d; } else lastRot = null;
    raf = requestAnimationFrame(loop);
  }

  function onVisibility() {
    if (!active || !pump) return;
    if (document.hidden) {
      pump.stop(); eng.cancel();
      pipe.sm.reset(); pipe.cls.reset(); pipe.rot.reset(); pipe.prevPalm = null; pipe.lastHandT = -1e9;   // the latch is kept
      XG.hand(false); XG.candidate(null); XG.landmarks(null); log('pause', { reason: 'hidden' });
    } else { pump.start(); log('resume'); }
  }
  document.addEventListener('visibilitychange', onVisibility);

  const recognizer = {
    async start(v) {
      const g = ++gen; active = true; video = v; clearTimeout(idleT); darkHinted = false; lastHandT = performance.now();
      if (!eng.ready) XG.status('loading', {});
      log('start', { cached: eng.ready });
      let info;
      try { info = await eng.init(); }
      catch (e) {
        if (g !== gen) return;
        active = false; log('error', { message: String(e.message || e) });
        XG.status('error', { message: String(e.message || e) });
        return;
      }
      if (g !== gen) return;                                       // camera switched off while loading
      if (info.fallback) log('fallback', { reason: info.fallback });
      pipe.reset(); rotAcc = [0, 0];
      pump = new FramePump(video, eng, onResult, eng.where === 'main');
      eng.onError = m => log('inference-error', { message: m.message });
      if (!document.hidden) pump.start();
      XG.status('ready', info); log('ready', info);
      lastFrame = performance.now(); fT = lastFrame; fN = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    },
    stop() {
      gen++; active = false;
      if (pump) pump.stop(); pump = null; eng.cancel(); pipe.reset(); cancelAnimationFrame(raf);
      clearTimeout(idleT); idleT = setTimeout(() => { if (!active) { eng.close(); log('released'); } }, INFERENCE.idleTerminateMs);
      log('stop');
    },
  };

  const api = {
    recognizer, pipe, eng, diag,
    get pump() { return pump; }, get active() { return active; },
    stats() {
      const s = pump ? pump.stats : null;
      return { where: eng.where || null, delegate: eng.info ? eng.info.delegate : null, initMs: eng.info ? eng.info.initMs : null, fallback: eng.info ? eng.info.fallback : null,
        inits: eng.inits, hz: pump ? Math.min(pump.hz, pump.cap(INFERENCE.hz)) : null, done: s ? s.done : 0, newFrames: s ? s.newFrames : 0, dupFrames: s ? s.dupFrames : 0, sent: s ? s.sent : 0,
        skippedBusy: s ? s.skippedBusy : 0, msP50: s ? q(s.ms, .5) : null, msP95: s ? q(s.ms, .95) : null, latP50: s ? q(s.lat, .5) : null, luma: s ? s.luma : null,
        renderFps: fps, lastRot, hzSteps: s ? s.hzSteps.slice() : [], clock: s ? s.clock : null, mediaTime: s ? s.mt : null, presentedFrames: s ? s.pf : null };
    },
  };
  return api;
}
