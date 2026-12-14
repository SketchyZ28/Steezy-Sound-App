const gongScales = [1, 1.125, 1.25, 1.5, 1.667, 2];
const seqState = {
  playing: false, steps: 16, curStep: 0, loopCount: 0,
  gongEvolving: false, timer: null,
  tracks: [
    { type: 'kick', freq: 38, vol: 95, out: 'seat', grid: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    { type: 'pedal', freq: 85, vol: 85, out: 'pedal', grid: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] },
    { type: 'gong', freq: 68.05, vol: 80, out: 'both', grid: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0] }
  ]
};

function hitKick(freq, vol, out) {
  if (!ctx || !isRunning || vol <= 0.01) return;
  const now = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 2.4, now);
  osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  osc.connect(g); routeNode(g, out || 'seat', null);
  osc.start(now); osc.stop(now + 0.36);
}
function hitPedal(freq, vol, out) {
  if (!ctx || !isRunning || vol <= 0.01) return;
  const now = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 1.8, now);
  osc.frequency.exponentialRampToValueAtTime(freq, now + 0.05);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(g); routeNode(g, out || 'pedal', null);
  osc.start(now); osc.stop(now + 0.24);
}

function hitSeqGong(track, tIdx, stepIdx) {
  if (!ctx || !isRunning) return;
  const vol = track.vol / 100;
  if (vol <= 0.01) return;
  const now = ctx.currentTime;
  let base = track.freq;
  const decay = parseFloat(document.getElementById('gongDecay').value) / 10;
  const shimmer = parseFloat(document.getElementById('gongShimmer').value) / 100;
  const bloom = parseFloat(document.getElementById('gongBloom').value) / 100;
  const spread = parseFloat(document.getElementById('gongSpread').value) / 100;
  if (seqState.gongEvolving) base *= gongScales[(stepIdx + seqState.loopCount + tIdx) % gongScales.length];
  const odd = (tIdx % 2) === 0;
  const sp = { seat: Math.max(0.15, odd ? 0.5 + 0.5 * spread : 0.5 - 0.35 * spread), pedal: Math.max(0.15, odd ? 0.5 - 0.35 * spread : 0.5 + 0.5 * spread) };
  [0.5, 1, 1.414, 2.02, 2.76].forEach((r, idx) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = idx <= 1 ? 'sine' : 'triangle';
    const f0 = base * r;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(16, f0 * (1 + bloom)), now + Math.min(decay * 0.6, 3));
    const amp = (idx === 0 ? 0.45 : (idx === 1 ? 0.65 : (0.38 * shimmer) / idx)) * vol;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0005, now + decay);
    osc.connect(g); routeNode(g, track.out, sp);
    osc.start(now); osc.stop(now + decay + 0.1);
  });
}
function renderSeqTracks() {
  const box = document.getElementById('trackListBox');
  if (!box) return;
  box.innerHTML = '';
  seqState.tracks.forEach((tr, tIdx) => {
    const cls = tr.type === 'kick' ? 'seat' : (tr.type === 'pedal' ? 'pedal' : 'gong');
    const name = tr.type === 'kick' ? 'SUB KICK' : (tr.type === 'pedal' ? 'PEDAL PUNCH' : 'GONG');
    const maxHz = tr.type === 'kick' ? 80 : (tr.type === 'pedal' ? 160 : 440);
    const minHz = tr.type === 'kick' ? 18 : 35;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--border);';
    const outTxt = tr.out === 'seat' ? 'OUT: SEAT' : (tr.out === 'pedal' ? 'OUT: PEDALS' : 'OUT: BOTH');
    wrap.innerHTML =
      '<div class="seq-header"><span class="badge-' + cls + '" style="font-weight:700;font-size:0.82rem;">' + name + ' ' + (tIdx + 1) +
      ' (<span id="tf' + tIdx + '">' + tr.freq + '</span> Hz | <span id="tv' + tIdx + '">' + tr.vol + '</span>%)</span>' +
      '<div style="display:flex;gap:4px;"><button id="to' + tIdx + '" class="ctrl" style="padding:4px 8px;font-size:0.72rem;border-color:var(--accent);color:var(--accent);">' + outTxt + '</button>' +
      '<button id="td' + tIdx + '" class="ctrl mute" style="padding:4px 8px;font-size:0.72rem;">DEL</button></div></div>' +
      '<div class="row"><input type="range" id="tfr' + tIdx + '" min="' + minHz + '" max="' + maxHz + '" value="' + tr.freq + '" style="flex:1.4;">' +
      '<input type="range" id="tvr' + tIdx + '" min="0" max="100" value="' + tr.vol + '" style="flex:1;"></div>' +
      '<div id="tg' + tIdx + '" class="step-grid"></div>';
    box.appendChild(wrap);
    document.getElementById('to' + tIdx).onclick = function() {
      tr.out = tr.out === 'seat' ? 'pedal' : (tr.out === 'pedal' ? 'both' : 'seat');
      this.textContent = tr.out === 'seat' ? 'OUT: SEAT' : (tr.out === 'pedal' ? 'OUT: PEDALS' : 'OUT: BOTH');
    };
    document.getElementById('td' + tIdx).onclick = () => { seqState.tracks.splice(tIdx, 1); renderSeqTracks(); };
    document.getElementById('tfr' + tIdx).oninput = function() { tr.freq = parseFloat(this.value); document.getElementById('tf' + tIdx).textContent = tr.freq; };
    document.getElementById('tvr' + tIdx).oninput = function() { tr.vol = parseInt(this.value); document.getElementById('tv' + tIdx).textContent = tr.vol; };
    const gridEl = document.getElementById('tg' + tIdx);
    for (let s = 0; s < seqState.steps; s++) {
      const cell = document.createElement('div');
      cell.className = 'step ' + cls + (tr.grid[s] ? ' on' : '') + (seqState.playing && seqState.curStep === s ? ' now' : '');
      cell.textContent = s + 1;
      cell.onclick = () => { tr.grid[s] = tr.grid[s] ? 0 : 1; cell.classList.toggle('on', !!tr.grid[s]); };
      gridEl.appendChild(cell);
    }
  });
}

