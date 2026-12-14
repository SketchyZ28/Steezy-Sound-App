let ctx = null;
let merger = null;
let seatGain = null;
let pedalGain = null;
let isRunning = false;
let muteMaster = false;
let muteSeat = false;
let mutePedal = false;
let swapped = false;
let audioEl = null;
let mediaDest = null;
let outDevices = [];
let outDeviceIdx = -1;

function updateRouting() {
  if (!ctx) return;
  seatGain.disconnect();
  pedalGain.disconnect();
  const sVol = (muteMaster || muteSeat) ? 0 : document.getElementById('seatVol').value / 100;
  const pVol = (muteMaster || mutePedal) ? 0 : document.getElementById('pedalVol').value / 100;
  seatGain.gain.setTargetAtTime(sVol, ctx.currentTime, 0.02);
  pedalGain.gain.setTargetAtTime(pVol, ctx.currentTime, 0.02);
  seatGain.connect(merger, 0, swapped ? 1 : 0);
  pedalGain.connect(merger, 0, swapped ? 0 : 1);
}

function routeNode(node, target, spread) {
  if (target === 'seat') {
    node.connect(seatGain);
  } else if (target === 'pedal') {
    node.connect(pedalGain);
  } else {
    const sG = ctx.createGain();
    const pG = ctx.createGain();
    sG.gain.value = spread ? spread.seat : 1;
    pG.gain.value = spread ? spread.pedal : 1;
    node.connect(sG);
    node.connect(pG);
    sG.connect(seatGain);
    pG.connect(pedalGain);
  }
}

async function ensureAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    merger = ctx.createChannelMerger(2);
    seatGain = ctx.createGain();
    pedalGain = ctx.createGain();
    merger.connect(ctx.destination);
    if (typeof initContinuousAudio === 'function') initContinuousAudio();
  }
  if (ctx.state === 'suspended') await ctx.resume();
  isRunning = true;
  const pBtn = document.getElementById('powerBtn');
  pBtn.textContent = 'AUDIO ON';
  pBtn.classList.add('active');
  updateRouting();
}

document.getElementById('powerBtn').onclick = ensureAudio;
document.getElementById('muteMasterBtn').onclick = function() {
  muteMaster = !muteMaster; this.classList.toggle('muted', muteMaster); updateRouting();
};
document.getElementById('muteSeatBtn').onclick = function() {
  muteSeat = !muteSeat; this.classList.toggle('muted', muteSeat); updateRouting();
};
document.getElementById('mutePedalBtn').onclick = function() {
  mutePedal = !mutePedal; this.classList.toggle('muted', mutePedal); updateRouting();
};
document.getElementById('seatVol').oninput = function() {
  document.getElementById('seatVolVal').textContent = this.value + '%'; updateRouting();
};
document.getElementById('pedalVol').oninput = function() {
  document.getElementById('pedalVolVal').textContent = this.value + '%'; updateRouting();
};
document.getElementById('swapBtn').onclick = function() {
  swapped = !swapped;
  this.textContent = swapped ? 'CHANNELS: L = PEDALS | R = SEAT' : 'CHANNELS: L = SEAT | R = PEDALS';
  updateRouting();
};
document.getElementById('outDeviceBtn').onclick = async function() {
  await ensureAudio();
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const devs = await navigator.mediaDevices.enumerateDevices();
  outDevices = devs.filter(d => d.kind === 'audiooutput');
  if (!outDevices.length) return;
  outDeviceIdx = (outDeviceIdx + 1) % outDevices.length;
  const chosen = outDevices[outDeviceIdx];
  if (!audioEl) {
    mediaDest = ctx.createMediaStreamDestination();
    merger.disconnect();
    merger.connect(mediaDest);
    audioEl = new Audio();
    audioEl.srcObject = mediaDest.stream;
    audioEl.play();
  }
  if (audioEl.setSinkId) await audioEl.setSinkId(chosen.deviceId);
  this.textContent = 'OUT: ' + (chosen.label || 'DEVICE ' + (outDeviceIdx + 1)).slice(0, 18);
};

document.querySelectorAll('.tab').forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
  };
});
