// Studio-Grade Web Audio Music Engine (64-step arrangements, overdrive, chord pads, compressor & echo)
// + Real Announcer WAV Clips + Procedural Combat SFX + Optional MP3 drop-ins
window.FightGame = window.FightGame || {};

(function (FG) {
  // MIDI note number to Hz
  const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // Full 16-Bar (256-step, 4-section) Mortal Kombat × Scottish Highland Arrangements!
  // Sections: 0 = MK Techno-Metal Verse, 1 = Highland Bagpipe Anthem Chorus,
  //           2 = Highland War-Drum Breakdown, 3 = Peak Climax (Pipes + MK Supersaw Unison)
  const TRACKS = {
    title: {
      // 138 BPM Mortal Kombat × Highland War Anthem (A Dorian / Minor)
      bpm: 138,
      style: "mk_highland",
      droneRoot: 45, // A2 + E3 drone
      chords: [
        [57, 60, 64], // Am
        [55, 59, 62], // G
        [53, 57, 60], // F
        [52, 55, 59]  // Em
      ],
      chordsB: [
        [57, 64, 69], // A5 power
        [60, 67, 72], // C5 power
        [62, 69, 74], // D5 power
        [55, 62, 67]  // G5 power
      ],
      bassOffsets: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 10, 0, 7, 10],
      // 32-step iconic dark MK arcade riff (8th notes)
      verseLead: [
        69, 69, 72, 69, 74, 69, 76, 74, 69, 69, 72, 69, 67, 0, 64, 0,
        65, 65, 69, 65, 72, 65, 74, 72, 67, 67, 71, 74, 76, 0, 79, 76
      ],
      // 32-step soaring Scottish Highland Bagpipe battle anthem (with grace-note accents)
      chorusPipes: [
        69, 0, 72, 74, 76, 0, 74, 72, 74, 0, 76, 79, 76, 0, 74, 0,
        81, 0, 79, 76, 74, 0, 72, 69, 71, 74, 76, 74, 72, 0, 69, 0
      ],
      breakdownArp: [69, 72, 76, 72, 74, 76, 79, 76, 72, 76, 79, 76, 74, 71, 67, 71]
    },
    bonk: {
      // 128 BPM Gritty Highland Rock-Techno Showroom Brawl (E Dorian)
      bpm: 128,
      style: "mk_rock",
      droneRoot: 40, // E2 + B2
      chords: [
        [52, 55, 59], // Em
        [50, 54, 57], // D
        [57, 60, 64], // Am
        [59, 62, 66]  // Bm
      ],
      chordsB: [
        [52, 59, 64], // E5
        [55, 62, 67], // G5
        [57, 64, 69], // A5
        [59, 66, 71]  // B5
      ],
      bassOffsets: [0, 0, 12, 0, 3, 0, 7, 5, 0, 0, 12, 0, 7, 5, 3, 0],
      verseLead: [
        64, 64, 67, 64, 69, 71, 69, 67, 64, 0, 62, 64, 67, 0, 64, 0,
        69, 69, 72, 69, 74, 72, 69, 67, 71, 0, 74, 71, 69, 67, 64, 0
      ],
      chorusPipes: [
        76, 0, 74, 71, 69, 0, 71, 74, 76, 0, 79, 76, 74, 0, 71, 0,
        74, 76, 79, 81, 79, 0, 76, 74, 71, 0, 74, 71, 69, 0, 64, 0
      ],
      breakdownArp: [64, 67, 71, 74, 71, 67, 69, 71, 64, 67, 71, 76, 74, 71, 69, 67]
    },
    bonk_front: {
      // 132 BPM Moody Dusk Industrial Celtic Duel (D Minor)
      bpm: 132,
      style: "mk_highland",
      droneRoot: 38, // D2 + A2
      chords: [
        [50, 53, 57], // Dm
        [58, 62, 65], // Bb
        [55, 58, 62], // Gm
        [57, 61, 64]  // A
      ],
      chordsB: [
        [50, 57, 62], // D5
        [53, 60, 65], // F5
        [55, 62, 67], // G5
        [57, 64, 69]  // A5
      ],
      bassOffsets: [0, 0, 12, 7, 0, 0, 12, 0, 0, 0, 12, 7, 10, 0, 7, 5],
      verseLead: [
        62, 62, 65, 69, 74, 0, 72, 69, 70, 0, 69, 65, 62, 0, 60, 0,
        67, 67, 70, 74, 77, 0, 76, 74, 73, 0, 69, 73, 76, 0, 74, 0
      ],
      chorusPipes: [
        74, 0, 77, 74, 72, 0, 69, 72, 74, 0, 77, 81, 79, 0, 77, 0,
        81, 0, 79, 77, 74, 0, 72, 69, 70, 72, 74, 72, 69, 0, 74, 0
      ],
      breakdownArp: [62, 65, 69, 74, 69, 65, 67, 70, 62, 65, 69, 72, 74, 72, 69, 65]
    },
    pub: {
      // 136 BPM The Gellions Celtic Punk-Rave (D Mixolydian — Authentic Pipe Scale!)
      bpm: 136,
      style: "celtic_rave",
      droneRoot: 38, // D2 + A2
      chords: [
        [50, 54, 57], // D
        [48, 52, 55], // C
        [55, 59, 62], // G
        [57, 61, 64]  // A
      ],
      chordsB: [
        [50, 57, 62], // D5
        [55, 62, 67], // G5
        [57, 64, 69], // A5
        [48, 55, 60]  // C5
      ],
      bassOffsets: [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 10, 0, 7, 5],
      verseLead: [
        74, 76, 78, 74, 81, 0, 78, 76, 72, 76, 79, 76, 74, 0, 72, 0,
        71, 74, 79, 74, 83, 0, 81, 79, 78, 76, 74, 72, 74, 0, 76, 0
      ],
      chorusPipes: [
        74, 78, 81, 0, 79, 78, 76, 74, 72, 76, 79, 0, 78, 76, 74, 0,
        81, 0, 83, 81, 79, 78, 76, 74, 76, 78, 81, 78, 76, 0, 74, 0
      ],
      breakdownArp: [74, 78, 81, 78, 72, 76, 79, 76, 71, 74, 79, 74, 76, 78, 81, 76]
    },
    hollywood_bowl: {
      // 132 BPM Neon Highland Synthwave Kombat (C Minor)
      bpm: 132,
      style: "mk_synthwave",
      droneRoot: 36, // C2 + G2
      chords: [
        [48, 51, 55], // Cm
        [56, 60, 63], // Ab
        [58, 62, 65], // Bb
        [55, 58, 62]  // Gm
      ],
      chordsB: [
        [48, 55, 60], // C5
        [56, 63, 68], // Ab5
        [58, 65, 70], // Bb5
        [55, 62, 67]  // G5
      ],
      bassOffsets: [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 10, 12, 7, 12],
      verseLead: [
        72, 72, 75, 0, 79, 0, 75, 74, 72, 0, 68, 0, 72, 75, 79, 0,
        82, 0, 79, 77, 75, 0, 74, 72, 74, 0, 75, 74, 72, 0, 67, 0
      ],
      chorusPipes: [
        72, 0, 75, 77, 79, 0, 77, 75, 80, 0, 79, 77, 75, 0, 74, 0,
        82, 0, 79, 77, 75, 74, 72, 70, 72, 75, 79, 77, 75, 0, 72, 0
      ],
      breakdownArp: [60, 63, 67, 72, 68, 72, 75, 72, 70, 74, 77, 74, 67, 70, 74, 70]
    },
    moy: {
      // 138 BPM Moy Highland Games Bagpipe Rave (G Mixolydian — Maximum Scottish!)
      bpm: 138,
      style: "celtic_rave",
      droneRoot: 43, // G2 + D3
      chords: [
        [55, 59, 62], // G
        [53, 57, 60], // F
        [48, 52, 55], // C
        [50, 54, 57]  // D
      ],
      chordsB: [
        [55, 62, 67], // G5
        [53, 60, 65], // F5
        [55, 62, 67], // G5
        [50, 57, 62]  // D5
      ],
      bassOffsets: [0, 0, 12, 0, 7, 0, 12, 7, 0, 0, 12, 0, 10, 0, 7, 5],
      verseLead: [
        79, 79, 81, 83, 86, 0, 83, 79, 77, 0, 79, 81, 79, 0, 74, 0,
        76, 79, 81, 79, 74, 0, 71, 74, 76, 0, 79, 81, 83, 0, 79, 0
      ],
      chorusPipes: [
        79, 83, 86, 0, 84, 83, 81, 79, 77, 81, 84, 0, 83, 81, 79, 0,
        86, 0, 84, 83, 81, 79, 77, 74, 79, 81, 83, 81, 79, 0, 74, 0
      ],
      breakdownArp: [67, 71, 74, 79, 65, 69, 72, 77, 60, 64, 67, 72, 62, 66, 69, 74]
    },
    warehouse: {
      // 142 BPM Warehouse Industrial Metal-Pipes Boss Theme (E Phrygian / Minor)
      bpm: 142,
      style: "mk_highland",
      droneRoot: 40, // E2 + B2
      chords: [
        [52, 55, 59], // Em
        [53, 57, 60], // F (Phrygian tension!)
        [55, 59, 62], // G
        [50, 53, 57]  // Dm
      ],
      chordsB: [
        [52, 59, 64], // E5
        [53, 60, 65], // F5
        [57, 64, 69], // A5
        [59, 66, 71]  // B5
      ],
      bassOffsets: [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 7, 0, 5, 1],
      verseLead: [
        64, 64, 65, 64, 71, 64, 72, 71, 64, 64, 67, 65, 64, 0, 62, 0,
        69, 69, 71, 72, 76, 0, 74, 72, 71, 0, 67, 65, 64, 0, 59, 0
      ],
      chorusPipes: [
        76, 0, 77, 76, 74, 0, 71, 74, 76, 0, 79, 77, 76, 0, 71, 0,
        83, 0, 81, 79, 76, 0, 74, 71, 72, 74, 76, 74, 71, 0, 76, 0
      ],
      breakdownArp: [64, 65, 71, 65, 64, 67, 71, 67, 69, 71, 76, 71, 74, 71, 67, 65]
    },
    ending: {
      // 112 BPM Triumphant Scottish Highland Arcade Champion Credits (A Major)
      bpm: 112,
      style: "celtic_rave",
      droneRoot: 45,
      chords: [
        [57, 61, 64],
        [52, 56, 59],
        [54, 57, 61],
        [50, 54, 57]
      ],
      chordsB: [
        [57, 64, 69],
        [50, 57, 62],
        [52, 59, 64],
        [57, 64, 69]
      ],
      bassOffsets: [0, 0, 7, 0, 12, 0, 7, 0, 0, 0, 7, 0, 12, 0, 7, 5],
      verseLead: [
        69, 0, 73, 76, 81, 0, 76, 73, 76, 0, 74, 73, 71, 0, 69, 0,
        74, 0, 76, 78, 81, 0, 78, 76, 73, 0, 76, 73, 69, 0, 0, 0
      ],
      chorusPipes: [
        81, 0, 78, 76, 73, 0, 76, 78, 81, 0, 83, 81, 76, 0, 0, 0,
        78, 0, 81, 83, 85, 0, 83, 81, 78, 76, 73, 76, 81, 0, 0, 0
      ],
      breakdownArp: [69, 73, 76, 81, 74, 78, 81, 78, 76, 80, 83, 80, 69, 73, 76, 81]
    }
  };

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.delayNode = null;
      this.driveCurve = null;
      this.noiseBuf = null;

      this.muted = false;
      this.musicMuted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.lastBeatTime = 0;
      this.currentTrack = null;
      this.mp3Player = null;
      this.highIntensity = false;
      this.droneNodes = null;
      this.droneGain = null;
      this.announcerVoice = null;
      this._activeAnnouncer = null;
      this._announcerQueue = [];
      this._announcerPending = false;
      this._buffers = new Map();
      this._bufferPromises = new Map();
      this._foleyPreloaded = false;
      this._preloadedVoicePacks = new Set();
      this._lastFoleyIdx = {};
      this._lastVoiceIdx = {};
      this._lastVoiceMs = { 0: 0, 1: 0 };
      this._activeVoiceSrc = { 0: null, 1: null };
      this._initVoices();
    }

    _initVoices() {
      if (!window.speechSynthesis) return;
      const pickBest = () => {
        const voices = window.speechSynthesis.getVoices() || [];
        if (!voices.length) return;
        const priorities = [
          (v) => /ryan.*natural/i.test(v.name),
          (v) => /george.*natural/i.test(v.name),
          (v) => /natural/i.test(v.name) && /en-/i.test(v.lang),
          (v) => /google uk english male/i.test(v.name),
          (v) => /en-gb/i.test(v.lang)
        ];
        for (const test of priorities) {
          const found = voices.find(test);
          if (found) { this.announcerVoice = found; return; }
        }
        this.announcerVoice = voices.find((v) => /en/i.test(v.lang)) || voices[0];
      };
      pickBest();
      window.speechSynthesis.onvoiceschanged = pickBest;
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        this.ctx = ctx;

        // Master Dynamics Compressor for studio punch & zero clipping
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.005;
        comp.release.value = 0.15;
        comp.connect(ctx.destination);
        this.master = comp;

        // Dedicated Music Bus with warm low-pass & subtle stereo echo send
        const musicGain = ctx.createGain();
        musicGain.gain.value = 0.72;
        const musicLP = ctx.createBiquadFilter();
        musicLP.type = "lowpass";
        musicLP.frequency.value = 5400;
        musicGain.connect(musicLP);
        musicLP.connect(comp);
        this.musicBus = musicGain;
        this._preloadFoley();

        // Subtle echo bus for leads & pads
        const delay = ctx.createDelay(0.5);
        delay.delayTime.value = 0.24;
        const fb = ctx.createGain();
        fb.gain.value = 0.26;
        const wet = ctx.createGain();
        wet.gain.value = 0.22;
        const delayLP = ctx.createBiquadFilter();
        delayLP.type = "lowpass";
        delayLP.frequency.value = 2200;
        delay.connect(delayLP);
        delayLP.connect(fb);
        fb.connect(delay);
        delayLP.connect(wet);
        wet.connect(comp);
        this.delayNode = delay;

        // Reusable overdrive curve for rock guitars & industrial synths
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
          const x = (i * 2) / 256 - 1;
          curve[i] = ((3 + 18) * x * 20 * (Math.PI / 180)) / (Math.PI + 18 * Math.abs(x));
        }
        this.driveCurve = curve;

        // Reusable 1-second white noise buffer (zero GC spikes during drums/SFX!)
        const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
      if (this.ctx && this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // Synchronous iOS/Mobile AudioContext unlock + "interrupted" recovery inside user gestures
    unlockAudio() {
      if (this.muted) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      if (ctx.state !== "running") {
        ctx.resume().catch(() => {});
      }
      if (!this._iosUnlocked) {
        this._iosUnlocked = true;
        try {
          const silent = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silent;
          src.connect(ctx.destination);
          src.start(0);
        } catch (_) {}
      }
    }

    // --- MK × SCOTTISH HIGHLAND STUDIO INSTRUMENTS ---
    _playKick(ctx, t, punch = 0.42) {
      // 1. Deep 90s techno-metal sub punch
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(168, t);
      osc.frequency.exponentialRampToValueAtTime(46, t + 0.065);
      osc.frequency.exponentialRampToValueAtTime(29, t + 0.19);
      g.gain.setValueAtTime(punch, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.22);

      // 2. Sharp beater click transient (cuts cleanly on phone & laptop speakers!)
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2850;
      bp.Q.value = 1.6;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(punch * 0.48, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(this.musicBus);
      click.start(t);
      click.stop(t + 0.022);
    }

    _playSnare(ctx, t, gated = true, clapLayer = false) {
      // Snare drum body thump
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(225, t);
      osc.frequency.exponentialRampToValueAtTime(112, t + 0.075);
      og.gain.setValueAtTime(0.22, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(og);
      og.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.12);

      // 90s gated arena snare wire crack
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = gated ? 2500 : 1950;
      hp.Q.value = 0.85;
      const ng = ctx.createGain();
      const dur = gated ? 0.21 : 0.13;
      ng.gain.setValueAtTime(0.24, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.musicBus);
      if (gated) ng.connect(this.delayNode);
      n.start(t);
      n.stop(t + dur + 0.02);

      // 90s Mortal Kombat double-clap layer on Chorus beats!
      if (clapLayer) {
        [0, 0.014].forEach((off) => {
          const c = ctx.createBufferSource();
          c.buffer = this.noiseBuf;
          const cbp = ctx.createBiquadFilter();
          cbp.type = "bandpass";
          cbp.frequency.value = 1450;
          cbp.Q.value = 1.9;
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.14, t + off);
          cg.gain.exponentialRampToValueAtTime(0.001, t + off + 0.08);
          c.connect(cbp);
          cbp.connect(cg);
          cg.connect(this.musicBus);
          c.start(t + off);
          c.stop(t + off + 0.09);
        });
      }
    }

    _playHat(ctx, t, open = false, vol = 0.065) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = open ? 6200 : 8200;
      const g = ctx.createGain();
      const dur = open ? 0.16 : 0.03;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp);
      hp.connect(g);
      g.connect(this.musicBus);
      n.start(t);
      n.stop(t + dur + 0.01);
    }

    _playCrash(ctx, t, vol = 0.16) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "highpass";
      bp.frequency.value = 4600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.musicBus);
      g.connect(this.delayNode);
      n.start(t);
      n.stop(t + 0.75);
    }

    _playTom(ctx, t, freq = 115, vol = 0.28) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq * 1.45, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t + 0.16);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(g);
      g.connect(this.musicBus);
      g.connect(this.delayNode);
      osc.start(t);
      osc.stop(t + 0.21);
    }

    _playBass(ctx, t, freq, dur, style, sidechainDuck = false) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = "sawtooth";
      sub.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      sub.frequency.setValueAtTime(freq * 0.5, t);

      flt.type = "lowpass";
      flt.frequency.setValueAtTime(style === "mk_synthwave" ? 1350 : 1150, t);
      flt.frequency.exponentialRampToValueAtTime(210, t + dur);
      flt.Q.value = style === "mk_synthwave" ? 5.2 : 3.2;

      const peak = sidechainDuck ? 0.13 : 0.21;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + (sidechainDuck ? 0.032 : 0.008));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(flt);
      sub.connect(flt);
      flt.connect(g);
      g.connect(this.musicBus);
      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.02);
      sub.stop(t + dur + 0.02);
    }

    _playPowerChord(ctx, t, midiNotes, dur, palmMuted = false) {
      const flt = ctx.createBiquadFilter();
      flt.type = "bandpass";
      flt.frequency.value = palmMuted ? 950 : 1650;
      flt.Q.value = palmMuted ? 1.4 : 0.7;

      const ws = ctx.createWaveShaper();
      ws.curve = this.driveCurve;

      const g = ctx.createGain();
      const peak = palmMuted ? 0.095 : 0.078;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      flt.connect(ws);
      ws.connect(g);
      g.connect(this.musicBus);
      if (!palmMuted) g.connect(this.delayNode);

      const notes = [midiNotes[0], midiNotes[0] + 7, midiNotes[0] + 12];
      notes.forEach((m, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(m2f(m), t);
        osc.detune.value = (idx - 1) * 7;
        osc.connect(flt);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    }

    _playOrchHit(ctx, t, rootMidi) {
      // Classic 90s Mortal Kombat dramatic orchestral brass/string stab!
      const notes = [rootMidi - 12, rootMidi, rootMidi + 7, rootMidi + 12, rootMidi + 15];
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(4200, t);
      flt.frequency.exponentialRampToValueAtTime(850, t + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      flt.connect(g);
      g.connect(this.musicBus);
      g.connect(this.delayNode);
      notes.forEach((m, i) => {
        const o = ctx.createOscillator();
        o.type = i % 2 === 0 ? "sawtooth" : "square";
        o.frequency.setValueAtTime(m2f(m), t);
        o.detune.value = (i - 2) * 6;
        o.connect(flt);
        o.start(t);
        o.stop(t + 0.48);
      });
    }

    _playMKLead(ctx, t, freq, dur, vol = 0.09) {
      // 90s Arcade Mortal Kombat Detuned Supersaw Lead
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(3800, t);
      flt.frequency.exponentialRampToValueAtTime(1100, t + dur);
      flt.Q.value = 2.4;

      const ws = ctx.createWaveShaper();
      ws.curve = this.driveCurve;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      flt.connect(ws);
      ws.connect(g);
      g.connect(this.musicBus);
      g.connect(this.delayNode);

      [-11, 0, 11].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(freq, t);
        o.detune.value = det;
        o.connect(flt);
        o.start(t);
        o.stop(t + dur + 0.03);
      });
    }

    _playBagpipeLead(ctx, t, midiNote, dur, graceNote = false, vol = 0.095) {
      // Authentic Scottish Highland Bagpipe Chanter: nasal double-reed formant stack + grace-note flick!
      const freq = m2f(midiNote);
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = "sawtooth";
      o2.type = "square";

      if (graceNote) {
        const graceFreq = m2f(midiNote + 5);
        o1.frequency.setValueAtTime(graceFreq, t);
        o1.frequency.setValueAtTime(freq, t + 0.024);
        o2.frequency.setValueAtTime(graceFreq, t);
        o2.frequency.setValueAtTime(freq, t + 0.024);
      } else {
        o1.frequency.setValueAtTime(freq, t);
        o2.frequency.setValueAtTime(freq, t);
      }
      o2.detune.value = 5;

      // Dual nasal reed formant filters (gives unmistakable Highland chanter bite!)
      const f1 = ctx.createBiquadFilter();
      f1.type = "bandpass";
      f1.frequency.value = 1050;
      f1.Q.value = 2.2;

      const f2 = ctx.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.value = 2350;
      f2.Q.value = 2.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.setValueAtTime(vol * 0.9, t + Math.max(0.02, dur * 0.78));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      o1.connect(f1);
      o1.connect(f2);
      o2.connect(f2);
      f1.connect(g);
      f2.connect(g);
      g.connect(this.musicBus);
      g.connect(this.delayNode);

      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.03);
      o2.stop(t + dur + 0.03);
    }

    _startDrone(ctx, rootMidi) {
      this._stopDrone();
      const g = ctx.createGain();
      g.gain.value = 0.0001; // Swells in smoothly during Chorus & Climax!
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 620;
      lp.Q.value = 1.6;
      lp.connect(g);
      g.connect(this.musicBus);

      const oscs = [rootMidi, rootMidi + 7, rootMidi - 12].map((m, idx) => {
        const o = ctx.createOscillator();
        o.type = idx === 2 ? "triangle" : "sawtooth";
        o.frequency.value = m2f(m);
        o.detune.value = (idx - 1) * 4;
        o.connect(lp);
        o.start();
        return o;
      });
      this.droneNodes = oscs;
      this.droneGain = g;
    }

    _stopDrone() {
      if (this.droneNodes) {
        this.droneNodes.forEach((o) => { try { o.stop(); } catch (_) {} });
        this.droneNodes = null;
      }
      this.droneGain = null;
    }

    setMusicIntensity(high) {
      this.highIntensity = Boolean(high);
    }

    // --- LAYERED STUDIO COMBAT SFX HELPERS ---
    _whoosh(ctx, t, dur, fStart, fPeak, fEnd, vol) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(fStart, t);
      bp.frequency.exponentialRampToValueAtTime(fPeak, t + dur * 0.42);
      bp.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    _punchImpact(ctx, t, heavy = false) {
      const jitter = 0.92 + Math.random() * 0.16;
      const dur = heavy ? 0.26 : 0.14;

      // 1. Sub-bass chest thump
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime((heavy ? 185 : 155) * jitter, t);
      sub.frequency.exponentialRampToValueAtTime(heavy ? 32 : 44, t + dur);
      sg.gain.setValueAtTime(heavy ? 0.65 : 0.46, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + dur);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(t);
      sub.stop(t + dur + 0.02);

      // 2. Overdriven bone/meat crunch transient
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime((heavy ? 780 : 1150) * jitter, t);
      bp.Q.value = 1.4;
      const ws = ctx.createWaveShaper();
      ws.curve = this.driveCurve;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(heavy ? 0.55 : 0.36, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.16 : 0.08));
      crunch.connect(bp);
      bp.connect(ws);
      ws.connect(cg);
      cg.connect(this.master);
      crunch.start(t);
      crunch.stop(t + 0.18);

      // 3. Sharp high-frequency slap crack
      const slap = ctx.createBufferSource();
      slap.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = heavy ? 2200 : 3200;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(heavy ? 0.34 : 0.22, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      slap.connect(hp);
      hp.connect(hg);
      hg.connect(this.master);
      slap.start(t);
      slap.stop(t + 0.05);
    }

    _metallicRing(ctx, t, baseFreq, dur, vol, sendEcho = true) {
      const ratios = [1.0, 1.41, 1.73, 2.24, 2.91];
      ratios.forEach((r, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(baseFreq * r, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * r * 0.96, t + dur);
        const amp = (vol / (idx + 1)) * 0.7;
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur * (1 - idx * 0.12));
        osc.connect(g);
        g.connect(this.master);
        if (sendEcho && this.delayNode) g.connect(this.delayNode);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      });
    }

    // --- ZERO-LATENCY WEB AUDIO FOLEY & VOICE BUFFER POOL ---
    _loadBuffer(url) {
      if (!url || !this.ctx) return Promise.resolve(null);
      if (this._buffers.has(url)) return Promise.resolve(this._buffers.get(url));
      if (this._bufferPromises.has(url)) return this._bufferPromises.get(url);

      const p = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr) : null))
        .then((buf) => {
          this._buffers.set(url, buf || null);
          return buf || null;
        })
        .catch(() => {
          this._buffers.set(url, null);
          return null;
        });
      this._bufferPromises.set(url, p);
      return p;
    }

    _preloadFoley() {
      if (this._foleyPreloaded || !this.ctx) return;
      this._foleyPreloaded = true;
      const foleyUrls = [
        "assets/audio/sfx/hit_1.mp3", "assets/audio/sfx/hit_2.mp3", "assets/audio/sfx/hit_3.mp3", "assets/audio/sfx/hit_4.mp3",
        "assets/audio/sfx/hit_heavy_1.mp3", "assets/audio/sfx/hit_heavy_2.mp3", "assets/audio/sfx/hit_heavy_3.mp3", "assets/audio/sfx/hit_heavy_4.mp3",
        "assets/audio/sfx/whoosh_1.mp3", "assets/audio/sfx/whoosh_2.mp3", "assets/audio/sfx/whoosh_3.mp3",
        "assets/audio/sfx/grab_1.mp3", "assets/audio/sfx/grab_2.mp3",
        "assets/audio/sfx/body_fall_1.mp3", "assets/audio/sfx/body_fall_2.mp3"
      ];
      for (const u of foleyUrls) this._loadBuffer(u);
      // Optional TTS cameo/callout clips — add clip names here once generated in assets/audio/announcer/
      // (avoids 404 console spam until bonktastic.wav, counter.wav, wall_bounce.wav, anti_air.wav exist)
      this._optionalAnnouncerClips = new Set(["bonktastic", "counter", "wall_bounce", "anti_air"]);
      for (const name of this._optionalAnnouncerClips) {
        this._loadBuffer(`assets/audio/announcer/${name}.wav`);
      }
    }

    playOptionalClip(name) {
      if (this.muted || !this.ctx || !this.master) return false;
      const url = `assets/audio/announcer/${name}.wav`;
      const buf = this._buffers.get(url);
      if (!buf) return false;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = 1.0;
      src.connect(g);
      g.connect(this.master);
      src.start();
      return true;
    }

    playBonktastic() {
      if (this.muted || !this.ctx || !this.master) return;
      if (this.playOptionalClip("bonktastic")) return;
      // Snappy cheeky Web Audio arcade cameo stinger (upward pitch chirp + bright chime)
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.17);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.23);

      // Bright harmonic sparkle chime
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = "sine";
      chime.frequency.setValueAtTime(1568, now + 0.08);
      chime.frequency.exponentialRampToValueAtTime(2093, now + 0.24);
      cg.gain.setValueAtTime(0.001, now + 0.08);
      cg.gain.linearRampToValueAtTime(0.18, now + 0.11);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      chime.connect(cg);
      cg.connect(this.master);
      chime.start(now + 0.08);
      chime.stop(now + 0.35);
    }

    _playFoley(groupKey, urls, gainVal = 0.9, pitchMin = 0.94, pitchMax = 1.06) {
      if (!this.ctx || !this.master) return false;
      const ready = [];
      for (let i = 0; i < urls.length; i++) {
        const b = this._buffers.get(urls[i]);
        if (b) ready.push({ idx: i, buf: b });
      }
      if (!ready.length) return false;
      const last = this._lastFoleyIdx[groupKey];
      const pool = ready.length > 1 ? ready.filter((x) => x.idx !== last) : ready;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this._lastFoleyIdx[groupKey] = pick.idx;

      const src = this.ctx.createBufferSource();
      src.buffer = pick.buf;
      src.playbackRate.value = pitchMin + Math.random() * (pitchMax - pitchMin);
      const g = this.ctx.createGain();
      g.gain.value = gainVal;
      src.connect(g);
      g.connect(this.master);
      src.start(this.ctx.currentTime);
      return true;
    }

    _voiceManifest(voiceType) {
      if (voiceType === "male") {
        return {
          hit: ["hit_1", "hit_2", "hit_3", "hit_4"],
          heavy: ["heavy_1", "heavy_2"],
          ko: ["ko_1", "ko_2"],
          attack: ["attack_1", "attack_2", "attack_3", "attack_4"]
        };
      }
      if (voiceType === "female") {
        return {
          hit: ["hit_1", "hit_2", "hit_3"],
          heavy: ["heavy_1", "heavy_2"],
          ko: ["ko_1", "ko_2"],
          attack: ["attack_1", "attack_2"]
        };
      }
      if (voiceType === "dog") {
        return {
          hit: ["hit_1", "hit_2"],
          heavy: ["heavy_1", "heavy_2"],
          ko: ["ko_1"],
          attack: ["attack_1", "attack_2"]
        };
      }
      return null;
    }

    preloadVoicePack(voiceType) {
      if (!voiceType) return;
      const ctx = this._ensureCtx();
      if (!ctx || this._preloadedVoicePacks.has(voiceType)) return;
      this._preloadedVoicePacks.add(voiceType);
      const man = this._voiceManifest(voiceType);
      if (!man) return;
      for (const names of Object.values(man)) {
        for (const n of names) {
          this._loadBuffer(`assets/audio/voices/${voiceType}/${n}.mp3`);
        }
      }
    }

    playVoice(slot, voiceType, kind, basePitch = 1.0) {
      if (this.muted || !voiceType) return;
      const ctx = this._ensureCtx();
      if (!ctx || !this.master) return;
      if (!this._preloadedVoicePacks.has(voiceType)) this.preloadVoicePack(voiceType);

      const nowMs = performance.now();
      if (kind !== "ko" && nowMs - (this._lastVoiceMs[slot] || 0) < 160) return;

      const man = this._voiceManifest(voiceType);
      const names = man && man[kind] ? man[kind] : [];
      if (!names.length) return;

      const ready = [];
      for (let i = 0; i < names.length; i++) {
        const url = `assets/audio/voices/${voiceType}/${names[i]}.mp3`;
        const b = this._buffers.get(url);
        if (b) ready.push({ idx: i, buf: b });
      }
      if (!ready.length) return;

      const key = `${slot}:${kind}`;
      const last = this._lastVoiceIdx[key];
      const pool = ready.length > 1 ? ready.filter((x) => x.idx !== last) : ready;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this._lastVoiceIdx[key] = pick.idx;
      this._lastVoiceMs[slot] = nowMs;

      // Stop any previous voice playing on this same fighter slot so voices never overlap themselves!
      if (this._activeVoiceSrc[slot]) {
        try { this._activeVoiceSrc[slot].stop(); } catch (_) {}
        this._activeVoiceSrc[slot] = null;
      }

      const src = ctx.createBufferSource();
      src.buffer = pick.buf;
      src.playbackRate.value = Math.max(0.65, Math.min(1.45, basePitch * (0.95 + Math.random() * 0.10)));
      const g = ctx.createGain();
      g.gain.value = kind === "ko" ? 1.0 : kind === "heavy" ? 0.92 : kind === "attack" ? 0.72 : 0.85;
      src.connect(g);
      g.connect(this.master);
      this._activeVoiceSrc[slot] = src;
      src.onended = () => {
        if (this._activeVoiceSrc[slot] === src) this._activeVoiceSrc[slot] = null;
      };
      src.start(ctx.currentTime);
    }

    // --- STUDIO COMBAT SFX ---
    play(name) {
      if (this.muted) return;
      // 60ms per-SFX debounce prevents identical rollback audio echoes in Online 2P!
      const nowMs = performance.now();
      if (!this._lastSfxMs) this._lastSfxMs = {};
      if (this._lastSfxMs[name] && nowMs - this._lastSfxMs[name] < 60) return;
      this._lastSfxMs[name] = nowMs;

      const ctx = this._ensureCtx();
      if (!ctx) return;

      const now = ctx.currentTime;
      switch (name) {
        case "whoosh":
          if (!this._playFoley("whoosh", ["assets/audio/sfx/whoosh_1.mp3", "assets/audio/sfx/whoosh_2.mp3", "assets/audio/sfx/whoosh_3.mp3"], 0.62, 0.96, 1.08)) {
            this._whoosh(ctx, now, 0.11, 520, 1850, 420, 0.22);
          }
          break;
        case "whooshHeavy":
          if (!this._playFoley("whooshHeavy", ["assets/audio/sfx/whoosh_1.mp3", "assets/audio/sfx/whoosh_2.mp3", "assets/audio/sfx/whoosh_3.mp3"], 0.82, 0.80, 0.92)) {
            this._whoosh(ctx, now, 0.19, 320, 1250, 240, 0.34);
            this._tone(ctx, now, 130, 62, 0.14, "sine", 0.16);
          }
          break;
        case "hit":
          if (this._playFoley("hit", ["assets/audio/sfx/hit_1.mp3", "assets/audio/sfx/hit_2.mp3", "assets/audio/sfx/hit_3.mp3", "assets/audio/sfx/hit_4.mp3"], 0.92, 0.94, 1.06)) {
            this._tone(ctx, now, 115, 42, 0.08, "sine", 0.20);
          } else {
            this._punchImpact(ctx, now, false);
          }
          break;
        case "hitHeavy":
          if (this._playFoley("hitHeavy", ["assets/audio/sfx/hit_heavy_1.mp3", "assets/audio/sfx/hit_heavy_2.mp3", "assets/audio/sfx/hit_heavy_3.mp3", "assets/audio/sfx/hit_heavy_4.mp3"], 1.0, 0.94, 1.05)) {
            this._tone(ctx, now, 110, 28, 0.14, "sine", 0.30);
          } else {
            this._punchImpact(ctx, now, true);
          }
          break;
        case "grab":
          if (!this._playFoley("grab", ["assets/audio/sfx/grab_1.mp3", "assets/audio/sfx/grab_2.mp3"], 0.88, 0.95, 1.06)) {
            this._whoosh(ctx, now, 0.07, 1100, 1800, 650, 0.25);
          }
          break;
        case "bodyFall":
          if (!this._playFoley("bodyFall", ["assets/audio/sfx/body_fall_1.mp3", "assets/audio/sfx/body_fall_2.mp3"], 0.94, 0.94, 1.06)) {
            this._tone(ctx, now, 95, 28, 0.18, "sine", 0.38);
          }
          break;
        case "block":
          // Tight leather/guard thud + crisp woody tap (zero harsh beep!)
          this._tone(ctx, now, 220, 95, 0.075, "triangle", 0.32);
          this._whoosh(ctx, now, 0.055, 1600, 2400, 900, 0.24);
          break;
        case "jump":
          this._whoosh(ctx, now, 0.13, 280, 960, 480, 0.16);
          this._tone(ctx, now, 135, 290, 0.09, "sine", 0.12);
          break;
        case "projectile":
          this._whoosh(ctx, now, 0.22, 400, 2600, 620, 0.28);
          this._tone(ctx, now, 320, 110, 0.2, "sawtooth", 0.18);
          break;
        case "teleport":
          this._whoosh(ctx, now, 0.18, 2800, 900, 220, 0.26);
          this._tone(ctx, now, 880, 140, 0.16, "sine", 0.18);
          break;
        case "gong":
          // Resonant bronze temple gong + deep sub swell
          this._tone(ctx, now, 92, 68, 1.35, "sine", 0.42);
          this._metallicRing(ctx, now, 138, 1.45, 0.34, true);
          this._whoosh(ctx, now, 0.24, 900, 2400, 600, 0.18);
          break;
        case "vsClash":
          this._punchImpact(ctx, now, true);
          this._metallicRing(ctx, now, 420, 0.65, 0.3, true);
          this._whoosh(ctx, now, 0.3, 600, 3200, 500, 0.26);
          break;
        case "round1": this._announceClip("round1", "Round one!"); break;
        case "round2": this._announceClip("round2", "Round two!"); break;
        case "finalRound": this._announceClip("final_round", "Final round!"); break;
        case "fight": this._announceClip("fight", "Fight!"); break;
        case "finishHim":
          this._tone(ctx, now, 84, 46, 0.95, "sawtooth", 0.26);
          this._metallicRing(ctx, now, 110, 0.9, 0.22, true);
          this._announceClip("finish_him", "Finish him!");
          break;
        case "finishHer":
          this._tone(ctx, now, 84, 46, 0.95, "sawtooth", 0.26);
          this._metallicRing(ctx, now, 110, 0.9, 0.22, true);
          this._announceClip("finish_her", "Finish her!");
          break;
        case "practiceMode": this._announceClip("practice_mode", "Practice mode!"); break;
        case "challengerEntered":
          this._tone(ctx, now, 92, 68, 1.35, "sine", 0.38);
          this._metallicRing(ctx, now, 138, 1.35, 0.28, true);
          this._announceClip("challenger_entered", "A contestant has entered the arena!");
          break;
        case "newFighterUnlocked":
          this._tone(ctx, now, 92, 68, 1.35, "sine", 0.42);
          this._metallicRing(ctx, now, 138, 1.45, 0.32, true);
          this._announceClip("new_fighter_unlocked", "New fighter unlocked!");
          break;
        case "fatality":
          this._tone(ctx, now, 72, 34, 1.25, "sawtooth", 0.32);
          this._metallicRing(ctx, now, 98, 1.2, 0.28, true);
          this._announceClip("fatality", "Fatality!");
          break;
        case "fatalityHit":
          this._punchImpact(ctx, now, true);
          this._punchImpact(ctx, now + 0.05, true);
          this._tone(ctx, now, 120, 22, 0.55, "sine", 0.65);
          break;
        case "ko":
          this._punchImpact(ctx, now, true);
          this._tone(ctx, now, 125, 34, 0.65, "sine", 0.45);
          break;
        case "whistle":
          this._tone(ctx, now, 1720, 2480, 0.13, "sine", 0.16);
          this._tone(ctx, now + 0.13, 2480, 1940, 0.11, "sine", 0.13);
          break;
        case "bark":
          this._tone(ctx, now + 0.06, 380, 175, 0.09, "sawtooth", 0.22);
          this._whoosh(ctx, now + 0.06, 0.08, 900, 1600, 600, 0.18);
          this._tone(ctx, now + 0.19, 430, 195, 0.1, "sawtooth", 0.24);
          break;
        case "forkliftBeep":
          this._tone(ctx, now, 1180, 1180, 0.14, "square", 0.14);
          break;
        case "engineRev":
          this._tone(ctx, now, 52, 128, 0.65, "sawtooth", 0.26);
          this._whoosh(ctx, now, 0.58, 180, 520, 240, 0.22);
          break;
        case "superFlash":
          // Cinematic bass drop + rising power-chord shimmer
          this._tone(ctx, now, 160, 38, 0.42, "sine", 0.55);
          this._metallicRing(ctx, now, 330, 0.55, 0.26, true);
          this._whoosh(ctx, now, 0.34, 400, 3800, 900, 0.32);
          break;
        case "nailgun":
          // Pneumatic PSSH-THWACK!
          this._whoosh(ctx, now, 0.05, 2200, 5200, 1800, 0.32);
          this._tone(ctx, now, 680, 140, 0.055, "triangle", 0.28);
          break;
        case "motoRev":
          this._tone(ctx, now, 68, 220, 0.42, "sawtooth", 0.3);
          this._tone(ctx, now + 0.42, 220, 165, 0.24, "sawtooth", 0.26);
          this._tone(ctx, now + 0.66, 165, 310, 0.42, "sawtooth", 0.32);
          this._whoosh(ctx, now, 0.95, 220, 780, 380, 0.22);
          break;
        case "saberThrow":
          this._tone(ctx, now, 115, 165, 0.28, "sawtooth", 0.18);
          this._tone(ctx, now + 0.12, 165, 95, 0.35, "sawtooth", 0.16);
          break;
        case "forceLightning":
          for (let i = 0; i < 4; i++) {
            this._whoosh(ctx, now + i * 0.09, 0.08, 1800, 6200, 2200, 0.28);
            this._tone(ctx, now + i * 0.09, 240 + i * 90, 95, 0.09, "sawtooth", 0.16);
          }
          break;
        case "cadLock":
          this._tone(ctx, now, 1560, 2120, 0.065, "sine", 0.16);
          this._tone(ctx, now + 0.06, 2120, 2640, 0.06, "triangle", 0.12);
          break;
        case "cashRegister":
          this._whoosh(ctx, now, 0.06, 1800, 4200, 1500, 0.2);
          this._metallicRing(ctx, now + 0.05, 1568, 0.45, 0.28, true);
          break;
        case "splat":
          this._whoosh(ctx, now, 0.16, 1400, 520, 180, 0.38);
          this._tone(ctx, now, 210, 52, 0.14, "sine", 0.3);
          break;
        case "kickBall":
          this._tone(ctx, now, 165, 46, 0.12, "sine", 0.48);
          this._whoosh(ctx, now, 0.06, 700, 1600, 400, 0.26);
          break;
        case "metalHit":
          // Heavy sheet-metal dent crunch + glass crackle
          this._tone(ctx, now, 145, 42, 0.14, "triangle", 0.44);
          this._metallicRing(ctx, now, 420 + Math.random() * 140, 0.22, 0.24, false);
          this._noiseBurst(ctx, now, 0.08, 3600, 0.26);
          break;
        case "alarmChirp":
          // Classic car-alarm double-chirp!
          this._tone(ctx, now, 2240, 2680, 0.075, "square", 0.13);
          this._tone(ctx, now + 0.11, 2240, 2680, 0.075, "square", 0.13);
          break;
        case "hooverBeep":
          // Hilti VC 2D-22 clogged-filter high-pitch warning beep + plastic thud
          this._tone(ctx, now, 1980, 1980, 0.085, "square", 0.12);
          this._tone(ctx, now, 190, 68, 0.09, "sine", 0.34);
          break;
        case "crowdCheer":
          this._whoosh(ctx, now, 0.85, 650, 2100, 900, 0.28);
          break;
        case "panClang":
          // Resonant cast-iron / steel parry & frying-pan clang!
          this._metallicRing(ctx, now, 620, 0.62, 0.42, true);
          this._whoosh(ctx, now, 0.08, 2200, 4800, 1800, 0.28);
          break;
      }
    }

    // --- STUDIO ANNOUNCER CLIPS ---
    isAnnouncing() {
      return !!this._activeAnnouncer || !!this._announcerPending || (this._announcerQueue && this._announcerQueue.length > 0);
    }

    _playClipSequence(clipIds, onDone, fallbackText, queueIfBusy = false) {
      if (FG.Diag) {
        FG.Diag.log("AUDIO", `ANNOUNCE clips=[${clipIds.join(",")}] queueIfBusy=${queueIfBusy} busy=${!!(this._activeAnnouncer || this._announcerPending)}`);
      }
      if (this.muted) {
        if (onDone) setTimeout(onDone, 600);
        return;
      }
      if (queueIfBusy && (this._activeAnnouncer || this._announcerPending)) {
        this._announcerQueue.push({ clipIds, onDone, fallbackText });
        return;
      }
      this._announcerQueue = [];
      if (this._announcerPendingTimer) {
        clearTimeout(this._announcerPendingTimer);
        this._announcerPendingTimer = null;
      }
      this._announcerPending = false;
      if (this._activeAnnouncer) {
        try { this._activeAnnouncer.pause(); } catch (_) {}
        this._activeAnnouncer = null;
      }
      if (this._activeAnnouncerSource) {
        try { this._activeAnnouncerSource.stop(); } catch (_) {}
        this._activeAnnouncerSource = null;
      }
      this._runClipSequence(clipIds, onDone, fallbackText);
    }

    _runClipSequence(clipIds, onDone, fallbackText) {
      let idx = 0;
      if (this.mp3Player) this.mp3Player.volume = 0.24;
      if (this.musicBus && this.ctx) {
        this.musicBus.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.05);
      }
      const finishSeq = () => {
        this._activeAnnouncer = null;
        this._activeAnnouncerSource = null;
        if (this.mp3Player) this.mp3Player.volume = 0.56;
        if (this.musicBus && this.ctx) {
          this.musicBus.gain.setTargetAtTime(0.76, this.ctx.currentTime, 0.08);
        }
        if (onDone) setTimeout(onDone, 240);
        if (this._announcerQueue.length > 0) {
          const next = this._announcerQueue.shift();
          this._announcerPending = true;
          this._announcerPendingTimer = setTimeout(() => {
            this._announcerPending = false;
            this._announcerPendingTimer = null;
            this._runClipSequence(next.clipIds, next.onDone, next.fallbackText);
          }, 140);
        }
      };
      const playNext = () => {
        if (idx >= clipIds.length) {
          finishSeq();
          return;
        }
        const id = clipIds[idx++];
        const url = `assets/audio/announcer/${id}.wav`;

        // Prefer Web Audio AudioBuffer when AudioContext is running (iOS Safari never blocks chained BufferSources!)
        if (this.ctx && this.master && this.ctx.state === "running") {
          let done = false;
          let watchdog = null;
          const finishClip = (useFallback) => {
            if (done) return;
            done = true;
            if (watchdog) { clearTimeout(watchdog); watchdog = null; }
            this._activeAnnouncerSource = null;
            if (useFallback && fallbackText) this._speak(fallbackText, 0.78, 0.92, finishSeq);
            else if (useFallback) finishSeq();
            else playNext();
          };
          watchdog = setTimeout(() => {
            if (this._activeAnnouncerSource) {
              try { this._activeAnnouncerSource.stop(); } catch (_) {}
            }
            finishClip(false);
          }, 3400);
          this._loadBuffer(url).then((buf) => {
            if (done) return;
            if (!buf || !this.ctx || !this.master) {
              finishClip(true);
              return;
            }
            try {
              const src = this.ctx.createBufferSource();
              src.buffer = buf;
              const g = this.ctx.createGain();
              g.gain.value = 1.0;
              src.connect(g);
              g.connect(this.master);
              this._activeAnnouncerSource = src;
              src.onended = () => finishClip(false);
              src.start(0);
            } catch (_) {
              finishClip(true);
            }
          }).catch(() => finishClip(true));
          return;
        }

        const audio = new Audio(url);
        audio.volume = 1.0;
        this._activeAnnouncer = audio;
        let done = false;
        let watchdog = null;
        const nextOrFinish = (useFallback) => {
          if (done) return;
          done = true;
          if (watchdog) { clearTimeout(watchdog); watchdog = null; }
          if (this._activeAnnouncer === audio) this._activeAnnouncer = null;
          if (useFallback && fallbackText) this._speak(fallbackText, 0.78, 0.92, finishSeq);
          else if (useFallback) finishSeq();
          else playNext();
        };
        // Mobile Safari/Chrome safety watchdog: never let a stalled <audio> clip soft-lock ROUND_END!
        watchdog = setTimeout(() => {
          try { audio.pause(); } catch (_) {}
          nextOrFinish(false);
        }, 3200);
        audio.onended = () => nextOrFinish(false);
        audio.onerror = () => nextOrFinish(true);
        audio.play().catch(() => nextOrFinish(true));
      };
      playNext();
    }

    _announceClip(clipId, fallbackText) { this._playClipSequence([clipId], null, fallbackText, false); }
    announceClip(clipId) { this._playClipSequence([clipId], null, "", false); }
    announceSequence(clipIds, onDone, queueIfBusy = false) { this._playClipSequence(clipIds, onDone, "", queueIfBusy); }

    _spokenName(name) {
      const map = { REAGAN: "Reegan", BOB: "Bob", CHRIS: "Chris", BERNIE: "Bernie", DEBORAH: "Deborah", NEIL: "Neil" };
      return map[String(name || "").toUpperCase()] || name;
    }

    announceMatchup(p1Name, p2Name, onDone) {
      const id1 = String(p1Name || "").toLowerCase();
      const id2 = String(p2Name || "").toLowerCase();
      this._playClipSequence([id1, "versus", id2], onDone, `${this._spokenName(p1Name)} versus ${this._spokenName(p2Name)}`, false);
    }

    announceWinner(name, flawless = false, queueIfBusy = true) {
      const id = String(name || "").toLowerCase();
      const seq = flawless ? [id, "wins", "flawless_victory"] : [id, "wins"];
      this._playClipSequence(seq, null, `${this._spokenName(name)}, wins!`, queueIfBusy);
    }

    // --- MUSIC ENGINE (Studio MP3/OGG Tracks + Auto-Ducking + Fallback Synth) ---
    startStageMusic(trackId) {
      if (this.currentTrack === trackId && (this.musicTimer || this.mp3Player)) return;
      this.stopMusic();
      this.currentTrack = trackId;
      if (this.musicMuted || this.muted) return;

      const mp3 = new Audio(`assets/audio/music/${trackId}.mp3`);
      mp3.loop = true;
      mp3.volume = 0.56;
      let settled = false;
      mp3.oncanplaythrough = () => {
        if (settled) return;
        settled = true;
        if (this.currentTrack === trackId && !this.musicMuted && !this.muted) {
          this.stopSynthOnly();
          this.mp3Player = mp3;
          mp3.play().catch(() => {
            if (this.currentTrack === trackId) this._startSynthTrack(trackId);
          });
        }
      };
      mp3.onerror = () => {
        if (settled) return;
        settled = true;
        if (this.currentTrack === trackId && !this.musicMuted && !this.muted) {
          this._startSynthTrack(trackId);
        }
      };
      // If browser blocks preload or takes > 1.2s without loading, fall back to synth cleanly
      setTimeout(() => {
        if (!settled && this.currentTrack === trackId && !this.mp3Player && !this.musicTimer) {
          this._startSynthTrack(trackId);
        }
      }, 1200);
    }

    _startSynthTrack(trackId) {
      if (this.musicTimer || this.musicMuted || this.muted) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const tr = TRACKS[trackId] || TRACKS.bonk;
      const stepSec = 60 / tr.bpm / 4; // 16th-note step duration
      this.musicStep = 0;
      this._startDrone(ctx, tr.droneRoot || 45);

      const tick = () => {
        if (this.musicMuted || this.muted || !this.ctx) return;
        const t = this.ctx.currentTime + 0.02;
        const step256 = this.musicStep % 256; // 16-bar full song cycle!
        const section = Math.floor(step256 / 64); // 0=Verse, 1=Chorus, 2=Breakdown, 3=Climax
        const step64 = step256 % 64;
        const bar = Math.floor(step64 / 16); // 0..3 within section
        const s16 = step64 % 16; // 0..15 within bar

        const isChorus = section === 1 || section === 3 || this.highIntensity;
        const isBreakdown = section === 2 && !this.highIntensity;
        const chords = isChorus && tr.chordsB ? tr.chordsB : tr.chords;
        const chord = chords[bar];
        const root = chord[0];

        // Smoothly swell authentic Scottish bagpipe drone during Chorus / Breakdown / Climax
        if (this.droneGain && s16 === 0) {
          const targetDrone =
            section === 3 || this.highIntensity ? 0.036 : section === 1 || section === 2 ? 0.026 : 0.008;
          this.droneGain.gain.setTargetAtTime(targetDrone, t, 0.25);
        }

        // Section transition Crash Cymbal & 90s MK Orchestra Hit!
        if (step64 === 0) {
          this._playCrash(this.ctx, t, isChorus ? 0.2 : 0.13);
          if (section === 1 || section === 3) {
            this._playOrchHit(this.ctx, t, root);
          }
        }

        // 1. Drums — 90s Mortal Kombat Four-on-the-Floor + Highland War-Drum Fills!
        const isFillBar = bar === 3 && s16 >= 12;
        if (isFillBar) {
          // Rolling Highland war-drum tom fill into the next section!
          const tomPitch = [148, 130, 108, 86][s16 - 12];
          this._playTom(this.ctx, t, tomPitch, 0.28);
          if (s16 === 12 || s16 === 14) this._playSnare(this.ctx, t, true, false);
        } else if (isBreakdown) {
          // Tribal Highland War-Drum Breakdown cadence
          if (s16 === 0 || s16 === 3 || s16 === 6 || s16 === 10) {
            this._playKick(this.ctx, t, 0.4);
            if (s16 === 0) this.lastBeatTime = performance.now();
          }
          if (s16 === 4 || s16 === 12 || (bar === 3 && s16 % 2 === 0)) {
            this._playSnare(this.ctx, t, true, false);
          }
          if (s16 === 2 || s16 === 8 || s16 === 14) {
            this._playTom(this.ctx, t, s16 === 8 ? 96 : 122, 0.2);
          }
        } else {
          // Full-throttle MK Techno-Metal beat!
          const isKick =
            s16 === 0 ||
            s16 === 4 ||
            s16 === 8 ||
            s16 === 12 ||
            (isChorus && (s16 === 14 || s16 === 10));
          if (isKick) {
            this._playKick(this.ctx, t, isChorus ? 0.44 : 0.36);
            if (s16 % 4 === 0) this.lastBeatTime = performance.now();
          }
          if (s16 === 4 || s16 === 12) {
            this._playSnare(this.ctx, t, true, isChorus);
          }
          // Driving 16th hi-hats (extra frantic in Climax / High Intensity!)
          if (section === 3 || this.highIntensity || s16 % 2 === 0) {
            const isOpen = s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14;
            this._playHat(this.ctx, t, isOpen && s16 === 14, s16 % 4 === 2 ? 0.07 : 0.036);
          }
        }

        // 2. Crunchy Distorted Power Chords (palm-muted chugs on Verse, ringing wall on Chorus)
        if (!isBreakdown) {
          if (isChorus && (s16 === 0 || s16 === 8)) {
            this._playPowerChord(this.ctx, t, chord, stepSec * 7.2, false);
          } else if (!isChorus && (s16 === 0 || s16 === 3 || s16 === 6 || s16 === 8 || s16 === 12)) {
            this._playPowerChord(this.ctx, t, chord, stepSec * 1.6, true);
          }
        }

        // 3. Sidechain-Pumped MK Octave Techno Bassline
        const bo = tr.bassOffsets[s16];
        if (bo !== null && bo !== undefined && (!isBreakdown || s16 % 2 === 0)) {
          this._playBass(this.ctx, t, m2f(root - 12 + bo), stepSec * 1.25, tr.style, s16 % 4 === 0);
        }

        // 4. Melodic Lead Layers (MK Supersaw + Authentic Scottish Highland Bagpipe Chanter!)
        if (isBreakdown) {
          const arpNote = tr.breakdownArp[s16 % tr.breakdownArp.length];
          if (arpNote > 0) {
            this._playMKLead(this.ctx, t, m2f(arpNote), stepSec * 1.4, 0.068);
          }
        } else if (step64 % 2 === 0) {
          const idx8 = (step64 / 2) % 32;
          const vNote = tr.verseLead[idx8];
          const pNote = tr.chorusPipes[idx8];
          const grace = s16 === 0 || s16 === 8;

          if (section === 0 && !this.highIntensity) {
            // Verse: Razor-sharp 90s Mortal Kombat supersaw hook
            if (vNote > 0) this._playMKLead(this.ctx, t, m2f(vNote), stepSec * 2.1, 0.088);
          } else if (section === 1 && !this.highIntensity) {
            // Chorus: Soaring Scottish Highland Bagpipe Chanter anthem!
            if (pNote > 0) this._playBagpipeLead(this.ctx, t, pNote, stepSec * 2.6, grace, 0.105);
          } else {
            // Peak Climax / Final Round Overdrive: Bagpipe Chanter + MK Supersaw Unison!
            if (pNote > 0) {
              this._playBagpipeLead(this.ctx, t, pNote, stepSec * 2.5, grace, 0.098);
              this._playMKLead(this.ctx, t, m2f(pNote - 12), stepSec * 2.1, 0.068);
            }
          }
        }

        this.musicStep++;
      };

      tick();
      this.musicTimer = setInterval(tick, Math.round(stepSec * 1000));
    }

    stopSynthOnly() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this._stopDrone();
    }

    stopMusic() {
      this.stopSynthOnly();
      if (this.mp3Player) {
        this.mp3Player.pause();
        this.mp3Player = null;
      }
      this.currentTrack = null;
    }

    suspendForBackground() {
      if (this.currentTrack) {
        this._bgResumeTrack = this.currentTrack;
      }
      if (this.mp3Player) {
        try { this.mp3Player.pause(); } catch (_) {}
      }
      this.stopSynthOnly();
      this._announcerQueue = [];
      if (this._announcerPendingTimer) {
        clearTimeout(this._announcerPendingTimer);
        this._announcerPendingTimer = null;
      }
      this._announcerPending = false;
      if (this._activeAnnouncer) {
        try { this._activeAnnouncer.pause(); } catch (_) {}
        this._activeAnnouncer = null;
      }
      if (this._activeAnnouncerSource) {
        try { this._activeAnnouncerSource.stop(); } catch (_) {}
        this._activeAnnouncerSource = null;
      }
      if (this._activeVoiceSrc) {
        for (const k of Object.keys(this._activeVoiceSrc)) {
          try { if (this._activeVoiceSrc[k]) this._activeVoiceSrc[k].stop(); } catch (_) {}
          this._activeVoiceSrc[k] = null;
        }
      }
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeFromBackground() {
      if (this.muted) {
        this._bgResumeTrack = null;
        return;
      }
      if (this.ctx && this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }
      const track = this._bgResumeTrack;
      this._bgResumeTrack = null;
      if (!this.musicMuted && track) {
        if (this.mp3Player && this.currentTrack === track) {
          this.mp3Player.play().catch(() => {
            if (this.currentTrack === track) this._startSynthTrack(track);
          });
        } else {
          this.currentTrack = null;
          this.startStageMusic(track);
        }
      }
    }

    getBeatPulse() {
      if (!this.musicTimer || this.musicMuted || this.muted) {
        const phase = (performance.now() % 468) / 468;
        return Math.max(0, 1 - phase * 2.2);
      }
      const elapsed = performance.now() - this.lastBeatTime;
      return Math.max(0, 1 - elapsed / 240);
    }

    _tone(ctx, start, freqStart, freqEnd, dur, type, gainVal) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.master || ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    }

    _noiseBurst(ctx, start, dur, cutoff, gainVal) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.master || ctx.destination);
      noise.start(start);
      noise.stop(start + dur + 0.02);
    }

    _speak(text, pitch = 0.78, rate = 0.95, onDone = null) {
      if (this.muted || !window.speechSynthesis) {
        if (onDone) onDone();
        return;
      }
      let finished = false;
      const done = () => { if (!finished) { finished = true; if (onDone) onDone(); } };
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (this.announcerVoice) u.voice = this.announcerVoice;
        u.pitch = pitch;
        u.rate = rate;
        u.volume = 0.95;
        if (onDone) {
          u.onend = () => setTimeout(done, 300);
          u.onerror = () => setTimeout(done, 600);
          setTimeout(done, 4500);
        }
        window.speechSynthesis.speak(u);
      } catch (_) {
        if (onDone) setTimeout(done, 1000);
      }
    }
  }

  FG.SoundManager = SoundManager;
})(window.FightGame);
