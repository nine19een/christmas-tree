// =====================================================================
// TEST ONLY · "null-render" stand-in for three.js r182.
// Lets the real scene.js run its JavaScript (state, rotation, modes, API) in a
// browser without any rendering. Nothing drawn here says anything about visuals
// or performance. Every unknown property/call yields an inert value that reads as 0.
// =====================================================================
export function auto() {
  const store = new Map();
  return new Proxy(function () {}, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return h => (h === 'string' ? '' : 0);
      if (p === Symbol.iterator) return function* () {};
      if (p === 'then' || p === 'toJSON') return undefined;
      if (store.has(p)) return store.get(p);
      if (typeof p === 'symbol') return undefined;
      if (p === 'length') return 0;
      const v = auto(); store.set(p, v); return v;
    },
    set(t, p, v) { store.set(p, v); return true; },
    has() { return true; },
    apply() { return auto(); },
    construct() { return auto(); },
  });
}
function withAuto(o) {
  return new Proxy(o, { get(t, p) { if (p in t) return t[p]; if (typeof p === 'symbol' || p === 'then') return undefined; const v = auto(); t[p] = v; return v; } });
}
export class WebGLRenderer {
  constructor() { this.domElement = document.createElement('canvas'); this._pr = 1; this.renders = 0; window.__nullRenderer = this; return withAuto(this); }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; }
  setSize(w, h) { this.domElement.width = Math.round(w * this._pr); this.domElement.height = Math.round(h * this._pr); this.domElement.style.width = w + 'px'; this.domElement.style.height = h + 'px'; }
  getDrawingBufferSize(v) { v.x = this.domElement.width; v.y = this.domElement.height; return v; }
  render() { this.renders++; } setRenderTarget() {} getRenderTarget() { return null; } readRenderTargetPixels() {} dispose() {}
}
export const Vector3 = auto();
export const BufferAttribute = auto();
export const ShaderMaterial = auto();
export const BufferGeometry = auto();
export const Mesh = auto();
export const Color = auto();
export const Vector2 = auto();
export const Quaternion = auto();
export const Points = auto();
export const Group = auto();
export const AdditiveBlending = auto();
export const WebGLRenderTarget = auto();
export const Scene = auto();
export const NearestFilter = auto();
export const MathUtils = auto();
export const LineBasicMaterial = auto();
export const HalfFloatType = auto();
export const FloatType = auto();
export const Vector4 = auto();
export const SphereGeometry = auto();
export const RGBAFormat = auto();
export const PlaneGeometry = auto();
export const PerspectiveCamera = auto();
export const OrthographicCamera = auto();
export const NormalBlending = auto();
export const NoBlending = auto();
export const NeutralToneMapping = auto();
export const LineLoop = auto();
export const Float32BufferAttribute = auto();
export const Euler = auto();
export const CircleGeometry = auto();
export const BackSide = auto();
export const AgXToneMapping = auto();
export const ACESFilmicToneMapping = auto();
