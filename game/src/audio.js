// Lantern League sound: every noise is synthesised live with WebAudio.
// No audio files, no network — a whistle, a boot, a post and a crowd.

let ctx = null;
let crowdGain = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  startCrowdBed();
}

function noiseBuffer(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // soften into a murmur
    data[i] = last * 1.6;
  }
  return buf;
}

function startCrowdBed() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 0.55;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.035;
  src.connect(filter).connect(crowdGain).connect(ctx.destination);
  src.start();
  // Slow swell so the stands breathe even in a quiet spell.
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(crowdGain.gain);
  lfo.start();
}

export function crowdSwell(amount) {
  if (!ctx || !crowdGain) return;
  const t = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(0.035 + amount, t + 0.18);
  crowdGain.gain.exponentialRampToValueAtTime(0.035, t + 2.6);
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function kickSound(power) {
  tone(120 + power * 60, 0.12, 'sine', 0.16 + power * 0.14, 55);
}

export function postSound() {
  tone(1240, 0.5, 'triangle', 0.12, 1180);
  tone(1860, 0.32, 'sine', 0.06, 1790);
}

export function whistleSound(long) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const trill = ctx.createOscillator();
  const trillGain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = 2350;
  trill.frequency.value = 38;
  trillGain.gain.value = 320;
  trill.connect(trillGain).connect(osc.frequency);
  const dur = long ? 0.95 : 0.32;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.055, t + 0.03);
  g.gain.setValueAtTime(0.055, t + dur - 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); trill.start(t);
  osc.stop(t + dur + 0.02); trill.stop(t + dur + 0.02);
}

export function goalSound(homeScored) {
  crowdSwell(homeScored ? 0.22 : 0.1);
  const notes = homeScored ? [523, 659, 784, 1047] : [392, 330, 262];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.34, 'triangle', 0.09), i * 110));
}
