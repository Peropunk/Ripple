// Ripple — all sound is synthesized with Web Audio (no audio files to ship).
const PENTA = [0, 2, 4, 7, 9];
const ROOTS = [57, 53, 60, 55]; // A, F, C, G — slow drifting chords

export class Audio {
  constructor() { this.ctx = null; this.sfxOn = true; this.musicOn = true; this.started = false; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = this.sfxOn ? 1 : 0; this.sfx.connect(this.master);
      this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
      // soft echo for the music
      this.delay = c.createDelay(2); this.delay.delayTime.value = 0.62;
      this.fb = c.createGain(); this.fb.gain.value = 0.38;
      this.dlp = c.createBiquadFilter(); this.dlp.type = 'lowpass'; this.dlp.frequency.value = 1800;
      this.delay.connect(this.dlp); this.dlp.connect(this.fb); this.fb.connect(this.delay); this.dlp.connect(this.music);
      this.noise = this.makeNoise();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.started) { this.started = true; this.startMusic(); }
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  setSfx(on) { this.sfxOn = on; if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05); }
  setMusic(on) { this.musicOn = on; if (this.music) this.music.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.6); }

  makeNoise() {
    const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown-ish
    return b;
  }

  // Water drop: falling sine "plip" + bubble + a puff of filtered noise.
  drop(pan = 0, strength = 1) {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const out = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (out.pan) out.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    out.connect(this.sfx);
    const f0 = 620 + Math.random() * 260;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0 * 1.9, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * strength, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.26);
    const o2 = c.createOscillator(), g2 = c.createGain();
    o2.type = 'sine'; o2.frequency.setValueAtTime(f0 * 0.9, t + 0.05); o2.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + 0.16);
    g2.gain.setValueAtTime(0.0001, t + 0.05); g2.gain.exponentialRampToValueAtTime(0.1 * strength, t + 0.07); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o2.connect(g2); g2.connect(out); o2.start(t + 0.05); o2.stop(t + 0.22);
    const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = this.noise; nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8;
    ng.gain.setValueAtTime(0.18 * strength, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    n.connect(nf); nf.connect(ng); ng.connect(out); n.start(t, Math.random()); n.stop(t + 0.4);
  }

  // bow release: a plucked string and a whoosh
  twang() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.18);
    g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.25);
    const n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.5); f.Q.value = 1.2;
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.25, t + 0.08); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    n.connect(f); f.connect(ng); ng.connect(this.sfx); n.start(t, Math.random()); n.stop(t + 0.6);
  }

  thunk() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.06);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.12);
  }

  // ── land sounds ──
  _tone(type, f0, f1, dur, vol, when = 0) {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  _hiss(freq, dur, vol, q = 1) {
    const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t, Math.random()); n.stop(t + dur + 0.05);
  }
  toss() { if (this.ctx && this.sfxOn) { this._hiss(2200, 0.16, 0.16, 1.5); this._tone('sine', 520, 900, 0.08, 0.06); } }
  poof() { if (this.ctx && this.sfxOn) { this._hiss(700, 0.35, 0.3, 0.7); this._tone('triangle', 420, 140, 0.22, 0.12); } }
  ouch() { if (this.ctx && this.sfxOn) { this._tone('square', 330, 160, 0.18, 0.09); this._tone('sine', 220, 90, 0.3, 0.2); } }
  spit() { if (this.ctx && this.sfxOn) { this._tone('sine', 300, 700, 0.07, 0.1); this._hiss(1600, 0.08, 0.08, 2); } }
  roar() { if (this.ctx && this.sfxOn) { this._tone('sawtooth', 110, 55, 0.6, 0.08); this._hiss(300, 0.6, 0.25, 0.6); } }
  chime() { if (this.ctx && this.sfxOn) [76, 79, 84].forEach((m, i) => this.bell(mtof(m), i * 0.08, 0.12, null, 1.4)); }

  // koi diving: a soft low bloop
  dive() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.32);
  }

  bump(v = 100) {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime, a = Math.min(1, v / 300) * 0.35;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.2);
  }

  bell(freq, when = 0, vol = 0.2, dest = null, dur = 1.6) {
    const c = this.ctx, t = c.currentTime + when;
    const g = c.createGain(); g.connect(dest || this.sfx);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [mul, v] of [[1, 1], [2.01, 0.35], [3.98, 0.12]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.value = freq * mul; og.gain.value = v;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
  }

  fly(i = 0) { if (this.ctx && this.sfxOn) { this.bell(mtof(84 + PENTA[i % 5]), 0, 0.12, null, 0.9); this.bell(mtof(91 + PENTA[(i + 2) % 5]), 0.07, 0.06, null, 0.8); } }

  star(i) { if (this.ctx && this.sfxOn) this.bell(mtof([72, 76, 79, 84][i] || 84), 0, 0.2, null, 1.8); }

  win() {
    if (!this.ctx || !this.sfxOn) return;
    [69, 72, 76, 81].forEach((m, i) => this.bell(mtof(m), i * 0.09, 0.13, null, 2.2));
  }

  fail() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(160, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t); n.stop(t + 1.3);
    [64, 60, 57].forEach((m, i) => this.bell(mtof(m), 0.1 + i * 0.16, 0.08, null, 1.2));
  }

  click() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.1);
  }

  // ── Generative soundtracks ──────────────────────────────────
  // Each track is a recipe: chord roots, a scale, tempo, an instrument and an ambience bed.
  startMusic() {
    const c = this.ctx;
    this.setMusic(this.musicOn);
    // water bed (brown noise, slow swell)
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 420;
    this.waterGain = c.createGain(); this.waterGain.gain.value = 0;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 160;
    lfo.connect(lg); lg.connect(nf.frequency); lfo.start();
    n.connect(nf); nf.connect(this.waterGain); this.waterGain.connect(this.music); n.start();
    // rain bed (bright hiss)
    const rn = c.createBufferSource(); rn.buffer = this.makeWhite(); rn.loop = true;
    const rf = c.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 3200; rf.Q.value = 0.5;
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0;
    rn.connect(rf); rf.connect(this.rainGain); this.rainGain.connect(this.music); rn.start();
    // pad voices
    this.pad = [0, 1, 2].map(() => {
      const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o2.type = 'sine'; o2.detune.value = 7;
      f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.music); o.start(); o2.start();
      return { o, o2, g };
    });
    this.chord = 0; this.beat = 0;
    this.nextT = c.currentTime + 0.5;
    this.applyTrack();
    this.timer = setInterval(() => this.schedule(), 150);
  }

  setTrack(id) {
    this.trackId = TRACKS[id] ? id : 'pond';
    if (this.ctx && this.started) this.applyTrack();
  }

  applyTrack() {
    const T = TRACKS[this.trackId || 'pond'], t = this.ctx.currentTime;
    this.track = T; this.chord = 0; this.beat = 0;
    this.waterGain.gain.setTargetAtTime(T.water, t, 1.2);
    this.rainGain.gain.setTargetAtTime(T.rain, t, 1.2);
    this.delay.delayTime.setTargetAtTime(T.echo, t, 0.3);
    for (const v of this.pad) v.g.gain.setTargetAtTime(0, t, 0.4);
  }

  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.track) return;
    const T = this.track;
    while (this.nextT < c.currentTime + 0.6) {
      const t = this.nextT, root = T.roots[this.chord];
      if (this.beat % T.chordBeats === 0) {
        [0, 7, T.third].forEach((iv, i) => {
          const v = this.pad[i], f = mtof(root - 12 + iv);
          v.o.frequency.setTargetAtTime(f, t, 0.8); v.o2.frequency.setTargetAtTime(f, t, 0.8);
          v.g.gain.setTargetAtTime(T.pad * (1 - i * 0.22), t, 1.5);
        });
      }
      const pat = T.pattern ? T.pattern[this.beat % T.pattern.length] : null;
      const play = pat !== null && pat !== undefined ? pat >= 0 : Math.random() < (this.beat % 4 === 0 ? T.density[0] : T.density[1]);
      if (play) {
        const deg = pat !== null && pat !== undefined ? T.scale[pat % T.scale.length] + 12 * Math.floor(pat / T.scale.length)
                                                     : T.scale[(Math.random() * T.scale.length) | 0];
        const oct = T.octaves[(Math.random() * T.octaves.length) | 0];
        this.voice(T.voice, mtof(root + oct + deg), t, T.vol);
      }
      if (T.crickets && Math.random() < 0.05) this.cricket(t);
      if (T.rain && Math.random() < 0.18) this.drip(t);
      this.beat++;
      if (this.beat % (T.chordBeats * 2) === 0) this.chord = (this.chord + 1) % T.roots.length;
      this.nextT += T.step;
    }
  }

  voice(kind, f, t, vol) {
    const c = this.ctx, g = c.createGain(); g.connect(this.music); g.connect(this.delay);
    const tone = (type, freq, gain, dur, start = t) => {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = freq;
      og.gain.setValueAtTime(0.0001, start); og.gain.exponentialRampToValueAtTime(gain, start + 0.012); og.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(og); og.connect(g); o.start(start); o.stop(start + dur + 0.05);
    };
    g.gain.value = vol;
    if (kind === 'marimba') { tone('sine', f, 1, 0.9); tone('sine', f * 4, 0.35, 0.12); tone('sine', f * 10, 0.08, 0.04); }
    else if (kind === 'musicbox') { tone('sine', f, 1, 1.6); tone('sine', f * 3.01, 0.22, 0.5); tone('triangle', f * 5.4, 0.06, 0.25); }
    else if (kind === 'piano') {
      const o = c.createOscillator(), lp = c.createBiquadFilter(), og = c.createGain();
      o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 1.5);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(1, t + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      o.connect(lp); lp.connect(og); og.connect(g); o.start(t); o.stop(t + 2.7);
      tone('sine', f * 2, 0.2, 1.2);
    } else { tone('sine', f, 1, 2.4); tone('triangle', f * 2, 0.15, 2.4); }
  }

  cricket(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 4300 + Math.random() * 400;
    g.gain.value = 0; o.connect(g); g.connect(this.music);
    for (let k = 0; k < 3; k++) { const s = t + k * 0.06; g.gain.setValueAtTime(0.012, s); g.gain.setValueAtTime(0, s + 0.03); }
    o.start(t); o.stop(t + 0.25);
  }

  drip(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = 1400 + Math.random() * 1400;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.1);
  }

  makeWhite() {
    const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // ── cannons ────────────────────────────────────────────────
  cannon(mortar) {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(mortar ? 0.6 : 0.8, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t, Math.random()); n.stop(t + 0.55);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
    og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(og); og.connect(this.sfx); o.start(t); o.stop(t + 0.4);
    if (mortar) { // falling whistle
      const w = c.createOscillator(), wg = c.createGain();
      w.type = 'sine'; w.frequency.setValueAtTime(1500, t + 0.25); w.frequency.exponentialRampToValueAtTime(500, t + 1.45);
      wg.gain.setValueAtTime(0.0001, t + 0.25); wg.gain.exponentialRampToValueAtTime(0.05, t + 0.5); wg.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
      w.connect(wg); wg.connect(this.sfx); w.start(t + 0.25); w.stop(t + 1.5);
    }
  }

  boom() {
    if (!this.ctx || !this.sfxOn) return;
    const c = this.ctx, t = c.currentTime;
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t, Math.random()); n.stop(t + 1.05);
    this.drop(0, 1.3);
  }

}