function tickSeq() {
  seqState.tracks.forEach((tr, idx) => {
    if (tr.grid[seqState.curStep]) {
      if (tr.type === 'kick') hitKick(tr.freq, tr.vol / 100, tr.out);
      else if (tr.type === 'pedal') hitPedal(tr.freq, tr.vol / 100, tr.out);
      else hitSeqGong(tr, idx, seqState.curStep);
    }
  });
  document.querySelectorAll('.step').forEach(el => el.classList.remove('now'));
  seqState.tracks.forEach((_, idx) => {
    const g = document.getElementById('tg' + idx);
    if (g && g.children[seqState.curStep]) g.children[seqState.curStep].classList.add('now');
  });
  seqState.curStep = (seqState.curStep + 1) % seqState.steps;
  if (seqState.curStep === 0) seqState.loopCount++;
}

function restartSeqTimer() {
  if (seqState.timer) clearInterval(seqState.timer);
  if (!seqState.playing) return;
  const bpm = parseInt(document.getElementById('bpmSlider').value);
  seqState.timer = setInterval(tickSeq, (60 / bpm / 4) * 1000);
}

const SEQ_PRESETS = {
  thrash: { bpm: 158, tracks: [
    { type: 'kick', freq: 34, vol: 100, out: 'seat', grid: [1,0,1,1, 0,1,0,1, 1,1,0,1, 0,1,1,0] },
    { type: 'pedal', freq: 92, vol: 95, out: 'pedal', grid: [0,1,1,0, 1,0,1,1, 0,1,1,0, 1,1,0,1] },
    { type: 'gong', freq: 63.11, vol: 85, out: 'both', grid: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0] }
  ]},
  deep31: { bpm: 62, tracks: [
    { type: 'kick', freq: 31, vol: 100, out: 'seat', grid: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0] },
    { type: 'gong', freq: 62, vol: 90, out: 'both', grid: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0] }
  ]},
  accident: { bpm: 40, tracks: [
    { type: 'kick', freq: 28, vol: 100, out: 'seat', grid: [1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,0,0] },
    { type: 'pedal', freq: 72, vol: 90, out: 'pedal', grid: [0,1,0,0, 1,0,0,1, 0,0,1,0, 0,1,0,0] },
    { type: 'gong', freq: 55, vol: 85, out: 'both', grid: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0] }
  ]},
  groove: { bpm: 105, tracks: [
    { type: 'kick', freq: 40, vol: 95, out: 'seat', grid: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    { type: 'pedal', freq: 88, vol: 80, out: 'pedal', grid: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0] }
  ]},
  heart: { bpm: 68, tracks: [
    { type: 'kick', freq: 35, vol: 100, out: 'seat', grid: [1,0,1,0, 0,0,0,0, 1,0,1,0, 0,0,0,0] },
    { type: 'pedal', freq: 65, vol: 70, out: 'pedal', grid: [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0] }
  ]},
  clear: { bpm: 105, tracks: [
    { type: 'kick', freq: 38, vol: 95, out: 'seat', grid: Array(16).fill(0) },
    { type: 'pedal', freq: 85, vol: 85, out: 'pedal', grid: Array(16).fill(0) }
  ]}
};
document.getElementById('seqPlayBtn').onclick = async function() {
  await ensureAudio(); seqState.playing = !seqState.playing;
  this.textContent = seqState.playing ? 'STOP LOOP' : 'PLAY LOOP'; this.classList.toggle('active', seqState.playing);
  if (seqState.playing) { seqState.curStep = 0; tickSeq(); restartSeqTimer(); } else clearInterval(seqState.timer);
};
document.getElementById('stepCountBtn').onclick = function() {
  seqState.steps = seqState.steps === 16 ? 8 : 16; this.textContent = seqState.steps + ' STEPS'; renderSeqTracks();
};
document.getElementById('gongModeBtn').onclick = function() {
  seqState.gongEvolving = !seqState.gongEvolving; this.textContent = seqState.gongEvolving ? 'GONG: EVOLVING' : 'GONG: FIXED';
};
document.getElementById('bpmSlider').oninput = function() { document.getElementById('bpmVal').textContent = this.value; restartSeqTimer(); };
document.querySelectorAll('.seq-preset').forEach(btn => {
  btn.onclick = () => {
    const p = SEQ_PRESETS[btn.dataset.preset]; if (!p) return;
    document.getElementById('bpmSlider').value = p.bpm; document.getElementById('bpmVal').textContent = p.bpm;
    seqState.tracks = JSON.parse(JSON.stringify(p.tracks)); renderSeqTracks(); restartSeqTimer();
  };
});
document.getElementById('addTrackBtn').onclick = () => {
  const t = document.getElementById('newTrackType').value;
  seqState.tracks.push({ type: t, freq: t === 'kick' ? 36 : (t === 'pedal' ? 85 : 68.05), vol: 85, out: t === 'kick' ? 'seat' : (t === 'pedal' ? 'pedal' : 'both'), grid: Array(16).fill(0) });
  renderSeqTracks();
};
document.getElementById('strikeAllBtn').onclick = async () => { await ensureAudio(); seqState.tracks.forEach((tr, i) => { if (tr.type === 'gong') hitSeqGong(tr, i, 0); }); };
['gongDecay', 'gongShimmer', 'gongBloom', 'gongSpread'].forEach(id => {
  document.getElementById(id).oninput = function() {
    const v = id === 'gongDecay' ? (this.value / 10).toFixed(1) : (id === 'gongBloom' && this.value > 0 ? '+' + this.value : this.value);
    document.getElementById(id + 'Val').textContent = v;
  };
});
function refreshSavedBeats() {
  const sel = document.getElementById('savedBeatsSelect'), saved = JSON.parse(localStorage.getItem('steezyBeats') || '{}');
  sel.innerHTML = '<option value="">-- Saved Beats --</option>';
  Object.keys(saved).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = k; sel.appendChild(o); });
}
document.getElementById('saveBeatBtn').onclick = () => {
  const n = document.getElementById('beatNameInput').value.trim(); if (!n) return;
  const s = JSON.parse(localStorage.getItem('steezyBeats') || '{}');
  s[n] = { bpm: parseInt(document.getElementById('bpmSlider').value), steps: seqState.steps, tracks: seqState.tracks };
  localStorage.setItem('steezyBeats', JSON.stringify(s)); refreshSavedBeats();
};
document.getElementById('loadBeatBtn').onclick = () => {
  const s = JSON.parse(localStorage.getItem('steezyBeats') || '{}')[document.getElementById('savedBeatsSelect').value]; if (!s) return;
  document.getElementById('bpmSlider').value = s.bpm; document.getElementById('bpmVal').textContent = s.bpm;
  seqState.steps = s.steps || 16; seqState.tracks = s.tracks; renderSeqTracks(); restartSeqTimer();
};
document.getElementById('delBeatBtn').onclick = () => {
  const s = JSON.parse(localStorage.getItem('steezyBeats') || '{}'); delete s[document.getElementById('savedBeatsSelect').value];
  localStorage.setItem('steezyBeats', JSON.stringify(s)); refreshSavedBeats();
};
document.getElementById('copyCodeBtn').onclick = () => navigator.clipboard.writeText(btoa(JSON.stringify({ bpm: document.getElementById('bpmSlider').value, tracks: seqState.tracks })));
document.getElementById('pasteCodeBtn').onclick = () => {
  const r = prompt('Paste beat code:'); if (!r) return;
  try { const d = JSON.parse(atob(r.trim())); document.getElementById('bpmSlider').value = d.bpm; document.getElementById('bpmVal').textContent = d.bpm; seqState.tracks = d.tracks; renderSeqTracks(); restartSeqTimer(); } catch (e) {}
};
renderSeqTracks(); refreshSavedBeats();
let engOsc1, engOsc2, engFilter, engGain, engOn = false, twoStep = false, customOsc, customGain, customOn = false, purrOn = false, breathLfo, breathGain, purrNodes = [];
const purrLayers = [{ freq: 27, s: 0.45, p: 0.15 }, { freq: 82, s: 0.25, p: 0.35 }, { freq: 46, s: 0.4, p: 0.2 }, { freq: 43, s: 0.4, p: 0.2 }, { freq: 49, s: 0.35, p: 0.25 }];

