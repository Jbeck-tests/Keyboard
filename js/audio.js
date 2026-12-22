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
/** A crowd: a swell of voices and hundreds of claps. */
function crowd(dur, vol, shout) { noise(900, 1300, dur, vol * .7, 0, 'bandpass', out, .6, dur * .2); if (shout) { noise(1700, 2300, dur * .8, vol * .4, 0, 'bandpass', out, 1.2, dur * .15); noise(500, 600, dur, vol * .5, 0, 'bandpass', out, .8, dur * .2); } for (let i = 0; i < 34; i++) { const d = Math.random() * dur * .85; noise(1500 + Math.random() * 1600, 1100, .035, vol * (.25 + Math.random() * .5), d, 'bandpass', out, 1.4); } }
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
  // sports
  racket: () => { tone('sine', 420, 190, .09, .5); noise(1500, 500, .05, .35, 0, 'bandpass'); }, smash: () => { tone('sine', 520, 170, .13, .6); noise(2600, 500, .08, .5, 0, 'bandpass'); }, bounce: () => { tone('sine', 230, 110, .07, .3); noise(900, 300, .03, .12); }, net: () => noise(700, 200, .2, .25, 0, 'bandpass'),
  swish: () => noise(500, 2400, .2, .22, 0, 'bandpass', out, 1.5, .07), swishbig: () => noise(350, 3200, .26, .4, 0, 'bandpass', out, 1.5, .09),
  roll: () => { noise(190, 260, 2.3, .5, 0, 'lowpass', out, 3, .1); noise(90, 130, 2.3, .5, 0, 'lowpass', out, 4, .1); }, pins: () => { for (let i = 0; i < 16; i++) { const d = i < 5 ? i * .012 : Math.random() ** 1.6 * .8, f = 700 + Math.random() * 900; tone('triangle', f, f * .7, .05 + Math.random() * .05, .3 * (1 - d), d); noise(2600, 900, .04, .35 * (1 - d), d, 'bandpass'); } noise(500, 120, .3, .5); }, pin: () => { tone('triangle', 950, 640, .07, .25); noise(2400, 900, .04, .2, 0, 'bandpass'); }, gutter: () => { noise(260, 90, .7, .5); tone('sine', 90, 45, .3, .4); }, machine: () => { noise(240, 300, 1.4, .16, 0, 'bandpass', out, 2, .2); tone('sawtooth', 62, 70, 1.3, .035); },
  drive: () => { noise(5200, 1400, .06, .5, 0, 'bandpass'); tone('sine', 1500, 500, .06, .4); noise(400, 2400, .25, .18, 0, 'bandpass'); }, iron: () => { noise(3000, 700, .06, .45, 0, 'bandpass'); tone('sine', 900, 260, .06, .3); noise(500, 150, .12, .3); }, putt: () => { tone('sine', 1250, 900, .04, .3); noise(2200, 1500, .02, .15); }, cup: () => { [0, .07, .13, .17].forEach((d, i) => tone('triangle', 620 - i * 40, 420, .06, .3 - i * .05, d)); }, splash: () => { noise(700, 2600, .5, .45, 0, 'bandpass', out, .8, .02); noise(300, 100, .4, .4); }, sand: () => noise(3500, 1200, .25, .35, 0, 'bandpass'),
  bat: () => { tone('triangle', 1250, 520, .07, .6); noise(3200, 900, .05, .55, 0, 'bandpass'); tone('sine', 280, 120, .1, .4); }, tip: () => { tone('triangle', 1700, 1100, .04, .3); noise(4000, 2000, .03, .2, 0, 'bandpass'); }, mitt: () => { noise(1100, 200, .09, .55); tone('sine', 170, 80, .08, .4); },
  punch: () => { noise(900, 130, .11, .7); tone('sine', 150, 48, .15, .7); }, bigpunch: () => { noise(1500, 90, .2, .9); tone('sine', 190, 34, .3, .9); tone('square', 90, 40, .12, .15); }, block: () => { noise(600, 220, .08, .4); tone('sine', 210, 120, .07, .25); }, bell: () => [0, .24, .48].forEach(d => [620, 1240, 1866, 2710].forEach((f, i) => tone('sine', f, f * .995, 1.1 - i * .2, .2 / (i + 1), d))), fall: () => { noise(240, 40, .5, .9); tone('sine', 80, 26, .5, .8); }, beat: () => { tone('sine', 62, 38, .13, .7); tone('sine', 55, 34, .13, .5, .2); },
  clang: () => { tone('triangle', 2300, 2150, .22, .22); tone('square', 1460, 1390, .12, .07); tone('sine', 3350, 3300, .3, .1); noise(5200, 2600, .05, .4, 0, 'bandpass'); }, whack: () => { noise(1300, 260, .1, .6, 0, 'bandpass'); tone('sine', 210, 85, .12, .55); }, slice: () => { noise(5200, 1500, .16, .5, 0, 'bandpass'); noise(900, 250, .16, .5, .05); tone('sine', 380, 140, .1, .3, .05); },
  draw: () => { for (let i = 0; i < 7; i++) noise(420 + i * 60, 360, .05, .16, i * .09, 'bandpass'); }, bow: () => { tone('triangle', 260, 120, .22, .45); tone('sine', 520, 240, .1, .2); noise(900, 3600, .22, .28, .02, 'bandpass', out, 1.5, .03); }, thunk: () => { tone('sine', 190, 70, .13, .8); noise(1500, 260, .07, .55); tone('triangle', 640, 520, .16, .07, .02); },
  dribble: () => { tone('sine', 150, 62, .12, .6); noise(420, 120, .06, .3); }, rim: () => { tone('triangle', 520, 505, .32, .22); tone('triangle', 865, 850, .22, .1); noise(1800, 700, .04, .3, 0, 'bandpass'); }, glass: () => { tone('sine', 240, 150, .12, .5); tone('triangle', 690, 640, .1, .12); noise(1100, 400, .05, .3); }, net2: () => { noise(2600, 1200, .16, .35, 0, 'bandpass'); }, tick2: () => tone('sine', 1500, 1150, .03, .2), buzzer: () => { tone('sawtooth', 196, 194, .8, .16); tone('square', 98, 97, .8, .1); }, nothing: () => { noise(3200, 1400, .22, .55, 0, 'bandpass', out, .9, .04); noise(1200, 700, .12, .2, .07, 'bandpass'); },
  paddle: () => { tone('triangle', 1250, 900, .035, .5); noise(2600, 1200, .02, .35, 0, 'bandpass'); }, table: () => { tone('sine', 980, 760, .03, .45); noise(1900, 1200, .015, .2, 0, 'bandpass'); }, disc: () => noise(420, 1500, .5, .3, 0, 'bandpass', out, 2, .1), chains: () => { for (let i = 0; i < 14; i++) { const f = 2300 + Math.random() * 2600; tone('triangle', f, f * .97, .07 + Math.random() * .1, .1, Math.random() ** 1.4 * .5); } noise(5200, 3000, .35, .22, 0, 'bandpass'); }, leaves: () => { noise(2600, 1500, .35, .35, 0, 'bandpass', out, .7, .03); noise(700, 250, .1, .4); },
  rumble: () => { noise(120, 45, 1.6, soft ? .35 : .6, 0, 'lowpass', out, 2, .3); tone('sine', 48, 30, 1.5, soft ? .25 : .45, 0, out, .2); }, alarm: () => { for (const d of [0, .32]) { tone('square', 620, 620, .14, .06, d); tone('square', 470, 470, .14, .06, d + .15); } }, heart: () => { tone('sine', 62, 40, .13, .55); tone('sine', 55, 36, .15, .45, .2); },
  lock: () => tone('square', 1250, 1250, .06, .07), laser: () => { tone('sawtooth', 950, 70, .75, .2); noise(3500, 300, .7, .3, 0, 'bandpass'); }, crack: () => { noise(6500, 1800, .09, .5, 0, 'highpass'); for (let i = 0; i < 4; i++) tone('triangle', 2600 + i * 420, 1700, .07, .1, .03 + i * .04); }, sizzle: () => noise(5200, 2600, .8, .22, 0, 'highpass'),
  whistle: () => { tone('square', 2100, 2160, .35, .05); tone('sine', 2100, 2160, .35, .1); }, clap: () => crowd(1.6, .16), cheer: () => crowd(2.8, .34, true), aww: () => { for (let i = 0; i < 5; i++) tone('triangle', 330 + i * 22, 190 + i * 12, 1.1, .035, i * .02, out, .15); noise(700, 350, 1.1, .12, 0, 'bandpass', out, 1, .15); }, gasp: () => noise(900, 2000, .5, .12, 0, 'bandpass', out, 1, .2),
  roar: () => soft ? roar(1.7, .9, .2) : roar(1), bigroar: () => soft ? roar(1.4, 1.1, .22) : roar(0.7, 2, 0.6), screech: () => roar(3.4, 1, 0.3), grumble: () => roar(1.5, 0.7, 0.3),
};
export function sfx(name) { if (ac?.state === 'running') SFX[name]?.(); }

