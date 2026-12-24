// Core Fighting Game Simulation Engine (pure logic, Godot-portable).
window.FightGame = window.FightGame || {};

(function (FG) {
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  class FightEngine {
    constructor(callbacks = {}) {
      this.callbacks = callbacks; // { onSound, onEffect, onBanner, onHudUpdate, onMatchEnd, onToasty }
      this.phase = "MENU"; // MENU, INTRO, FIGHT, FINISH_HIM, FATALITY, ROUND_END, MATCH_END
      this.phaseTimer = 0;

      this.round = 1;
      this.wins = [0, 0];
      this.roundsToWin = 2;
      this.roundTime = 99;
      this.secondTicker = 0;

      this.mode = "1P"; // "1P", "2P", or "PRACTICE"
      this.practiceDummy = "stand";
      this.lastHitDamage = 0;
      this.ai = new FG.AIController("medium");

      this.stage = FG.DATA.STAGES[0];
      this.fighters = [];
      this.projectiles = [];
      this.callouts = [];
      this.floorMarks = [];
      this.dogToggle = 0;
      this.fatalityCinematic = null;
      this.lightningBeam = null;

      this.hitstop = 0;
      this.shake = 0;
      this.shakeDirX = 0;
      this.lastToastyFrame = -9999;
      this.darken = 0;
      this.superFlash = 0;
      this.superFlashColor = "#facc15";
      this.ultimateCutIn = null;
      this.slowMoFrames = 0;
      this.slowMoRate = 1.0;
      this.slowMoAcc = 0;
      this.cameraZoom = 1.0;
      this.cameraZoomTarget = 1.0;
      this.finishLockFrames = 0;
      this.cameraX = 640;
      this.frontSlot = 0;
      this.winnerSlot = -1;
      this.paused = false;
      this.diffMultiplier = 1.0;
      this.matchStats = [
        { hits: 0, blocks: 0, maxCombo: 0, score: 0 },
        { hits: 0, blocks: 0, maxCombo: 0, score: 0 }
      ];
      this.stageMood = null;
      this.introBanter = null;
      this.zoomFocusX = 640;
      this.zoomFocusY = 440;
      this.difficulty = "medium";
      this.activeThrow = null;
      this.jobSpecialFx = [];
      this.simFrame = 0;
      this.rngState = 0x9e3779b9;
      this.scheduledEvents = [];
      this.suppressSideEffects = false;
    }

    _rand() {
      // Deterministic xorshift32 PRNG for 100% rollback-safe simulation
      let x = this.rngState | 0;
      if (x === 0) x = 0x9e3779b9;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      this.rngState = x >>> 0;
      return (this.rngState & 0xfffffff) / 0x10000000;
    }

    _scheduleEvent(delayFrames, payload) {
      this.scheduledEvents.push({
        dueFrame: this.simFrame + Math.max(0, Math.round(delayFrames)),
        round: this.round,
        ...payload
      });
    }

    _processScheduledEvents() {
      if (!this.scheduledEvents.length) return;
      for (let i = this.scheduledEvents.length - 1; i >= 0; i--) {
        const ev = this.scheduledEvents[i];
        if (ev.round !== this.round) {
          this.scheduledEvents.splice(i, 1);
          continue;
        }
        if (this.simFrame < ev.dueFrame) continue;
        this.scheduledEvents.splice(i, 1);
        if (this.phase !== "FIGHT") continue;

        if (ev.type === "barkSound") {
          this.emitSound("bark");
        } else if (ev.type === "forceLightningHit") {
          const owner = this.fighters[ev.ownerSlot];
          const target = this.fighters[ev.targetSlot];
          if (!owner || !target) continue;
          const isFinal = ev.idx === 2;
          const dmg = ev.beamKind === "stockTakeLaser" ? 8 + ev.idx * 3 : isFinal ? 12 : 9;
          const res = target.receiveHit(
            { ...ev.cfg, damage: dmg, launchY: isFinal ? -14 : 0, knockdown: isFinal, knockback: isFinal ? 16 : 4 },
            owner.facing,
            owner.stats.damageScale,
            this
          );
          if (res.hit) {
            if (res.blocked) {
              this.matchStats[target.slot].blocks++;
              this.matchStats[target.slot].score += 350;
              target.meter = Math.min(100, target.meter + 12);
              this.emitEffect("block", target.x, target.y - 180, ev.cfg.color || "#60a5fa", 14);
              this.emitSound("block");
              if (ev.idx === 0) this.spawnCallout("GUARD BONUS!", target.x, target.y - 285, "#67e8f9");
            } else {
              owner.comboCount++;
              owner.comboDamage += res.damage || 0;
              owner.comboTimer = 60;
              this.matchStats[owner.slot].hits++;
              this.matchStats[owner.slot].maxCombo = Math.max(this.matchStats[owner.slot].maxCombo, owner.comboCount);
              this.lastHitDamage = res.damage || 0;
              this.shake = isFinal ? 14 : 7;
              this.emitEffect("block", target.x, target.y - 180, ev.cfg.color || "#93c5fd", 18);
              this.emitSound(ev.beamKind === "cloudSyncDrain" ? "cashRegister" : "hit");
              if (ev.beamKind === "cloudSyncDrain") {
                owner.health = Math.min(owner.maxHealth, owner.health + 4);
                target.meter = Math.max(0, target.meter - 6);
                this.emitEffect("block", owner.x, owner.y - 180, "#10b981", 10);
              }
            }
          }
        } else if (ev.type === "themedVolleyShot") {
          const owner = this.fighters[ev.ownerSlot];
          if (!owner) continue;
          const isFinal = ev.i === ev.count - 1;
          this.projectiles.push({
            owner,
            kind: ev.baseKind,
            isSuper: true,
            facing: owner.facing,
            x: owner.x + owner.facing * (ev.cfg.offsetX || 130),
            y: owner.y + (ev.cfg.offsetY || -185) + (ev.i % 2 === 0 ? -22 : 24),
            vx: owner.facing * (ev.cfg.speed || 16),
            radius: ev.cfg.radius || 24,
            age: ev.i * 5,
            variant: ev.i,
            cfg: { ...ev.cfg, launchY: isFinal ? -13 : 0, knockdown: isFinal, knockback: isFinal ? 16 : ev.cfg.knockback }
          });
          this.emitSound(
            ev.baseKind === "football" || ev.baseKind === "celticBall"
              ? "kickBall"
              : ev.baseKind === "pan"
                ? "panClang"
                : "whooshHeavy"
          );
        } else if (ev.type === "cadLockSnap") {
          const owner = this.fighters[ev.ownerSlot];
          const target = this.fighters[ev.targetSlot];
          if (!owner || !target) continue;
          if (Math.abs(target.x - ev.tx) < 115) {
            const res = target.receiveHit({ ...ev.cfg, damage: 14, knockback: 7, hitstun: 24, type: "mid" }, ev.dir, owner.stats.damageScale, this);
            if (res.hit && !res.blocked) {
              this.emitSound("forceLightning");
              this.emitEffect("block", target.x, target.y - 170, "#38bdf8", 22);
              this.spawnCallout("CAD LOCKED!", target.x, target.y - 295, "#38bdf8");
              this.matchStats[owner.slot].hits++;
            } else if (res.blocked) this.emitSound("block");
          }
        } else if (ev.type === "bgeEruptHit") {
          const owner = this.fighters[ev.ownerSlot];
          const target = this.fighters[ev.targetSlot];
          if (!owner || !target) continue;
          if (Math.abs(target.x - ev.tx) < 110 && target.y >= this.stage.floorY - 60) {
            const res = target.receiveHit({ ...ev.cfg, damage: 15, knockback: 9, launchY: -12, knockdown: true, type: "low" }, ev.dir, owner.stats.damageScale, this);
            if (res.hit && !res.blocked) {
              this.emitSound("hitHeavy");
              this.emitVoice(target, "heavy");
              this.emitEffect("blood", target.x, target.y - 120, "#f97316", 18);
              this.addFloorMark(ev.tx, "#1c1917", 36);
              this.spawnCallout("COAL ERUPTION!", ev.tx, this.stage.floorY - 300, "#4ade80");
              this.matchStats[owner.slot].hits++;
            } else if (res.blocked) this.emitSound("block");
          }
        } else if (ev.type === "nailShot") {
          const owner = this.fighters[ev.ownerSlot];
          if (!owner) continue;
          const spreadY = ev.isSuper ? ((ev.i % 3) - 1) * 34 : ((ev.i % 2) * 24 - 12);
          const isFinal = ev.isSuper && ev.i === ev.count - 1;
          this.projectiles.push({
            owner,
            kind: "nail",
            isSuper: ev.isSuper,
            facing: owner.facing,
            x: owner.x + owner.facing * (ev.cfg.offsetX || 145),
            y: owner.y + (ev.cfg.offsetY || -214) + spreadY,
            vx: owner.facing * (ev.cfg.speed || 22),
            radius: ev.cfg.radius || 12,
            age: 0,
            cfg: { ...ev.cfg, launchY: isFinal ? -13 : 0, knockdown: isFinal, knockback: isFinal ? 16 : ev.cfg.knockback }
          });
          this.emitSound("nailgun");
          this.emitEffect("block", owner.x + owner.facing * 140, owner.y - 214 + spreadY, ev.isSuper ? "#fde047" : "#93c5fd", 4);
        }
      }
    }

    saveSnapshot() {
      return {
        simFrame: this.simFrame,
        rngState: this.rngState,
        phase: this.phase,
        phaseTimer: this.phaseTimer,
        round: this.round,
        wins: [this.wins[0], this.wins[1]],
        roundTime: this.roundTime,
        secondTicker: this.secondTicker,
        lastHitDamage: this.lastHitDamage,
        dogToggle: this.dogToggle,
        hitstop: this.hitstop,
        shake: this.shake,
        shakeDirX: this.shakeDirX,
        lastToastyFrame: this.lastToastyFrame,
        darken: this.darken,
        superFlash: this.superFlash,
        superFlashColor: this.superFlashColor,
        ultimateCutIn: this.ultimateCutIn ? { ...this.ultimateCutIn } : null,
        slowMoFrames: this.slowMoFrames,
        slowMoRate: this.slowMoRate,
        slowMoAcc: this.slowMoAcc,
        cameraZoom: this.cameraZoom,
        cameraZoomTarget: this.cameraZoomTarget,
        finishLockFrames: this.finishLockFrames,
        finishWinnerSlot: this.finishWinnerSlot,
        finishLoserSlot: this.finishLoserSlot,
        roundEndElapsed: this.roundEndElapsed || 0,
        cameraX: this.cameraX,
        zoomFocusX: this.zoomFocusX,
        zoomFocusY: this.zoomFocusY,
        frontSlot: this.frontSlot,
        winnerSlot: this.winnerSlot,
        matchStats: [{ ...this.matchStats[0] }, { ...this.matchStats[1] }],
        fighters: this.fighters.map((f) => f.saveState()),
        projectiles: this.projectiles.map((p) => ({
          ...p,
          ownerSlot: p.owner ? p.owner.slot : 0,
          owner: null,
          cfg: p.cfg ? { ...p.cfg } : null
        })),
        callouts: this.callouts.map((c) => ({ ...c })),
        scheduledEvents: this.scheduledEvents.map((e) => ({ ...e })),
        lightningBeam: this.lightningBeam
          ? {
              ...this.lightningBeam,
              ownerSlot: this.lightningBeam.owner ? this.lightningBeam.owner.slot : 0,
              targetSlot: this.lightningBeam.target ? this.lightningBeam.target.slot : 1,
              owner: null,
              target: null
            }
          : null,
        activeThrow: this.activeThrow
          ? {
              ...this.activeThrow,
              attackerSlot: this.activeThrow.attacker.slot,
              defenderSlot: this.activeThrow.defender.slot,
              attacker: null,
              defender: null
            }
          : null,
        jobSpecialFx: this.jobSpecialFx.map((fx) => ({
          ...fx,
          ownerSlot: fx.owner ? fx.owner.slot : null,
          targetSlot: fx.target ? fx.target.slot : null,
          owner: null,
          target: null
        })),
        fatalityCinematic: this.fatalityCinematic
          ? {
              ...this.fatalityCinematic,
              attackerSlot: this.fatalityCinematic.attacker ? this.fatalityCinematic.attacker.slot : 0,
              victimSlot: this.fatalityCinematic.victim ? this.fatalityCinematic.victim.slot : 1,
              attacker: null,
              victim: null,
              debris: this.fatalityCinematic.debris ? this.fatalityCinematic.debris.map((d) => ({ ...d })) : undefined
            }
          : null
      };
    }

    loadSnapshot(s) {
      this.simFrame = s.simFrame;
      this.rngState = s.rngState;
      this.phase = s.phase;
      this.phaseTimer = s.phaseTimer;
      this.round = s.round;
      this.wins = [s.wins[0], s.wins[1]];
      this.roundTime = s.roundTime;
      this.secondTicker = s.secondTicker;
      this.lastHitDamage = s.lastHitDamage;
      this.dogToggle = s.dogToggle;
      this.hitstop = s.hitstop;
      this.shake = s.shake;
      this.shakeDirX = s.shakeDirX || 0;
      this.lastToastyFrame = s.lastToastyFrame ?? -9999;
      this.darken = s.darken;
      this.superFlash = s.superFlash;
      this.superFlashColor = s.superFlashColor;
      this.ultimateCutIn = s.ultimateCutIn ? { ...s.ultimateCutIn } : null;
      this.slowMoFrames = s.slowMoFrames;
      this.slowMoRate = s.slowMoRate;
      this.slowMoAcc = s.slowMoAcc;
      this.cameraZoom = s.cameraZoom;
      this.cameraZoomTarget = s.cameraZoomTarget;
      this.finishLockFrames = s.finishLockFrames;
      this.finishWinnerSlot = s.finishWinnerSlot;
      this.finishLoserSlot = s.finishLoserSlot;
      this.roundEndElapsed = s.roundEndElapsed || 0;
      this.cameraX = s.cameraX;
      this.zoomFocusX = s.zoomFocusX;
      this.zoomFocusY = s.zoomFocusY;
      this.frontSlot = s.frontSlot;
      this.winnerSlot = s.winnerSlot;
      this.matchStats = [{ ...s.matchStats[0] }, { ...s.matchStats[1] }];
      for (let i = 0; i < this.fighters.length; i++) {
        this.fighters[i].loadState(s.fighters[i]);
      }
      this.projectiles = s.projectiles.map((p) => ({
        ...p,
        owner: this.fighters[p.ownerSlot],
        cfg: p.cfg ? { ...p.cfg } : null
      }));
      this.callouts = s.callouts.map((c) => ({ ...c }));
      this.scheduledEvents = s.scheduledEvents.map((e) => ({ ...e }));
      this.lightningBeam = s.lightningBeam
        ? {
            ...s.lightningBeam,
            owner: this.fighters[s.lightningBeam.ownerSlot],
            target: this.fighters[s.lightningBeam.targetSlot]
          }
        : null;
      this.activeThrow = s.activeThrow
        ? {
            ...s.activeThrow,
            attacker: this.fighters[s.activeThrow.attackerSlot],
            defender: this.fighters[s.activeThrow.defenderSlot]
          }
        : null;
      this.jobSpecialFx = s.jobSpecialFx.map((fx) => ({
        ...fx,
        owner: fx.ownerSlot !== null ? this.fighters[fx.ownerSlot] : undefined,
        target: fx.targetSlot !== null ? this.fighters[fx.targetSlot] : undefined
      }));
      this.fatalityCinematic = s.fatalityCinematic
        ? {
            ...s.fatalityCinematic,
            attacker: this.fighters[s.fatalityCinematic.attackerSlot],
            victim: this.fighters[s.fatalityCinematic.victimSlot],
            debris: s.fatalityCinematic.debris ? s.fatalityCinematic.debris.map((d) => ({ ...d })) : undefined
          }
        : null;
    }

    computeChecksum() {
      const [p1, p2] = this.fighters;
      if (!p1 || !p2) return 0;
      let h = (this.simFrame * 2654435761) >>> 0;
      const vals = [
        this.round, this.roundTime, this.rngState & 0xffff,
        Math.round(p1.x * 10), Math.round(p1.y * 10), Math.round(p1.health * 10), Math.round(p1.meter * 10), p1.stateFrame,
        Math.round(p2.x * 10), Math.round(p2.y * 10), Math.round(p2.health * 10), Math.round(p2.meter * 10), p2.stateFrame
      ];
      for (const v of vals) {
        h = ((h ^ (v | 0)) * 16777619) >>> 0;
      }
      return h >>> 0;
    }

    triggerDramaticSlowMo(frames, rate = 0.28, zoom = 1.14, focusX = 640, focusY = 440) {
      this.slowMoFrames = Math.max(this.slowMoFrames, frames);
      this.slowMoRate = Math.min(this.slowMoRate, rate);
      this.cameraZoomTarget = Math.max(this.cameraZoomTarget, zoom);
      this.zoomFocusX = focusX;
      this.zoomFocusY = focusY;
    }

    startMatch(p1Def, p2Def, stageDef, options = {}) {
      this.p1Def = p1Def;
      this.p2Def = p2Def;
      this.stage = stageDef;
      this.rngState = (options.seed >>> 0) || 0x9e3779b9;
      this.simFrame = 0;
      this.scheduledEvents = [];
      const moods = stageDef.moods || [];
      this.stageMood =
        options.stageMood ||
        (moods.length ? moods[Math.floor(this._rand() * moods.length)] : null);
      this.introBanter = FG.getIntroBanter ? FG.getIntroBanter(p1Def.id, p2Def.id) : null;
      this.mode = options.mode || "1P";
      this.roundsToWin = options.roundsToWin || 2;
      this.activeMutator = options.mutator || null;
      this._carryHealthPct = typeof options.carryHealthPct === "number" ? options.carryHealthPct : null;
      this._carryMeter = typeof options.carryMeter === "number" ? options.carryMeter : null;
      this.difficulty = options.difficulty || "medium";
      this.ai.setDifficulty(this.difficulty);

      this.round = 1;
      this.wins = [0, 0];
      this.winnerSlot = -1;
      this.paused = false;
      this.floorMarks = [];
      const diffTable = { novice: 0.8, easy: 1.0, medium: 1.4, tough: 1.7, hard: 2.0, boss: 2.5 };
      this.diffMultiplier = diffTable[this.ai.difficulty] || 1.4;
      this.matchStats = [
        { hits: 0, blocks: 0, maxCombo: 0, score: 0 },
        { hits: 0, blocks: 0, maxCombo: 0, score: 0 }
      ];

      this.fighters = [
        new FG.Fighter(0, p1Def, 370, stageDef.floorY, 1),
        new FG.Fighter(1, p2Def, 910, stageDef.floorY, -1)
      ];

      if (FG.Diag) {
        FG.Diag.log("MATCH", `START mode=${this.mode} diff=${this.difficulty} P1=${p1Def.name} vs P2=${p2Def.name} stage=${stageDef.id}`);
      }
      this._startRound();
    }

    _startRound() {
      this.projectiles = [];
      this.callouts = [];
      this.fatalityCinematic = null;
      this.lightningBeam = null;
      this.activeThrow = null;
      this.jobSpecialFx = [];
      this.scheduledEvents = [];
      this.hitstop = 0;
      this.shake = 0;
      this.shakeDirX = 0;
      this.lastToastyFrame = -9999;
      this.darken = 0;
      this.superFlash = 0;
      this.superFlashColor = "#facc15";
      this.ultimateCutIn = null;
      this.slowMoFrames = 0;
      this.slowMoRate = 1.0;
      this.slowMoAcc = 0;
      this.cameraZoom = 1.0;
      this.cameraZoomTarget = 1.0;
      this.finishLockFrames = 0;
      this.finishWinnerSlot = null;
      this.finishLoserSlot = null;
      this.roundTime = 99;
      this.secondTicker = 0;

      const keepMeter = this.round > 1 && this.mode !== "PRACTICE";
      const carryWear = this.round > 1 && this.mode !== "PRACTICE";
      const walkIn = this.round === 1 && this.mode !== "PRACTICE";
      this.fighters[0].reset(walkIn ? 140 : 370, 1, keepMeter, carryWear);
      this.fighters[1].reset(walkIn ? 1140 : 910, -1, keepMeter, carryWear);
      if (this.round === 1 && this._carryHealthPct !== null) {
        const p1 = this.fighters[0];
        p1.health = Math.max(1, Math.min(p1.maxHealth, Math.round(p1.maxHealth * this._carryHealthPct)));
        if (this._carryMeter !== null) p1.meter = Math.max(0, Math.min(100, this._carryMeter));
      }

      if (this.mode === "PRACTICE") {
        this.fighters[0].meter = 100;
        this.fighters[1].meter = 100;
        this.phase = "FIGHT";
        this.phaseTimer = 0;
        this.emitBanner("PRACTICE MODE", "UNLIMITED HEALTH & METER", 75);
        this.emitSound("practiceMode");
        this.emitHud();
        return;
      }

      const isFinalRound = this.wins[0] === this.roundsToWin - 1 && this.wins[1] === this.roundsToWin - 1;
      this.phase = "INTRO";
      this.phaseTimer = 155; // ~2.58s so 1.5s "Round One!" finishes cleanly before "FIGHT!"
      if (FG.Diag) {
        FG.Diag.log("ROUND", `START round=${this.round} final=${isFinalRound} wins=[${this.wins.join(",")}]`);
      }
      this.emitBanner(isFinalRound ? "FINAL ROUND" : `ROUND ${this.round}`, "GET READY", 95);
      this.emitSound("gong");
      this.emitSound(isFinalRound ? "finalRound" : this.round === 1 ? "round1" : "round2");
      this.emitHud();
    }

    step(inputManager) {
      if (this.paused || this.phase === "MENU") return;
      const [p1, p2] = this.fighters;
      let in1 = null;
      let in2 = null;
      if (this.phase === "FIGHT" || this.phase === "FINISH_HIM") {
        in1 = inputManager.sample(0);
        in2 =
          this.mode === "2P"
            ? inputManager.sample(1)
            : this.mode === "PRACTICE"
              ? this.ai.thinkPractice(p2, p1, this, this.practiceDummy)
              : this.ai.think(p2, p1, this);
        if (FG.Diag) {
          FG.Diag.logInput(0, inputManager.activeScheme || "kb", in1);
          FG.Diag.logInput(1, this.mode === "2P" ? "p2" : "ai", in2);
        }
      }
      this.stepWithInputs(in1, in2);
    }

    stepWithInputs(in1, in2) {
      if (this.paused || this.phase === "MENU") return;
      this.simFrame++;
      if (FG.Diag && !this.suppressSideEffects) FG.Diag.tickFrame();

      // Smooth camera zoom easing & dramatic slow-motion time dilation
      if (this.slowMoFrames > 0) {
        this.slowMoFrames--;
        if (this.slowMoFrames === 0) {
          this.slowMoRate = 1.0;
          this.cameraZoomTarget = 1.0;
        }
      } else if (this.phase === "FIGHT" && this.fighters.length === 2) {
        // Subtle AAA dynamic fight camera: gently tightens when nose-to-nose, widens at long range
        const dist = Math.abs(this.fighters[0].x - this.fighters[1].x);
        const proximity = Math.max(0, Math.min(1, 1 - (dist - 210) / 520));
        this.cameraZoomTarget = 1.0 + proximity * 0.062;
        const midX = (this.fighters[0].x + this.fighters[1].x) * 0.5;
        const midY = Math.min(this.fighters[0].y, this.fighters[1].y) - 185;
        this.zoomFocusX += (midX - this.zoomFocusX) * 0.1;
        this.zoomFocusY += (midY - this.zoomFocusY) * 0.1;
      } else {
        this.cameraZoomTarget = 1.0;
        this.zoomFocusX += (640 - this.zoomFocusX) * 0.08;
        this.zoomFocusY += (440 - this.zoomFocusY) * 0.08;
      }
      this.cameraZoom += (this.cameraZoomTarget - this.cameraZoom) * 0.12;

      if (this.slowMoFrames > 0 && this.slowMoRate < 1.0) {
        this.slowMoAcc += this.slowMoRate;
        if (this.slowMoAcc < 1.0) {
          return; // Skip sim tick for silky Tekken/MK slow-motion!
        }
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
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].y -= 1.2;
        this.callouts[i].life--;
        if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
      }
      if (this.lightningBeam) {
        this.lightningBeam.frames--;
        if (this.lightningBeam.frames <= 0) this.lightningBeam = null;
      }

      if (this.hitstop > 0) {
        this.hitstop--;
        for (const f of this.fighters) {
          if (f.impactShakeFrames > 0) f.impactShakeFrames--;
        }
        return;
      }

      const [p1, p2] = this.fighters;

      if (this.phase === "INTRO") {
        this.phaseTimer--;
        // Dramatic Round 1 Walk-In Entrances (fighters stride/bound to their marks before FIGHT!)
        if (this.round === 1 && this.phaseTimer > 50) {
          const targets = [370, 910];
          [p1, p2].forEach((f, idx) => {
            const tx = targets[idx];
            const diff = tx - f.x;
            if (Math.abs(diff) > 4) {
              const spd = Math.min(Math.abs(diff), f.stats.walkSpeed * 0.95);
              f.x += Math.sign(diff) * spd;
              f.state = "walk";
              f.pose = "walk";
              f.walkCycle += 0.24;
              // Bella does happy bounding hops on her entrance!
              if (f.def.id === "bella" && f.isGrounded() && this.phaseTimer % 18 === 0) {
                f.vy = -8.5;
              }
              if (f.y < f.floorY || f.vy < 0) {
                f.y += f.vy;
                f.vy += f.stats.gravity;
                if (f.y >= f.floorY) { f.y = f.floorY; f.vy = 0; }
              }
            } else {
              f.x = tx;
              f.y = f.floorY;
              f.vy = 0;
              f.state = "idle";
              f.pose = "idle";
            }
          });
        } else {
          p1.state = "idle"; p1.pose = "idle"; p1.y = p1.floorY; p1.vy = 0;
          p2.state = "idle"; p2.pose = "idle"; p2.y = p2.floorY; p2.vy = 0;
        }
        if (this.phaseTimer === 50) {
          this.emitBanner("FIGHT!", "", 50);
          this.emitSound("fight");
        }
        if (this.phaseTimer <= 0) this.phase = "FIGHT";
        this._updateCamera();
        return;
      }

      if (this.phase === "ROUND_END") {
        p1.update(null, p2, this);
        p2.update(null, p1, this);
        this._updateDepthOrder(p1, p2);
        this._resolveKOSeparation(p1, p2);
        this.roundEndElapsed = (this.roundEndElapsed || 0) + 1;
        const speaking =
          this.mode === "ONLINE"
            ? false
            : this.roundEndElapsed < 250 && this.callbacks.isAnnouncing
              ? this.callbacks.isAnnouncing()
              : false;
        if (speaking) {
          // Keep at least a 0.7s victory-pose beat AFTER the announcer finishes speaking!
          this.phaseTimer = Math.max(this.phaseTimer, 42);
        } else {
          this.phaseTimer--;
        }
        if (this.phaseTimer <= 0 && !speaking) {
          this.roundEndElapsed = 0;
          if (this.mode === "PRACTICE") {
            this._startRound();
            return;
          }
          if (this.wins[0] >= this.roundsToWin || this.wins[1] >= this.roundsToWin) {
            this.phase = "MATCH_END";
            const champ = this.wins[0] >= this.roundsToWin ? p1 : p2;
            this.winnerSlot = champ.slot;
            this.emitBanner(`${champ.def.name} WINS`, "MATCH COMPLETE", 240);
            if (!this.suppressSideEffects && this.callbacks.onMatchEnd) this.callbacks.onMatchEnd(champ);
          } else {
            this.round++;
            this._startRound();
          }
        }
        this._updateCamera();
        return;
      }

      if (this.phase === "FATALITY") {
        this._stepFatality(p1, p2);
        return;
      }

      if (this.phase === "MATCH_END") {
        p1.update(null, p2, this);
        p2.update(null, p1, this);
        this._updateDepthOrder(p1, p2);
        this._resolveKOSeparation(p1, p2);
        this._updateCamera();
        return;
      }

      // Active gameplay: FIGHT or FINISH_HIM
      if (this.phase === "FINISH_HIM") {
        this.darken = Math.min(0.45, this.darken + 0.02);
        const fLoser = this.finishLoserSlot !== null ? this.fighters[this.finishLoserSlot] : (p1.state === "dizzy" ? p1 : p2);
        const fWinner = fLoser === p1 ? p2 : p1;
        if (this.finishLockFrames > 0) {
          this.finishLockFrames--;
          if (this.finishLockFrames === 0) {
            const finishText = fLoser.def.pronoun === "her" ? "FINISH HER!" : "FINISH HIM!";
            this.emitBanner(finishText, fWinner.def.fatality.inputHint, 140);
          }
          p1.update(null, p2, this);
          p2.update(null, p1, this);
          this._updateCamera();
          this.emitHud();
          return;
        }
        this.phaseTimer--;
        if (this.phaseTimer <= 0) {
          fLoser.state = "dead";
          fWinner.state = "victory";
          this._finishRound(fWinner.slot, false);
          return;
        }
      } else if (this.phase === "FIGHT") {
        if (this.mode === "PRACTICE") {
          for (const f of this.fighters) {
            if (f.framesSinceDamaged > 85 && f.health < f.maxHealth) {
              f.health = Math.min(f.maxHealth, f.health + 1.5);
            }
            if (f.meter < 100) {
              f.meter = Math.min(100, f.meter + 0.6);
            }
          }
        } else {
          this.secondTicker++;
          if (this.secondTicker >= 60) {
            this.secondTicker = 0;
            this.roundTime = Math.max(0, this.roundTime - 1);
            if (this.roundTime === 0) {
              const winSlot = p1.health >= p2.health ? 0 : 1;
              this._finishRound(winSlot, false);
              return;
            }
          }
        }
      }

      // Process deterministic frame-scheduled special/projectile events
      this._processScheduledEvents();

      // Tick active Job-Role Special VFX overlays
      for (let i = this.jobSpecialFx.length - 1; i >= 0; i--) {
        this.jobSpecialFx[i].frame++;
        if (this.jobSpecialFx[i].frame >= this.jobSpecialFx[i].maxFrames) {
          this.jobSpecialFx.splice(i, 1);
        }
      }

      // Choreographed 24-Frame Throw Sequence (with 8-frame Throw Tech window!)
      if (this.activeThrow) {
        this._stepThrow(in1, in2);
        this._checkKO(p1, p2);
        this._updateCamera();
        this.emitHud();
        return;
      }

      p1.update(in1, p2, this);
      p2.update(in2, p1, this);

      this._updateDepthOrder(p1, p2);
      this._resolvePushboxes(p1, p2);
      if (!this._resolveClash(p1, p2)) {
        this._resolveMelee(p1, p2);
        this._resolveMelee(p2, p1);
      }
      this._updateProjectiles(p1, p2);

      this._checkKO(p1, p2);
      this._updateCamera();
      this.emitHud();
    }

    _stepFatality(p1, p2) {
      this.darken = Math.min(0.68, this.darken + 0.03);
      const victim = this.finishLoserSlot !== null ? this.fighters[this.finishLoserSlot] : (p1.state === "dead" || p1.state === "dizzy" ? p1 : p2);
      const winner = victim === p1 ? p2 : p1;

      // Dramatic walk-to-distance before executing the Fatality so the shot is framed cleanly!
      if (this.fatalityReposition) {
        const rep = this.fatalityReposition;
        rep.frames++;
        const dx = rep.targetX - winner.x;
        const speed = 12.5;
        if (Math.abs(dx) <= speed || rep.frames >= rep.maxFrames) {
          winner.x = rep.targetX;
          winner.vx = 0;
          winner.facing = victim.x >= winner.x ? 1 : -1;
          winner.state = "fatality";
          winner.pose = "special";
          this.fatalityReposition = null;
          if (this._pendingFatalityCinematic) {
            const pfc = this._pendingFatalityCinematic;
            const newDir = victim.x >= winner.x ? 1 : -1;
            if (pfc.dir !== undefined) pfc.dir = newDir;
            if (pfc.type === "stoveKick") pfc.x = winner.x + newDir * 110;
            this.fatalityCinematic = pfc;
            this._pendingFatalityCinematic = null;
          }
        } else {
          winner.x += Math.sign(dx) * speed;
          winner.vx = 0;
          winner.facing = victim.x >= winner.x ? 1 : -1;
          winner.state = "walk";
          winner.stateFrame = (winner.stateFrame || 0) + 1;
        }
        victim.update(null, winner, this);
        this._updateCamera();
        return;
      }

      this.phaseTimer--;
      const fc = this.fatalityCinematic;

      if (fc && fc.type === "forklift") {
        fc.frame++;
        if (fc.frame % 26 === 1 && fc.stage === "approach") this.emitSound("forkliftBeep");
        if (fc.stage === "approach") {
          fc.x += fc.dir * 13.5;
          if ((fc.dir === 1 && fc.x >= victim.x - 135) || (fc.dir === -1 && fc.x <= victim.x + 135)) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 120, "#b80f0a");
            this.emitEffect("block", victim.x, victim.y - 90, "#facc15", 22);
            this.emitSound("fatalityHit");
            this.shake = 22;
            victim.state = "dead";
            victim.vy = -24;
            victim.vx = fc.dir * 9;
          }
        } else if (fc.stage === "impact") {
          fc.forkLiftY = Math.min(130, fc.forkLiftY + 12);
          fc.x += fc.dir * 4.5;
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && fc.type === "motorbike") {
        fc.frame++;
        if (fc.stage === "approach") {
          fc.x += fc.dir * 23.5;
          if (fc.frame % 2 === 0) this.emitEffect("block", fc.x - fc.dir * 120, fc.y - 24, "#9ca3af", 3);
          if ((fc.dir === 1 && fc.x >= victim.x - 110) || (fc.dir === -1 && fc.x <= victim.x + 110)) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 120, "#b80f0a");
            this.emitEffect("block", victim.x, victim.y - 80, "#ff5a1f", 28);
            this.emitSound("fatalityHit");
            this.shake = 24;
            victim.state = "dead";
            victim.vy = -26;
            victim.vx = fc.dir * 16;
          }
        } else if (fc.stage === "impact") {
          fc.x += fc.dir * 26;
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && fc.type === "flueDrop") {
        fc.frame++;
        if (fc.stage === "lock") {
          if (fc.frame === 1 || fc.frame === 14 || fc.frame === 28) this.emitSound("cadLock");
          if (fc.frame >= 38) fc.stage = "drop";
        } else if (fc.stage === "drop") {
          fc.dropY += 36;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 80, "#ff6b1a");
            this.emitEffect("fatalityBurst", victim.x, victim.y - 40, "#b80f0a");
            this.emitSound("fatalityHit");
            this.shake = 26;
            victim.state = "dead";
            victim.dissolveProgress = 0.85;
          }
        }
      } else if (fc && (fc.type === "cakeDrop" || fc.type === "homewaresDrop")) {
        fc.frame++;
        if (fc.stage === "drop") {
          fc.dropY += 32;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 80, fc.type === "cakeDrop" ? "#f472b6" : "#fb923c");
            this.emitEffect("block", victim.x, victim.y - 120, "#fde047", 28);
            this.emitSound(fc.type === "cakeDrop" ? "cashRegister" : "fatalityHit");
            if (fc.type === "cakeDrop") this.emitSound("splat");
            this.shake = 22;
            victim.state = "dead";
            victim.dissolveProgress = 0.9;
          }
        }
      } else if (fc && fc.type === "fryingPan") {
        fc.frame++;
        if (fc.stage === "swing") {
          fc.angle += 0.14;
          if (fc.angle >= 0.25) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 220, "#facc15");
            this.emitEffect("fatalityBurst", victim.x, victim.y - 180, "#b80f0a");
            this.emitSound("panClang");
            this.shake = 26;
            victim.state = "dead";
            victim.vy = -28;
            victim.vx = fc.dir * 14;
          }
        } else if (fc.stage === "impact") {
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && fc.type === "ctrlAltDelete") {
        fc.frame++;
        if (fc.stage === "lock") {
          if (fc.frame === 1 || fc.frame === 16 || fc.frame === 32) this.emitSound("cadLock");
          if (fc.frame >= 44) {
            fc.stage = "delete";
            this.emitSound("forceLightning");
            this.shake = 18;
          }
        } else if (fc.stage === "delete") {
          victim.dissolveProgress = Math.min(1, victim.dissolveProgress + 0.032);
          if (fc.frame % 4 === 0) {
            this.emitEffect("block", victim.x + (this._rand() - 0.5) * 90, victim.y - 80 - this._rand() * 200, "#38bdf8", 6);
          }
          if (victim.dissolveProgress >= 1 && victim.state !== "dead") {
            victim.state = "dead";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 160, "#38bdf8");
            this.emitSound("fatalityHit");
            this.shake = 22;
          }
        }
      } else if (fc && fc.type === "avalancheDrop") {
        fc.frame++;
        if (fc.stage === "approach") {
          fc.x += fc.dir * 22;
          if (fc.frame % 3 === 0) this.emitEffect("block", fc.x, fc.y - 80, "#e0f2fe", 6);
          if ((fc.dir === 1 && fc.x >= victim.x - 95) || (fc.dir === -1 && fc.x <= victim.x + 95)) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 130, "#38bdf8");
            this.emitEffect("block", victim.x, victim.y - 90, "#ffffff", 34);
            this.emitSound("fatalityHit");
            this.shake = 24;
            victim.state = "dead";
            victim.vy = -25;
            victim.vx = fc.dir * 15;
          }
        } else if (fc.stage === "impact") {
          fc.x += fc.dir * 24;
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && fc.type === "bigGreenEgg") {
        fc.frame++;
        if (fc.stage === "drop") {
          fc.dropY += 34;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "cook";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 90, "#22c55e");
            this.emitSound("fatalityHit");
            this.shake = 24;
            victim.state = "dead";
            victim.dissolveProgress = 0.95;
          }
        } else if (fc.stage === "cook") {
          if (fc.frame % 8 === 0) this.emitEffect("block", fc.x, fc.y - 260, "#d1d5db", 4);
          if (fc.frame === 62) {
            this.emitSound("cashRegister");
            this.emitEffect("block", fc.x, fc.y - 270, "#fde047", 18);
          }
        }
      } else if (fc && fc.type === "yoghurtScoop") {
        fc.frame++;
        if (fc.stage === "swing") {
          fc.progress = Math.min(1, fc.progress + 0.045);
          if (fc.progress >= 0.68) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 140, "#fef3c7");
            this.emitEffect("block", victim.x, victim.y - 100, "#ffffff", 32);
            this.emitSound("splat");
            this.emitSound("fatalityHit");
            this.shake = 22;
            victim.state = "dead";
            victim.dissolveProgress = 0.72;
          }
        }
      } else if (fc && fc.type === "writtenOff") {
        fc.frame++;
        if (fc.stage === "lock") {
          if (fc.frame === 1 || fc.frame === 18) this.emitSound("cadLock");
          if (fc.frame >= 38) fc.stage = "drop";
        } else if (fc.stage === "drop") {
          fc.dropY += 36;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 80, "#eab308");
            this.emitEffect("fatalityBurst", victim.x, victim.y - 40, "#ef4444");
            this.emitSound("fatalityHit");
            this.shake = 26;
            victim.state = "dead";
            victim.dissolveProgress = 0.88;
          }
        }
      } else if (fc && fc.type === "finalAudit") {
        fc.frame++;
        if (fc.stage === "lock") {
          if (fc.frame === 1 || fc.frame === 18) this.emitSound("cadLock");
          if (fc.frame >= 38) fc.stage = "drop";
        } else if (fc.stage === "drop") {
          fc.dropY += 42;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 100, "#ef4444");
            this.emitEffect("block", victim.x, victim.y - 140, "#06b6d4", 28);
            this.emitSound("fatalityHit");
            this.emitSound("cashRegister");
            this.shake = 26;
            victim.state = "dead";
            victim.dissolveProgress = 0.85;
          }
        }
      } else if (fc && fc.type === "chandelierDrop") {
        // Bernie's Secondary Fatality: SCAFFOLDING HAZARD! (Crystal Chandelier drops from ceiling!)
        fc.frame++;
        if (fc.stage === "lock") {
          if (fc.frame === 1 || fc.frame === 16) this.emitSound("cadLock");
          if (fc.frame >= 30) fc.stage = "drop";
        } else if (fc.stage === "drop") {
          fc.dropY += 34;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 110, "#fef08a");
            this.emitEffect("block", victim.x, victim.y - 140, "#e0f2fe", 36);
            this.emitSound("panClang");
            this.emitSound("fatalityHit");
            this.shake = 26;
            victim.state = "dead";
            victim.dissolveProgress = 0.85;
          }
        }
      } else if (fc && fc.type === "packAttackFatality") {
        fc.frame++;
        if (fc.stage === "approach") {
          fc.leftX += 20;
          fc.rightX -= 20;
          if (fc.frame === 2) { this.emitSound("whistle"); this.emitSound("bark"); }
          if (fc.leftX >= victim.x - 55 || fc.rightX <= victim.x + 55) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 120, "#facc15");
            this.emitSound("fatalityHit");
            this.emitSound("bark");
            this.shake = 24;
            victim.state = "dead";
            victim.vy = -27;
            victim.vx = 0;
          }
        } else {
          fc.leftX += 18;
          fc.rightX -= 18;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && fc.type === "stoveKick") {
        fc.frame++;
        if (fc.stage === "drop") {
          fc.dropY += 32;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "kick";
            this.emitSound("hitHeavy");
            this.emitVoice(victim, "ko");
            this.shake = 12;
          }
        } else if (fc.stage === "kick") {
          fc.x += fc.dir * 26;
          if ((fc.dir === 1 && fc.x >= victim.x - 70) || (fc.dir === -1 && fc.x <= victim.x + 70)) {
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 120, "#fb923c");
            this.emitSound("fatalityHit");
            this.shake = 26;
            victim.state = "dead";
            victim.vy = -25;
            victim.vx = fc.dir * 16;
          }
        } else {
          fc.x += fc.dir * 18;
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && (fc.type === "bsod" || fc.type === "accountFrozen")) {
        fc.frame++;
        fc.freezeProgress = Math.min(1, fc.frame / 22);
        if (fc.frame === 1 || fc.frame === 20) this.emitSound("cadLock");
        if (fc.frame === 10 && fc.type === "accountFrozen") {
          this.emitEffect("dust", victim.x, victim.y - 80, "#bae6fd", 14);
        }
        if (fc.frame >= 44 && fc.stage !== "shatter") {
          fc.stage = "shatter";
          fc.shards = Array.from({ length: 16 }, () => ({
            x: victim.x + (this._rand() - 0.5) * 140,
            y: victim.y - 40 - this._rand() * 260,
            vx: (this._rand() - 0.5) * 24,
            vy: -10 - this._rand() * 14,
            rot: this._rand() * Math.PI * 2,
            vrot: (this._rand() - 0.5) * 0.4,
            size: 14 + this._rand() * 24
          }));
          this.emitEffect("fatalityBurst", victim.x, victim.y - 150, fc.type === "bsod" ? "#2563eb" : "#38bdf8");
          this.emitEffect("block", victim.x, victim.y - 150, "#e0f2fe", 42);
          this.emitSound("fatalityHit");
          this.shake = 26;
          victim.state = "dead";
          victim.dissolveProgress = 0.96;
        } else if (fc.stage === "shatter" && fc.shards) {
          for (const s of fc.shards) {
            s.x += s.vx;
            s.y += s.vy;
            s.vy += 0.65;
            s.rot += s.vrot;
          }
        }
      } else if (fc && fc.type === "nailPinup") {
        // Bob's Secondary Fatality: NAILGUN PIN-UP!
        // Act 1: Heavy Scottish pine framing board slams down from above with dust & shake!
        // Act 2: Rapid-fire 6-nail Paslode barrage pins victim onto the timber board!
        // Act 3: Giant golden railway-spike shatters the timber board into flying splinters!
        fc.frame++;
        if (fc.stage === "dropBoard") {
          fc.boardY = (fc.boardY ?? -360) + 46;
          if (fc.boardY >= fc.y) {
            fc.boardY = fc.y;
            fc.stage = "pinning";
            fc.pinFrame = 0;
            this.emitEffect("dust", fc.x, fc.y, "#d6d3d1", 18);
            this.emitSound("hitHeavy");
            this.emitVoice(victim, "ko");
            this.shake = 16;
          }
        } else if (fc.stage === "pinning") {
          fc.pinFrame = (fc.pinFrame || 0) + 1;
          if (fc.pinFrame % 8 === 1 && fc.pinFrame <= 49) {
            const shotIdx = Math.floor(fc.pinFrame / 8);
            const hitY = victim.y - 265 + (shotIdx % 6) * 38;
            this.emitSound("nailgun");
            this.emitEffect("block", victim.x + fc.dir * 18, hitY, "#fde047", 12);
            this.emitEffect("blood", victim.x, hitY, victim.def.palette.blood || "#b80f0a", 10);
            this.shake = 9;
          }
          if (fc.pinFrame === 62) {
            fc.stage = "impact";
            fc.shatterFrame = 0;
            // Create 8 flying wooden plank splinters for the shattering timber wall!
            fc.splinters = Array.from({ length: 8 }, (_, i) => ({
              x: fc.x + (this._rand() - 0.5) * 90,
              y: fc.y - 60 - i * 34,
              vx: fc.dir * (10 + this._rand() * 14) + (this._rand() - 0.5) * 8,
              vy: -14 - this._rand() * 12,
              rot: (this._rand() - 0.5) * 0.6,
              vrot: (this._rand() - 0.5) * 0.35,
              w: 44 + this._rand() * 48,
              h: 12 + this._rand() * 14
            }));
            this.emitEffect("fatalityBurst", victim.x, victim.y - 160, victim.def.palette.blood || "#b80f0a");
            this.emitEffect("block", victim.x, victim.y - 160, "#fef08a", 34);
            this.emitEffect("dust", fc.x, fc.y - 120, "#d97706", 16);
            this.emitSound("nailgun");
            this.emitSound("fatalityHit");
            this.shake = 28;
            victim.state = "dead";
            victim.vy = -26;
            victim.vx = fc.dir * 17;
          }
        } else if (fc.stage === "impact") {
          fc.shatterFrame = (fc.shatterFrame || 0) + 1;
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
          if (fc.splinters) {
            for (const sp of fc.splinters) {
              sp.x += sp.vx;
              sp.y += sp.vy;
              sp.vy += 0.72;
              sp.rot += sp.vrot;
            }
          }
        }
      } else if (fc && (fc.type === "penaltyKick" || fc.type === "paradiseVolley" || fc.type === "zoomiesStampede")) {
        fc.frame++;
        if (fc.frame % 10 === 2 && fc.frame < 62) {
          this.emitEffect("block", victim.x + (this._rand() - 0.5) * 60, victim.y - 140 + (this._rand() - 0.5) * 70, fc.color || "#fde047", 14);
          this.emitSound(fc.type === "nailPinup" ? "nailgun" : fc.type === "zoomiesStampede" ? "bark" : "kickBall");
          this.shake = 10;
        }
        if (fc.frame === 66) {
          fc.stage = "impact";
          this.emitEffect("fatalityBurst", victim.x, victim.y - 130, fc.color || "#fde047");
          this.emitSound("fatalityHit");
          this.shake = 26;
          victim.state = "dead";
          victim.vy = -25;
          victim.vx = fc.dir * 16;
        } else if (fc.stage === "impact") {
          victim.x += victim.vx;
          victim.y += victim.vy;
          victim.vy += 0.65;
        }
      } else if (fc && (fc.type === "viralRain" || fc.type === "toolboxStorm" || fc.type === "clearanceStamp" || fc.type === "postmanDelivery")) {
        fc.frame++;
        if (fc.stage === "drop") {
          fc.dropY += 36;
          if (fc.dropY >= fc.y) {
            fc.dropY = fc.y;
            fc.stage = "impact";
            this.emitEffect("fatalityBurst", victim.x, victim.y - 100, fc.color || "#facc15");
            this.emitEffect("block", victim.x, victim.y - 120, "#ffffff", 28);
            this.emitSound(fc.type === "postmanDelivery" ? "bark" : "fatalityHit");
            this.shake = 26;
            victim.state = "dead";
            victim.dissolveProgress = 0.88;
          }
        }
      } else {
        victim.dissolveProgress = Math.min(1, victim.dissolveProgress + 0.025);
        if (this.phaseTimer === 75) {
          this.emitEffect("fatalityBurst", victim.x, victim.y - 90, this.fatalityColor || "#b80f0a");
          this.emitSound("fatalityHit");
          this.shake = 18;
          victim.state = "dead";
        }
      }

      const launchedVictim =
        fc &&
        (fc.type === "forklift" || fc.type === "motorbike" || fc.type === "fryingPan" || fc.type === "avalancheDrop" ||
          fc.type === "packAttackFatality" || fc.type === "stoveKick" || fc.type === "nailPinup" ||
          fc.type === "penaltyKick" || fc.type === "paradiseVolley" || fc.type === "zoomiesStampede") &&
        fc.stage === "impact";
      if (launchedVictim) {
        winner.update(null, victim, this);
      } else {
        p1.update(null, p2, this);
        p2.update(null, p1, this);
      }

      if (this.phaseTimer <= 0) {
        this.fatalityCinematic = null;
        winner.state = "victory";
        // Classic Mortal Kombat pacing: slam the iconic "FATALITY!" banner & callout AFTER the kill!
        if (this.activeFatalityMeta) {
          this.emitBanner(this.activeFatalityMeta.title, this.activeFatalityMeta.sub, 130);
          if (this.callbacks.onAnnounce) {
            this.callbacks.onAnnounce(["fatality"]);
          } else {
            this.emitSound("fatality");
          }
          this.activeFatalityMeta = null;
        }
        if (this.mode === "PRACTICE") {
          this.phase = "ROUND_END";
          this.phaseTimer = 95;
          return;
        }
        this.phase = "ROUND_END";
        this.phaseTimer = 115;
      }
      this._updateCamera();
    }

    _updateDepthOrder(p1, p2) {
      const p1Atk = p1.state === "attack" || p1.state === "special" || p1.state === "fatality";
      const p2Atk = p2.state === "attack" || p2.state === "special" || p2.state === "fatality";
      const p1Down = p1.state === "hitstun" || p1.state === "knockdown" || p1.state === "dizzy" || p1.state === "dead";
      const p2Down = p2.state === "hitstun" || p2.state === "knockdown" || p2.state === "dizzy" || p2.state === "dead";

      if (p1Atk && !p2Atk) this.frontSlot = 0;
      else if (p2Atk && !p1Atk) this.frontSlot = 1;
      else if (p1Down && !p2Down) this.frontSlot = 1;
      else if (p2Down && !p1Down) this.frontSlot = 0;
    }

    _resolvePushboxes(p1, p2) {
      if (p1.state === "dead" || p2.state === "dead") {
        this._resolveKOSeparation(p1, p2);
        return;
      }
      const oneFlat =
        (p1.state === "knockdown" && p1.isGrounded()) ||
        (p2.state === "knockdown" && p2.isGrounded());
      const baseDist = (p1.stats.width + p2.stats.width) * 0.78;
      const minDist = oneFlat ? Math.max(baseDist, 215) : baseDist;
      const dx = p2.x - p1.x;
      const absDx = Math.abs(dx);
      if (absDx < minDist && Math.abs(p1.y - p2.y) < 145) {
        const push = (minDist - absDx) * (oneFlat ? 0.16 : 0.5);
        const dir = dx >= 0 ? 1 : -1;
        const margin = 112;
        const maxX = this.stage.stageWidth - margin;
        p1.x = Math.max(margin, Math.min(maxX, p1.x - dir * push));
        p2.x = Math.max(margin, Math.min(maxX, p2.x + dir * push));
      }
    }

    _resolveKOSeparation(p1, p2) {
      if (p1.state !== "dead" && p2.state !== "dead") return;
      const dead = p1.state === "dead" ? p1 : p2;
      const alive = dead === p1 ? p2 : p1;
      const minDist = 305; // Clears the full lying-down KO body + boots cleanly
      const dx = dead.x - alive.x;
      const absDx = Math.abs(dx);
      if (absDx >= minDist) return;

      const gap = minDist - absDx;
      const step = Math.min(gap, Math.max(3.5, gap * 0.16));
      const margin = 118;
      const maxX = this.stage.stageWidth - margin;
      let dir = dx >= 0 ? 1 : -1;
      if (absDx < 2) dir = alive.facing || 1;

      // Slide both apart, transferring any wall-clamped leftover to the other fighter so corner KOs never overlap!
      const deadTarget = dead.x + dir * step * 0.65;
      const aliveTarget = alive.x - dir * step * 0.35;
      const clampedDead = Math.max(margin, Math.min(maxX, deadTarget));
      const clampedAlive = Math.max(margin, Math.min(maxX, aliveTarget));
      const deadLeftover = deadTarget - clampedDead;
      const aliveLeftover = aliveTarget - clampedAlive;

      dead.x = Math.max(margin, Math.min(maxX, clampedDead - aliveLeftover));
      alive.x = Math.max(margin, Math.min(maxX, clampedAlive - deadLeftover));
    }

    _resolveClash(p1, p2) {
      const h1 = p1.getActiveHitbox();
      const h2 = p2.getActiveHitbox();
      if (!h1 || !h2 || !rectsOverlap(h1, h2)) return false;
      // Simultaneous Strike CLASH!
      p1.moveHasHit = true;
      p2.moveHasHit = true;
      p1.vx = -p1.facing * 11;
      p2.vx = -p2.facing * 11;
      const cx = (h1.x + h1.w * 0.5 + h2.x + h2.w * 0.5) * 0.5;
      const cy = (h1.y + h1.h * 0.5 + h2.y + h2.h * 0.5) * 0.5;
      this.hitstop = 10;
      this.shake = 10;
      this.emitEffect("block", cx, cy, "#fde047", 28);
      this.emitSound("panClang");
      this.triggerDramaticSlowMo(10, 0.4, 1.07, cx, cy);
      this.spawnCallout("CLASH!", cx, cy - 45, "#fde047");
      return true;
    }

    _stepThrow(in1, in2) {
      const at = this.activeThrow;
      if (!at) return;
      const { attacker, defender, dir } = at;
      at.frame++;

      // Frames 1–8: Grab Lock + 8-Frame Throw Tech Window!
      if (at.frame <= 8) {
        attacker.state = "throw_active";
        attacker.pose = "grab";
        defender.state = "grabbed";
        defender.pose = "grabbed";
        defender.facing = -dir;
        const margin = 112;
        const maxX = this.stage.stageWidth - margin;
        defender.x = Math.max(margin, Math.min(maxX, attacker.x + dir * 72));
        defender.y = this.stage.floorY;

        const defInput = defender.slot === 0 ? in1 : in2;
        const defPressedThrow =
          defInput &&
          (defInput.pressed.throwBtn ||
            (defInput.pressed.punch && defInput.held.kick) ||
            (defInput.pressed.lowPunch && defInput.held.lowKick));
        if (defPressedThrow) {
          // THROW BREAK! Mutual pushback reset to neutral
          attacker.state = "idle";
          attacker.pose = "idle";
          attacker.vx = -dir * 11;
          attacker.invulnFrames = 10;
          defender.state = "idle";
          defender.pose = "parry";
          defender.parryPoseFrames = 12;
          defender.vx = dir * 11;
          defender.invulnFrames = 10;
          this.hitstop = 8;
          this.shake = 7;
          const midX = (attacker.x + defender.x) * 0.5;
          this.emitEffect("block", midX, this.stage.floorY - 175, "#fde047", 28);
          this.emitSound("panClang");
          this.spawnCallout("THROW BREAK!", midX, this.stage.floorY - 295, "#fde047");
          this.activeThrow = null;
        }
        return;
      }

      // Frames 9–16: Hoist / Hip Toss (defender arcs overhead!)
      if (at.frame <= 16) {
        attacker.pose = "throw_hoist";
        defender.pose = "grabbed";
        const t = (at.frame - 8) / 8; // 0..1
        const startX = attacker.x + dir * 72;
        const endX = attacker.x + dir * 130;
        defender.x = startX + (endX - startX) * t;
        defender.y = this.stage.floorY - Math.sin(t * Math.PI) * 145;
        return;
      }

      // Frames 17–24: Explosive Slam!
      attacker.pose = "throw_slam";
      if (at.frame === 17) {
        const margin = 112;
        const maxX = this.stage.stageWidth - margin;
        defender.x = Math.max(margin, Math.min(maxX, attacker.x + dir * 140));
        defender.y = this.stage.floorY - 8;
        defender.state = "idle"; // Allow receiveHit to apply clean damage + knockdown!
        const slamMove = { ...FG.DATA.MOVES.throwMove, type: "unblockable", damage: 13, knockback: 13, launchY: -10.5, knockdown: true };
        const res = defender.receiveHit(slamMove, dir, attacker.stats.damageScale, this);
        if (res.hit) {
          attacker.meter = Math.min(100, attacker.meter + 12);
          this.matchStats[attacker.slot].hits++;
          this.matchStats[attacker.slot].score += Math.round(450 * this.diffMultiplier);
        }
        this.emitEffect("blood", defender.x, this.stage.floorY - 60, defender.def.palette.blood || "#b80f0a", 18);
        this.emitEffect("dust", defender.x, this.stage.floorY - 4, "#e2e8f0", 16);
        this.emitSound("hitHeavy");
        this.shake = 15;
        this.hitstop = 5;
        defender.impactShakeFrames = 5;
        this.emitSound("bodyFall");
        this.emitVoice(defender, "heavy");
        if (this._rand() < 0.5) this.emitVoice(attacker, "attack");
      }

      if (at.frame >= 24) {
        attacker.state = "idle";
        attacker.pose = "idle";
        attacker.currentMove = null;
        this.activeThrow = null;
      }
    }

    // Phase 4 passives that trigger on hit (deterministic; no RNG).
    _applyArchetypeHit(attacker, defender, move, res, isCounterHit) {
      const P = attacker.def.passive;
      const id = P && P.id;
      const p = (P && P.params) || {};
      const hx = defender.x;
      const hy = defender.y - 170;
      if (res.blocked || res.parried) {
        if (id === "forkliftTorque" && move.heavy && res.blocked) {
          defender.health = Math.max(1, defender.health - Math.max(1, Math.round((move.chipDamage || 1) * (p.heavyChipMult - 1))));
        }
        return;
      }
      if (move.appliesBurn || (id === "eggSear" && move.heavy && move.knockdown)) {
        defender.burnDotFrames = p.burnDurationFrames || 180;
        defender.burnDotTick = 0;
        this.emitEffect("block", hx, hy, "#f97316", 12);
      }
      if (id === "cadPrecision" && isCounterHit) {
        const extra = Math.round((res.damage || 0) * (p.counterDamageMult - 1));
        defender.health = Math.max(0, defender.health - extra);
        attacker.meter = Math.min(100, attacker.meter + p.counterMeterBonus);
      }
      if (id === "salesMomentum" && (move.baseKey === "rhythmOneTwo" || move.baseKey === "rhythmMixup" || move.baseKey === "rhythmRoundhouse" || move.baseKey === "comboFinisher")) {
        const extra = Math.round((res.damage || 0) * (p.finisherDamageMult - 1));
        defender.health = Math.max(0, defender.health - extra);
        attacker.meter = Math.min(100, attacker.meter + p.finisherMeterBonus);
      }
      if (id === "forkliftTorque") {
        const W = this.stage.stageWidth;
        if (defender.x < 260 || defender.x > W - 260) defender.vx *= p.cornerKnockbackBonus;
      }
      if (id === "slopeMomentum" && move.flair === "diveKick" && !attacker.isGrounded()) {
        attacker.vy = p.diveKickHitBounceVy;
      }
    }

    _resolveMelee(attacker, defender) {
      const hb = attacker.getActiveHitbox();
      if (!hb) return;
      const hurt = defender.getHurtbox();
      if (!rectsOverlap(hb, hurt)) return;

      const move = attacker.currentMove;

      // Unblockable Throw: whiffs over crouching (non-blocking) opponents for duck-punish Uppercuts!
      if (move?.baseKey === "throwMove" || move.pose === "throw") {
        if (defender.isCrouching() && defender.state !== "block" && defender.state !== "blockstun") {
          attacker.moveHasHit = true;
          this.spawnCallout("DUCKED!", defender.x, defender.y - 230, "#67e8f9");
          return;
        }
        if (defender.invulnFrames > 0 || defender.state === "knockdown" || defender.state === "dead" || !defender.isGrounded()) {
          return;
        }
        attacker.moveHasHit = true;
        if (this.phase === "FINISH_HIM" && defender.state === "dizzy") {
          defender.state = "dead";
          attacker.state = "victory";
          this._finishRound(attacker.slot, false);
          return;
        }
        this.activeThrow = { attacker, defender, frame: 0, dir: attacker.facing };
        attacker.state = "throw_active";
        attacker.pose = "grab";
        attacker.vx = 0;
        defender.state = "grabbed";
        defender.pose = "grabbed";
        defender.vx = 0;
        defender.currentMove = null;
        this.emitSound("grab");
        return;
      }

      attacker.moveHasHit = true;

      if (this.phase === "FINISH_HIM" && defender.state === "dizzy") {
        defender.state = "dead";
        attacker.state = "victory";
        this.emitEffect("blood", hb.x + hb.w * 0.5, hb.y + hb.h * 0.5, defender.def.palette.blood);
        this.emitSound("hitHeavy");
        this.emitVoice(defender, "ko");
        this.shake = 12;
        this._finishRound(attacker.slot, false);
        return;
      }

      const isCounterHit =
        defender.state === "attack" &&
        !!defender.currentMove &&
        defender.stateFrame < defender.currentMove.startup;
      const isAntiAir =
        move?.baseKey === "uppercut" && attacker.isGrounded() && !defender.isGrounded();

      const comboScale = Math.max(0.5, 1 - attacker.comboCount * 0.1);
      const counterScale = isCounterHit ? 1.2 : 1.0;
      const parryScale = attacker.parryBonusWindow > 0 && attacker.def.passive ? attacker.def.passive.params.postParryDmgBuff || 1 : 1;
      const mutDmgScale = (this.activeMutator && this.activeMutator.damageMult) ? this.activeMutator.damageMult : 1;
      const res = defender.receiveHit(move, attacker.facing, attacker.stats.damageScale * comboScale * counterScale * parryScale * mutDmgScale, this);
      if (!res.hit) return;
      if (parryScale !== 1 && !res.blocked && !res.parried) attacker.parryBonusWindow = 0;
      if (this.activeMutator && this.activeMutator.meterMult && this.activeMutator.meterMult > 1 && !res.blocked && !res.parried) {
        attacker.meter = Math.min(100, attacker.meter + Math.round((move.meterGain || 8) * (this.activeMutator.meterMult - 1)));
      }
      this._applyArchetypeHit(attacker, defender, move, res, isCounterHit);

      const hitX = (Math.max(hb.x, hurt.x) + Math.min(hb.x + hb.w, hurt.x + hurt.w)) * 0.5;
      const hitY = (Math.max(hb.y, hurt.y) + Math.min(hb.y + hb.h, hurt.y + hurt.h)) * 0.5;

      if (res.parried) {
        if (FG.Diag) FG.Diag.log("COMBAT", `PARRY ${defender.def.name} parried ${attacker.def.name} (${move.name})`);
        attacker.lastMoveBlocked = true;
        attacker.flowStep = 0;
        this.hitstop = 5;
        this.shake = 7;
        this.shakeDirX = -attacker.facing * 6;
        attacker.impactShakeFrames = 5;
        this.matchStats[defender.slot].blocks++;
        this.matchStats[defender.slot].score += 450;
        attacker.state = "hitstun";
        attacker.pose = "hit";
        attacker.currentMove = null;
        attacker.stunFrames = 26;
        attacker.vx = -attacker.facing * 9;
        this.emitEffect("block", hitX, hitY, "#fde047", 24);
        this.emitEffect("starburst", hitX, hitY, "#fde047", 1);
        this.emitSound("panClang");
        this.triggerDramaticSlowMo(14, 0.35, 1.09, hitX, hitY);
        if (this.callbacks.onAnnounce) this.callbacks.onAnnounce(["counter_parry"]);
        this.spawnCallout("COUNTER PARRY!", defender.x, defender.y - 290, "#fde047");
        if (defender.slot === 0 && !this.suppressSideEffects && this.callbacks.onAchievementEvent) {
          this.callbacks.onAchievementEvent("justParry", {});
        }
      } else if (res.blocked) {
        if (FG.Diag) FG.Diag.log("COMBAT", `BLOCK ${defender.def.name} blocked ${attacker.def.name} (${move.name}) hp=${Math.round(defender.health)}`);
        attacker.lastMoveBlocked = true;
        attacker.flowStep = 0;
        this.hitstop = 4;
        this.matchStats[defender.slot].blocks++;
        this.matchStats[defender.slot].score += 150;
        this.emitEffect("block", hitX, hitY, "#a5d8ff");
        this.emitSound("block");
      } else {
        if (FG.Diag) FG.Diag.log("COMBAT", `HIT ${attacker.def.name}->${defender.def.name} (${move.name}) dmg=${res.damage || 0} hp=${Math.round(defender.health)} state=${defender.state} flow=${attacker.flowStep}${isCounterHit ? " COUNTER!" : ""}${isAntiAir ? " ANTI-AIR!" : ""}`);
        attacker.meter = Math.min(100, attacker.meter + (move.meterGain || 8));
        attacker.comboCount++;
        attacker.comboDamage += res.damage || 0;
        attacker.comboTimer = 55;
        this.matchStats[attacker.slot].hits++;
        this.matchStats[attacker.slot].maxCombo = Math.max(this.matchStats[attacker.slot].maxCombo, attacker.comboCount);
        this.matchStats[attacker.slot].score += 200 + (attacker.comboCount > 1 ? attacker.comboCount * 300 : 0);
        this.lastHitDamage = res.damage || 0;
        const isHeavyImpact = !!(move.heavy || move.knockdown || move.launchY || move.isSuper);
        this.hitstop = (isHeavyImpact ? 5 : 3) + (isCounterHit ? 3 : 0);
        this.shake = isHeavyImpact ? 11 : 5;
        if (isHeavyImpact || isCounterHit) {
          this.shakeDirX = attacker.facing * 7;
          this.emitEffect("starburst", hitX, hitY, isCounterHit ? "#fde047" : "#ffffff", 1);
        }
        if (isCounterHit) {
          defender.stunFrames = (defender.stunFrames || 0) + 4;
          this.spawnCallout("COUNTER!", hitX, hitY - 72, "#f87171");
          this.emitOptionalClip("counter");
        }
        if (isAntiAir) {
          attacker.meter = Math.min(100, attacker.meter + 10);
          this.spawnCallout("ANTI-AIR!", hitX, hitY - 102, "#38bdf8");
          this.emitOptionalClip("anti_air");
          if (attacker.slot === 0 && !this.suppressSideEffects && this.callbacks.onAchievementEvent) {
            this.callbacks.onAchievementEvent("antiAir", {});
          }
        }
        defender.impactShakeFrames = this.hitstop;
        this.emitEffect("blood", hitX, hitY, defender.def.palette.blood, move.heavy ? 24 : 12);
        this.addFloorMark(defender.x + (this._rand() - 0.5) * 48, defender.def.palette.blood, move.heavy ? 26 : 15);
        this.emitSound(move.heavy ? "hitHeavy" : "hit");
        if (isHeavyImpact || move.type === "overhead" || move.dashStyle || move.callout) {
          this.emitVoice(defender, "heavy");
        } else if (this._rand() < 0.75) {
          this.emitVoice(defender, "hit");
        }
        if (move?.baseKey === "uppercut" || attacker.comboCount >= 3) {
          this.maybeTriggerToasty(0.3);
        }
        if (move.type === "unblockable") {
          // Dramatic Mortal Kombat Shoulder-Slam Throw!
          attacker.pose = "special";
          defender.state = "knockdown";
          defender.pose = "hit";
          defender.y = Math.min(defender.y, this.stage.floorY - 75);
          defender.vy = -15.5;
          defender.vx = attacker.facing * 17.5;
          defender.stunFrames = 34;
          this.hitstop = 10;
          this.shake = 15;
          this.emitEffect("block", defender.x, defender.y - 120, "#facc15", 22);
          this.emitSound("hitHeavy");
          this.spawnCallout("THROW!", hitX, hitY - 40, "#facc15");
        } else if (move.type === "overhead") {
          this.spawnCallout(move.callout || "OVERHEAD!", hitX, hitY - 40, move.calloutColor || "#38bdf8");
          if (move.announcerClip && !move.dashStyle && this.callbacks.onAnnounce) this.callbacks.onAnnounce([move.announcerClip]);
        } else if (move.callout && !move.dashStyle) {
          this.spawnCallout(move.callout, hitX, hitY - 48, move.calloutColor || "#fde047");
          if (move.announcerClip && this.callbacks.onAnnounce) this.callbacks.onAnnounce([move.announcerClip]);
        }
        if (move.meterSteal) {
          defender.meter = Math.max(0, defender.meter - move.meterSteal);
          attacker.meter = Math.min(100, attacker.meter + move.meterSteal);
        }
        if (move.dashStyle === "sear") {
          this.addFloorMark(defender.x, "#1c1917", 28);
          this.emitEffect("block", hitX, hitY, "#f97316", 18);
        } else if (move.dashStyle) {
          this.emitEffect("block", hitX, hitY, move.calloutColor || "#fde047", 18);
        }
        // Classic MK rule: landing a normal hit on the dizzy opponent during FINISH HIM/HER ends it cleanly!
        if (this.phase === "FINISH_HIM" && defender.slot === this.finishLoserSlot) {
          defender.health = 0;
          defender.state = "dead";
          attacker.state = "victory";
          this._finishRound(attacker.slot, false);
          return;
        }
      }
    }

    triggerSuperFlash(fighter, superMove) {
      const auraColor = superMove.ultimateColor || fighter.def.palette.accent || "#facc15";
      this.superFlash = 26;
      this.superFlashColor = auraColor;
      this.hitstop = 18;
      this.shake = 12;
      fighter.ultimateAuraFrames = 56;
      fighter.ultimateAuraColor = auraColor;
      this.ultimateCutIn = {
        fighter,
        name: superMove.name || "ULTIMATE!",
        color: auraColor,
        frames: 42,
        maxFrames: 42
      };
      this.emitEffect("block", fighter.x, fighter.y - 180, auraColor, 36);
      this.emitSound("superFlash");
      const superClips = {
        chris: "hi_vis_juggernaut",
        reagan: "player_one_overclocked",
        bob: "full_throttle_biker",
        bernie: "master_baker",
        deborah: "online_order_overload",
        neil: "vic_and_bob_chaos",
        alex: "viral_boss",
        fraser: "celtic_champion",
        olaf: "where_are_my_tools",
        andrew: "stock_take_overlord",
        emma: "reconciled",
        bella: "postmans_treat"
      };
      if (superClips[fighter.def.id] && this.callbacks.onAnnounce) {
        this.callbacks.onAnnounce([superClips[fighter.def.id]]);
      }
    }

    spawnForceLightning(owner, target, cfg, beamKind = "forceLightning") {
      if (!target) return;
      this.lightningBeam = { owner, target, frames: 36, color: cfg.color || "#60a5fa", kind: beamKind };
      this.emitSound("cadLock");
      this.emitSound("forceLightning");

      [0, 8, 17].forEach((delayFrames, idx) => {
        this._scheduleEvent(delayFrames, {
          type: "forceLightningHit",
          ownerSlot: owner.slot,
          targetSlot: target.slot,
          idx,
          cfg: { ...cfg },
          beamKind
        });
      });
    }

    spawnThemedVolley(owner, cfg, baseKind, count = 3) {
      if (baseKind === "cake" || baseKind === "parcel") this.emitSound("cashRegister");
      else if (baseKind === "football" || baseKind === "celticBall") this.emitSound("crowdCheer");
      for (let i = 0; i < count; i++) {
        this._scheduleEvent(i * 9, {
          type: "themedVolleyShot",
          ownerSlot: owner.slot,
          i,
          count,
          baseKind,
          cfg: { ...cfg }
        });
      }
    }

    triggerCushionCounter(defender) {
      const attacker = this.fighters[1 - defender.slot];
      if (!attacker) return;
      this.emitSound("panClang");
      this.emitEffect("block", defender.x + defender.facing * 50, defender.y - 175, "#f472b6", 28);
      this.emitEffect("dust", attacker.x, attacker.y - 140, "#fbcfe8", 16);
      this.spawnCallout("CUSHION COUNTER!", defender.x, defender.y - 305, "#f472b6");
      this.hitstop = 10;
      this.shake = 14;
      const dir = attacker.x >= defender.x ? 1 : -1;
      const res = attacker.receiveHit(
        { damage: 16, knockback: 16, launchY: -12, knockdown: true, hitstun: 24, type: "mid" },
        dir,
        defender.stats.damageScale,
        this
      );
      if (res.hit && !res.blocked) {
        this.matchStats[defender.slot].hits++;
        this.matchStats[defender.slot].score += Math.round(800 * this.diffMultiplier);
      }
    }

    triggerJobSpecial(owner, target, cfg, kind) {
      if (!target) return;
      const dir = owner.facing;
      const dist = Math.abs(target.x - owner.x);

      if (kind === "cushionCounter") {
        // Deborah: Glowing homewares auto-parry stance!
        owner.cushionCounterFrames = 24;
        owner.pose = "parry";
        this.jobSpecialFx.push({ kind: "cushionCounter", owner, x: owner.x, y: owner.y, dir, frame: 0, maxFrames: 24, color: "#f472b6" });
        this.emitSound("cadLock");
        this.spawnCallout("HOMEWARES PARRY!", owner.x, owner.y - 295, "#f472b6");
        return;
      }

      if (kind === "zoomieCrossUp") {
        // Bella: Lightning-fast low dash streaking THROUGH the opponent to switch sides!
        const margin = 112;
        const maxX = this.stage.stageWidth - margin;
        const startX = owner.x;
        const endX = Math.max(margin, Math.min(maxX, target.x + dir * 135));
        for (let i = 0; i < 3; i++) {
          const t = (i + 1) / 4;
          owner.afterimages.push({
            x: startX + (endX - startX) * t,
            y: owner.y,
            facing: dir,
            pose: "jump_kick",
            life: 9 + i * 2,
            maxLife: 13,
            color: "#fb923c",
            skew: -0.14
          });
        }
        while (owner.afterimages.length > 3) owner.afterimages.shift();
        owner.invulnFrames = Math.max(owner.invulnFrames, 10);
        owner.x = endX;
        owner.facing = target.x >= owner.x ? 1 : -1;
        this.jobSpecialFx.push({ kind: "zoomieCrossUp", owner, startX, endX, y: owner.y, dir, frame: 0, maxFrames: 20, color: "#fb923c" });
        this.emitSound("bark");
        this.emitSound("whooshHeavy");
        if (dist < 420 && target.isGrounded()) {
          const res = target.receiveHit({ ...cfg, type: "low", damage: 13, knockback: 8, hitstun: 20 }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            this.hitstop = 4;
            target.impactShakeFrames = 4;
            this.matchStats[owner.slot].hits++;
            this.emitEffect("blood", target.x, target.y - 110, target.def.palette.blood || "#b80f0a", 12);
            this.spawnCallout("ZOOMIE CROSS-UP!", owner.x, owner.y - 270, "#fb923c");
          }
        }
        return;
      }

      if (kind === "stoveRopeWhip") {
        // Neil: Classic Scorpion braided stove-rope lasso! Yanks opponent in stunned for a free uppercut!
        this.jobSpecialFx.push({ kind: "stoveRopeWhip", owner, target, startX: owner.x + dir * 75, y: owner.y - 185, dir, maxRange: 440, frame: 0, maxFrames: 24, color: "#f97316" });
        this.emitSound("whooshHeavy");
        if (dist <= 450 && Math.sign(target.x - owner.x) === dir) {
          const res = target.receiveHit({ ...cfg, damage: 11, knockback: 0, hitstun: 30, type: "mid" }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            // Pull stunned opponent right into uppercut range!
            target.x = Math.max(112, Math.min(this.stage.stageWidth - 112, owner.x + dir * 132));
            target.vx = 0;
            this.emitSound("hitHeavy");
            this.emitVoice(target, "heavy");
            this.emitEffect("block", target.x, target.y - 175, "#fb923c", 18);
            this.spawnCallout("GET OVER HERE!", owner.x, owner.y - 305, "#fb923c");
            this.matchStats[owner.slot].hits++;
          } else if (res.blocked) {
            this.emitSound("block");
          }
        }
        return;
      }

      if (kind === "cadWireframeLock") {
        // Reagan: Cyan SketchUp bounding-box mid-range trap snapping shut on opponent's spot!
        const tx = target.x;
        this.jobSpecialFx.push({ kind: "cadWireframeLock", x: tx, y: this.stage.floorY, frame: 0, maxFrames: 28, color: "#38bdf8" });
        this.emitSound("cadLock");
        this._scheduleEvent(11, { type: "cadLockSnap", ownerSlot: owner.slot, targetSlot: target.slot, tx, dir, cfg: { ...cfg } });
        return;
      }

      if (kind === "ringLightFlash") {
        // Alex: Close/mid-range blinding YouTube ring-light strobe stagger!
        this.jobSpecialFx.push({ kind: "ringLightFlash", x: owner.x + dir * 130, y: owner.y - 190, dir, frame: 0, maxFrames: 20, color: "#fef08a" });
        this.emitSound("superFlash");
        if (dist <= 310 && Math.sign(target.x - owner.x) === dir) {
          const res = target.receiveHit({ ...cfg, damage: 12, knockback: 6, hitstun: 28, type: "high" }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            this.emitEffect("block", target.x, target.y - 185, "#ffffff", 22);
            this.spawnCallout("BLINDED!", target.x, target.y - 295, "#fef08a");
            this.matchStats[owner.slot].hits++;
          } else if (res.blocked) this.emitSound("block");
        }
        return;
      }

      if (kind === "bgeEruption") {
        // Fraser: Ground-level Big Green Egg glowing BBQ coal column erupting under opponent's feet!
        const tx = target.x;
        this.jobSpecialFx.push({ kind: "bgeEruption", x: tx, y: this.stage.floorY, frame: 0, maxFrames: 30, color: "#22c55e" });
        this.emitSound("projectile");
        this._scheduleEvent(11, { type: "bgeEruptHit", ownerSlot: owner.slot, targetSlot: target.slot, tx, dir, cfg: { ...cfg } });
        return;
      }

      if (kind === "rulerSnap") {
        // Olaf: Mechanical zigzag unfolding 2-metre wooden ruler whip + yoghurt splat tip!
        this.jobSpecialFx.push({ kind: "rulerSnap", startX: owner.x + dir * 75, y: owner.y - 185, dir, range: 390, frame: 0, maxFrames: 22, color: "#facc15" });
        this.emitSound("whooshHeavy");
        if (dist <= 405 && Math.sign(target.x - owner.x) === dir) {
          const res = target.receiveHit({ ...cfg, damage: 14, knockback: 12, hitstun: 20, type: "mid" }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            this.emitSound("splat");
            this.emitEffect("blood", target.x, target.y - 175, "#f8fafc", 18);
            this.addFloorMark(target.x, "#f8fafc", 28);
            this.spawnCallout("2M SNAP!", target.x, target.y - 290, "#fde047");
            this.matchStats[owner.slot].hits++;
          } else if (res.blocked) this.emitSound("block");
        }
        return;
      }

      if (kind === "barcodeBeam") {
        // Andrew: Sweeping red stock-scanner laser beam + "AUDITED" stun stamp!
        this.jobSpecialFx.push({ kind: "barcodeBeam", startX: owner.x + dir * 88, y: owner.y - 190, dir, frame: 0, maxFrames: 24, color: "#ef4444" });
        this.emitSound("cadLock");
        if (dist <= 580 && Math.sign(target.x - owner.x) === dir) {
          const res = target.receiveHit({ ...cfg, damage: 13, knockback: 7, hitstun: 24, type: "mid" }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            target.auditedFrames = 45;
            this.emitSound("cashRegister");
            this.emitEffect("block", target.x, target.y - 180, "#ef4444", 18);
            this.spawnCallout("AUDITED!", target.x, target.y - 300, "#ef4444");
            this.matchStats[owner.slot].hits++;
          } else if (res.blocked) this.emitSound("block");
        }
        return;
      }

      if (kind === "overdueStamp") {
        // Emma: Slams glowing crimson OVERDUE stamp at mid-range, draining 15% opponent meter!
        const tx = Math.max(120, Math.min(this.stage.stageWidth - 120, owner.x + dir * Math.min(280, Math.max(130, dist))));
        this.jobSpecialFx.push({ kind: "overdueStamp", x: tx, y: this.stage.floorY, frame: 0, maxFrames: 28, color: "#dc2626" });
        this.emitSound("cashRegister");
        if (Math.abs(target.x - tx) <= 135) {
          const res = target.receiveHit({ ...cfg, damage: 14, knockback: 11, hitstun: 20, type: "overhead" }, dir, owner.stats.damageScale, this);
          if (res.hit && !res.blocked) {
            target.meter = Math.max(0, target.meter - 15);
            this.emitSound("hitHeavy");
            this.emitVoice(target, "heavy");
            this.emitEffect("block", target.x, target.y - 150, "#ef4444", 22);
            this.spawnCallout("-15% METER OVERDUE!", target.x, target.y - 300, "#f87171");
            this.shake = 12;
            this.matchStats[owner.slot].hits++;
          } else if (res.blocked) this.emitSound("block");
        }
      }
    }

    spawnNailBurst(owner, cfg, count = 3, isSuper = false) {
      // Bob's Paslode Laser Sightline on startup!
      this.jobSpecialFx.push({ kind: "paslodeLaser", startX: owner.x + owner.facing * 115, y: owner.y - 210, dir: owner.facing, frame: 0, maxFrames: 18, color: "#ef4444" });
      for (let i = 0; i < count; i++) {
        this._scheduleEvent(i * (isSuper ? 4 : 6), {
          type: "nailShot",
          ownerSlot: owner.slot,
          i,
          count,
          isSuper,
          cfg: { ...cfg }
        });
      }
    }

    spawnPackAttack(owner, cfg) {
      const startBase = owner.facing === 1 ? -110 : this.stage.stageWidth + 110;
      const offset = owner.facing === 1 ? -210 : 210;
      const superCfg = { ...cfg, damage: 15, chipDamage: 4, knockback: 14, launchY: -10.5, heavy: true, isSuper: true };
      ["hera", "bear"].forEach((dogName, idx) => {
        this.projectiles.push({
          owner,
          kind: "dogAssist",
          dogName,
          isSuper: true,
          facing: owner.facing,
          x: startBase + idx * offset,
          y: this.stage.floorY + (cfg.offsetY || -46),
          vx: owner.facing * 17.5,
          radius: 48,
          hasHit: false,
          age: idx * 8,
          cfg: superCfg
        });
      });
      this.emitSound("whistle");
      this.emitSound("bark");
      this._scheduleEvent(13, { type: "barkSound" });
    }

    spawnProjectile(owner, cfg) {
      if (cfg.kind === "dogAssist") {
        const dogName = this.dogToggle % 2 === 0 ? "hera" : "bear";
        this.dogToggle++;
        this.projectiles.push({
          owner,
          kind: "dogAssist",
          dogName,
          facing: owner.facing,
          x: owner.facing === 1 ? -130 : this.stage.stageWidth + 130,
          y: this.stage.floorY + (cfg.offsetY || -46),
          vx: owner.facing * cfg.speed,
          radius: cfg.radius || 42,
          hasHit: false,
          age: 0,
          cfg
        });
        this.jobSpecialFx.push({ kind: "barkRing", x: owner.x + owner.facing * 50, y: owner.y - 210, frame: 0, maxFrames: 18, color: "#facc15" });
        this.emitEffect("dust", owner.x, owner.y - 6, "#fde047", 12);
        this.emitSound("whistle");
        this.emitSound("bark");
        return;
      }

      if (cfg.kind === "spareParts") {
        // Bernie: Hurls vermiculite firebrick + stove glass in a high/low arc that shatters on impact!
        this.projectiles.push({
          owner,
          kind: "spareParts",
          facing: owner.facing,
          x: owner.x + owner.facing * (cfg.offsetX || 125),
          y: owner.y + (cfg.offsetY || -210),
          vx: owner.facing * (cfg.speed || 14),
          vy: -7.8,
          gravity: 0.42,
          radius: cfg.radius || 28,
          age: 0,
          cfg
        });
        this.emitSound("whooshHeavy");
        return;
      }

      if (
        cfg.kind === "firelog" ||
        cfg.kind === "cake" ||
        cfg.kind === "homewares" ||
        cfg.kind === "football" ||
        cfg.kind === "snowboardSlash" ||
        cfg.kind === "bbqSear" ||
        cfg.kind === "rulerYoghurt" ||
        cfg.kind === "stoveWave" ||
        cfg.kind === "invoiceSlash" ||
        cfg.kind === "carrot"
      ) {
        this.projectiles.push({
          owner,
          kind: cfg.kind,
          facing: owner.facing,
          x: owner.x + owner.facing * (cfg.offsetX || 130),
          y: owner.y + (cfg.offsetY || -185),
          vx: owner.facing * (cfg.speed || 15),
          radius: cfg.radius || 22,
          age: 0,
          cfg
        });
        this.emitSound(
          cfg.kind === "football"
            ? "kickBall"
            : cfg.kind === "firelog" || cfg.kind === "bbqSear" || cfg.kind === "stoveWave"
              ? "projectile"
              : "whooshHeavy"
        );
        return;
      }

      this.projectiles.push({
        owner,
        kind: "energy",
        facing: owner.facing,
        x: owner.x + owner.facing * (cfg.offsetX || 105),
        y: owner.y + (cfg.offsetY || -150),
        vx: owner.facing * cfg.speed,
        radius: cfg.radius || 16,
        age: 0,
        cfg
      });
      this.emitSound("projectile");
    }

    _updateProjectiles(p1, p2) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx;
        if (p.vy !== undefined) {
          p.y += p.vy;
          p.vy += p.gravity || 0.28;
          if (p.y > this.stage.floorY - 24) {
            p.y = this.stage.floorY - 24;
            p.vy = -Math.abs(p.vy) * 0.35;
          }
        }
        p.age = (p.age || 0) + 1;

        if (p.kind === "dogAssist" && p.age % 3 === 0) {
          this.emitEffect("dust", p.x - (p.facing || 1) * 32, this.stage.floorY - 6, "#fde047", 3);
        }
        if (p.kind === "spareParts" && p.y >= this.stage.floorY - 26 && p.age > 6) {
          this.emitEffect("block", p.x, this.stage.floorY - 20, "#e0f2fe", 18);
          this.emitEffect("dust", p.x, this.stage.floorY - 8, "#d6d3d1", 10);
          this.emitSound("panClang");
          this.projectiles.splice(i, 1);
          continue;
        }

        if (p.x < -180 || p.x > this.stage.stageWidth + 180) {
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.hasHit) continue;
        const target = p.owner === p1 ? p2 : p1;
        const hurt = target.getHurtbox();
        const box = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 };
        if (rectsOverlap(box, hurt)) {
          const facing = p.vx >= 0 ? 1 : -1;
          const res = target.receiveHit(p.cfg, facing, p.owner.stats.damageScale, this);
          if (res.hit) {
            if (res.parried) {
              this.hitstop = 8;
              this.shake = 7;
              this.matchStats[target.slot].blocks++;
              this.matchStats[target.slot].score += 600;
              target.meter = Math.min(100, target.meter + 14); // +18 in receiveHit + 14 = +32% total!
              this.emitEffect("block", p.x, p.y, "#fde047", 24);
              this.emitSound("panClang");
              if (p.kind !== "dogAssist" && !p.reflected) {
                // DEFLECT / REFLECT the projectile straight back at the attacker!
                p.owner = target;
                p.vx = -p.vx * 1.25;
                p.facing = -(p.facing || 1);
                p.reflected = true;
                this.spawnCallout("DEFLECTED!", target.x, target.y - 290, "#fde047");
                this.triggerDramaticSlowMo(14, 0.35, 1.08, p.x, p.y);
                if (this.callbacks.onAnnounce) this.callbacks.onAnnounce(["deflected"]);
                continue;
              } else {
                this.spawnCallout("PARRIED!", target.x, target.y - 290, "#fde047");
              }
            } else if (res.blocked) {
              // Big reward for blocking a 50% Special or 100% Ultimate!
              const bonusMeter = p.isSuper ? 20 : 10; // +14 in receiveHit = +24% Special / +34% Ultimate!
              target.meter = Math.min(100, target.meter + bonusMeter);
              this.matchStats[target.slot].blocks++;
              this.matchStats[target.slot].score += p.isSuper ? 500 : 350;
              this.emitEffect("block", p.x, p.y, "#67e8f9", 16);
              this.emitSound("block");
              this.spawnCallout(p.isSuper ? "SUPER GUARD!" : "GUARD BONUS!", target.x, target.y - 285, "#67e8f9");
            } else {
              p.owner.meter = Math.min(100, p.owner.meter + (p.isSuper ? 0 : 6));
              p.owner.comboCount++;
              p.owner.comboDamage += res.damage || 0;
              p.owner.comboTimer = 55;
              this.matchStats[p.owner.slot].hits++;
              this.matchStats[p.owner.slot].maxCombo = Math.max(this.matchStats[p.owner.slot].maxCombo, p.owner.comboCount);
              this.lastHitDamage = res.damage || 0;
              this.hitstop = 6;
              this.shake = p.kind === "stageProp" ? 13 : 8;
              const fxColor = p.kind === "cake" ? "#f472b6" : p.kind === "firelog" ? "#ff6b1a" : p.cfg.color || target.def.palette.blood;
              this.emitEffect("blood", p.x, p.y, fxColor, p.kind === "stageProp" ? 26 : 18);
              this.addFloorMark(target.x + (this._rand() - 0.5) * 44, p.kind === "firelog" || p.kind === "bbqSear" ? "#1c1917" : fxColor, 24);
              this.emitSound(p.kind === "cake" ? "splat" : p.kind === "stageProp" ? "hitHeavy" : "hit");
              if (p.isSuper || p.kind === "stageProp" || p.cfg?.heavy) {
                this.emitVoice(target, "heavy");
              } else if (this._rand() < 0.75) {
                this.emitVoice(target, "hit");
              }
              if (p.kind === "stageProp" && p.propStyle === "bowling") {
                this.spawnCallout("STRIKE!", target.x, target.y - 260, "#ec4899");
                this.emitSound("panClang");
                if (this.callbacks.onAnnounce) this.callbacks.onAnnounce(["strike"]);
              }
            }
          }
          if (p.kind === "dogAssist") {
            p.hasHit = true;
          } else {
            this.projectiles.splice(i, 1);
          }
        }
      }
    }

    _checkKO(p1, p2) {
      if (this.phase !== "FIGHT" || this.mode === "PRACTICE") return;
      if (p1.health > 0 && p2.health > 0) return;

      const winner = p1.health > 0 ? p1 : p2;
      const loser = winner === p1 ? p2 : p1;
      const impactX = (winner.x + loser.x) * 0.5;
      // Epic Tekken / SF6 Slow-Motion Knockout Hit-Freeze + Dramatic Zoom + Impact Burst!
      this.hitstop = 14;
      this.shake = 22;
      this.superFlash = 14;
      this.superFlashColor = "#ef4444";
      this.triggerDramaticSlowMo(74, 0.17, 1.28, impactX, loser.y - 175);
      this.emitEffect("fatalityBurst", loser.x, loser.y - 165, loser.def.palette.blood || "#b80f0a");
      this.emitEffect("block", loser.x, loser.y - 170, "#fef08a", 28);
      this.emitSound("hitHeavy");
      this.emitVoice(loser, "ko");

      const isMatchPoint = this.wins[winner.slot] + 1 >= this.roundsToWin;
      if (FG.Diag) {
        FG.Diag.log("KO", `winner=P${winner.slot + 1}(${winner.def.name},hp=${Math.round(winner.health)}) loser=P${loser.slot + 1}(${loser.def.name},hp=${Math.round(loser.health)}) matchPoint=${isMatchPoint} wins=[${this.wins.join(",")}]`);
      }
      if (isMatchPoint) {
        this.phase = "FINISH_HIM";
        this.finishWinnerSlot = winner.slot;
        this.finishLoserSlot = loser.slot;
        this.finishLockFrames = 75;
        this.phaseTimer = 330;
        this.projectiles = [];
        winner.state = "idle";
        winner.pose = "idle";
        winner.currentMove = null;
        winner.fatalityHoldFrames = 0;
        winner.vx = 0;
        loser.state = "dizzy";
        loser.fatalityHoldFrames = 0;
        loser.health = 1;
        loser.vx = 0;
        loser.vy = 0;
        loser.y = this.stage.floorY;
        const isHer = loser.def.pronoun === "her";
        this.emitBanner(isHer ? "FINISH HER!" : "FINISH HIM!", "", 75);
        this.emitSound(isHer ? "finishHer" : "finishHim");
      } else {
        const koDir = loser.x >= winner.x ? 1 : -1;
        loser.state = "dead";
        loser.vx = koDir * 10.5;
        loser.vy = -12.5;
        winner.state = "victory";
        this._finishRound(winner.slot, false);
      }
    }

    triggerPracticeFinishHim() {
      if (this.mode !== "PRACTICE" || this.fighters.length < 2) return;
      const [p1, p2] = this.fighters;
      this.phase = "FINISH_HIM";
      this.finishWinnerSlot = 0;
      this.finishLoserSlot = 1;
      this.finishLockFrames = 75;
      this.phaseTimer = 360;
      this.projectiles = [];
      p1.state = "idle";
      p1.pose = "idle";
      p1.currentMove = null;
      p1.vx = 0;
      p2.state = "dizzy";
      p2.health = 1;
      p2.vx = 0;
      p2.vy = 0;
      p2.y = this.stage.floorY;
      const isHer = p2.def.pronoun === "her";
      this.emitBanner(isHer ? "FINISH HER!" : "FINISH HIM!", "", 75);
      this.emitSound(isHer ? "finishHer" : "finishHim");
    }

    triggerFatality(winner, loser, useSecondary = false) {
      const fatDef = useSecondary && winner.def.fatality2 ? winner.def.fatality2 : winner.def.fatality;
      if (FG.Diag) FG.Diag.log("FATALITY", `winner=P${winner.slot + 1}(${winner.def.name}) loser=P${loser.slot + 1}(${loser.def.name}) eff=${fatDef.effect} sec=${useSecondary}`);
      this.phase = "FATALITY";
      this.phaseTimer = 145;
      this.fatalityColor = fatDef.color || "#b80f0a";
      winner.state = "fatality";
      winner.facing = loser.x >= winner.x ? 1 : -1;
      this.wins[winner.slot]++;
      this.matchStats[winner.slot].score += Math.round((useSecondary ? 25000 : 20000) * (this.diffMultiplier || 1));
      if (winner.slot === 0 && !this.suppressSideEffects && this.callbacks.onAchievementEvent) {
        this.callbacks.onAchievementEvent("fatality", { fighterId: winner.def.id, isAlt: !!useSecondary });
      }

      const eff = fatDef.effect;
      const stageW = this.stage.stageWidth;
      const margin = 125;

      // Compute ideal cinematic framing distance for this Fatality
      const meleeEffects = new Set(["fryingPan", "yoghurtScoop"]);
      const wideEffects = new Set([
        "forklift", "motorbike", "avalancheDrop", "packAttackFatality",
        "nailPinup", "penaltyKick", "paradiseVolley", "zoomiesStampede"
      ]);
      const idealDist = meleeEffects.has(eff) ? 215 : wideEffects.has(eff) ? 440 : 380;
      const curSide = winner.x <= loser.x ? -1 : 1; // -1 = winner is left of loser, +1 = right
      let targetX = loser.x + curSide * idealDist;
      // If winner's side is too cramped against the wall, check if the opposite side has much more room
      if (targetX < margin || targetX > stageW - margin) {
        const clampedCur = Math.max(margin, Math.min(stageW - margin, targetX));
        const altX = Math.max(margin, Math.min(stageW - margin, loser.x - curSide * idealDist));
        targetX = Math.abs(altX - loser.x) > Math.abs(clampedCur - loser.x) + 60 ? altX : clampedCur;
      }

      const needsWalk = Math.abs(winner.x - targetX) > 28;
      const finalWinnerX = needsWalk ? targetX : winner.x;
      const dir = loser.x >= finalWinnerX ? 1 : -1;

      let cin = null;
      if (eff === "forklift") {
        cin = { type: "forklift", dir, x: dir === 1 ? -180 : stageW + 180, y: this.stage.floorY, forkLiftY: 0, stage: "approach", frame: 0 };
        this.emitSound("engineRev");
      } else if (eff === "motorbike") {
        cin = { type: "motorbike", dir, x: dir === 1 ? -220 : stageW + 220, y: this.stage.floorY, stage: "approach", frame: 0 };
        this.emitSound("motoRev");
      } else if (eff === "flueDrop") {
        cin = { type: "flueDrop", x: loser.x, y: this.stage.floorY, dropY: -360, stage: "lock", frame: 0 };
      } else if (eff === "cakeDrop" || eff === "homewaresDrop") {
        cin = { type: eff, x: loser.x, y: this.stage.floorY, dropY: -300, stage: "drop", frame: 0 };
        if (eff === "cakeDrop") this.emitSound("cashRegister");
      } else if (eff === "fryingPan") {
        cin = { type: "fryingPan", dir, x: loser.x, y: this.stage.floorY, angle: -1.65, stage: "swing", frame: 0 };
        this.emitSound("whooshHeavy");
      } else if (eff === "ctrlAltDelete") {
        cin = { type: "ctrlAltDelete", x: loser.x, y: this.stage.floorY, stage: "lock", frame: 0 };
      } else if (eff === "avalancheDrop") {
        cin = { type: "avalancheDrop", dir, x: dir === 1 ? -240 : stageW + 240, y: this.stage.floorY, stage: "approach", frame: 0 };
        this.emitSound("whooshHeavy");
      } else if (eff === "bigGreenEgg") {
        cin = { type: "bigGreenEgg", x: loser.x, y: this.stage.floorY, dropY: -320, stage: "drop", frame: 0 };
      } else if (eff === "yoghurtScoop") {
        cin = { type: "yoghurtScoop", dir, x: loser.x, y: this.stage.floorY, progress: 0, stage: "swing", frame: 0 };
        this.emitSound("whooshHeavy");
      } else if (eff === "writtenOff") {
        cin = { type: "writtenOff", x: loser.x, y: this.stage.floorY, dropY: -360, stage: "lock", frame: 0 };
      } else if (eff === "finalAudit") {
        cin = { type: "finalAudit", x: loser.x, y: this.stage.floorY, dropY: -340, stage: "lock", frame: 0 };
      } else if (eff === "chandelierDrop") {
        cin = { type: "chandelierDrop", x: loser.x, y: this.stage.floorY, dropY: -360, stage: "lock", frame: 0 };
      } else if (eff === "packAttackFatality") {
        cin = { type: "packAttackFatality", leftX: -120, rightX: stageW + 120, y: this.stage.floorY, stage: "approach", frame: 0 };
      } else if (eff === "stoveKick") {
        cin = { type: "stoveKick", dir, x: finalWinnerX + dir * 110, y: this.stage.floorY, dropY: -280, stage: "drop", frame: 0 };
      } else if (eff === "bsod" || eff === "accountFrozen") {
        cin = { type: eff, x: loser.x, y: this.stage.floorY, stage: "freeze", frame: 0 };
      } else if (eff === "nailPinup") {
        cin = { type: "nailPinup", dir, startX: finalWinnerX, x: loser.x, y: this.stage.floorY, boardY: -360, color: fatDef.color, stage: "dropBoard", frame: 0, pinFrame: 0 };
      } else if (eff === "penaltyKick" || eff === "paradiseVolley" || eff === "zoomiesStampede") {
        cin = { type: eff, dir, startX: finalWinnerX, x: loser.x, y: this.stage.floorY, color: fatDef.color, stage: "rush", frame: 0 };
      } else if (eff === "viralRain" || eff === "toolboxStorm" || eff === "clearanceStamp" || eff === "postmanDelivery") {
        cin = { type: eff, x: loser.x, y: this.stage.floorY, dropY: -340, color: fatDef.color, stage: "drop", frame: 0 };
      }

      if (needsWalk) {
        winner.state = "walk";
        this.fatalityReposition = { targetX, frames: 0, maxFrames: 30 };
        this.fatalityCinematic = null;
        this._pendingFatalityCinematic = cin;
      } else {
        this.fatalityReposition = null;
        this._pendingFatalityCinematic = null;
        this.fatalityCinematic = cin;
      }

      // True Mortal Kombat pacing: keep the arena 100% unobstructed during the Fatality!
      // Announce the Fatality name now, then slam the big "FATALITY!" banner AFTER the kill finishes.
      this.activeFatalityMeta = {
        title: useSecondary ? "FATALITY II!" : "FATALITY!",
        sub: `${winner.def.name} — ${fatDef.name}`
      };
      this.spawnCallout(fatDef.name.toUpperCase(), winner.x, winner.y - 315, fatDef.color || "#fde047");
      const fatClips = {
        forklift: "forklift_certified",
        flueDrop: "flue_drop",
        ctrlAltDelete: "ctrl_alt_delete",
        fryingPan: "frying_pan",
        cakeDrop: "oven_fresh_finish",
        homewaresDrop: "homewares_avalanche",
        avalancheDrop: "avalanche_drop",
        bigGreenEgg: "low_and_slow",
        yoghurtScoop: "yoghurt_scoop",
        writtenOff: "written_off",
        finalAudit: "final_audit",
        postmanDelivery: "special_delivery",
        zoomiesStampede: "zoomies_stampede",
        packAttackFatality: "pack_attack",
        bsod: "bsod",
        nailPinup: "nail_pinup",
        chandelierDrop: "scaffolding_hazard",
        stoveKick: "i_dont_do_stoves",
        penaltyKick: "penalty_shootout",
        viralRain: "going_viral",
        paradiseVolley: "paradise_volley",
        toolboxStorm: "toolbox_avalanche",
        clearanceStamp: "clearance_sale",
        accountFrozen: "account_frozen"
      };
      if (fatClips[eff] && this.callbacks.onAnnounce) {
        this.callbacks.onAnnounce([fatClips[eff]]);
      } else {
        this.emitSound("gong");
      }
    }

    _finishRound(winSlot, alreadyCounted) {
      if (!alreadyCounted) this.wins[winSlot]++;
      const winner = this.fighters[winSlot];
      const flawless = !winner.tookDamageThisRound && winner.health >= winner.maxHealth;
      const hpBonus = Math.round((winner.health / winner.maxHealth) * 10000);
      const timeBonus = this.roundTime * 100;
      const flawlessBonus = flawless ? 15000 : 0;
      this.matchStats[winSlot].score += Math.round((hpBonus + timeBonus + flawlessBonus) * (this.diffMultiplier || 1));

      this.phase = "ROUND_END";
      this.phaseTimer = 140;
      this.roundEndElapsed = 0;
      if (FG.Diag) {
        FG.Diag.log("ROUND", `END winner=P${winSlot + 1}(${winner.def.name}) flawless=${flawless} wins=[${this.wins.join(",")}]`);
      }
      this.emitBanner(`${winner.def.name} WINS`, flawless ? "FLAWLESS VICTORY!" : `ROUND ${this.round}`, 120);
      this.emitSound("ko");
      if (!this.suppressSideEffects && this.callbacks.onRoundWin) this.callbacks.onRoundWin(winner, flawless);
      this.emitHud();
    }

    _updateCamera() {
      if (this.fighters.length < 2) return;
      const mid = (this.fighters[0].x + this.fighters[1].x) * 0.5;
      this.cameraX += (mid - this.cameraX) * 0.12;
    }

    addFloorMark(x, color = "#7f1d1d", size = 18) {
      if (this.floorMarks.length > 42) this.floorMarks.shift();
      // Deterministic satellite splatter blobs for organic AAA floor marks (no flat circles!)
      const blobs = [];
      const count = 4 + Math.floor(this._rand() * 4);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (this._rand() - 0.5) * 0.7;
        const dist = size * (0.35 + this._rand() * 0.75);
        blobs.push({
          ox: Math.cos(ang) * dist,
          oy: Math.sin(ang) * dist * 0.24,
          rx: size * (0.22 + this._rand() * 0.32),
          ry: Math.max(2, size * (0.06 + this._rand() * 0.08))
        });
      }
      this.floorMarks.push({
        x,
        y: this.stage.floorY + (this._rand() - 0.5) * 14,
        rx: size * (0.85 + this._rand() * 0.5),
        ry: Math.max(4, size * (0.19 + this._rand() * 0.09)),
        color,
        alpha: 0.32 + this._rand() * 0.16,
        blobs
      });
    }

    spawnCallout(text, x, y, color = "#fde047") {
      this.callouts.push({ text, x, y, color, life: 48, maxLife: 48 });
    }

    emitSound(name) { if (!this.suppressSideEffects && this.callbacks.onSound) this.callbacks.onSound(name); }
    emitVoice(fighter, kind) { if (!this.suppressSideEffects && this.callbacks.onVoice) this.callbacks.onVoice(fighter, kind); }
    emitOptionalClip(clipName) { if (!this.suppressSideEffects && this.callbacks.onOptionalClip) this.callbacks.onOptionalClip(clipName); }
    maybeTriggerToasty(chance = 0.3) {
      if (this.phase !== "FIGHT" || this.simFrame - this.lastToastyFrame < 720) return;
      if (this._rand() < chance) {
        this.lastToastyFrame = this.simFrame;
        if (!this.suppressSideEffects && this.callbacks.onToasty) this.callbacks.onToasty();
      }
    }
    emitEffect(type, x, y, color, count) { if (!this.suppressSideEffects && this.callbacks.onEffect) this.callbacks.onEffect(type, x, y, color, count); }
    emitBanner(title, subtitle, duration) { if (!this.suppressSideEffects && this.callbacks.onBanner) this.callbacks.onBanner(title, subtitle, duration); }
    emitHud() { if (!this.suppressSideEffects && this.callbacks.onHudUpdate) this.callbacks.onHudUpdate(this); }
  }

  FG.FightEngine = FightEngine;
})(window.FightGame);