function initContinuousAudio() {
  engOsc1 = ctx.createOscillator(); engOsc2 = ctx.createOscillator(); engFilter = ctx.createBiquadFilter(); engGain = ctx.createGain();
  engOsc1.type = 'sawtooth'; engOsc2.type = 'triangle'; engFilter.type = 'lowpass'; engFilter.frequency.value = 140; engGain.gain.value = 0;
  engOsc1.connect(engFilter); engOsc2.connect(engFilter); engFilter.connect(engGain); engGain.connect(seatGain); engGain.connect(pedalGain);
  engOsc1.start(); engOsc2.start();
  breathLfo = ctx.createOscillator(); breathGain = ctx.createGain();
  breathLfo.frequency.value = 0.16; breathGain.gain.value = 0.08; breathLfo.connect(breathGain); breathLfo.start();
  purrLayers.forEach(l => {
    const o = ctx.createOscillator(), sG = ctx.createGain(), pG = ctx.createGain();
    o.type = 'sine'; o.frequency.value = l.freq; sG.gain.value = 0; pG.gain.value = 0;
    breathGain.connect(sG.gain); o.connect(sG); o.connect(pG); sG.connect(seatGain); pG.connect(pedalGain); o.start();
    purrNodes.push({ o, sG, pG, base: l });
  });
  customOsc = ctx.createOscillator(); customGain = ctx.createGain();
  customOsc.type = 'sine'; customOsc.frequency.value = 40; customGain.gain.value = 0;
  customOsc.connect(customGain); customGain.connect(seatGain); customGain.connect(pedalGain); customOsc.start();
}

