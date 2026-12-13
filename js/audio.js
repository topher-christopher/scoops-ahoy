// Procedural WebAudio: chilled chimes, register dings, punch-clock clunks and a 1985 synth soundtrack
(function (SA) {
  'use strict';

  let ctx = null, master, sfxBus, musicBus, noiseBuf;
  let sfxOn = true, musicOn = true;
  let musicMode = null, musicTimer = null, nextNoteTime = 0, step = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicMode) startMusic(musicMode, true);
  }

  function tone(freq, dur, type, vol, when, slideTo, bus) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, when, ftype, bus) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype || 'highpass'; f.frequency.value = freq || 2000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  const N = (semi) => 440 * Math.pow(2, (semi - 9) / 12); // semitone offset from C4 (0 = C4)

  const SFX = {
    vessel() { tone(180, 0.09, 'triangle', 0.35, 0, 90); noise(0.05, 0.08, 3000); },
    scoop(n) { const b = 880 + (n || 0) * 140; tone(b, 0.09, 'triangle', 0.22); tone(b * 1.5, 0.14, 'sine', 0.12, 0.035); },
    sauce() { noise(0.18, 0.1, 900, 0, 'bandpass'); tone(330, 0.12, 'sine', 0.08, 0, 220); },
    topping() { tone(1400, 0.05, 'square', 0.06); tone(1900, 0.05, 'square', 0.05, 0.03); },
    crust() { tone(140, 0.12, 'triangle', 0.3, 0, 70); noise(0.12, 0.06, 600, 0, 'lowpass'); },
    good() { [0, 4, 7, 12].forEach((s, i) => tone(N(s + 12), 0.14, 'triangle', 0.16, i * 0.05)); },
    ticket() { tone(N(19), 0.06, 'square', 0.08); tone(N(24), 0.08, 'square', 0.07, 0.05); },
    bad() { tone(150, 0.22, 'sawtooth', 0.16, 0, 90); tone(156, 0.22, 'square', 0.08, 0, 95); },
    trash() { noise(0.3, 0.18, 800, 0, 'bandpass'); tone(400, 0.25, 'triangle', 0.08, 0, 80); },
    cash() { noise(0.06, 0.12, 5000); tone(N(28), 0.1, 'square', 0.08, 0.04); tone(N(31), 0.22, 'square', 0.08, 0.1); },
    seat() { tone(N(12), 0.06, 'triangle', 0.15); tone(N(16), 0.08, 'triangle', 0.12, 0.05); },
    pickup() { tone(N(14), 0.06, 'triangle', 0.14); },
    bus() { noise(0.08, 0.1, 2500); tone(700, 0.05, 'square', 0.05, 0.03); tone(520, 0.05, 'square', 0.05, 0.07); },
    chain(n) { const b = N(12 + Math.min(n, 6) * 2); tone(b, 0.08, 'square', 0.07); tone(b * 1.26, 0.12, 'square', 0.06, 0.06); },
    punch() { noise(0.12, 0.35, 400, 0, 'lowpass'); tone(90, 0.18, 'sine', 0.5, 0, 45); noise(0.04, 0.2, 4000, 0.08); },
    switchOn() { tone(1200, 0.03, 'square', 0.12); noise(0.05, 0.2, 3000, 0.02); tone(N(24), 0.25, 'sine', 0.1, 0.05, N(36)); },
    switchOff() { tone(900, 0.03, 'square', 0.1); noise(0.05, 0.15, 3000, 0.02); },
    bell() { [0, 0.25, 0.5].forEach(w => { tone(N(28), 0.4, 'sine', 0.18, w); tone(N(35), 0.4, 'sine', 0.08, w); }); },
    phase() { tone(N(12), 0.1, 'square', 0.07); tone(N(19), 0.1, 'square', 0.07, 0.08); tone(N(24), 0.18, 'square', 0.07, 0.16); },
    walkout() { tone(N(7), 0.15, 'square', 0.08); tone(N(3), 0.15, 'square', 0.08, 0.12); tone(N(0), 0.3, 'square', 0.08, 0.24); },
    promote() { [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone(N(s + 12), 0.18, 'square', 0.09, i * 0.09)); },
    click() { tone(1000, 0.03, 'square', 0.06); },
    buy() { tone(N(24), 0.08, 'square', 0.08); tone(N(31), 0.16, 'square', 0.08, 0.07); noise(0.05, 0.08, 5000, 0.02); },
    paper() { noise(0.05, 0.05, 6000); },
    full() { tone(220, 0.08, 'square', 0.08); tone(220, 0.08, 'square', 0.08, 0.1); },
    // soda fountain, podium, renovations
    glass() { tone(N(31), 0.12, 'sine', 0.12); tone(N(38), 0.2, 'sine', 0.06, 0.02); },
    tap() { noise(0.08, 0.1, 1500, 0, 'bandpass'); tone(260, 0.06, 'square', 0.05); },
    fizz() { noise(0.45, 0.12, 6000); noise(0.3, 0.06, 3000, 0.1, 'bandpass'); tone(N(28), 0.08, 'sine', 0.06, 0.05, N(35)); },
    samples() { [0, 4, 7].forEach((s, i) => tone(N(s + 24), 0.1, 'triangle', 0.12, i * 0.06)); noise(0.05, 0.06, 5000, 0.18); },
    reveal() { for (let i = 0; i < 10; i++) tone(N(24 + (i * 5) % 19), 0.12, 'sine', 0.07, 0.4 + i * 0.12); noise(1.4, 0.03, 7000, 0.4); },
  };

  function play(name, arg) {
    if (!ctx || !sfxOn) return;
    const f = SFX[name]; if (f) try { f(arg); } catch (e) { /* audio glitch */ }
  }

  // ---------------------------------------------------------------------------
  // Music: tiny step sequencer. Modes: 'day', 'rift', 'menu'
  // ---------------------------------------------------------------------------
  const SONGS = {
    day: {
      bpm: 112, prog: [[-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-5, -1, 2]], // Am F C G (semis from C4)
      bassType: 'sawtooth', arpType: 'square', drums: true, hats: true, lead: [12, null, 16, null, 19, null, 16, 14, 12, null, null, 9, 11, null, 12, null],
    },
    menu: {
      bpm: 96, prog: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], // C Am F G
      bassType: 'triangle', arpType: 'triangle', drums: false, hats: true, lead: null,
    },
    rift: {
      bpm: 84, prog: [[2, 5, 9], [-2, 2, 5], [-5, -2, 2], [-3, 1, 4]], // Dm Bb Gm A
      bassType: 'sawtooth', arpType: 'sawtooth', drums: true, hats: false, eerie: true, lead: null,
    },
  };

  function schedule() {
    if (!ctx || !musicMode) return;
    const song = SONGS[musicMode];
    const sixteenth = 60 / song.bpm / 4;
    while (nextNoteTime < ctx.currentTime + 0.12) {
      const bar = Math.floor(step / 16) % song.prog.length;
      const s16 = step % 16;
      const chord = song.prog[bar];
      const when = nextNoteTime - ctx.currentTime;
      if (musicOn) {
        // bass on 8ths
        if (s16 % 2 === 0) {
          const oct = (s16 % 4 === 2) ? 0 : -12;
          const f = N(chord[0] - 12 + oct);
          tone(f, sixteenth * 1.8, song.bassType, song.eerie ? 0.1 : 0.12, when, null, musicBus);
          if (song.eerie) tone(f * 1.007, sixteenth * 1.8, 'sawtooth', 0.05, when, null, musicBus);
        }
        // arpeggio on 16ths
        const arpNote = chord[s16 % 3] + (Math.floor(s16 / 3) % 2 ? 12 : 0);
        if (!song.eerie || s16 % 2 === 0) tone(N(arpNote + 12), sixteenth * 0.9, song.arpType, song.eerie ? 0.025 : 0.035, when, null, musicBus);
        // lead
        if (song.lead && Math.floor(step / 16) % 8 >= 4) {
          const ln = song.lead[s16];
          if (ln !== null && ln !== undefined) tone(N(ln + 12), sixteenth * 1.6, 'triangle', 0.05, when, null, musicBus);
        }
        // drums
        if (song.drums) {
          if (s16 % 8 === 0) tone(120, 0.18, 'sine', 0.35, when, 40, musicBus);
          if (s16 % 8 === 4) noise(0.12, 0.12, 1800, when, 'bandpass', musicBus);
        }
        if (song.hats && s16 % 2 === 1) noise(0.03, 0.035, 7000, when, 'highpass', musicBus);
        if (song.eerie && s16 === 0 && bar === 0) tone(N(chord[2] + 24), sixteenth * 14, 'sine', 0.03, when, N(chord[2] + 23), musicBus);
      }
      nextNoteTime += sixteenth;
      step++;
    }
  }

  function startMusic(mode, force) {
    if (musicMode === mode && !force && musicTimer) return;
    musicMode = mode;
    if (!ctx) return;
    if (musicTimer) clearInterval(musicTimer);
    step = 0;
    nextNoteTime = ctx.currentTime + 0.05;
    musicTimer = setInterval(schedule, 30);
  }

  function stopMusic() {
    musicMode = null;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  SA.Audio = {
    init, play, startMusic, stopMusic,
    setSfx(v) { sfxOn = v; },
    setMusic(v) { musicOn = v; },
    get sfxOn() { return sfxOn; },
    get musicOn() { return musicOn; },
  };
})(window.SA);
