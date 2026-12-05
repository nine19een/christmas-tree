//@ background music: three looping tracks, autoplay-policy aware
// ---------------- music (Stage 4.0): three looping tracks, on by default, never pretends to play ----------------
// Three separate things: the preference (prefs.music, the settings switch), waiting for a gesture the browser accepts,
// and actual playback (state 'play' → the breathing bars). Only the current track is ever downloaded, and only once
// the scene is up. A user's pause is final: no later click, camera start or form change resumes it.
const au=new Audio();au.loop=true;au.preload='none';
let mState='off',vol=prefs.volume,gain=0,gen=0,rampT=null,rampDone=null,unlockArmed=false;  // off | wait | load | play | err
const bMus=$('#bMus'),volIns=[$('#volIn'),$('#volIn2')],musSt=$('#musSt'),trackBox=$('#tracks');
const trk=id=>TRACKS.find(t=>t.id===id)||TRACKS[0];
function syncVol(){for(const i of volIns){i.value=Math.round(vol*100);i.style.setProperty('--v',Math.round(vol*100)+'%');}}
function applyVol(){try{au.volume=Math.max(0,Math.min(1,vol*gain));}catch(e){}}
// volume ramps run on a timer, not on animation frames, so they also finish in a background tab
function ramp(to,ms){clearInterval(rampT);if(rampDone)rampDone(false);
  return new Promise(res=>{const from=gain,t0=performance.now();rampDone=res;
    const step=()=>{const k=ms>0?Math.min(1,(performance.now()-t0)/ms):1;gain=from+(to-from)*(k*k*(3-2*k));applyVol();
      if(k>=1){clearInterval(rampT);rampT=null;rampDone=null;res(true);}};
    if(ms<=0)step();else rampT=setInterval(step,25);});}
const ST_TXT={wait:'轻点任意处开始',load:'正在载入',err:'没能载入'};
function paint(){const playing=mState==='play',busy=playing||mState==='load';
  root.classList.toggle('playing',playing);root.classList.toggle('mus-wait',mState==='wait');root.classList.toggle('mus-load',mState==='load');
  bMus.setAttribute('aria-pressed',busy);
  bMus.setAttribute('aria-label',busy?'暂停音乐':mState==='wait'?'播放音乐（等待首次点击）':'播放音乐');
  $('#sMus').setAttribute('aria-checked',prefs.music);musSt.textContent=ST_TXT[mState]||'';
  for(const b of trackBox.children){const on=b.dataset.id===prefs.track;b.setAttribute('aria-checked',on);b.classList.toggle('live',on&&playing);}}
// play the chosen track (fade in). The play() call happens synchronously inside the caller's event handler.
function start(){const my=++gen,t=trk(prefs.track);
  if(au.dataset.id!==t.id){au.src=t.src;au.dataset.id=t.id;gain=0;applyVol();}
  mState='load';paint();let p;try{p=au.play();}catch(e){p=Promise.reject(e);}
  Promise.resolve(p).then(()=>{if(my!==gen)return;mState='play';paint();ramp(1,gain>0.5?300:1100);},
    e=>{if(my!==gen)return;const n=e&&e.name;
      if(n==='NotAllowedError'){mState='wait';paint();armUnlock();}   // the browser wants a gesture first
      else if(n==='AbortError'){}                                       // superseded by a pause or a switch
      else fault();});}
function fault(){gen++;clearInterval(rampT);try{au.pause();}catch(e){}au.removeAttribute('src');au.dataset.id='';try{au.load();}catch(e){}
  mState='err';paint();whisper('音乐没能载入 · 可以稍后再试，或换一首');}
au.addEventListener('error',()=>{if(au.getAttribute('src')&&(mState==='load'||mState==='play'))fault();});
function pauseMusic(){prefs.music=false;save();const my=++gen;mState='off';paint();disarm();
  ramp(0,450).then(()=>{if(my===gen)au.pause();});}
function playMusic(){prefs.music=true;save();start();}
// the button and M: act on what you hear (not playing → play, playing or loading → pause)
function toggleMusic(){mState==='play'||mState==='load'?pauseMusic():playMusic();}
function pickTrack(id){if(!TRACKS.some(t=>t.id===id))return;const same=id===prefs.track;prefs.track=id;save();paint();
  if(mState==='play'||mState==='load'){if(same)return;const my=++gen;mState='load';paint();
    ramp(0,350).then(()=>{if(my!==gen)return;au.pause();start();});}
  else if(mState==='wait')start();                // this tap is the gesture: begin with the song just chosen
  else if(mState==='err'){if(prefs.music)start();else{mState='off';paint();}}}
// first gesture the browser accepts → start, if the preference is on and nothing has been decided yet
const GEST=['pointerup','touchend','click','keydown'];
function armUnlock(){if(unlockArmed)return;unlockArmed=true;for(const e of GEST)addEventListener(e,onGesture,true);}
function disarm(){if(!unlockArmed)return;unlockArmed=false;for(const e of GEST)removeEventListener(e,onGesture,true);}
function onGesture(e){if(mState!=='wait'||!prefs.music){disarm();return;}
  if(e.target&&e.target.closest&&e.target.closest('.musctl'))return;        // the music controls decide for themselves
  if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||/^(m|escape|tab|shift|control|alt|meta)$/i.test(e.key)))return;
  disarm();start();}
function bootMusic(){if(!prefs.music){mState='off';paint();return;}
  let pol=null;try{pol=navigator.getAutoplayPolicy&&navigator.getAutoplayPolicy('mediaelement');}catch(e){}
  if(pol&&pol!=='allowed'){mState='wait';paint();armUnlock();return;}    // known to be blocked: wait, download nothing yet
  start();}
trackBox.innerHTML=TRACKS.map(t=>`<button role="radio" data-id="${t.id}" aria-checked="false"><i class="tk"><span class="bars"><i></i><i></i><i></i></span></i><b>${t.title}</b></button>`).join('');
trackBox.onclick=e=>{const b=e.target.closest('button');if(b)pickTrack(b.dataset.id);};
bMus.onclick=toggleMusic;$('#sMus').onclick=()=>prefs.music?pauseMusic():playMusic();
for(const i of volIns)i.oninput=()=>{vol=i.value/100;prefs.volume=vol;save();syncVol();applyVol();};
if(IOS)for(const i of volIns)i.style.display='none';// iOS ignores page volume: play / pause only
syncVol();applyVol();paint();

