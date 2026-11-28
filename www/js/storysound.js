// Ripple — sound for the opening story: an original score that follows the scenes, plus babble
// voices for Mira and Nani (syllables shaped by vowel formants, timed to the speech bubbles).
// Everything is synthesized with Web Audio; nothing is loaded from files.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const TYPE = 30; // characters per second, shared by bubbles, mouths and voices

export function createStoryAudio(au, film) {
  const lines = film.lines;
  const ctx = au && au.ctx;
  if (!ctx) return null;
  const out = ctx.createGain(); out.gain.value = 0.95; out.connect(au.master);
  const music = ctx.createGain(); music.gain.value = au.musicOn ? 1 : 0; music.connect(out);
  const voice = ctx.createGain(); voice.gain.value = au.sfxOn ? 1 : 0; voice.connect(out);
  // a soft room: short echo with a darker tail
  const dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), send = ctx.createGain();
  dl.delayTime.value = 0.27; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2400; send.gain.value = 0.4;
  send.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(music);
  const vsend = ctx.createGain(); vsend.gain.value = 0.18; vsend.connect(dl); voice.connect(vsend);

  // ── instruments ─────────────────────────────────────────
  function env(g, when, a, peak, d) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(peak, when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + a + d); }
  function tone(type, f, when, peak, a, d, dest = music, detune = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    env(g, when, a, peak, d); o.connect(g); g.connect(dest); g.connect(send); o.start(when); o.stop(when + a + d + 0.05);
    return o;
  }
  const marimba = (m, w, v = 0.06) => { tone('sine', mtof(m), w, v, 0.005, 0.55); tone('sine', mtof(m) * 4, w, v * 0.35, 0.002, 0.09); };
  const box = (m, w, v = 0.05) => { tone('sine', mtof(m), w, v, 0.004, 1.3); tone('sine', mtof(m) * 3.01, w, v * 0.22, 0.003, 0.4); };
  const pluck = (m, w, v = 0.07) => { const o = tone('triangle', mtof(m), w, v, 0.004, 0.45); return o; };
  const wood = (w, v = 0.03) => tone('sine', 1650, w, v, 0.001, 0.04);
  function pad(ms, w, dur, v = 0.035, att = 0.6) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, w); g.gain.exponentialRampToValueAtTime(v, w + att); g.gain.setValueAtTime(v, w + Math.max(att, dur - 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, w + dur + 0.6);
    f.connect(g); g.connect(music); g.connect(send);
    for (const m of ms) for (const dt of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt;
      o.connect(f); o.start(w); o.stop(w + dur + 0.7);
    }
  }
  function wah(m, w, dur, v = 0.07) { // comic sad trombone
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m), w); o.frequency.linearRampToValueAtTime(mtof(m - 0.6), w + dur);
    f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(400, w); f.frequency.linearRampToValueAtTime(1300, w + 0.1); f.frequency.linearRampToValueAtTime(500, w + dur);
    lfo.frequency.value = 6; lg.gain.value = dur > 0.5 ? 6 : 0; lfo.connect(lg); lg.connect(o.frequency);
    env(g, w, 0.03, v, dur); o.connect(f); f.connect(g); g.connect(music);
    o.start(w); lfo.start(w); o.stop(w + dur + 0.1); lfo.stop(w + dur + 0.1);
  }
  function trem(m, w, dur, v = 0.045) { for (let x = 0; x < dur; x += 0.09) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = mtof(m + (x > dur / 2 ? 1 : 0)); f.type = 'lowpass'; f.frequency.value = 700; env(g, w + x, 0.005, v, 0.07); o.connect(f); f.connect(g); g.connect(music); o.start(w + x); o.stop(w + x + 0.1); } }
  function clap(w, v = 0.08) {
    for (const off of [0, 0.012, 0.026]) {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = au.noise; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1.2;
      env(g, w + off, 0.002, v, 0.06); n.connect(f); f.connect(g); g.connect(music); n.start(w + off, Math.random()); n.stop(w + off + 0.1);
    }
  }
  function cricket(w) { // two quick high chirps
    for (let k = 0; k < 3; k++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 4300 + Math.random() * 300; env(g, w + k * 0.055, 0.004, 0.012, 0.03); o.connect(g); g.connect(music); o.start(w + k * 0.055); o.stop(w + k * 0.055 + 0.05); }
  }
  function shimmer(w, base = 84, n = 9, span = 0.9, v = 0.03) { for (let i = 0; i < n; i++) box(base + [0, 4, 7, 11, 12, 16, 19, 23, 24][i % 9], w + i * span / n, v); }

  // ── the score comes from the film ──────────────────────────
  const EV = [];
  const at = (t, fn) => EV.push({ t, fn });
  film.score(at, { marimba, box, pluck, wood, pad, wah, trem, clap, shimmer, cricket });

  // ── voices ───────────────────────────────────────────────
  const VOICE = {
    mira: { base: 410, rate: 1, wave: 'sawtooth', formant: 1.12, vib: 0, bright: 1 },
    nani: { base: 235, rate: 0.85, wave: 'sawtooth', formant: 0.9, vib: 5, bright: 0.7 },
    tiku: { base: 150, rate: 1, wave: 'square', formant: 0.72, vib: 14, bright: 0.45 },
  };
  const VOW = { a: [800, 1250], e: [480, 1900], i: [330, 2300], o: [520, 900], u: [380, 800], y: [350, 2100] };
  function speak(L, w) {
    const v = VOICE[L.who];
    const sylls = L.text.toLowerCase().match(/[^aeiouy\s,.!?…']*[aeiouy]+[^aeiouy\s,.!?…']*[,.!?…]?/g) || ['a'];
    const total = L.text.length / TYPE, step = total / sylls.length;
    const moodPitch = { angry: 0.94, hurry: 1.04, joy: 1.1, calm: 1 }[L.mood] || 1;
    const moodVol = { angry: 1.25, hurry: 1.1, joy: 1.15, calm: 0.9 }[L.mood] || 1;
    sylls.forEach((s, i) => {
      const w0 = w + i * step, d = Math.min(0.16, step * 0.82) * (s.length > 3 ? 1.1 : 1);
      const vow = (s.match(/[aeiouy]/) || ['a'])[0], [f1, f2] = VOW[vow];
      let pitch = v.base * moodPitch * (1 + 0.1 * Math.sin(i * 1.7 + v.base) + (L.mood === 'joy' ? i * 0.015 : 0));
      const last = i === sylls.length - 1, end = s.slice(-1);
      if (end === '!' || L.mood === 'angry' && last) pitch *= 1.18;
      if (end === '.' && last) pitch *= 0.86;
      if (L.mood === 'angry') pitch *= 1 + (Math.random() - 0.5) * 0.08;
      const o = ctx.createOscillator(); o.type = v.wave;
      o.frequency.setValueAtTime(pitch * 1.06, w0); o.frequency.exponentialRampToValueAtTime(pitch, w0 + d * 0.4);
      if (last) o.frequency.exponentialRampToValueAtTime(pitch * (end === '.' ? 0.9 : 1.05), w0 + d);
      if (v.vib) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = v.vib; lg.gain.value = 4; lfo.connect(lg); lg.connect(o.frequency); lfo.start(w0); lfo.stop(w0 + d + 0.05); }
      const g = ctx.createGain(); env(g, w0, 0.012, 0.22 * moodVol, d);
      for (const [ff, q, gain] of [[f1 * v.formant, 7, 1], [f2 * v.formant, 9, 0.6 * v.bright]]) {
        const bp = ctx.createBiquadFilter(), bg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; bg.gain.value = gain * 2.6;
        o.connect(bp); bp.connect(bg); bg.connect(g);
      }
      g.connect(voice); o.start(w0); o.stop(w0 + d + 0.06);
      // consonant at the start of the syllable
      const c0 = s[0];
      if (/[bdgkpt]/.test(c0) || /[sfhzc]/.test(c0)) {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
        n.buffer = au.noise; f.type = /[sfhzc]/.test(c0) ? 'highpass' : 'bandpass'; f.frequency.value = /[sfhzc]/.test(c0) ? 4200 : 2600;
        env(ng, w0 - 0.01, 0.003, /[sfhzc]/.test(c0) ? 0.05 : 0.08, /[sfhzc]/.test(c0) ? 0.05 : 0.015);
        n.connect(f); f.connect(ng); ng.connect(voice); n.start(w0 - 0.01, Math.random()); n.stop(w0 + 0.08);
      }
    });
  }
  for (const L of lines) at(L.t0 + 0.05, (w) => speak(L, w));
  EV.sort((a, b) => a.t - b.t);

  let idx = 0, lastT = -1;
  return {
    update(t) {
      if (t < lastT - 0.05 || lastT < 0) { idx = 0; while (idx < EV.length && EV[idx].t < t - 0.05) idx++; }
      lastT = t;
      while (idx < EV.length && EV[idx].t < t + 0.25) { const e = EV[idx++]; e.fn(ctx.currentTime + Math.max(0, e.t - t)); }
    },
    stop() {
      const n = ctx.currentTime; out.gain.setTargetAtTime(0.0001, n, 0.25);
      setTimeout(() => { try { out.disconnect(); } catch {} }, 1500);
    },
  };
}
