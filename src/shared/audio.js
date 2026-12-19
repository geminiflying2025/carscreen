// Pure Web Audio API procedural sound engine — zero external MP3 dependencies

function createContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  return new AC();
}

function makeReverbBuffer(ctx, duration = 2.8, decay = 2.2) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function makePinkNoiseBuffer(ctx, seconds = 3) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const output = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }
  return buffer;
}

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 1. Deep Space Ambient (for /starry/)
export function createSpaceAmbient() {
  let ctx = null;
  let master = null;
  let playing = false;
  let nodes = [];
  let timer = null;

  const chords = [
    [48, 55, 59, 64, 67], // Cmaj9
    [45, 52, 57, 60, 64], // Am9
    [41, 48, 53, 57, 64], // Fmaj9
    [43, 50, 55, 59, 62], // G6
  ];
  const chimeScale = [72, 74, 76, 79, 81, 83, 86, 88];
  let chordIdx = 0;

  const playPadChord = () => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const notes = chords[chordIdx % chords.length];
    chordIdx++;

    notes.forEach((m, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = midiToFreq(m) * (1 + (Math.random() - 0.5) * 0.004);
      const gain = ctx.createGain();
      const peak = i === 0 ? 0.14 : 0.042;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 2.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 9.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = i === 0 ? 220 : 620;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 9.5);
    });

    // Soft crystalline star chime
    const chimeMidi = chimeScale[Math.floor(Math.random() * chimeScale.length)];
    const delay = 1.2 + Math.random() * 3.8;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = midiToFreq(chimeMidi);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, now + delay);
    cg.gain.linearRampToValueAtTime(0.045, now + delay + 0.08);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + delay + 3.2);
    osc.connect(cg);
    cg.connect(master);
    osc.start(now + delay);
    osc.stop(now + delay + 3.4);
  };

  const toggle = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      master = ctx.createGain();
      master.gain.value = 0.0001;
      const rev = ctx.createConvolver();
      rev.buffer = makeReverbBuffer(ctx, 4.0, 2.0);
      const revGain = ctx.createGain();
      revGain.gain.value = 0.55;
      master.connect(ctx.destination);
      master.connect(rev);
      rev.connect(revGain);
      revGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') await ctx.resume();

    playing = !playing;
    const now = ctx.currentTime;
    if (playing) {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.45, now + 1.2);
      // Warm cosmic sub drone
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 65.41; // C2
      const dg = ctx.createGain();
      dg.gain.value = 0.14;
      drone.connect(dg);
      dg.connect(master);
      drone.start(now);
      nodes.push(drone);
      playPadChord();
      timer = setInterval(playPadChord, 6800);
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.6);
      if (timer) clearInterval(timer);
      timer = null;
      const old = nodes;
      nodes = [];
      setTimeout(() => {
        old.forEach((n) => {
          try { n.stop(); } catch {}
        });
      }, 650);
    }
    return playing;
  };

  return { toggle, isPlaying: () => playing };
}

