// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · gesture core (from the Stage 3.0 experiment)
// Pure logic: no DOM, no MediaPipe. Shared by the lab page, the bridge to
// the Stage 2.1 prototype and the Node logic tests.
//
//   features(frame)        21 landmarks → per-finger extension, palm, quality
//   FingerClassifier       per-finger hysteresis → 'fist'|'open'|'one'|'two'|'three'|'unknown'
//   GestureMachine         time-based, edge-triggered confirmation → hand / candidate / confirm / hint
//   RotationDriver         palm motion → smooth per-render-frame (dYaw, dPitch) + fling
//
// Every tunable number is in params.js.
// =====================================================================

import { GESTURE, ROTATION } from './params.js';

export const GESTURES = ['fist', 'open', 'one', 'two', 'three'];
// index, middle, ring, pinky: [MCP, PIP, DIP, TIP]
const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const THUMB = [1, 2, 3, 4];
const PALM = [0, 5, 9, 17];          // rigid points: unaffected by finger flexion

// all numbers live in params.js; these aliases keep the Stage 3.0 test API
export const DEFAULTS = GESTURE;
export const ROT_DEFAULTS = ROTATION;

// ---------------- vector helpers ----------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const clamp01 = x => Math.max(0, Math.min(1, x));
// flexion at joint b: 0° straight, 180° folded back
function flexAt(a, b, c) {
  const u = sub(b, a), v = sub(c, b), lu = len(u), lv = len(v);
  if (lu < 1e-9 || lv < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (lu * lv)))) * 180 / Math.PI;
}

/**
 * Per-frame features.
 * @param {object} f  { image: 21×[x,y,z] normalized (raw camera, NOT mirrored),
 *                      world?: 21×[x,y,z] metres, aspect: width/height }
 */
export function features(f, cfg = DEFAULTS) {
  const asp = f.aspect || 4 / 3;
  // metric-ish points: prefer world landmarks (orientation-independent, 3D); else aspect-corrected image
  const P = f.world && f.world.length >= 21 ? f.world : f.image.map(p => [p[0] * asp, p[1], (p[2] || 0) * asp]);
  const w = P[0];
  const ext = FINGERS.map(([m, p, d, t]) => {
    const flex = flexAt(w, P[m], P[p]) + flexAt(P[m], P[p], P[d]) + flexAt(P[p], P[d], P[t]);
    const eA = clamp01((cfg.flexCurled - flex) / (cfg.flexCurled - cfg.flexStraight));
    const r = len(sub(P[t], w)) / Math.max(1e-9, len(sub(P[m], w)));   // ~2.0 extended, ~1.0 curled
    const eD = clamp01((r - 1.15) / (1.85 - 1.15));
    return cfg.wAngle * eA + (1 - cfg.wAngle) * eD;
  });
  const th = flexAt(P[0], P[THUMB[1]], P[THUMB[2]]) + flexAt(P[THUMB[1]], P[THUMB[2]], P[THUMB[3]]);
  const thumb = clamp01((110 - th) / 80);                                // logged only; never decides
  // palm in mirrored display space (x grows to the user's right), image units
  const I = f.image;
  let px = 0, py = 0;
  for (const i of PALM) { px += I[i][0]; py += I[i][1]; }
  px /= PALM.length; py /= PALM.length;
  const palmLen = Math.hypot((I[9][0] - I[0][0]) * asp, I[9][1] - I[0][1]);
  const palmWid = Math.hypot((I[17][0] - I[5][0]) * asp, I[17][1] - I[5][1]);
  const palmSize = Math.max(palmLen, palmWid * 1.25);                   // robust to the hand turning edge-on
  let edge = 0;
  for (const p of I) edge = Math.max(edge, clamp01((cfg.edge - Math.min(p[0], 1 - p[0], p[1], 1 - p[1])) / cfg.edge));
  return { ext, thumb, palm: [1 - px, py], palmSize, edge, small: palmSize < cfg.minPalm };
}

