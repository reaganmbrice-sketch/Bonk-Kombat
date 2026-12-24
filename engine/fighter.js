// Pure Fighter State Machine — zero DOM/Canvas dependency (Godot-ready).
window.FightGame = window.FightGame || {};

(function (FG) {
  const TAUNT_QUOTES = {
    chris: "FORKLIFT CERTIFIED!",
    reagan: "CHECK THE CAD!",
    bob: "HARD AS NAILS!",
    bernie: "FANCY SOME CAKE?",
    deborah: "I DON'T DO STOVES!",
    neil: "MON THE STAGGIES!",
    alex: "LIKE & SUBSCRIBE!",
    fraser: "HAIL HAIL!",
    olaf: "WHERE'S MY DRILL?",
    andrew: "STOCK TAKE TIME!",
    emma: "BOOKS BALANCED!",
    bella: "WOOF! TREATS?"
  };

  class Fighter {
    constructor(slot, def, startX, floorY, facing) {
      this.slot = slot; // 0 = P1, 1 = P2
      this.def = def;
      this.stats = def.stats;
      this.floorY = floorY;
      this.reset(startX, facing);
    }

    reset(startX, facing, keepMeter = false, carryWear = false) {
      this.x = startX;
      this.y = this.floorY;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing; // 1 = right, -1 = left

      this.maxHealth = this.stats.maxHealth;
      this.health = this.maxHealth;
      if (!keepMeter) this.meter = 0; // Builds via hits & blocks (50% = Special, 100% = Super)
      this.battleWear = carryWear ? Math.min(0.45, (this.battleWear || 0) * 0.55) : 0;

      this.state = "idle";
      this.stateFrame = 0;
      this.pose = "idle";

      this.currentMove = null;
      this.moveHasHit = false;
      this.projectileFired = false;

      this.stunFrames = 0;
      this.hitFlash = 0;
      this.invulnFrames = 0;
      this.parryWindow = 0;
      this.parryPoseFrames = 0;
      this.superArmorHits = 0;
      this.cushionCounterFrames = 0;
      this.auditedFrames = 0;
      this.ultimateAuraFrames = 0;
      this.ultimateAuraColor = "#facc15";
      this.comboCount = 0;
      this.comboTimer = 0;
      this.comboDamage = 0;
      this.framesSinceDamaged = 999;
      this.walkCycle = 0;
      this.dissolveProgress = 0;
      this.tookDamageThisRound = false;
      this.flowStep = 0;
      this.lastMoveBlocked = false;
      this.dashFrames = 0;
      this.dashDir = 0;
      this.lastTapDir = 0;
      this.lastTapTimer = 0;
      this.afterimages = [];
      this.squashFrames = 0;
      this.impactShakeFrames = 0;
      this.hasBounced = false;
      this.hasWallBounced = false;
      this.airJumpsUsed = 0;
      this.backSpecialCooldown = 0;
      this.burnDotFrames = 0;
      this.burnDotTick = 0;
      this.parryBonusWindow = 0;
    }

    pushAfterimage(pose, life = 10, color = null) {
      this.afterimages.push({
        x: this.x,
        y: this.y,
        facing: this.facing,
        pose: pose || this.pose,
        life,
        maxLife: life,
        color: color || this.def.palette?.accent || "#60a5fa",
        skew: this.dashFrames > 0 ? (this.dashDir === this.facing ? -0.10 : 0.08) : -0.06
      });
      while (this.afterimages.length > 3) this.afterimages.shift();
    }

    saveState() {
      return {
        x: this.x, y: this.y, vx: this.vx, vy: this.vy, facing: this.facing,
        health: this.health, maxHealth: this.maxHealth, meter: this.meter, battleWear: this.battleWear,
        state: this.state, stateFrame: this.stateFrame, pose: this.pose,
        currentMove: this.currentMove, moveHasHit: this.moveHasHit, projectileFired: this.projectileFired,
        stunFrames: this.stunFrames, hitFlash: this.hitFlash, invulnFrames: this.invulnFrames,
        parryWindow: this.parryWindow, parryPoseFrames: this.parryPoseFrames,
        superArmorHits: this.superArmorHits, cushionCounterFrames: this.cushionCounterFrames,
        auditedFrames: this.auditedFrames, ultimateAuraFrames: this.ultimateAuraFrames,
        ultimateAuraColor: this.ultimateAuraColor, comboCount: this.comboCount,
        comboTimer: this.comboTimer, comboDamage: this.comboDamage,
        framesSinceDamaged: this.framesSinceDamaged, walkCycle: this.walkCycle,
        dissolveProgress: this.dissolveProgress, tookDamageThisRound: this.tookDamageThisRound,
        flowStep: this.flowStep, lastMoveBlocked: this.lastMoveBlocked,
        flowHistory: this.flowHistory ? this.flowHistory.slice() : [],
        dashFrames: this.dashFrames, dashDir: this.dashDir,
        lastTapDir: this.lastTapDir, lastTapTimer: this.lastTapTimer,
        squashFrames: this.squashFrames, impactShakeFrames: this.impactShakeFrames,
        hasBounced: this.hasBounced, hasWallBounced: this.hasWallBounced, _crouchBlock: !!this._crouchBlock,
        fatalityHoldFrames: this.fatalityHoldFrames || 0,
        airJumpsUsed: this.airJumpsUsed || 0, backSpecialCooldown: this.backSpecialCooldown || 0,
        burnDotFrames: this.burnDotFrames || 0, burnDotTick: this.burnDotTick || 0,
        parryBonusWindow: this.parryBonusWindow || 0
      };
    }

    loadState(s) {
      this.x = s.x; this.y = s.y; this.vx = s.vx; this.vy = s.vy; this.facing = s.facing;
      this.health = s.health; this.maxHealth = s.maxHealth; this.meter = s.meter; this.battleWear = s.battleWear;
      this.state = s.state; this.stateFrame = s.stateFrame; this.pose = s.pose;
      this.currentMove = s.currentMove; this.moveHasHit = s.moveHasHit; this.projectileFired = s.projectileFired;
      this.stunFrames = s.stunFrames; this.hitFlash = s.hitFlash; this.invulnFrames = s.invulnFrames;
      this.parryWindow = s.parryWindow; this.parryPoseFrames = s.parryPoseFrames;
      this.superArmorHits = s.superArmorHits; this.cushionCounterFrames = s.cushionCounterFrames;
      this.auditedFrames = s.auditedFrames; this.ultimateAuraFrames = s.ultimateAuraFrames;
      this.ultimateAuraColor = s.ultimateAuraColor; this.comboCount = s.comboCount;
      this.comboTimer = s.comboTimer; this.comboDamage = s.comboDamage;
      this.framesSinceDamaged = s.framesSinceDamaged; this.walkCycle = s.walkCycle;
      this.dissolveProgress = s.dissolveProgress; this.tookDamageThisRound = s.tookDamageThisRound;
      this.flowStep = s.flowStep; this.lastMoveBlocked = s.lastMoveBlocked;
      this.flowHistory = s.flowHistory ? s.flowHistory.slice() : [];
      this.dashFrames = s.dashFrames; this.dashDir = s.dashDir;
      this.lastTapDir = s.lastTapDir; this.lastTapTimer = s.lastTapTimer;
      this.squashFrames = s.squashFrames; this.impactShakeFrames = s.impactShakeFrames;
      this.hasBounced = s.hasBounced; this.hasWallBounced = !!s.hasWallBounced; this._crouchBlock = !!s._crouchBlock;
      this.fatalityHoldFrames = s.fatalityHoldFrames || 0;
      this.airJumpsUsed = s.airJumpsUsed || 0; this.backSpecialCooldown = s.backSpecialCooldown || 0;
      this.burnDotFrames = s.burnDotFrames || 0; this.burnDotTick = s.burnDotTick || 0;
      this.parryBonusWindow = s.parryBonusWindow || 0;
    }

    isGrounded() {
      return this.y >= this.floorY - 0.5;
    }

    isCrouching() {
      return this.state === "crouch" || (this.state === "block" && this._crouchBlock);
    }

    canAct() {
      return (
        this.state === "idle" ||
        this.state === "walk" ||
        this.state === "crouch" ||
        this.state === "block"
      );
    }

    getHurtbox() {
      const visScale = this.def.sprites?.scale || 1.0;
      const w = Math.round(this.stats.width * 1.15);
      let h = Math.round(this.stats.height * visScale * 0.96);
      const M = FG.DATA.MOVES;
      const isCrouchAttack =
        this.state === "attack" &&
        (this.currentMove?.baseKey === "sweep" ||
          this.currentMove?.baseKey === "lowPunch" ||
          this.currentMove?.baseKey === "lowKick" ||
          this.currentMove?.baseKey === "dashSlide" ||
          (this.currentMove?.lowProfile && this.stateFrame < this.currentMove.startup + this.currentMove.lowProfile));
      if (this.state === "crouch" || (this.state === "block" && this._crouchBlock) || isCrouchAttack) {
        h = Math.round(h * 0.68);
      } else if (this.state === "knockdown" || this.state === "dead") {
        return { x: this.x - 110, y: this.y - 68, w: 220, h: 68 };
      }
      return {
        x: this.x - w / 2,
        y: this.y - h,
        w,
        h
      };
    }

    getActiveHitbox() {
      if ((this.state !== "attack" && this.state !== "special") || !this.currentMove || this.moveHasHit) {
        return null;
      }
      const m = this.currentMove;
      if (!m.hitbox) return null;
      if (this.stateFrame >= m.startup && this.stateFrame < m.startup + m.active) {
        const hb = m.hitbox;
        const M = FG.DATA.MOVES;
        const skipScale =
          !this.isGrounded() ||
          m.type === "low" ||
          m?.baseKey === "throwMove" ||
          m.pose === "throw" ||
          m?.baseKey === "jumpKick" ||
          m?.baseKey === "jumpLowKick" ||
          m?.baseKey === "meteorSlam";
        const hScale = skipScale
          ? 1.0
          : Math.max(0.76, Math.min(1.04, (this.stats.height * (this.def.sprites?.scale || 1.35) * 0.96) / 345));
        const x = this.facing === 1 ? this.x + hb.x : this.x - hb.x - hb.w;
        const y = this.y + Math.round(hb.y * hScale);
        const h = Math.round(hb.h * hScale);
        return { x, y, w: hb.w, h };
      }
      return null;
    }

    update(input, opponent, game) {
      this.stateFrame++;
      this.framesSinceDamaged++;
      if (this.hitFlash > 0) this.hitFlash--;
      if (this.squashFrames > 0) this.squashFrames--;
      if (this.invulnFrames > 0) this.invulnFrames--;
      if (this.parryWindow > 0) this.parryWindow--;
      if (this.parryPoseFrames > 0) this.parryPoseFrames--;
      if (this.cushionCounterFrames > 0) this.cushionCounterFrames--;
      if (this.auditedFrames > 0) this.auditedFrames--;
      if (this.ultimateAuraFrames > 0) this.ultimateAuraFrames--;
      if (this.lastTapTimer > 0) this.lastTapTimer--;
      if (this.backSpecialCooldown > 0) this.backSpecialCooldown--;
      if (this.parryBonusWindow > 0) this.parryBonusWindow--;
      if (this.isGrounded()) this.airJumpsUsed = 0;
      if (this.burnDotFrames > 0) {
        this.burnDotFrames--;
        this.burnDotTick++;
        if (this.burnDotTick >= 60) {
          this.burnDotTick = 0;
          if (this.health > 1 && this.state !== "dead" && game.phase === "FIGHT") {
            this.health -= 1;
            this.hitFlash = Math.max(this.hitFlash, 3);
          }
        }
      }
      if (this.dashFrames > 0) {
        this.dashFrames--;
        if (this.dashFrames % 2 === 0) {
          this.pushAfterimage(this.pose, 10);
        }
      } else if (
        (this.state === "special" ||
          (this.state === "attack" &&
            (this.currentMove?.flair ||
              this.currentMove?.baseKey === "uppercut" ||
              this.currentMove?.baseKey === "jumpKick" ||
              this.currentMove?.baseKey === "jumpLowKick"))) &&
        this.stateFrame % 3 === 0
      ) {
        this.pushAfterimage(this.pose, 9);
      }
      if (this.impactShakeFrames > 0) this.impactShakeFrames--;
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life--;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      if (this.comboTimer > 0) {
        this.comboTimer--;
        if (this.comboTimer === 0) {
          this.comboCount = 0;
          this.comboDamage = 0;
        }
      }

      // Passive auto-face when idle/walking/crouching/blocking on ground
      if (this.canAct() && this.isGrounded() && opponent) {
        this.facing = opponent.x >= this.x ? 1 : -1;
      }

      // Terminal / cinematic states
      if (this.state === "dead" || this.state === "victory" || this.state === "dizzy") {
        this.vx *= 0.8;
        this._applyPhysics(game.stage.stageWidth);
        if (this.state === "dizzy") this.pose = "dizzy";
        else if (this.state === "dead") this.pose = "ko";
        else this.pose = "idle";
        return;
      }

      if (this.state === "throw_active" || this.state === "grabbed") {
        return; // Choreographed 24-frame throw handled directly by GameEngine._stepThrow()
      }

      if (this.state === "fatality") {
        this.vx *= 0.8;
        this._applyPhysics(game.stage.stageWidth);
        this.pose = "special";
        return;
      }

      // Stun & knockdown states
      if (this.state === "hitstun" || this.state === "blockstun") {
        this.vx *= 0.82;
        this._applyPhysics(game.stage.stageWidth);
        this.stunFrames--;
        if (this.stunFrames <= 0 && this.isGrounded()) {
          this.state = "idle";
          this.pose = "idle";
          this.stateFrame = 0;
        }
        return;
      }

      if (this.state === "taunt") {
        this.vx *= 0.8;
        this._applyPhysics(game.stage.stageWidth, game);
        this.pose = "victory";
        if (this.stateFrame >= 26) {
          this.state = "idle";
          this.pose = "idle";
          this.stateFrame = 0;
          this.meter = Math.min(100, this.meter + 8);
          game.emitSound("cashRegister");
          game.emitEffect("block", this.x, this.y - 180, "#fde047", 12);
          game.spawnCallout("+8% METER!", this.x, this.y - 265, "#4ade80");
          if (this.slot === 0 && !game.suppressSideEffects && game.callbacks && game.callbacks.onAchievementEvent) {
            game.callbacks.onAchievementEvent("taunt", {});
          }
        }
        return;
      }

      if (this.state === "knockdown") {
        const wasAir = !this.isGrounded();
        const prevVy = this.vy;
        this.vx *= 0.86;
        this._applyPhysics(game.stage.stageWidth, game);
        if (this.isGrounded()) {
          if (wasAir) {
            game.emitEffect("dust", this.x, this.y - 6, "#cbd5e1", 10);
            if (!this.hasBounced && prevVy > 9.5) {
              // Crisp arcade ground bounce on heavy slams & uppercuts!
              this.hasBounced = true;
              this.vy = -Math.min(9.0, prevVy * 0.42);
              this.y = this.floorY - 2;
              game.shake = Math.max(game.shake, 7);
              game.emitSound("bodyFall");
              return;
            }
          }
          this.pose = "ko";
          this.stunFrames--;
          if (this.stunFrames <= 0) {
            const rollDir = input && input.held.left ? -1 : input && input.held.right ? 1 : 0;
            this.state = "idle";
            this.hasBounced = false;
            this.hasWallBounced = false;
            this.stateFrame = 0;
            if (rollDir !== 0) {
              // Wakeup Roll: quick invulnerable low-profile escape burst!
              this.pose = "crouch";
              this.invulnFrames = 16;
              this.vx = rollDir * this.stats.walkSpeed * 2.8;
              this.dashFrames = 9;
              this.dashDir = rollDir;
              this.squashFrames = 5;
              game.emitEffect("dust", this.x, this.y - 6, "#cbd5e1", 12);
              game.emitSound("whoosh");
            } else {
              this.pose = "idle";
              this.invulnFrames = 14;
            }
          }
        } else {
          this.pose = "hit";
        }
        return;
      }

      // Attack / Special progression
      if (this.state === "attack" || this.state === "special") {
        // 4-frame 2-Button Throw Cancel Window (makes J+K and A+B trigger Throw 100% reliably!)
        if (
          this.state === "attack" &&
          this.stateFrame <= 4 &&
          input &&
          ((this.currentMove?.baseKey === "highPunch" && input.pressed.kick) ||
            (this.currentMove?.baseKey === "highKick" && input.pressed.punch))
        ) {
          this.startMove(this.getMove("throwMove"), "attack", game);
          return;
        }

        const m = this.currentMove;
        const total = m.startup + m.active + m.recovery;
        if (m.armorHits && this.stateFrame > m.startup + 2) this.superArmorHits = 0;
        if (m.effect && this._backSpecialFx(m, input, opponent, game)) {
          this._applyPhysics(game.stage.stageWidth);
          return;
        }

        // Natural 3-Hit Flow Chain! (Low-Low-High, Low-High-Low, High-Low-Uppercut, etc.)
        // Automatically stops if the opponent blocked the hit!
        if (
          this.state === "attack" &&
          this.isGrounded() &&
          this.moveHasHit &&
          !this.lastMoveBlocked &&
          this.flowStep < 2 &&
          input &&
          this.stateFrame >= m.startup + 1
        ) {
          let nextMove = null;
          let nextKey = "";
          if (input.held.down && input.pressed.punch) { nextMove = this.getMove("uppercut"); nextKey = "up"; }
          else if (input.held.down && input.pressed.kick) { nextMove = this.getMove("sweep"); nextKey = "sw"; }
          else if (input.pressed.lowPunch) { nextMove = this.getMove("lowPunch"); nextKey = "lp"; }
          else if (input.pressed.lowKick) { nextMove = this.getMove("lowKick"); nextKey = "lk"; }
          else if (input.pressed.punch) {
            // Check discoverable 3-hit rhythm finishers!
            const h = this.flowHistory || [];
            if (this.flowStep === 1 && h[0] === "lp" && h[1] === "lp") {
              nextMove = this.getMove("rhythmOneTwo");
            } else if (this.flowStep === 1 && h[0] === "lp" && h[1] === "lk") {
              nextMove = this.getMove("rhythmMixup");
            } else {
              nextMove = this.flowStep === 1 ? this.getMove("comboFinisher") : this.getMove("highPunch");
            }
            nextKey = "hp";
          } else if (input.pressed.kick) {
            const h = this.flowHistory || [];
            if (this.flowStep === 1 && h[0] === "lk" && h[1] === "lk") {
              nextMove = this.getMove("rhythmRoundhouse");
            } else {
              nextMove = this.getMove("highKick");
            }
            nextKey = "hk";
          }

          if (nextMove) {
            this.flowStep++;
            this.flowHistory = [...(this.flowHistory || []), nextKey].slice(-3);
            this.startMove(nextMove, "attack", game);
            return;
          }
        }

        // Flair move motion physics (Back+Punch evasive step-back -> lunge; Back+Kick rising hop arc; Dive Kick!)
        if (m.flair === "haymaker") {
          if (this.stateFrame < m.startup - 2) {
            this.vx = -this.facing * 4.2; // Slip backward
          } else if (this.stateFrame === m.startup - 2) {
            this.vx = this.facing * 14.5; // Explosive forward lunge!
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: "punch_windup", life: 11 });
          } else {
            this.vx *= 0.8;
          }
        } else if (m.flair === "overheadKick") {
          if (this.stateFrame === 2 && this.isGrounded()) {
            this.vy = -10.5;
            this.vx = this.facing * 6.8;
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: "kick_chamber", life: 11 });
          } else if (this.isGrounded()) {
            this.vx *= 0.78;
          }
        } else if (m.flair === "diveKick" && !this.isGrounded()) {
          if (this.stateFrame === 2) {
            this.vy = Math.max(this.vy, 11.5);
            this.vx = this.facing * 8.2;
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: "kick_low", life: 10 });
          }
        } else if (m.flair === "meteorSlam" && !this.isGrounded()) {
          if (this.stateFrame === 2) {
            this.vy = 16.5;
            this.vx = this.facing * 4.5;
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: "punch_high", life: 12 });
          }
        } else if (m.flair === "dashSlide") {
          if (this.stateFrame < m.startup + m.active) {
            this.vx = this.facing * 14.5;
            if (this.stateFrame % 3 === 0) game.emitEffect("dust", this.x - this.facing * 18, this.y - 4, "#cbd5e1", 4);
          } else {
            this.vx *= 0.72;
          }
        } else if (m.flair === "snapCounter") {
          if (this.stateFrame === 2) {
            this.vx = this.facing * 17.0;
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: "kick_chamber", life: 12 });
          } else {
            this.vx *= 0.80;
          }
        } else if (m.dashStyle) {
          // 11 Character-Specific Signature Dash Strike execution styles!
          if (m.dashStyle === "blink" && this.stateFrame === 2) {
            this.x = Math.max(112, Math.min(game.stage.stageWidth - 112, this.x + this.facing * 72));
            this.vx = this.facing * 11.0;
            game.emitEffect("block", this.x - this.facing * 35, this.y - 160, m.calloutColor || "#38bdf8", 12);
          } else if ((m.dashStyle === "hop" || m.dashStyle === "vault" || m.dashStyle === "volley") && this.stateFrame === 2 && this.isGrounded()) {
            this.vy = m.dashStyle === "volley" ? -11.5 : -9.8;
            this.vx = this.facing * (m.dashStyle === "vault" ? 15.5 : 13.5);
          } else if (this.stateFrame <= m.startup + 2) {
            this.vx = this.facing * (m.dashStyle === "ram" ? 18.5 : m.dashStyle === "carve" ? 15.0 : 16.5);
            if (this.stateFrame % 2 === 0) {
              this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: this.pose, life: 12 });
            }
          } else if (this.isGrounded()) {
            this.vx *= 0.76;
          }
        }

        // Special behaviors on active frame
        if (this.state === "special") {
          if (this.stateFrame > m.startup + 2) this.superArmorHits = 0;
          if (m.projectile && !this.projectileFired && this.stateFrame === m.startup) {
            this.projectileFired = true;
            const k = m.projectile.kind;
            if (k === "nailBurst") {
              game.spawnNailBurst(this, m.projectile, m.isSuper ? 10 : 3, !!m.isSuper);
            } else if (k === "forceLightning" || k === "stockTakeLaser" || k === "cloudSyncDrain") {
              game.spawnForceLightning(this, opponent, m.projectile, k);
            } else if (
              k === "stoveRopeWhip" || k === "cadWireframeLock" || k === "cushionCounter" ||
              k === "ringLightFlash" || k === "bgeEruption" || k === "rulerSnap" ||
              k === "barcodeBeam" || k === "overdueStamp" || k === "zoomieCrossUp"
            ) {
              game.triggerJobSpecial(this, opponent, m.projectile, k);
            } else if (
              k === "cakeVolley" ||
              k === "homewaresVolley" ||
              k === "parcelVolley" ||
              k === "footballVolley" ||
              k === "panVolley" ||
              k === "viralVolley" ||
              k === "celticVolley" ||
              k === "toolStorm" ||
              k === "carrotVolley"
            ) {
              const volleyMap = {
                cakeVolley: ["cake", 3],
                homewaresVolley: ["homewares", 4],
                parcelVolley: ["parcel", 4],
                footballVolley: ["football", 3],
                panVolley: ["pan", 3],
                viralVolley: ["viralPlay", 4],
                celticVolley: ["celticBall", 3],
                toolStorm: ["tool", 5],
                carrotVolley: ["carrot", 4]
              };
              const [baseKind, count] = volleyMap[k];
              game.spawnThemedVolley(this, m.projectile, baseKind, count);
            } else if (m.isSuper && k === "dogAssist") {
              game.spawnPackAttack(this, m.projectile);
            } else {
              game.spawnProjectile(this, m.projectile);
            }
          }
          if (m.kind === "teleportStrike" && this.stateFrame === m.startup - 2 && opponent) {
            const behindX = opponent.x - opponent.facing * 78;
            this.x = Math.max(60, Math.min(game.stage.stageWidth - 60, behindX));
            this.facing = opponent.x >= this.x ? 1 : -1;
            game.emitEffect("teleport", this.x, this.y - 80, this.def.palette.accent);
            game.emitSound("teleport");
          }
          if (m.kind === "rushStrike" && this.stateFrame >= m.startup && this.stateFrame < m.startup + m.active) {
            this.vx = this.facing * (m.rushSpeed || 12);
          } else {
            this.vx *= 0.78;
          }
        } else if (this.isGrounded()) {
          this.vx *= 0.75;
        }

        this._applyPhysics(game.stage.stageWidth);

        if (
          this.stateFrame >= total ||
          ((m?.baseKey === "jumpKick" || m?.baseKey === "jumpLowKick") && this.isGrounded())
        ) {
          this.state = "idle";
          this.pose = "idle";
          this.currentMove = null;
          this.flowStep = 0;
          this.lastMoveBlocked = false;
          this.stateFrame = 0;
        }
        return;
      }

      // Free action (fight phase)
      if (!input) {
        this.vx *= 0.75;
        this._applyPhysics(game.stage.stageWidth);
        return;
      }

      // Airborne handling (Jumping High Kick vs Jumping Dive Kick vs Meteor Slam!)
      if (!this.isGrounded()) {
        this.state = "jump";
        this.pose = "jump";
        const pas = this.def.passive;
        if (input.pressed.up && pas && pas.id === "spanielZoomies" && this.airJumpsUsed < pas.params.maxAirJumps) {
          this.airJumpsUsed++;
          this.vy = pas.params.doubleJumpVy;
          this.vx = input.held.right ? this.stats.walkSpeed * 1.15 : input.held.left ? -this.stats.walkSpeed * 1.15 : this.vx * 0.5;
          game.emitSound("jump");
          game.emitEffect("dust", this.x, this.y - 40, "#e2e8f0", 8);
          game.spawnCallout("DOUBLE JUMP!", this.x, this.y - 255, "#fde047");
        } else if (input.held.down && input.pressed.punch) {
          this.startMove(this.getMove("meteorSlam"), "attack", game);
        } else if (input.pressed.lowKick || (input.held.down && input.pressed.kick)) {
          this.startMove(this.getMove("jumpLowKick"), "attack", game);
        } else if (input.pressed.kick || input.pressed.punch || input.pressed.lowPunch) {
          this.startMove(this.getMove("jumpKick"), "attack", game);
        }
        this._applyPhysics(game.stage.stageWidth);
        if (this.isGrounded() && this.state === "jump") {
          this.state = "idle";
          this.pose = "idle";
          this.vx = 0;
          this.squashFrames = 5;
          game.emitEffect("dust", this.x, this.y - 4, "#cbd5e1", 6);
        }
        return;
      }

      // Check Finish Him Fatality trigger (TAP = Fatality 1, HOLD 0.4s or DOWN+Special = Fatality 2!)
      if (game.phase === "FINISH_HIM" && opponent && opponent.state === "dizzy") {
        if (input.held.down && input.pressed.special) {
          this.fatalityHoldFrames = 0;
          game.triggerFatality(this, opponent, true);
          return;
        }
        if (input.held.special) {
          this.fatalityHoldFrames = (this.fatalityHoldFrames || 0) + 1;
          if (this.fatalityHoldFrames >= 24) {
            this.fatalityHoldFrames = 0;
            game.triggerFatality(this, opponent, true);
          }
          return; // Never fall through to regular Special/Super while charging Fatality!
        } else if (this.fatalityHoldFrames > 0) {
          this.fatalityHoldFrames = 0;
          game.triggerFatality(this, opponent, false);
          return;
        }
      } else {
        this.fatalityHoldFrames = 0;
      }

      // Directional specials: Forward+Special = Dash Special, Back+Special = Utility Special (25% meter each)
      if (game.phase !== "FINISH_HIM" && input.pressed.special && this.meter >= 25) {
        const fwdHeld = (this.facing === 1 && input.held.right) || (this.facing === -1 && input.held.left);
        const backHeld = (this.facing === 1 && input.held.left) || (this.facing === -1 && input.held.right);
        const dash = this.def.specials && this.def.specials.dashSpecial;
        if (fwdHeld && dash) {
          this.meter -= 25;
          game.spawnCallout(dash.name, this.x, this.y - 255, this.def.palette.accent || "#facc15");
          this.startMove(dash, "special", game);
          return;
        }
        if (backHeld && this.def.backSpecial && this.backSpecialCooldown <= 0) {
          const bs = this.getBackSpecialMove();
          this.meter -= 25;
          this.backSpecialCooldown = bs.cooldownFrames || 85;
          game.spawnCallout(bs.name, this.x, this.y - 255, this.def.palette.accent || "#67e8f9");
          if (bs.effect === "aerialVault") {
            this.state = "jump";
            this.pose = "jump";
            this.stateFrame = 0;
            this.vy = bs.vy;
            this.vx = this.facing * bs.vx;
            this.invulnFrames = Math.max(this.invulnFrames, bs.invulnFrames || 8);
            game.emitSound("jump");
            game.emitEffect("dust", this.x, this.y - 4, "#cbd5e1", 8);
            this._applyPhysics(game.stage.stageWidth);
          } else {
            this.startMove(bs, "attack", game);
          }
          return;
        }
      }

      // Single-button Meter-Driven Special / Super (50% = Special with 1-Hit Armor, 100% = Ultimate with Startup Invincibility!)
      if (game.phase !== "FINISH_HIM" && input.pressed.special && !(game.activeMutator && game.activeMutator.disableSpecials)) {
        const sp = this.def.specials.projectile;
        if (this.meter >= 100) {
          this.meter = 0;
          const superMove = this.def.superMove || { ...sp, isSuper: true, name: `${sp.name} SUPER` };
          if (superMove.healSelf) {
            this.health = Math.min(this.maxHealth, this.health + superMove.healSelf);
            game.spawnCallout(`+${superMove.healSelf} HP TREAT!`, this.x, this.y - 255, "#4ade80");
            game.emitSound("bark");
          }
          // Full startup invincibility so nobody can jab you out of a 100% Ultimate (still blockable for SUPER GUARD!)
          this.invulnFrames = Math.max(this.invulnFrames, (superMove.startup || 10) + 4);
          game.triggerSuperFlash(this, superMove);
          this.startMove(superMove, "special", game);
          return;
        } else if (this.meter >= 50) {
          this.meter -= 50;
          // 1-Hit Super Armor during 50% Medium Special startup!
          this.superArmorHits = 1;
          this.startMove(sp, "special", game);
          return;
        }
      }

      const holdingForward = (this.facing === 1 && input.held.right) || (this.facing === -1 && input.held.left);
      const holdingBack = (this.facing === 1 && input.held.left) || (this.facing === -1 && input.held.right);

      // Dedicated Block button (Space / Shift / LB / RB) OR optional Hold-Back Auto-Block (mobile casual toggle)
      if (input.pressed.block) {
        this.parryWindow = (this.def.passive && this.def.passive.id === "officeMumReflex") ? this.def.passive.params.parryWindowFrames : 10;
      }
      const oppThreat =
        (opponent && (opponent.state === "attack" || opponent.state === "special") && Math.abs(opponent.x - this.x) < 280) ||
        (game.projectiles && game.projectiles.some((p) => p.owner !== this && Math.abs(p.x - this.x) < 260));
      const autoBackBlock = !!(FG.autoBlockBack && this.slot === 0 && holdingBack && oppThreat);
      if (input.held.block || autoBackBlock) {
        this.state = "block";
        this._crouchBlock = !!input.held.down;
        this.pose = "block";
        this.vx = 0;
        this._applyPhysics(game.stage.stageWidth);
        return;
      }
      this._crouchBlock = false;

      // Discoverable Dash Command Moves!
      // Double-Tap Forward + High Punch = Fighter's Unique Signature Dash Strike!
      // Double-Tap Forward + Low Kick = Slide Trip!
      // Double-Tap Back + High Kick = Snap Counter!
      if (this.dashFrames > 0) {
        const isForwardDash = this.dashDir === this.facing;
        if (isForwardDash && input.pressed.punch) {
          this.dashFrames = 0;
          const sig = FG.DATA.SIGNATURE_DASH?.[this.def.id] || this.getMove("backPunch");
          this.flowHistory = [];
          this.startMove(sig, "attack", game);
          if (sig.callout) game.spawnCallout(sig.callout, this.x, this.y - 310, sig.calloutColor || "#fde047");
          if (sig.announcerClip && game.callbacks.onAnnounce) game.callbacks.onAnnounce([sig.announcerClip]);
          game.emitEffect("dust", this.x - this.facing * 24, this.y - 6, sig.calloutColor || "#fde047", 10);
          return;
        }
        if (isForwardDash && input.pressed.lowKick) {
          this.dashFrames = 0;
          this.flowHistory = [];
          this.startMove(this.getMove("dashSlide"), "attack", game);
          return;
        }
        if (!isForwardDash && input.pressed.kick) {
          this.dashFrames = 0;
          this.flowHistory = [];
          this.startMove(this.getMove("snapCounter"), "attack", game);
          return;
        }
      }

      // 2-Button Throw (LT / U / J+K)
      if (
        input.pressed.throwBtn ||
        (input.pressed.punch && input.held.kick) ||
        (input.pressed.kick && input.held.punch) ||
        (input.pressed.lowPunch && input.held.lowKick) ||
        (input.pressed.lowKick && input.held.lowPunch)
      ) {
        this.startMove(this.getMove("throwMove"), "attack", game);
        return;
      }
      if (input.held.down && input.pressed.punch) {
        this.startMove(this.getMove("uppercut"), "attack", game);
        return;
      }
      if (input.held.down && input.pressed.kick) {
        this.startMove(this.getMove("sweep"), "attack", game);
        return;
      }
      // Flair Command Moves: Back+Punch = Evasive Counter Haymaker, Back+Kick = Overhead Roundhouse!
      if (holdingBack && input.pressed.punch) {
        this.startMove(this.getMove("backPunch"), "attack", game);
        return;
      }
      if (holdingBack && input.pressed.kick) {
        this.startMove(this.getMove("backKick"), "attack", game);
        return;
      }
      if (holdingForward && input.pressed.punch) {
        this.flowHistory = ["hp"];
        this.startMove(this.getCmdMove("fwdHP"), "attack", game);
        return;
      }
      if (holdingForward && input.pressed.kick) {
        this.flowHistory = ["hk"];
        this.startMove(this.getCmdMove("fwdHK"), "attack", game);
        return;
      }
      if (input.pressed.lowPunch) {
        this.flowHistory = ["lp"];
        this.startMove(this.getMove("lowPunch"), "attack", game);
        return;
      }
      if (input.pressed.lowKick) {
        this.flowHistory = ["lk"];
        this.startMove(this.getMove("lowKick"), "attack", game);
        return;
      }
      if (input.pressed.punch) {
        this.flowHistory = ["hp"];
        this.startMove(this.getMove("highPunch"), "attack", game);
        return;
      }
      if (input.pressed.kick) {
        this.flowHistory = ["hk"];
        this.startMove(this.getMove("highKick"), "attack", game);
        return;
      }

      // Showroom Taunt (T / R3): 26-frame interruptible victory flex (+8% meter if completed!)
      if (game.phase === "FIGHT" && this.state === "idle" && this.isGrounded() && input.pressed.taunt) {
        this.state = "taunt";
        this.pose = "victory";
        this.stateFrame = 0;
        this.vx = 0;
        game.spawnCallout(TAUNT_QUOTES[this.def.id] || "BONK!", this.x, this.y - 300, "#fde047");
        game.emitSound("whoosh");
        return;
      }

      // Jump
      if (input.pressed.up) {
        this.state = "jump";
        this.pose = "jump";
        this.vy = this.stats.jumpVelocity;
        this.vx = input.held.right ? this.stats.walkSpeed * 1.15 : input.held.left ? -this.stats.walkSpeed * 1.15 : 0;
        if (this.def.passive && this.def.passive.id === "slopeMomentum") this.vx *= this.def.passive.params.airDriftMult;
        this.stateFrame = 0;
        game.emitSound("jump");
        game.emitEffect("dust", this.x, this.y - 4, "#cbd5e1", 6);
        this._applyPhysics(game.stage.stageWidth);
        return;
      }

      // Crouch (with subtle 5-frame crouch transition squash anchored to feet)
      if (input.held.down) {
        if (this.state !== "crouch") {
          this.squashFrames = 5;
        }
        this.state = "crouch";
        this.pose = "crouch";
        this.vx = 0;
        this._applyPhysics(game.stage.stageWidth);
        return;
      }

      // 1-Button Gamepad Dash Macro (L3 or Forward/Back + LB/L1)
      if (input.pressed.dashBtn && this.dashFrames === 0) {
        const macroDir = input.held.left ? -1 : input.held.right ? 1 : this.facing;
        const isBackdash = macroDir !== this.facing;
        this.dashFrames = 11;
        this.dashDir = macroDir;
        this.lastTapTimer = 0;
        if (isBackdash) {
          this.invulnFrames = Math.max(this.invulnFrames, 8);
        }
        this.state = "walk";
        this.pose = "walk";
        this.vx = macroDir * this.stats.walkSpeed * (isBackdash ? 2.85 : 2.65);
        this.pushAfterimage(this.pose, 10);
        game.emitSound("whoosh");
        game.emitEffect("dust", this.x - macroDir * 24, this.y - 6, isBackdash ? "#93c5fd" : "#e2e8f0", 9);
        this._applyPhysics(game.stage.stageWidth);
        return;
      }

      // Double-Tap Dash / Backdash Dodge (snappy burst step + brief dodge i-frames on backdash!)
      if (input.pressed.left || input.pressed.right) {
        const tapDir = input.pressed.right ? 1 : -1;
        if (this.lastTapDir === tapDir && this.lastTapTimer > 0 && this.dashFrames === 0) {
          const isBackdash = tapDir !== this.facing;
          this.dashFrames = 11;
          this.dashDir = tapDir;
          this.lastTapTimer = 0;
          if (isBackdash) {
            this.invulnFrames = Math.max(this.invulnFrames, 8); // Genuine dodge i-frames!
          }
          this.state = "walk";
          this.pose = "walk";
          this.vx = tapDir * this.stats.walkSpeed * (isBackdash ? 2.85 : 2.65);
          this.pushAfterimage(this.pose, 10);
          game.emitSound("whoosh");
          game.emitEffect("dust", this.x - tapDir * 24, this.y - 6, isBackdash ? "#93c5fd" : "#e2e8f0", 9);
          this._applyPhysics(game.stage.stageWidth);
          return;
        }
        this.lastTapDir = tapDir;
        this.lastTapTimer = 17; // ~280ms double-tap dash window
      }

      if (this.dashFrames > 0) {
        this.state = "walk";
        this.pose = "walk";
        this.vx = this.dashDir * this.stats.walkSpeed * 2.25;
        this.walkCycle += 0.45;
        this._applyPhysics(game.stage.stageWidth);
        return;
      }

      // Walk
      const spdMult = (game.activeMutator && game.activeMutator.speedMult) ? game.activeMutator.speedMult : 1;
      if (input.held.left && !input.held.right) {
        this.state = "walk";
        this.pose = "walk";
        this.vx = -this.stats.walkSpeed * spdMult;
        this.walkCycle += 0.22;
      } else if (input.held.right && !input.held.left) {
        this.state = "walk";
        this.pose = "walk";
        this.vx = this.stats.walkSpeed * spdMult;
        this.walkCycle += 0.22;
      } else {
        this.state = "idle";
        this.pose = "idle";
        this.vx = 0;
      }

      this._applyPhysics(game.stage.stageWidth);
    }

    // Per-fighter move lookup (Phase 4): base move merged with def.moveOverrides, cached so identity is stable for rollback snapshots.
    getMove(key) {
      const cache = this._mv || (this._mv = {});
      if (cache[key]) return cache[key];
      const base = FG.DATA.MOVES[key];
      const ov = this.def.moveOverrides && this.def.moveOverrides[key];
      if (!base || !ov) {
        cache[key] = base;
        return base;
      }
      const m = Object.assign({}, base, ov);
      if (ov.hitbox) m.hitbox = Object.assign({}, base.hitbox, ov.hitbox);
      m.baseKey = key;
      cache[key] = m;
      return m;
    }

    getCmdMove(key) {
      const cache = this._mv || (this._mv = {});
      if (cache[key]) return cache[key];
      const c = this.def.commandNormals && this.def.commandNormals[key];
      if (!c) return this.getMove(key === "fwdHP" ? "lowPunch" : "lowKick");
      const m = Object.assign({}, FG.DATA.MOVES.highPunch, c, { baseKey: key });
      cache[key] = m;
      return m;
    }

    getBackSpecialMove() {
      const cache = this._mv || (this._mv = {});
      if (cache.backSpecial) return cache.backSpecial;
      const b = this.def.backSpecial;
      const m = Object.assign(
        { type: "mid", chipDamage: 2, hitstun: 22, blockstun: 12, knockback: 10, launchY: 0, meterGain: 8, damage: 0, heavy: (b.damage || 0) >= 12 },
        b,
        { baseKey: "backSpecial" }
      );
      if (!m.damage) delete m.hitbox;
      if (b.effect === "lowDuckStumble") m.lowProfile = b.lowProfileFrames || 14;
      if (b.effect === "armorBrace") m.armorHits = 1;
      cache.backSpecial = m;
      return m;
    }

    // Back+Special per-frame behaviours. Returns true if the move was cancelled into another move.
    _backSpecialFx(m, input, opponent, game) {
      const f = this.stateFrame;
      const W = game.stage.stageWidth;
      const dirToOpp = opponent ? (opponent.x >= this.x ? 1 : -1) : this.facing;
      switch (m.effect) {
        case "armorBrace":
          if (f === 1) this.vx = -this.facing * 5;
          break;
        case "teleportBehind":
        case "sideSwitchRoll": {
          const roll = m.effect === "sideSwitchRoll";
          if (f === 1) this.invulnFrames = Math.max(this.invulnFrames, roll ? m.invulnFrames || 10 : m.vanishInvulnFrames || 6);
          if (roll && f < m.startup + 2) this.vx = this.facing * (m.rollVx || 19);
          if (opponent && f === (roll ? m.startup + 2 : m.startup)) {
            const off = roll ? 70 : m.behindOffset || 88;
            this.x = Math.max(112, Math.min(W - 112, opponent.x + dirToOpp * off));
            this.facing = -dirToOpp;
            this.vx = 0;
            game.emitEffect("teleport", this.x, this.y - 80, roll ? "#fde047" : "#22d3ee");
            game.emitSound("teleport");
          }
          break;
        }
        case "evadeDash":
          if (f === 1) {
            this.vx = this.facing * m.backVx;
            this.invulnFrames = Math.max(this.invulnFrames, m.invulnFrames || 10);
          }
          if (f > m.startup && input && input.pressed.punch) {
            this.startMove(this.getCmdMove("fwdHP"), "attack", game);
            return true;
          }
          break;
        case "miniCounterStance":
          if (f === 1) this.cushionCounterFrames = m.startup + m.active;
          break;
        case "evasiveKick":
          if (f < m.startup) this.vx = this.facing * m.swayBackVx;
          else if (f === m.startup) this.vx = this.facing * m.lungeVx;
          break;
        case "emberCloud":
          if (f < m.startup) this.vx = this.facing * m.stepBackVx;
          else if (f === m.startup) game.emitEffect("block", this.x + this.facing * 40, this.y - 30, "#f97316", 20);
          break;
        case "guardPushShockwave":
          if (f === m.startup) {
            game.projectiles = game.projectiles.filter((p) => !(p.owner && p.owner !== this && Math.abs(p.x - this.x) < 300));
            game.emitEffect("block", this.x + this.facing * 90, this.y - 150, "#facc15", 24);
          }
          break;
        case "frostBackstep":
          if (f <= m.startup + 2) this.vx = this.facing * m.backVx;
          if (f === m.startup) game.emitEffect("block", this.x - this.facing * 20, this.y - 100, "#67e8f9", 18);
          break;
        default:
          break;
      }
      return false;
    }

    startMove(move, stateName, game) {
      this.state = stateName;
      this.currentMove = move;
      this.pose = move.pose || "punch_high";
      this.stateFrame = 0;
      this.moveHasHit = false;
      this.lastMoveBlocked = false;
      this.projectileFired = false;
      if (this.isGrounded() && move.kind !== "rushStrike") {
        this.vx = this.facing * 2.2;
      }
      if (move.armorHits) this.superArmorHits = move.armorHits;
      if (move.advanceVx && this.isGrounded()) this.vx = this.facing * move.advanceVx;
      if (move.hopVy && this.isGrounded()) this.vy = move.hopVy;
      game.emitSound(move.heavy ? "whooshHeavy" : "whoosh");
      if (
        game.emitVoice &&
        (move.heavy || move.knockdown || move.launchY || move.type === "overhead" || move.dashStyle) &&
        game._rand &&
        game._rand() < 0.35
      ) {
        game.emitVoice(this, "attack");
      }
    }

    receiveHit(move, attackerFacing, damageScale, game) {
      if (this.invulnFrames > 0 || this.state === "dead") return { blocked: false, hit: false };
      if (this.state === "knockdown" && this.isGrounded()) return { blocked: false, hit: false };
      if (game && game.phase === "FINISH_HIM" && this.slot === game.finishWinnerSlot) {
        return { blocked: false, hit: false };
      }

      // Bella naturally low-profiles high punches while crouching / walking
      const pas = this.def.passive;
      if (pas && pas.id === "spanielZoomies" && move.type === "high" && !move.projectile && (this.isCrouching() || this.state === "walk")) {
        return { blocked: false, hit: false };
      }

      // Deborah's Cushion Counter (50% Special auto-parry stance!)
      if (this.cushionCounterFrames > 0 && move.type !== "unblockable") {
        this.cushionCounterFrames = 0;
        this.invulnFrames = 14;
        this.parryPoseFrames = 16;
        this.state = "idle";
        this.pose = "parry";
        this.currentMove = null;
        if (game && game.triggerCushionCounter) game.triggerCushionCounter(this);
        return { blocked: true, parried: true, hit: true };
      }

      // Check block (standing block blocks high/mid/overhead; crouch block blocks low/mid)
      const blockDisabled = !!(game && game.activeMutator && game.activeMutator.disableBlock);
      const isBlocking = !blockDisabled && this.state === "block" && move.type !== "unblockable";
      const blockWorks =
        isBlocking &&
        !(move.type === "low" && !this._crouchBlock) &&
        !(move.type === "overhead" && this._crouchBlock);

      if (blockWorks) {
        // JUST PARRY / COUNTER! Tapped Block within ~0.16s of impact -> 0 chip, +18% meter, instant recovery!
        if (this.parryWindow > 0) {
          this.parryWindow = 0;
          this.parryPoseFrames = 15;
          this.state = "idle";
          this.pose = "parry";
          this.stunFrames = 0;
          this.invulnFrames = 10;
          this.vx = 0;
          this.meter = Math.min(100, this.meter + (pas && pas.id === "officeMumReflex" ? pas.params.parryMeterGain : 18));
          if (pas && pas.id === "officeMumReflex") this.parryBonusWindow = 180;
          return { blocked: true, parried: true, hit: true };
        }
        const chip = pas && pas.id === "stockTakeDiscipline" && !move.isSuper ? 0 : (move.chipDamage || 1);
        this.health = Math.max(1, this.health - chip);
        if (chip > 0) this.tookDamageThisRound = true;
        this.state = "blockstun";
        this.pose = "block";
        this.stunFrames = move.blockstun || 10;
        this.vx = attackerFacing * ((move.knockback || 6) * 0.55);
        this.meter = Math.min(100, this.meter + (pas && pas.id === "stockTakeDiscipline" ? pas.params.blockMeterGain : 14)); // Rewarding defense builds meter fast!
        return { blocked: true, parried: false, hit: true };
      }

      // 1-Hit Super Armor during 50% Medium Special startup (50% dmg, white flash + metallic thud, no flinch!)
      if (this.superArmorHits > 0 && move.type !== "unblockable") {
        this.superArmorHits--;
        const defScale = this.stats.defenseScale || 1.0;
        const dmg = Math.max(1, Math.round((move.damage || 8) * (damageScale || 1) * defScale * 0.5));
        const minHp = game.mode === "PRACTICE" && game.phase === "FIGHT" ? 1 : 0;
        this.health = Math.max(minHp, this.health - dmg);
        if (dmg > 0) this.tookDamageThisRound = true;
        this.hitFlash = 9;
        if (game) {
          game.emitSound("panClang");
          game.emitEffect("block", this.x, this.y - 165, "#f8fafc", 16);
          game.spawnCallout("SUPER ARMOR!", this.x, this.y - 275, "#e2e8f0");
        }
        return { blocked: false, hit: true, armored: true, damage: dmg };
      }

      // Clean hit (scaled by attacker's ATK and defender's DEF!)
      const defScale = this.stats.defenseScale || 1.0;
      const dmg = Math.max(1, Math.round((move.damage || 8) * (damageScale || 1) * defScale));
      const minHp = game.mode === "PRACTICE" && game.phase === "FIGHT" ? 1 : 0;
      this.health = Math.max(minHp, this.health - dmg);
      if (dmg > 0) this.tookDamageThisRound = true;
      this.battleWear = Math.min(1, (this.battleWear || 0) + (dmg / Math.max(1, this.maxHealth)) * 1.15);
      this.framesSinceDamaged = 0;
      this.hitFlash = 7;
      this.meter = Math.min(100, this.meter + 8);
      this.currentMove = null;
      this.vx = attackerFacing * (move.knockback || 8);

      if (move.launchY) {
        this.vy = move.launchY;
      }

      if (move.knockdown || !this.isGrounded()) {
        this.state = "knockdown";
        this.pose = "hit";
        this.hasBounced = false;
        this.hasWallBounced = false;
        this.stunFrames = 26;
      } else {
        this.state = "hitstun";
        this.pose = "hit";
        this.stunFrames = move.hitstun || 16;
      }

      return { blocked: false, hit: true, damage: dmg };
    }

    _applyPhysics(stageWidth, game = null) {
      this.x += this.vx;
      this.y += this.vy;

      if (this.y < this.floorY) {
        const gMult = (game && game.activeMutator && game.activeMutator.gravityMult) ? game.activeMutator.gravityMult : 1;
        this.vy += this.stats.gravity * gMult;
      } else {
        this.y = this.floorY;
        this.vy = 0;
      }

      const margin = 112;
      const hitLeftWall = this.x < margin;
      const hitRightWall = this.x > stageWidth - margin;
      if (hitLeftWall) this.x = margin;
      if (hitRightWall) this.x = stageWidth - margin;

      // Corner WALL BOUNCE! High-velocity knockdown slam into the stage edge rebounds inward for juggle follow-ups
      if (
        (hitLeftWall || hitRightWall) &&
        this.state === "knockdown" &&
        !this.hasWallBounced &&
        Math.abs(this.vx) >= 13
      ) {
        this.hasWallBounced = true;
        const wallDir = hitLeftWall ? -1 : 1;
        this.vx = -Math.sign(this.vx) * Math.min(8.5, Math.abs(this.vx) * 0.45);
        this.vy = -10.5;
        this.y = Math.min(this.y, this.floorY - 4);
        if (game) {
          game.shake = Math.max(game.shake, 12);
          game.shakeDirX = wallDir * 7;
          game.emitSound("hitHeavy");
          game.emitOptionalClip("wall_bounce");
          game.emitEffect("dust", this.x, this.y - 90, "#e2e8f0", 16);
          game.emitEffect("starburst", this.x, this.y - 120, "#fde047", 1);
          game.spawnCallout("WALL BOUNCE!", this.x - wallDir * 72, this.y - 220, "#facc15");
          game.maybeTriggerToasty(0.35);
          if (this.slot === 1 && !game.suppressSideEffects && game.callbacks && game.callbacks.onAchievementEvent) {
            game.callbacks.onAchievementEvent("wallBounce", {});
          }
        }
      }
    }
  }

  FG.Fighter = Fighter;
})(window.FightGame);
