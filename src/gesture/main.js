// =====================================================================
// The recognizer fetches its model only after the visitor enables the camera.
// =====================================================================
import { createRecognizer } from './recognizer.js';
let DEV = false;
/*@dev*/
import { PARAMS, mergeInto } from './params.js';
import { mountDiag, PARAM_KEY } from './diag.js';

DEV = new URLSearchParams(location.search).get('dev') === '1';
if (DEV) { try { const o = JSON.parse(localStorage.getItem(PARAM_KEY) || 'null'); if (o) mergeInto(PARAMS, o); } catch (e) { /* ignore bad overrides */ } }

/*@enddev*/
(function boot() {
  const XG = window.XmasGesture;
  if (!XG) return;                           // no WebGL 2: the interface shows the poster, gestures stay off
  const api = createRecognizer(XG, { diag: DEV });
  XG.setRecognizer(api.recognizer);
  /*@dev*/
  if (DEV) { window.__xmasGesture = Object.assign(api, { params: PARAMS }); mountDiag(api); }
  /*@enddev*/
})();