// ---------------- per-finger hysteresis classifier ----------------
export class FingerClassifier {
  constructor(cfg = DEFAULTS) { this.cfg = cfg; this.reset(); }
  reset() { this.state = [null, null, null, null]; this.sm = null; this.lastT = null; this.flipT = -1e9; }
  /** @returns {{label, ext:number[], states, ambiguous:boolean, speed:number}} */
  update(ext, t) {
    const c = this.cfg;
    const dt = this.lastT == null ? 0 : Math.max(0, Math.min(0.2, (t - this.lastT) / 1000));
    let speed = 0;
    if (!this.sm) this.sm = ext.slice();
    else {
      const a = 1 - Math.exp(-dt * 1000 / c.smoothMs);
      for (let i = 0; i < 4; i++) {
        const n = this.sm[i] + (ext[i] - this.sm[i]) * a;
        if (dt > 0) speed += Math.abs(n - this.sm[i]) / dt;
        this.sm[i] = n;
      }
    }
    this.lastT = t;
    const e = this.sm;
    let ambiguous = false;
    for (let i = 0; i < 4; i++) {
      const s = this.state[i];
      if (s === null) { if (e[i] > c.extOn) this.state[i] = 1; else if (e[i] < c.extOff) this.state[i] = 0; else ambiguous = true; }
      else if (s === 1 && e[i] < c.extOff) { this.state[i] = 0; this.flipT = t; }
      else if (s === 0 && e[i] > c.extOn) { this.state[i] = 1; this.flipT = t; }
    }
    const st = this.state;
    let label = 'unknown';
    if (!st.includes(null)) {
      const k = st.join('');
      label = { '0000': 'fist', '1111': 'open', '1000': 'one', '1100': 'two', '1110': 'three' }[k] || 'unknown';
      if (k === '0111' && c.alias3) label = 'three';
    }
    // ring/pinky tendon coupling: a "three" whose ring finger will not straighten fully
    // (ring may be half-way or even still "curled" by hysteresis, as long as it clearly stands above the pinky)
    const T = c.three;
    if (st[0] === 1 && st[1] === 1 && st[3] !== 1 && e[2] >= T.ringMin && e[3] <= T.pinkyMax && e[2] - e[3] >= T.ringOverPinky) label = 'three';
    // a finger sitting inside the dead band means "half bent": label stays, but the hint knows why
    for (let i = 0; i < 4; i++) if (e[i] > c.extOff + 0.04 && e[i] < c.extOn - 0.04) ambiguous = true;
    return { label, ext: e.slice(), states: st.slice(), ambiguous, speed };
  }
}

