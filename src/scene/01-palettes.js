//@ the four preset palettes and the custom palette
// ---------- palettes ----------
// em1/em2: emerald body (deep -> jade); gold: gilt lines; warm: lamp light; frost: white flashes and silver;
// ruby/jgold/ice: the three jewel bodies; top/bot/haze: the night sky
const PAL={
 emerald:{name:'经典翡翠金',em1:'#023a24',em2:'#1cc070',gold:'#e8ae4c',frost:'#f3efe6',warm:'#ffcf8e',ruby:'#c4102c',jgold:'#cf9636',ice:'#e9dfcc',top:'#020c13',bot:'#010205',haze:'#061a21',dot:'#1d6b47'},
 frost:{name:'霜银',em1:'#122e52',em2:'#79bfef',gold:'#cadbec',frost:'#ffffff',warm:'#c9e2ff',ruby:'#275ccb',jgold:'#adc5e2',ice:'#f4f8ff',top:'#050f1e',bot:'#010307',haze:'#0b172b',dot:'#9cc0d8'},
 rose:{name:'香槟玫瑰',em1:'#481831',em2:'#e788aa',gold:'#ebbb94',frost:'#ffe9f3',warm:'#ffd4a4',ruby:'#c70d36',jgold:'#d49061',ice:'#ffe8ef',top:'#150b17',bot:'#040204',haze:'#221222',dot:'#b77a82'},
 midnight:{name:'午夜铜',em1:'#093248',em2:'#2eacc9',gold:'#e88e43',frost:'#e6f6ff',warm:'#ffb575',ruby:'#de4a16',jgold:'#e39347',ice:'#bdeefa',top:'#030d17',bot:'#000205',haze:'#051928',dot:'#c7773e'}};
const KEYS=['em1','em2','gold','frost','warm','ruby','jgold','ice','top','bot','haze'];
const cap1=k=>'c'+k[0].toUpperCase()+k.slice(1);
const PU={};for(const k of KEYS)PU[cap1(k)]={value:new THREE.Color()};
let palKey='emerald';
for(const key of ['gold','warm','top','bot','haze','em2']){const v=Q.get('c'+key);if(v)PAL.emerald[key]='#'+v;}
function setPal(k){if(!PAL[k])k='emerald';palKey=k;const p=PAL[k];for(const key of KEYS)PU[cap1(key)].value.set(p[key]);
  if(typeof onPal==='function')onPal();}
// custom palette: three artistic colours, everything else derived; sky stays the classic night
const hx=h=>new THREE.Color(h);
const hsl={h:0,s:0,l:0};const guard=(c,lo,hi)=>{c.getHSL(hsl);const l=Math.min(hi,Math.max(lo,hsl.l));if(l!==hsl.l)c.setHSL(hsl.h,hsl.s,l);return c;};
function setColors(c){setPal('emerald');palKey='custom';const b=guard(hx(c.body),0.12,0.75),l=guard(hx(c.light),0.45,0.92),a=guard(hx(c.accent),0.25,0.85);
  PU.cEm2.value.copy(b);PU.cEm1.value.copy(b).lerp(hx('#000000'),0.8);PU.cGold.value.copy(l);PU.cWarm.value.copy(l).lerp(hx('#ffffff'),0.45);
  PU.cJgold.value.copy(l).lerp(hx('#000000'),0.12);PU.cRuby.value.copy(a);if(typeof onPal==='function')onPal();}

