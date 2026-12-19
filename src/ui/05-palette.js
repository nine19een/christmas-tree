//@ palette picker (preset constellations + custom colours)
// ---------------- colour: presets drawn as tiny constellations ----------------
const PNAME={emerald:'翡翠金',frost:'霜银',rose:'香槟玫瑰',midnight:'午夜铜'};
const PINK={emerald:'#f2dfb8',frost:'#e2eaf5',rose:'#f7dccb',midnight:'#f6d3ae'};
const hex2rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const rgb2hex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mixc=(a,b,t)=>{const A=hex2rgb(a),B=hex2rgb(b);return rgb2hex(A.map((v,i)=>v+(B[i]-v)*t));};
function setInk(ink,amber){root.style.setProperty('--ink',ink);root.style.setProperty('--ink-rgb',hex2rgb(ink).join(','));
  root.style.setProperty('--hot',mixc(ink,'#ffffff',.72));root.style.setProperty('--amber',hex2rgb(amber).join(','));}
// one shared layout (seeded, Poisson-spaced cluster) so the four read as a family; only the colours differ
const CST=(()=>{let s=20261224;const r=()=>(s=(s*16807)%2147483647)/2147483647;const pts=[];let guard=0;
  while(pts.length<21&&guard++<4000){const rr=15.2*Math.pow(r(),.8),a=r()*Math.PI*2,x=22+rr*Math.cos(a),y=22+rr*Math.sin(a)*.92;
    if(pts.every(p=>Math.hypot(p.x-x,p.y-y)>2.9))pts.push({x,y,f:rr/15.2,v:r()});}
  const byC=pts.map((p,i)=>[p.f,i]).sort((a,b)=>a[0]-b[0]);
  const L=[byC[1][1],byC[4][1],byC[9][1],byC[15][1]],A=[byC[7][1],byC[13][1]];
  pts.forEach((p,i)=>{p.role=L.includes(i)?'l':A.includes(i)?'a':'b';p.hero=i===L[0];});return pts;})();
function constellation(k,c){let s=`<svg class="cst" viewBox="0 0 44 44" aria-hidden="true"><defs><radialGradient id="cg-${k}"><stop offset="0" stop-color="${c.body}" stop-opacity=".22"/><stop offset=".6" stop-color="${c.body}" stop-opacity=".06"/><stop offset="1" stop-color="${c.body}" stop-opacity="0"/></radialGradient></defs><circle cx="22" cy="22" r="21" fill="url(#cg-${k})"/>`;
  const core=mixc(c.light,'#ffffff',.5);
  CST.forEach((p,i)=>{const X=p.x.toFixed(2),Y=p.y.toFixed(2);
    if(p.role==='b')s+=`<circle cx="${X}" cy="${Y}" r="${(.7+.9*p.v*(1-.45*p.f)).toFixed(2)}" fill="${mixc(c.deep,c.body,.35+.65*(1-p.f*.7))}" fill-opacity="${(.98-.4*p.f).toFixed(2)}"/>`;
    else if(p.role==='a')s+=`<circle cx="${X}" cy="${Y}" r="1.2" fill="${c.accent}" style="filter:drop-shadow(0 0 1.8px ${c.accent})"/>`;
    else{s+=`<circle class="lt" cx="${X}" cy="${Y}" r="${p.hero?1.55:1.15}" fill="${core}" style="filter:drop-shadow(0 0 2.6px ${c.light}) drop-shadow(0 0 1px ${c.light});animation-delay:${(-i*.53).toFixed(2)}s"/>`;
      if(p.hero){const h=4.6,w=.5;s+=`<path class="lt" d="M${X} ${(p.y-h).toFixed(2)}L${(p.x+w).toFixed(2)} ${Y}L${X} ${(p.y+h).toFixed(2)}L${(p.x-w).toFixed(2)} ${Y}ZM${(p.x-h).toFixed(2)} ${Y}L${X} ${(p.y+w).toFixed(2)}L${(p.x+h).toFixed(2)} ${Y}L${X} ${(p.y-w).toFixed(2)}Z" fill="${core}" fill-opacity=".85" style="filter:drop-shadow(0 0 2px ${c.light})"/>`;}}});
  return s+'</svg>';}
function customSymbol(c){const P=[[22,12.5],[13.6,28],[30.4,28]],C=[c.body,c.light,c.accent];let s='<svg class="cst" viewBox="0 0 44 44" aria-hidden="true">';
  for(const [a,b] of [[0,1],[1,2],[2,0]]){const [x1,y1]=P[a],[x2,y2]=P[b],dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;
    s+=`<line x1="${(x1+ux*4.6).toFixed(2)}" y1="${(y1+uy*4.6).toFixed(2)}" x2="${(x2-ux*4.6).toFixed(2)}" y2="${(y2-uy*4.6).toFixed(2)}"/>`;}
  P.forEach(([x,y],i)=>{s+=`<circle class="rg" cx="${x}" cy="${y}" r="3.6"/><circle cx="${x}" cy="${y}" r="1.7" fill="${C[i]}" style="filter:drop-shadow(0 0 1.5px ${C[i]})"/>`;});
  return s+'</svg>';}
let pal=prefs.palette,custom=prefs.custom;const sws=$('#swatches');
function presetColours(k){const p=scene.palettes[k];return {body:p.em2,deep:p.em1,light:p.gold,accent:p.ruby};}
function renderSwatches(){sws.innerHTML=Object.keys(PNAME).map(k=>`<button class="sw" role="radio" data-k="${k}" aria-label="${PNAME[k]}">${constellation(k,presetColours(k))}<span>${PNAME[k]}</span></button>`).join('')
  +`<button class="sw custom" role="radio" data-k="custom" aria-label="自定义配色">${customSymbol(custom||defCustom())}<span>自定义</span></button>`;
  for(const b of sws.children)b.onclick=()=>{
    setPal(b.dataset.k);
    if(compactMenu())previewColours(true);
  };
  markSw();}
const defCustom=()=>{const c=presetColours('emerald');return {body:c.body,light:c.light,accent:c.accent};};
function markSw(){for(const b of sws.children)b.setAttribute('aria-checked',b.dataset.k===pal);}
function applyCustom(c){scene.setColors(c);setInk(mixc(c.light,'#ffffff',.55),c.light);
  for(const [id,v] of [['bdBody',c.body],['bdLight',c.light],['bdAcc',c.accent]]){$('#'+id).style.setProperty('--bc',v);}
  $('#cBody').value=c.body;$('#cLight').value=c.light;$('#cAcc').value=c.accent;const cs=sws.querySelector('.custom');if(cs)cs.firstElementChild.outerHTML=customSymbol(c);}
function setPal(k){if(!scene)return;if(k!=='custom'&&!scene.palettes[k])k='emerald';pal=k;prefs.palette=k;save();markSw();$('#mix').classList.toggle('on',k==='custom');$('#mix').inert=k!=='custom';
  if(k==='custom'){custom=custom||defCustom();prefs.custom=custom;save();applyCustom(custom);}
  else{scene.setPalette(k);setInk(PINK[k],scene.palettes[k].gold);}}
for(const [id,key] of [['cBody','body'],['cLight','light'],['cAcc','accent']])$('#'+id).oninput=e=>{custom={...(custom||defCustom()),[key]:e.target.value};prefs.custom=custom;save();applyCustom(custom);};

