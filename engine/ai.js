// Pure AI Controller — outputs the same normalized input format as InputManager.
window.FightGame = window.FightGame || {};

(function (FG) {
  const PROFILES = {
    novice: {
      reactionFrames: 14,
      attackCooldown: 28,
      reactChance: 0.18,
      blockChance: 0.16,
      mixupRead: 0.25,
      parryChance: 0.0,
      throwTechChance: 0.0,
      dashStrikeChance: 0.0,
      aggro: 0.035,
      comboChance: 0.18,
      specialChance: 0.012,
      ultimateChance: 0.015,
      jumpInChance: 0.0,
      flairChance: 0.08
    },
    easy: {
      reactionFrames: 12,
      attackCooldown: 22,
      reactChance: 0.28,
      blockChance: 0.25,
      mixupRead: 0.38,
      parryChance: 0.0,
      throwTechChance: 0.05,
      dashStrikeChance: 0.0,
      aggro: 0.048,
      comboChance: 0.30,
      specialChance: 0.018,
      ultimateChance: 0.024,
      jumpInChance: 0.006,
      flairChance: 0.14
    },
    medium: {
      reactionFrames: 10,
      attackCooldown: 17,
      reactChance: 0.38,
      blockChance: 0.35,
      mixupRead: 0.50,
      parryChance: 0.02,
      throwTechChance: 0.12,
      dashStrikeChance: 0.005,
      aggro: 0.062,
      comboChance: 0.44,
      specialChance: 0.025,
      ultimateChance: 0.034,
      jumpInChance: 0.010,
      flairChance: 0.20
    },
    tough: {
      reactionFrames: 8,
      attackCooldown: 13,
      reactChance: 0.48,
      blockChance: 0.44,
      mixupRead: 0.58,
      parryChance: 0.04,
      throwTechChance: 0.20,
      dashStrikeChance: 0.009,
      aggro: 0.074,
      comboChance: 0.54,
      specialChance: 0.032,
      ultimateChance: 0.044,
      jumpInChance: 0.014,
      flairChance: 0.26
    },
    hard: {
      reactionFrames: 6,
      attackCooldown: 9,
      reactChance: 0.60,
      blockChance: 0.54,
      mixupRead: 0.68,
      parryChance: 0.07,
      throwTechChance: 0.30,
      dashStrikeChance: 0.014,
      aggro: 0.088,
      comboChance: 0.66,
      specialChance: 0.040,
      ultimateChance: 0.058,
      jumpInChance: 0.018,
      flairChance: 0.32
    },
    boss: {
      reactionFrames: 5,
      attackCooldown: 6,
      reactChance: 0.72,
      blockChance: 0.64,
      mixupRead: 0.76,
      parryChance: 0.11,
      throwTechChance: 0.42,
      dashStrikeChance: 0.018,
      aggro: 0.105,
      comboChance: 0.76,
      specialChance: 0.050,
      ultimateChance: 0.075,
      jumpInChance: 0.024,
      flairChance: 0.40
    }
  };

  function makeEmptyInput() {
    const held = {
      left: false, right: false, up: false, down: false, block: false,
      punch: false, lowPunch: false, kick: false, lowKick: false,
      special: false, throwBtn: false, dashBtn: false
    };
    return { held, pressed: { ...held } };
  }

  class AIController {
    constructor(difficulty = "medium") {
      this.setDifficulty(difficulty);
      this.holdBlockFrames = 0;
      this.crouchBlock = false;
      this.decisionCooldown = 0;
      this.moveIntent = 0; // -1 left, 0 stop, 1 right
      this.comboDelay = 0;
      this.comboCommitted = false;
      this.lastFlowStep = -1;
      this.jumpKickDone = false;
      this._throwTechRolled = false;
      this._throwTechDelay = -1;
      this._pendingDashStrike = 0;
      this._lastBlockedMoveRef = null;
      this._lastOppStateFrame = -1;
      this._attackBlockRolled = false;
      this._lastBlockedProjRef = null;
      this._antiAirRolled = false;
      this._lastPunishMoveRef = null;
      this._punishRolled = false;
      this.attackCooldown = 0;
      this._wasAttacking = false;
      this._ultReadyDelay = -1;
    }

    setDifficulty(diff) {
      this.difficulty = PROFILES[diff] ? diff : "medium";
      this.profile = PROFILES[this.difficulty];
    }

    thinkPractice(self, opponent, game, dummyMode) {
      const out = makeEmptyInput();
      if (dummyMode === "stand") return out;
      if (dummyMode === "block") {
        out.held.block = true;
        return out;
      }
      if (dummyMode === "jump") {
        if (self.isGrounded() && self.stateFrame > 25) out.pressed.up = true;
        return out;
      }
      if (dummyMode === "light") {
        const prev = this.profile;
        this.profile = {
          reactionFrames: 12,
          attackCooldown: 24,
          reactChance: 0.25,
          blockChance: 0.24,
          mixupRead: 0.40,
          parryChance: 0.0,
          throwTechChance: 0.0,
          dashStrikeChance: 0.0,
          aggro: 0.032,
          comboChance: 0.30,
          specialChance: 0.010,
          ultimateChance: 0.02,
          jumpInChance: 0.006,
          flairChance: 0.12
        };
        const res = this.think(self, opponent, game);
        this.profile = prev;
        return res;
      }
      return out;
    }

    think(self, opponent, game) {
      const { held, pressed } = makeEmptyInput();
      if (!opponent) return { held, pressed };

      const dx = opponent.x - self.x;
      const dist = Math.abs(dx);
      const towardLeft = dx < 0;
      const forwardKey = towardLeft ? "left" : "right";
      const backKey = towardLeft ? "right" : "left";

      // Track post-attack breathing room & Ultimate hesitation window
      if (self.state === "attack" || self.state === "special") {
        this._wasAttacking = true;
      } else if (this._wasAttacking && self.canAct()) {
        this._wasAttacking = false;
        const baseCd = this.profile.attackCooldown ?? 14;
        this.attackCooldown = Math.max(0, Math.round(baseCd * (0.8 + Math.random() * 0.4)));
      }
      if (this.attackCooldown > 0 && self.canAct()) {
        this.attackCooldown--;
      }
      if (self.meter >= 100) {
        if (this._ultReadyDelay < 0) {
          this._ultReadyDelay = 24 + Math.floor(Math.random() * 48); // 0.4s-1.2s human hesitation
        } else if (this._ultReadyDelay > 0) {
          this._ultReadyDelay--;
        }
      } else {
        this._ultReadyDelay = -1;
      }

      // 1) NATURAL 3-HIT FLOW COMBO CHAINING (runs while self.state === "attack"!)
      if (
        self.state === "attack" &&
        self.isGrounded() &&
        self.currentMove &&
        self.moveHasHit &&
        !self.lastMoveBlocked &&
        self.flowStep < 2 &&
        dist < 225
      ) {
        if (this.lastFlowStep !== self.flowStep) {
          this.lastFlowStep = self.flowStep;
          this.comboCommitted = Math.random() < this.profile.comboChance;
          // Human-like 2..5 frame rhythm delay before pressing next chain hit
          this.comboDelay = 2 + Math.floor(Math.random() * 4);
        }
        if (this.comboCommitted && self.stateFrame >= self.currentMove.startup + this.comboDelay) {
          this.comboCommitted = false;
          const r = Math.random();
          if (self.flowStep === 0) {
            // Hit 1 -> Hit 2: High/Low mix-up rhythm!
            if (self.currentMove === FG.DATA.MOVES.lowPunch) {
              if (r < 0.45) pressed.lowKick = true;
              else if (r < 0.80) pressed.punch = true;
              else pressed.kick = true;
            } else if (self.currentMove === FG.DATA.MOVES.lowKick) {
              if (r < 0.45) pressed.punch = true;
              else if (r < 0.80) pressed.lowPunch = true;
              else pressed.kick = true;
            } else {
              if (r < 0.42) pressed.lowKick = true;
              else if (r < 0.78) pressed.lowPunch = true;
              else pressed.kick = true;
            }
          } else {
            // Hit 2 -> Hit 3 Finisher: Combo Finisher, Sweep, Uppercut, or High Kick!
            if (r < 0.36) {
              pressed.punch = true; // Triggers comboFinisher!
            } else if (r < 0.64) {
              held.down = true;
              pressed.kick = true; // Sweep knockdown!
            } else if (r < 0.88) {
              held.down = true;
              pressed.punch = true; // Uppercut launch!
            } else {
              pressed.kick = true;
            }
          }
          return { held, pressed };
        }
        return { held, pressed };
      } else if (self.state !== "attack") {
        this.lastFlowStep = -1;
        this.comboCommitted = false;
      }

      // 2) AIRBORNE JUMP-IN ATTACKS (Jump High Kick vs Jump Dive Kick!)
      if (!self.isGrounded()) {
        if (self.state === "jump" && !this.jumpKickDone && dist < 210 && self.vy > -3.5) {
          this.jumpKickDone = true;
          if (Math.random() < 0.48) {
            pressed.lowKick = true; // Jump Dive Kick!
          } else {
            pressed.kick = true; // Jump High Kick!
          }
        }
        return { held, pressed };
      }
      this.jumpKickDone = false;

      // 2B) THROW TECH (THROW BREAK!) during the 8-frame grab window on Medium+
      if (self.state === "grabbed") {
        if (!this._throwTechRolled) {
          this._throwTechRolled = true;
          const techChance = this.profile.throwTechChance || 0;
          this._throwTechDelay = Math.random() < techChance ? 3 + Math.floor(Math.random() * 4) : -1;
        }
        if (this._throwTechDelay > 0) {
          this._throwTechDelay--;
        } else if (this._throwTechDelay === 0) {
          this._throwTechDelay = -1;
          pressed.throwBtn = true;
        }
        return { held, pressed };
      } else {
        this._throwTechRolled = false;
        this._throwTechDelay = -1;
      }

      if (!self.canAct()) {
        this._pendingDashStrike = 0;
        return { held, pressed };
      }

      // 2C) Complete a queued Signature Dash Strike (Forward Dash -> High Punch!)
      if (this._pendingDashStrike > 0 && self.dashFrames > 0) {
        this._pendingDashStrike--;
        if (this._pendingDashStrike === 0) {
          pressed.punch = true;
        }
        return { held, pressed };
      } else {
        this._pendingDashStrike = 0;
      }

      // 3) During Finish Him, briefly pause menacingly then execute Fatality 1 or Secret Fatality 2!
      if (game.phase === "FINISH_HIM" && opponent.state === "dizzy") {
        if (!this._aiFatalityChosen) {
          this._aiFatalityChosen = Math.random() < 0.35 ? "fat2" : "fat1";
          this._aiFatalityDelay = 20;
        }
        if (this._aiFatalityDelay > 0) {
          this._aiFatalityDelay--;
          return { held, pressed };
        }
        if (this._aiFatalityChosen === "fat2") {
          // Trigger Secondary Fatality (Down + Special)
          held.down = true;
          held.special = true;
          pressed.special = true;
        } else {
          // Trigger Primary Fatality: hold Special for 1 frame, then release next frame!
          if (!self.fatalityHoldFrames) {
            held.special = true;
            pressed.special = true;
          }
        }
        return { held, pressed };
      } else {
        this._aiFatalityChosen = null;
      }

      // 4) REACTIVE BLOCKING (Once per incoming attack + human reactionFrames floor!)
      if (this.holdBlockFrames > 0) {
        this.holdBlockFrames--;
        held.block = true;
        if (this.crouchBlock) held.down = true;
        return { held, pressed };
      }

      const oppMove = opponent.currentMove;
      const oppAttacking =
        (opponent.state === "attack" || opponent.state === "special") &&
        oppMove &&
        opponent.stateFrame < oppMove.startup + oppMove.active + 2 &&
        dist < 255;

      if (oppAttacking) {
        if (oppMove !== this._lastBlockedMoveRef || opponent.stateFrame < this._lastOppStateFrame) {
          this._lastBlockedMoveRef = oppMove;
          this._attackBlockRolled = false;
        }
        this._lastOppStateFrame = opponent.stateFrame;
      } else {
        this._lastBlockedMoveRef = null;
        this._lastOppStateFrame = -1;
        this._attackBlockRolled = false;
      }

      const incomingProjObj = game.projectiles.find(
        (p) =>
          p.owner !== self &&
          Math.abs(p.x - self.x) < 210 &&
          ((p.vx > 0 && p.x < self.x) || (p.vx < 0 && p.x > self.x))
      );
      if (!incomingProjObj) {
        this._lastBlockedProjRef = null;
      }

      const reactFloor = this.profile.reactionFrames ?? 8;
      const canReactMelee = oppAttacking && !this._attackBlockRolled && opponent.stateFrame >= reactFloor;
      const canReactProj =
        !!incomingProjObj &&
        incomingProjObj !== this._lastBlockedProjRef &&
        (incomingProjObj.age || 0) >= Math.max(2, Math.floor(reactFloor * 0.5));

      if (canReactMelee || canReactProj) {
        if (canReactMelee) this._attackBlockRolled = true;
        if (canReactProj) this._lastBlockedProjRef = incomingProjObj;

        // Slight guard awareness bump if opponent is chaining a flow combo (still rolled ONCE per hit!)
        const flowPressureBoost = opponent.flowStep > 0 ? 1.15 : 1.0;
        const effectiveBlockChance = Math.min(0.85, this.profile.blockChance * flowPressureBoost);
        if (Math.random() < effectiveBlockChance) {
          // Decide High vs Low guard cleanly based on mixupRead
          let wantCrouch = false;
          if (canReactMelee && oppMove) {
            if (oppMove.type === "low") {
              wantCrouch = Math.random() < this.profile.mixupRead;
            } else if (oppMove.type === "overhead") {
              wantCrouch = Math.random() > this.profile.mixupRead;
            } else {
              wantCrouch = Math.random() < 0.28;
            }
          }
          // Occasional Just-Parry tap on higher tiers (short block tap instead of long turtle)
          const tryParry =
            Math.random() < this.profile.parryChance &&
            (canReactProj || (canReactMelee && oppMove && opponent.stateFrame >= Math.max(1, oppMove.startup - 3)));
          this.crouchBlock = wantCrouch;
          this.holdBlockFrames = tryParry ? 4 : 11 + Math.floor(Math.random() * 6);
          held.block = true;
          if (tryParry) pressed.block = true; // Only grant Just-Parry window when tier intentionally parries!
          if (wantCrouch) held.down = true;
          return { held, pressed };
        }
      }

      // 5) ANTI-AIR UPPERCUT (rolled ONCE per opponent jump!)
      if (opponent.isGrounded()) {
        this._antiAirRolled = false;
      } else if (dist < 185 && !this._antiAirRolled) {
        this._antiAirRolled = true;
        if (Math.random() < this.profile.reactChance * 0.72) {
          held.down = true;
          pressed.punch = true;
          return { held, pressed };
        }
      }

      // 6) RESPECT WAKEUP INVULNERABILITY (don't mindlessly mash into invuln frames)
      if (opponent.invulnFrames > 2 && dist < 195) {
        held[backKey] = true;
        return { held, pressed };
      }

      // 7) WHIFF PUNISH! (rolled ONCE per opponent recovery phase!)
      const oppRecovering =
        opponent.state === "attack" &&
        oppMove &&
        opponent.stateFrame >= oppMove.startup + oppMove.active &&
        dist < 225;
      if (!oppRecovering) {
        this._punishRolled = false;
        this._lastPunishMoveRef = null;
      } else if (!this._punishRolled || oppMove !== this._lastPunishMoveRef) {
        this._punishRolled = true;
        this._lastPunishMoveRef = oppMove;
        if (Math.random() < this.profile.reactChance * 0.78) {
          if (dist > 155) {
            held[backKey] = true;
            pressed.punch = true; // Counter Haymaker lunge punish!
          } else {
            pressed.lowPunch = true; // Fast 6f starter into Flow Combo!
          }
          return { held, pressed };
        }
      }

      // 8) PROACTIVE 100% ULTIMATE & 50% JOB-ROLE SPECIAL USAGE (range-aware, gated by attackCooldown + Ult hesitation!)
      if (this.attackCooldown <= 0 && opponent.state !== "knockdown" && opponent.invulnFrames === 0) {
        if (
          self.meter >= 100 &&
          this._ultReadyDelay === 0 &&
          dist > 130 &&
          dist < 560 &&
          Math.random() < this.profile.ultimateChance
        ) {
          pressed.special = true;
          return { held, pressed };
        }
        if (self.meter >= 50 && self.meter < 100) {
          const spKind = self.def.specials?.projectile?.projectile?.kind || "";
          const isCloseSp = spKind === "cushionCounter" || spKind === "ringLightFlash" || spKind === "overdueStamp";
          const isMidSp = spKind === "stoveRopeWhip" || spKind === "rulerSnap" || spKind === "zoomieCrossUp" || spKind === "cadWireframeLock" || spKind === "bgeEruption";
          const inRange = isCloseSp
            ? (spKind === "cushionCounter" ? (oppAttacking && dist < 210) : dist >= 105 && dist <= 290)
            : isMidSp
              ? dist >= 155 && dist <= 420
              : dist >= 195;
          if (inRange && Math.random() < this.profile.specialChance * (spKind === "cushionCounter" ? 2.8 : 1.15)) {
            pressed.special = true;
            return { held, pressed };
          }
        }
      }

      // 9) SPACING & NEUTRAL MOVEMENT
      if (this.decisionCooldown > 0) {
        this.decisionCooldown--;
      } else {
        this.decisionCooldown = 10 + Math.floor(Math.random() * 14);
        if (dist > 220) {
          this.moveIntent = towardLeft ? -1 : 1;
        } else if (dist < 130) {
          this.moveIntent = Math.random() < 0.35 ? (towardLeft ? 1 : -1) : 0;
        } else {
          this.moveIntent = Math.random() < 0.45 ? 0 : (towardLeft ? -1 : 1);
        }
      }

      if (this.moveIntent === -1) held.left = true;
      if (this.moveIntent === 1) held.right = true;

      // 10) OCCASIONAL SIGNATURE DASH STRIKE & JUMP-IN PRESSURE from mid-range (gated by attackCooldown!)
      if (this.attackCooldown > 0) {
        return { held, pressed };
      }
      if (
        dist >= 195 &&
        dist <= 345 &&
        self.dashFrames === 0 &&
        opponent.isGrounded() &&
        opponent.state !== "knockdown" &&
        opponent.invulnFrames === 0 &&
        Math.random() < (this.profile.dashStrikeChance || 0)
      ) {
        held[forwardKey] = true;
        pressed.dashBtn = true;
        this._pendingDashStrike = 3;
        return { held, pressed };
      }
      if (
        dist >= 205 &&
        dist <= 325 &&
        opponent.isGrounded() &&
        opponent.state !== "attack" &&
        Math.random() < this.profile.jumpInChance
      ) {
        held[forwardKey] = true;
        pressed.up = true;
        return { held, pressed };
      }

      // 11) CLOSE & MID-RANGE OFFENSE (Full 4-Button + Flair + Anti-Turtle Throw/Overhead!)
      if (dist < 215 && Math.random() < this.profile.aggro) {
        // Punish turtling blockers with Throw or Overhead Roundhouse!
        if (opponent.state === "block" && Math.random() < this.profile.reactChance * 0.75) {
          if (dist < 145 && Math.random() < 0.58) {
            pressed.throwBtn = true;
          } else {
            held.left = false;
            held.right = false;
            held[backKey] = true;
            pressed.kick = true; // Back+Kick Overhead Roundhouse!
          }
          return { held, pressed };
        }

        // Flair moves at mid-close range
        if (dist >= 145 && dist <= 215 && Math.random() < this.profile.flairChance) {
          held.left = false;
          held.right = false;
          held[backKey] = true;
          if (Math.random() < 0.55) {
            pressed.punch = true; // Counter Haymaker!
          } else {
            pressed.kick = true; // Overhead Roundhouse!
          }
          return { held, pressed };
        }

        // Standard close-range starters (many feed directly into 3-Hit Flow Combos!)
        const r = Math.random();
        if (r < 0.24) {
          pressed.lowPunch = true;
        } else if (r < 0.46) {
          pressed.lowKick = true;
        } else if (r < 0.66) {
          pressed.punch = true;
        } else if (r < 0.80) {
          pressed.kick = true;
        } else if (r < 0.89) {
          held.down = true;
          pressed.kick = true; // Sweep
        } else if (r < 0.95) {
          held.down = true;
          pressed.punch = true; // Uppercut
        } else {
          pressed.throwBtn = true;
        }
      }

      return { held, pressed };
    }
  }

  FG.AIController = AIController;
})(window.FightGame);
