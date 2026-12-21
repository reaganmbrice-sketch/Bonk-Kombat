// Studio-Grade Web Audio Music Engine (64-step arrangements, overdrive, chord pads, compressor & echo)
// + Real Announcer WAV Clips + Procedural Combat SFX + Optional MP3 drop-ins
window.FightGame = window.FightGame || {};

(function (FG) {
  // MIDI note number to Hz
  const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // Full 64-step (4-bar, 16th-note) arrangements for Title + 4 Arenas!
  const TRACKS = {
    title: {
      // 136 BPM 90s Mortal Kombat / Industrial Techno-Metal Anthem (A minor)
      bpm: 136,
      style: "industrial",
      chords: [
        [57, 60, 64], // Am
        [53, 57, 60], // F
        [55, 59, 62], // G
        [52, 55, 59]  // Em
      ],
      // 16-step repeating octave bass pattern (offsets from chord root - 12)
      bassOffsets: [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 10, 0, 7, 0],
      // 32-step heroic dark arcade lead melody (MIDI notes, 0 = rest)
      lead: [
        69, 0, 69, 72, 69, 0, 74, 0, 69, 0, 76, 74, 72, 0, 67, 0,
        65, 0, 65, 69, 65, 0, 72, 0, 67, 0, 71, 74, 76, 0, 79, 76
      ]
    },
    bonk: {
      // 116 BPM Gritty Highland Blues-Rock (E minor / pentatonic)
      bpm: 116,
      style: "rock",
      chords: [
        [52, 55, 59], // Em
        [52, 55, 59], // Em
        [57, 60, 64], // Am
        [59, 62, 66]  // Bm
      ],
      bassOffsets: [0, 0, 3, 0, 5, 0, 7, 5, 0, 0, 3, 0, 7, 5, 3, 0],
      lead: [
        64, 0, 67, 0, 69, 71, 69, 67, 64, 0, 62, 0, 64, 0, 0, 0,
        69, 0, 72, 0, 74, 72, 69, 67, 71, 0, 74, 71, 69, 67, 64, 0
      ]
    },
    bonk_front: {
      // 124 BPM Moody Dusk Showdown Rock (D minor)
      bpm: 124,
      style: "rock",
      chords: [
        [50, 53, 57], // Dm
        [58, 62, 65], // Bb
        [55, 58, 62], // Gm
        [57, 61, 64]  // A
      ],
      bassOffsets: [0, 0, 0, 7, 0, 0, 12, 0, 0, 0, 0, 7, 10, 0, 7, 5],
      lead: [
        62, 0, 65, 69, 74, 0, 72, 69, 70, 0, 69, 65, 62, 0, 0, 0,
        67, 0, 70, 74, 77, 0, 76, 74, 73, 0, 69, 73, 76, 0, 74, 0
      ]
    },
    pub: {
      // 130 BPM Lively Scottish Celtic Pub-Rock Anthem (D major)
      bpm: 130,
      style: "celtic",
      chords: [
        [50, 54, 57], // D
        [57, 61, 64], // A
        [59, 62, 66], // Bm
        [55, 59, 62]  // G
      ],
      bassOffsets: [0, 0, 7, 0, 0, 0, 7, 0, 0, 0, 7, 0, 12, 0, 7, 5],
      lead: [
        74, 76, 78, 74, 81, 0, 78, 76, 73, 76, 81, 76, 78, 0, 76, 74,
        71, 74, 78, 74, 83, 0, 81, 78, 79, 78, 76, 74, 76, 0, 74, 0
      ]
    },
    hollywood_bowl: {
      // 128 BPM Lush 80s Retro Synthwave / Outrun (C minor)
      bpm: 128,
      style: "synthwave",
      chords: [
        [48, 51, 55], // Cm
        [56, 60, 63], // Ab
        [58, 62, 65], // Bb
        [55, 58, 62]  // Gm
      ],
      bassOffsets: [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 0, 12, 7, 12],
      lead: [
        72, 0, 75, 0, 79, 0, 75, 74, 72, 0, 68, 0, 72, 75, 79, 0,
        82, 0, 79, 77, 75, 0, 74, 72, 74, 0, 75, 74, 72, 0, 67, 0
      ]
    },
    moy: {
      // 132 BPM Energetic Highland Outdoor Festival Folk-Rock (G major)
      bpm: 132,
      style: "celtic",
      chords: [
        [55, 59, 62], // G
        [50, 54, 57], // D
        [52, 55, 59], // Em
        [48, 52, 55]  // C
      ],
      bassOffsets: [0, 0, 7, 0, 12, 0, 7, 0, 0, 0, 7, 0, 5, 0, 7, 0],
      lead: [
        79, 0, 79, 81, 83, 0, 79, 74, 78, 0, 74, 76, 78, 0, 74, 0,
        76, 0, 79, 76, 74, 0, 71, 0, 72, 0, 74, 76, 79, 0, 74, 0
      ]
    },
    warehouse: {
      // 138 BPM Heavy Industrial Warehouse Metal-Funk (E minor)
      bpm: 138,
      style: "industrial",
      chords: [
        [52, 55, 59], // Em
        [55, 59, 62], // G
        [57, 60, 64], // Am
        [50, 53, 57]  // Dm
      ],
      bassOffsets: [0, 0, 12, 0, 0, 3, 0, 5, 0, 0, 12, 0, 7, 0, 5, 3],
      lead: [
        64, 0, 64, 67, 64, 0, 71, 69, 67, 0, 64, 0, 62, 64, 0, 0,
        69, 0, 72, 71, 69, 0, 67, 64, 62, 0, 64, 67, 71, 0, 64, 0
      ]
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
      this.announcerVoice = null;
      this._activeAnnouncer = null;
      this._announcerQueue = [];
      this._announcerPending = false;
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
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // --- RICH STUDIO INSTRUMENTS ---
    _playKick(ctx, t, punch = 0.34) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
      g.gain.setValueAtTime(punch, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.21);
    }

    _playSnare(ctx, t, gated = false) {
      // Snare body tone
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.08);
      og.gain.setValueAtTime(0.16, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(og);
      og.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.12);

      // Snare wire snap (high-passed noise)
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = gated ? 2600 : 1900;
      const ng = ctx.createGain();
      const dur = gated ? 0.19 : 0.12;
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.musicBus);
      if (gated) ng.connect(this.delayNode);
      n.start(t);
      n.stop(t + dur + 0.02);
    }

    _playHat(ctx, t, open = false, vol = 0.05) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 7200;
      const g = ctx.createGain();
      const dur = open ? 0.14 : 0.032;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp);
      hp.connect(g);
      g.connect(this.musicBus);
      n.start(t);
      n.stop(t + dur + 0.01);
    }

    _playBass(ctx, t, freq, dur, style) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = style === "synthwave" || style === "industrial" ? "sawtooth" : "triangle";
      sub.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      sub.frequency.setValueAtTime(freq * 0.5, t);

      flt.type = "lowpass";
      flt.frequency.setValueAtTime(style === "industrial" ? 950 : 680, t);
      flt.frequency.exponentialRampToValueAtTime(220, t + dur);
      flt.Q.value = style === "synthwave" ? 4.5 : 1.8;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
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

    _playPadChord(ctx, t, midiNotes, dur, style) {
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.value = style === "synthwave" ? 1800 : 1250;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(style === "rock" ? 0.065 : 0.055, t + 0.08);
      g.gain.setValueAtTime(style === "rock" ? 0.055 : 0.048, t + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      if (style === "rock" || style === "industrial") {
        const ws = ctx.createWaveShaper();
        ws.curve = this.driveCurve;
        flt.connect(ws);
        ws.connect(g);
      } else {
        flt.connect(g);
      }
      g.connect(this.musicBus);
      g.connect(this.delayNode);

      for (const m of midiNotes) {
        const osc = ctx.createOscillator();
        osc.type = style === "synthwave" ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(m2f(m), t);
        osc.detune.value = (Math.random() - 0.5) * 10;
        osc.connect(flt);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      }
    }

    _playLead(ctx, t, freq, dur, style) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      o1.type = style === "celtic" ? "triangle" : "sawtooth";
      o2.type = style === "synthwave" ? "square" : "sawtooth";
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq, t);
      o2.detune.value = style === "synthwave" ? 9 : 6;

      flt.type = "lowpass";
      flt.frequency.setValueAtTime(style === "celtic" ? 3600 : 2800, t);
      flt.frequency.exponentialRampToValueAtTime(950, t + dur);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      o1.connect(flt);
      o2.connect(flt);
      if (style === "rock" || style === "industrial") {
        const ws = ctx.createWaveShaper();
        ws.curve = this.driveCurve;
        flt.connect(ws);
        ws.connect(g);
      } else {
        flt.connect(g);
      }
      g.connect(this.musicBus);
      g.connect(this.delayNode);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.03);
      o2.stop(t + dur + 0.03);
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

    // --- STUDIO COMBAT SFX ---
    play(name) {
      if (this.muted) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const now = ctx.currentTime;
      switch (name) {
        case "whoosh":
          this._whoosh(ctx, now, 0.11, 520, 1850, 420, 0.22);
          break;
        case "whooshHeavy":
          this._whoosh(ctx, now, 0.19, 320, 1250, 240, 0.34);
          this._tone(ctx, now, 130, 62, 0.14, "sine", 0.16);
          break;
        case "hit":
          this._punchImpact(ctx, now, false);
          break;
        case "hitHeavy":
          this._punchImpact(ctx, now, true);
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
        this._activeAnnouncer.pause();
        this._activeAnnouncer = null;
      }
      this._runClipSequence(clipIds, onDone, fallbackText);
    }

    _runClipSequence(clipIds, onDone, fallbackText) {
      let idx = 0;
      if (this.mp3Player) this.mp3Player.volume = 0.24; // Duck music cleanly while announcer speaks
      const finishSeq = () => {
        this._activeAnnouncer = null;
        if (this.mp3Player) this.mp3Player.volume = 0.56;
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
        const audio = new Audio(`assets/audio/announcer/${id}.wav`);
        audio.volume = 1.0;
        this._activeAnnouncer = audio;
        audio.onended = playNext;
        audio.onerror = () => {
          if (fallbackText) this._speak(fallbackText, 0.78, 0.92, finishSeq);
          else finishSeq();
        };
        audio.play().catch(() => {
          if (fallbackText) this._speak(fallbackText, 0.78, 0.92, finishSeq);
          else finishSeq();
        });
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

      const mp3 = new Audio(`assets/music/${trackId}.mp3`);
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

      const tick = () => {
        if (this.musicMuted || this.muted || !this.ctx) return;
        const t = this.ctx.currentTime + 0.02;
        const step64 = this.musicStep % 64;
        const bar = Math.floor(step64 / 16);
        const s16 = step64 % 16;
        const chord = tr.chords[bar];
        const root = chord[0];

        // 1. Drums
        const isKick =
          s16 === 0 ||
          s16 === 8 ||
          (tr.style === "industrial" && (s16 === 4 || s16 === 12 || s16 === 14)) ||
          (tr.style === "rock" && s16 === 10) ||
          (tr.style === "celtic" && (s16 === 6 || s16 === 10));
        if (isKick) {
          this._playKick(this.ctx, t, tr.style === "industrial" ? 0.38 : 0.3);
          if (s16 % 4 === 0) this.lastBeatTime = performance.now();
        }
        if (s16 === 4 || s16 === 12) {
          this._playSnare(this.ctx, t, tr.style === "synthwave" || tr.style === "industrial");
        }
        if (s16 % 2 === 0) {
          this._playHat(this.ctx, t, s16 === 14, s16 % 4 === 0 ? 0.055 : 0.032);
        }

        // 2. Chord Pad / Rhythm Guitar on bar downbeats (and off-beat stabs on industrial/celtic)
        if (s16 === 0) {
          this._playPadChord(this.ctx, t, chord, stepSec * 15.5, tr.style);
        } else if ((tr.style === "celtic" || tr.style === "rock") && s16 === 8) {
          this._playPadChord(this.ctx, t, chord, stepSec * 6, tr.style);
        }

        // 3. Driving Bassline
        const bo = tr.bassOffsets[s16];
        if (bo !== null && bo !== undefined) {
          this._playBass(this.ctx, t, m2f(root - 12 + bo), stepSec * 1.4, tr.style);
        }

        // 4. Melodic Lead Riff (plays on 8th notes from 32-step melody)
        if (step64 % 2 === 0) {
          const leadNote = tr.lead[(step64 / 2) % tr.lead.length];
          if (leadNote > 0) {
            this._playLead(this.ctx, t, m2f(leadNote), stepSec * 2.4, tr.style);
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
    }

    stopMusic() {
      this.stopSynthOnly();
      if (this.mp3Player) {
        this.mp3Player.pause();
        this.mp3Player = null;
      }
      this.currentTrack = null;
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