document.getElementById('engControlsBox').innerHTML =
  '<div class="row"><button id="engToggleBtn" class="ctrl" style="flex:1;">ENGINE: OFF</button><button id="twoStepBtn" class="ctrl" style="flex:1;border-color:var(--seat);color:var(--seat);">HOLD 2-STEP LAUNCH</button></div>' +
  '<div class="row" style="margin-top:8px;"><label style="flex:1;">RPM: <span id="rpmVal">575</span></label><input type="range" id="rpmSlider" min="500" max="8200" value="575" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">CAM CHOP: <span id="chopVal">65</span>%</label><input type="range" id="chopSlider" min="0" max="100" value="65" style="flex:2;"></div>' +
  '<div class="btn-grid" style="margin-top:8px;">' +
  '<button class="ctrl eng-pre" data-rpm="575" data-chop="65">SBC V8 (575 IDLE)</button><button class="ctrl eng-pre" data-rpm="650" data-chop="85">BIG-BLOCK V8</button>' +
  '<button class="ctrl eng-pre" data-rpm="900" data-chop="30">FLAT-PLANE V8</button><button class="ctrl eng-pre" data-rpm="1150" data-chop="90">13B ROTARY</button></div>';

document.getElementById('purrControlsBox').innerHTML =
  '<div class="row"><button id="purrToggleBtn" class="ctrl" style="flex:1;">5-LAYER PURR: OFF</button></div>' +
  '<div class="row" style="margin-top:8px;"><label style="flex:1;">BREATH SPEED: <span id="bSpdVal">0.16</span> Hz</label><input type="range" id="bSpd" min="5" max="60" value="16" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">PEDAL MIX: <span id="pMixVal">35</span>%</label><input type="range" id="pMix" min="0" max="100" value="35" style="flex:2;"></div>' +
  '<div class="row" style="margin-top:10px;"><label style="flex:1;">CUSTOM TONE: <span id="cHzVal">40</span> Hz</label><input type="range" id="cHz" min="18" max="200" value="40" style="flex:2;"></div>' +
  '<div class="row"><button id="cToneBtn" class="ctrl" style="flex:1;">CUSTOM TONE: OFF</button></div>';
