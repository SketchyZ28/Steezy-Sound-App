const GP_SCALES = {
  PLANETARY: [
    { name: 'SUN', sub: 'B1', hz: 63.11 },
    { name: 'EARTH OM', sub: 'C#2', hz: 68.05 },
    { name: 'MERCURY', sub: 'C#2+', hz: 70.64 },
    { name: 'MARS', sub: 'D2', hz: 72.36 },
    { name: 'SATURN', sub: 'D2+', hz: 73.92 },
    { name: 'JUPITER', sub: 'F#2', hz: 91.79 },
    { name: 'MOON', sub: 'G#2', hz: 105.21 },
    { name: 'VENUS', sub: 'A2', hz: 110.62 },
    { name: 'URANUS', sub: 'G#2+', hz: 103.68 },
    { name: 'NEPTUNE', sub: 'G#2-', hz: 105.72 },
    { name: 'PLUTO', sub: 'C#2', hz: 70.13 },
    { name: 'SUN HI', sub: 'B2', hz: 126.22 }
  ],
  GAMELAN: [
    { name: 'GONG AGENG', sub: '1 - DONG', hz: 55.0 },
    { name: 'KEMPUL', sub: '2 - DENG', hz: 61.74 },
    { name: 'KENONG 1', sub: '3 - DUNG', hz: 65.41 },
    { name: 'KENONG 2', sub: '5 - DANG', hz: 82.41 },
    { name: 'KENONG 3', sub: '6 - DING', hz: 92.50 },
    { name: 'BONANG 1', sub: '1 - DONG', hz: 110.0 },
    { name: 'BONANG 2', sub: '2 - DENG', hz: 123.47 },
    { name: 'BONANG 3', sub: '3 - DUNG', hz: 130.81 },
    { name: 'BONANG 5', sub: '5 - DANG', hz: 164.81 },
    { name: 'BONANG 6', sub: '6 - DING', hz: 185.0 },
    { name: 'PEKING 1', sub: '1 - HI', hz: 220.0 },
    { name: 'PEKING 2', sub: '2 - HI', hz: 246.94 }
  ],
  CHROMATIC: [
    { name: 'C', sub: 'C2', hz: 65.41 }, { name: 'C#', sub: 'C#2', hz: 69.30 },
    { name: 'D', sub: 'D2', hz: 73.42 }, { name: 'D#', sub: 'D#2', hz: 77.78 },
    { name: 'E', sub: 'E2', hz: 82.41 }, { name: 'F', sub: 'F2', hz: 87.31 },
    { name: 'F#', sub: 'F#2', hz: 92.50 }, { name: 'G', sub: 'G2', hz: 98.00 },
    { name: 'G#', sub: 'G#2', hz: 103.83 }, { name: 'A', sub: 'A2', hz: 110.00 },
    { name: 'A#', sub: 'A#2', hz: 116.54 }, { name: 'B', sub: 'B2', hz: 123.47 }
  ]
};
const gpState = {
  scale: 'PLANETARY',
  mallet: 'FLEECE',
  playMode: 'STRIKE',
  octave: 0,
  splitRoute: true,
  activeVoices: []
};

