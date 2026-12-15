/*
 * namrata.os audio: an original machine-room ambience + dry terminal sound effects.
 * Everything is synthesized live with the Web Audio API: no audio files, no licensing.
 * Sound is OFF by default; the choice is remembered in localStorage.
 *
 * Theme: a system running in the dark. No melody. A low drone that slowly shifts,
 * a soft server hum, a slow "alive" pulse, and faint telemetry blips.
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

  /* ---------------- LEVELS (tweak here) ---------------- */
  const LEVEL = {
    master: 0.5,   // overall
    music: 0.12,   // ambience bus target
    sfx: 0.55,     // effects bus
  };

  let ctx, master, musicBus, sfxBus, reverb, delay, noiseBuf;
  let musicPlaying = false, voices = [], timers = [];

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = LEVEL.master;
    // gentle safety limiter
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(comp).connect(ctx.destination);

    // Dark, short-ish room reverb (generated impulse response)
    reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) { lp = lp * 0.82 + (Math.random() * 2 - 1) * 0.18; d[i] = lp * Math.pow(1 - i / len, 3); }
    }
    reverb.buffer = ir;
    const revGain = ctx.createGain(); revGain.gain.value = 0.6;
    reverb.connect(revGain).connect(master);

    // Echo for telemetry blips
    delay = ctx.createDelay(2); delay.delayTime.value = 0.33;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const dl = ctx.createBiquadFilter(); dl.type = "lowpass"; dl.frequency.value = 1800;
    delay.connect(dl).connect(fb).connect(delay);
    dl.connect(reverb);

    musicBus = ctx.createGain(); musicBus.gain.value = 0;
    musicBus.connect(master); musicBus.connect(reverb);

    sfxBus = ctx.createGain(); sfxBus.gain.value = LEVEL.sfx;
    sfxBus.connect(master);
    const sfxVerb = ctx.createGain(); sfxVerb.gain.value = 0.15;
    sfxBus.connect(sfxVerb).connect(reverb);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }

  function resume() { if (ctx && ctx.state === "suspended") ctx.resume(); }

  /* ---------------- AMBIENCE ---------------- */
  // Slow root movement in A minor, low register: A → F → D → E (every 16 s, glided)
  const roots = [33, 29, 26, 28];
  const ROOT_LEN = 16;

  function lfo(rate, depth, target) {
    const o = ctx.createOscillator(); o.frequency.value = rate;
    const g = ctx.createGain(); g.gain.value = depth;
    o.connect(g).connect(target); o.start();
    voices.push(o);
  }

  function startAmbience() {
    const t = ctx.currentTime;

    // 1) Drone: root + fifth + octave, sines and a dark filtered saw
    const droneFilter = ctx.createBiquadFilter(); droneFilter.type = "lowpass"; droneFilter.frequency.value = 260; droneFilter.Q.value = 0.8;
    lfo(0.03, 90, droneFilter.frequency);
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.5;
    droneFilter.connect(droneGain).connect(musicBus);
    const drone = [
      { off: 0, type: "sine", g: 0.5 },
      { off: 7, type: "sine", g: 0.22 },
      { off: 12, type: "sawtooth", g: 0.12, detune: -5 },
      { off: 12, type: "sawtooth", g: 0.12, detune: 6 },
      { off: 19, type: "triangle", g: 0.05 },
    ].map((v) => {
      const o = ctx.createOscillator(); o.type = v.type; o.detune.value = v.detune || 0;
      o.frequency.value = mtof(roots[0] + v.off);
      const g = ctx.createGain(); g.gain.value = v.g;
      o.connect(g).connect(droneFilter); o.start(t);
      voices.push(o);
      return { o, off: v.off };
    });
    let rootIdx = 0;
    const moveRoot = () => {
      if (!musicPlaying) return;
      rootIdx = (rootIdx + 1) % roots.length;
      const now = ctx.currentTime;
      drone.forEach(({ o, off }) => o.frequency.setTargetAtTime(mtof(roots[rootIdx] + off), now, 2.5));
    };
    timers.push(setInterval(moveRoot, ROOT_LEN * 1000));

    // 2) Server-room hum: band-limited noise with slow breathing
    const hum = ctx.createBufferSource(); hum.buffer = noiseBuf; hum.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 80;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
    const humGain = ctx.createGain(); humGain.gain.value = 0.035;
    lfo(0.07, 0.012, humGain.gain);
    hum.connect(hp).connect(lp).connect(humGain).connect(musicBus);
    hum.start(t); voices.push(hum);
    // faint 50 Hz electrical hum
    const mains = ctx.createOscillator(); mains.frequency.value = 50;
    const mg = ctx.createGain(); mg.gain.value = 0.01;
    mains.connect(mg).connect(musicBus); mains.start(t); voices.push(mains);

    // 3) Slow "system alive" pulse: a soft sub thump every 4 s
    const pulse = () => {
      if (!musicPlaying) return;
      const now = ctx.currentTime + 0.05;
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(70, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.16, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      o.connect(g).connect(musicBus); o.start(now); o.stop(now + 1);
    };
    timers.push(setInterval(pulse, 4000));

    // 4) Telemetry: sparse, faint, short digital blips (random timing, never a tune)
    const blip = () => {
      if (!musicPlaying) return;
      const now = ctx.currentTime + 0.05;
      const n = 1 + Math.floor(Math.random() * 3);
      const base = [1760, 2093, 2637, 3136][Math.floor(Math.random() * 4)];
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
      for (let i = 0; i < n; i++) {
        const tt = now + i * 0.07;
        const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = base;
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = base; f.Q.value = 6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.025, tt + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.05);
        o.connect(f).connect(g);
        if (pan) { g.connect(pan); } else { g.connect(musicBus); g.connect(delay); }
        o.start(tt); o.stop(tt + 0.06);
      }
      if (pan) { pan.connect(musicBus); pan.connect(delay); }
      timers.push(setTimeout(blip, 3500 + Math.random() * 6000));
    };
    timers.push(setTimeout(blip, 2500));
  }

  function startMusic() {
    if (!init() || musicPlaying) return;
    resume();
    musicPlaying = true;
    voices = []; timers = [];
    startAmbience();
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(LEVEL.music, t + 4);
  }

  function stopMusic() {
    if (!ctx || !musicPlaying) return;
    musicPlaying = false;
    timers.forEach((id) => { clearInterval(id); clearTimeout(id); });
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(0, t + 1.5);
    const old = voices; voices = [];
    setTimeout(() => old.forEach((v) => { try { v.stop(); } catch {} }), 1700);
  }

  /* ---------------- SOUND EFFECTS (dry, mechanical, terminal) ---------------- */
  function tone(freq, t, dur, { type = "sine", vol = 0.1, attack = 0.003, to = null, lp = null } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g).connect(sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(t, dur, { freq = 3000, q = 1.5, vol = 0.1, to = null, type = "bandpass" } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
  }

  const effects = {
    // soft mechanical key tick
    key: (t) => { noise(t, 0.018, { freq: 3800 + Math.random() * 1200, q: 3, vol: 0.15 }); noise(t, 0.012, { freq: 900, q: 1, vol: 0.08 }); },
    back: (t) => noise(t, 0.02, { freq: 2200, q: 3, vol: 0.07 }),
    // return key: low mechanical thunk + a tiny data chirp
    enter: (t) => { noise(t, 0.045, { freq: 600, q: 1, vol: 0.2 }); tone(1568, t + 0.03, 0.035, { type: "square", vol: 0.012, lp: 3000 }); },
    // unknown command: short low double buzz
    error: (t) => { tone(98, t, 0.09, { type: "square", vol: 0.05, lp: 500 }); tone(98, t + 0.13, 0.09, { type: "square", vol: 0.05, lp: 500 }); },
    // access granted: two clean digital tones
    success: (t) => { tone(880, t, 0.08, { type: "square", vol: 0.02, lp: 2500 }); tone(1318.5, t + 0.09, 0.14, { type: "square", vol: 0.02, lp: 2500 }); },
    // each boot log line: tiny dry tick
    boot: (t) => tone(2093, t, 0.025, { type: "square", vol: 0.012, lp: 3500 }),
    // boot complete: deep power-up swell
    bootDone: (t) => { tone(41, t, 2.4, { vol: 0.09, attack: 0.4, to: 55 }); noise(t, 1.6, { freq: 200, to: 1600, q: 0.7, vol: 0.03 }); },
    // sound turned on: same family, shorter
    powerOn: (t) => { tone(45, t, 1.4, { vol: 0.07, attack: 0.15, to: 55 }); noise(t, 0.9, { freq: 250, to: 1400, q: 0.7, vol: 0.03 }); },
    // case study open/close: short servo sweep
    open: (t) => noise(t, 0.28, { freq: 300, to: 1800, q: 1.2, vol: 0.1 }),
    close: (t) => noise(t, 0.22, { freq: 1600, to: 300, q: 1.2, vol: 0.05 }),
    // entering a chapter: low "module loaded" hit, no bells
    chapter: (t) => { tone(55, t, 0.7, { vol: 0.06, attack: 0.01, to: 45 }); noise(t, 0.15, { freq: 1200, q: 2, vol: 0.03 }); tone(1046.5, t + 0.05, 0.05, { type: "square", vol: 0.008, lp: 2500 }); },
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
  function setAll(on) { setSfx(on); setMusic(on); if (on) sfx("powerOn"); }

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