setInterval(() => {
  if (!ctx || !engOn) return;
  const baseRpm = parseInt(document.getElementById('rpmSlider').value);
  const chop = parseInt(document.getElementById('chopSlider').value) / 100;
  const rpm = twoStep ? (4200 + (Math.random() > 0.5 ? 250 : -250)) : (baseRpm + Math.sin(Date.now() / 110) * 65 * chop);
  const hz = (rpm / 60) * 4;
  engOsc1.frequency.setTargetAtTime(hz, ctx.currentTime, 0.03);
  engOsc2.frequency.setTargetAtTime(hz * 0.5, ctx.currentTime, 0.03);
  engFilter.frequency.setTargetAtTime(110 + (rpm / 8200) * 420, ctx.currentTime, 0.04);
}, 50);

document.getElementById('engToggleBtn').onclick = async function() {
  await ensureAudio(); engOn = !engOn; this.textContent = engOn ? 'ENGINE: ON' : 'ENGINE: OFF'; this.classList.toggle('active', engOn);
  engGain.gain.setTargetAtTime(engOn ? 0.55 : 0, ctx.currentTime, 0.05);
};
const tsBtn = document.getElementById('twoStepBtn');
tsBtn.onpointerdown = () => { twoStep = true; tsBtn.classList.add('active'); };
tsBtn.onpointerup = tsBtn.onpointerleave = () => { twoStep = false; tsBtn.classList.remove('active'); };
document.getElementById('rpmSlider').oninput = function() { document.getElementById('rpmVal').textContent = this.value; };
document.getElementById('chopSlider').oninput = function() { document.getElementById('chopVal').textContent = this.value; };
document.querySelectorAll('.eng-pre').forEach(b => b.onclick = () => {
  document.getElementById('rpmSlider').value = b.dataset.rpm; document.getElementById('rpmVal').textContent = b.dataset.rpm;
  document.getElementById('chopSlider').value = b.dataset.chop; document.getElementById('chopVal').textContent = b.dataset.chop;
});

function updatePurr() {
  if (!ctx) return;
  const pMix = parseInt(document.getElementById('pMix').value) / 100;
  purrNodes.forEach(n => {
    n.sG.gain.setTargetAtTime(purrOn ? n.base.s : 0, ctx.currentTime, 0.08);
    n.pG.gain.setTargetAtTime(purrOn ? n.base.p * pMix * 2 : 0, ctx.currentTime, 0.08);
  });
}
document.getElementById('purrToggleBtn').onclick = async function() {
  await ensureAudio(); purrOn = !purrOn; this.textContent = purrOn ? '5-LAYER PURR: ON' : '5-LAYER PURR: OFF'; this.classList.toggle('active', purrOn); updatePurr();
};
document.getElementById('bSpd').oninput = function() {
  const v = (this.value / 100).toFixed(2); document.getElementById('bSpdVal').textContent = v;
  if (breathLfo) breathLfo.frequency.setTargetAtTime(parseFloat(v), ctx.currentTime, 0.05);
};
document.getElementById('pMix').oninput = function() { document.getElementById('pMixVal').textContent = this.value; updatePurr(); };
document.getElementById('cHz').oninput = function() {
  document.getElementById('cHzVal').textContent = this.value;
  if (customOsc) customOsc.frequency.setTargetAtTime(parseFloat(this.value), ctx.currentTime, 0.03);
};
document.getElementById('cToneBtn').onclick = async function() {
  await ensureAudio(); customOn = !customOn; this.textContent = customOn ? 'CUSTOM TONE: ON' : 'CUSTOM TONE: OFF'; this.classList.toggle('active', customOn);
  customGain.gain.setTargetAtTime(customOn ? 0.5 : 0, ctx.currentTime, 0.05);
};
document.getElementById('syncInputWrap').innerHTML = '<select id="syncInputSel" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--border);background:#222731;color:var(--text);font-size:0.82rem;"><option value="">Default Audio Input</option></select>';

