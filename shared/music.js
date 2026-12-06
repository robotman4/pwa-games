// Gentle generative background music, shared by all games. Soft bells over a warm pad, with an echo.
// const music = startMusic(api.audio, { mood: 'calm' });  ...  music.stop();   music.note() = play one melody note now
// Call startMusic only after a user tap (api.audio is null before). Stop it when the level is rebuilt.
const SCALES = {
  calm:   { root: 261.63, steps: [0, 2, 4, 7, 9, 12, 14, 16], tempo: 1.6, pad: [0, 7], vol: .05 },   // C major pentatonic, slow
  happy:  { root: 293.66, steps: [0, 2, 4, 7, 9, 12, 14],     tempo: .55, pad: [0, 4, 7], vol: .045 }, // D, bouncy
  cozy:   { root: 220.0,  steps: [0, 3, 5, 7, 10, 12, 15],    tempo: 1.1, pad: [0, 7], vol: .045 },   // A minor pentatonic, warm
  dreamy: { root: 196.0,  steps: [0, 2, 4, 7, 9, 11, 14, 16], tempo: 2.2, pad: [0, 4, 11], vol: .04 }, // G lydian-ish, floating
};
const hz = (root, semi) => root * Math.pow(2, semi / 12);

export function startMusic(ac, { mood = 'calm', volume = 1 } = {}) {
  if (!ac) return { stop() {}, note() {} };
  const S = SCALES[mood] || SCALES.calm;
  const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
  out.gain.linearRampToValueAtTime(S.vol * volume, ac.currentTime + 3);           // fade in
  // echo: delay with feedback through a lowpass, for a soft spacious feel
  const delay = ac.createDelay(2), fb = ac.createGain(), lp = ac.createBiquadFilter();
  delay.delayTime.value = S.tempo * .75; fb.gain.value = .35; lp.type = 'lowpass'; lp.frequency.value = 1800;
  delay.connect(lp).connect(fb).connect(delay); lp.connect(out);
  // pad: detuned sines, very slow breathing
  const pads = S.pad.map((semi, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.value = hz(S.root / 2, semi); o.detune.value = (i % 2 ? 6 : -6);
    g.gain.value = .25; lfo.frequency.value = .07 + i * .03; lg.gain.value = .12;
    lfo.connect(lg).connect(g.gain); o.connect(g).connect(out); o.start(); lfo.start();
    return [o, lfo];
  });
  let last = 2, stopped = false;
  const bell = (f, t, v = .5) => {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.01;
    const g2 = ac.createGain(); g2.gain.value = .18; o2.connect(g2).connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + 2.4);
    o.connect(g); g.connect(out); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + 2.5); o2.stop(t + 2.5);
  };
  const pick = () => { last = Math.max(0, Math.min(S.steps.length - 1, last + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); return hz(S.root, S.steps[last]); };
  let next = ac.currentTime + .5;
  const timer = setInterval(() => {       // schedule ahead; a gentle random walk melody with rests
    while (!stopped && next < ac.currentTime + 1) {
      if (Math.random() > .25) bell(pick(), next, .35 + Math.random() * .2);
      next += S.tempo * (Math.random() < .2 ? 2 : 1);
    }
  }, 250);
  return {
    /** Play one bell note from the melody now (e.g. when a block lands) — always fits the music. */
    note(v = .6) { bell(pick(), ac.currentTime + .01, v); },
    stop() {
      if (stopped) return; stopped = true; clearInterval(timer);
      out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(0, ac.currentTime, .4);
      setTimeout(() => { pads.forEach(([o, l]) => { o.stop(); l.stop(); }); out.disconnect(); }, 2000);
    },
  };
}
