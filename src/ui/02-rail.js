//@ form glyphs, hand pictograms, form rail, layout, scene bridge, hints, idle softening
// ---------------- glyphs: each form drawn from points of light ----------------
const dot=(x,y,r=1.05)=>`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}"/>`;
const star4=(x,y,s)=>{const k=s*.2;return `<path d="M${x} ${y-s}Q${x+k} ${y-k} ${x+s} ${y}Q${x+k} ${y+k} ${x} ${y+s}Q${x-k} ${y+k} ${x-s} ${y}Q${x-k} ${y-k} ${x} ${y-s}Z"/>`;};
const GLYPH={
  tree(){let s=star4(16,4.4,2.7);for(let r=0;r<6;r++){const y=9.4+r*3.25,n=r+1,w=r*1.85;for(let i=0;i<n;i++)s+=dot(n===1?16:16-w+2*w*i/(n-1),y,1.0+r*.02);}return s+dot(16,28.4,.85);},
  galaxy(){let s=dot(16,16,1.7);for(const a of [0,Math.PI])for(let i=1;i<10;i++){const t=i*.6+a,r=1.9+i*1.42;s+=dot(16+r*Math.cos(t),16+r*Math.sin(t)*.64,1.12-i*.055);}return s;},
  g1(){let s='';for(let i=0;i<16;i++){const t=i/16*Math.PI*2-Math.PI/2;s+=dot(16+9.4*Math.cos(t),14.4+9.4*Math.sin(t),i===0?1.35:1.0);}return s+dot(16,25.6,1.1)+dot(13.4,26.7,.9)+dot(18.6,26.7,.9)+dot(14.6,29.2,.72)+dot(17.4,29.2,.72);},
  g2(){let s='';for(let i=0;i<9;i++)s+=dot(6.6+i*2.35,8.2+1.6*Math.sin(i*1.25),.95);for(let i=0;i<6;i++)s+=dot(10+i*2.4,12.4,.55);
    for(const [cx,ay,k] of [[8.6,17.2,.9],[16,15.4,1],[23.4,17.6,.85]])for(let r=0;r<3;r++){const n=r+1,w=r*1.55*k;for(let i=0;i<n;i++)s+=dot(n===1?cx:cx-w+2*w*i/(n-1),ay+r*3.1*k,.92);}
    for(let i=0;i<9;i++)s+=dot(4.4+i*2.9,27.6,.5);return s;},
  g3(){let s='';for(let i=0;i<22;i++){const t=i/22*Math.PI*2;s+=dot(16+12.6*Math.cos(t),16+12.6*Math.sin(t),.82);}s+=dot(16,16,1.35);
    for(let k=0;k<6;k++){const t=k*Math.PI/3-Math.PI/2,c=Math.cos(t),n=Math.sin(t);s+=dot(16+3.2*c,16+3.2*n,1.0)+dot(16+5.9*c,16+5.9*n,.95)+dot(16+8.4*c,16+8.4*n,.82);
      for(const d of [-1,1]){const u=t+d*.42;s+=dot(16+7*Math.cos(u),16+7*Math.sin(u),.62);}}return s;}};
const glyph=(m,cls='gl')=>`<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${GLYPH[m]()}</svg>`;

