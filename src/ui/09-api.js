//@ public window.XmasGesture / window.XmasUI interfaces
// =====================================================================
// Stage 3 integration point
//   XmasGesture.setRecognizer({start(video), stop()})   — called when the camera turns on / off
//   recognizer reports:  hand(present) · landmarks(points|null) · candidate(gesture|null, progress 0..1)
//                        confirm(gesture) · rotate(dYaw, dPitch) → bool · fling(vYaw, vPitch) → bool
//                        status('loading'|'ready'|'error', info) · hint(code, minGapMs)   (Stage 3.1)
//   gesture ∈ 'fist' | 'open' | 'one' | 'two' | 'three'; landmarks: 21 × [x, y] in 0..1 of the bauble,
//   already mirrored for display. Timing, thresholds and rotation mapping belong to the recognizer.
// =====================================================================
window.XmasGesture={
  setRecognizer(r){if(GX.recognizer&&cam==='on'){try{GX.recognizer.stop();}catch(e){}}GX.recognizer=r||null;if(r&&cam==='on'){try{r.start(video);}catch(e){console.warn(e);}}},
  setSource(fn){GX.source=fn||null;},
  hand:onHand,landmarks(pts){LM=pts&&pts.length>=21?pts:null;},candidate:onCandidate,confirm:onConfirm,
  // Stage 3.1: returns false when the scene declines (pointer drag in progress, view transition still settling)
  rotate(dy,dp){return scene&&cam==='on'?scene.rotateBy(+dy||0,+dp||0,'gesture')!==false:false;},
  fling(vy,vp){return scene&&cam==='on'&&scene.fling?scene.fling(+vy||0,+vp||0):false;},
  status:onGStatus,hint:onHint,
  get state(){return {camera:cam,preview,hand,ready:gReady};}};
// public UI control surface (used by tests and the explicit dev mode)
window.XmasUI={camOn,camOff,setPreview,sheet,openOv,closeOv,setImm,setPalette:setPal,setQuality:setQ,setSnow,setSpin,setSnowSpeed,pickTrack,toggleMusic,setMusic(on){on?playMusic():pauseMusic();},whisper,hint,
  get state(){return {camera:cam,preview,hand,mode:curMode,palette:pal,quality:q,tier,immersive:imm,prefs:{...prefs}};},
  get music(){return {state:mState,pref:prefs.music,track:prefs.track,volume:vol,gain,src:au.getAttribute('src')||'',paused:au.paused,el:au.volume,time:au.currentTime,loop:au.loop,unlockArmed};},
  /*@dev*/
  _dev:DEV?{camFail,veilState,unveil,teach,status,frameInsets,clear(){stEl.classList.remove('on');wh.classList.remove('on');},
    force(sel,on=true){for(const e of $$(sel))e.classList.toggle('force',on);},drag(on){dragged=on;},
    music(on){root.classList.toggle('playing',on);bMus.setAttribute('aria-pressed',on);},tier:applyTier,autoStep,custom(c){custom=c;prefs.custom=c;setPal('custom');}}:null
  /*@enddev*/
};
})();