// Soundtracks. roots/scale are MIDI notes; step is seconds per beat.
export const TRACKS = {
  pond:   { name: 'Still Pond',    roots: [57, 53, 60, 55], third: 16, scale: [0, 2, 4, 7, 9], step: 0.46, chordBeats: 16, density: [0.55, 0.22], octaves: [12, 12, 24], voice: 'soft', vol: 0.05, pad: 0.045, water: 0.05, rain: 0, echo: 0.62 },
  rain:   { name: 'Rain Garden',   roots: [50, 46, 48, 45], third: 15, scale: [0, 3, 5, 7, 10], step: 0.62, chordBeats: 12, density: [0.5, 0.16], octaves: [12, 24], voice: 'piano', vol: 0.055, pad: 0.05, water: 0.03, rain: 0.035, echo: 0.75 },
  night:  { name: 'Lantern Night', roots: [62, 59, 55, 57], third: 16, scale: [0, 4, 7, 11, 14], step: 0.36, chordBeats: 16, density: [0.6, 0.3], octaves: [24, 24, 36], voice: 'musicbox', vol: 0.04, pad: 0.03, water: 0.03, rain: 0, echo: 0.54, crickets: true },
  breeze: { name: 'Golden Breeze', roots: [60, 65, 57, 62], third: 16, scale: [0, 2, 4, 7, 9], step: 0.3, chordBeats: 16, octaves: [12, 24], voice: 'marimba', vol: 0.05, pad: 0.035, water: 0.04, rain: 0, echo: 0.6,
            pattern: [0, -1, 2, 4, -1, 3, -1, 1, 0, -1, 2, 5, -1, 4, 3, -1] },
};

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
