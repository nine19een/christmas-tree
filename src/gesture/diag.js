// =====================================================================
// Gesture 3D Christmas Tree V2.0 · Stage 3.1 · gesture diagnostics HUD
// Only mounted with ?dev=1. Toggle with D, or open it at load with ?dev=1&hud=1 (phones have no D key).
// Never part of the normal interface.
// =====================================================================
import { PARAMS, mergeInto, resetParams } from './params.js';

export const PARAM_KEY = 'xmas-tree.v2.gesture-params';
const WHY = { 'no-hand': '没有手', dropout: '短暂丢失（保持中）', acquiring: '刚捕获，稳定中', holding: '保持中（已是当前手势）', 'palm-fast': '手掌移动过快，暂停计时',
  'fingers-moving': '手指还在变化', challenger: '新手形待确认', confirming: '确认中', halfbent: '手指半弯', 'unknown-pose': '不是支持的手势' };
const RWHY = { drag: '拖动', arming: '待手停稳', arm: '快速抬手/放手（不转）', hold: '让位（复位后）', shape: '手形变化中', edge: '上下贴边', still: '手静止', gap: '帧间隔过长', 'no-hand': '无手',
  coast: '惯性中', 'coast-push': '惯性中 · 推动', 'coast-slower': '惯性中 · 手慢于场景', 'coast-return': '惯性中 · 回手忽略',
  'exit-fling': '离开 → 惯性', 'exit-slow': '离开（速度不足）', 'exit-not-side': '离开（非左右边）', 'exit-vertical': '离开（竖直）', 'exit-unarmed': '离开', 'exit-coasting': '离开（已在惯性中）' };
const ZH = { fist: '握拳', open: '张开', one: '数字1', two: '数字2', three: '数字3', unknown: '未知' };