function playGongKey(baseHz, velocity, isSwell) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = baseHz * Math.pow(2, gpState.octave);
  const decay = parseFloat(document.getElementById('gongDecay').value || 65) / 10;
  const shimmer = parseFloat(document.getElementById('gongShimmer').value || 60) / 100;
  const malletMult = gpState.mallet === 'FLEECE' ? 0.35 : (gpState.mallet === 'FELT' ? 0.85 : 1.55);
  const partials = [
    { ratio: 0.5, weight: 0.55, type: 'sine', isSub: true },
    { ratio: 1.0, weight: 0.75, type: 'sine', isSub: true },
    { ratio: 1.414, weight: 0.32 * shimmer * malletMult, type: 'triangle', isSub: false },
    { ratio: 2.02, weight: 0.24 * shimmer * malletMult, type: 'triangle', isSub: false },
    { ratio: 2.76, weight: 0.18 * shimmer * malletMult, type: 'sawtooth', isSub: false }
  ];

  const voiceGains = [];
  const voiceOscs = [];
  const attack = isSwell ? 1.8 : (gpState.mallet === 'HARD' ? 0.015 : 0.06);

  partials.forEach(p => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = p.type;
    const f0 = freq * p.ratio;
    const dip = f0 * (1 - 0.025 * velocity);
    osc.frequency.setValueAtTime(f0, now);
    if (!isSwell && velocity > 0.45) {
      osc.frequency.linearRampToValueAtTime(Math.max(16, dip), now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.01, now + 1.4);
    }
    const peak = Math.min(0.85, p.weight * velocity);
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(Math.max(0.001, peak), now + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, now + attack + decay);

    osc.connect(g);
    if (gpState.splitRoute) {
      routeNode(g, p.isSub ? 'seat' : 'pedal', null);
    } else {
      routeNode(g, 'both', { seat: 0.75, pedal: 0.75 });
    }
    osc.start(now);
    osc.stop(now + attack + decay + 0.15);
    voiceGains.push(g);
    voiceOscs.push(osc);
  });

  const voice = { gains: voiceGains, oscs: voiceOscs };
  gpState.activeVoices.push(voice);
  if (gpState.activeVoices.length > 8) gpState.activeVoices.shift();
  return voice;
}

function dampenAllGongs() {
  if (!ctx) return;
  const now = ctx.currentTime;
  gpState.activeVoices.forEach(v => {
    v.gains.forEach(g => {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0.0001, now, 0.08);
    });
    v.oscs.forEach(o => { try { o.stop(now + 0.45); } catch (e) {} });
  });
  gpState.activeVoices = [];
  document.getElementById('gpActiveNote').textContent = 'DAMPENED';
}

