// =====================================================================
// Synthetic hand for LOGIC tests only (Stage 3.0).
// A simple kinematic hand → 21 MediaPipe-style landmarks. It checks that the
// state machine, hysteresis and rotation gates behave as designed. It says
// nothing about real recognition accuracy, which only real cameras can show.
// =====================================================================
const D = Math.PI / 180;
// palm plane XY, fingers point to -Y (up in the image), palm faces the camera (+Z toward it)
const MCP = [[-0.026, -0.086], [-0.006, -0.09], [0.014, -0.086], [0.031, -0.076]];
const SEG = [[0.040, 0.025, 0.020], [0.045, 0.028, 0.022], [0.042, 0.026, 0.021], [0.032, 0.020, 0.018]];
const SPLIT = [0.36, 0.42, 0.22];

/**
 * @param {object} o  ext:[i,m,r,p] 0..1 (1 = straight), thumb 0..1,
 *                    yaw/pitch/roll deg (hand orientation), cx, cy (image centre of palm, raw camera, 0..1),
 *                    scale (image-height units per metre), aspect, spread deg (finger fan)
 */
export function synthHand(o) {
  const ext = o.ext, asp = o.aspect || 4 / 3, s = o.scale || 2.0, spread = o.spread ?? 8;
  const P = new Array(21);
  P[0] = [0, 0, 0];
  // thumb: CMC → tip, folds across the palm when thumb → 0
  const th = o.thumb ?? 0.5, ta = (-130 + 70 * (1 - th)) * D, tb = (1 - th) * 70 * D;
  let tp = [-0.022, -0.025, 0.006];
  P[1] = tp.slice();
  for (let k = 0; k < 3; k++) {
    const L = [0.035, 0.032, 0.026][k], a = ta + tb * k * 0.6;
    tp = [tp[0] + Math.cos(a) * L * (k ? 1 : 1), tp[1] + Math.sin(a) * L, tp[2] + (1 - th) * 0.008 * (k + 1)];
    P[2 + k] = tp.slice();
  }
  for (let f = 0; f < 4; f++) {
    const base = 5 + f * 4, fan = (f - 1.5) * spread * D;
    const [mx, my] = MCP[f];
    P[base] = [mx, my, 0];
    const F = (1 - Math.max(0, Math.min(1, ext[f]))) * 255 * D;   // total flexion
    let cur = [mx, my, 0], th2 = 0;
    for (let k = 0; k < 3; k++) {
      th2 += F * SPLIT[k];
      const dirY = -Math.cos(th2), dirZ = Math.sin(th2);
      const dx = Math.sin(fan) * Math.cos(th2);
      cur = [cur[0] + dx * SEG[f][k], cur[1] + dirY * Math.cos(fan) * SEG[f][k], cur[2] + dirZ * SEG[f][k]];
      P[base + 1 + k] = cur.slice();
    }
  }
  // orientation: roll (Z), pitch (X), yaw (Y)
  const [cy_, sy] = [Math.cos((o.yaw || 0) * D), Math.sin((o.yaw || 0) * D)];
  const [cp, sp] = [Math.cos((o.pitch || 0) * D), Math.sin((o.pitch || 0) * D)];
  const [cr, sr] = [Math.cos((o.roll || 0) * D), Math.sin((o.roll || 0) * D)];
  const centre = [0, -0.045, 0];
  const world = P.map(p => {
    let [x, y, z] = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
    [x, y] = [x * cr - y * sr, x * sr + y * cr];
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    [x, z] = [x * cy_ + z * sy, -x * sy + z * cy_];
    return [x, y, z];
  });
  const cx = o.cx ?? 0.5, cyy = o.cy ?? 0.5;
  // camera image (not mirrored): the subject's right is the image's left — handled by the caller via cx
  const image = world.map(([x, y, z]) => [cx + (s * x) / asp, cyy + s * y, (s * -z) / asp]);
  return { image, world, aspect: asp, score: 0.95 };
}

export const POSE = {
  fist: [0, 0, 0, 0], open: [1, 1, 1, 1], one: [1, 0, 0, 0], two: [1, 1, 0, 0], three: [1, 1, 1, 0],
};

/** deterministic noise */
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** add per-landmark jitter (image units) */
export function jitter(h, amt, r) {
  const j = p => p.map((v, i) => v + (i < 2 ? (r() - 0.5) * 2 * amt : 0));
  return { ...h, image: h.image.map(j), world: h.world.map(p => p.map(v => v + (r() - 0.5) * 2 * amt * 0.3)) };
}