// ---------------- edge-triggered, time-based gesture state machine ----------------
export class GestureMachine {
  constructor(cfg = DEFAULTS) { this.cfg = cfg; this.latch = null; this.reset(); }
  reset() {
    this.present = false; this.lastSeen = -1e9; this.acquiredAt = 0; this.prevT = null;
    this.cand = null; this.chal = null; this.shownP = -1; this.stuckSince = null; this.lastHint = -1e9; this.hinted = false; this.why = 'no-hand';
  }
  /** Tracking jumped to another hand: restart confirmation without announcing a loss. */
  reacquire(t) { this.acquiredAt = t; this.cand = this.chal = null; this.stuckSince = t; }
  /** Forget the latched gesture (camera restarted). A UI-driven mode change must NOT call this. */
  resetLatch() { this.latch = null; }
  /**
   * @param {object} s { t, present, label, ambiguous, settled, fastMove, small, edge }
   * @returns {Array} events: {type:'hand',present} {type:'candidate',g,p} {type:'confirm',g} {type:'hint',code}
   */
  update(s) {
    const c = this.cfg, ev = [], t = s.t;
    const dt = this.prevT == null ? 0 : Math.max(0, Math.min(100, t - this.prevT));
    this.prevT = t;
    if (!s.present) {
      if (this.present && t - this.lastSeen > c.lossGraceMs) {
        this.present = false; this.cand = this.chal = null; this.stuckSince = null; this.hinted = false;
        this._show(ev, null); ev.push({ type: 'hand', present: false });
      }
      if (t - this.lastSeen > c.latchResetMs) this.latch = null;
      this.why = this.present ? 'dropout' : 'no-hand';
      return ev;
    }
    if (!this.present) {
      this.present = true; this.acquiredAt = t; this.cand = this.chal = null; this.stuckSince = t;
      ev.push({ type: 'hand', present: true });
    }
    this.lastSeen = t;
    if (t - this.acquiredAt < c.acquireMs) { this.why = 'acquiring'; return ev; }

    const L = s.label;
    const trusted = s.settled && !s.fastMove;
    if (!this.cand || L === this.cand.g) {
      if (!this.cand) this.cand = { g: L, stable: 0 };
      if (trusted) this.cand.stable += dt;
      this.chal = null;
    } else {
      // a different label must persist before it replaces the candidate (single-frame glitches are ignored)
      if (!this.chal || this.chal.g !== L) this.chal = { g: L, since: t, stable: 0 };
      if (trusted) this.chal.stable += dt;
      if (t - this.chal.since >= c.challengerMs) { this.cand = { g: L, stable: this.chal.stable }; this.chal = null; }
    }
    const g = this.cand.g, real = GESTURES.includes(g);
    this.why = !real ? (s.ambiguous ? 'halfbent' : 'unknown-pose') : g === this.latch ? 'holding' : s.fastMove ? 'palm-fast' : !s.settled ? 'fingers-moving' : this.chal ? 'challenger' : 'confirming';
    if (real && g !== this.latch) {
      const p = this.cand.stable / c.confirmMs[g];
      if (p >= 1) {
        this.latch = g; this.shownP = -1; this.stuckSince = t; this.hinted = false;
        ev.push({ type: 'confirm', g });
        return ev;
      }
      if (this.cand.stable >= c.preStableMs) this._show(ev, g, p); else this._show(ev, null);
    } else this._show(ev, null);

    // "why nothing happens": hand present, nothing progressing for a while
    const progressing = real && g !== this.latch && this.cand.stable > 0;
    if (progressing || (real && g === this.latch)) this.stuckSince = t;
    else if (!this.hinted && t - this.stuckSince > c.stuckMs && t - this.lastHint > c.hintGapMs) {
      const code = s.edge > 0.5 ? 'edge' : s.small ? 'far' : s.fastMove ? 'moving' : s.ambiguous ? 'halfbent' : 'unknown-pose';
      ev.push({ type: 'hint', code }); this.lastHint = t; this.hinted = true;   // once per episode
    }
    return ev;
  }
  _show(ev, g, p = 0) {
    if (!g) { if (this.shownP !== -1) { ev.push({ type: 'candidate', g: null, p: 0 }); this.shownP = -1; } return; }
    const q = Math.round(Math.min(1, p) * 25) / 25;   // ≤ 25 UI updates per candidate
    if (q !== this.shownP || this.shownG !== g) { ev.push({ type: 'candidate', g, p: q }); this.shownP = q; this.shownG = g; }
  }
}

// ---------------- One Euro filter (Casiez et al. 2012) ----------------
export class OneEuro {
  constructor(minCutoff = 1.2, beta = 0.6, dCutoff = 1.0) { Object.assign(this, { minCutoff, beta, dCutoff }); this.reset(); }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  filter(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, (t - this.t) / 1000); this.t = t;
    const al = fc => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    const d = (x - this.x) / dt; this.dx += al(this.dCutoff) * (d - this.dx);
    this.x += al(this.minCutoff + this.beta * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  }
}

