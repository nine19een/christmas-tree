//@ camera and gesture feedback (window.XmasGesture is wired up in 09-api.js)
// =====================================================================
// Camera & gesture.  Two independent switches:
//   camera (C)  — runs the camera + recognition, releases the device when off
//   preview (V) — only shows / hides the bauble; recognition keeps running
// Stage 3 attaches a recognizer through window.XmasGesture (see bottom).
// =====================================================================
const video=$('#video'),lmC=$('#lm'),orbwrap=$('#orbwrap'),stEl=$('#status'),stB=$('#stB'),stS=$('#stS'),bCam=$('#bCam'),bPrev=$('#bPrev');
const ORC=2*Math.PI*48.2,CRC=2*Math.PI*19,orbPr=$('#orbRing .pr'),camPr=bCam.querySelector('.camring .pr');
let cam='off',stream=null,preview=prefs.preview,hand=false,LM=null,cand=null,stT=null,confirmed=0,noRecHint=false,gReady=false,hintT=-1e9,tierAtCam=null,camDowngraded=false;
const GX={recognizer:null,source:null};
function setProg(el,p,c){el.style.strokeDasharray=c;el.style.strokeDashoffset=c*(1-p);el.style.opacity=p>0.001?1:0;}
function setCam(s){cam=s;root.dataset.cam=s;bCam.setAttribute('aria-pressed',s==='on'||s==='starting');bCam.setAttribute('aria-label',s==='on'?'关闭手势':'开启手势');
  bCam.classList.toggle('warn',s==='denied'||s==='none');
  bPrev.tabIndex=s==='on'?0:-1;
  syncChrome();
  frameInsets();
}
function status(b,s,{pending=false,ms=0,dim=false}={}){stB.textContent=b;stS.innerHTML=s;stEl.classList.toggle('pending',pending);stEl.classList.toggle('dimmed',dim);stEl.classList.add('on');
  frameInsets();
  clearTimeout(stT);const hideAfter=ms||(cam==='on'&&!preview?2800:0);if(hideAfter)stT=setTimeout(()=>{stEl.classList.remove('on');frameInsets();},hideAfter);
  else if(cam==='on')stT=setTimeout(()=>stEl.classList.add('dimmed'),5000);}
const waitStatus=()=>status('举起一只手','手势已开启 · 画面只在本地处理');
function setPreview(on){preview=on;prefs.preview=on;save();root.classList.toggle('nopreview',!on);bPrev.setAttribute('aria-pressed',on);bPrev.setAttribute('aria-label',on?'隐藏摄像头画面':'显示摄像头画面');
  bPrev.querySelector('.slash').style.opacity=on?0:1;
  if(cam==='on'){
    // Replacing the expiry timer also handles a fast hide → show while tracking.
    status(stB.textContent,stS.innerHTML,{pending:stEl.classList.contains('pending'),ms:on?0:2400});
  }
  syncChrome();
  frameInsets();}
async function camOn(){if(cam==='on'||cam==='starting')return;tierAtCam=tier;camDowngraded=false;setCam('starting');setPreview(preview);status('正在唤醒摄像头','请在浏览器中允许访问');
  try{
    if(GX.source)stream=await GX.source();
    else{if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error('nogum'),{name:'NotFoundError'});
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});}
    if(cam!=='starting'){stream.getTracks().forEach(t=>t.stop());stream=null;return;}// switched off while waiting
    const s=stream;video.srcObject=s;await video.play().catch(()=>{});
    if(cam!=='starting'||stream!==s)return;// Stage 3.1 fix: switched off while playback was starting (camOff already released the tracks)
    video.classList.add('live');
    for(const t of stream.getVideoTracks())t.addEventListener('ended',()=>{if(cam==='on')camFail('none');});
  }catch(e){camFail(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'denied':'none');return;}
  setCam('on');hand=false;LM=null;waitStatus();
  if(!prefs.taught){teach(true);if(!SHOT)setTimeout(()=>teach(false),14000);}
  if(GX.recognizer){try{GX.recognizer.start(video);}catch(e){console.warn(e);}}
  else if(!noRecHint&&!SHOT){noRecHint=true;setTimeout(()=>{if(cam==='on')whisper('手势识别没能载入 · 镜面仅作预览',6000);},1800);}}
function camOff(quiet){if(GX.recognizer){try{GX.recognizer.stop();}catch(e){}}gReady=false;
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}video.pause();video.srcObject=null;video.classList.remove('live');
  const was=cam;hand=false;LM=null;cand=null;root.classList.remove('hand');setCam('off');teach(false);if(quiet!==true){if(was==='on')status('手势已关闭','摄像头已释放',{ms:2200});else stEl.classList.remove('on');}
  // Stage 3.1: a quality step taken only while the camera ran is retried once after it stops (auto mode never steps up on its own)
  if(scene&&q==='auto'&&camDowngraded&&tierAtCam&&tier!==tierAtCam)applyTier(tierAtCam);camDowngraded=false;}