// 2. Christmas Music Box Player (for /christmas/)
export function createChristmasPlayer() {
  let ctx = null;
  let master = null;
  let playing = false;
  let trackIdx = 0;
  let timer = null;
  let stepIdx = 0;

  const tracks = [
    {
      name: 'Jingle Bells · 八音盒',
      tempo: 250,
      notes: [
        [64,1],[64,1],[64,2], [64,1],[64,1],[64,2],
        [64,1],[67,1],[60,1.5],[62,0.5],[64,4],
        [65,1],[65,1],[65,1.5],[65,0.5],[65,1],[64,1],[64,1],[64,0.5],[64,0.5],
        [64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
        [64,1],[64,1],[64,2], [64,1],[64,1],[64,2],
        [64,1],[67,1],[60,1.5],[62,0.5],[64,4],
        [65,1],[65,1],[65,1.5],[65,0.5],[65,1],[64,1],[64,1],[64,0.5],[64,0.5],
        [67,1],[67,1],[65,1],[62,1],[60,4],
      ],
    },
    {
      name: 'We Wish You a Merry Christmas',
      tempo: 290,
      notes: [
        [62,1],[67,1],[67,0.5],[69,0.5],[67,0.5],[66,0.5],[64,1],[64,1],
        [64,1],[69,1],[69,0.5],[71,0.5],[69,0.5],[67,0.5],[66,1],[62,1],
        [62,1],[71,1],[71,0.5],[72,0.5],[71,0.5],[69,0.5],[67,1],[64,1],
        [62,0.5],[62,0.5],[64,1],[69,1],[66,1],[67,2.5],
      ],
    },
  ];

  const triggerBell = (midi, durSec) => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.value = freq * 2;

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.22, now + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.7, durSec * 2.2));

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.055, now + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    osc.connect(g1);
    g1.connect(master);
    overtone.connect(g2);
    g2.connect(master);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.5);
    overtone.stop(now + 0.8);
  };

  const scheduleNext = () => {
    if (!playing) return;
    const track = tracks[trackIdx % tracks.length];
    const [midi, beats] = track.notes[stepIdx % track.notes.length];
    const ms = beats * track.tempo;
    triggerBell(midi + 12, ms / 1000);
    if (stepIdx % 4 === 0) triggerBell(midi - 12, 1.2);
    stepIdx++;
    timer = setTimeout(scheduleNext, ms);
  };

  const ensureCtx = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      master = ctx.createGain();
      master.gain.value = 0.42;
      const rev = ctx.createConvolver();
      rev.buffer = makeReverbBuffer(ctx, 2.4, 2.5);
      const rg = ctx.createGain();
      rg.gain.value = 0.36;
      master.connect(ctx.destination);
      master.connect(rev);
      rev.connect(rg);
      rg.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') await ctx.resume();
    return true;
  };

  const toggle = async () => {
    const ok = await ensureCtx();
    if (!ok) return false;
    playing = !playing;
    if (playing) {
      stepIdx = 0;
      scheduleNext();
    } else if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    return playing;
  };

  const nextTrack = async () => {
    trackIdx = (trackIdx + 1) % tracks.length;
    stepIdx = 0;
    if (playing) {
      if (timer) clearTimeout(timer);
      scheduleNext();
    }
    return tracks[trackIdx].name;
  };

  return {
    toggle,
    nextTrack,
    getTrackName: () => tracks[trackIdx].name,
    isPlaying: () => playing,
  };
}

// 3. Aurora Nordic Wind & Pad Ambient (for /aurora/)
export function createAuroraAmbient() {
  let ctx = null;
  let master = null;
  let windNode = null;
  let timer = null;
  let playing = false;
  let idx = 0;
  const chords = [
    [50, 57, 62, 65], // Dm7
    [48, 55, 60, 64], // Cmaj7
    [46, 53, 58, 62], // Bbmaj7
    [45, 52, 57, 60], // Am7
  ];

  const playBreath = () => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const notes = chords[idx % chords.length];
    idx++;
    notes.forEach((m) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(m);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 3.0);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 8.5);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 9.0);
    });
  };

  const toggle = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      master = ctx.createGain();
      master.gain.value = 0.0001;
      const rev = ctx.createConvolver();
      rev.buffer = makeReverbBuffer(ctx, 3.6, 1.9);
      const rg = ctx.createGain();
      rg.gain.value = 0.5;
      master.connect(ctx.destination);
      master.connect(rev);
      rev.connect(rg);
      rg.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') await ctx.resume();
    playing = !playing;
    const now = ctx.currentTime;
    if (playing) {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.55, now + 1.0);
      windNode = ctx.createBufferSource();
      windNode.buffer = makePinkNoiseBuffer(ctx, 4);
      windNode.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;
      const wg = ctx.createGain();
      wg.gain.value = 0.55;
      windNode.connect(filter);
      filter.connect(wg);
      wg.connect(master);
      windNode.start(now);
      playBreath();
      timer = setInterval(playBreath, 6200);
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
      if (timer) clearInterval(timer);
      timer = null;
      const w = windNode;
      windNode = null;
      setTimeout(() => {
        try { if (w) w.stop(); } catch {}
      }, 600);
    }
    return playing;
  };

  return { toggle, isPlaying: () => playing };
}

// 4. Deep Ocean Ambient & Bioluminescent Water Chimes (for /jellyfish/)
export function createOceanAmbient() {
  let ctx = null;
  let master = null;
  let currentNode = null;
  let timer = null;
  let playing = false;
  const penta = [60, 62, 64, 67, 69, 72, 74, 76];

  const dropChime = () => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const base = midiToFreq(penta[Math.floor(Math.random() * penta.length)]);
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.01, now + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 2.6);
  };

  const toggle = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      master = ctx.createGain();
      master.gain.value = 0.0001;
      const rev = ctx.createConvolver();
      rev.buffer = makeReverbBuffer(ctx, 3.8, 1.8);
      const rg = ctx.createGain();
      rg.gain.value = 0.65;
      master.connect(ctx.destination);
      master.connect(rev);
      rev.connect(rg);
      rg.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') await ctx.resume();
    playing = !playing;
    const now = ctx.currentTime;
    if (playing) {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.55, now + 0.9);
      currentNode = ctx.createBufferSource();
      currentNode.buffer = makePinkNoiseBuffer(ctx, 4);
      currentNode.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 210;
      const g = ctx.createGain();
      g.gain.value = 1.1;
      currentNode.connect(lp);
      lp.connect(g);
      g.connect(master);
      currentNode.start(now);
      dropChime();
      timer = setInterval(dropChime, 2400);
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
      if (timer) clearInterval(timer);
      timer = null;
      const c = currentNode;
      currentNode = null;
      setTimeout(() => {
        try { if (c) c.stop(); } catch {}
      }, 550);
    }
    return playing;
  };

  const playRipple = () => {
    if (!ctx || !playing) return;
    dropChime();
  };

  return { toggle, playRipple, isPlaying: () => playing };
}

