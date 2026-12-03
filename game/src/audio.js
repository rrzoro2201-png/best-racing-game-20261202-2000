// Sound: a WebAudio engine hum whose pitch follows the speed, countdown beeps, a crash thud,
// an overtake chirp and a short finish jingle. Audio starts on the first user interaction so
// autoplay rules never block the game; in screenshot mode it simply never starts.

let ctx = null;
let engineOsc = null;
let engineOsc2 = null;
let engineGain = null;
let engineFilter = null;

/** Create the audio graph on first interaction; safe to call repeatedly. */
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'square';
  engineOsc2.frequency.value = 28;
  const g2 = ctx.createGain();
  g2.gain.value = 0.5;
  engineOsc.connect(engineFilter);
  engineOsc2.connect(g2);
  g2.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();
  engineOsc2.start();
}

/** Engine pitch and loudness from the speed ratio (0..1); silent on the title screen. */
export function setEngine(speedRatio, running) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const freq = 52 + speedRatio * 190;
  engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
  engineOsc2.frequency.setTargetAtTime(freq / 2, t, 0.05);
  engineFilter.frequency.setTargetAtTime(380 + speedRatio * 1500, t, 0.08);
  engineGain.gain.setTargetAtTime(running ? 0.05 + speedRatio * 0.075 : 0, t, 0.09);
}

/** One short beep; `freq` in Hz, `dur` in seconds. */
function beep(freq, dur, gain = 0.16) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

/** Countdown tick (low) and the GO tone (high, longer). */
export function playBeep(go) {
  beep(go ? 880 : 440, go ? 0.5 : 0.18);
}

/** Rising two-note chirp when the player gains a place. */
export function playOvertake() {
  beep(660, 0.09, 0.1);
  setTimeout(() => beep(990, 0.12, 0.1), 80);
}

/** Noise-burst thud for contact with a rival, scaled by impact strength (0..1). */
export function playCrash(strength) {
  if (!ctx) return;
  const dur = 0.16 + strength * 0.12;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.value = 0.12 + strength * 0.2;
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start();
}

/** Four-note finish jingle. */
export function playFinish() {
  [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => beep(freq, 0.22, 0.14), i * 130));
}
