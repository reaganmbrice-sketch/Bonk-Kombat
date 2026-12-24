// Asset Manager: Two-Stage Preloading (Instant Boot + On-Demand Priority + Idle Background Trickle)
window.FightGame = window.FightGame || {};

(function (FG) {
  const EXTRA_POSES = [
    "ultimate", "idle_2", "idle_3", "idle_4",
    "walk_4", "walk_5", "walk_6", "cmd_pose",
    "crouch_block", "crouch_punch", "crouch_kick", "jump_kick",
    "grab", "throw_hoist", "throw_slam", "grabbed", "dizzy", "parry"
  ];

  const PROP_MANIFEST = [
    ["prop:hera", "assets/props/chris/hera.png"],
    ["prop:bear", "assets/props/chris/bear.png"],
    ["prop:forklift", "assets/props/chris/forklift.png"],
    ["prop:motorbike", "assets/props/bob/motorbike.png"],
    ["prop:firelog", "assets/props/firelog.png"],
    ["prop:cake", "assets/props/cake.png"],
    ["prop:cushion", "assets/props/cushion.png"],
    ["prop:football", "assets/props/football.png"],
    ["prop:stove", "assets/props/stove_drop.png"],
    ["prop:cake_drop", "assets/props/cake_drop.png"],
    ["prop:homewares_drop", "assets/props/homewares_drop.png"],
    ["prop:frying_pan", "assets/props/frying_pan.png"],
    ["prop:snowboard", "assets/props/snowboard.png"],
    ["prop:youtube_play", "assets/props/youtube_play.png"],
    ["prop:celtic_ball", "assets/props/celtic_ball.png"],
    ["prop:folding_ruler", "assets/props/folding_ruler.png"],
    ["prop:big_green_egg", "assets/props/big_green_egg.png"],
    ["prop:tools", "assets/props/tools.png"],
    ["prop:bonk_parcel", "assets/props/bonk_parcel.png"],
    ["prop:overdue_invoice", "assets/props/overdue_invoice.png"],
    ["prop:chandelier", "assets/props/chandelier.png"],
    ["prop:carrot", "assets/props/carrot.png"],
    ["prop:dog_treat", "assets/props/dog_treat.png"],
    ["prop:timber_frame", "assets/props/timber_frame.png"],
    ["prop:framing_nail", "assets/props/framing_nail.png"],
    ["prop:ice_block", "assets/props/ice_block.png"],
    ["prop:clearance_stamp", "assets/props/clearance_stamp.png"],
    ["prop:stove_rope_whip", "assets/props/stove_rope_whip.png"],
    ["prop:spare_parts_barrage", "assets/props/spare_parts_barrage.png"],
    ["prop:overdue_stamp", "assets/props/overdue_stamp.png"],
    ["prop:barcode_scanner", "assets/props/barcode_scanner.png"]
  ];

  const BONUS_MANIFEST = [
    ["bonus:van_0", "assets/bonus/hilti_van_0.png"],
    ["bonus:van_1", "assets/bonus/hilti_van_1.png"],
    ["bonus:van_2", "assets/bonus/hilti_van_2.png"],
    ["bonus:van_3", "assets/bonus/hilti_van_3.png"],
    ["bonus:hoover_0", "assets/bonus/hilti_hoover_0.png"],
    ["bonus:hoover_1", "assets/bonus/hilti_hoover_1.png"],
    ["bonus:case", "assets/bonus/hilti_case.png"],
    ["bonus:part_mirror", "assets/bonus/part_mirror.png"],
    ["bonus:part_wheel", "assets/bonus/part_wheel.png"],
    ["bonus:part_bumper", "assets/bonus/part_bumper.png"],
    ["bonus:part_door", "assets/bonus/part_door.png"]
  ];

  const IS_MOBILE_DEVICE = FG.ENV
    ? (FG.ENV.isMobile || FG.ENV.isIOS)
    : (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
      (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse) and (hover: none)").matches));

  // Dual-video seamless crossfade looper — hides the loop seam completely!
  class SeamlessVideoLoop {
    constructor(src) {
      this.src = src;
      this.players = [this._makeVideo(src), this._makeVideo(src)];
      this.activeIdx = 0;
      this.fading = false;
      this.fadeDuration = 1.4;
      this.playing = false;
    }

    _makeVideo(src) {
      const v = document.createElement("video");
      v.src = src;
      v.muted = true;
      v.playsInline = true;
      v.preload = "metadata";
      v.loop = false;
      return v;
    }

    play() {
      this.playing = true;
      const a = this.players[this.activeIdx];
      a.preload = "auto";
      a.play().catch(() => {});
    }

    pause() {
      this.playing = false;
      this.players[0].pause();
      this.players[1].pause();
      this.fading = false;
    }

    draw(ctx, W, H) {
      const a = this.players[this.activeIdx];
      const b = this.players[1 - this.activeIdx];
      if (a.readyState < 2 || !a.videoWidth) return false;

      const dur = a.duration;
      const fade = Number.isFinite(dur) ? Math.min(this.fadeDuration, dur * 0.28) : 1.2;

      if (this.playing && Number.isFinite(dur) && dur > 1) {
        const remaining = dur - a.currentTime;
        if (!this.fading && remaining <= fade) {
          this.fading = true;
          b.currentTime = 0;
          b.playbackRate = 0.96 + Math.random() * 0.08;
          b.play().catch(() => {});
        }

        if (this.fading) {
          const rawT = Math.max(0, Math.min(1, 1 - remaining / Math.max(0.05, fade)));
          const alpha = rawT * rawT * (3 - 2 * rawT);

          this._drawCover(ctx, a, W, H, 1);
          if (b.readyState >= 2) {
            this._drawCover(ctx, b, W, H, alpha);
          }

          if (remaining <= 0.06 || a.ended) {
            a.pause();
            a.currentTime = 0;
            this.activeIdx = 1 - this.activeIdx;
            this.fading = false;
          }
          return true;
        }
      }

      this._drawCover(ctx, a, W, H, 1);
      return true;
    }

    _drawCover(ctx, video, W, H, alpha) {
      const scale = Math.max(W / video.videoWidth, H / video.videoHeight);
      const dw = video.videoWidth * scale;
      const dh = video.videoHeight * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  class AssetManager {
    constructor(onLoaded) {
      this.images = new Map(); // key -> HTMLImageElement | null
      this.requested = new Set(); // deduplicates in-flight/completed loads
      this.loadedFighters = new Set();
      this.loadedStages = new Set();
      this.propsQueued = false;
      this.trickleStarted = false;
      this.videos = new Map(); // stageId -> SeamlessVideoLoop
      this.onLoaded = onLoaded || null;
    }

    // STAGE 1 (Immediate on Boot): Load ONLY portraits + idle previews + core blood VFX
    // so Title Screen & Fighter Select snap open instantly!
    preloadAll() {
      const stage1Tasks = [];

      for (const f of FG.DATA.FIGHTERS) {
        if (f.portrait) {
          stage1Tasks.push([`portrait:${f.id}`, f.portrait]);
        }
        if (f.sprites && f.sprites.poses && f.sprites.poses.idle) {
          stage1Tasks.push([`fighter:${f.id}:idle`, f.sprites.poses.idle]);
        }
      }
      // Lightweight core VFX decals
      stage1Tasks.push(["vfx:blood_burst", "assets/vfx/blood_burst.png"]);
      stage1Tasks.push(["vfx:blood_spray", "assets/vfx/blood_spray.png"]);
      stage1Tasks.push(["vfx:blood_pool", "assets/vfx/blood_pool.png"]);
      stage1Tasks.push(["vfx:blood_mist", "assets/vfx/blood_mist.png"]);

      let remaining = stage1Tasks.length;
      const doneOne = () => {
        remaining--;
        if (remaining <= 0 && !IS_MOBILE_DEVICE) this._startIdleTrickle();
      };

      for (const [key, src] of stage1Tasks) {
        this.load(key, src, doneOne);
      }

      // Safety fallback on desktop only: skip idle trickle on mobile/iOS to prevent Safari memory reloads
      if (!IS_MOBILE_DEVICE) {
        setTimeout(() => this._startIdleTrickle(), 1400);
      }
    }

    // STAGE 2A (On-Demand Priority): Load a fighter's full combat pose set immediately when selected/locked in!
    preloadFighter(fighterId) {
      if (!fighterId || this.loadedFighters.has(fighterId)) return;
      const f = FG.DATA.FIGHTERS.find((x) => x.id === fighterId);
      if (!f || !f.sprites || !f.sprites.poses) return;
      this.loadedFighters.add(fighterId);

      for (const [pose, src] of Object.entries(f.sprites.poses)) {
        this.load(`fighter:${f.id}:${pose}`, src);
      }
      for (const extra of EXTRA_POSES) {
        this.load(`fighter:${f.id}:${extra}`, `assets/fighters/${f.id}/${extra}.webp`);
      }
    }

    // STAGE 2B (On-Demand Priority): Load a stage's background + video loop immediately when selected!
    preloadStage(stageId) {
      if (!stageId || this.loadedStages.has(stageId)) return;
      const stage = FG.DATA.STAGES.find((s) => s.id === stageId);
      if (!stage) return;
      this.loadedStages.add(stageId);

      if (stage.background) {
        this.load(`stage:${stage.id}`, stage.background);
      }
      if (!IS_MOBILE_DEVICE && stage.video && !this.videos.has(stage.id)) {
        this.videos.set(stage.id, new SeamlessVideoLoop(stage.video));
      }
    }

    preloadProps() {
      if (this.propsQueued) return;
      this.propsQueued = true;
      for (const [key, src] of PROP_MANIFEST) {
        this.load(key, src);
      }
    }

    preloadBonusAssets() {
      if (this.bonusQueued) return;
      this.bonusQueued = true;
      for (const [key, src] of BONUS_MANIFEST) {
        this.load(key, src);
      }
    }

    // Story vignettes: strictly on-demand (iOS RAM friendly), one image at a time.
    loadStoryVignette(key, onDone) {
      this.load(`story:${key}`, `assets/story/${key}.webp`, onDone);
    }

    getStoryVignette(key) {
      return this.images.get(`story:${key}`) || null;
    }

    getBonus(name) {
      return this.images.get(`bonus:${name}`) || null;
    }

    // STAGE 2C (Idle Background Trickle): Quietly warm remaining stages, props, and fighters in small chunks
    _startIdleTrickle() {
      if (this.trickleStarted || IS_MOBILE_DEVICE) return;
      this.trickleStarted = true;

      const queue = [];
      for (const stage of FG.DATA.STAGES) {
        if (stage.background) queue.push([`stage:${stage.id}`, stage.background, stage.id]);
      }
      for (const [key, src] of PROP_MANIFEST) {
        queue.push([key, src, null]);
      }
      for (const f of FG.DATA.FIGHTERS) {
        if (!f.sprites || !f.sprites.poses) continue;
        for (const [pose, src] of Object.entries(f.sprites.poses)) {
          queue.push([`fighter:${f.id}:${pose}`, src, null]);
        }
        for (const extra of EXTRA_POSES) {
          queue.push([`fighter:${f.id}:${extra}`, `assets/fighters/${f.id}/${extra}.webp`, null]);
        }
      }

      let idx = 0;
      const schedule = window.requestIdleCallback
        ? (fn) => window.requestIdleCallback(fn, { timeout: 500 })
        : (fn) => setTimeout(fn, 110);

      const pump = () => {
        let count = 0;
        while (idx < queue.length && count < 4) {
          const [key, src, stageId] = queue[idx++];
          if (stageId && !IS_MOBILE_DEVICE) {
            const st = FG.DATA.STAGES.find((s) => s.id === stageId);
            if (st && st.video && !this.videos.has(st.id)) {
              this.videos.set(st.id, new SeamlessVideoLoop(st.video));
            }
          }
          if (!this.requested.has(key)) {
            this.load(key, src);
            count++;
          }
        }
        if (idx < queue.length) schedule(pump);
      };

      schedule(pump);
    }

    load(key, src, onDone) {
      if (!src) {
        if (onDone) onDone();
        return;
      }
      if (this.requested.has(key)) {
        if (onDone) onDone();
        return;
      }
      this.requested.add(key);

      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        this.images.set(key, img);
        if (this.onLoaded) this.onLoaded(key, img);
        if (onDone) onDone();
      };
      img.onerror = () => {
        if (!this.images.has(key)) this.images.set(key, null);
        if (onDone) onDone();
      };
      img.src = src;
    }

    setFromFile(key, file, onReady) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          if (onReady) onReady(img);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    getStageBg(stageId) {
      return this.images.get(`stage:${stageId}`) || null;
    }

    getProp(name) {
      return this.images.get(`prop:${name}`) || null;
    }

    getVfx(name) {
      return this.images.get(`vfx:${name}`) || null;
    }

    getStageVideo(stageId) {
      return this.videos.get(stageId) || null;
    }

    playStageVideo(stageId) {
      this.pauseAllVideos();
      if (IS_MOBILE_DEVICE) return;
      this.preloadStage(stageId);
      const v = this.videos.get(stageId);
      if (v) v.play();
    }

    pauseAllVideos() {
      for (const v of this.videos.values()) v.pause();
    }

    getPortrait(fighterId) {
      return this.images.get(`portrait:${fighterId}`) || this.images.get(`fighter:${fighterId}:idle`) || null;
    }

    getFighterPose(fighterId, pose) {
      return (
        this.images.get(`fighter:${fighterId}:${pose}`) ||
        this.images.get(`fighter:${fighterId}:idle`) ||
        null
      );
    }
  }

  FG.AssetManager = AssetManager;
})(window.FightGame);
