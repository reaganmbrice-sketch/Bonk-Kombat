// Canvas 2D Renderer — renders custom uploaded backgrounds & character sprites,
// with gritty atmospheric procedural fallbacks until images are supplied.
window.FightGame = window.FightGame || {};

(function (FG) {
  // Lightweight CanvasRenderingContext2D.prototype.roundRect fallback for older iOS Safari (<16) & Android WebViews
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
      let r = Array.isArray(radii) ? (radii[0] || 0) : (radii || 0);
      r = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
      this.beginPath();
      this.moveTo(x + r, y);
      this.lineTo(x + w - r, y);
      this.quadraticCurveTo(x + w, y, x + w, y + r);
      this.lineTo(x + w, y + h - r);
      this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      this.lineTo(x + r, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - r);
      this.lineTo(x, y + r);
      this.quadraticCurveTo(x, y, x + r, y);
      this.closePath();
      return this;
    };
  }

  class Renderer {
    constructor(canvas, assets, sound) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.logicalW = 1280;
      this.logicalH = 720;
      this.assets = assets;
      this.sound = sound || null;
      this.particles = [];
      this.rings = [];
      this.ambient = [];
      this.showHitboxes = false;
      this.interactHint = "E";
      this.crowdExcitement = 0;
      this.tick = 0;
      // Reusable offscreen buffers for real-time projected silhouette shadows & battle damage
      this.shadowCanvas = document.createElement("canvas");
      this.shadowCanvas.width = 512;
      this.shadowCanvas.height = 512;
      this.shadowCtx = this.shadowCanvas.getContext("2d");
      this.damageCanvas = document.createElement("canvas");
      this.damageCanvas.width = 512;
      this.damageCanvas.height = 512;
      this.damageCtx = this.damageCanvas.getContext("2d");
      this.lightCanvas = document.createElement("canvas");
      this.lightCanvas.width = 512;
      this.lightCanvas.height = 512;
      this.lightCtx = this.lightCanvas.getContext("2d");
      this.damageCache = new Map(); // "id:pose:tier" -> offscreen canvas (skin-aware battle damage!)
      this.letterbox = 0; // Smoothly eases 0..1 for 2.39:1 cinematic cutscenes
      this.isMobile = FG.ENV
        ? (FG.ENV.isMobile || FG.ENV.isIOS)
        : (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
          (window.matchMedia && window.matchMedia("(pointer: coarse) and (hover: none)").matches));
      this.litCache = new Map();
      this._initAmbient();
      this.resizeResolution();
    }

    resizeResolution() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
      const maxW = this.isMobile ? 1280 : 1920;
      const targetW = Math.min(maxW, Math.max(1280, Math.round(rect.width * dpr)));
      const targetH = Math.round((targetW * 9) / 16);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = this.isMobile ? "medium" : "high";
      }
    }

    _initAmbient() {
      this.ambient = [];
      for (let i = 0; i < 38; i++) {
        this.ambient.push({
          x: Math.random() * 1280,
          y: Math.random() * 540,
          r: 1 + Math.random() * 2.5,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.25 - Math.random() * 0.8,
          alpha: 0.25 + Math.random() * 0.5
        });
      }
    }

    spawnEffect(type, x, y, color = "#b80f0a", count = 14) {
      // 3-Frame 6-Point Vector Impact Starburst (pure 2D path, zero ctx.filter!)
      if (type === "starburst") {
        this.particles.push({
          kind: "starburst",
          x,
          y,
          vx: 0,
          vy: 0,
          gravity: 0,
          color: color || "#fde047",
          rot: Math.random() * Math.PI,
          rOuter: 54 + Math.random() * 14,
          rInner: 19 + Math.random() * 6,
          life: 3,
          maxLife: 3
        });
        return;
      }

      if (type === "blood" || type === "fatalityBurst") {
        this.crowdExcitement = Math.min(1, this.crowdExcitement + (type === "fatalityBurst" ? 1.0 : 0.45));
        // Spawn photorealistic crimson blood splash / mist decal on impact!
        const isCrimson = !color || /^#(?:b8|dc|99|ef|7f|a8|c8|e1)/i.test(color);
        if (isCrimson) {
          const isHeavy = type === "fatalityBurst" || count >= 20;
          const vfxKey = type === "fatalityBurst" ? "blood_mist" : Math.random() < 0.5 ? "blood_burst" : "blood_spray";
          this.particles.push({
            kind: "decal",
            vfxKey,
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 2.2,
            vy: -0.6 - Math.random() * 1.2,
            gravity: 0.04,
            size: isHeavy ? 175 : 112,
            grow: isHeavy ? 3.2 : 2.1,
            rot: (Math.random() - 0.5) * 0.75,
            flip: Math.random() < 0.5 ? -1 : 1,
            life: isHeavy ? 26 : 16,
            maxLife: isHeavy ? 26 : 16
          });
        }
      }

      // Soft expanding dust plumes (for landings, dashes, heavy knockdowns — no neon ring!)
      if (type === "dust") {
        const n = Math.max(5, count || 8);
        for (let i = 0; i < n; i++) {
          const spread = (Math.random() - 0.5) * 6.5;
          this.particles.push({
            kind: "dust",
            x: x + (Math.random() - 0.5) * 28,
            y: y - Math.random() * 10,
            vx: spread,
            vy: -0.6 - Math.random() * 2.2,
            gravity: -0.02,
            size: 10 + Math.random() * 14,
            grow: 0.7 + Math.random() * 0.6,
            color: color || "#d6d3d1",
            life: 18 + Math.floor(Math.random() * 14),
            maxLife: 32
          });
        }
        return;
      }

      // Double-ring impact distortion shockwave
      this.rings.push({
        x,
        y,
        r: 10,
        maxR: type === "fatalityBurst" ? 175 : type === "block" ? 64 : count > 18 ? 98 : 66,
        color: type === "block" ? "#93c5fd" : type === "fatalityBurst" ? "#facc15" : color,
        alpha: 0.88,
        heavy: type === "fatalityBurst" || count > 18
      });

      const n = type === "fatalityBurst" ? 60 : type === "block" ? 14 : count;
      const isDroplet = type === "blood" || type === "fatalityBurst";
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (type === "fatalityBurst" ? 5 : 2.8) + Math.random() * (type === "fatalityBurst" ? 13 : 8.5);
        const makeSpark = type === "block" || type === "teleport" || (isDroplet && i % 3 === 0);
        this.particles.push({
          kind: makeSpark ? "spark" : "droplet",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isDroplet ? 3.2 : 0.4),
          gravity: isDroplet && !makeSpark ? 0.36 : 0.08,
          size: makeSpark
            ? (type === "fatalityBurst" ? 3.5 + Math.random() * 3.5 : 2 + Math.random() * 2.5)
            : (type === "fatalityBurst" ? 3.5 + Math.random() * 5 : 2.5 + Math.random() * 3.8),
          color: makeSpark && type === "blood" ? "#fef08a" : color,
          life: 16 + Math.floor(Math.random() * 20),
          maxLife: 36
        });
      }
      // Subtle impact smoke puff on heavy hits
      if (type === "fatalityBurst" || count >= 18) {
        for (let i = 0; i < 4; i++) {
          this.particles.push({
            kind: "dust",
            x: x + (Math.random() - 0.5) * 20,
            y: y + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 3,
            vy: -1 - Math.random() * 1.6,
            gravity: -0.01,
            size: 14 + Math.random() * 12,
            grow: 0.9,
            color: type === "block" ? "#bae6fd" : "#e2e8f0",
            life: 18,
            maxLife: 18
          });
        }
      }
    }

    // Fixed 60Hz visual effect advancement (keeps 120Hz/144Hz monitors identical to 60Hz!)
    stepEffects(stage) {
      this.tick++;
      if (this.crowdExcitement > 0) {
        this.crowdExcitement = Math.max(0, this.crowdExcitement - 0.012);
      }
      const floorY = stage ? stage.floorY : 640;
      const isEmbers = stage && stage.particles === "embers";
      for (const a of this.ambient) {
        a.x += a.vx;
        a.y += isEmbers ? a.vy : a.vy * 0.2;
        if (a.y < 0) {
          a.y = floorY;
          a.x = Math.random() * this.logicalW;
        }
        if (a.x < 0) a.x = this.logicalW;
        if (a.x > this.logicalW) a.x = 0;
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.r += (rg.maxR - rg.r) * 0.24 + 2.2;
        rg.alpha -= 0.068;
        if (rg.alpha <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += pt.gravity;
        if (pt.grow) pt.size += pt.grow;
        pt.life--;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    }

    render(engine) {
      const ctx = this.ctx;
      const W = this.logicalW;
      const H = this.logicalH;
      const stage = engine.stage;

      // Scale native high-res backing buffer cleanly to our 1280x720 logical stage
      ctx.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.save();

      // Screen shake + strictly edge-clamped Tekken/MK-style KO/Parry camera zoom (NEVER off-center!)
      if (engine.cameraZoom && engine.cameraZoom > 1.002) {
        const z = engine.cameraZoom;
        const halfW = W / (2 * z);
        const halfH = H / (2 * z);
        const fx = Math.max(halfW, Math.min(W - halfW, engine.zoomFocusX || W * 0.5));
        const fy = Math.max(halfH, Math.min(H - halfH, engine.zoomFocusY || H * 0.55));
        ctx.translate(W * 0.5, H * 0.5);
        ctx.scale(z, z);
        ctx.translate(-fx, -fy);
      }
      if (engine.shake > 0.2 || Math.abs(engine.shakeDirX || 0) > 0.2) {
        const sx = (engine.shake > 0.2 ? (Math.random() - 0.5) * engine.shake * 2 : 0) + (engine.shakeDirX || 0);
        const sy = engine.shake > 0.2 ? (Math.random() - 0.5) * engine.shake * 1.5 : 0;
        ctx.translate(sx, sy);
      }

      // 1. Background (uploaded image OR atmospheric procedural stage)
      this._drawStage(ctx, W, H, stage, engine);
      this._drawMoodBackLayer(ctx, W, H, stage, engine);

      // 1b. Persistent Round-to-Round Arena Floor Marks (blood, soot, cake/yoghurt splats)
      if (engine.floorMarks && engine.floorMarks.length) {
        this._drawFloorMarks(ctx, engine.floorMarks);
      }

      // 2. Finish Him / Fatality sky darkening + Super Flash burst
      if (engine.darken > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${engine.darken})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (engine.superFlash > 0) {
        const a = (engine.superFlash / 24) * 0.42;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = engine.superFlashColor || "#facc15";
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // 3. Bonus Stage Entities (Hilti Van + Spilled Hoovers/Cases + Detached Parts) OR 2-Fighter Combat
      if (engine.isBonus && engine.bonusVan) {
        const stageLight = this._getStageLighting(stage, engine.stageMood);
        this._drawBonusStageEntities(ctx, engine, stage);
        if (engine.fighters.length >= 1) {
          const f1 = engine.fighters[0];
          this._drawShadow(ctx, f1, stage.floorY, stageLight);
          this._drawFighter(ctx, f1, stageLight, engine);
          if (this.showHitboxes) this._drawDebugBoxes(ctx, f1);
        }
        this._drawBonusForegroundParts(ctx, engine);
      } else if (engine.fighters.length === 2) {
        const stageLight = this._getStageLighting(stage, engine.stageMood);
        // Draw grounded 2-layer shadows first
        for (const f of engine.fighters) {
          this._drawShadow(ctx, f, stage.floorY, stageLight);
        }
        // Sticky Z-order: draw back fighter first, front (attacker/standing) fighter on top
        const backSlot = 1 - (engine.frontSlot || 0);
        const ordered = [engine.fighters[backSlot], engine.fighters[engine.frontSlot || 0]];
        for (const f of ordered) {
          if (f.state === "victory") this._drawVictorySpotlight(ctx, f, stage.floorY);
          this._drawAfterimages(ctx, f);
          this._drawFighter(ctx, f, stageLight, engine);
          this._drawFlairArc(ctx, f);
          if (f.state === "dizzy") this._drawDizzyStars(ctx, f);
          if (f.auditedFrames > 0) {
            ctx.save();
            ctx.translate(f.x, f.y - 210);
            ctx.rotate(-0.18);
            ctx.fillStyle = "rgba(220, 38, 38, 0.88)";
            ctx.strokeStyle = "#fef08a";
            ctx.lineWidth = 3;
            ctx.fillRect(-58, -18, 116, 36);
            ctx.strokeRect(-58, -18, 116, 36);
            ctx.fillStyle = "#fef08a";
            ctx.font = "900 20px 'Bebas Neue', sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("AUDITED!", 0, 7);
            ctx.restore();
          }
          if (this.showHitboxes) this._drawDebugBoxes(ctx, f);
        }
      }

      // 3b. Active Job-Role 50% Special VFX (Stove Rope Whip, CAD Lock, Ring-Light, BGE Coal Eruption, Ruler Snap, Barcode Beam, Overdue Stamp, Zoomie Cross-Up, Cushion Counter, Paslode Laser!)
      if (engine.jobSpecialFx && engine.jobSpecialFx.length) {
        this._drawJobSpecialFx(ctx, engine.jobSpecialFx);
      }

      // 4. Projectiles & Assists
      for (const p of engine.projectiles) {
        this._drawProjectile(ctx, p, stage.floorY);
      }

      // 4a. Force Lightning + CAD Target Beam
      if (engine.lightningBeam) {
        this._drawForceLightning(ctx, engine.lightningBeam);
      }

      // 4b. Custom Fatality Cinematics (Forklift, Motorbike, Flue Drop)
      if (engine.fatalityCinematic) {
        this._drawFatalityCinematic(ctx, engine.fatalityCinematic);
      }

      // 5. Impact / Blood / Spark Particles + Foreground Weather + Callouts
      this._updateAndDrawParticles(ctx);
      this._drawMoodFrontLayer(ctx, W, H, stage, engine);
      if (engine.callouts && engine.callouts.length) {
        this._drawCallouts(ctx, engine.callouts);
      }
      if (engine.ultimateCutIn) {
        this._drawUltimateCutIn(ctx, W, H, engine.ultimateCutIn);
      }

      ctx.restore();

      // 6. Screen-space AAA Post-Processing: Cohesive Cinema Lens Vignette & 2.39:1 Letterbox Bars
      this._drawPostProcess(ctx, W, H, stage, engine);
    }

    _getStageLighting(stage, mood) {
      const id = stage.id;
      const w = mood ? mood.weather : "";
      const beat = this.sound ? this.sound.getBeatPulse() : Math.max(0, Math.sin(this.tick * 0.14));
      if (id === "bonk") {
        return {
          rimColor: w === "spotlights" ? "rgba(147, 197, 253, 0.22)" : "rgba(255, 148, 56, 0.24)",
          rimFrom: "top",
          bounceColor: "rgba(255, 110, 30, 0.14)",
          shadowSkew: 0.24,
          grade: "rgba(255, 160, 80, 0.04)"
        };
      }
      if (id === "pub") {
        return {
          rimColor: w === "matchday"
            ? `rgba(56, 189, 248, ${0.18 + beat * 0.12})`
            : `rgba(192, 132, 252, ${0.18 + beat * 0.12})`,
          rimFrom: "top",
          bounceColor: `rgba(56, 189, 248, ${0.1 + beat * 0.06})`,
          shadowSkew: 0.18,
          grade: "rgba(139, 92, 246, 0.05)"
        };
      }
      if (id === "hollywood_bowl") {
        return {
          rimColor: w === "outrun" ? "rgba(34, 211, 238, 0.24)" : "rgba(236, 72, 153, 0.24)",
          rimFrom: "top",
          bounceColor: "rgba(56, 189, 248, 0.14)",
          shadowSkew: 0.2,
          grade: "rgba(236, 72, 153, 0.04)"
        };
      }
      if (id === "moy") {
        return {
          rimColor: w === "squall" ? "rgba(186, 230, 253, 0.16)" : "rgba(254, 249, 195, 0.16)",
          rimFrom: "top",
          bounceColor: "rgba(134, 180, 96, 0.08)",
          shadowSkew: 0.3,
          grade: ""
        };
      }
      if (id === "warehouse") {
        return {
          rimColor: w === "flicker" ? "rgba(125, 211, 252, 0.2)" : "rgba(253, 224, 138, 0.18)",
          rimFrom: "top",
          bounceColor: "rgba(30, 26, 22, 0.16)",
          shadowSkew: 0.16,
          grade: "rgba(245, 158, 11, 0.03)"
        };
      }
      // bonk_front / default
      return {
        rimColor: w === "sunset" ? "rgba(251, 146, 60, 0.26)" : "rgba(147, 197, 253, 0.18)",
        rimFrom: "top",
        bounceColor: "rgba(30, 41, 59, 0.14)",
        shadowSkew: 0.28,
        grade: w === "sunset" ? "rgba(251, 146, 60, 0.04)" : "rgba(30, 58, 138, 0.04)"
      };
    }

    _drawPostProcess(ctx, W, H, stage, engine) {
      ctx.save();
      // 1. Subtle cohesive cinema lens vignette (deepens smoothly during Slow-Mo KO & Finish Him)
      const slowBoost = engine.slowMoFrames > 0 ? 0.24 : engine.phase === "FINISH_HIM" ? 0.16 : 0;
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.28, W * 0.5, H * 0.5, W * 0.72);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(0.7, `rgba(0,0,0,${0.08 + slowBoost * 0.4})`);
      vig.addColorStop(1, `rgba(0,0,0,${0.34 + slowBoost})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // 1b. Low-HP Danger Vignette (pulsing crimson edge synced to beat when either fighter < 25% HP)
      if (
        engine.phase === "FIGHT" &&
        engine.fighters &&
        engine.fighters.length === 2 &&
        engine.fighters.some((f) => f.health > 0 && f.health / Math.max(1, f.maxHealth) < 0.25)
      ) {
        const beat = this.sound ? this.sound.getBeatPulse() : Math.abs(Math.sin(this.tick * 0.12));
        const pulseAlpha = 0.12 + beat * 0.18;
        const dangerVig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.32, W * 0.5, H * 0.5, W * 0.72);
        dangerVig.addColorStop(0, "rgba(185, 28, 28, 0)");
        dangerVig.addColorStop(0.75, `rgba(185, 28, 28, ${(pulseAlpha * 0.35).toFixed(3)})`);
        dangerVig.addColorStop(1, `rgba(220, 38, 38, ${pulseAlpha.toFixed(3)})`);
        ctx.fillStyle = dangerVig;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Smooth 2.39:1 Cinematic Letterbox Bars for Intros, Ultimates, and Fatalities
      const wantLetterbox =
        engine.phase === "FATALITY" ||
        !!engine.ultimateCutIn ||
        (engine.phase === "INTRO" && engine.phaseTimer > 56) ||
        (engine.phase === "FINISH_HIM" && engine.finishLockFrames > 0);
      this.letterbox += ((wantLetterbox ? 1 : 0) - this.letterbox) * 0.14;
      if (this.letterbox > 0.01) {
        const barH = Math.round(46 * this.letterbox);
        ctx.fillStyle = "#040508";
        ctx.fillRect(0, 0, W, barH);
        ctx.fillRect(0, H - barH, W, barH);
        // Subtle metallic specular hairline edge
        ctx.fillStyle = `rgba(250, 204, 21, ${0.35 * this.letterbox})`;
        ctx.fillRect(0, barH - 1, W, 1);
        ctx.fillRect(0, H - barH, W, 1);
      }
      ctx.restore();
    }

    _drawMoodBackLayer(ctx, W, H, stage, engine) {
      const mood = engine.stageMood;
      if (!mood) return;
      const t = this.tick;
      const beat = this.sound ? this.sound.getBeatPulse() : Math.max(0, Math.sin(t * 0.14));

      ctx.save();
      if (mood.tint) {
        ctx.fillStyle = mood.tint;
        ctx.fillRect(0, 0, W, H);
      }

      const w = mood.weather;
      if (w === "sunset" || w === "dust" || w === "pollen") {
        // Diagonal golden sunbeams cutting across the arena
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 3; i++) {
          const sx = 180 + i * 370 + Math.sin(t * 0.006 + i) * 35;
          const grad = ctx.createLinearGradient(sx, 0, sx + 220, H * 0.85);
          grad.addColorStop(0, w === "sunset" ? "rgba(255, 148, 52, 0.09)" : "rgba(254, 240, 138, 0.05)");
          grad.addColorStop(1, "rgba(255, 220, 120, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 135, 0);
          ctx.lineTo(sx + 340, H * 0.9);
          ctx.lineTo(sx + 185, H * 0.9);
          ctx.closePath();
          ctx.fill();
        }
      } else if (w === "spotlights" || w === "neon" || w === "matchday") {
        // Sweeping colored spotlight / UV beams
        ctx.globalCompositeOperation = "lighter";
        const c1 = w === "neon" ? "rgba(236, 72, 153," : w === "matchday" ? "rgba(56, 189, 248," : "rgba(147, 197, 253,";
        const c2 = w === "neon" ? "rgba(168, 85, 247," : "rgba(255, 255, 255,";
        for (let i = 0; i < 2; i++) {
          const bx = i === 0 ? 320 : 960;
          const sway = Math.sin(t * (0.018 + i * 0.007) + i * 2.1) * 180;
          const a = 0.06 + beat * 0.035;
          const grad = ctx.createLinearGradient(bx, 0, bx + sway, H);
          grad.addColorStop(0, `${i === 0 ? c1 : c2} ${a * 1.4})`);
          grad.addColorStop(1, `${i === 0 ? c1 : c2} 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - 16, 0);
          ctx.lineTo(bx + 16, 0);
          ctx.lineTo(bx + sway + 145, H);
          ctx.lineTo(bx + sway - 145, H);
          ctx.closePath();
          ctx.fill();
        }
      } else if (w === "flicker") {
        // Subtle, occasional warehouse fluorescent dip (gentle, never strobing)
        const cycle = t % 320;
        if (cycle === 10 || cycle === 14) {
          ctx.fillStyle = "rgba(186, 230, 253, 0.06)";
          ctx.fillRect(0, 0, W, H);
        } else if (cycle === 18) {
          ctx.fillStyle = "rgba(2, 6, 23, 0.09)";
          ctx.fillRect(0, 0, W, H);
        }
      } else if (w === "rain") {
        // Rare distant Highland lightning flash
        if (t % 380 === 12 || t % 380 === 18) {
          ctx.fillStyle = "rgba(224, 242, 254, 0.22)";
          ctx.fillRect(0, 0, W, H);
        }
      } else if (w === "smoky") {
        // Warm amber pub haze
        const haze = ctx.createLinearGradient(0, H * 0.35, 0, H);
        haze.addColorStop(0, "rgba(245, 158, 11, 0)");
        haze.addColorStop(1, "rgba(180, 83, 9, 0.18)");
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, W, H);
      } else if (w === "outrun") {
        // Pulsing cyan/pink floor glow
        ctx.globalCompositeOperation = "lighter";
        const og = ctx.createRadialGradient(W * 0.5, H * 0.85, 30, W * 0.5, H * 0.85, 520);
        og.addColorStop(0, `rgba(34, 211, 238, ${0.10 + beat * 0.08})`);
        og.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = og;
        ctx.fillRect(0, H * 0.45, W, H * 0.55);
      }
      ctx.restore();
    }

    _drawMoodFrontLayer(ctx, W, H, stage, engine) {
      const mood = engine.stageMood;
      if (!mood) return;
      const w = mood.weather;
      const t = this.tick;

      ctx.save();
      if (w === "snow") {
        ctx.fillStyle = "rgba(241, 245, 249, 0.72)";
        for (let i = 0; i < 42; i++) {
          const x = ((i * 97 + t * (1.1 + (i % 3) * 0.4) + Math.sin(t * 0.03 + i) * 24) % (W + 40)) - 20;
          const y = ((i * 67 + t * (1.6 + (i % 4) * 0.45)) % (H + 20)) - 10;
          const r = 1.6 + (i % 3) * 1.1;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (w === "rain" || w === "squall") {
        const count = w === "rain" ? 58 : 32;
        ctx.strokeStyle = "rgba(186, 230, 253, 0.36)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const x = ((i * 73 - t * (w === "squall" ? 9.5 : 5.5)) % (W + 160) + (W + 160)) % (W + 160) - 80;
          const y = ((i * 53 + t * 17) % (H + 60)) - 30;
          ctx.moveTo(x, y);
          ctx.lineTo(x - (w === "squall" ? 14 : 7), y + 22);
        }
        ctx.stroke();
        if (w === "squall") {
          // Wind-blown Highland leaves
          ctx.fillStyle = "rgba(217, 119, 6, 0.65)";
          for (let i = 0; i < 10; i++) {
            const x = ((i * 151 - t * 6.5) % (W + 80) + (W + 80)) % (W + 80) - 40;
            const y = 140 + ((i * 89 + Math.sin(t * 0.06 + i) * 55) % 480);
            ctx.beginPath();
            ctx.ellipse(x, y, 5, 2.5, t * 0.08 + i, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (w === "mist") {
        // Soft, fully feathered Scottish Highland mist banks (zero hard top clipping!)
        for (let i = 0; i < 3; i++) {
          const mx = ((i * 510 + t * (0.45 + i * 0.15)) % (W + 640)) - 320;
          ctx.save();
          ctx.translate(mx, H * 0.86);
          ctx.scale(1.65, 0.55);
          const mg = ctx.createRadialGradient(0, 0, 20, 0, 0, 280);
          mg.addColorStop(0, "rgba(226, 232, 240, 0.14)");
          mg.addColorStop(0.55, "rgba(226, 232, 240, 0.06)");
          mg.addColorStop(1, "rgba(226, 232, 240, 0)");
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(0, 0, 280, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (w === "embers") {
        ctx.fillStyle = "rgba(255, 145, 45, 0.72)";
        for (let i = 0; i < 28; i++) {
          const x = ((i * 113 + Math.sin(t * 0.04 + i) * 28) % W + W) % W;
          const y = H - ((i * 47 + t * (1.2 + (i % 3) * 0.5)) % (H + 20));
          ctx.beginPath();
          ctx.arc(x, y, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (w === "dust" || w === "pollen") {
        ctx.fillStyle = w === "pollen" ? "rgba(254, 249, 195, 0.52)" : "rgba(255, 255, 255, 0.34)";
        for (let i = 0; i < 24; i++) {
          const x = ((i * 107 + t * 0.45 + Math.sin(t * 0.02 + i) * 20) % W + W) % W;
          const y = ((i * 71 + Math.cos(t * 0.025 + i) * 18) % (H - 80)) + 40;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 + (i % 2) * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (w === "party" && this.crowdExcitement > 0.35 && t % 11 === 0) {
        // Pub crowd camera flashbulbs on big combos & Ultimates!
        const fx = 120 + ((t * 193) % (W - 240));
        const fy = 180 + ((t * 97) % 240);
        const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 52);
        fg.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        fg.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = fg;
        ctx.fillRect(fx - 52, fy - 52, 104, 104);
      }
      ctx.restore();
    }

    // (Unused _drawIntroBanter removed in v1.0.0 — banter renders on the VS Clash screen)

    _drawBonusStageEntities(ctx, engine, stage) {
      const van = engine.bonusVan;
      if (!van) return;
      const floorY = stage.floorY;

      // 1. Heavy grounded 2-layer under-chassis + tyre contact shadows glued to the forecourt tarmac
      ctx.save();
      const shX = van.x + van.shakeX * 0.4;
      const shY = van.y;
      // Wide dark under-body chassis shadow
      const chassisGrad = ctx.createRadialGradient(shX, shY, 40, shX, shY, 455);
      chassisGrad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
      chassisGrad.addColorStop(0.75, "rgba(0, 0, 0, 0.45)");
      chassisGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = chassisGrad;
      ctx.beginPath();
      ctx.ellipse(shX, shY + 2, 455, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Deep black tyre contact patches directly under front & rear wheels
      ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
      ctx.beginPath();
      ctx.ellipse(shX - 310, shY + 1, 76, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(shX + 265, shY + 1, 76, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Hilti Van sprite (visible 950x415px anchored at wheel baseline with bottomPad=104 compensated!)
      const vanImg = this.assets.getBonus(`van_${van.stage || 0}`);
      ctx.save();
      const vx = van.x + van.shakeX;
      const vy = van.y; // Pivot right on the tarmac tyre-contact line so suspension squash never lifts the wheels!
      const sx = 1 + van.squashY * 0.55;
      const sy = 1 - van.squashY;
      ctx.translate(vx, vy);
      ctx.scale(sx, sy);
      const pad = van.bottomPad || 104;
      if (vanImg) {
        ctx.drawImage(vanImg, -van.w * 0.5, -van.h + pad, van.w, van.h);
      } else {
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(-450, -400, 900, 390);
      }

      // Brief impact flash overlay on heavy hits (pure additive fill, zero ctx.filter)
      if (van.hitFlash > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255, 240, 200, ${(van.hitFlash / 5) * 0.18})`;
        ctx.fillRect(-450, -405, 900, 395);
        ctx.globalCompositeOperation = "source-over";
      }

      // Flashing Amber Hazard Lights after first hit!
      if (van.hazardsOn && Math.floor(this.tick / 16) % 2 === 0 && van.stage < 3) {
        ctx.globalCompositeOperation = "lighter";
        const drawHazard = (hx, hy) => {
          const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, 32);
          g.addColorStop(0, "rgba(255, 220, 80, 0.95)");
          g.addColorStop(0.5, "rgba(245, 158, 11, 0.45)");
          g.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(hx, hy, 32, 0, Math.PI * 2);
          ctx.fill();
        };
        drawHazard(-425, -142); // Front indicator
        drawHazard(450, -155);  // Rear indicator
      }
      ctx.restore();

      // 3. Subtle floating "SMASH THE REAR / FRONT!" pulsing arrow prompt
      if (van.promptOtherSide !== 0 && van.promptTimer > 0) {
        const pulse = Math.sin(this.tick * 0.25) * 12;
        const targetX = van.x + van.promptOtherSide * 290 + pulse * van.promptOtherSide;
        const targetY = van.y - 430;
        ctx.save();
        ctx.font = "900 32px 'Bebas Neue', Impact, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#000";
        const arrow = van.promptOtherSide > 0 ? "SMASH REAR →" : "← SMASH FRONT";
        ctx.strokeText(arrow, targetX, targetY);
        ctx.fillStyle = "#38bdf8";
        ctx.fillText(arrow, targetX, targetY);
        ctx.restore();
      }
    }

    _drawBonusForegroundParts(ctx, engine) {
      const floorY = engine.stage.floorY;

      // 1. Spilled Hilti Hoovers & Tool Cases
      for (const h of engine.bonusHoovers || []) {
        if (h.dead) continue;
        // Ground shadow
        const hRatio = Math.max(0.25, 1 - (floorY - h.y) / 360);
        ctx.save();
        ctx.fillStyle = `rgba(0,0,0,${0.38 * hRatio})`;
        ctx.beginPath();
        ctx.ellipse(h.x, floorY + 2, h.r * 0.85 * hRatio, 9 * hRatio, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const key = h.kind === "case" ? "case" : (h.hp <= h.maxHp * 0.5 ? "hoover_1" : "hoover_0");
        const img = this.assets.getBonus(key);
        const drawSize = h.r * 2.15;
        ctx.save();
        ctx.translate(h.x, h.y - drawSize * 0.46);
        ctx.rotate(h.rot || 0);
        if (img) {
          ctx.drawImage(img, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        } else {
          ctx.fillStyle = "#dc2626";
          ctx.fillRect(-h.r, -h.r, h.r * 2, h.r * 2);
        }
        if (h.hitFlash > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.beginPath();
          ctx.arc(0, 0, drawSize * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Detached Flying Van Parts (mirror, wheel, bumper, rear door)
      for (const pt of engine.bonusParts || []) {
        const img = this.assets.getBonus(pt.spriteKey);
        if (!img) continue;
        const alpha = Math.min(1, pt.life / 30);
        const w = pt.spriteKey === "part_bumper" ? 150 : pt.spriteKey === "part_door" ? 110 : 96;
        const h = w * (img.height / Math.max(1, img.width));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }
    }

    _drawStage(ctx, W, H, stage, engine) {
      const bg = this.assets.getStageBg(stage.id);
      const vid = (!this.isMobile && this.assets.getStageVideo) ? this.assets.getStageVideo(stage.id) : null;

      const parallaxX = engine && engine.cameraX ? -((engine.cameraX - 640) * 0.042) : 0;
      ctx.save();
      ctx.translate(W * 0.5 + parallaxX, H * 0.5);
      ctx.scale(1.045, 1.045);
      ctx.translate(-W * 0.5, -H * 0.5);
      const drewVideo = vid ? vid.draw(ctx, W, H) : false;

      if (drewVideo || bg) {
        if (!drewVideo && bg) {
          // Cover-fit uploaded background image with 2.5D parallax overscan
          const scale = Math.max(W / bg.width, H / bg.height);
          const dw = bg.width * scale;
          const dh = bg.height * scale;
          ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
        }
        ctx.restore();
        // Subtle grounding vignette so fighters pop clearly
        if (stage.ambientTint) {
          ctx.fillStyle = stage.ambientTint;
          ctx.fillRect(0, 0, W, H);
        }
        const grad = ctx.createLinearGradient(0, stage.floorY - 60, 0, H);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.48)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, stage.floorY - 60, W, H - (stage.floorY - 60));

        // Live stage animations (concert lights, stove glow)
        this._drawStageAnimations(ctx, W, H, stage);
      } else {
        ctx.restore();
        // Atmospheric procedural fallback arena
        const sky = ctx.createLinearGradient(0, 0, 0, stage.floorY);
        sky.addColorStop(0, stage.skyTop);
        sky.addColorStop(1, stage.skyBottom);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Moon / eclipse glow
        ctx.save();
        const mx = stage.id === "the_pit" ? W * 0.72 : W * 0.5;
        const my = 148;
        const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 150);
        mg.addColorStop(0, stage.moonColor);
        mg.addColorStop(0.35, "rgba(255,255,255,0.12)");
        mg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, 150, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Distant silhouette pillars / mountains
        ctx.fillStyle = "rgba(8, 8, 14, 0.72)";
        for (let i = 0; i < 8; i++) {
          const px = i * 185 + 24;
          const ph = 180 + (i % 3) * 55;
          ctx.fillRect(px, stage.floorY - ph, 54, ph);
        }

        // Stone combat floor with perspective grid lines
        const floorGrad = ctx.createLinearGradient(0, stage.floorY, 0, H);
        floorGrad.addColorStop(0, stage.groundEdgeColor);
        floorGrad.addColorStop(0.08, stage.groundColor);
        floorGrad.addColorStop(1, "#0b0b0e");
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, stage.floorY, W, H - stage.floorY);

        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 2;
        for (let i = -6; i <= 6; i++) {
          ctx.beginPath();
          ctx.moveTo(W / 2 + i * 110, stage.floorY);
          ctx.lineTo(W / 2 + i * 240, H);
          ctx.stroke();
        }
      }

      // Ambient particles (mist or rising embers — positions stepped at 60Hz in stepEffects)
      for (const a of this.ambient) {
        ctx.fillStyle =
          stage.particles === "embers"
            ? `rgba(255, 120, 40, ${a.alpha})`
            : `rgba(180, 200, 240, ${a.alpha * 0.25})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _getSkinAwareDamagedSprite(fighterId, poseKey, spriteImg, tier) {
      const key = `${fighterId}:${poseKey}:t${tier}`;
      if (this.damageCache.has(key)) return this.damageCache.get(key);

      const c = document.createElement("canvas");
      c.width = spriteImg.width;
      c.height = spriteImg.height;
      const g = c.getContext("2d");
      g.drawImage(spriteImg, 0, 0);

      // Smooth, natural source-atop scuffs on clothing + subtle face/cheek graze (fast & artifact-free on web & mobile)
      g.globalCompositeOperation = "source-atop";
      const w = c.width;
      const h = c.height;
      const sc = tier === 3 ? 0.34 : tier === 2 ? 0.22 : 0.12;
      // Soft dusty/soot fabric scuffs strictly on torso & knees (no red blobs on clothing!)
      for (const [fx, fy, fr] of [[0.46, 0.42, 0.22], [0.54, 0.56, 0.19], [0.42, 0.72, 0.20], [0.58, 0.74, 0.19]]) {
        const grd = g.createRadialGradient(w * fx, h * fy, 2, w * fx, h * fy, w * fr);
        grd.addColorStop(0, `rgba(38, 30, 24, ${sc})`);
        grd.addColorStop(1, "rgba(38, 30, 24, 0)");
        g.fillStyle = grd;
        g.fillRect(0, 0, w, h);
      }
      // Subtle bruise + crimson graze on upper face/cheek zone only (Tier 2 & 3)
      if (tier >= 2) {
        const ba = tier === 3 ? 0.38 : 0.24;
        const fg = g.createRadialGradient(w * 0.48, h * 0.13, 2, w * 0.48, h * 0.13, w * 0.11);
        fg.addColorStop(0, `rgba(135, 16, 18, ${ba})`);
        fg.addColorStop(0.6, `rgba(72, 20, 28, ${ba * 0.45})`);
        fg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = fg;
        g.fillRect(0, 0, w, h);
      }
      g.globalCompositeOperation = "source-over";

      if (this.damageCache.size > 90) this.damageCache.clear();
      this.damageCache.set(key, c);
      return c;
    }

    _drawFloorMarks(ctx, marks) {
      // Photorealistic blood pool decals for crimson splatters + organic feathered marks for soot/cake/yoghurt
      const poolImg = this.assets.getVfx ? this.assets.getVfx("blood_pool") : null;
      ctx.save();
      for (const m of marks) {
        const isBlood = poolImg && (!m.color || /^#(?:b8|dc|99|ef|7f|a8|c8|e1)/i.test(m.color));
        if (isBlood) {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.globalAlpha = Math.min(0.88, m.alpha * 0.92);
          const w = m.rx * 2.4;
          const h = Math.max(14, m.ry * 2.2);
          ctx.drawImage(poolImg, -w / 2, -h / 2, w, h);
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.scale(1, Math.max(0.16, m.ry / Math.max(1, m.rx)));
        const core = ctx.createRadialGradient(0, 0, 1, 0, 0, m.rx);
        core.addColorStop(0, m.color);
        core.addColorStop(0.55, m.color);
        core.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = m.alpha * 0.72;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Satellite droplets for realistic splatter silhouette
        if (m.blobs) {
          for (const b of m.blobs) {
            ctx.save();
            ctx.translate(m.x + b.ox, m.y + b.oy);
            ctx.scale(1, Math.max(0.18, b.ry / Math.max(1, b.rx)));
            const bg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, b.rx);
            bg.addColorStop(0, m.color);
            bg.addColorStop(0.6, m.color);
            bg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = m.alpha * 0.65;
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    _drawStageAnimations(ctx, W, H, stage) {
      const t = this.tick;
      const beat = this.sound ? this.sound.getBeatPulse() : Math.max(0, Math.sin(t * 0.14));

      if (stage.id === "pub") {
        // Sweeping Concert Spotlights & Pulsing Purple/Blue Floor Reflections
        const cheer = this.crowdExcitement;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const beams = [
          { x: 525, y: 84, color: "rgba(56, 189, 248, ", speed: 0.022, phase: 0 },
          { x: 690, y: 82, color: "rgba(192, 132, 252, ", speed: 0.018, phase: 1.8 },
          { x: 870, y: 84, color: "rgba(232, 121, 249, ", speed: 0.025, phase: 3.4 }
        ];
        for (const b of beams) {
          const swing = Math.sin(t * b.speed + b.phase) * 145;
          const alpha = 0.07 + beat * 0.065 + cheer * 0.04;
          const grad = ctx.createLinearGradient(b.x, b.y, b.x + swing, 620);
          grad.addColorStop(0, `${b.color}${alpha * 1.4})`);
          grad.addColorStop(0.65, `${b.color}${alpha * 0.55})`);
          grad.addColorStop(1, `${b.color}0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(b.x - 10, b.y);
          ctx.lineTo(b.x + 10, b.y);
          ctx.lineTo(b.x + swing + 115, 650);
          ctx.lineTo(b.x + swing - 115, 650);
          ctx.closePath();
          ctx.fill();
        }

        // Pulsing floor reflection pool on the wooden pub floor
        const floorGlow = ctx.createRadialGradient(660, 625, 20, 660, 625, 360);
        floorGlow.addColorStop(0, `rgba(192, 132, 252, ${0.11 + beat * 0.1})`);
        floorGlow.addColorStop(0.5, `rgba(56, 189, 248, ${0.06 + beat * 0.06})`);
        floorGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = floorGlow;
        ctx.fillRect(260, 520, 820, 200);

        ctx.restore();
      } else if (stage.id === "bonk") {
        // Gentle, slow warm hearth glow from the wood-burning stoves (no harsh strobe)
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const warmth = 0.055 + Math.sin(t * 0.045) * 0.014;
        const glow = ctx.createRadialGradient(640, 520, 30, 640, 560, 420);
        glow.addColorStop(0, `rgba(255, 130, 40, ${warmth})`);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(180, 300, 920, 400);
        ctx.restore();
      } else if (stage.id === "hollywood_bowl") {
        // Subtle pulsing neon pink & cyan floor shimmer on the bowling approach
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const shimmer = 0.06 + beat * 0.06;
        const ng = ctx.createRadialGradient(640, 620, 20, 640, 620, 420);
        ng.addColorStop(0, `rgba(236, 72, 153, ${shimmer})`);
        ng.addColorStop(0.55, `rgba(56, 189, 248, ${shimmer * 0.7})`);
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.fillRect(180, 500, 920, 220);
        ctx.restore();
      }
    }

    _drawShadow(ctx, f, floorY, stageLight) {
      const airHeight = Math.max(0, floorY - f.y);
      const airRatio = Math.max(0.28, 1 - airHeight / 340);
      const footY = floorY + (f.def.sprites?.offsetY || 0) - 5;
      const isFlat = (f.state === "dead" || f.state === "knockdown") && airHeight < 10;

      ctx.save();

      // 1. Tight contact shadow (ambient occlusion hugging directly under boots or full knocked-out body)
      const contactW = (isFlat ? 155 : 94) * airRatio;
      const contactH = (isFlat ? 20 : 15) * airRatio;
      ctx.save();
      ctx.translate(f.x, footY + (isFlat ? 2 : 0));
      ctx.scale(1, contactH / Math.max(1, contactW));
      const ao = ctx.createRadialGradient(0, 0, 10, 0, 0, contactW);
      ao.addColorStop(0, `rgba(0, 0, 0, ${(isFlat ? 0.62 : 0.74) * airRatio})`);
      ao.addColorStop(0.6, `rgba(0, 0, 0, ${0.32 * airRatio})`);
      ao.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = ao;
      ctx.beginPath();
      ctx.arc(0, 0, contactW, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Projected silhouette shadow on desktop only (skip 512x512 offscreen shadowCanvas & live blur on mobile!)
      if (!this.isMobile && !isFlat && f.dissolveProgress < 0.95) {
        const resolved = this._resolveSpritePose(f);
        const spriteImg = resolved.img;
        const poseKey = resolved.key;
        if (spriteImg) {
          const cfgScale = f.def.sprites?.scale || 1.0;
          const refHeight = f.def.sprites?.refHeight;
          let drawW, drawH;
          if (refHeight) {
            const pxScale = (f.stats.height * cfgScale) / refHeight;
            drawW = spriteImg.width * pxScale;
            drawH = spriteImg.height * pxScale;
          } else {
            drawH = f.stats.height * cfgScale;
            drawW = drawH * (spriteImg.width / Math.max(1, spriteImg.height));
          }

          const sctx = this.shadowCtx;
          const sw = Math.min(512, Math.ceil(drawW));
          const sh = Math.min(512, Math.ceil(drawH));
          sctx.clearRect(0, 0, 512, 512);
          sctx.globalCompositeOperation = "source-over";
          sctx.drawImage(spriteImg, 0, 0, sw, sh);
          sctx.globalCompositeOperation = "source-in";
          sctx.fillStyle = "#050408";
          sctx.fillRect(0, 0, sw, sh);
          sctx.globalCompositeOperation = "source-over";

          const skewStrength = stageLight ? stageLight.shadowSkew : 0.26;
          const lightSkew = ((f.x - 640) / 640) * skewStrength;
          const flip = f.facing * (f.def.sprites?.facingRightByDefault === false ? -1 : 1);
          const anchorX = f.def.sprites?.anchors?.[poseKey] ?? 0.5;

          ctx.translate(f.x, footY + 1);
          ctx.transform(1, 0, lightSkew, 1, 0, 0);
          ctx.scale(flip, 0.18 * airRatio);
          ctx.globalAlpha = 0.28 * airRatio * (1 - f.dissolveProgress);
          ctx.drawImage(this.shadowCanvas, 0, 0, sw, sh, -drawW * anchorX, -drawH - airHeight * 0.25, drawW, drawH);
        }
      }

      ctx.restore();
    }

    _resolveSpritePose(f) {
      // Multi-frame animation resolver: smooth startup -> impact -> retract -> idle (no double hits!)
      const id = f.def.id;
      const has = (key) => this.assets.images.get(`fighter:${id}:${key}`) || null;

      if (f.ultimateAuraFrames > 0 && has("ultimate")) {
        return { img: has("ultimate"), key: "ultimate" };
      }

      if (f.state === "victory") {
        if (has("victory")) return { img: has("victory"), key: "victory" };
        return { img: this.assets.getFighterPose(id, "idle"), key: "idle" };
      }

      if (f.state === "dizzy") {
        if (has("dizzy")) return { img: has("dizzy"), key: "dizzy" };
        return { img: this.assets.getFighterPose(id, "hit"), key: "hit" };
      }

      if (f.state === "throw_active" || f.state === "grabbed") {
        const pKey = f.pose || (f.state === "grabbed" ? "grabbed" : "grab");
        if (has(pKey)) return { img: has(pKey), key: pKey };
        return { img: this.assets.getFighterPose(id, f.state === "grabbed" ? "hit" : "punch"), key: pKey };
      }

      if ((f.parryPoseFrames > 0 || f.cushionCounterFrames > 0) && has("parry")) {
        return { img: has("parry"), key: "parry" };
      }

      if (f.state === "idle") {
        // Matched Sheet C 2-pose breathing stance (zero stance/lighting jump between sheets!)
        if (has("idle_2") && has("idle_3")) {
          const cycleMs = f.battleWear > 0.5 ? 740 : 900;
          const ph = (performance.now() + f.slot * 310) % cycleMs;
          const half = cycleMs * 0.5;
          const key = ph < half ? "idle_2" : "idle_3";
          const nextKey = ph < half ? "idle_3" : "idle_2";
          const blendMs = 95;
          const distToFlip = ph < half ? half - ph : cycleMs - ph;
          const blendAlpha = distToFlip <= blendMs ? 1 - distToFlip / blendMs : 0;
          return {
            img: has(key),
            key,
            blendImg: blendAlpha > 0 ? has(nextKey) : null,
            blendAlpha
          };
        }
        return { img: this.assets.getFighterPose(id, "idle"), key: "idle" };
      }

      if ((f.state === "block" || f.state === "blockstun") && f._crouchBlock && has("crouch_block")) {
        return { img: has("crouch_block"), key: "crouch_block" };
      }

      if (f.state === "walk") {
        // Keep each walk loop self-contained to one matched sprite sheet (no cross-sheet height/face/hair pop!):
        // Human fighters use matched walk_1..3; Bella walks upright (walk_1..3) and drops to all-fours (walk_4..6) on dash!
        const hasAllFours = has("walk_4") && has("walk_5") && has("walk_6");
        const seq =
          id === "bella" && f.dashFrames > 0 && hasAllFours
            ? ["walk_4", "walk_5", "walk_6"]
            : ["walk_1", "walk_2", "walk_3", "walk_2"];
        const key = seq[Math.floor(f.walkCycle * 0.45) % seq.length];
        if (has(key)) return { img: has(key), key };
        return { img: this.assets.getFighterPose(id, "walk"), key: "walk" };
      }

      if ((f.state === "attack" || f.state === "special") && f.currentMove) {
        const m = f.currentMove;
        const M = FG.DATA.MOVES;
        const p = f.pose;
        const activeEnd = m.startup + m.active + 2; // brief 2-frame hold so impact reads crisply

        // Phase 5: Fighter-specific Sheet E signature pose for Phase 4 Command Normals & Back+Specials
        const cmdPoseMoves = {
          chris: ["fwdHP"],
          reagan: ["fwdHP"],
          bob: ["fwdHP"],
          bernie: ["fwdHK"],
          deborah: ["fwdHP", "backSpecial"],
          neil: ["fwdHK", "backSpecial"],
          alex: ["fwdHK"],
          fraser: ["fwdHK"],
          olaf: ["backSpecial"],
          andrew: ["backSpecial"],
          emma: ["backSpecial"],
          bella: ["backSpecial"]
        };
        const useCmdPose = has("cmd_pose") && m?.baseKey && (cmdPoseMoves[id] || []).includes(m.baseKey);

        // Dedicated Sheet C / E poses: signature cmd_pose, true crouch punch, true crouch kick, flying jump kick!
        let impactKey = p;
        let windupKey = null;
        if (useCmdPose) {
          impactKey = "cmd_pose";
          windupKey = p === "kick_high" ? "kick_chamber" : p === "punch_high" ? "punch_windup" : null;
        } else if ((m?.baseKey === "lowPunch" || p === "punch_low") && has("crouch_punch")) {
          impactKey = "crouch_punch";
          windupKey = has("crouch") ? "crouch" : null;
        } else if ((m?.baseKey === "lowKick" || p === "kick_low") && has("crouch_kick")) {
          impactKey = "crouch_kick";
          windupKey = has("crouch") ? "crouch" : null;
        } else if ((p === "jump_kick" || m?.baseKey === "jumpKick" || m?.baseKey === "jumpLowKick") && has("jump_kick")) {
          impactKey = "jump_kick";
          windupKey = has("jump") ? "jump" : null;
        } else if (p === "throw" && has("grab")) {
          impactKey = "grab";
          windupKey = null;
        } else if (p === "punch_high" || p === "punch_low" || p === "throw") {
          windupKey = "punch_windup";
        } else if (p === "kick_high" || p === "kick_low" || p === "jump_kick") {
          windupKey = "kick_chamber";
        } else if (p === "uppercut") {
          windupKey = "uppercut_windup";
        }

        if (f.stateFrame < m.startup) {
          if (windupKey && has(windupKey)) return { img: has(windupKey), key: windupKey };
          return { img: has(impactKey) || this.assets.getFighterPose(id, impactKey), key: impactKey };
        }
        if (f.stateFrame < activeEnd) {
          return { img: has(impactKey) || this.assets.getFighterPose(id, impactKey), key: impactKey };
        }
        // Recovery: smoothly retract through windup, then settle cleanly
        if (windupKey && has(windupKey) && f.stateFrame < activeEnd + 5) {
          return { img: has(windupKey), key: windupKey };
        }
        return { img: this.assets.getFighterPose(id, "idle"), key: "idle" };
      }

      const exact = has(f.pose);
      if (exact) return { img: exact, key: f.pose };
      return { img: this.assets.getFighterPose(id, f.pose), key: f.pose };
    }

    _drawAfterimages(ctx, f) {
      if (!f.afterimages || !f.afterimages.length) return;
      const cfgScale = f.def.sprites?.scale || 1.0;
      const refHeight = f.def.sprites?.refHeight;

      for (const g of f.afterimages) {
        const img = this.assets.getFighterPose(f.def.id, g.pose || "walk_1");
        if (!img) continue;
        let drawW, drawH;
        if (refHeight) {
          const pxScale = (f.stats.height * cfgScale) / refHeight;
          drawW = img.width * pxScale;
          drawH = img.height * pxScale;
        } else {
          drawH = f.stats.height * cfgScale;
          drawW = drawH * (img.width / Math.max(1, img.height));
        }
        const anchorX = f.def.sprites?.anchors?.[g.pose] ?? 0.5;
        const lifeRatio = Math.max(0, g.life / (g.maxLife || 12));
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.scale(g.facing, 1);
        if (g.skew) ctx.transform(1, 0, g.skew, 1, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = lifeRatio * 0.30;
        ctx.drawImage(img, -drawW * anchorX, -drawH + (f.def.sprites?.offsetY || 0), drawW, drawH);
        ctx.restore();
      }
    }

    _drawFlairArc(ctx, f) {
      if (f.state !== "attack" || !f.currentMove) return;
      const m = f.currentMove;
      const M = FG.DATA.MOVES;
      if (f.stateFrame < m.startup - 1 || f.stateFrame > m.startup + m.active + 2) return;
      const accent = f.def.palette?.accent || "#fde047";

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.facing, 1);
      ctx.globalCompositeOperation = "lighter";

      if (m.flair === "haymaker" || m.flair === "dashRam" || m.flair === "dashBlitz") {
        // Blazing horizontal haymaker / Signature Dash Strike shock-streak!
        const c = m.calloutColor || accent;
        const grad = ctx.createLinearGradient(25, -240, 215, -240);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.55, c);
        grad.addColorStop(1, "#ffffff");
        ctx.strokeStyle = grad;
        ctx.lineWidth = m.dashStyle ? 18 : 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(25, -245);
        ctx.quadraticCurveTo(115, -272, 212, -238);
        ctx.stroke();
      } else if (m.flair === "overheadKick" || m.flair === "dashHop" || m.flair === "snapCounter") {
        // Sweeping overhead crescent kick / dash-hop slash
        const c = m.calloutColor || accent;
        ctx.strokeStyle = c;
        ctx.lineWidth = 11;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(48, -225, 138, -1.25, 0.25);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(48, -225, 138, -1.1, 0.18);
        ctx.stroke();
      } else if (m.flair === "diveKick" || m.flair === "meteorSlam") {
        // Diagonal downward dive-kick / Meteor Slam streak
        const grad = ctx.createLinearGradient(10, -240, 155, -70);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.6, m.calloutColor || "#34d399");
        grad.addColorStop(1, "#ffffff");
        ctx.strokeStyle = grad;
        ctx.lineWidth = m.flair === "meteorSlam" ? 15 : 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(15, -230);
        ctx.lineTo(148, -76);
        ctx.stroke();
      } else if (m.flair === "dashSlide") {
        // Low ground-skimming slide streak
        const grad = ctx.createLinearGradient(10, -45, 185, -45);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.6, "#34d399");
        grad.addColorStop(1, "#ffffff");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 11;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(15, -48);
        ctx.lineTo(182, -40);
        ctx.stroke();
      } else if (m?.baseKey === "lowPunch") {
        // Crisp mid/body-level jab streak
        const grad = ctx.createLinearGradient(35, -210, 165, -210);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.6, "rgba(251, 146, 60, 0.65)");
        grad.addColorStop(1, "rgba(255,255,255,0.85)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(40, -212);
        ctx.lineTo(162, -206);
        ctx.stroke();
      } else if (m?.baseKey === "lowKick") {
        // Low shin-height sweeping arc (readable low attack cue!)
        ctx.strokeStyle = "rgba(52, 211, 153, 0.68)";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(48, -110, 118, 0.05, 0.82);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.8)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(48, -110, 118, 0.15, 0.76);
        ctx.stroke();
      } else if (m?.baseKey === "highKick") {
        // High head-level kick arc
        ctx.strokeStyle = "rgba(96, 165, 250, 0.62)";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(44, -225, 128, -0.95, -0.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFighter(ctx, f, stageLight, engine) {
      const resolved = this._resolveSpritePose(f);
      const spriteImg = resolved.img;
      const poseKey = resolved.key;
      ctx.save();

      // Dissolve fade during fatality
      if (f.dissolveProgress > 0) {
        ctx.globalAlpha = Math.max(0, 1 - f.dissolveProgress);
      }

      // Dizzy wobble + Hitstop struck-fighter micro-shake
      const dizzyOffset = f.state === "dizzy" ? Math.sin(this.tick * 0.25) * 6 : 0;
      const impactJitter = f.impactShakeFrames > 0 ? ((this.tick % 2 === 0 ? 1 : -1) * Math.min(6, f.impactShakeFrames + 2)) : 0;
      ctx.translate(f.x + dizzyOffset + impactJitter, f.y);

      const flip = f.facing * (f.def.sprites?.facingRightByDefault === false ? -1 : 1);
      ctx.scale(flip, 1);

      if (spriteImg) {
        // Consistent real-world human scale across all poses (fixes crouch shrinking!)
        const cfgScale = f.def.sprites?.scale || 1.0;
        const refHeight = f.def.sprites?.refHeight;
        let drawW, drawH;

        if (refHeight) {
          const pxScale = (f.stats.height * cfgScale) / refHeight;
          drawW = spriteImg.width * pxScale;
          drawH = spriteImg.height * pxScale;
        } else {
          const targetH = f.stats.height * cfgScale;
          const aspect = spriteImg.width / Math.max(1, spriteImg.height);
          drawH = targetH;
          drawW = drawH * aspect;
          if (f.isCrouching() && poseKey !== "crouch") {
            drawH = targetH * 0.78;
          }
        }

        // Subtle procedural polish without distorting dedicated poses
        const hasDedicatedWalk = poseKey.startsWith("walk_");
        const hasDedicatedKO = poseKey === "ko" && this.assets.images.get(`fighter:${f.def.id}:ko`);

        if (f.state === "walk" && !hasDedicatedWalk) {
          const bob = Math.abs(Math.sin(f.walkCycle)) * 4;
          ctx.translate(0, -bob);
        } else if (f.state === "hitstun") {
          ctx.translate(-6, 0);
          ctx.rotate(-0.05);
        } else if ((f.state === "knockdown" || f.state === "dead") && !hasDedicatedKO) {
          ctx.translate(0, -24);
          ctx.rotate(-Math.PI / 2);
        } else if (f.state === "idle") {
          // Only use procedural breathing stretch if fighter doesn't have Sheet C animated idle frames
          if (!this.assets.images.get(`fighter:${f.def.id}:idle_2`)) {
            const fatigue = 1 + (f.battleWear || 0) * 1.1;
            const breath = Math.sin(this.tick * (0.08 * fatigue) + f.slot) * (0.008 * fatigue);
            ctx.scale(1 - breath * 0.5, 1 + breath);
          }
        } else if (f.state === "attack" && f.currentMove) {
          // Zero vertical squashing when dedicated crouch/jump poses exist!
          const m = f.currentMove;
          const M = FG.DATA.MOVES;
          const hasDedicatedLow = poseKey === "crouch_punch" || poseKey === "crouch_kick" || poseKey === "crouch";
          if (m?.baseKey === "lowPunch" && !hasDedicatedLow) {
            ctx.translate(8, 12);
            ctx.rotate(0.11);
            ctx.scale(1.03, 0.90);
          } else if (m?.baseKey === "highPunch") {
            ctx.translate(4, -2);
          } else if (m?.baseKey === "lowKick" && !hasDedicatedLow) {
            ctx.translate(6, 15);
            ctx.rotate(0.14);
            ctx.scale(1.04, 0.88);
          } else if (m?.baseKey === "highKick") {
            ctx.translate(-4, -3);
            ctx.rotate(-0.06);
          } else if ((m?.baseKey === "jumpLowKick" || m.flair === "meteorSlam") && poseKey !== "jump_kick") {
            ctx.rotate(m.flair === "meteorSlam" ? 0.42 : 0.32);
          } else if (m.flair === "meteorSlam") {
            ctx.rotate(0.24);
          } else if (m.flair === "dashSlide") {
            ctx.translate(16, 12);
            ctx.rotate(-0.14);
          } else if (m.dashStyle) {
            ctx.translate(12, -2);
            ctx.rotate(0.08);
          }
        }

        // Subtle 4-6% vertical squash + horizontal stretch on jump landings & crouch transitions (anchored at feet!)
        if (f.squashFrames > 0) {
          const sq = Math.min(1, f.squashFrames / 5);
          ctx.scale(1 + sq * 0.055, 1 - sq * 0.055);
        }

        // Subtle kinetic forward lean (feet pinned at y=0) on dashes, lunging strikes, and throws
        let kineticSkew = 0;
        if (f.dashFrames > 0) {
          kineticSkew = f.dashDir === f.facing ? -0.10 : 0.08;
        } else if (f.state === "throw_active") {
          kineticSkew = poseKey === "throw_slam" ? -0.10 : -0.06;
        } else if (f.state === "attack" && f.currentMove) {
          const m = f.currentMove;
          const M = FG.DATA.MOVES;
          if (m.dashStyle || m.flair === "dashSlide" || m?.baseKey === "highPunch" || m?.baseKey === "uppercut") {
            kineticSkew = -0.07;
          }
        }
        if (kineticSkew !== 0) {
          ctx.transform(1, 0, kineticSkew, 1, 0, 0);
        }

        if (f.hitFlash > 0) {
          // iOS-safe hit flash: additive white overdraw is drawn right after the sprite (no live ctx.filter)
        } else if (f.ultimateAuraFrames > 0) {
          const auraC = f.ultimateAuraColor || "#facc15";
          const pulse = 1 + Math.sin(this.tick * 0.5) * 0.04;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const ag = ctx.createRadialGradient(0, -drawH * 0.5, 18, 0, -drawH * 0.5, drawH * 0.65 * pulse);
          ag.addColorStop(0, auraC);
          ag.addColorStop(0.55, auraC + "66");
          ag.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.ellipse(0, -drawH * 0.5, drawW * 0.85 * pulse, drawH * 0.64 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.scale(1.07, 1.07);
        }

        // Draw anchored to torso/pelvis pivot with real-time Stage Lighting & Energy Spill!
        const defaultAnchors = {
          crouch_punch: 0.36, crouch_kick: 0.32, crouch_block: 0.48, jump_kick: 0.42,
          grab: 0.36, throw_hoist: 0.45, throw_slam: 0.36, grabbed: 0.5, dizzy: 0.5, parry: 0.44,
          cmd_pose: 0.44
        };
        const anchorX = f.def.sprites?.anchors?.[poseKey] ?? defaultAnchors[poseKey] ?? 0.5;
        const wear = f.battleWear || 0;
        const dmgTier = wear > 0.65 ? 3 : wear > 0.4 ? 2 : wear > 0.2 ? 1 : 0;
        const baseSprite =
          dmgTier > 0 && f.ultimateAuraFrames <= 0
            ? this._getSkinAwareDamagedSprite(f.def.id, poseKey, spriteImg, dmgTier)
            : spriteImg;

        const litImg = this._renderLitSprite(baseSprite, f, stageLight, engine, poseKey, dmgTier);
        const offsetY = f.def.sprites?.offsetY || 0;
        if (resolved.blendImg && resolved.blendAlpha > 0.01 && f.ultimateAuraFrames <= 0) {
          // Keep base sprite at 100% opacity so fighters NEVER turn translucent during idle transitions!
          const bSprite = resolved.blendImg;
          const bPxScale = refHeight ? (f.stats.height * cfgScale) / refHeight : drawH / Math.max(1, bSprite.height);
          const bW = bSprite.width * bPxScale;
          const bH = bSprite.height * bPxScale;
          const litBlend = this._renderLitSprite(bSprite, f, stageLight, engine, poseKey + "_b", dmgTier);
          ctx.save();
          ctx.globalAlpha = 1;
          ctx.drawImage(litImg, 0, 0, litImg._litW || litImg.width, litImg._litH || litImg.height, -drawW * anchorX, -drawH + offsetY, drawW, drawH);
          ctx.globalAlpha = resolved.blendAlpha;
          ctx.drawImage(litBlend, 0, 0, litBlend._litW || litBlend.width, litBlend._litH || litBlend.height, -bW * anchorX, -bH + offsetY, bW, bH);
          ctx.restore();
        } else {
          ctx.drawImage(litImg, 0, 0, litImg._litW || litImg.width, litImg._litH || litImg.height, -drawW * anchorX, -drawH + offsetY, drawW, drawH);
        }

        if (f.hitFlash > 0 && f.ultimateAuraFrames <= 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(0.8, (f.hitFlash / 7) * 0.8);
          ctx.drawImage(litImg, 0, 0, litImg._litW || litImg.width, litImg._litH || litImg.height, -drawW * anchorX, -drawH + offsetY, drawW, drawH);
          ctx.restore();
        }

        // Occasional sweat/exhaustion mist when heavily battered (Tier 3)
        if (dmgTier === 3 && f.ultimateAuraFrames <= 0 && this.tick % 16 === f.slot * 8) {
          this.particles.push({
            kind: "droplet",
            x: f.x + (Math.random() - 0.5) * 34,
            y: f.y - drawH * 0.82,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -1.4 - Math.random() * 1.2,
            gravity: 0.14,
            size: 2.2,
            color: "rgba(226, 232, 240, 0.75)",
            life: 24,
            maxLife: 24
          });
        }
        ctx.filter = "none";

        // Seamless additive blast flare blending the feathered forward edge of Ultimate Forms
        if (f.ultimateAuraFrames > 0) {
          const auraC = f.ultimateAuraColor || "#facc15";
          const edgeX = drawW * (1 - anchorX) - 24;
          const midY = -drawH * 0.62;
          const pulse = 0.85 + Math.sin(this.tick * 0.65) * 0.25;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const bg = ctx.createRadialGradient(edgeX, midY, 8, edgeX + 35, midY, 135 * pulse);
          bg.addColorStop(0, "rgba(255,255,255,0.85)");
          bg.addColorStop(0.32, auraC + "cc");
          bg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.ellipse(edgeX + 25, midY, 130 * pulse, 72 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Bella's "Postman's Treat!" — glowing golden dog biscuit floating above her head!
          if (f.def.id === "bella") {
            const treatImg = this.assets.getProp("dog_treat");
            if (treatImg) {
              const bob = Math.sin(this.tick * 0.28) * 8;
              const tw = 96;
              const th = tw * (treatImg.height / Math.max(1, treatImg.width));
              ctx.save();
              ctx.translate(0, -drawH - 26 + bob);
              ctx.rotate(Math.sin(this.tick * 0.16) * 0.14);
              ctx.drawImage(treatImg, -tw / 2, -th / 2, tw, th);
              ctx.restore();
            }
          }
        }
      } else {
        // Articulated shaded placeholder fighter (looks clean and readable immediately)
        this._drawProceduralFighter(ctx, f);
      }

      ctx.restore();
    }

    _drawVictorySpotlight(ctx, f, floorY) {
      // Dramatic overhead arcade victory spotlight beam shining onto the winner
      const accent = f.def.palette?.accent || "#facc15";
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const beam = ctx.createLinearGradient(f.x, 0, f.x, floorY + 25);
      beam.addColorStop(0, "rgba(254, 249, 195, 0.24)");
      beam.addColorStop(0.65, "rgba(254, 240, 138, 0.11)");
      beam.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(f.x - 42, 0);
      ctx.lineTo(f.x + 42, 0);
      ctx.lineTo(f.x + 175, floorY + 25);
      ctx.lineTo(f.x - 175, floorY + 25);
      ctx.closePath();
      ctx.fill();

      // Floor spotlight pool
      const pool = ctx.createRadialGradient(f.x, floorY, 10, f.x, floorY, 155);
      pool.addColorStop(0, accent + "44");
      pool.addColorStop(0.55, "rgba(254, 240, 138, 0.16)");
      pool.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(f.x, floorY + 2, 155, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawDizzyStars(ctx, f) {
      // Classic orbiting golden arcade stars above stunned fighter during FINISH HIM/HER!
      const headY = f.y - (f.stats.height * (f.def.sprites?.scale || 1.35)) - 12;
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const ang = this.tick * 0.12 + (i * Math.PI * 2) / 4;
        const sx = f.x + Math.cos(ang) * 52;
        const sy = headY + Math.sin(ang) * 14;
        const sc = 0.72 + (Math.sin(ang) + 1) * 0.25;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(sc, sc);
        ctx.rotate(this.tick * 0.15 + i);
        ctx.fillStyle = "#fef08a";
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 10 : 4.5;
          const a = (k * Math.PI) / 5 - Math.PI / 2;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    _renderLitSprite(spriteImg, f, stageLight, engine, poseKey = "idle", dmgTier = 0) {
      const hasDynamicFlash = !!(engine && (engine.superFlash > 0 || engine.lightningBeam));
      // On mobile: skip expensive 512x512 offscreen lighting redraws unless superFlash/lightningBeam is active!
      if (this.isMobile && !hasDynamicFlash) {
        return spriteImg;
      }

      // Check if a nearby projectile is casting dynamic light spill
      let nearProj = null;
      if (!hasDynamicFlash && engine && engine.projectiles && engine.projectiles.length) {
        for (const p of engine.projectiles) {
          if (Math.abs(p.x - f.x) < 280) {
            nearProj = p;
            break;
          }
        }
      }

      // On desktop with static lighting only: return cached stage-lit sprite!
      const stageId = engine?.stage?.id || "default";
      if (!hasDynamicFlash && !nearProj && stageLight && poseKey) {
        const cacheKey = `${stageId}:${f.def.id}:${poseKey}:${dmgTier}`;
        const cached = this.litCache.get(cacheKey);
        if (cached) return cached;

        const sw = Math.min(512, spriteImg.width);
        const sh = Math.min(512, spriteImg.height);
        const c = document.createElement("canvas");
        c.width = sw;
        c.height = sh;
        const cctx = c.getContext("2d");
        cctx.drawImage(spriteImg, 0, 0, sw, sh);
        cctx.globalCompositeOperation = "source-atop";
        const rimGrad = cctx.createLinearGradient(0, 0, 0, sh * 0.62);
        rimGrad.addColorStop(0, stageLight.rimColor);
        rimGrad.addColorStop(1, "rgba(0,0,0,0)");
        cctx.fillStyle = rimGrad;
        cctx.fillRect(0, 0, sw, sh);
        const bootGrad = cctx.createLinearGradient(0, sh * 0.76, 0, sh);
        bootGrad.addColorStop(0, "rgba(0,0,0,0)");
        bootGrad.addColorStop(1, "rgba(6, 6, 10, 0.24)");
        cctx.fillStyle = bootGrad;
        cctx.fillRect(0, sh * 0.76, sw, sh * 0.24);
        cctx.globalCompositeOperation = "source-over";
        c._litW = sw;
        c._litH = sh;
        if (this.litCache.size > 160) this.litCache.clear();
        this.litCache.set(cacheKey, c);
        return c;
      }

      const lc = this.lightCanvas;
      const lctx = this.lightCtx;
      const sw = Math.min(512, spriteImg.width);
      const sh = Math.min(512, spriteImg.height);
      lctx.clearRect(0, 0, 512, 512);
      lctx.globalCompositeOperation = "source-over";
      lctx.drawImage(spriteImg, 0, 0, sw, sh);

      // Apply stage-matched directional rim light + lower-boot ground AO + dynamic projectile/super light spill!
      lctx.globalCompositeOperation = "source-atop";

      if (stageLight) {
        const rimGrad = lctx.createLinearGradient(0, 0, 0, sh * 0.62);
        rimGrad.addColorStop(0, stageLight.rimColor);
        rimGrad.addColorStop(1, "rgba(0,0,0,0)");
        lctx.fillStyle = rimGrad;
        lctx.fillRect(0, 0, sw, sh);

        const bootGrad = lctx.createLinearGradient(0, sh * 0.76, 0, sh);
        bootGrad.addColorStop(0, "rgba(0,0,0,0)");
        bootGrad.addColorStop(1, "rgba(6, 6, 10, 0.24)");
        lctx.fillStyle = bootGrad;
        lctx.fillRect(0, sh * 0.76, sw, sh * 0.24);
      }

      if (engine) {
        if (engine.superFlash > 0) {
          const sa = (engine.superFlash / 26) * 0.36;
          lctx.globalAlpha = sa;
          lctx.fillStyle = engine.superFlashColor || "#facc15";
          lctx.fillRect(0, 0, sw, sh);
          lctx.globalAlpha = 1;
        } else if (engine.lightningBeam) {
          lctx.globalAlpha = 0.24;
          lctx.fillStyle = engine.lightningBeam.color || "#60a5fa";
          lctx.fillRect(0, 0, sw, sh);
          lctx.globalAlpha = 1;
        } else if (nearProj) {
          const dist = Math.abs(nearProj.x - f.x);
          const strength = (1 - dist / 280) * 0.28;
          const fromRight = (nearProj.x - f.x) * f.facing >= 0;
          const pg = lctx.createLinearGradient(fromRight ? sw : 0, 0, fromRight ? 0 : sw, 0);
          pg.addColorStop(0, nearProj.cfg?.color || "#fb923c");
          pg.addColorStop(0.65, "rgba(0,0,0,0)");
          lctx.globalAlpha = strength;
          lctx.fillStyle = pg;
          lctx.fillRect(0, 0, sw, sh);
          lctx.globalAlpha = 1;
        }
      }

      lctx.globalCompositeOperation = "source-over";
      lc._litW = sw;
      lc._litH = sh;
      return lc;
    }

    _drawProceduralFighter(ctx, f) {
      const p = f.def.palette;
      const h = f.stats.height;
      const scale = h / 172;
      ctx.scale(scale, scale);

      if (f.state === "knockdown" || f.state === "dead") {
        ctx.translate(0, -18);
        ctx.rotate(-Math.PI / 2);
      }

      const crouch = f.isCrouching() ? 42 : 0;
      const breath = f.state === "idle" ? Math.sin(this.tick * 0.09 + f.slot * 2) * 3 : 0;
      const walk = f.state === "walk" ? Math.sin(f.walkCycle) * 18 : 0;
      const hitLean = f.state === "hitstun" ? -12 : 0;

      const hipY = -78 + crouch * 0.65;
      const shoulderY = -132 + crouch + breath;
      const headY = shoulderY - 22;

      const flashColor = f.hitFlash > 0 ? "#ffffff" : null;

      // Helper for shaded limbs
      const limb = (x1, y1, x2, y2, width, color) => {
        ctx.strokeStyle = flashColor || color;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      // Legs
      let backFootX = -16 - walk;
      let backFootY = -6;
      let frontFootX = 18 + walk;
      let frontFootY = -6;

      if (f.pose === "kick_high") { frontFootX = 82; frontFootY = -126; }
      else if (f.pose === "kick_low") { frontFootX = 78; frontFootY = -42; }
      else if (f.pose === "sweep") { frontFootX = 88; frontFootY = -14; }
      else if (f.pose === "jump_kick") { frontFootX = 74; frontFootY = -68; backFootY = -36; }

      limb(-6 + hitLean * 0.3, hipY, backFootX, backFootY, 16, p.secondary);
      limb(6 + hitLean * 0.3, hipY, frontFootX, frontFootY, 17, p.secondary);

      // Torso (tapered martial artist chest)
      ctx.fillStyle = flashColor || p.secondary;
      ctx.beginPath();
      ctx.moveTo(-20 + hitLean, shoulderY);
      ctx.lineTo(22 + hitLean, shoulderY);
      ctx.lineTo(14 + hitLean * 0.4, hipY);
      ctx.lineTo(-14 + hitLean * 0.4, hipY);
      ctx.closePath();
      ctx.fill();

      // Colored vest / tabard accent
      ctx.fillStyle = flashColor || p.primary;
      ctx.beginPath();
      ctx.moveTo(-14 + hitLean, shoulderY + 2);
      ctx.lineTo(16 + hitLean, shoulderY + 2);
      ctx.lineTo(8 + hitLean * 0.4, hipY + 14);
      ctx.lineTo(-8 + hitLean * 0.4, hipY + 14);
      ctx.closePath();
      ctx.fill();

      // Head + mask/visor
      ctx.fillStyle = flashColor || p.skin;
      ctx.beginPath();
      ctx.arc(2 + hitLean, headY, 16, 0, Math.PI * 2);
      ctx.fill();

      // Hood/Headband + glowing eyes
      ctx.fillStyle = flashColor || p.primary;
      ctx.fillRect(-14 + hitLean, headY - 12, 32, 7);
      ctx.fillStyle = p.accent;
      ctx.fillRect(6 + hitLean, headY - 4, 8, 3);

      // Arms
      let frontHandX = 34 + hitLean;
      let frontHandY = shoulderY + 22;
      let backHandX = -18 + hitLean;
      let backHandY = shoulderY + 26;

      if (f.pose === "block") {
        frontHandX = 24; frontHandY = shoulderY - 4;
        backHandX = 16; backHandY = shoulderY + 6;
      } else if (f.pose === "punch_high") {
        frontHandX = 86; frontHandY = shoulderY - 2;
      } else if (f.pose === "punch_low") {
        frontHandX = 82; frontHandY = shoulderY + 26;
      } else if (f.pose === "uppercut") {
        frontHandX = 54; frontHandY = shoulderY - 58;
      } else if (f.pose === "special") {
        frontHandX = 76; frontHandY = shoulderY + 8;
        backHandX = 64; backHandY = shoulderY + 18;
      } else if (f.pose === "throw") {
        frontHandX = 62; frontHandY = shoulderY + 6;
      }

      limb(-12 + hitLean, shoulderY + 6, backHandX, backHandY, 13, p.skin);
      limb(14 + hitLean, shoulderY + 6, frontHandX, frontHandY, 14, p.skin);

      // Glowing fist aura on specials
      if (f.state === "special") {
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.arc(frontHandX, frontHandY, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawProjectile(ctx, p, floorY) {
      if (p.kind === "dogAssist") {
        const img = this.assets.getProp(p.dogName);
        const gallop = Math.abs(Math.sin((p.age || 0) * 0.45)) * 12;
        const tilt = Math.sin((p.age || 0) * 0.45) * 0.08;

        ctx.save();
        // Ground shadow under sprinting dog
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.beginPath();
        ctx.ellipse(p.x, floorY + 2, 54, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(p.x, floorY - gallop);
        ctx.scale(p.facing || 1, 1);
        ctx.rotate(tilt);

        if (img) {
          const targetH = p.isSuper ? 128 : 115;
          const aspect = img.width / Math.max(1, img.height);
          const drawW = targetH * aspect;
          if (p.isSuper) {
            // Golden speed-aura trail for 100% PACK ATTACK!
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const trail = ctx.createRadialGradient(-25, -targetH * 0.5, 10, -25, -targetH * 0.5, drawW * 0.72);
            trail.addColorStop(0, "rgba(250, 204, 21, 0.55)");
            trail.addColorStop(1, "rgba(250, 204, 21, 0)");
            ctx.fillStyle = trail;
            ctx.beginPath();
            ctx.ellipse(-25, -targetH * 0.5, drawW * 0.72, targetH * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.drawImage(img, -drawW / 2, -targetH, drawW, targetH);
          ctx.filter = "none";
        } else {
          // Clean fallback dog silhouette (Hera = black/white/tan, Bear = white/dappled grey)
          const isHera = p.dogName === "hera";
          ctx.fillStyle = isHera ? "#1c1c20" : "#e5e1d8";
          ctx.beginPath();
          ctx.ellipse(0, -46, 46, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          // Chest/neck
          ctx.fillStyle = isHera ? "#f3f4f6" : "#d6d1c4";
          ctx.beginPath();
          ctx.ellipse(26, -54, 18, 22, -0.3, 0, Math.PI * 2);
          ctx.fill();
          // Head + snout
          ctx.fillStyle = isHera ? "#262320" : "#c7b9a5";
          ctx.beginPath();
          ctx.ellipse(46, -72, 18, 12, 0.1, 0, Math.PI * 2);
          ctx.fill();
          // Ears (Hera pointy, Bear folded)
          ctx.fillStyle = isHera ? "#111" : "#6b5e50";
          ctx.beginPath();
          ctx.moveTo(36, -80);
          ctx.lineTo(isHera ? 40 : 30, isHera ? -100 : -86);
          ctx.lineTo(48, -80);
          ctx.fill();
          // Harness
          ctx.strokeStyle = "#7c5c34";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(8, -62);
          ctx.lineTo(18, -32);
          ctx.stroke();
          // Running legs
          const stride = Math.sin((p.age || 0) * 0.55) * 20;
          ctx.strokeStyle = isHera ? "#f3f4f6" : "#d6d1c4";
          ctx.lineWidth = 8;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(24, -34); ctx.lineTo(32 + stride, -6);
          ctx.moveTo(-26, -34); ctx.lineTo(-34 - stride, -6);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (p.kind === "spareParts") {
        const img = this.assets.getProp("spare_parts_barrage");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.24 * (p.facing || 1));
        if (img) {
          const h = 84;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "cake") {
        const img = this.assets.getProp("cake");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.16 * (p.facing || 1));
        if (img) {
          const h = p.isSuper ? 84 : 72;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "homewares") {
        const img = this.assets.getProp("cushion");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.22 * (p.facing || 1));
        if (img) {
          const h = p.isSuper ? 86 : 74;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "football") {
        const img = this.assets.getProp("football");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.save();
        ctx.scale(p.facing || 1, 1);
        const tg = ctx.createLinearGradient(-72, 0, 0, 0);
        tg.addColorStop(0, "rgba(59, 130, 246, 0)");
        tg.addColorStop(1, "rgba(96, 165, 250, 0.5)");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.ellipse(-36, 0, 40, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.rotate((p.age || 0) * 0.38 * (p.facing || 1));
        if (img) {
          const s = p.isSuper ? 64 : 54;
          ctx.drawImage(img, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "firelog") {
        const img = this.assets.getProp("firelog");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.save();
        ctx.scale(p.facing || 1, 1);
        ctx.globalCompositeOperation = "lighter";
        const ft = ctx.createRadialGradient(-24, 0, 6, -24, 0, 66);
        ft.addColorStop(0, "rgba(254, 240, 138, 0.75)");
        ft.addColorStop(0.5, "rgba(249, 115, 22, 0.55)");
        ft.addColorStop(1, "rgba(220, 38, 38, 0)");
        ctx.fillStyle = ft;
        ctx.beginPath();
        ctx.ellipse(-24, 0, 62, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.rotate((p.age || 0) * 0.24 * (p.facing || 1));
        if (img) {
          const h = 92;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "nail") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.facing || 1, 1);

        // High-velocity motion streak
        const streakLen = p.isSuper ? 68 : 48;
        const grad = ctx.createLinearGradient(-streakLen, 0, 18, 0);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(0.65, p.isSuper ? "rgba(250, 204, 21, 0.75)" : "rgba(148, 163, 184, 0.65)");
        grad.addColorStop(1, "#ffffff");
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.isSuper ? 5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(-streakLen, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();

        // Steel nail head & pointed shank
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-16, -6, 4, 12);
        ctx.fillRect(-12, -2, 26, 4);
        ctx.beginPath();
        ctx.moveTo(14, -2);
        ctx.lineTo(24, 0);
        ctx.lineTo(14, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      if (p.kind === "parcel") {
        const img = this.assets.getProp("bonk_parcel");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.22 * (p.facing || 1));
        if (img) {
          const h = 84;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(-28, -22, 56, 44);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "pan") {
        const img = this.assets.getProp("frying_pan");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.35 * (p.facing || 1));
        if (img) {
          const h = 92;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      if (p.kind === "snowboardSlash") {
        const img = this.assets.getProp("snowboard");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.facing || 1, 1);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(-18, 0, 6, -18, 0, 74);
        g.addColorStop(0, "rgba(224, 242, 254, 0.8)");
        g.addColorStop(0.55, "rgba(56, 189, 248, 0.5)");
        g.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(-18, 0, 78, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (img) {
          const w = 138;
          const h = w * (img.height / Math.max(1, img.width));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "viralPlay") {
        const img = this.assets.getProp("youtube_play");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.facing || 1, 1);
        if (img) {
          const h = 76;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      if (p.kind === "bbqSear") {
        const img = this.assets.getProp("big_green_egg");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 56);
        g.addColorStop(0, "rgba(254, 240, 138, 0.85)");
        g.addColorStop(0.5, "rgba(249, 115, 22, 0.65)");
        g.addColorStop(1, "rgba(34, 197, 94, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.rotate((p.age || 0) * 0.2 * (p.facing || 1));
        if (img) {
          const h = 84;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "celticBall") {
        const img = this.assets.getProp("celtic_ball");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.4 * (p.facing || 1));
        if (img) {
          const s = 66;
          ctx.drawImage(img, -s / 2, -s / 2, s, s);
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      if (p.kind === "rulerYoghurt") {
        const img = this.assets.getProp("folding_ruler");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(p.facing || 1, 1);
        ctx.rotate(Math.sin((p.age || 0) * 0.3) * 0.14);
        if (img) {
          const w = 132;
          const h = w * (img.height / Math.max(1, img.width));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "tool") {
        const img = this.assets.getProp("tools");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.38 * (p.facing || 1));
        if (img) {
          const h = 86;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      if (p.kind === "stoveWave") {
        const img = this.assets.getProp("stove");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 60);
        g.addColorStop(0, "rgba(254, 249, 195, 0.8)");
        g.addColorStop(0.5, "rgba(249, 115, 22, 0.55)");
        g.addColorStop(1, "rgba(220, 38, 38, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (img) {
          const h = 92;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (p.kind === "carrot") {
        const img = this.assets.getProp("carrot");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.28 * (p.facing || 1));
        // Golden zoomies glow behind carrot
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
        cg.addColorStop(0, "rgba(251, 146, 60, 0.72)");
        cg.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (img) {
          const w = p.isSuper ? 104 : 86;
          const h = w * (img.height / Math.max(1, img.width));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
          // Crisp orange carrot fallback
          const grad = ctx.createLinearGradient(-34, -10, 34, 10);
          grad.addColorStop(0, "#ea580c");
          grad.addColorStop(0.55, "#fb923c");
          grad.addColorStop(1, "#fdba74");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(36, 0);
          ctx.lineTo(-26, -13);
          ctx.quadraticCurveTo(-34, 0, -26, 13);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#22c55e";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-28, 0); ctx.lineTo(-46, -12);
          ctx.moveTo(-28, 0); ctx.lineTo(-48, 0);
          ctx.moveTo(-28, 0); ctx.lineTo(-46, 12);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (p.kind === "invoiceSlash") {
        const img = this.assets.getProp("overdue_invoice");
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * 0.25 * (p.facing || 1));
        if (img) {
          const h = 84;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      if (p.kind === "stageProp") {
        const img = p.propKey ? this.assets.getProp(p.propKey) : null;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.age || 0) * (p.propStyle === "bowling" ? 0.35 : 0.16) * (p.facing || 1));
        if (img) {
          const h = 112;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else if (p.propStyle === "barrel") {
          ctx.fillStyle = "#78350f";
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-36, -44, 72, 88, 16);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#374151";
          ctx.fillRect(-37, -26, 74, 9);
          ctx.fillRect(-37, 17, 74, 9);
        } else if (p.propStyle === "bowling") {
          const bg = ctx.createRadialGradient(-10, -10, 4, 0, 0, 32);
          bg.addColorStop(0, "#f472b6");
          bg.addColorStop(0.55, "#9d174d");
          bg.addColorStop(1, "#1f0915");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#09090b";
          ctx.beginPath();
          ctx.arc(-8, -10, 4, 0, Math.PI * 2);
          ctx.arc(6, -12, 4, 0, Math.PI * 2);
          ctx.arc(-1, -1, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.filter = "none";
        ctx.restore();
        return;
      }

      ctx.save();
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 1.9);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.4, p.cfg.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawForceLightning(ctx, lb) {
      const sx = lb.owner.x + lb.owner.facing * 135;
      const sy = lb.owner.y - 210;
      const tx = lb.target.x;
      const ty = lb.target.y - 185;

      const beamColor = lb.color || "#60a5fa";
      const labelText =
        lb.kind === "stockTakeLaser"
          ? "STOCK TAKE // COUNTING..."
          : lb.kind === "cloudSyncDrain"
            ? "XERO · CIN7 · SHOPIFY SYNC"
            : "PLAYER ONE // OVERCLOCKED";

      ctx.save();
      // Targeting brackets around the opponent
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(tx - 68, ty - 95, 136, 190);
      ctx.setLineDash([]);
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = beamColor;
      ctx.fillText(labelText, tx - 80, ty - 102);

      // Multi-branch crackling arcs
      ctx.globalCompositeOperation = "lighter";
      for (let b = 0; b < 4; b++) {
        ctx.strokeStyle = b === 0 ? "#ffffff" : beamColor;
        ctx.lineWidth = b === 0 ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy + (b - 1.5) * 8);
        const segs = 10;
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          const jx = sx + (tx - sx) * t + (Math.random() - 0.5) * 18;
          const jy = sy + (ty - sy) * t + (Math.random() - 0.5) * 44;
          ctx.lineTo(jx, jy);
        }
        ctx.lineTo(tx, ty + (Math.random() - 0.5) * 35);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFatalityCinematic(ctx, fc) {
      if (fc.type === "chandelierDrop") {
        // Bernie's Secondary Fatality: SCAFFOLDING HAZARD! (Photorealistic Antique Brass & Crystal Chandelier!)
        const img = this.assets.getProp("chandelier");
        ctx.save();
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(fc.x - 110, fc.y - 345, 220, 345);
        ctx.setLineDash([]);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#fde047";
        ctx.fillText("⚠ SCAFFOLDING HAZARD // CHANDELIER LOOSE!", fc.x - 165, fc.y - 360);
        const cy = fc.stage === "lock" ? 130 + Math.sin(fc.frame * 0.8) * 6 : fc.dropY - 125;
        // Golden chandelier chain from ceiling
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(fc.x, 0); ctx.lineTo(fc.x, cy - 115); ctx.stroke();
        // Outer warm crystal glow
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const glow = ctx.createRadialGradient(fc.x, cy, 12, fc.x, cy, 165);
        glow.addColorStop(0, "rgba(254, 249, 195, 0.82)");
        glow.addColorStop(0.5, "rgba(250, 204, 21, 0.34)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(fc.x, cy, 165, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (img) {
          const h = 300;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, fc.x - w / 2, cy - h / 2, w, h);
        } else {
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.ellipse(fc.x, cy, 118, 28, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (fc.type === "packAttackFatality") {
        // Chris's Secondary Fatality: Hera & Bear charge from BOTH sides!
        const hera = this.assets.getProp("hera");
        const bear = this.assets.getProp("bear");
        const gallop = Math.abs(Math.sin(fc.frame * 0.45)) * 12;
        ctx.save();
        if (hera) {
          const h = 132, w = h * (hera.width / Math.max(1, hera.height));
          ctx.drawImage(hera, fc.leftX - w / 2, fc.y - h - gallop, w, h);
        }
        if (bear) {
          const h = 132, w = h * (bear.width / Math.max(1, bear.height));
          ctx.save();
          ctx.translate(fc.rightX, fc.y - gallop);
          ctx.scale(-1, 1);
          ctx.drawImage(bear, -w / 2, -h, w, h);
          ctx.restore();
        }
        ctx.restore();
        return;
      }

      if (fc.type === "stoveKick") {
        const img = this.assets.getProp("stove");
        const sy = fc.stage === "drop" ? fc.dropY : fc.y;
        ctx.save();
        if (img) {
          const h = 230, w = h * (img.width / Math.max(1, img.height));
          ctx.translate(fc.x, sy - h / 2);
          if (fc.stage !== "drop") ctx.rotate(fc.frame * 0.22 * fc.dir);
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "bsod" || fc.type === "accountFrozen") {
        const isIce = fc.type === "accountFrozen";
        const iceImg = isIce ? this.assets.getProp("ice_block") : null;
        const prog = Math.min(1, fc.freezeProgress ?? fc.frame / 22);
        ctx.save();
        if (fc.stage !== "shatter") {
          if (isIce) {
            // Emma's ACCOUNT FROZEN: Photorealistic glacier ice block freezes UP from the floor!
            const h = 365;
            const w = iceImg ? h * (iceImg.width / Math.max(1, iceImg.height)) : 230;
            const clipH = h * prog;
            ctx.save();
            ctx.beginPath();
            ctx.rect(fc.x - w * 0.65, fc.y - clipH, w * 1.3, clipH + 10);
            ctx.clip();
            if (iceImg) {
              ctx.globalAlpha = 0.88;
              ctx.drawImage(iceImg, fc.x - w / 2, fc.y - h, w, h);
            } else {
              ctx.fillStyle = "rgba(56, 189, 248, 0.68)";
              ctx.fillRect(fc.x - 115, fc.y - h, 230, h);
            }
            ctx.restore();
            // Sparkling frost aura + floating £0.00 audit lock badge
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const fg = ctx.createRadialGradient(fc.x, fc.y - clipH * 0.5, 10, fc.x, fc.y - clipH * 0.5, 165);
            fg.addColorStop(0, "rgba(186, 230, 253, 0.45)");
            fg.addColorStop(1, "rgba(56, 189, 248, 0)");
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.arc(fc.x, fc.y - clipH * 0.5, 165, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            if (prog > 0.65) {
              ctx.fillStyle = "#e0f2fe";
              ctx.font = "900 16px monospace";
              ctx.textAlign = "center";
              ctx.fillText("❄ XERO ACCOUNT FROZEN · £0.00 ❄", fc.x, fc.y - h - 14);
            }
          } else {
            // Reagan's BLUE SCREEN OF DEATH: Glitching RGB-split BSOD monitor with scanlines & static!
            const jx = (fc.frame % 4 === 0 ? (Math.random() - 0.5) * 14 : 0);
            const bx = fc.x - 145 + jx;
            const by = fc.y - 345;
            const bw = 290, bh = 330;
            // Chromatic glitch shadow
            ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
            ctx.fillRect(bx - 6, by + 3, bw, bh);
            ctx.fillStyle = "rgba(6, 182, 212, 0.45)";
            ctx.fillRect(bx + 6, by - 3, bw, bh);
            // Main BSOD panel
            ctx.fillStyle = "rgba(29, 78, 216, 0.92)";
            ctx.strokeStyle = "#93c5fd";
            ctx.lineWidth = 4;
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeRect(bx, by, bw, bh);
            // CRT scanlines
            ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
            for (let sy = by; sy < by + bh; sy += 6) ctx.fillRect(bx, sy, bw, 2);
            // Glitch tear slice
            if (fc.frame % 6 < 2) {
              ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
              ctx.fillRect(bx - 12, by + ((fc.frame * 37) % (bh - 20)), bw + 24, 10);
            }
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 54px monospace";
            ctx.fillText(":(", bx + 22, by + 76);
            ctx.font = "bold 14px monospace";
            ctx.fillText("CRITICAL_BONK_EXCEPTION", bx + 22, by + 124);
            ctx.fillText("STOP CODE: 0x000STOVE", bx + 22, by + 148);
            ctx.fillText(`DUMPING RIVAL: ${Math.min(100, fc.frame * 3)}%`, bx + 22, by + 184);
          }
        } else if (fc.shards) {
          // Explosive flying ice chunks OR glowing blue BSOD pixel shards!
          for (const s of fc.shards) {
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            if (isIce) {
              ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
              ctx.strokeStyle = "#ffffff";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(0, -s.size * 0.65);
              ctx.lineTo(s.size * 0.5, 0);
              ctx.lineTo(0, s.size * 0.65);
              ctx.lineTo(-s.size * 0.5, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = Math.random() < 0.3 ? "#ffffff" : "#2563eb";
              ctx.strokeStyle = "#93c5fd";
              ctx.lineWidth = 2;
              ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.75);
              ctx.strokeRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.75);
            }
            ctx.restore();
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "clearanceStamp" || fc.type === "postmanDelivery" || fc.type === "viralRain" || fc.type === "toolboxStorm") {
        ctx.save();
        const sy = fc.dropY;
        const propKey =
          fc.type === "postmanDelivery"
            ? "bonk_parcel"
            : fc.type === "viralRain"
              ? "youtube_play"
              : fc.type === "toolboxStorm"
                ? "tools"
                : "clearance_stamp";
        const img = this.assets.getProp(propKey);

        // Multi-prop cascading storm BEFORE the giant final drop for Going Viral & Toolbox Avalanche!
        if (fc.type === "viralRain" || fc.type === "toolboxStorm") {
          const altImg = fc.type === "toolboxStorm" ? this.assets.getProp("folding_ruler") : null;
          const tags = ["🔥 1M VIEWS!", "❤️ +999K", "📈 VIRAL!", "🔔 SUBSCRIBED!"];
          for (let i = 0; i < 8; i++) {
            const pImg = altImg && i % 2 === 1 ? altImg : img;
            const px = fc.x + Math.sin(i * 2.1) * 145;
            const py = ((fc.frame * 26 + i * 95) % (fc.y + 180)) - 140;
            if (pImg) {
              const sz = 78;
              const pw = sz * (pImg.width / Math.max(1, pImg.height));
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(fc.frame * 0.14 * (i % 2 === 0 ? 1 : -1) + i);
              ctx.drawImage(pImg, -pw / 2, -sz / 2, pw, sz);
              ctx.restore();
            }
            if (fc.type === "viralRain" && i < 4) {
              ctx.save();
              ctx.font = "900 18px 'Exo 2', sans-serif";
              ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#f87171";
              ctx.textAlign = "center";
              ctx.fillText(tags[i], fc.x + (i - 1.5) * 85, fc.y - 120 - ((fc.frame * 4 + i * 45) % 210));
              ctx.restore();
            }
          }
        }

        // Giant final crushing prop (Golden Play Button / Giant Toolbox / Photorealistic Clearance Stamp / Bonk Parcel)
        if (img) {
          const h = fc.type === "clearanceStamp" ? 240 : 300;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.save();
          if (fc.type === "viralRain") {
          }
          ctx.drawImage(img, fc.x - w / 2, sy - h, w, h);
          ctx.filter = "none";
          ctx.restore();

          // Raining clearance price tags for Andrew's Clearance Sale!
          if (fc.type === "clearanceStamp" && fc.stage === "impact") {
            for (let i = 0; i < 6; i++) {
              const ang = i * 1.05 + fc.frame * 0.12;
              const tx = fc.x + Math.cos(ang) * (110 + (i % 2) * 55);
              const ty = fc.y - 160 + Math.sin(ang) * 75;
              ctx.save();
              ctx.translate(tx, ty);
              ctx.rotate(ang);
              ctx.fillStyle = "#dc2626";
              ctx.strokeStyle = "#fef08a";
              ctx.lineWidth = 2;
              ctx.fillRect(-34, -14, 68, 28);
              ctx.strokeRect(-34, -14, 68, 28);
              ctx.fillStyle = "#fef08a";
              ctx.font = "900 13px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(i % 2 === 0 ? "90% OFF" : "SOLD!", 0, 5);
              ctx.restore();
            }
          }

          // Bella's "Special Delivery!" bursts out golden dog treats & carrots around the parcel!
          if (fc.type === "postmanDelivery") {
            const treatImg = this.assets.getProp("dog_treat");
            const carrotImg = this.assets.getProp("carrot");
            for (let i = 0; i < 4; i++) {
              const pImg = i % 2 === 0 ? treatImg : carrotImg;
              if (!pImg) continue;
              const ang = (i - 1.5) * 0.55 + fc.frame * 0.09;
              const dist = fc.stage === "impact" ? 115 + (i % 2) * 35 : 75;
              const px = fc.x + Math.cos(ang) * dist;
              const py = sy - h * 0.72 + Math.sin(ang) * 48 - (fc.stage === "impact" ? 28 : 0);
              const pw = 88;
              const ph = pw * (pImg.height / Math.max(1, pImg.width));
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(ang);
              ctx.drawImage(pImg, -pw / 2, -ph / 2, pw, ph);
              ctx.restore();
            }
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "nailPinup") {
        // Bob's Secondary Fatality: NAILGUN PIN-UP!
        // Act 1: Heavy Scottish pine timber wall slams down from sky behind victim
        // Act 2: 6 photorealistic steel framing nails streak from Bob and pin victim to the timber board
        // Act 3: Giant golden spike shatters the timber board into spinning wooden splinters!
        const boardImg = this.assets.getProp("timber_frame");
        const nailImg = this.assets.getProp("framing_nail");
        const sx = fc.startX !== undefined ? fc.startX : fc.x - fc.dir * 380;
        const boardX = fc.x + fc.dir * 24;
        const boardH = 365;
        const boardW = boardImg ? boardH * (boardImg.width / Math.max(1, boardImg.height)) : 145;
        ctx.save();

        // 1. Timber Framing Wall (drops from sky in dropBoard, shakes on hits during pinning, shatters on impact)
        if (fc.stage !== "impact") {
          const by = fc.stage === "dropBoard" ? fc.boardY : fc.y;
          const jolt = fc.stage === "pinning" && fc.pinFrame % 8 < 3 ? fc.dir * 6 : 0;
          // Ground shadow beneath slamming timber wall
          ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
          ctx.beginPath();
          ctx.ellipse(boardX, fc.y + 4, boardW * 0.56, 14, 0, 0, Math.PI * 2);
          ctx.fill();

          if (boardImg) {
            ctx.drawImage(boardImg, boardX - boardW / 2 + jolt, by - boardH, boardW, boardH);
          } else {
            ctx.fillStyle = "#92400e";
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 3;
            ctx.fillRect(boardX - 65 + jolt, by - boardH, 130, boardH);
            ctx.strokeRect(boardX - 65 + jolt, by - boardH, 130, boardH);
          }
        }

        // 2. Rapid-Fire Steel Framing Nails pinning the opponent + Final Colossal Golden Spike
        if (fc.stage === "pinning" || (fc.stage === "impact" && fc.shatterFrame < 14)) {
          const pf = fc.pinFrame || 0;
          const shotCount = fc.stage === "impact" ? 7 : Math.min(7, Math.floor(pf / 8) + 1);
          const pinOffsets = [
            { dx: -26, dy: -268 },
            { dx: 24, dy: -252 },
            { dx: -32, dy: -205 },
            { dx: 28, dy: -190 },
            { dx: -22, dy: -128 },
            { dx: 22, dy: -112 },
            { dx: 0, dy: -175 } // Giant final golden spike!
          ];
          for (let i = 0; i < shotCount; i++) {
            const isFinal = i === 6;
            const startF = isFinal ? 54 : i * 8 + 1;
            const age = (fc.stage === "impact" ? 62 + fc.shatterFrame : pf) - startF;
            if (age < 0) continue;
            const prog = Math.min(1, age / (isFinal ? 7 : 5));
            const targetX = fc.x + fc.dir * 8 + pinOffsets[i].dx * 0.45;
            const targetY = fc.y + pinOffsets[i].dy;
            const muzzleX = sx + fc.dir * 95;
            const muzzleY = fc.y - 190;
            const nx = muzzleX + (targetX - muzzleX) * prog;
            const ny = muzzleY + (targetY - muzzleY) * prog;

            // Muzzle flash burst at Bob's nailgun on frame 0-2 of each shot
            if (age < 3) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              const mg = ctx.createRadialGradient(muzzleX, muzzleY, 2, muzzleX, muzzleY, isFinal ? 68 : 38);
              mg.addColorStop(0, "#ffffff");
              mg.addColorStop(0.45, "rgba(250, 204, 21, 0.9)");
              mg.addColorStop(1, "rgba(249, 115, 22, 0)");
              ctx.fillStyle = mg;
              ctx.beginPath();
              ctx.arc(muzzleX, muzzleY, isFinal ? 68 : 38, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // High-velocity glowing tracer streak while in flight
            if (prog < 1) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              const tg = ctx.createLinearGradient(muzzleX, muzzleY, nx, ny);
              tg.addColorStop(0, "rgba(254, 240, 138, 0)");
              tg.addColorStop(1, isFinal ? "rgba(250, 204, 21, 1)" : "rgba(255, 255, 255, 0.92)");
              ctx.strokeStyle = tg;
              ctx.lineWidth = isFinal ? 14 : 5;
              ctx.beginPath();
              ctx.moveTo(muzzleX, muzzleY);
              ctx.lineTo(nx, ny);
              ctx.stroke();
              ctx.restore();
            }

            // Draw photorealistic framing nail (flying or embedded cleanly into the timber!)
            ctx.save();
            ctx.translate(nx, ny);
            ctx.scale(fc.dir, 1);
            if (nailImg) {
              const nw = isFinal ? 150 : 76;
              const nh = nw * (nailImg.height / Math.max(1, nailImg.width));
              ctx.drawImage(nailImg, -nw * 0.72, -nh / 2, nw, nh);
            } else {
              const len = isFinal ? 110 : 54;
              ctx.fillStyle = isFinal ? "#facc15" : "#e2e8f0";
              ctx.fillRect(-len, isFinal ? -6 : -3, len, isFinal ? 12 : 6);
            }
            ctx.filter = "none";
            ctx.restore();
          }
        }

        // 3. Shattered flying wooden planks on impact!
        if (fc.stage === "impact" && fc.splinters) {
          for (const sp of fc.splinters) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(sp.rot);
            ctx.fillStyle = "#b45309";
            ctx.strokeStyle = "#451a03";
            ctx.lineWidth = 2;
            ctx.fillRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h);
            ctx.strokeRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h);
            ctx.restore();
          }
        }

        ctx.restore();
        return;
      }

      if (fc.type === "penaltyKick" || fc.type === "paradiseVolley") {
        // Neil's PENALTY SHOOTOUT! & Fraser's PARADISE VOLLEY!
        const isCeltic = fc.type === "paradiseVolley";
        const ballImg = this.assets.getProp(isCeltic ? "celtic_ball" : "football");
        const sx = fc.startX !== undefined ? fc.startX : fc.x - fc.dir * 400;
        const glowColor = isCeltic ? "rgba(34, 197, 94, 0.85)" : "rgba(59, 130, 246, 0.85)";
        const trailFade = isCeltic ? "rgba(34, 197, 94, 0)" : "rgba(59, 130, 246, 0)";
        ctx.save();
        // Stadium goalposts behind the victim for Penalty Shootout / Celtic floodlight beams for Paradise Volley
        if (fc.stage !== "impact") {
          ctx.strokeStyle = isCeltic ? "rgba(74, 222, 128, 0.72)" : "rgba(255, 255, 255, 0.82)";
          ctx.lineWidth = 6;
          ctx.strokeRect(fc.x - 115, fc.y - 330, 230, 330);
          ctx.strokeStyle = isCeltic ? "rgba(74, 222, 128, 0.22)" : "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1.5;
          for (let gx = fc.x - 90; gx <= fc.x + 90; gx += 30) {
            ctx.beginPath(); ctx.moveTo(gx, fc.y - 330); ctx.lineTo(gx, fc.y); ctx.stroke();
          }
          for (let gy = fc.y - 300; gy < fc.y; gy += 30) {
            ctx.beginPath(); ctx.moveTo(fc.x - 115, gy); ctx.lineTo(fc.x + 115, gy); ctx.stroke();
          }
        }
        // Volley of blazing footballs rocketing from kicker to victim!
        const totalBalls = isCeltic ? 6 : 5;
        const stepEvery = Math.floor(58 / totalBalls);
        for (let i = 0; i < totalBalls; i++) {
          const age = fc.frame - i * stepEvery;
          if (age < 0 || age > 16) continue;
          const prog = Math.min(1, age / 10);
          const isFinal = i === totalBalls - 1;
          const arcY = Math.sin(prog * Math.PI) * (isCeltic ? -85 : -42);
          const targetY = fc.y - 115 - (i % 3) * 65;
          const bx = sx + fc.dir * 70 + (fc.x - (sx + fc.dir * 70)) * prog;
          const by = fc.y - 75 + (targetY - (fc.y - 75)) * prog + arcY;
          // Blazing comet trail
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const tg = ctx.createLinearGradient(bx - fc.dir * 130, by, bx, by);
          tg.addColorStop(0, trailFade);
          tg.addColorStop(1, glowColor);
          ctx.strokeStyle = tg;
          ctx.lineWidth = isFinal ? 46 : 26;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(bx - fc.dir * 130, by);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();
          // Spinning photorealistic ball
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(fc.frame * 0.42 * fc.dir);
          const size = isFinal ? 96 : 64;
          if (ballImg) {
            ctx.drawImage(ballImg, -size / 2, -size / 2, size, size);
          } else {
            ctx.fillStyle = isCeltic ? "#22c55e" : "#ffffff";
            ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
        return;
      }

      if (fc.type === "zoomiesStampede") {
        // Bella's Secondary Fatality: ZOOMIES STAMPEDE!
        // Bella streaks back and forth through the opponent at hyper-speed with golden afterimages + flying treats!
        const bellaPose = this.assets.getFighterPose("bella", "jump_kick") || this.assets.getFighterPose("bella", "idle");
        const carrotImg = this.assets.getProp("carrot");
        const treatImg = this.assets.getProp("dog_treat");
        ctx.save();
        // Hyper-speed golden zoomies speed-streaks across the victim
        const dashPhase = Math.sin(fc.frame * 0.36);
        const dashDir = Math.cos(fc.frame * 0.36) >= 0 ? 1 : -1;
        const bx = fc.x + dashPhase * 280;
        const by = fc.y - 125 - Math.abs(Math.sin(fc.frame * 0.72)) * 55;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let t = 0; t < 3; t++) {
          const gy = fc.y - 90 - t * 65;
          const sg = ctx.createLinearGradient(fc.x - 280, gy, fc.x + 280, gy);
          sg.addColorStop(0, "rgba(250, 204, 21, 0)");
          sg.addColorStop(0.5, "rgba(250, 204, 21, 0.55)");
          sg.addColorStop(1, "rgba(250, 204, 21, 0)");
          ctx.strokeStyle = sg;
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(fc.x - 280, gy); ctx.lineTo(fc.x + 280, gy); ctx.stroke();
        }
        ctx.restore();
        // 4 streaking Bella afterimages zooming through the opponent!
        if (bellaPose) {
          const bh = 215;
          const bw = bh * (bellaPose.width / Math.max(1, bellaPose.height));
          for (let g = 3; g >= 0; g--) {
            const gx = bx - dashDir * g * 52;
            ctx.save();
            ctx.globalAlpha = g === 0 ? 0.96 : 0.25 + (3 - g) * 0.14;
            ctx.translate(gx, by);
            ctx.scale(dashDir, 1);
            ctx.drawImage(bellaPose, -bw / 2, -bh / 2, bw, bh);
            if (g > 0) {
              // warm additive tint instead of live ctx.filter
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha *= 0.45;
              ctx.drawImage(bellaPose, -bw / 2, -bh / 2, bw, bh);
            }
            ctx.restore();
          }
        }
        // Swirling carrots & golden dog treats exploding outward
        for (let i = 0; i < 6; i++) {
          const ang = fc.frame * 0.28 + (i * Math.PI * 2) / 6;
          const rx = 135 + Math.sin(fc.frame * 0.22 + i) * 32;
          const px = fc.x + Math.cos(ang) * rx;
          const py = fc.y - 145 + Math.sin(ang) * 62;
          const img = i % 2 === 0 ? carrotImg : treatImg;
          if (img) {
            const w = 82;
            const h = w * (img.height / Math.max(1, img.width));
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(ang + Math.PI * 0.5);
            ctx.drawImage(img, -w / 2, -h / 2, w, h);
            ctx.restore();
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "ctrlAltDelete") {
        ctx.save();
        const pulse = 0.65 + Math.sin(fc.frame * 0.4) * 0.3;
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 4]);
        ctx.strokeRect(fc.x - 105, fc.y - 355, 210, 355);
        ctx.setLineDash([]);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#38bdf8";
        ctx.fillText("CAD WIREFRAME // TARGET LOCKED", fc.x - 125, fc.y - 384);
        ctx.fillStyle = fc.stage === "delete" ? "#ef4444" : "#fde047";
        ctx.fillText(fc.stage === "delete" ? "> EXECUTING CTRL+ALT+DELETE..." : "> PREPARING DIGITAL WIPE...", fc.x - 125, fc.y - 364);
        if (fc.stage === "delete") {
          const scanY = fc.y - 355 + ((fc.frame * 14) % 355);
          ctx.fillStyle = "rgba(56, 189, 248, 0.9)";
          ctx.fillRect(fc.x - 118, scanY, 236, 8);
          ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
          ctx.fillRect(fc.x - 105, fc.y - 355, 210, scanY - (fc.y - 355));
          // Glowing cyan CAD voxel cubes ripping off the opponent and ascending into the ether!
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (let i = 0; i < 18; i++) {
            const age = (fc.frame * 6 + i * 29) % 180;
            const cx = fc.x + Math.sin(i * 4.3 + fc.frame * 0.08) * 95;
            const cy = fc.y - 40 - age * 2.1;
            const sz = 10 + (i % 3) * 6;
            ctx.globalAlpha = Math.max(0, 1 - age / 180);
            ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : "#38bdf8";
            ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
            ctx.lineWidth = 2;
            ctx.fillRect(cx - sz / 2, cy - sz / 2, sz, sz);
            ctx.strokeRect(cx - sz / 2, cy - sz / 2, sz, sz);
          }
          ctx.restore();
        }
        ctx.restore();
        return;
      }

      if (fc.type === "avalancheDrop") {
        const img = this.assets.getProp("snowboard");
        ctx.save();
        ctx.translate(fc.x, fc.y);
        ctx.scale(fc.dir, 1);
        const sg = ctx.createRadialGradient(-40, -110, 20, -40, -110, 220);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.55, "#bae6fd");
        sg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(-20, -100, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(-0.18);
        if (img) {
          const w = 310;
          const h = w * (img.height / Math.max(1, img.width));
          ctx.drawImage(img, -w / 2, -h - 15, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "bigGreenEgg") {
        const img = this.assets.getProp("big_green_egg");
        ctx.save();
        const sy = fc.dropY;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.beginPath();
        ctx.ellipse(fc.x, fc.y + 6, 130, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        if (img) {
          const h = 365;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, fc.x - w / 2, sy - h, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "yoghurtScoop") {
        const img = this.assets.getProp("folding_ruler");
        ctx.save();
        const reach = fc.progress * 520;
        const startX = fc.dir === 1 ? fc.x - 520 : fc.x + 520;
        const tipX = startX + fc.dir * reach;
        if (img) {
          ctx.save();
          ctx.translate(tipX, fc.y - 165);
          ctx.scale(fc.dir, 1);
          const w = 440;
          const h = w * (img.height / Math.max(1, img.width));
          ctx.drawImage(img, -w + 40, -h / 2, w, h);
          ctx.restore();
        }
        if (fc.stage === "impact") {
          ctx.fillStyle = "rgba(254, 252, 232, 0.92)";
          ctx.beginPath();
          ctx.arc(fc.x, fc.y - 155, 130, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (fc.type === "writtenOff") {
        ctx.save();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3;
        ctx.strokeRect(fc.x - 105, fc.y - 345, 210, 345);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#facc15";
        ctx.fillText("STOCK TAKE // ITEM: RIVAL", fc.x - 110, fc.y - 372);
        ctx.fillStyle = "#ef4444";
        ctx.fillText("QTY: 0 — STATUS: WRITTEN OFF", fc.x - 110, fc.y - 352);
        if (fc.stage === "lock") {
          const ly = fc.y - 340 + ((fc.frame * 12) % 330);
          ctx.fillStyle = "rgba(239, 68, 68, 0.8)";
          ctx.fillRect(fc.x - 120, ly, 240, 5);
        } else {
          const img = this.assets.getProp("stove");
          const sy = fc.dropY;
          if (img) {
            const targetH = 360;
            const drawW = targetH * (img.width / Math.max(1, img.height));
            ctx.drawImage(img, fc.x - drawW / 2, sy - targetH, drawW, targetH);
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "finalAudit") {
        ctx.save();
        ctx.strokeStyle = "#06b6d4";
        ctx.lineWidth = 3;
        ctx.strokeRect(fc.x - 115, fc.y - 350, 230, 350);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#06b6d4";
        ctx.fillText("XERO · CIN7 · SHOPIFY AUDIT", fc.x - 118, fc.y - 376);
        ctx.fillStyle = "#10b981";
        ctx.fillText("BALANCE DUE: £0.00", fc.x - 118, fc.y - 356);
        if (fc.stage === "drop" || fc.stage === "impact") {
          const img = this.assets.getProp("overdue_invoice");
          const sy = fc.dropY;
          if (img) {
            const h = 340;
            const w = h * (img.width / Math.max(1, img.height));
            ctx.drawImage(img, fc.x - w / 2, sy - h, w, h);
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "cakeDrop") {
        const img = this.assets.getProp("cake_drop");
        ctx.save();
        const sy = fc.dropY;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.beginPath();
        ctx.ellipse(fc.x, fc.y + 6, 138, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        if (img) {
          const h = 340;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, fc.x - w / 2, sy - h, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "homewaresDrop") {
        const img = this.assets.getProp("homewares_drop");
        ctx.save();
        const sy = fc.dropY;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.beginPath();
        ctx.ellipse(fc.x, fc.y + 6, 150, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        if (img) {
          const h = 310;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, fc.x - w / 2, sy - h, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "fryingPan") {
        const img = this.assets.getProp("frying_pan");
        ctx.save();
        ctx.translate(fc.x - fc.dir * 130, fc.y - 225);
        ctx.scale(fc.dir, 1);
        ctx.rotate(fc.angle);
        if (img) {
          const h = 165;
          const w = h * (img.width / Math.max(1, img.height));
          ctx.drawImage(img, -20, -h * 0.55, w, h);
        }
        ctx.restore();
        return;
      }

      if (fc.type === "flueDrop") {
        ctx.save();
        const pulse = 0.6 + Math.sin(fc.frame * 0.35) * 0.35;
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(fc.x - 95, fc.y - 340, 190, 340);
        ctx.beginPath();
        ctx.moveTo(fc.x, 0);
        ctx.lineTo(fc.x, fc.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = "bold 13px monospace";
        ctx.fillStyle = "#7dd3fc";
        ctx.fillText("FLUE SPEC: Ø150mm TWIN-WALL", fc.x - 104, fc.y - 350);
        ctx.fillText(fc.stage === "lock" ? "STATUS: CALCULATING LOAD..." : "STATUS: APPROVED — DROPPING", fc.x - 104, fc.y - 368);

        if (fc.stage === "drop" || fc.stage === "impact") {
          const img = this.assets.getProp("stove");
          const sy = fc.dropY;
          ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
          ctx.beginPath();
          ctx.ellipse(fc.x, fc.y + 6, 118, 22, 0, 0, Math.PI * 2);
          ctx.fill();

          if (img) {
            const targetH = 380;
            const aspect = img.width / Math.max(1, img.height);
            const drawW = targetH * aspect;
            ctx.drawImage(img, fc.x - drawW / 2, sy - targetH, drawW, targetH);
          } else {
            // Mirror-polished chrome twin-wall flue pipe with joint bands
            const flueGrad = ctx.createLinearGradient(fc.x - 28, 0, fc.x + 28, 0);
            flueGrad.addColorStop(0, "#334155");
            flueGrad.addColorStop(0.28, "#f8fafc");
            flueGrad.addColorStop(0.52, "#cbd5e1");
            flueGrad.addColorStop(0.75, "#64748b");
            flueGrad.addColorStop(1, "#0f172a");
            ctx.fillStyle = flueGrad;
            ctx.fillRect(fc.x - 26, sy - 760, 52, 560);
            ctx.fillStyle = "#1e293b";
            ctx.fillRect(fc.x - 29, sy - 340, 58, 8);
            ctx.fillRect(fc.x - 29, sy - 500, 58, 8);

            // Beveled cast-iron wood-burning stove with legs & chrome handle
            const sg = ctx.createLinearGradient(fc.x - 90, 0, fc.x + 90, 0);
            sg.addColorStop(0, "#09090b");
            sg.addColorStop(0.35, "#27272a");
            sg.addColorStop(0.8, "#18181b");
            sg.addColorStop(1, "#09090b");
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.roundRect(fc.x - 88, sy - 210, 176, 200, 6);
            ctx.fill();
            ctx.strokeStyle = "#52525b";
            ctx.lineWidth = 4;
            ctx.stroke();

            // Animated roaring fire inside glass door
            const flick = Math.sin(this.tick * 0.5) * 6;
            const fg = ctx.createRadialGradient(fc.x, sy - 96, 8, fc.x, sy - 110, 68);
            fg.addColorStop(0, "#fef9c3");
            fg.addColorStop(0.4, "#fb923c");
            fg.addColorStop(0.78, "#dc2626");
            fg.addColorStop(1, "#450a0a");
            ctx.fillStyle = fg;
            ctx.fillRect(fc.x - 56, sy - 168, 112, 102);
            // Dancing flame tongues
            ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
            ctx.beginPath();
            ctx.moveTo(fc.x - 30, sy - 70);
            ctx.quadraticCurveTo(fc.x - 10 + flick, sy - 145, fc.x + 12, sy - 70);
            ctx.moveTo(fc.x - 8, sy - 70);
            ctx.quadraticCurveTo(fc.x + 16 - flick, sy - 155, fc.x + 36, sy - 70);
            ctx.fill();
            // Door frame & silver handle
            ctx.strokeStyle = "#3f3f46";
            ctx.lineWidth = 5;
            ctx.strokeRect(fc.x - 56, sy - 168, 112, 102);
            ctx.fillStyle = "#e2e8f0";
            ctx.fillRect(fc.x + 62, sy - 128, 14, 6);
          }
        }
        ctx.restore();
        return;
      }

      if (fc.type === "motorbike") {
        const img = this.assets.getProp("motorbike");
        ctx.save();
        // Floor shadow under speeding motorbike
        ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
        ctx.beginPath();
        ctx.ellipse(fc.x, fc.y + 6, 175, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(fc.x, fc.y);
        ctx.scale(fc.dir, 1);

        // Bright headlight beam cutting through the dark arena
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const beam = ctx.createLinearGradient(110, -135, 420, -60);
        beam.addColorStop(0, "rgba(255, 248, 200, 0.65)");
        beam.addColorStop(1, "rgba(255, 248, 200, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(110, -145);
        ctx.lineTo(420, -210);
        ctx.lineTo(420, 10);
        ctx.lineTo(110, -120);
        ctx.closePath();
        ctx.fill();

        // Exhaust flame jet at the rear pipe
        const flameLen = 45 + Math.random() * 35;
        const fg = ctx.createLinearGradient(-130, -65, -130 - flameLen, -65);
        fg.addColorStop(0, "rgba(255, 220, 100, 0.95)");
        fg.addColorStop(0.5, "rgba(255, 90, 20, 0.7)");
        fg.addColorStop(1, "rgba(255, 40, 0, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(-130 - flameLen * 0.45, -62, flameLen * 0.6, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (img) {
          const targetH = 210;
          const aspect = img.width / Math.max(1, img.height);
          const drawW = targetH * aspect;
          ctx.drawImage(img, -drawW / 2, -targetH, drawW, targetH);
        } else {
          // Sleek black & chrome cruiser motorbike fallback
          // Tires
          ctx.fillStyle = "#09090b";
          ctx.beginPath();
          ctx.arc(-112, -46, 46, 0, Math.PI * 2);
          ctx.arc(112, -46, 46, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(-112, -46, 26, 0, Math.PI * 2);
          ctx.arc(112, -46, 26, 0, Math.PI * 2);
          ctx.stroke();
          // Engine block & chrome exhaust
          ctx.fillStyle = "#334155";
          ctx.fillRect(-55, -108, 95, 58);
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(-135, -72, 110, 12);
          // Tank & frame
          ctx.fillStyle = "#18181b";
          ctx.beginPath();
          ctx.moveTo(-95, -105);
          ctx.lineTo(45, -155);
          ctx.lineTo(95, -138);
          ctx.lineTo(118, -50);
          ctx.lineTo(35, -95);
          ctx.closePath();
          ctx.fill();
          // Metallic crimson fuel tank stripe
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.ellipse(25, -138, 42, 18, 0.15, 0, Math.PI * 2);
          ctx.fill();
          // Handlebars & headlight
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(112, -46);
          ctx.lineTo(74, -172);
          ctx.lineTo(48, -178);
          ctx.stroke();
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(102, -138, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (fc.type !== "forklift") return;
      const img = this.assets.getProp("forklift");
      ctx.save();

      // Floor shadow under forklift
      ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
      ctx.beginPath();
      ctx.ellipse(fc.x, fc.y + 14, 175, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(fc.x, fc.y + 18);
      ctx.scale(fc.dir, 1);

      // Flashing amber warehouse safety beacon
      const beaconOn = Math.floor(fc.frame / 6) % 2 === 0;
      if (beaconOn) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const bg = ctx.createRadialGradient(-20, -295, 4, -20, -295, 110);
        bg.addColorStop(0, "rgba(255, 180, 0, 0.85)");
        bg.addColorStop(1, "rgba(255, 140, 0, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(-20, -295, 110, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (img) {
        const targetH = 315;
        const aspect = img.width / Math.max(1, img.height);
        const drawW = targetH * aspect;
        ctx.drawImage(img, -drawW * 0.55, -targetH, drawW, targetH);
      } else {
        // Detailed industrial yellow forklift fallback
        // Counterweight body
        ctx.fillStyle = "#eab308";
        ctx.fillRect(-155, -135, 190, 95);
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(-155, -90, 65, 50);
        // Roll cage
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 10;
        ctx.strokeRect(-115, -280, 125, 145);
        // Amber beacon
        ctx.fillStyle = beaconOn ? "#fef08a" : "#d97706";
        ctx.fillRect(-32, -298, 22, 18);
        // Vertical mast
        ctx.fillStyle = "#27272a";
        ctx.fillRect(34, -310, 22, 290);
        // Steel forks (lift upward on impact!)
        const fy = -26 - fc.forkLiftY;
        ctx.fillStyle = "#9ca3af";
        ctx.fillRect(54, fy - 42, 14, 48);
        ctx.fillRect(54, fy, 128, 12);
        // Heavy tires
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(-115, -34, 34, 0, Math.PI * 2);
        ctx.arc(12, -38, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#52525b";
        ctx.beginPath();
        ctx.arc(-115, -34, 15, 0, Math.PI * 2);
        ctx.arc(12, -38, 17, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawDebugBoxes(ctx, f) {
      // Blue = Hurtbox, Yellow = Pushbox, Red = Active Attack Hitbox
      const hurt = f.getHurtbox();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);

      const pushW = f.stats.width * 0.78;
      ctx.strokeStyle = "#facc15";
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(f.x - pushW / 2, f.y - 160, pushW, 160);
      ctx.setLineDash([]);

      const hit = f.getActiveHitbox();
      if (hit) {
        ctx.strokeStyle = "#ef4444";
        ctx.fillStyle = "rgba(239,68,68,0.28)";
        ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
        ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
      }
    }

    _drawJobSpecialFx(ctx, list) {
      for (const fx of list) {
        const t = fx.frame / Math.max(1, fx.maxFrames);
        ctx.save();
        if (fx.kind === "stoveRopeWhip") {
          const ext = t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) / 0.55);
          const len = (fx.maxRange || 440) * ext;
          const ex = fx.startX + fx.dir * len;
          // Braided dark-charcoal stove rope cord with glowing ember sparks
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 10;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(fx.startX, fx.y);
          ctx.quadraticCurveTo(fx.startX + fx.dir * len * 0.5, fx.y + Math.sin(fx.frame * 0.8) * 26, ex, fx.y);
          ctx.stroke();
          ctx.strokeStyle = "#f97316";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
          const ropeImg = this.assets.getProp("stove_rope_whip");
          if (ropeImg && ext > 0.1) {
            ctx.save();
            ctx.translate(ex, fx.y);
            ctx.scale(fx.dir, 1);
            const rw = 112, rh = rw * (ropeImg.height / Math.max(1, ropeImg.width));
            ctx.drawImage(ropeImg, -rw * 0.65, -rh / 2, rw, rh);
            ctx.restore();
          }
        } else if (fx.kind === "cadWireframeLock") {
          const snap = Math.min(1, t * 2.2);
          const halfW = 145 - snap * 55;
          ctx.strokeStyle = snap > 0.85 ? "#fef08a" : "#38bdf8";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 4]);
          ctx.strokeRect(fx.x - halfW, fx.y - 310, halfW * 2, 310);
          ctx.setLineDash([]);
          ctx.font = "bold 12px monospace";
          ctx.fillStyle = "#38bdf8";
          ctx.textAlign = "center";
          ctx.fillText("SKETCHUP // SNAP LOCK", fx.x, fx.y - 320);
        } else if (fx.kind === "cushionCounter") {
          ctx.globalCompositeOperation = "lighter";
          const r = 95 + Math.sin(fx.frame * 0.5) * 12;
          const cg = ctx.createRadialGradient(fx.owner.x, fx.owner.y - 165, 16, fx.owner.x, fx.owner.y - 165, r);
          cg.addColorStop(0, "rgba(244, 114, 182, 0.55)");
          cg.addColorStop(1, "rgba(244, 114, 182, 0)");
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(fx.owner.x, fx.owner.y - 165, r, 0, Math.PI * 2); ctx.fill();
        } else if (fx.kind === "ringLightFlash") {
          ctx.globalCompositeOperation = "lighter";
          const r = 45 + t * 175;
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 14 * (1 - t);
          ctx.beginPath(); ctx.arc(fx.x, fx.y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
          const fg = ctx.createRadialGradient(fx.x, fx.y, 10, fx.x, fx.y, r);
          fg.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          fg.addColorStop(0.5, "rgba(254, 240, 138, 0.5)");
          fg.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2); ctx.fill();
        } else if (fx.kind === "bgeEruption") {
          const rise = t < 0.35 ? t / 0.35 : Math.max(0, 1 - (t - 0.35) / 0.65);
          const colH = 310 * rise;
          ctx.globalCompositeOperation = "lighter";
          const eg = ctx.createLinearGradient(fx.x, fx.y, fx.x, fx.y - Math.max(10, colH));
          eg.addColorStop(0, "rgba(34, 197, 94, 0.9)");
          eg.addColorStop(0.45, "rgba(249, 115, 22, 0.85)");
          eg.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = eg;
          ctx.fillRect(fx.x - 68, fx.y - colH, 136, colH);
        } else if (fx.kind === "rulerSnap") {
          const ext = t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) / 0.55);
          const len = (fx.range || 390) * ext;
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 11;
          ctx.lineJoin = "miter";
          ctx.beginPath();
          ctx.moveTo(fx.startX, fx.y);
          const segs = 5;
          for (let i = 1; i <= segs; i++) {
            const sx = fx.startX + fx.dir * (len * (i / segs));
            const sy = fx.y + (i % 2 === 0 ? -18 : 18) * (1 - ext * 0.65);
            ctx.lineTo(sx, sy);
          }
          ctx.stroke();
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (fx.kind === "barcodeBeam") {
          const scanImg = this.assets.getProp("barcode_scanner");
          if (scanImg) {
            ctx.save();
            ctx.translate(fx.startX, fx.y);
            ctx.scale(fx.dir, 1);
            ctx.drawImage(scanImg, -30, -40, 74, 84);
            ctx.restore();
          }
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, 1 - t);
          const sweepY = fx.y + Math.sin(t * Math.PI * 2) * 38;
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 14;
          ctx.beginPath(); ctx.moveTo(fx.startX + fx.dir * 35, fx.y - 6); ctx.lineTo(fx.startX + fx.dir * 580, sweepY); ctx.stroke();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.stroke();
        } else if (fx.kind === "overdueStamp") {
          const stampImg = this.assets.getProp("overdue_stamp");
          const drop = Math.min(1, t * 3.2);
          const sy = fx.y - 260 + drop * 210;
          ctx.globalAlpha = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
          if (stampImg) {
            const sz = 210;
            const sw = sz * (stampImg.width / Math.max(1, stampImg.height));
            ctx.drawImage(stampImg, fx.x - sw / 2, sy - sz * 0.72, sw, sz);
          }
        } else if (fx.kind === "zoomieCrossUp") {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, 1 - t);
          const zg = ctx.createLinearGradient(fx.startX, fx.y - 90, fx.endX, fx.y - 90);
          zg.addColorStop(0, "rgba(251, 146, 60, 0)");
          zg.addColorStop(0.5, "rgba(250, 204, 21, 0.9)");
          zg.addColorStop(1, "rgba(251, 146, 60, 0.4)");
          ctx.strokeStyle = zg;
          ctx.lineWidth = 26 * (1 - t * 0.5);
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(fx.startX, fx.y - 85); ctx.lineTo(fx.endX, fx.y - 85); ctx.stroke();
        } else if (fx.kind === "paslodeLaser") {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(fx.startX, fx.y); ctx.lineTo(fx.startX + fx.dir * 620, fx.y); ctx.stroke();
        } else if (fx.kind === "barkRing") {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 6 * (1 - t);
          ctx.beginPath(); ctx.arc(fx.x, fx.y, 24 + t * 110, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // (Unused _drawStageProp removed in v1.0.0)

    _drawUltimateCutIn(ctx, W, H, ci) {
      const progress = 1 - ci.frames / ci.maxFrames; // 0 -> 1
      const fadeIn = Math.min(1, progress / 0.16);
      const fadeOut = Math.min(1, (1 - progress) / 0.22);
      const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
      const color = ci.color || "#facc15";
      const f = ci.fighter;
      const fromLeft = f.slot === 0;

      ctx.save();

      // 1. Dramatic spotlight darken + anime speedlines radiating from transforming fighter
      ctx.fillStyle = `rgba(4, 6, 12, ${0.52 * alpha})`;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.42 * alpha;
      const cx = f.x;
      const cy = f.y - 180;
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2 + this.tick * 0.04;
        ctx.strokeStyle = i % 2 === 0 ? color : "#ffffff";
        ctx.lineWidth = i % 3 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 90, cy + Math.sin(ang) * 90);
        ctx.lineTo(cx + Math.cos(ang) * 960, cy + Math.sin(ang) * 960);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Diagonal Super Portrait Cut-In Banner
      const slideOffset = (1 - fadeIn) * (fromLeft ? -420 : 420);
      const bandY = 175;
      const bandH = 152;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(slideOffset, 0);

      // Slanted dark strip with glowing themed borders
      ctx.fillStyle = "rgba(8, 10, 18, 0.92)";
      ctx.beginPath();
      ctx.moveTo(0, bandY + 14);
      ctx.lineTo(W, bandY - 14);
      ctx.lineTo(W, bandY + bandH - 14);
      ctx.lineTo(0, bandY + bandH + 14);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Portrait thumbnail inside slanted frame
      const portrait = this.assets.getPortrait(f.def.id);
      const portX = fromLeft ? 95 : W - 275;
      if (portrait) {
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 22;
        ctx.drawImage(portrait, portX, bandY - 16, 180, 180);
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.strokeRect(portX, bandY - 16, 180, 180);
        ctx.restore();
      }

      // Bold Ultimate Transformation typography
      const textX = fromLeft ? 305 : W - 305;
      ctx.textAlign = fromLeft ? "left" : "right";
      ctx.font = "700 20px 'Exo 2', 'Segoe UI', sans-serif";
      ctx.fillStyle = color;
      ctx.fillText(`ULTIMATE TRANSFORMATION · ${f.def.name}`, textX, bandY + 52);

      ctx.font = "900 54px 'Cinzel', Impact, serif";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#000000";
      ctx.strokeText(ci.name, textX, bandY + 114);
      ctx.fillStyle = "#fef08a";
      ctx.fillText(ci.name, textX, bandY + 114);

      ctx.restore();
      ctx.restore();
    }

    _drawCallouts(ctx, callouts) {
      ctx.save();
      ctx.textAlign = "center";
      for (const c of callouts) {
        const alpha = Math.min(1, c.life / 16);
        ctx.globalAlpha = alpha;
        ctx.font = "700 28px 'Bebas Neue', Impact, sans-serif";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(c.text, c.x, c.y);
        ctx.fillStyle = c.color || "#fde047";
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
    }

    _updateAndDrawParticles(ctx) {
      // 1. Double-ring impact distortion shockwaves (stepped at 60Hz in stepEffects)
      for (let i = 0; i < this.rings.length; i++) {
        const rg = this.rings[i];
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = rg.alpha;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.heavy ? 5 : 3.2;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp white inner energy rim
        ctx.globalAlpha = rg.alpha * 0.72;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r * 0.86, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Sparks, tapered droplets, starbursts, and soft expanding dust plumes (stepped at 60Hz)
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const ratio = Math.min(1, pt.life / Math.max(10, pt.maxLife * 0.5));

        if (pt.kind === "starburst") {
          const s = 0.75 + 0.35 * (pt.life / pt.maxLife);
          const pts = 6;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot || 0);
          ctx.scale(s, s);
          ctx.globalAlpha = Math.min(1, (pt.life / pt.maxLife) * 1.15);
          ctx.beginPath();
          for (let k = 0; k < pts * 2; k++) {
            const r = k % 2 === 0 ? pt.rOuter : pt.rInner;
            const ang = (k * Math.PI) / pts;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = pt.color || "#fde047";
          ctx.stroke();
          ctx.restore();
          continue;
        }

        if (pt.kind === "decal") {
          const vImg = this.assets.getVfx ? this.assets.getVfx(pt.vfxKey) : null;
          if (vImg) {
            const w = pt.size;
            const h = w * (vImg.height / Math.max(1, vImg.width));
            ctx.save();
            ctx.globalAlpha = Math.min(0.95, ratio);
            ctx.translate(pt.x, pt.y);
            ctx.scale(pt.flip || 1, 1);
            ctx.rotate(pt.rot || 0);
            ctx.drawImage(vImg, -w / 2, -h / 2, w, h);
            ctx.restore();
          }
          continue;
        }

        if (pt.kind === "dust") {
          ctx.save();
          ctx.globalAlpha = ratio * 0.34;
          const dg = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, pt.size);
          dg.addColorStop(0, pt.color);
          dg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pt.kind === "spark") {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = ratio;
          const tailX = pt.x - pt.vx * 2.4;
          const tailY = pt.y - pt.vy * 2.4;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = pt.size;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(1, pt.size * 0.45);
          ctx.beginPath();
          ctx.moveTo(pt.x - pt.vx * 1.1, pt.y - pt.vy * 1.1);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
          ctx.restore();
        } else {
          // Tapered velocity-aligned droplet streak
          ctx.save();
          ctx.globalAlpha = ratio * 0.92;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = pt.size;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pt.x - pt.vx * 1.35, pt.y - pt.vy * 1.35);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  FG.Renderer = Renderer;
})(window.FightGame);
