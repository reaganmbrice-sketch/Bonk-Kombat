// Asset Manager: loads disk images from assets/ AND supports live browser uploads.
window.FightGame = window.FightGame || {};

(function (FG) {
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
      v.preload = "auto";
      v.loop = false;
      return v;
    }

    play() {
      this.playing = true;
      const a = this.players[this.activeIdx];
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
          // Subtle speed variation (0.96..1.04) so repetitions feel organic
          b.playbackRate = 0.96 + Math.random() * 0.08;
          b.play().catch(() => {});
        }

        if (this.fading) {
          const rawT = Math.max(0, Math.min(1, 1 - remaining / Math.max(0.05, fade)));
          const alpha = rawT * rawT * (3 - 2 * rawT); // smoothstep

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
      this.videos = new Map(); // stageId -> SeamlessVideoLoop
      this.onLoaded = onLoaded || null;
    }

    preloadAll() {
      for (const stage of FG.DATA.STAGES) {
        if (stage.background) {
          this.load(`stage:${stage.id}`, stage.background);
        }
        if (stage.video) {
          this.videos.set(stage.id, new SeamlessVideoLoop(stage.video));
        }
      }
      for (const f of FG.DATA.FIGHTERS) {
        if (f.portrait) {
          this.load(`portrait:${f.id}`, f.portrait);
        }
        if (f.sprites && f.sprites.poses) {
          for (const [pose, src] of Object.entries(f.sprites.poses)) {
            this.load(`fighter:${f.id}:${pose}`, src);
          }
          // Preload Ultimate Form + Sheet C & Sheet D animated poses for every fighter
          for (const extra of [
            "ultimate", "idle_2", "idle_3", "crouch_block", "crouch_punch", "crouch_kick", "jump_kick",
            "grab", "throw_hoist", "throw_slam", "grabbed", "dizzy", "parry"
          ]) {
            this.load(`fighter:${f.id}:${extra}`, `assets/fighters/${f.id}/${extra}.png`);
          }
        }
      }
      // Preload character-specific props (dogs, forklift, motorbike, weapons & fatalities)
      this.load("prop:hera", "assets/props/chris/hera.png");
      this.load("prop:bear", "assets/props/chris/bear.png");
      this.load("prop:forklift", "assets/props/chris/forklift.png");
      this.load("prop:motorbike", "assets/props/bob/motorbike.png");
      this.load("prop:firelog", "assets/props/firelog.png");
      this.load("prop:cake", "assets/props/cake.png");
      this.load("prop:cushion", "assets/props/cushion.png");
      this.load("prop:football", "assets/props/football.png");
      this.load("prop:stove", "assets/props/stove_drop.png");
      this.load("prop:cake_drop", "assets/props/cake_drop.png");
      this.load("prop:homewares_drop", "assets/props/homewares_drop.png");
      this.load("prop:frying_pan", "assets/props/frying_pan.png");
      this.load("prop:snowboard", "assets/props/snowboard.png");
      this.load("prop:youtube_play", "assets/props/youtube_play.png");
      this.load("prop:celtic_ball", "assets/props/celtic_ball.png");
      this.load("prop:folding_ruler", "assets/props/folding_ruler.png");
      this.load("prop:big_green_egg", "assets/props/big_green_egg.png");
      this.load("prop:tools", "assets/props/tools.png");
      this.load("prop:bonk_parcel", "assets/props/bonk_parcel.png");
      this.load("prop:overdue_invoice", "assets/props/overdue_invoice.png");
      this.load("prop:chandelier", "assets/props/chandelier.png");
      this.load("prop:carrot", "assets/props/carrot.png");
      this.load("prop:dog_treat", "assets/props/dog_treat.png");
      this.load("prop:timber_frame", "assets/props/timber_frame.png");
      this.load("prop:framing_nail", "assets/props/framing_nail.png");
      this.load("prop:ice_block", "assets/props/ice_block.png");
      this.load("prop:clearance_stamp", "assets/props/clearance_stamp.png");
      this.load("prop:stove_rope_whip", "assets/props/stove_rope_whip.png");
      this.load("prop:spare_parts_barrage", "assets/props/spare_parts_barrage.png");
      this.load("prop:overdue_stamp", "assets/props/overdue_stamp.png");
      this.load("prop:barcode_scanner", "assets/props/barcode_scanner.png");
      // Preload photorealistic blood & impact VFX decals
      this.load("vfx:blood_burst", "assets/vfx/blood_burst.png");
      this.load("vfx:blood_spray", "assets/vfx/blood_spray.png");
      this.load("vfx:blood_pool", "assets/vfx/blood_pool.png");
      this.load("vfx:blood_mist", "assets/vfx/blood_mist.png");
    }

    load(key, src) {
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        if (this.onLoaded) this.onLoaded(key, img);
      };
      img.onerror = () => {
        // Missing asset is expected until user drops images into assets/
        if (!this.images.has(key)) this.images.set(key, null);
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
