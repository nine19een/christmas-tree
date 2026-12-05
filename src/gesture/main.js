// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · gesture entry point
// Registers the real recognizer with Stage 2.1's XmasGesture. Nothing is
// downloaded until the visitor turns the camera on.
// Dev mode (?dev=1): saved parameter overrides, diagnostics HUD (D), window.__xmasGesture.
// =====================================================================
import { PARAMS, mergeInto } from './params.js';
import { createRecognizer } from './recognizer.js';
import { mountDiag, PARAM_KEY } from './diag.js';

const DEV = new URLSearchParams(location.search).get('dev') === '1';
if (DEV) { try { const o = JSON.parse(localStorage.getItem(PARAM_KEY) || 'null'); if (o) mergeInto(PARAMS, o); } catch (e) { /* ignore bad overrides */ } }

(function boot() {
  const XG = window.XmasGesture;
  if (!XG) return;                           // no WebGL 2: the interface shows the poster, gestures stay off
  const api = createRecognizer(XG, { diag: DEV });
  XG.setRecognizer(api.recognizer);
  if (DEV) { window.__xmasGesture = Object.assign(api, { params: PARAMS }); mountDiag(api); }
})();