// 5. Realistic Firework Burst Synth (for /fireworks/ & /christmas/)
export function createFireworkAudio() {
  let ctx = null;
  let noiseBuffer = null;
  let enabled = false;

  const ensure = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      noiseBuffer = makePinkNoiseBuffer(ctx, 2.0);
    }
    if (ctx.state === 'suspended') await ctx.resume();
    return true;
  };

  const setEnabled = async (val) => {
    if (val) {
      const ok = await ensure();
      enabled = ok;
    } else {
      enabled = false;
    }
    return enabled;
  };

  const playBurst = (intensity = 1.0) => {
    if (!enabled || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;

    // Low boom thump
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(98, now);
    boom.frequency.exponentialRampToValueAtTime(30, now + 0.38);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    boom.connect(bg);
    bg.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.55);

    // Crackle noise burst
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + Math.random() * 800, now);
    bp.Q.value = 0.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.62 * intensity, now + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.85);
  };

  return { setEnabled, playBurst, isEnabled: () => enabled };
}

// 6. Sakura Tranquil Pentatonic Koto/Piano Ambient (for /sakura/)
export function createSakuraAmbient() {
  let ctx = null;
  let master = null;
  let breeze = null;
  let timer = null;
  let playing = false;
  // Yo/Hirajoshi-inspired gentle night notes
  const melody = [62, 64, 67, 69, 71, 74, 76, 79];

  const pluck = () => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const count = Math.random() > 0.6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const m = melody[Math.floor(Math.random() * melody.length)];
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.value = midiToFreq(m);
      const t = now + i * 0.24;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 3.0);
    }
  };

  const toggle = async () => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return false;
      master = ctx.createGain();
      master.gain.value = 0.0001;
      const rev = ctx.createConvolver();
      rev.buffer = makeReverbBuffer(ctx, 3.2, 2.2);
      const rg = ctx.createGain();
      rg.gain.value = 0.48;
      master.connect(ctx.destination);
      master.connect(rev);
      rev.connect(rg);
      rg.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') await ctx.resume();
    playing = !playing;
    const now = ctx.currentTime;
    if (playing) {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.5, now + 0.9);
      breeze = ctx.createBufferSource();
      breeze.buffer = makePinkNoiseBuffer(ctx, 4);
      breeze.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 460;
      bp.Q.value = 0.8;
      const bg = ctx.createGain();
      bg.gain.value = 0.26;
      breeze.connect(bp);
      bp.connect(bg);
      bg.connect(master);
      breeze.start(now);
      pluck();
      timer = setInterval(pluck, 1900);
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
      if (timer) clearInterval(timer);
      timer = null;
      const b = breeze;
      breeze = null;
      setTimeout(() => {
        try { if (b) b.stop(); } catch {}
      }, 550);
    }
    return playing;
  };

  return { toggle, isPlaying: () => playing };
}

// 7. Pure Web Audio API mini-game SFX synthesizer
export function createGameSfx() {
  let ctx = null;
  let enabled = true;
  const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  const ensure = () => {
    if (!enabled) return null;
    if (!ctx) ctx = createContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const toggle = () => {
    enabled = !enabled;
    if (enabled) {
      const c = ensure();
      if (c) playTone(2);
    }
    return enabled;
  };

  const playTone = (comboStep = 0) => {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const freq = penta[Math.min(Math.max(0, comboStep), penta.length - 1)];
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.08);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  };

  const playBounce = () => {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  };

  const playMerge = (tier = 1) => {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const base = 220 * Math.pow(1.12, Math.min(tier, 11));
    [1, 1.5].forEach((mult, idx) => {
      const osc = c.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(base * mult, now);
      osc.frequency.exponentialRampToValueAtTime(base * mult * 1.25, now + 0.18);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.07, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  };

  const playPowerup = () => {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  };

  const playGameOver = () => {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.48);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  };

  return {
    toggle,
    isEnabled: () => enabled,
    playTone,
    playBounce,
    playMerge,
    playPowerup,
    playGameOver,
  };
}
