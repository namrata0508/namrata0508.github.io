/*
 * namrata.os audio: an original generative ambient soundtrack + UI sound effects.
 * Everything is synthesized live with the Web Audio API: no audio files, no licensing.
 * Sound is OFF by default; the choice is remembered in localStorage.
 */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };

  const state = {
    music: store.get("nos.music", "off") === "on",
    sfx: store.get("nos.sfx", "off") === "on",
  };

  let ctx, master, musicBus, sfxBus, reverb, delay, noiseBuf;
  let musicTimer = null, musicPlaying = false, chordIdx = 0;

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);

    // Reverb: generated impulse response (decaying stereo noise)
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = ir;
    const revGain = ctx.createGain(); revGain.gain.value = 0.55;
    reverb.connect(revGain).connect(master);

    // Echo for the plucks
    delay = ctx.createDelay(2); delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const dl = ctx.createBiquadFilter(); dl.type = "lowpass"; dl.frequency.value = 2400;
    delay.connect(dl).connect(fb).connect(delay);
    dl.connect(reverb);

    musicBus = ctx.createGain(); musicBus.gain.value = 0;
    musicBus.connect(master); musicBus.connect(reverb);

    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    const sfxVerb = ctx.createGain(); sfxVerb.gain.value = 0.25;
    sfxBus.connect(sfxVerb).connect(reverb);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }

  function resume() { if (ctx && ctx.state === "suspended") ctx.resume(); }

  /* ---------------- MUSIC ---------------- */
  // A minor, cinematic and calm: Am9 → Fmaj7 → Cmaj7/E → G6add9
  const chords = [
    [45, 52, 55, 59, 60],
    [41, 48, 52, 55, 57],
    [40, 48, 55, 59, 64],
    [43, 50, 55, 57, 59],
  ];
  const scale = [69, 72, 74, 76, 79, 81, 84, 86];
  const CHORD_LEN = 8;

  function padVoice(midi, t, dur) {
    const out = ctx.createGain();
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 0.6;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1100 + Math.random() * 400, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(600, t + dur);
    const g = midi < 48 ? 0.07 : 0.045;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(g, t + 2.8);
    out.gain.setValueAtTime(g, t + dur - 3);
    out.gain.linearRampToValueAtTime(0, t + dur);
    [-7, 7].forEach((cents) => {
      const o = ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = mtof(midi); o.detune.value = cents;
      o.connect(f); o.start(t); o.stop(t + dur + 0.1);
    });
    const s = ctx.createOscillator(); s.type = "sine"; s.frequency.value = mtof(midi - 12);
    const sg = ctx.createGain(); sg.gain.value = midi < 48 ? 0.5 : 0; s.connect(sg).connect(f);
    s.start(t); s.stop(t + dur + 0.1);
    f.connect(out).connect(musicBus);
  }

  function pluck(midi, t, vel = 1) {
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = mtof(midi);
    const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = mtof(midi + 12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 * vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2).connect(g);
    g.connect(musicBus); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + 2); o2.stop(t + 2);
  }

  function scheduleChord(t) {
    const ch = chords[chordIdx % chords.length];
    ch.forEach((m) => padVoice(m, t, CHORD_LEN + 2.5));
    // sparse, generative arpeggio: a few notes per chord, never the same twice
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const when = t + 0.8 + Math.random() * (CHORD_LEN - 1.5);
      pluck(scale[Math.floor(Math.random() * scale.length)], when, 0.6 + Math.random() * 0.4);
    }
    chordIdx++;
    const next = t + CHORD_LEN;
    musicTimer = setTimeout(() => { if (musicPlaying) scheduleChord(next); }, Math.max(0, (next - ctx.currentTime - 1.5) * 1000));
  }

  function startMusic() {
    if (!init() || musicPlaying) return;
    resume();
    musicPlaying = true;
    const t = ctx.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0.6, t + 2.5);
    scheduleChord(t);
  }

  function stopMusic() {
    if (!ctx || !musicPlaying) return;
    musicPlaying = false;
    clearTimeout(musicTimer);
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0, t + 1.2);
  }

  /* ---------------- SOUND EFFECTS ---------------- */
  function tone(freq, t, dur, { type = "sine", vol = 0.2, attack = 0.005, to = null } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(t, dur, { freq = 3000, q = 1.5, vol = 0.15, to = null } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const chapterNotes = { v1: 69, v2: 72, v3: 76, v4: 79, impact: 81, v5: 84, top: 64 };

  const effects = {
    key: (t) => { noise(t, 0.03, { freq: 2600 + Math.random() * 1400, q: 2, vol: 0.2 }); tone(1900 + Math.random() * 300, t, 0.02, { type: "square", vol: 0.012 }); },
    back: (t) => noise(t, 0.04, { freq: 1500, q: 2, vol: 0.1 }),
    enter: (t) => { noise(t, 0.05, { freq: 1200, q: 1, vol: 0.12 }); tone(660, t + 0.01, 0.08, { vol: 0.08 }); tone(990, t + 0.07, 0.12, { vol: 0.07 }); },
    error: (t) => { tone(160, t, 0.22, { type: "sawtooth", vol: 0.05, to: 110 }); tone(164, t, 0.22, { type: "square", vol: 0.025, to: 112 }); },
    success: (t) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.08, 0.5, { vol: 0.07 })),
    boot: (t) => tone(1320, t, 0.05, { type: "square", vol: 0.025 }),
    bootDone: (t) => { tone(220, t, 2.2, { vol: 0.09, attack: 0.02 }); tone(330, t + 0.05, 2.2, { vol: 0.06, attack: 0.02 }); tone(440, t + 0.1, 2.4, { vol: 0.05, attack: 0.02 }); tone(659.25, t + 0.15, 2.6, { vol: 0.04, attack: 0.02 }); },
    open: (t) => { noise(t, 0.35, { freq: 400, to: 2800, q: 0.8, vol: 0.08 }); tone(880, t + 0.12, 0.4, { vol: 0.04 }); },
    close: (t) => noise(t, 0.25, { freq: 2400, to: 400, q: 0.8, vol: 0.06 }),
    click: (t) => tone(1200, t, 0.04, { vol: 0.04 }),
    chapter: (t, id) => {
      const m = chapterNotes[id] ?? 72;
      tone(mtof(m), t, 2.2, { vol: 0.06, attack: 0.01 });
      tone(mtof(m) * 2.76, t, 0.9, { vol: 0.015, attack: 0.005 });
      tone(mtof(m - 12), t, 2.4, { vol: 0.03, attack: 0.02 });
    },
  };

  let lastKey = 0;
  function sfx(name, arg) {
    if (!state.sfx || !ctx || ctx.state !== "running" || !effects[name]) return;
    if (name === "key") { const now = performance.now(); if (now - lastKey < 25) return; lastKey = now; }
    effects[name](ctx.currentTime + 0.005, arg);
  }

  /* ---------------- PUBLIC API ---------------- */
  function emit() { window.dispatchEvent(new CustomEvent("nos-audio", { detail: { ...state } })); }

  function setMusic(on) {
    state.music = !!on; store.set("nos.music", on ? "on" : "off");
    if (on) startMusic(); else stopMusic();
    emit();
  }
  function setSfx(on) {
    state.sfx = !!on; store.set("nos.sfx", on ? "on" : "off");
    if (on) { init(); resume(); }
    emit();
  }
  function setAll(on) { setSfx(on); setMusic(on); if (on) sfx("success"); }

  // If the visitor turned sound on during a previous visit, resume on their first interaction
  // (browsers don't allow audio before a click or key press).
  if (state.music || state.sfx) {
    const wake = () => {
      init(); resume();
      if (state.music) startMusic();
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
  }

  window.NOS_AUDIO = {
    supported: !!AC,
    sfx, setMusic, setSfx, setAll,
    get state() { return { ...state, any: state.music || state.sfx }; },
    // Debug helper: current output level (RMS, 0..1) and context state.
    level() {
      if (!ctx) return { ctx: "none", rms: 0 };
      if (!this._an) { this._an = ctx.createAnalyser(); this._an.fftSize = 2048; master.connect(this._an); }
      const d = new Float32Array(this._an.fftSize); this._an.getFloatTimeDomainData(d);
      return { ctx: ctx.state, rms: Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length) };
    },
  };
})();