document.getElementById('syncSlidersBox').innerHTML =
  '<div class="row"><label style="flex:1;">INPUT GAIN: <span id="syncInGainVal">150</span>%</label><input type="range" id="syncInGain" min="50" max="600" value="150" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">LOW CUT: <span id="syncHpVal">24</span> Hz</label><input type="range" id="syncHp" min="15" max="60" value="24" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">HIGH CUT: <span id="syncLpVal">95</span> Hz</label><input type="range" id="syncLp" min="50" max="180" value="95" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">NOISE GATE: <span id="syncGateVal">18</span>%</label><input type="range" id="syncGate" min="2" max="80" value="18" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">SUB TONE: <span id="syncSubHzVal">38</span> Hz</label><input type="range" id="syncSubHz" min="22" max="75" value="38" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">SEAT PUNCH: <span id="syncSeatVal">95</span>%</label><input type="range" id="syncSeat" min="0" max="150" value="95" style="flex:2;"></div>' +
  '<div class="row"><label style="flex:1;">PEDAL PUNCH: <span id="syncPedalVal">75</span>%</label><input type="range" id="syncPedal" min="0" max="150" value="75" style="flex:2;"></div>';

let syncStream = null, syncSrc = null, syncPreGain = null, syncHp = null, syncLp = null, syncAnalyser = null;
let syncSubOsc = null, syncSeatG = null, syncPedalG = null, syncMode = 'OFF', syncData = null;

function stopGameSync() {
  syncMode = 'OFF';
  if (syncStream) { syncStream.getTracks().forEach(t => t.stop()); syncStream = null; }
  if (syncSrc) { try { syncSrc.disconnect(); } catch (e) {} syncSrc = null; }
  if (syncSeatG && ctx) syncSeatG.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  if (syncPedalG && ctx) syncPedalG.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  const mBtn = document.getElementById('micSyncBtn'), pBtn = document.getElementById('pcSyncBtn');
  mBtn.textContent = 'MIC SYNC: OFF'; mBtn.classList.remove('active');
  pBtn.textContent = 'PC AUDIO SYNC: OFF'; pBtn.classList.remove('active');
  document.getElementById('bassMeterBar').style.width = '0%';
  document.getElementById('bassMeterVal').textContent = '0%';
}
async function startGameSync(mode) {
  await ensureAudio(); stopGameSync();
  const statusEl = document.getElementById('bassMeterVal');
  try {
    if (mode === 'MIC') {
      const devId = document.getElementById('syncInputSel').value;
      const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      if (devId) raw.deviceId = { exact: devId };
      try { syncStream = await navigator.mediaDevices.getUserMedia({ audio: raw }); }
      catch (err) { syncStream = await navigator.mediaDevices.getUserMedia({ audio: devId ? { deviceId: { exact: devId } } : true }); }
    } else {
      syncStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      if (!syncStream.getAudioTracks().length) { stopGameSync(); statusEl.textContent = 'NO AUDIO (CHECK SHARE AUDIO)'; return; }
    }
    syncSrc = ctx.createMediaStreamSource(syncStream);
    syncPreGain = ctx.createGain(); syncPreGain.gain.value = parseFloat(document.getElementById('syncInGain').value) / 100;
    syncHp = ctx.createBiquadFilter(); syncHp.type = 'highpass'; syncHp.frequency.value = parseFloat(document.getElementById('syncHp').value);
    syncLp = ctx.createBiquadFilter(); syncLp.type = 'lowpass'; syncLp.frequency.value = parseFloat(document.getElementById('syncLp').value);
    syncAnalyser = ctx.createAnalyser(); syncAnalyser.fftSize = 256; syncAnalyser.smoothingTimeConstant = 0.45;
    syncData = new Uint8Array(syncAnalyser.frequencyBinCount);
    syncSrc.connect(syncPreGain); syncPreGain.connect(syncHp); syncHp.connect(syncLp); syncLp.connect(syncAnalyser);
    if (!syncSubOsc) {
      syncSubOsc = ctx.createOscillator(); syncSeatG = ctx.createGain(); syncPedalG = ctx.createGain();
      syncSubOsc.type = 'sine'; syncSubOsc.frequency.value = parseFloat(document.getElementById('syncSubHz').value);
      syncSeatG.gain.value = 0; syncPedalG.gain.value = 0;
      syncSubOsc.connect(syncSeatG); syncSubOsc.connect(syncPedalG); syncSeatG.connect(seatGain); syncPedalG.connect(pedalGain); syncSubOsc.start();
    }
    syncMode = mode;
    const btn = document.getElementById(mode === 'MIC' ? 'micSyncBtn' : 'pcSyncBtn');
    btn.textContent = mode === 'MIC' ? 'MIC SYNC: ON' : 'PC AUDIO SYNC: ON'; btn.classList.add('active');
  } catch (e) { stopGameSync(); statusEl.textContent = 'ERR: ' + (e.name || 'BLOCKED'); }
}