function renderGongKeys() {
  const grid = document.getElementById('gongKeysGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const list = GP_SCALES[gpState.scale];
  const mult = Math.pow(2, gpState.octave);

  list.forEach(item => {
    const key = document.createElement('div');
    key.className = 'gong-key';
    const hzShow = (item.hz * mult).toFixed(1);
    key.innerHTML =
      '<div class="gk-name">' + item.name + '</div>' +
      '<div class="gk-sub">' + item.sub + '</div>' +
      '<div class="gk-hz">' + hzShow + ' Hz</div>';

    const hit = async (e) => {
      e.preventDefault();
      await ensureAudio();
      const rect = key.getBoundingClientRect();
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const ratio = Math.min(1, Math.max(0.25, (clientY - rect.top) / rect.height));
      const isSwell = gpState.playMode === 'SWELL';
      playGongKey(item.hz, ratio, isSwell);
      key.classList.add('active');
      document.getElementById('gpActiveNote').textContent = item.name + ' (' + hzShow + ' Hz)';
      setTimeout(() => key.classList.remove('active'), isSwell ? 600 : 220);
    };

    key.addEventListener('pointerdown', hit);
    grid.appendChild(key);
  });
}

document.getElementById('gpScaleBtn').onclick = function() {
  const order = ['PLANETARY', 'GAMELAN', 'CHROMATIC'];
  gpState.scale = order[(order.indexOf(gpState.scale) + 1) % order.length];
  this.textContent = 'SCALE: ' + gpState.scale;
  renderGongKeys();
};
document.getElementById('gpMalletBtn').onclick = function() {
  const order = ['FLEECE', 'FELT', 'HARD'];
  gpState.mallet = order[(order.indexOf(gpState.mallet) + 1) % order.length];
  this.textContent = 'MALLET: ' + gpState.mallet;
};
document.getElementById('gpPlayModeBtn').onclick = function() {
  gpState.playMode = gpState.playMode === 'STRIKE' ? 'SWELL' : 'STRIKE';
  this.textContent = 'MODE: ' + gpState.playMode;
};
document.getElementById('gpOctDownBtn').onclick = () => {
  gpState.octave = Math.max(-1, gpState.octave - 1);
  document.getElementById('gpOctLabel').textContent = 'OCTAVE: ' + gpState.octave;
  renderGongKeys();
};
document.getElementById('gpOctUpBtn').onclick = () => {
  gpState.octave = Math.min(1, gpState.octave + 1);
  document.getElementById('gpOctLabel').textContent = 'OCTAVE: ' + gpState.octave;
  renderGongKeys();
};
document.getElementById('gpRouteBtn').onclick = function() {
  gpState.splitRoute = !gpState.splitRoute;
  this.textContent = gpState.splitRoute ? 'SPLIT: SUB->SEAT' : 'SPLIT: BLENDED';
};
document.getElementById('gpDampenBtn').onclick = dampenAllGongs;

renderGongKeys();

const gpLoop = { recording: false, overdubbing: false, playing: false, startTime: 0, cycleStart: 0, duration: 0, events: [], timers: [], loopInterval: null };

function stopGpLoopPlayback() {
  gpLoop.playing = false; gpLoop.overdubbing = false;
  clearInterval(gpLoop.loopInterval);
  gpLoop.timers.forEach(t => clearTimeout(t));
  gpLoop.timers = [];
  const pBtn = document.getElementById('gpLoopPlayBtn');
  if (pBtn) { pBtn.textContent = 'PLAY LOOP'; pBtn.classList.remove('active'); }
  const dBtn = document.getElementById('gpDubBtn');
  if (dBtn) { dBtn.textContent = 'OVERDUB'; dBtn.classList.remove('active'); }
}

function startGpLoopPlayback() {
  if (!gpLoop.events.length || gpLoop.duration <= 50) return;
  const wasDub = gpLoop.overdubbing;
  stopGpLoopPlayback();
  gpLoop.playing = true; gpLoop.overdubbing = wasDub;
  const pBtn = document.getElementById('gpLoopPlayBtn');
  pBtn.textContent = 'STOP LOOP'; pBtn.classList.add('active');
  if (wasDub) { const dBtn = document.getElementById('gpDubBtn'); dBtn.textContent = 'DUBBING...'; dBtn.classList.add('active'); }

  const scheduleCycle = () => {
    gpLoop.cycleStart = performance.now();
    gpLoop.events.forEach(ev => {
      const t = setTimeout(() => {
        if (!gpLoop.playing) return;
        const prevOct = gpState.octave, prevMal = gpState.mallet;
        gpState.octave = ev.oct; gpState.mallet = ev.mallet;
        origPlayGongKey(ev.hz, ev.vel, ev.swell);
        gpState.octave = prevOct; gpState.mallet = prevMal;
      }, ev.time);
      gpLoop.timers.push(t);
    });
  };
  scheduleCycle();
  gpLoop.loopInterval = setInterval(scheduleCycle, gpLoop.duration);
}

const origPlayGongKey = playGongKey;
playGongKey = function(baseHz, velocity, isSwell) {
  if (gpLoop.recording) {
    gpLoop.events.push({ time: performance.now() - gpLoop.startTime, hz: baseHz, vel: velocity, swell: isSwell, oct: gpState.octave, mallet: gpState.mallet });
  } else if (gpLoop.overdubbing && gpLoop.playing && gpLoop.duration > 0) {
    const offset = (performance.now() - gpLoop.cycleStart) % gpLoop.duration;
    gpLoop.events.push({ time: offset, hz: baseHz, vel: velocity, swell: isSwell, oct: gpState.octave, mallet: gpState.mallet });
  }
  return origPlayGongKey(baseHz, velocity, isSwell);
};
document.getElementById('gpSavedWrap').innerHTML = '<select id="gpSavedSelect" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--border);background:#222731;color:var(--text);font-size:0.82rem;"><option value="">-- Saved Gong Loops --</option></select>';

function refreshGpLoops() {
  const sel = document.getElementById('gpSavedSelect');
  const saved = JSON.parse(localStorage.getItem('steezyGongLoops') || '{}');
  sel.innerHTML = '<option value="">-- Saved Gong Loops --</option>';
  Object.keys(saved).forEach(k => {
    const opt = document.createElement('option'); opt.value = k; opt.textContent = k; sel.appendChild(opt);
  });
}

document.getElementById('gpRecBtn').onclick = async function() {
  await ensureAudio();
  if (!gpLoop.recording) {
    stopGpLoopPlayback();
    gpLoop.events = []; gpLoop.startTime = performance.now(); gpLoop.recording = true;
    this.textContent = 'STOP REC'; this.classList.add('active');
    document.getElementById('gpActiveNote').textContent = 'RECORDING...';
  } else {
    gpLoop.recording = false; gpLoop.duration = performance.now() - gpLoop.startTime;
    this.textContent = 'REC LOOP'; this.classList.remove('active');
    document.getElementById('gpActiveNote').textContent = 'LOOP (' + (gpLoop.duration / 1000).toFixed(1) + 's)';
    if (gpLoop.events.length) startGpLoopPlayback();
  }
};

document.getElementById('gpDubBtn').onclick = async function() {
  await ensureAudio();
  if (!gpLoop.events.length || gpLoop.duration <= 50) return;
  if (!gpLoop.playing) { gpLoop.overdubbing = true; startGpLoopPlayback(); return; }
  gpLoop.overdubbing = !gpLoop.overdubbing;
  this.textContent = gpLoop.overdubbing ? 'DUBBING...' : 'OVERDUB';
  this.classList.toggle('active', gpLoop.overdubbing);
};

document.getElementById('gpLoopPlayBtn').onclick = async function() {
  await ensureAudio();
  if (gpLoop.playing) stopGpLoopPlayback();
  else startGpLoopPlayback();
};

document.getElementById('gpLoopClearBtn').onclick = () => {
  gpLoop.recording = false; stopGpLoopPlayback(); gpLoop.events = []; gpLoop.duration = 0;
  document.getElementById('gpRecBtn').textContent = 'REC LOOP'; document.getElementById('gpRecBtn').classList.remove('active');
  document.getElementById('gpActiveNote').textContent = 'LOOP CLEARED';
};

document.getElementById('gpSaveLoopBtn').onclick = () => {
  if (!gpLoop.events.length) return;
  const name = prompt('Name this gong loop:');
  if (!name || !name.trim()) return;
  const saved = JSON.parse(localStorage.getItem('steezyGongLoops') || '{}');
  saved[name.trim()] = { duration: gpLoop.duration, events: gpLoop.events };
  localStorage.setItem('steezyGongLoops', JSON.stringify(saved));
  refreshGpLoops();
};

document.getElementById('gpLoadLoopBtn').onclick = () => {
  const name = document.getElementById('gpSavedSelect').value;
  const saved = JSON.parse(localStorage.getItem('steezyGongLoops') || '{}');
  if (!saved[name]) return;
  stopGpLoopPlayback();
  gpLoop.duration = saved[name].duration; gpLoop.events = saved[name].events;
  document.getElementById('gpActiveNote').textContent = 'LOADED: ' + name;
  startGpLoopPlayback();
};

document.getElementById('gpDelLoopBtn').onclick = () => {
  const name = document.getElementById('gpSavedSelect').value;
  const saved = JSON.parse(localStorage.getItem('steezyGongLoops') || '{}');
  delete saved[name];
  localStorage.setItem('steezyGongLoops', JSON.stringify(saved));
  refreshGpLoops();
};

refreshGpLoops();
