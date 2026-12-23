// Mid-Ladder Bonus Stage Engine: "WRECK THE HILTI VAN" (Classic SF2-Style Car Smash!)
// Reuses Fighter, all attacks, hitboxes, projectiles, and Specials on the Bonk & Co. Forecourt.
window.FightGame = window.FightGame || {};

(function (FG) {
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  class BonusEngine {
    constructor(callbacks = {}) {
      this.callbacks = callbacks; // { onSound, onVoice, onEffect, onBanner, onHudUpdate, onBonusEnd }
      this.isBonus = true;
      this.phase = "MENU"; // MENU, INTRO, FIGHT, BONUS_END
      this.phaseTimer = 0;
      this.roundTime = 25;
      this.secondTicker = 0;
      this.paused = false;

      this.stage = FG.DATA.STAGES.find((s) => s.id === "bonk_front") || FG.DATA.STAGES[1] || FG.DATA.STAGES[0];
      this.fighters = [];
      this.projectiles = [];
      this.callouts = [];
      this.floorMarks = [];
      this.jobSpecialFx = [];
      this.lightningBeam = null;
      this.fatalityCinematic = null;
      this.ultimateCutIn = null;
      this.stageMood = null;

      this.hitstop = 0;
      this.shake = 0;
      this.shakeDirX = 0;
      this.darken = 0;
      this.superFlash = 0;
      this.superFlashColor = "#facc15";
      this.slowMoFrames = 0;
      this.slowMoRate = 1.0;
      this.slowMoAcc = 0;
      this.cameraZoom = 1.0;
      this.cameraZoomTarget = 1.0;
      this.cameraX = 640;
      this.zoomFocusX = 640;
      this.zoomFocusY = 440;
      this.frontSlot = 0;
      this.simFrame = 0;
      this.mode = "BONUS";
      this.wins = [0, 0];
      this.roundsToWin = 1;

      this.bonusVan = null;
      this.bonusHoovers = [];
      this.bonusParts = [];
      this.bonusStats = null;
      this._thresholdsCrossed = { 70: false, 40: false, 10: false, 0: false };
      this._hooversSpawned = 0;
      this._casesSpawned = 0;
      this._rearHitsSinceSpill = 0;
      this._endFired = false;
    }

    _rand() {
      return Math.random();
    }

    startBonus(fighterDef, stageDef) {
      this.stage = stageDef || FG.DATA.STAGES.find((s) => s.id === "bonk_front") || FG.DATA.STAGES[1] || FG.DATA.STAGES[0];
      const floorY = this.stage.floorY;
      const p1 = new FG.Fighter(0, fighterDef, 210, floorY, 1);
      p1.meter = 35; // Start with a little juice so players can fire Specials quickly!
      this.fighters = [p1];
      this.projectiles = [];
      this.callouts = [];
      this.floorMarks = [];
      this.jobSpecialFx = [];
      this.lightningBeam = null;
      this.ultimateCutIn = null;
      this.bonusHoovers = [];
      this.bonusParts = [];

      // True-to-life VW Crafter scale: visible van is ~950x415px (towering ~70px above a 345px fighter!),
      // tyres planted at floorY + 2 (right behind the fighter's boots on the exact same tarmac plane!)
      this.bonusVan = {
        x: Math.round(this.stage.stageWidth * 0.5),
        y: floorY + 2,
        w: 1068,
        h: 601,
        bottomPad: 104,
        visW: 950,
        visH: 415,
        leftHp: 140,
        rightHp: 140,
        maxZoneHp: 140,
        totalMaxHp: 280,
        stage: 0,
        shakeX: 0,
        squashY: 0,
        hitFlash: 0,
        hazardsOn: false,
        leftWrecked: false,
        rightWrecked: false,
        promptOtherSide: 0, // -1 = smash left, 1 = smash right, 0 = none
        promptTimer: 0
      };

      this.bonusStats = {
        vanDamagePts: 0,
        zonesWrecked: 0,
        zoneBonusPts: 0,
        hooversSmashed: 0,
        hooversTotal: 4,
        hooverPts: 0,
        perfectBonus: 0,
        timeBonus: 0,
        totalBonus: 0,
        vanTotaled: false,
        vanDamagePct: 0,
        fighterName: fighterDef.name
      };

      this._thresholdsCrossed = { 70: false, 40: false, 10: false, 0: false };
      this._hooversSpawned = 0;
      this._casesSpawned = 0;
      this._rearHitsSinceSpill = 0;
      this._endFired = false;

      this.phase = "INTRO";
      this.phaseTimer = 85;
      this.roundTime = 25;
      this.secondTicker = 0;
      this.paused = false;
      this.hitstop = 0;
      this.shake = 0;
      this.shakeDirX = 0;
      this.darken = 0;
      this.superFlash = 0;
      this.slowMoFrames = 0;
      this.slowMoRate = 1.0;
      this.slowMoAcc = 0;
      this.cameraZoom = 1.0;
      this.cameraZoomTarget = 1.0;
      this.cameraX = 640;
      this.simFrame = 0;

      this.emitBanner("BONUS STAGE!", "WRECK THE HILTI VAN! · 25 SECONDS", 80);
      this.emitSound("gong");
      this.emitHud();
    }

    getVanTotalHp() {
      if (!this.bonusVan) return 0;
      return Math.max(0, this.bonusVan.leftHp + this.bonusVan.rightHp);
    }

    getVanHpPct() {
      if (!this.bonusVan) return 0;
      return Math.max(0, Math.min(1, this.getVanTotalHp() / this.bonusVan.totalMaxHp));
    }

    step(inputManager) {
      if (this.paused || this.phase === "MENU") return;
      this.simFrame++;

      if (this.slowMoFrames > 0) {
        this.slowMoFrames--;
        if (this.slowMoFrames === 0) {
          this.slowMoRate = 1.0;
          this.cameraZoomTarget = 1.0;
        }
      }
      this.cameraZoom += (this.cameraZoomTarget - this.cameraZoom) * 0.12;
      if (this.slowMoFrames > 0 && this.slowMoRate < 1.0) {
        this.slowMoAcc += this.slowMoRate;
        if (this.slowMoAcc < 1.0) return;
        this.slowMoAcc -= 1.0;
      }

      if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.85);
      if (this.shakeDirX) {
        this.shakeDirX *= 0.62;
        if (Math.abs(this.shakeDirX) < 0.2) this.shakeDirX = 0;
      }
      if (this.superFlash > 0) this.superFlash--;
      if (this.ultimateCutIn) {
        this.ultimateCutIn.frames--;
        if (this.ultimateCutIn.frames <= 0) this.ultimateCutIn = null;
      }
      if (this.bonusVan) {
        this.bonusVan.shakeX *= 0.68;
        if (Math.abs(this.bonusVan.shakeX) < 0.2) this.bonusVan.shakeX = 0;
        this.bonusVan.squashY *= 0.72;
        if (Math.abs(this.bonusVan.squashY) < 0.002) this.bonusVan.squashY = 0;
        if (this.bonusVan.hitFlash > 0) this.bonusVan.hitFlash--;
        if (this.bonusVan.promptTimer > 0) {
          this.bonusVan.promptTimer--;
          if (this.bonusVan.promptTimer === 0) this.bonusVan.promptOtherSide = 0;
        }
        // Rising engine-bay smoke below 35% HP
        if (this.bonusVan.stage >= 2 && this.simFrame % (this.bonusVan.stage === 3 ? 6 : 12) === 0) {
          this.emitEffect(
            "dust",
            this.bonusVan.x - 305 + (Math.random() - 0.5) * 45,
            this.bonusVan.y - 230,
            this.bonusVan.stage === 3 ? "#374151" : "#9ca3af",
            4
          );
        }
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].y -= 1.2;
        this.callouts[i].life--;
        if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
      }

      if (this.hitstop > 0) {
        this.hitstop--;
        return;
      }

      const p1 = this.fighters[0];
      if (!p1) return;

      if (this.phase === "INTRO") {
        this.phaseTimer--;
        if (this.phaseTimer === 32) {
          this.emitBanner("SMASH IT!", "WALK IN FRONT OF THE VAN & WRECK BOTH ENDS!", 48);
          this.emitSound("fight");
        }
        if (this.phaseTimer <= 0) {
          this.phase = "FIGHT";
        }
        this.emitHud();
        return;
      }

      if (this.phase === "BONUS_END") {
        this._stepHoovers();
        this._stepParts();
        this.phaseTimer--;
        if (this.phaseTimer <= 0 && !this._endFired) {
          this._endFired = true;
          if (this.callbacks.onBonusEnd) this.callbacks.onBonusEnd(this.bonusStats);
        }
        this.emitHud();
        return;
      }

      // Active FIGHT phase
      this.secondTicker++;
      if (this.secondTicker >= 60) {
        this.secondTicker = 0;
        this.roundTime = Math.max(0, this.roundTime - 1);
        if (this.roundTime === 0) {
          this._finishBonus(false);
          return;
        }
      }

      const in1 = inputManager.sample(0);
      // True Street Fighter II Car-Smash movement: walk freely IN FRONT OF the van from front bumper to rear doors!
      // Face whichever direction the player walks when in front of the van; auto-face the van when outside its ends.
      const inFrontOfVan = Math.abs(p1.x - this.bonusVan.x) <= 460;
      if (inFrontOfVan && p1.canAct() && p1.isGrounded()) {
        if (in1.held.left) p1.facing = -1;
        else if (in1.held.right) p1.facing = 1;
      }
      const vanTarget = inFrontOfVan
        ? null
        : {
            x: this.bonusVan.x,
            y: this.bonusVan.y,
            state: "idle",
            isGrounded: () => true,
            isCrouching: () => false
          };
      p1.update(in1, vanTarget, this);

      // Melee hits against Van (anywhere along its full length!) and loose Hoovers/Cases
      this._resolveBonusMelee(p1);

      // Projectiles against Van and loose Hoovers/Cases
      this._stepProjectiles(p1);

      // Physics for spilled hoovers/cases and detached flying van parts
      this._stepHoovers();
      this._stepParts();

      // Keep camera centered nicely between fighter and van
      const mid = p1.x * 0.35 + this.bonusVan.x * 0.65;
      this.cameraX += (mid - this.cameraX) * 0.12;
      this.emitHud();
    }

    _resolveVanPushbox(f) {
      const van = this.bonusVan;
      if (!van) return;
      const halfW = 195;
      // Allow jumping fighters to clear the van roof smoothly!
      if (f.y < this.stage.floorY - 115) {
        // Optional roof bounce stomp if descending onto the roof while not pressing down
        if (f.vy > 0 && f.y > this.stage.floorY - 220 && Math.abs(f.x - van.x) < halfW - 15) {
          // Give a clean little spring off the van roof so players hop effortlessly across!
          f.vy = Math.min(f.vy, -8.5);
          van.squashY = Math.max(van.squashY, 0.04);
          this.emitSound("metalHit");
          this.emitEffect("dust", f.x, this.stage.floorY - 215, "#e2e8f0", 5);
        }
        return;
      }
      const dx = f.x - van.x;
      if (Math.abs(dx) < halfW + 38) {
        const side = dx < 0 ? -1 : 1;
        f.x = van.x + side * (halfW + 38);
      }
    }

    _resolveBonusMelee(p1) {
      const hb = p1.getActiveHitbox();
      if (!hb) return;
      const move = p1.currentMove;
      let hitAnything = false;

      // 1. Check spilled hoovers & Hilti tool cases FIRST (so players can juggle/punt them cleanly!)
      for (const h of this.bonusHoovers) {
        if (h.dead) continue;
        const hBox = { x: h.x - h.r, y: h.y - h.r * 1.9, w: h.r * 2, h: h.r * 1.9 };
        if (rectsOverlap(hb, hBox)) {
          this._hitHoover(h, p1, move);
          hitAnything = true;
        }
      }

      // 2. Check Hilti Van (Full 920px visible body length: Front/Cab left of center, Rear/Cargo right of center!)
      const van = this.bonusVan;
      if (van && this.getVanTotalHp() > 0) {
        const vanBox = {
          x: van.x - 460,
          y: van.y - 415,
          w: 920,
          h: 415
        };
        if (rectsOverlap(hb, vanBox)) {
          const hitX = (Math.max(hb.x, vanBox.x) + Math.min(hb.x + hb.w, vanBox.x + vanBox.w)) * 0.5;
          const hitY = (Math.max(hb.y, vanBox.y) + Math.min(hb.y + hb.h, vanBox.y + vanBox.h)) * 0.5;
          this._hitVan(p1, move, hitX, hitY);
          hitAnything = true;
        }
      }

      if (hitAnything) {
        p1.moveHasHit = true;
      }
    }

    _hitVan(p1, move, hitX, hitY) {
      const van = this.bonusVan;
      const isHeavy = !!(move.heavy || move.knockdown || move.launchY || move.isSuper || move.dashStyle);
      const baseDmg = (move.damage || 8) * (p1.stats.damageScale || 1.0) * (isHeavy ? 1.45 : 1.0);
      const hitLeftSide = hitX < van.x;

      let actualDmg = baseDmg;
      if (hitLeftSide) {
        if (van.leftHp > 0) {
          van.leftHp = Math.max(0, van.leftHp - actualDmg);
          if (van.leftHp === 0 && !van.leftWrecked) {
            van.leftWrecked = true;
            this.bonusStats.zonesWrecked++;
            this.bonusStats.zoneBonusPts += 3000;
            this.spawnCallout("CAB WRECKED! +3,000", van.x - 210, van.y - 360, "#fde047");
            this.emitSound("alarmChirp");
            this._spawnPart("part_bumper", van.x - 340, van.y - 95, -10.5, -14.5);
          }
        } else {
          // Spillover damage + prompt to smash the other end!
          actualDmg = Math.max(2, baseDmg * 0.35);
          van.rightHp = Math.max(0, van.rightHp - actualDmg);
          if (van.rightHp > 0 && van.promptTimer <= 0) {
            van.promptOtherSide = 1;
            van.promptTimer = 90;
            this.spawnCallout("SMASH THE REAR! →", van.x, van.y - 390, "#38bdf8");
          }
        }
      } else {
        this._rearHitsSinceSpill++;
        if (van.rightHp > 0) {
          van.rightHp = Math.max(0, van.rightHp - actualDmg);
          if (van.rightHp === 0 && !van.rightWrecked) {
            van.rightWrecked = true;
            this.bonusStats.zonesWrecked++;
            this.bonusStats.zoneBonusPts += 3000;
            this.spawnCallout("CARGO DOORS WRECKED! +3,000", van.x + 210, van.y - 360, "#fde047");
            this.emitSound("alarmChirp");
            this._spawnPart("part_door", van.x + 355, van.y - 190, 11.5, -15.5);
            this._spillHoover();
          }
        } else {
          actualDmg = Math.max(2, baseDmg * 0.35);
          van.leftHp = Math.max(0, van.leftHp - actualDmg);
          if (van.leftHp > 0 && van.promptTimer <= 0) {
            van.promptOtherSide = -1;
            van.promptTimer = 90;
            this.spawnCallout("← SMASH THE FRONT!", van.x, van.y - 390, "#38bdf8");
          }
        }
        // Heavy hits to the rear cargo doors can shake loose an extra hoover/case!
        if (isHeavy && this._rearHitsSinceSpill >= 3 && this._hooversSpawned < 4) {
          this._rearHitsSinceSpill = 0;
          this._spillHoover();
        }
      }

      // Boosted 1.5x meter gain + combo tracking + points
      p1.meter = Math.min(100, p1.meter + Math.round((move.meterGain || 8) * 1.5));
      p1.comboCount++;
      p1.comboDamage += Math.round(actualDmg);
      p1.comboTimer = 55;
      this.bonusStats.vanDamagePts += isHeavy ? 350 : 175;

      // Juicy vehicle feedback
      van.hazardsOn = true;
      van.hitFlash = 5;
      van.shakeX = p1.facing * (isHeavy ? 14 : 7);
      van.squashY = isHeavy ? 0.055 : 0.025;
      this.hitstop = isHeavy ? 5 : 2;
      this.shake = isHeavy ? 11 : 5;
      this.shakeDirX = p1.facing * (isHeavy ? 7 : 3);

      // Paint chips, glass shards, sparks & starburst
      this.emitEffect("block", hitX, hitY, "#ef4444", isHeavy ? 18 : 9);
      this.emitEffect("block", hitX, hitY - 12, "#e0f2fe", isHeavy ? 10 : 4);
      if (isHeavy) {
        this.emitEffect("starburst", hitX, hitY, "#fde047", 1);
        this.emitSound("metalHit");
        if (Math.random() < 0.35) this.emitSound("alarmChirp");
      } else {
        this.emitSound("metalHit");
      }

      this._updateVanStageAndThresholds();
    }

    _updateVanStageAndThresholds() {
      const van = this.bonusVan;
      const pct = this.getVanHpPct() * 100;
      const prevStage = van.stage;
      if (pct <= 0) van.stage = 3;
      else if (pct <= 35) van.stage = 2;
      else if (pct <= 70) van.stage = 1;
      else van.stage = 0;

      if (pct <= 70 && !this._thresholdsCrossed[70]) {
        this._thresholdsCrossed[70] = true;
        this._spawnPart("part_mirror", van.x - 210, van.y - 250, -9.5, -14);
        this._spillHoover();
        this.emitSound("alarmChirp");
      }
      if (pct <= 40 && !this._thresholdsCrossed[40]) {
        this._thresholdsCrossed[40] = true;
        this._spawnPart("part_wheel", van.x - 255, van.y - 80, -12, -12);
        this._spillHoover();
        this._spillCase();
        this.emitSound("alarmChirp");
      }
      if (pct <= 10 && !this._thresholdsCrossed[10]) {
        this._thresholdsCrossed[10] = true;
        this._spillHoover();
        this._spillCase();
      }
      if (pct <= 0 && !this._thresholdsCrossed[0]) {
        this._thresholdsCrossed[0] = true;
        if (prevStage < 3) {
          this._spawnPart("part_door", van.x + 355, van.y - 190, 12.5, -16);
          this._spillHoover();
        }
        this._finishBonus(true);
      }
    }

    _spillHoover() {
      if (this._hooversSpawned >= 4) return;
      this._hooversSpawned++;
      const van = this.bonusVan;
      const speedX = 4.5 + Math.random() * 4.5;
      this.bonusHoovers.push({
        kind: "hoover",
        x: van.x + 340,
        y: van.y - 130,
        vx: speedX,
        vy: -8.5 - Math.random() * 3.5,
        rot: 0,
        vrot: 0.14 + Math.random() * 0.1,
        r: 44,
        hp: 35,
        maxHp: 35,
        airJuggles: 0,
        hitFlash: 0,
        dead: false
      });
      this.spawnCallout("HOOVER SPILLED!", van.x + 330, van.y - 220, "#fb923c");
      this.emitSound("bodyFall");
    }

    _spillCase() {
      if (this._casesSpawned >= 2) return;
      this._casesSpawned++;
      const van = this.bonusVan;
      this.bonusHoovers.push({
        kind: "case",
        x: van.x + 335,
        y: van.y - 115,
        vx: 5.5 + Math.random() * 4,
        vy: -9.5 - Math.random() * 3,
        rot: 0,
        vrot: 0.18,
        r: 36,
        hp: 25,
        maxHp: 25,
        airJuggles: 0,
        hitFlash: 0,
        dead: false
      });
    }

    _spawnPart(spriteKey, x, y, vx, vy) {
      this.bonusParts.push({
        spriteKey,
        x,
        y,
        vx,
        vy,
        rot: 0,
        vrot: (vx >= 0 ? 1 : -1) * (0.16 + Math.random() * 0.12),
        life: 160,
        maxLife: 160
      });
    }

    _hitHoover(h, p1, move) {
      const isUppercut = move === FG.DATA.MOVES.uppercut || move.launchY <= -14;
      const isHeavy = !!(move.heavy || move.knockdown || move.launchY || move.isSuper);
      const dmg = Math.max(8, Math.round((move.damage || 10) * (isHeavy ? 1.35 : 1.0)));
      const dir = p1.facing;
      const wasAir = h.y < this.stage.floorY - 12;

      h.hp = Math.max(0, h.hp - dmg);
      h.hitFlash = 6;
      if (wasAir) h.airJuggles++;

      if (isUppercut) {
        h.vx = dir * 8.5;
        h.vy = -19.5;
        h.vrot = dir * 0.34;
      } else if (isHeavy) {
        h.vx = dir * 21;
        h.vy = -11.5;
        h.vrot = dir * 0.38;
      } else {
        h.vx = dir * 13.5;
        h.vy = -7.2;
        h.vrot = dir * 0.24;
      }

      this.hitstop = Math.max(this.hitstop, isHeavy ? 4 : 2);
      this.shake = Math.max(this.shake, isHeavy ? 8 : 4);
      this.emitSound("hooverBeep");
      this.emitSound(isHeavy ? "hitHeavy" : "hit");
      this.emitEffect("dust", h.x, h.y - 36, "#4b5563", 10);
      this.emitEffect("block", h.x, h.y - 36, "#ef4444", 8);

      if (h.hp <= 0) {
        h.dead = true;
        const juggleBonus = h.airJuggles * 500;
        const pts = (h.kind === "case" ? 1500 : 2500) + juggleBonus;
        if (h.kind === "hoover") this.bonusStats.hooversSmashed++;
        this.bonusStats.hooverPts += pts;
        this.emitEffect("starburst", h.x, h.y - 40, "#fde047", 1);
        this.emitEffect("dust", h.x, h.y - 36, "#1f2937", 18);
        this.emitEffect("block", h.x, h.y - 36, "#ef4444", 18);
        this.emitSound("metalHit");
        const label = h.kind === "case" ? `TOOL CASE SMASHED! +${pts.toLocaleString()}` : `HOOVER SMASHED! +${pts.toLocaleString()}`;
        this.spawnCallout(label, h.x, h.y - 105, "#4ade80");
      }
    }

    _stepHoovers() {
      const floorY = this.stage.floorY;
      const minX = 112;
      const maxX = this.stage.stageWidth - 112;
      for (const h of this.bonusHoovers) {
        if (h.dead) continue;
        if (h.hitFlash > 0) h.hitFlash--;
        h.x += h.vx;
        h.y += h.vy;
        if (h.y < floorY) {
          h.vy += 0.78;
          h.rot += h.vrot;
        } else {
          h.y = floorY;
          if (Math.abs(h.vy) > 4.2) {
            h.vy = -h.vy * 0.48;
            h.vx *= 0.84;
            h.vrot *= 0.78;
            this.emitEffect("dust", h.x, floorY - 4, "#9ca3af", 5);
          } else {
            h.vy = 0;
            h.vx *= 0.88;
            h.vrot *= 0.82;
            h.rot *= 0.85;
            if (Math.abs(h.vx) < 0.25) { h.vx = 0; h.vrot = 0; }
            h.airJuggles = 0;
          }
        }
        // Corner Wall Bounce for punted hoovers!
        if (h.x < minX || h.x > maxX) {
          h.x = h.x < minX ? minX : maxX;
          if (Math.abs(h.vx) >= 11) {
            h.vx = -h.vx * 0.55;
            h.vy = Math.min(h.vy, -8.5);
            h.vrot = -h.vrot * 0.9;
            h.hp = Math.max(0, h.hp - 12);
            this.shake = Math.max(this.shake, 7);
            this.emitSound("hooverBeep");
            this.emitEffect("dust", h.x, h.y - 36, "#374151", 12);
            this.emitEffect("starburst", h.x, h.y - 40, "#fde047", 1);
            this.spawnCallout("WALL BOUNCE!", h.x + (h.x <= minX ? 60 : -60), h.y - 95, "#facc15");
            if (h.hp <= 0) {
              h.dead = true;
              const pts = (h.kind === "case" ? 1500 : 2500) + h.airJuggles * 500;
              if (h.kind === "hoover") this.bonusStats.hooversSmashed++;
              this.bonusStats.hooverPts += pts;
              this.spawnCallout(`WALL SMASH! +${pts.toLocaleString()}`, h.x + (h.x <= minX ? 70 : -70), h.y - 130, "#4ade80");
            }
          } else {
            h.vx = -h.vx * 0.4;
          }
        }
      }
    }

    _stepParts() {
      const floorY = this.stage.floorY;
      for (let i = this.bonusParts.length - 1; i >= 0; i--) {
        const pt = this.bonusParts[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.rot += pt.vrot;
        pt.life--;
        if (pt.y < floorY - 12) {
          pt.vy += 0.68;
        } else {
          pt.y = floorY - 12;
          if (Math.abs(pt.vy) > 3.5) {
            pt.vy = -pt.vy * 0.45;
            pt.vx *= 0.8;
          } else {
            pt.vy = 0;
            pt.vx *= 0.88;
            pt.vrot *= 0.85;
          }
        }
        if (pt.life <= 0) this.bonusParts.splice(i, 1);
      }
    }

    // Support Fighter Specials / Projectiles during the Bonus Stage!
    triggerSuperFlash(owner, superMove) {
      this.superFlash = 20;
      this.superFlashColor = superMove.ultimateColor || "#facc15";
      this.ultimateCutIn = {
        fighter: owner,
        name: superMove.ultimateForm || superMove.name,
        color: this.superFlashColor,
        frames: 34,
        maxFrames: 34
      };
      this.emitSound("superFlash");
    }

    spawnProjectile(owner, cfg) {
      const kind = cfg.kind || "default";
      if (
        kind === "stoveRopeWhip" || kind === "cadWireframeLock" || kind === "ringLightFlash" ||
        kind === "bgeEruption" || kind === "rulerSnap" || kind === "barcodeBeam" ||
        kind === "overdueStamp" || kind === "zoomieCrossUp" || kind === "cushionCounter"
      ) {
        // Direct bonus-stage burst damage to van & nearby hoovers!
        const van = this.bonusVan;
        if (van && Math.abs(owner.x - van.x) < 460) {
          this._hitVan(owner, { damage: 24, heavy: true, meterGain: 0 }, van.x + (owner.x < van.x ? -120 : 120), van.y - 140);
        }
        for (const h of this.bonusHoovers) {
          if (!h.dead && Math.abs(h.x - owner.x) < 380) {
            this._hitHoover(h, owner, { damage: 22, heavy: true, launchY: -12 });
          }
        }
        this.emitSound("hitHeavy");
        return;
      }
      this.projectiles.push({
        owner,
        facing: owner.facing,
        x: owner.x + owner.facing * (cfg.offsetX || 120),
        y: owner.y + (cfg.offsetY || -170),
        vx: owner.facing * (cfg.speed || 17),
        radius: cfg.radius || 24,
        age: 0,
        cfg: { ...cfg, heavy: true }
      });
      this.emitSound("projectile");
    }

    spawnNailBurst(owner, cfg, count = 3) {
      for (let i = 0; i < count; i++) {
        this.projectiles.push({
          owner,
          facing: owner.facing,
          x: owner.x + owner.facing * (120 + i * 28),
          y: owner.y - 165 + (i - 1) * 14,
          vx: owner.facing * 22,
          radius: 14,
          age: 0,
          cfg: { ...cfg, damage: 10, heavy: true }
        });
      }
      this.emitSound("nailgun");
    }

    spawnThemedVolley(owner, cfg, baseKind, count = 3) {
      for (let i = 0; i < count; i++) {
        this.projectiles.push({
          owner,
          facing: owner.facing,
          x: owner.x + owner.facing * (110 + i * 42),
          y: owner.y - 160 - i * 16,
          vx: owner.facing * 18,
          radius: 26,
          age: 0,
          cfg: { ...cfg, kind: baseKind, damage: 14, heavy: true }
        });
      }
      this.emitSound("projectile");
    }

    spawnPackAttack(owner, cfg) {
      this.spawnThemedVolley(owner, cfg, "dogAssist", 2);
    }

    spawnForceLightning(owner, cfg) {
      const van = this.bonusVan;
      if (van) {
        this._hitVan(owner, { damage: 34, heavy: true, isSuper: true, meterGain: 0 }, van.x, van.y - 150);
      }
      for (const h of this.bonusHoovers) {
        if (!h.dead) this._hitHoover(h, owner, { damage: 35, heavy: true, launchY: -15 });
      }
      this.emitSound("forceLightning");
    }

    _stepProjectiles(p1) {
      const van = this.bonusVan;
      const vanBox = van ? { x: van.x - 460, y: van.y - 415, w: 920, h: 415 } : null;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += pr.vx;
        pr.age++;
        let consumed = false;
        const pBox = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };

        for (const h of this.bonusHoovers) {
          if (!h.dead && rectsOverlap(pBox, { x: h.x - h.r, y: h.y - h.r * 1.9, w: h.r * 2, h: h.r * 1.9 })) {
            this._hitHoover(h, p1, pr.cfg || { damage: 14, heavy: true });
            consumed = true;
            break;
          }
        }
        if (!consumed && vanBox && this.getVanTotalHp() > 0 && rectsOverlap(pBox, vanBox)) {
          this._hitVan(p1, pr.cfg || { damage: 14, heavy: true }, pr.x, pr.y);
          consumed = true;
        }
        if (consumed || pr.x < -120 || pr.x > this.stage.stageWidth + 120 || pr.age > 140) {
          this.projectiles.splice(i, 1);
        }
      }
    }

    _finishBonus(totaled) {
      this.phase = "BONUS_END";
      this.phaseTimer = totaled ? 105 : 70;
      const pctDamaged = Math.round((1 - this.getVanHpPct()) * 100);
      this.bonusStats.vanTotaled = totaled;
      this.bonusStats.vanDamagePct = pctDamaged;
      this.bonusStats.perfectBonus = totaled ? 20000 : 0;
      this.bonusStats.timeBonus = totaled ? this.roundTime * 500 : 0;
      this.bonusStats.totalBonus =
        this.bonusStats.vanDamagePts +
        this.bonusStats.zoneBonusPts +
        this.bonusStats.hooverPts +
        this.bonusStats.perfectBonus +
        this.bonusStats.timeBonus;

      if (totaled) {
        this.slowMoFrames = 32;
        this.slowMoRate = 0.32;
        this.shake = 20;
        this.emitEffect("fatalityBurst", this.bonusVan.x, this.bonusVan.y - 140, "#ef4444");
        this.emitEffect("starburst", this.bonusVan.x, this.bonusVan.y - 160, "#fde047", 1);
        this.emitSound("fatalityHit");
        this.emitSound("alarmChirp");
        this.emitBanner("VAN TOTALED!", `+${this.bonusStats.totalBonus.toLocaleString()} BONUS PTS!`, 110);
      } else {
        this.emitSound("gong");
        this.emitBanner("TIME'S UP!", `VAN ${pctDamaged}% WRECKED · +${this.bonusStats.totalBonus.toLocaleString()} PTS`, 85);
      }
      this.emitHud();
    }

    spawnCallout(text, x, y, color = "#fde047") {
      this.callouts.push({ text, x, y, color, life: 48, maxLife: 48 });
    }
    addFloorMark() {}
    emitSound(name) { if (this.callbacks.onSound) this.callbacks.onSound(name); }
    emitVoice(fighter, kind) { if (this.callbacks.onVoice) this.callbacks.onVoice(fighter, kind); }
    emitEffect(type, x, y, color, count) { if (this.callbacks.onEffect) this.callbacks.onEffect(type, x, y, color, count); }
    emitBanner(title, subtitle, duration) { if (this.callbacks.onBanner) this.callbacks.onBanner(title, subtitle, duration); }
    emitHud() { if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate(this); }
  }

  FG.BonusEngine = BonusEngine;
})(window.FightGame);