setInterval(() => {
  if (syncMode === 'OFF' || !syncAnalyser || !ctx) return;
  syncAnalyser.getByteTimeDomainData(syncData);
  let sum = 0;
  for (let i = 0; i < syncData.length; i++) { const v = (syncData[i] - 128) / 128; sum += v * v; }
  const rms = Math.min(100, Math.round(Math.sqrt(sum / syncData.length) * 380));
  document.getElementById('bassMeterBar').style.width = rms + '%';
  document.getElementById('bassMeterVal').textContent = rms + '%';
  const gate = parseInt(document.getElementById('syncGate').value);
  const drive = rms > gate ? Math.min(1, (rms - gate) / Math.max(15, 100 - gate)) : 0;
  syncSeatG.gain.setTargetAtTime(drive * (parseInt(document.getElementById('syncSeat').value) / 100), ctx.currentTime, 0.015);
  syncPedalG.gain.setTargetAtTime(drive * (parseInt(document.getElementById('syncPedal').value) / 100), ctx.currentTime, 0.015);
}, 25);

document.getElementById('micSyncBtn').onclick = () => syncMode === 'MIC' ? stopGameSync() : startGameSync('MIC');
document.getElementById('pcSyncBtn').onclick = () => syncMode === 'PC' ? stopGameSync() : startGameSync('PC');
document.getElementById('scanInputBtn').onclick = async () => {
  try {
    const tmp = await navigator.mediaDevices.getUserMedia({ audio: true }); tmp.getTracks().forEach(t => t.stop());
    const devs = await navigator.mediaDevices.enumerateDevices();
    const sel = document.getElementById('syncInputSel'); sel.innerHTML = '<option value="">Default Audio Input</option>';
    devs.filter(d => d.kind === 'audioinput').forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Mic Input ' + (i + 1); sel.appendChild(o); });
  } catch (e) {}
};
['syncInGain', 'syncHp', 'syncLp', 'syncGate', 'syncSubHz', 'syncSeat', 'syncPedal'].forEach(id => {
  document.getElementById(id).oninput = function() {
    document.getElementById(id + 'Val').textContent = this.value;
    if (id === 'syncInGain' && syncPreGain) syncPreGain.gain.setTargetAtTime(parseFloat(this.value) / 100, ctx.currentTime, 0.02);
    if (id === 'syncHp' && syncHp) syncHp.frequency.setTargetAtTime(parseFloat(this.value), ctx.currentTime, 0.02);
    if (id === 'syncLp' && syncLp) syncLp.frequency.setTargetAtTime(parseFloat(this.value), ctx.currentTime, 0.02);
    if (id === 'syncSubHz' && syncSubOsc) syncSubOsc.frequency.setTargetAtTime(parseFloat(this.value), ctx.currentTime, 0.02);
  };
});