// --- music: a small step sequencer -------------------------------------------------------
const SONGS = {
  lobby: { bpm: 104, roots: [48, 53, 45, 55], chord: [0, 4, 7, 12], lead: 'triangle', bass: 'triangle', drums: 'x...o...x.x.o...' },
  space: { bpm: 128, roots: [45, 41, 48, 43], chord: [0, 7, 12, 15], lead: 'sawtooth', bass: 'sawtooth', drums: 'x...o..xx.x.o...', minor: true },
  dino: { bpm: 116, roots: [43, 43, 46, 41], chord: [0, 7, 10, 12], lead: 'square', bass: 'triangle', drums: 'x..xo.x.x..xo.oo' },
  sports: { bpm: 112, roots: [48, 57, 53, 55], chord: [0, 4, 7, 11], lead: 'triangle', bass: 'triangle', drums: 'x..xo..x..x.o...', soft: true },
  alley: { bpm: 122, roots: [46, 43, 48, 41], chord: [0, 4, 7, 9], lead: 'triangle', bass: 'sawtooth', drums: 'x...o..xx...o.x.', soft: true },
  links: { bpm: 84, roots: [50, 55, 47, 57], chord: [0, 4, 7, 11], lead: 'sine', bass: 'sine', drums: '....o.......o...', soft: true },
  ring: { bpm: 100, roots: [40, 40, 43, 38], chord: [0, 3, 7, 10], lead: 'sawtooth', bass: 'sawtooth', drums: 'x..x....o..x.x..o', soft: true },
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
      if (i % 2 === 0 && bar % 8 > 1) tone(s.lead, hz(root + 12 + s.chord[phrase]), hz(root + 12 + s.chord[phrase]), s.soft ? .3 : .16, s.soft ? .045 : .07, d, musicBus);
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