// ---------------- palm motion → scene rotation ----------------
export class RotationDriver {
  constructor(cfg = ROT_DEFAULTS) { this.cfg = cfg; this.fx = new OneEuro(cfg.filterMinCutoff, cfg.filterBeta); this.fy = new OneEuro(cfg.filterMinCutoff, cfg.filterBeta); this.hardReset(); }
  /** forget the motion history (filters, previous position) but stay armed: the next frame is a new starting point */
  rebase() { this.fx.reset(); this.fy.reset(); this.prev = null; this.peak = null; this.wYaw = 0; this.wPitch = 0; }
  hardReset() { this.reset(); this.pendY = 0; this.pendP = 0; this.coast = null; this.holdUntil = -1e9; this.lastOut = 0; this.outAvg = 0; }
  reset() { this.fx.reset(); this.fy.reset(); this.prev = null; this.size = null; this.since = null; this.peak = null; this.wYaw = 0; this.wPitch = 0; this.edgeHold = 0; this.armed = false; this.calm = null; this.lastPalm = null; this.gain = 0; this.why = 'no-hand'; }
  /** Suppress rotation for a while (e.g. right after recenter, so micro-motion cannot cancel it). */
  holdOff(t, ms = 900) { this.holdUntil = t + ms; }
  /** Angular speed the scene is visibly turning at right now from our drag output (rad/s): a short moving average of the
   *  render-rate output (it is a slight sawtooth at the inference rate). Used for every hand-over → no speed jump. */
  handoffSpeed() { return this.outAvg * this.cfg.handoffGain; }
  _handoff(v, kind) {
    const c = this.cfg; v = Math.sign(v) * Math.min(c.maxSpeed, Math.abs(v));
    this.pendY = 0; this.pendP = 0; this.peak = null; this.coast = { dir: Math.sign(v) };
    return { fling: [v, 0], kind };
  }
  /**
   * Inference-rate input.
   * @param {object} s { t, present, palm:[x,y] mirrored 0..1, palmSize, flipAge (ms since a finger changed state), fingerSpeed, sceneV (scene yaw velocity, rad/s) }
   * @returns {null|{fling:[vYaw,vPitch], kind}}
   */
  input(s) {
    const c = this.cfg;
    if (!s.present) { this.reset(); return null; }                        // lost in the middle of the picture: never a fling
    this.fx.minCutoff = this.fy.minCutoff = c.filterMinCutoff; this.fx.beta = this.fy.beta = c.filterBeta;
    const x = this.fx.filter(s.palm[0], s.t), y = this.fy.filter(s.palm[1], s.t);
    this.size = this.size == null ? s.palmSize : this.size + (s.palmSize - this.size) * c.sizeSmooth;
    if (this.since == null) this.since = s.t;
    const rawY = s.palm[1];
    if (!this.prev) { this.prev = { x, y, rawY, t: s.t }; this.lastPalm = [x, y]; this.why = 'arming'; return null; }
    const dt = Math.max(0.008, (s.t - this.prev.t) / 1000);
    // frames too far apart (slow device, stalled inference): motion across the gap is not trusted — re-baseline
    if (dt * 1000 > c.maxGapMs) { this.prev = { x, y, rawY, t: s.t }; this.peak = null; this.wYaw = this.wPitch = 0; this.why = 'gap'; return null; }
    let vx = (x - this.prev.x) / this.size / dt, vy = (y - this.prev.y) / this.size / dt; // palm lengths / s
    const rawVy = (rawY - this.prev.rawY) / this.size / dt;
    this.prev = { x, y, rawY, t: s.t }; this.lastPalm = [x, y];
    const sp = Math.hypot(vx, vy);
    // arming: after the hand appears, rotation waits until it has paused once (the raise into the picture is not a drag).
    // A longer pause (coastPauseMs) also ends a coast: the hand takes the scene back. A short stop at the end of a stroke does
    // not, so a slow return after a swipe still does nothing.
    if (sp < c.armSpeed && s.t - this.since >= c.settleMs) {
      if (this.calm == null) this.calm = s.t;
      if (s.t - this.calm >= c.armMs) this.armed = true;
      if (this.coast && s.t - this.calm >= c.coastPauseMs) this.coast = null;
    } else this.calm = null;
    // gates — each a 0..1 multiplier, so nothing ever jumps. Rotation does NOT depend on the hand shape or the label:
    // only an actual finger change (a hysteresis state flip, or very fast finger motion) pauses it briefly.
    let k = 1, why = 'drag';
    if (!this.armed) { k = 0; why = 'arming'; }
    else if (s.t < this.holdUntil || s.allowed === false) { k = 0; why = 'hold'; }
    else if ((s.flipAge != null && s.flipAge < c.shapeHoldMs) || (s.fingerSpeed || 0) > c.shapeFastSpeed) { k = 0; why = 'shape'; }
    // edges: top / bottom = arm raised or dropped → no rotation there; left / right never brake a drag (a hand leaving
    // sideways while turning hands its speed over to the scene instead, see lost())
    const eTB = clamp01(Math.min(y, 1 - y) / c.edgeZone), eAll = clamp01(Math.min(x, 1 - x, y, 1 - y) / c.edgeZone);
    if (k > 0 && eTB < 1) why = 'edge';
    // dead band (soft) + axis lock + acceleration (above a knee, so slow moves stay precise)
    const keep = sp > c.deadSpeed ? (sp - c.deadSpeed) / sp : 0;
    if (k > 0 && keep === 0) why = 'still';
    vx *= keep; vy *= keep;
    if (Math.abs(vx) > c.axisLock * Math.abs(vy)) vy *= 0.25; else if (Math.abs(vy) > c.axisLock * Math.abs(vx)) vx *= 0.25;
    const acc = Math.min(c.accelMax, 1 + c.accel * Math.max(0, sp - c.accelKnee));
    // fast vertical motion is an arm being raised or dropped: neither pitch nor its small sideways component may turn the scene
    // On the first frame of a drop, the smoothed palm is still slow. A fast
    // sample in the same direction can only close this gate, never drive it.
    const vertical = Math.abs(vy) > Math.abs(vx);
    const arm = vertical && vy * rawVy > 0 ? Math.max(Math.abs(vy), .72 * Math.abs(rawVy)) : Math.abs(vy);
    const pf = clamp01((c.pitchFast * 1.4 - arm) / (c.pitchFast * 0.4)), yf = vertical ? pf : 1;
    if (k > 0 && pf < 1 && vertical) why = 'arm';
    const cap = w => Math.sign(w) * Math.min(c.maxSpeed, Math.abs(w));   // one speed limit for dragging and coasting
    const wYaw = cap(vx * c.gainYaw * acc * k * eTB * yf), wPitch = vy * c.gainYaw * c.gainPitch * acc * k * pf * eAll;  // rad/s
    this.wYaw = wYaw; this.wPitch = wPitch; this.gain = k * eTB;
    // ---- coasting after a swipe or a hand leaving: the hand can push, the return stroke does nothing ----
    if (this.coast) {
      const V = s.sceneV;
      if (V != null && Math.abs(V) < c.coastEnd) { this.coast = null; }      // spin has died down: normal dragging again
      else {
        const same = Math.sign(wYaw) === this.coast.dir, fast = Math.abs(wYaw) > Math.max(c.handoffMin, Math.abs(V ?? 0) * c.pushMargin);
        this.why = !wYaw ? 'coast' : same ? (fast ? 'coast-push' : 'coast-slower') : 'coast-return';
        if (k > 0 && same && fast) return { fling: [this.coast.dir * Math.min(c.maxSpeed, Math.abs(wYaw)), 0], kind: 'push' };
        return null;
      }
    }
    this.why = why;
    this.pendY += wYaw * dt; this.pendP += wPitch * dt;
    // optional rate zone at the sides
    this.edgeHold = 0;
    if (c.mode === 'drag+edge' && k > 0) { const side = x < 0.18 ? -1 : x > 0.82 ? 1 : 0; if (side && sp < 0.6) this.edgeHold = side * c.edgeRate * clamp01((Math.abs(x - 0.5) - 0.32) / 0.12); }
    // swipe: a fast horizontal stroke that stops sharply → the scene keeps the speed it is visibly turning at
    if (sp > c.flickSpeed && k > 0.5 && Math.abs(wYaw) > Math.abs(wPitch)) { if (!this.peak || sp > this.peak.sp) this.peak = { sp, wYaw, t: s.t }; }
    else if (this.peak && (sp < this.peak.sp * c.flickDrop || s.t - this.peak.t > c.flickWindowMs)) {
      const pk = this.peak; this.peak = null;
      if (s.t - pk.t <= c.flickWindowMs && sp < pk.sp * c.flickDrop) {
        const v = this.handoffSpeed();
        if (Math.sign(v) === Math.sign(pk.wYaw) && Math.abs(v) >= c.handoffMin) return this._handoff(v, 'swipe');
      }
    }
    return null;
  }
  /**
   * First frame without a hand. A hand that leaves through the left or right edge while the scene is visibly turning
   * towards that edge hands that speed over at once (no wait for the loss grace). Anything else — a still hand, an arm
   * dropped out of the bottom, a dropout in the middle of the picture — releases nothing.
   * @returns {{fling?:number[], kind?:string, why:string}}
   */
  lost(t) {
    const c = this.cfg, p = this.lastPalm;
    if (!p || !this.armed) return { why: 'exit-unarmed' };
    if (this.coast) return { why: 'exit-coasting' };
    const v = this.handoffSpeed();
    const side = p[0] > 1 - c.exitZone ? 1 : p[0] < c.exitZone ? -1 : 0;
    if (!side || p[1] > 1 - c.exitZone || p[1] < c.exitZone) return { why: 'exit-not-side' };
    if (Math.sign(v) !== side || Math.abs(v) < c.handoffMin) return { why: 'exit-slow' };
    if (Math.abs(this.wPitch) > Math.abs(this.wYaw)) return { why: 'exit-vertical' };
    return { ...this._handoff(v, 'exit'), why: 'exit-fling' };
  }
  /** Render-rate output: call once per animation frame, apply the result with scene.rotateBy. */
  step(dtMs) {
    const a = 1 - Math.exp(-dtMs / this.cfg.outTau);
    const oy = this.pendY * a + this.edgeHold * dtMs / 1000, op = this.pendP * a;
    this.pendY -= this.pendY * a; this.pendP -= this.pendP * a;
    this.lastOut = dtMs > 0 ? oy / (dtMs / 1000) : 0;
    this.outAvg += (this.lastOut - this.outAvg) * (1 - Math.exp(-dtMs / this.cfg.handoffAvgMs));
    // never emit micro-deltas: every rotateBy call cancels a running recenter
    return Math.abs(oy) + Math.abs(op) > this.cfg.minStep ? [oy, op] : null;
  }
}