// ---------------- hand pictograms ----------------
function handSVG(g){
  const S='stroke="#04090c" stroke-width=".85"';
  let s='<rect x="8.6" y="18" width="6.8" height="5.4" rx="1.2"/><rect x="6.5" y="10.8" width="11.2" height="10" rx="3.5"/>';
  const F=[[8.05,2.6,3.5],[10.85,2.65,2.3],[13.7,2.6,3.3],[16.45,2.35,5.5]];
  const ext={fist:[0,0,0,0],open:[1,1,1,1],one:[1,0,0,0],two:[1,1,0,0],three:[1,1,1,0]}[g];
  const rot={two:[-10,9,0,0],open:[-7,-1,5,12],three:[-8,0,8,0]}[g]||[0,0,0,0];
  F.forEach(([x,w,top],i)=>{s+=ext[i]?`<rect x="${x}" y="${top}" width="${w}" height="${(13.4-top).toFixed(2)}" rx="${w/2}" transform="rotate(${rot[i]} ${x+w/2} 13)" ${S}/>`
    :`<rect x="${x}" y="8.5" width="${w}" height="5.2" rx="${w/2}" ${S}/>`;});
  s+=g==='open'?`<rect x="5.4" y="9.6" width="2.7" height="8.6" rx="1.35" transform="rotate(-38 6.75 17.6)" ${S}/>`:`<rect x="6.2" y="13.1" width="8.9" height="2.9" rx="1.45" ${S}/>`;
  return `<svg class="hp" viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
}

// ---------------- rail + guide ----------------
const rail=$('#rail'),bead=$('#bead'),RC=2*Math.PI*20.5;
for(const m of MODES){const f=FORMS[m];const b=document.createElement('button');b.className='form';b.dataset.m=m;b.setAttribute('role','radio');
  b.setAttribute('aria-checked',m==='tree');b.setAttribute('aria-label',`${f.zh} · ${f.g} · 键 ${f.key}`);
  b.innerHTML=glyph(m)+`<svg class="ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20.5"/></svg><span class="lab">${handSVG(f.gk)}<b>${f.zh}</b><em>${f.en}</em><span class="g">${f.g}</span><kbd>${f.key}</kbd></span>`;
  b.onclick=()=>{go(m);hideHint();};rail.appendChild(b);}
$('#gest').innerHTML=MODES.map(m=>{const f=FORMS[m];return `<div>${glyph(m)}<span class="ln"></span>${handSVG(f.gk)}<span><b>${f.g}</b><small>${f.zh}</small></span><kbd>${f.key}</kbd></div>`;}).join('');
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'.gest>div>span{display:flex;flex-direction:column;align-items:center}'}));

// ---------------- layout ----------------
function layout(){const w=innerWidth,h=innerHeight;let L='desk';if(w/h<0.85&&w<1100)L='por';else if(h<560&&(coarse||w<1000))L='land';const changed=root.dataset.l!==L;root.dataset.l=L;placeBead();
  if(previewing()){
    if(changed)panelMove?.cancel();
    if(!compactMenu())previewColours(false,false);
  }
  syncChrome();
  frameInsets();}
function frameInsets(snap=false){
  if(!scene||root.hidden)return;
  const portrait=root.dataset.l==='por'&&!imm;
  let head=portrait?$('.tools').getBoundingClientRect().bottom+6:0;
  let foot=portrait?innerHeight-rail.getBoundingClientRect().top+34:0;
  if(portrait){
    if((preview&&(cam==='on'||cam==='starting'))||stEl.classList.contains('on'))head+=55;
    if(previewing())foot=Math.max(foot,panelBody.offsetHeight+6);
    else if(rail.classList.contains('teach'))foot+=$('#railTip').offsetHeight?62:22;
  }
  const side=!portrait&&!imm&&previewing();
  scene.setInsets(head,foot,snap,side?rail.getBoundingClientRect().right:0,side?panelBody.offsetWidth:0);
}
addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,250));

// ---------------- scene bridge ----------------
let scene=null,curMode='tree',dragged=false;
const go=m=>{if(scene)scene.setMode(m);};
function placeBead(){const b=rail.querySelector(`.form[data-m="${curMode}"]`);if(!b)return;
  bead.style.transform=root.dataset.l==='por'?`translateX(${b.offsetLeft+b.offsetWidth/2-28}px)`:`translateY(${b.offsetTop+b.offsetHeight/2}px)`;}
let recentT=null;
function syncMode(m){curMode=m;for(const b of rail.querySelectorAll('.form'))b.setAttribute('aria-checked',b.dataset.m===m);placeBead();
  rail.classList.add('recent');clearTimeout(recentT);recentT=setTimeout(()=>rail.classList.remove('recent'),3200);}// desktop: the current name shows briefly, then only on hover

// ---------------- whisper & first hint ----------------
let wT=null,hinted=false;const wh=$('#whisper');
function whisper(html,ms=4200){wh.innerHTML=html;wh.classList.add('on');clearTimeout(wT);if(ms)wT=setTimeout(()=>wh.classList.remove('on'),ms);}
function hint(){whisper(root.dataset.l==='desk'?'拖动旋转 · 左侧光点切换形态 · 按 <kbd>C</kbd> 开启手势':'拖动旋转 · 点光点切换形态 · 点手掌开启手势',8000);hinted=true;}
function hideHint(){if(hinted){wh.classList.remove('on');hinted=false;}}

// ---------------- idle softening, keyboard-vs-pointer focus ----------------
let idleT=null,kbdNav=false;$('#tools').classList.add('soft');
addEventListener('keydown',()=>kbdNav=true,true);addEventListener('pointerdown',()=>kbdNav=false,true);
function poke(){root.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(()=>root.classList.add('idle'),6000);}
addEventListener('pointermove',()=>{poke();if(imm&&!coarse)wake(2400);},{passive:true});
addEventListener('pointerdown',poke,{passive:true});
addEventListener('keydown',poke);

