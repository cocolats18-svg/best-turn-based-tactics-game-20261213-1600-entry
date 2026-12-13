// Generated WebAudio sounds — no audio files, everything is synthesised.
// The context is created lazily on the first user gesture (browser autoplay rules).

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

function tone(freq, dur, { type = 'sine', vol = 0.25, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 1200, q = 0.8, delay = 0, sweep = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, (dur * ctx.sampleRate) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t0);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  unlock() { ensure(); },
  click()   { tone(520, 0.07, { type: 'triangle', vol: 0.12 }); tone(780, 0.09, { type: 'triangle', vol: 0.09, delay: 0.04 }); },
  select()  { tone(660, 0.09, { type: 'triangle', vol: 0.16 }); tone(990, 0.12, { type: 'triangle', vol: 0.12, delay: 0.05 }); },
  cursor()  { tone(440, 0.04, { type: 'triangle', vol: 0.05 }); },
  step()    { noise(0.07, { vol: 0.07, freq: 500, q: 0.6 }); },
  denied()  { tone(160, 0.16, { type: 'square', vol: 0.07, slide: -60 }); },
  sword()   { noise(0.18, { vol: 0.22, freq: 2600, q: 2.2, sweep: -1900 }); tone(190, 0.14, { type: 'triangle', vol: 0.14, slide: -90 }); },
  bow()     { tone(320, 0.16, { type: 'sawtooth', vol: 0.06, slide: 520 }); noise(0.1, { vol: 0.1, freq: 3400, q: 3, delay: 0.03 }); },
  magic()   { tone(880, 0.3, { type: 'sine', vol: 0.16, slide: 660 }); tone(1320, 0.36, { type: 'sine', vol: 0.1, slide: -440, delay: 0.07 }); noise(0.3, { vol: 0.08, freq: 900, sweep: 1600 }); },
  heal()    { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, { type: 'sine', vol: 0.13, delay: i * 0.09 })); },
  hurt()    { tone(140, 0.2, { type: 'triangle', vol: 0.22, slide: -70 }); noise(0.12, { vol: 0.12, freq: 700 }); },
  crit()    { tone(1560, 0.22, { type: 'square', vol: 0.08, slide: -700 }); noise(0.2, { vol: 0.2, freq: 3200, q: 1.6, sweep: -2200 }); },
  death()   { tone(392, 0.5, { type: 'triangle', vol: 0.16, slide: -260 }); noise(0.45, { vol: 0.1, freq: 420, sweep: -260 }); },
  turn()    { tone(392, 0.16, { type: 'triangle', vol: 0.14 }); tone(523, 0.22, { type: 'triangle', vol: 0.14, delay: 0.12 }); },
  enemyTurn() { tone(233, 0.24, { type: 'triangle', vol: 0.15 }); tone(185, 0.32, { type: 'triangle', vol: 0.15, delay: 0.16 }); },
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.42, { type: 'triangle', vol: 0.17, delay: i * 0.15 })); },
  defeat()  { [440, 415, 349, 262].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.15, delay: i * 0.24 })); },
};