// ---------------- one convenient pipeline: landmarks in → UI events out ----------------
export class GesturePipeline {
  constructor(cfg = DEFAULTS, rot = ROT_DEFAULTS) {
    this.cfg = cfg; this.cls = new FingerClassifier(cfg); this.sm = new GestureMachine(cfg); this.rot = new RotationDriver(rot);
    this.last = null; this.prevPalm = null; this.lastHandT = -1e9; this.missing = false; this.lastExit = null;
  }
  reset() { this.cls.reset(); this.sm.reset(); this.sm.resetLatch(); this.rot.hardReset(); this.prevPalm = null; this.lastHandT = -1e9; this.missing = false; }
  /**
   * @param {object} r { t, hand: null | { image, world, aspect, score }, sceneV?: scene yaw velocity (rad/s) }
   * @returns {{events:Array, fling:null|number[], f:object|null, c:object|null}}
   */
  frame(r) {
    if (!r.hand) {
      const events = this.sm.update({ t: r.t, present: false });
      let fling = null, kind = null;
      if (!this.missing) {                                    // first missing frame: did the hand leave while turning?
        this.missing = true; const L = this.rot.lost(r.t); this.lastExit = L.why;
        if (L.fling) { fling = L.fling; kind = L.kind; }
      }
      // short dropouts are bridged: classifier and rotation keep their state
      if (r.t - this.lastHandT <= this.cfg.lossGraceMs) return { events, fling, kind, f: null, c: null };
      this.cls.reset(); this.prevPalm = null; this.rot.input({ t: r.t, present: false });
      return { events, fling, kind, f: null, c: null };
    }
    this.missing = false; this.lastHandT = r.t;
    const f = features(r.hand, this.cfg);
    const c = this.cls.update(f.ext, r.t);
    let palmSpeed = 0;
    if (this.prevPalm) {
      const dt = Math.max(0.008, (r.t - this.prevPalm.t) / 1000), jump = Math.hypot(f.palm[0] - this.prevPalm.x, f.palm[1] - this.prevPalm.y) / f.palmSize;
      palmSpeed = jump / dt;
      // at any frame rate a jump this large is never usable motion: tracking switched hands (or glitched)
      if (jump > this.cfg.jumpPalms) { this.cls.reset(); this.rot.reset(); this.sm.reacquire(r.t); palmSpeed = 0; }
      // a smaller jump that is still faster than any arm can move (tracking glitch, video cut): no rotation from it, but the
      // drag goes on from the new position without re-arming
      else if (jump > this.cfg.jumpPalms * 0.5 && palmSpeed > this.rot.cfg.glitchSpeed) { this.rot.rebase(); palmSpeed = 0; }
    }
    this.prevPalm = { x: f.palm[0], y: f.palm[1], t: r.t };
    const events = this.sm.update({ t: r.t, present: true, label: c.label, ambiguous: c.ambiguous,
      settled: c.speed < this.cfg.settleSpeed, fastMove: palmSpeed > this.cfg.fastPalm, small: f.small, edge: f.edge });
    const out = this.rot.input({ t: r.t, present: true, palm: f.palm, palmSize: f.palmSize, flipAge: r.t - this.cls.flipT, fingerSpeed: c.speed, sceneV: r.sceneV });
    this.last = { f, c, palmSpeed };
    return { events, fling: out ? out.fling : null, kind: out ? out.kind : null, f, c };
  }
}
