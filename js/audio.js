// Every sound is synthesised, so there are no audio files to load.
let ac, out, musicBus, noiseBuf;
export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.7; out.connect(comp);
    musicBus = ac.createGain(); musicBus.gain.value = 0.32; musicBus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ac.resume();
}
function env(t, peak, attack, dur, dest = out) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(dest); return g;
}
function tone(type, f0, f1, dur, vol = 0.2, delay = 0, dest = out, attack = 0.005) {
  const t = ac.currentTime + delay, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  o.connect(env(t, vol, attack, dur, dest)); o.start(t); o.stop(t + dur + 0.02);
}
function noise(f0, f1, dur, vol = 0.3, delay = 0, type = 'lowpass', dest = out, q = 1, attack = 0.005) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f); f.connect(env(t, vol, attack, dur, dest)); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
function roar(pitch = 1, dur = 1.5, vol = 0.5) {
  const t = ac.currentTime, o = ac.createOscillator(), o2 = ac.createOscillator(), wob = ac.createOscillator(), wg = ac.createGain(), f = ac.createBiquadFilter(), sh = ac.createWaveShaper();
  sh.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 5));
  o.type = o2.type = 'sawtooth'; wob.frequency.value = 27; wg.gain.value = 22 * pitch; wob.connect(wg); wg.connect(o.frequency); wg.connect(o2.frequency);
  for (const [x, k] of [[o, 1], [o2, 1.51]]) {
    x.frequency.setValueAtTime(70 * pitch * k, t); x.frequency.exponentialRampToValueAtTime(150 * pitch * k, t + dur * 0.25); x.frequency.exponentialRampToValueAtTime(45 * pitch * k, t + dur); x.connect(sh);
  }
  f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1800 * pitch, t + dur * 0.25); f.frequency.exponentialRampToValueAtTime(200, t + dur);
  sh.connect(f); f.connect(env(t, vol, 0.08, dur)); for (const x of [o, o2, wob]) { x.start(t); x.stop(t + dur + 0.05); }
  noise(500, 1600 * pitch, dur * 0.8, vol * 0.5, 0, 'bandpass', out, 1, 0.1);
}
let soft = false;
/** Gentle mode: quieter, higher roars and smaller booms for the youngest players. */
export function gentleSounds(on) { soft = on; }
const SFX = {
  pew: () => tone('square', 1100, 180, 0.16, 0.09),
  toss: () => noise(500, 1800, 0.18, 0.14, 0, 'bandpass'),
  tick: () => tone('triangle', 900, 700, 0.06, 0.2),
  pop: () => tone('sine', 400, 1000, 0.09, 0.3),
  star: () => { tone('triangle', 880, 880, 0.12, 0.2); tone('triangle', 1318, 1318, 0.25, 0.2, 0.08); },
  ring: () => [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.3, 0.17, i * 0.06)),
  hit: () => { noise(2500, 300, 0.15, 0.25); tone('square', 220, 90, 0.12, 0.1); },
  boom: () => { noise(1800, 60, 0.8, 0.6); tone('sine', 140, 30, 0.6, 0.5); },
  bigboom: () => { for (let i = 0; i < (soft ? 2 : 5); i++) { noise(2400, 50, 1.2, 0.5, i * 0.22); tone('sine', 160, 25, 0.9, 0.4, i * 0.22); } },
  thud: () => { noise(400, 60, 0.3, 0.5); tone('sine', 110, 35, 0.3, 0.5); },
  step: () => tone('sine', 75, 32, 0.16, 0.35),
  whoosh: () => noise(300, 2600, 0.5, 0.3, 0, 'bandpass', out, 1, 0.12),
  splat: () => { noise(900, 200, 0.16, 0.4); tone('sine', 500, 120, 0.14, 0.25); },
  shield: () => { tone('sine', 300, 900, 0.35, 0.25); tone('triangle', 450, 1350, 0.35, 0.12); },
  power: () => { tone('sawtooth', 90, 700, 1.1, 0.16); tone('square', 45, 350, 1.1, 0.08); },
  count: () => tone('square', 440, 440, 0.18, 0.13),
  go: () => { tone('square', 880, 880, 0.5, 0.14); tone('square', 1320, 1320, 0.5, 0.07); },
  oops: () => { tone('triangle', 330, 240, 0.2, 0.25); tone('triangle', 240, 150, 0.35, 0.25, 0.16); },
  wobble: () => { tone('sine', 260, 380, 0.12, 0.3); tone('sine', 380, 260, 0.12, 0.3, 0.12); },
  chirp: () => { tone('sine', 900, 1600, 0.1, 0.2); tone('sine', 1300, 2100, 0.12, 0.2, 0.11); },
  zapbig: () => { for (let i = 0; i < 6; i++) tone('sawtooth', 1500 - i * 150, 90, 0.12, 0.13, i * 0.05); noise(4000, 400, 0.4, 0.3); },
  win: () => [523, 523, 523, 698, 880, 784, 1046].forEach((f, i) => { const at = [0, .13, .26, .4, .56, .72, .88][i]; tone('square', f, f, i === 6 ? 0.9 : 0.16, 0.11, at); tone('triangle', f / 2, f / 2, i === 6 ? 0.9 : 0.16, 0.2, at); }),
  roar: () => soft ? roar(1.7, .9, .2) : roar(1), bigroar: () => soft ? roar(1.4, 1.1, .22) : roar(0.7, 2, 0.6), screech: () => roar(3.4, 1, 0.3), grumble: () => roar(1.5, 0.7, 0.3),
};
export function sfx(name) { if (ac?.state === 'running') SFX[name]?.(); }