export function mountDiag(api) {
  const st = document.createElement('style');
  st.textContent = `.gdiag{position:fixed;left:10px;top:54px;z-index:61;width:310px;max-height:calc(100vh - 70px);overflow:auto;display:none;padding:8px 10px;
    background:rgba(8,10,12,.9);border:1px dashed rgba(255,255,255,.3);border-radius:6px;font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#cfd3cc}
  .gdiag.on{display:block}.gdiag b{color:#9c9}.gdiag .k{color:#8d978f}.gdiag .bar{display:grid;grid-template-columns:34px 1fr 36px;gap:6px;align-items:center}
  .gdiag .bar s{position:relative;height:7px;background:#1a2226;border-radius:3px;text-decoration:none}.gdiag .bar s i{position:absolute;left:0;top:0;bottom:0;background:#f2d39a;border-radius:3px}
  .gdiag .bar s::before,.gdiag .bar s::after{content:"";position:absolute;top:-2px;bottom:-2px;width:1px;background:rgba(255,255,255,.4)}
  .gdiag .bar s::before{left:var(--off)}.gdiag .bar s::after{left:var(--on)}
  .gdiag button{all:unset;cursor:pointer;padding:2px 6px;margin:4px 4px 0 0;border:1px solid rgba(255,255,255,.2);border-radius:4px}.gdiag button:hover{background:rgba(255,255,255,.1)}
  .gdiag textarea{width:100%;height:220px;margin-top:6px;background:#0f1417;color:#ddd;border:1px solid #333;font:10px/1.35 ui-monospace,Consolas,monospace}
  .gdiag .log{white-space:pre-wrap;color:#8d978f;max-height:130px;overflow:auto}`;
  document.head.appendChild(st);
  const el = document.createElement('div'); el.className = 'gdiag'; el.id = 'gdiag';
  el.innerHTML = `<b>手势诊断</b> <span class="k">· D 切换 · 只在 ?dev=1 出现</span>
  <div id="gdSys"></div><hr style="border-color:#333"><div id="gdNow"></div>
  <div id="gdFing"></div><hr style="border-color:#333"><div id="gdRot"></div>
  <div><button id="gdExp">导出诊断 JSON</button><button id="gdClr">清空记录</button><button id="gdPar">参数</button></div>
  <div id="gdParBox" style="display:none"><textarea id="gdTa" spellcheck="false"></textarea>
  <button id="gdApply">应用</button><button id="gdSave">应用并保存</button><button id="gdReset">恢复默认</button><span id="gdMsg" class="k"></span></div>
  <div class="k" style="margin-top:6px">事件</div><div class="log" id="gdLog"></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s);
  $('#gdFing').innerHTML = ['食指', '中指', '无名', '小指'].map((n, i) => `<div class="bar"><span>${n}</span><s><i id="gdB${i}"></i></s><span id="gdV${i}"></span></div>`).join('');
  addEventListener('keydown', e => { if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) el.classList.toggle('on'); });
  if (new URLSearchParams(location.search).get('hud') === '1') el.classList.add('on');

  let lastDone = 0, lastT = performance.now(), ihz = 0;
  setInterval(() => {
    const s = api.stats(), now = performance.now();
    if (now - lastT >= 1000) { ihz = (s.done - lastDone) * 1000 / (now - lastT); lastDone = s.done; lastT = now; }
    if (!el.classList.contains('on')) return;
    const UI = window.XmasUI ? window.XmasUI.state : {}, XS = window.XmasScene;
    const f = api.diag.frames[api.diag.frames.length - 1] || {};
    $('#gdSys').innerHTML = `<span class="k">后端</span> ${s.where || '—'} · ${s.delegate || '—'}${s.fallback ? ' <span style="color:#f09a8a">（Worker 失败已回退）</span>' : ''} · 初始化 ${s.initMs ?? '—'} ms<br>
      <span class="k">推理</span> ${ihz.toFixed(1)} / ${s.hz ?? '—'} Hz · ${s.msP50 != null ? s.msP50.toFixed(1) : '—'} / ${s.msP95 != null ? s.msP95.toFixed(1) : '—'} ms · 延迟 ${s.latP50 != null ? s.latP50.toFixed(0) : '—'} ms<br>
      <span class="k">帧</span> 新 ${s.newFrames} · 送 ${s.sent} · 忙跳过 ${s.skippedBusy} · 重复 ${s.dupFrames} · 亮度 ${s.luma != null ? s.luma.toFixed(2) : '—'}<br>
      <span class="k">视频</span> ${(() => { const v = document.getElementById('video'); return v ? `${v.videoWidth}×${v.videoHeight} · 状态 ${v.readyState} · ${v.paused ? '暂停' : '播放'} · rVFC ${typeof v.requestVideoFrameCallback === 'function' ? '有' : '无'}` : '—'; })()} · 时钟 ${s.clock || '—'} ${s.mediaTime != null ? (+s.mediaTime).toFixed(2) : '—'} / ${s.presentedFrames ?? '—'}<br>
      <span class="k">浏览器</span> ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120)}<br>
      <span class="k">渲染</span> ${s.renderFps ? s.renderFps.toFixed(0) : '—'} fps · 画质 ${UI.tier || '—'}${UI.quality === 'auto' ? '（自动）' : ''} · 摄像头 ${UI.camera || '—'} · 预览 ${UI.preview ? '开' : '关'}`;
    const sm = api.pipe.sm;
    $('#gdNow').innerHTML = `<span class="k">分类</span> ${f.hand ? (ZH[f.label] || f.label) + (f.amb ? '（半弯）' : '') : '—'} · <span class="k">已确认</span> ${sm.latch ? ZH[sm.latch] : '—'} · <span class="k">场景</span> ${XS ? XS.mode : '—'}<br>
      <span class="k">候选</span> ${f.p != null ? `${ZH[f.cand]} ${(f.p * 100).toFixed(0)}%` : '—'} · <span class="k">状态</span> ${WHY[sm.why] || sm.why || '—'}`;
    const G = PARAMS.gesture;
    for (let i = 0; i < 4; i++) {
      const v = f.ext ? f.ext[i] : 0; $('#gdB' + i).style.width = (v * 100).toFixed(0) + '%'; $('#gdV' + i).textContent = f.ext ? v.toFixed(2) : '—';
      $('#gdB' + i).parentElement.style.setProperty('--off', G.extOff * 100 + '%'); $('#gdB' + i).parentElement.style.setProperty('--on', G.extOn * 100 + '%');
    }
    const r = api.pipe.rot;
    $('#gdRot').innerHTML = `<span class="k">手掌</span> 速度 ${f.pspd ?? '—'} 掌长/s · 手指 ${f.fspd ?? '—'}/s · 大小 ${f.size ?? '—'} · 贴边 ${f.edge ?? '—'}<br>
      <span class="k">旋转</span> ${RWHY[f.rwhy] || f.rwhy || '—'} · 门控 ${f.gain ?? '—'} · 手 ${f.w != null ? (f.w * 57.3).toFixed(0) : '—'}°/s · 输出 ${f.out != null ? (f.out * 57.3).toFixed(0) : '—'}°/s · 场景 ${f.sv != null ? (f.sv * 57.3).toFixed(0) : '—'}°/s · 拒绝 ${f.refused ?? 0}
      ${XS && XS.viewSettling ? ' · <span style="color:#f2d39a">视角过渡中</span>' : ''}${XS && XS.dragging ? ' · 鼠标拖动中' : ''}`;
    $('#gdLog').textContent = api.diag.events.slice(-14).reverse().map(e => `${(e.t / 1000).toFixed(1)}s ${e.type} ${JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 't' && k !== 'type')))}`).join('\n');
  }, 100);

  $('#gdExp').onclick = () => {
    const out = { stage: '3.1', exported: new Date().toISOString(), ua: navigator.userAgent, screen: [innerWidth, innerHeight, devicePixelRatio],
      ui: window.XmasUI ? window.XmasUI.state : null, scene: window.XmasScene ? { mode: window.XmasScene.mode, info: window.XmasScene.info } : null,
      stats: api.stats(), params: PARAMS, events: api.diag.events, frames: api.diag.frames };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
    a.download = `gesture-diag-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $('#gdClr').onclick = () => { api.diag.frames.length = 0; api.diag.events.length = 0; };
  $('#gdPar').onclick = () => { const b = $('#gdParBox'); b.style.display = b.style.display === 'none' ? 'block' : 'none'; $('#gdTa').value = JSON.stringify(PARAMS, null, 1); };
  const apply = save => {
    try { const o = JSON.parse($('#gdTa').value); const bad = mergeInto(PARAMS, o); $('#gdMsg').textContent = bad.length ? '已应用，忽略：' + bad.join(', ') : '已应用';
      if (save) { localStorage.setItem(PARAM_KEY, JSON.stringify(o)); $('#gdMsg').textContent += ' · 已保存（仅开发模式读取）'; }
      api.diag.event('params', { saved: !!save, ignored: bad });
    } catch (e) { $('#gdMsg').textContent = 'JSON 错误：' + e.message; }
  };
  $('#gdApply').onclick = () => apply(false); $('#gdSave').onclick = () => apply(true);
  $('#gdReset').onclick = () => { resetParams(); localStorage.removeItem(PARAM_KEY); $('#gdTa').value = JSON.stringify(PARAMS, null, 1); $('#gdMsg').textContent = '已恢复默认'; api.diag.event('params', { reset: true }); };
  return el;
}
