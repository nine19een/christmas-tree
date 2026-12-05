//@ quality tiers: manual and automatic, live without reload
// ---------------- quality: live, no reload ----------------
const QN={auto:'自动',smooth:'流畅',balanced:'均衡',fine:'精致'};
let q=prefs.quality,tier='fine',autoLock=0,lowWin=0,fpsN=0,fpsT=0,warned=false;
function tiers(){const d=devicePixelRatio||1,lite=scene.info.lite;return {fine:{pr:Math.min(d,2),density:1},balanced:{pr:Math.min(d,1.5),density:1},smooth:{pr:Math.min(d,1),density:lite?.7:.55}};}
function applyTier(t){tier=t;scene.setQuality(tiers()[t]);autoLock=performance.now()+4000;fpsN=0;fpsT=0;lowWin=0;qNote();}
function setQ(nq){q=nq;prefs.quality=nq;save();applyTier(nq==='auto'?'fine':nq);}
function autoStep(){const T=tiers(),order=['fine','balanced','smooth'],cur=T[tier];if(cam==='on')camDowngraded=true;
  for(let i=order.indexOf(tier)+1;i<order.length;i++){const n=T[order[i]];if(n.pr!==cur.pr||n.density!==cur.density){applyTier(order[i]);
    if(order[i]==='smooth'&&!warned){warned=true;whisper('画面有些吃力 · 已自动切换到<span class="hi">流畅</span>画质',5000);}return;}}}
function qNote(){$('#qNote').innerHTML=q==='auto'?`<span class="cjk">根据设备性能自动调整 · 当前</span> <span class="cjk" style="color:var(--ink)">${QN[tier]}</span>`
  :{smooth:'<span class="cjk">粒子减少 · 标准分辨率，适合旧设备和长时间展示</span>',balanced:'<span class="cjk">完整粒子 · 1.5 倍分辨率</span>',fine:'<span class="cjk">完整粒子 · 最高 2 倍分辨率</span>'}[q];
  for(const b of $$('#qSeg button'))b.setAttribute('aria-checked',b.dataset.q===q);}
for(const b of $$('#qSeg button'))b.onclick=()=>{if(b.dataset.q!==q&&scene)setQ(b.dataset.q);};