// --- music: a small step sequencer -------------------------------------------------------
const SONGS = {
  lobby: { bpm: 104, roots: [48, 53, 45, 55], chord: [0, 4, 7, 12], lead: 'triangle', bass: 'triangle', drums: 'x...o...x.x.o...' },
  space: { bpm: 128, roots: [45, 41, 48, 43], chord: [0, 7, 12, 15], lead: 'sawtooth', bass: 'sawtooth', drums: 'x...o..xx.x.o...', minor: true },
  dino: { bpm: 116, roots: [43, 43, 46, 41], chord: [0, 7, 10, 12], lead: 'square', bass: 'triangle', drums: 'x..xo.x.x..xo.oo' },
  battle: { bpm: 140, roots: [45, 48, 41, 43], chord: [0, 3, 7, 12], lead: 'square', bass: 'sawtooth', drums: 'x.x.o.x.x.xxo.x.' },
};
let song, step = 0, nextAt = 0, ticker;
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function music(name) {
  song = SONGS[name]; step = 0; nextAt = 0; clearInterval(ticker);
  if (!song || !ac) return;
  ticker = setInterval(() => {
    if (ac.state !== 'running') return;
    if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
    while (nextAt < ac.currentTime + 0.15) {
      const d = nextAt - ac.currentTime, s = song, i = step % 16, bar = Math.floor(step / 16), root = s.roots[bar % 4];
      if (s.drums[i] === 'x') tone('sine', 130, 40, 0.16, 0.6, d, musicBus);
      if (s.drums[i] === 'o') noise(2600, 900, 0.12, 0.3, d, 'bandpass', musicBus);
      if (i % 2 === 0) noise(8000, 8000, 0.03, 0.1, d, 'highpass', musicBus);
      if (i % 4 !== 1) tone(s.bass, hz(root - 12), hz(root - 12), 0.13, 0.22, d, musicBus);
      const phrase = [0, 2, 1, 3, 2, 1, 3, 0][(i / 2 + bar * 3) % 8 | 0];
      if (i % 2 === 0 && bar % 8 > 1) tone(s.lead, hz(root + 12 + s.chord[phrase]), hz(root + 12 + s.chord[phrase]), 0.16, 0.07, d, musicBus);
      nextAt += 60 / s.bpm / 4; step++;
    }
  }, 50);
}

// --- narrator ------------------------------------------------------------------------------
let voice;
function pickVoice() {
  const v = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
  voice = v.find(v => /natural|google us|samantha|aria|jenny/i.test(v.name)) || v[0];
}
if (globalThis.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
export function say(text) {
  if (!globalThis.speechSynthesis || !ac) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice;
  u.rate = 1.02; u.pitch = 1.15;
  const duck = v => musicBus.gain.setTargetAtTime(v, ac.currentTime, 0.1);
  u.onstart = () => duck(0.13); u.onend = u.onerror = () => duck(0.32);
  speechSynthesis.speak(u);
}