function camFail(kind){if(GX.recognizer){try{GX.recognizer.stop();}catch(e){}}gReady=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}video.srcObject=null;video.classList.remove('live');
  setCam(kind);teach(false);hand=false;cand=null;root.classList.remove('hand');
  if(kind==='denied')status('未获得摄像头权限','可在地址栏中重新允许<a id="retry">重试</a>',{ms:8000});
  else status('没有可用的摄像头','可能未连接，或正被其他应用占用 · 仍可用鼠标、触屏或键盘体验',{ms:8000});
  const r=$('#retry');if(r)r.onclick=()=>{setCam('off');camOn();};
  setTimeout(()=>{if(cam===kind){setCam('off');bCam.classList.add('warn');}},8000);}
bCam.onclick=()=>{hideHint();cam==='on'||cam==='starting'?camOff():camOn();};
bPrev.onclick=()=>setPreview(!preview);
function teach(on){rail.classList.toggle('teach',on);frameInsets();}
// recognizer → UI
function onHand(present){if(cam!=='on')return;const was=hand;hand=!!present;root.classList.toggle('hand',hand);
  if(!hand){cand=null;LM=null;if(was){status('手已离开画面','形态保持不变',{dim:true});setTimeout(()=>{if(cam==='on'&&!hand)waitStatus();},3500);}}
  else if(!was)status('手已就绪','做出一个手势');}
function onCandidate(g,p){if(cam!=='on')return;if(!g){if(cand&&!cand.fade)cand=null;return;}const m=G2M[g];if(!m)return;
  if(!hand)onHand(true);const fresh=!cand||cand.g!==g||cand.fade;cand={g,m,p:Math.max(0,Math.min(1,p||0))};if(fresh)status(FORMS[m].zh,`${FORMS[m].g} · 识别中`,{pending:true});}
function onConfirm(g){if(cam!=='on')return;const m=G2M[g];if(!m)return;go(m);status(FORMS[m].zh,FORMS[m].g);
  orbwrap.classList.remove('flash');void orbwrap.offsetWidth;orbwrap.classList.add('flash');cand={g,m,p:1,fade:1};
  if(++confirmed>=2&&!prefs.taught){prefs.taught=true;save();if(!SHOT)setTimeout(()=>teach(false),1500);}}
// Stage 3.1: recognizer lifecycle and "why nothing happens" hints
function onGStatus(kind,info){if(cam!=='on')return;
  if(kind==='loading'){gReady=false;status('正在准备手势识别','首次开启需要几秒 · 画面只在本地处理',{pending:true});}
  else if(kind==='ready'){gReady=true;if(!hand)waitStatus();}
  else if(kind==='error'){gReady=false;if(info&&info.message)console.warn('[gesture]',info.message);camOff(true);status('手势识别暂时无法启动','仍可用鼠标、触屏或键盘体验',{ms:8000});}}
const HINTS={edge:'手部超出画面了',far:'手再靠近摄像头一点',moving:'手先停稳，再做手势',halfbent:'手指再伸直或握紧一些','unknown-pose':'试试指南里的五种手势',dark:'光线有点暗 · 手势可能识别不到'};
function onHint(code,gap){if(cam!=='on'||!HINTS[code]||ovOpen||root.classList.contains('menu-open'))return;const now=performance.now();if(now-hintT<(gap||8000))return;hintT=now;whisper(HINTS[code],4200);}
function drawOrb(dt){const sz=orbwrap.querySelector('.orb').clientWidth,dpr=Math.min(2,devicePixelRatio||1),W=Math.round(sz*dpr);
  if(lmC.width!==W){lmC.width=W;lmC.height=W;}const c=lmC.getContext('2d');c.clearRect(0,0,W,W);if(!LM||!hand)return;
  const P=LM.map(p=>[p[0]*W,p[1]*W]);c.strokeStyle='rgba(255,226,170,.32)';c.lineWidth=dpr;c.beginPath();
  for(const [a,b] of BONES)if(P[a]&&P[b]){c.moveTo(...P[a]);c.lineTo(...P[b]);}c.stroke();
  c.shadowColor='rgba(255,180,90,.95)';c.shadowBlur=6*dpr;c.fillStyle='#fff3dc';
  P.forEach((p,i)=>{c.beginPath();c.arc(p[0],p[1],([4,8,12,16,20].includes(i)?2.1:1.5)*dpr,0,7);c.fill();});c.shadowBlur=0;}
const BONES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

