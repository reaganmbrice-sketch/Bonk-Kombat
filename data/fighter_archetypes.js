// Phase 4 — Fighter archetypes, passives, move overrides, command normals and Back+Special data.
// Pure data (rollback-safe: all runtime state lives on Fighter and is saved in saveState()).
window.FightGame = window.FightGame || {};
window.FightGame.DATA = window.FightGame.DATA || {};
window.FightGame.DATA.ARCHETYPES = {
 "chris": {
  "archetype": "Heavy Bruiser / Corner Bully",
  "passive": {
   "id": "forkliftTorque",
   "name": "Forklift Torque",
   "summary": "+20% chip damage on heavy/command attacks and +22% knockback toward stage corners for easier Wall Bounces.",
   "params": {
    "heavyChipMult": 1.2,
    "cornerKnockbackBonus": 1.22
   }
  },
  "moveOverrides": {
   "highPunch": {
    "damage": 7,
    "knockback": 10
   },
   "uppercut": {
    "damage": 16,
    "knockback": 15,
    "hitbox": {
     "x": 26,
     "y": -355,
     "w": 134,
     "h": 200
    }
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Pallet Shoulder Barge",
    "pose": "punch_high",
    "type": "mid",
    "startup": 9,
    "active": 6,
    "recovery": 16,
    "damage": 14,
    "chipDamage": 4,
    "hitstun": 26,
    "blockstun": 14,
    "knockback": 22,
    "launchY": -7.5,
    "knockdown": true,
    "heavy": true,
    "armorHits": 1,
    "advanceVx": 11.5,
    "meterGain": 11,
    "hitbox": {
     "x": 24,
     "y": -275,
     "w": 162,
     "h": 140
    }
   },
   "fwdHK": {
    "name": "Steel-Toe Boot",
    "pose": "kick_high",
    "type": "mid",
    "startup": 8,
    "active": 5,
    "recovery": 14,
    "damage": 12,
    "chipDamage": 3,
    "hitstun": 22,
    "blockstun": 13,
    "knockback": 19,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 6.5,
    "meterGain": 10,
    "hitbox": {
     "x": 28,
     "y": -230,
     "w": 176,
     "h": 92
    }
   }
  },
  "backSpecial": {
   "name": "Guard Whistle",
   "meterCost": 25,
   "cooldownFrames": 90,
   "pose": "parry",
   "startup": 5,
   "active": 16,
   "recovery": 12,
   "effect": "armorBrace",
   "summary": "Brief armored stance (1-hit armor) that hops back slightly and calls Hera/Bear bark shockwave to push close pressure away.",
   "pushback": 18,
   "damage": 7,
   "hitbox": {
    "x": 18,
    "y": -250,
    "w": 148,
    "h": 170
   }
  },
  "naturalStringNote": "LP -> LP -> fwd+HP (corner carry into Wall Bounce!)"
 },
 "reagan": {
  "archetype": "Tactical Zoner / Raiden Trickster",
  "passive": {
   "id": "cadPrecision",
   "name": "CAD Precision",
   "summary": "Counter Hits deal +15% bonus damage and restore +8% extra meter.",
   "params": {
    "counterDamageMult": 1.15,
    "counterMeterBonus": 8
   }
  },
  "moveOverrides": {
   "highPunch": {
    "startup": 4,
    "hitbox": {
     "x": 28,
     "y": -292,
     "w": 164,
     "h": 48
    }
   },
   "lowKick": {
    "hitbox": {
     "x": 28,
     "y": -115,
     "w": 170,
     "h": 52
    }
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Flue Palm Thrust",
    "pose": "special",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 12,
    "chipDamage": 2,
    "hitstun": 22,
    "blockstun": 12,
    "knockback": 16,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 7.0,
    "meterGain": 10,
    "hitbox": {
     "x": 30,
     "y": -255,
     "w": 178,
     "h": 82
    }
   },
   "fwdHK": {
    "name": "Draft Sweep Kick",
    "pose": "sweep",
    "type": "low",
    "startup": 8,
    "active": 6,
    "recovery": 16,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 26,
    "blockstun": 11,
    "knockback": 10,
    "launchY": -9.0,
    "knockdown": true,
    "heavy": false,
    "advanceVx": 6.0,
    "meterGain": 9,
    "hitbox": {
     "x": 26,
     "y": -78,
     "w": 186,
     "h": 56
    }
   }
  },
  "backSpecial": {
   "name": "CAD Blink",
   "meterCost": 25,
   "cooldownFrames": 85,
   "pose": "special",
   "startup": 7,
   "active": 2,
   "recovery": 11,
   "kind": "teleportBehind",
   "summary": "Raiden-style cyan wireframe blink directly behind the opponent (88px offset, auto-faces rival) with 6f invulnerability during vanish.",
   "vanishInvulnFrames": 6,
   "behindOffset": 88
  },
  "naturalStringNote": "Back+SP (CAD Blink) -> LP -> LK -> HP (Mixup Breaker!)"
 },
 "bob": {
  "archetype": "Grappler / Armored Powerhouse",
  "passive": {
   "id": "hardAsNails",
   "name": "Hard as Nails",
   "summary": "+35% throw hitbox reach, +3 throw damage, and 1-hit Super Armor on Back+HP (Counter Haymaker).",
   "params": {
    "throwReachMult": 1.35,
    "throwDamageBonus": 3,
    "backPunchArmor": 1
   }
  },
  "moveOverrides": {
   "throwMove": {
    "damage": 16,
    "hitbox": {
     "x": 24,
     "y": -265,
     "w": 143,
     "h": 135
    }
   },
   "backPunch": {
    "armorHits": 1,
    "damage": 16
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Timber Club Overhand",
    "pose": "punch_high",
    "type": "overhead",
    "startup": 12,
    "active": 5,
    "recovery": 16,
    "damage": 15,
    "chipDamage": 4,
    "hitstun": 26,
    "blockstun": 14,
    "knockback": 14,
    "launchY": -8.5,
    "knockdown": true,
    "heavy": true,
    "advanceVx": 6.5,
    "meterGain": 12,
    "hitbox": {
     "x": 28,
     "y": -290,
     "w": 168,
     "h": 145
    }
   },
   "fwdHK": {
    "name": "Site Boot Knee",
    "pose": "kick_chamber",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 12,
    "chipDamage": 2,
    "hitstun": 24,
    "blockstun": 12,
    "knockback": 7,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 8.0,
    "meterGain": 10,
    "hitbox": {
     "x": 22,
     "y": -220,
     "w": 138,
     "h": 110
    }
   }
  },
  "backSpecial": {
   "name": "Hearthstone Powerbomb",
   "meterCost": 25,
   "cooldownFrames": 95,
   "pose": "grab",
   "type": "unblockable",
   "startup": 7,
   "active": 5,
   "recovery": 22,
   "effect": "commandGrab",
   "summary": "Short-range armored command grab (1-hit armor) that slams the opponent for 19 damage and big ground bounce; whiffable by jumping.",
   "armorHits": 1,
   "damage": 19,
   "knockback": 16,
   "launchY": -13.5,
   "hitbox": {
    "x": 20,
    "y": -265,
    "w": 132,
    "h": 140
   }
  },
  "naturalStringNote": "fwd+HK (Site Boot Knee) -> Back+SP (Powerbomb) or fwd+HP overhead mixup"
 },
 "bernie": {
  "archetype": "Rushdown / Mixup Closer",
  "passive": {
   "id": "salesMomentum",
   "name": "Closing Momentum",
   "summary": "Flow chain window opens 1 frame earlier and 3-hit combo finishers deal +15% damage + +4% bonus meter.",
   "params": {
    "flowCancelAdvance": 1,
    "finisherDamageMult": 1.15,
    "finisherMeterBonus": 4
   }
  },
  "moveOverrides": {
   "highPunch": {
    "startup": 4,
    "recovery": 8
   },
   "lowPunch": {
    "startup": 5,
    "recovery": 9
   },
   "lowKick": {
    "startup": 6,
    "recovery": 11
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Till-Bell Backfist",
    "pose": "punch_high",
    "type": "mid",
    "startup": 6,
    "active": 4,
    "recovery": 11,
    "damage": 10,
    "chipDamage": 2,
    "hitstun": 20,
    "blockstun": 11,
    "knockback": 8,
    "launchY": 0,
    "knockdown": false,
    "heavy": false,
    "advanceVx": 9.5,
    "meterGain": 9,
    "hitbox": {
     "x": 26,
     "y": -260,
     "w": 156,
     "h": 76
    }
   },
   "fwdHK": {
    "name": "Frosting Hop Kick",
    "pose": "kick_high",
    "type": "overhead",
    "startup": 10,
    "active": 5,
    "recovery": 14,
    "damage": 12,
    "chipDamage": 2,
    "hitstun": 24,
    "blockstun": 12,
    "knockback": 12,
    "launchY": -8.0,
    "knockdown": true,
    "heavy": true,
    "hopVy": -8.8,
    "advanceVx": 8.5,
    "meterGain": 10,
    "hitbox": {
     "x": 26,
     "y": -220,
     "w": 162,
     "h": 132
    }
   }
  },
  "backSpecial": {
   "name": "Bakery Feint Step",
   "meterCost": 25,
   "cooldownFrames": 75,
   "pose": "crouch",
   "startup": 4,
   "active": 8,
   "recovery": 8,
   "effect": "evadeDash",
   "summary": "Quick low-profile backstep (10f invuln) that immediately cancels into fwd+HP or Blitz Counter on press.",
   "invulnFrames": 10,
   "backVx": -14.0
  },
  "naturalStringNote": "LP -> LK -> fwd+HK (fast low-into-overhead closer mixup!)"
 },
 "deborah": {
  "archetype": "Counter / Parry Specialist",
  "passive": {
   "id": "officeMumReflex",
   "name": "Office Mum Reflex",
   "summary": "Just-Parry window extended from 10f to 14f; successful Just-Parries grant +24% meter (instead of +18%) and buff her next strike by +20%.",
   "params": {
    "parryWindowFrames": 14,
    "parryMeterGain": 24,
    "postParryDmgBuff": 1.2
   }
  },
  "moveOverrides": {
   "backPunch": {
    "startup": 8,
    "damage": 15
   },
   "uppercut": {
    "startup": 7,
    "damage": 16
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Cushion Shove",
    "pose": "parry",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 22,
    "blockstun": 13,
    "knockback": 21,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 6.0,
    "meterGain": 10,
    "hitbox": {
     "x": 24,
     "y": -230,
     "w": 154,
     "h": 102
    }
   },
   "fwdHK": {
    "name": "No-Stoves Heel Snap",
    "pose": "kick_high",
    "type": "high",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 13,
    "chipDamage": 2,
    "hitstun": 26,
    "blockstun": 12,
    "knockback": 15,
    "launchY": -13.0,
    "knockdown": true,
    "heavy": true,
    "advanceVx": 5.5,
    "meterGain": 11,
    "hitbox": {
     "x": 26,
     "y": -280,
     "w": 164,
     "h": 95
    }
   }
  },
  "backSpecial": {
   "name": "Homewares Guard",
   "meterCost": 25,
   "cooldownFrames": 85,
   "pose": "parry",
   "startup": 3,
   "active": 18,
   "recovery": 12,
   "effect": "miniCounterStance",
   "summary": "Fast 18-frame auto-parry stance (mini Cushion Counter) that reflects melee strikes for 11 damage + feather burst.",
   "counterDamage": 11,
   "counterKnockback": 20
  },
  "naturalStringNote": "Just-Parry -> fwd+HK (launcher!) -> Uppercut"
 },
 "neil": {
  "archetype": "Kicking Specialist / Footsies",
  "passive": {
   "id": "staggieFootwork",
   "name": "Staggie Footwork",
   "summary": "All standing & low kicks gain +35px horizontal reach and 1f faster startup.",
   "params": {
    "kickReachBonusPx": 35,
    "kickStartupReduction": 1
   }
  },
  "moveOverrides": {
   "highKick": {
    "startup": 6,
    "damage": 11,
    "hitbox": {
     "x": 28,
     "y": -305,
     "w": 207,
     "h": 64
    }
   },
   "lowKick": {
    "startup": 6,
    "damage": 11,
    "hitbox": {
     "x": 28,
     "y": -115,
     "w": 195,
     "h": 52
    }
   },
   "sweep": {
    "startup": 8,
    "hitbox": {
     "x": 26,
     "y": -74,
     "w": 215,
     "h": 54
    }
   },
   "rhythmRoundhouse": {
    "damage": 16,
    "knockback": 27
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "AGA Door Slap",
    "pose": "punch_high",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 20,
    "blockstun": 12,
    "knockback": 15,
    "launchY": 0,
    "knockdown": false,
    "heavy": false,
    "advanceVx": 6.5,
    "meterGain": 9,
    "hitbox": {
     "x": 28,
     "y": -255,
     "w": 166,
     "h": 84
    }
   },
   "fwdHK": {
    "name": "Dingwall Free-Kick Launcher",
    "pose": "kick_high",
    "type": "mid",
    "startup": 8,
    "active": 6,
    "recovery": 16,
    "damage": 14,
    "chipDamage": 3,
    "hitstun": 30,
    "blockstun": 13,
    "knockback": 12,
    "launchY": -15.5,
    "knockdown": true,
    "heavy": true,
    "advanceVx": 8.0,
    "meterGain": 12,
    "hitbox": {
     "x": 28,
     "y": -275,
     "w": 204,
     "h": 130
    }
   }
  },
  "backSpecial": {
   "name": "Step-Back Half-Volley",
   "meterCost": 25,
   "cooldownFrames": 85,
   "pose": "kick_high",
   "startup": 8,
   "active": 6,
   "recovery": 14,
   "effect": "evasiveKick",
   "summary": "Sway backward out of jab range then snap a long-range counter volley kick.",
   "swayBackVx": -9.0,
   "lungeVx": 12.5,
   "damage": 14,
   "knockback": 22,
   "launchY": -9.5,
   "hitbox": {
    "x": 28,
    "y": -265,
    "w": 205,
    "h": 120
   }
  },
  "naturalStringNote": "LK -> LK -> HK (Highland Roundhouse) or fwd+HK -> Jump Kick juggle"
 },
 "alex": {
  "archetype": "Aerial / Rushdown Carve",
  "passive": {
   "id": "slopeMomentum",
   "name": "Slope Momentum",
   "summary": "Faster air horizontal drift (+18%) and Dive Kick (Air ↓+HK) bounces Alex upward on clean hit for an instant follow-up.",
   "params": {
    "airDriftMult": 1.18,
    "diveKickHitBounceVy": -11.5
   }
  },
  "moveOverrides": {
   "jumpKick": {
    "damage": 13,
    "hitbox": {
     "x": 26,
     "y": -210,
     "w": 162,
     "h": 84
    }
   },
   "jumpLowKick": {
    "damage": 13,
    "hitstun": 28
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "GoPro Elbow Rush",
    "pose": "punch_high",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 12,
    "chipDamage": 2,
    "hitstun": 22,
    "blockstun": 12,
    "knockback": 14,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 10.5,
    "meterGain": 10,
    "hitbox": {
     "x": 28,
     "y": -260,
     "w": 166,
     "h": 88
    }
   },
   "fwdHK": {
    "name": "Board-Grab Rising Kick",
    "pose": "kick_high",
    "type": "overhead",
    "startup": 10,
    "active": 6,
    "recovery": 15,
    "damage": 13,
    "chipDamage": 3,
    "hitstun": 26,
    "blockstun": 13,
    "knockback": 13,
    "launchY": -11.5,
    "knockdown": true,
    "heavy": true,
    "hopVy": -10.5,
    "advanceVx": 9.5,
    "meterGain": 11,
    "hitbox": {
     "x": 28,
     "y": -250,
     "w": 176,
     "h": 140
    }
   }
  },
  "backSpecial": {
   "name": "Half-Pipe Backflip",
   "meterCost": 25,
   "cooldownFrames": 80,
   "pose": "jump",
   "startup": 4,
   "active": 10,
   "recovery": 10,
   "effect": "aerialVault",
   "summary": "Invulnerable backward hop into airborne state so Alex can immediately fire a Dive Kick or Meteor Slam.",
   "invulnFrames": 8,
   "vx": -10.5,
   "vy": -15.5
  },
  "naturalStringNote": "Jump -> Air ↓+HK (bounce!) -> Air Jump Kick -> LP -> Uppercut"
 },
 "fraser": {
  "archetype": "Heavy Kicker / Whiff Punisher",
  "passive": {
   "id": "eggSear",
   "name": "650°F Big Green Sear",
   "summary": "Heavy knockdowns and Command Normals inflict a 3-second BBQ Sear (3 ticks × 1 dmg, deterministic via burnDotFrames, non-lethal at 1 HP).",
   "params": {
    "burnDurationFrames": 180,
    "burnTickInterval": 60,
    "burnTickDamage": 1
   }
  },
  "moveOverrides": {
   "highKick": {
    "damage": 12,
    "hitbox": {
     "x": 28,
     "y": -305,
     "w": 192,
     "h": 64
    }
   },
   "sweep": {
    "damage": 12,
    "hitbox": {
     "x": 26,
     "y": -74,
     "w": 196,
     "h": 54
    }
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Charcoal Tongs Cleave",
    "pose": "punch_high",
    "type": "mid",
    "startup": 8,
    "active": 5,
    "recovery": 15,
    "damage": 13,
    "chipDamage": 3,
    "hitstun": 24,
    "blockstun": 13,
    "knockback": 18,
    "launchY": -8.0,
    "knockdown": true,
    "heavy": true,
    "appliesBurn": true,
    "advanceVx": 8.0,
    "meterGain": 11,
    "hitbox": {
     "x": 28,
     "y": -270,
     "w": 176,
     "h": 110
    }
   },
   "fwdHK": {
    "name": "Paradise Side-Kick",
    "pose": "kick_high",
    "type": "mid",
    "startup": 8,
    "active": 6,
    "recovery": 15,
    "damage": 14,
    "chipDamage": 3,
    "hitstun": 26,
    "blockstun": 13,
    "knockback": 24,
    "launchY": -9.0,
    "knockdown": true,
    "heavy": true,
    "appliesBurn": true,
    "advanceVx": 8.5,
    "meterGain": 11,
    "hitbox": {
     "x": 28,
     "y": -250,
     "w": 196,
     "h": 95
    }
   }
  },
  "backSpecial": {
   "name": "Smoke Vent Step",
   "meterCost": 25,
   "cooldownFrames": 90,
   "pose": "special",
   "startup": 6,
   "active": 12,
   "recovery": 12,
   "effect": "emberCloud",
   "summary": "Steps back and drops a close-range glowing coal burst at his feet to punish aggressive rushdown.",
   "stepBackVx": -10.5,
   "damage": 12,
   "appliesBurn": true,
   "knockback": 16,
   "launchY": -10.0,
   "hitbox": {
    "x": 10,
    "y": -160,
    "w": 150,
    "h": 160
   }
  },
  "naturalStringNote": "Whiff-punish with fwd+HK (Paradise Side-Kick) -> Corner Wall Bounce + Sear!"
 },
 "olaf": {
  "archetype": "Unorthodox Mid-Range Wildcard",
  "passive": {
   "id": "twoMetreReach",
   "name": "2-Metre Folding Reach",
   "summary": "Extended disjointed pokes on Low Punch, Back+HP, and Command Normals (+30px reach) with quirky delayed hit timing.",
   "params": {
    "disjointReachBonusPx": 30
   }
  },
  "moveOverrides": {
   "lowPunch": {
    "hitbox": {
     "x": 30,
     "y": -215,
     "w": 182,
     "h": 72
    }
   },
   "backPunch": {
    "hitbox": {
     "x": 28,
     "y": -285,
     "w": 200,
     "h": 130
    }
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Ruler Flick Poke",
    "pose": "special",
    "type": "high",
    "startup": 8,
    "active": 6,
    "recovery": 14,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 22,
    "blockstun": 12,
    "knockback": 15,
    "launchY": 0,
    "knockdown": false,
    "heavy": false,
    "advanceVx": 4.0,
    "meterGain": 10,
    "hitbox": {
     "x": 34,
     "y": -255,
     "w": 215,
     "h": 68
    }
   },
   "fwdHK": {
    "name": "Yoghurt Trip Stumble",
    "pose": "sweep",
    "type": "low",
    "startup": 9,
    "active": 7,
    "recovery": 17,
    "damage": 12,
    "chipDamage": 2,
    "hitstun": 28,
    "blockstun": 12,
    "knockback": 9,
    "launchY": -10.5,
    "knockdown": true,
    "heavy": true,
    "advanceVx": 10.5,
    "meterGain": 10,
    "hitbox": {
     "x": 26,
     "y": -82,
     "w": 195,
     "h": 60
    }
   }
  },
  "backSpecial": {
   "name": "Wait... Where's My Drill?",
   "meterCost": 25,
   "cooldownFrames": 95,
   "pose": "crouch",
   "startup": 5,
   "active": 14,
   "recovery": 10,
   "effect": "lowDuckStumble",
   "summary": "Olaf suddenly ducks down checking his pockets (avoids all high attacks & high projectiles for 14f) then pops up with an awkward elbow.",
   "lowProfileFrames": 14,
   "damage": 12,
   "launchY": -12.5,
   "knockback": 14,
   "hitbox": {
    "x": 22,
    "y": -235,
    "w": 148,
    "h": 130
   }
  },
  "naturalStringNote": "Zone at mid-range with fwd+HP -> catch crouch blockers with Back+HK or fwd+HK"
 },
 "andrew": {
  "archetype": "Defensive Zoner / Iron Wall",
  "passive": {
   "id": "stockTakeDiscipline",
   "name": "Stock-Take Discipline",
   "summary": "Blocking enemy hits builds +20% meter (instead of +14%) and takes 0 chip damage from non-Super normals.",
   "params": {
    "blockMeterGain": 20,
    "zeroNormalChip": true
   }
  },
  "moveOverrides": {
   "uppercut": {
    "startup": 7,
    "damage": 16,
    "hitbox": {
     "x": 26,
     "y": -365,
     "w": 134,
     "h": 210
    }
   },
   "highPunch": {
    "hitbox": {
     "x": 28,
     "y": -292,
     "w": 168,
     "h": 48
    }
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Clipboard Check",
    "pose": "punch_high",
    "type": "mid",
    "startup": 7,
    "active": 5,
    "recovery": 13,
    "damage": 12,
    "chipDamage": 3,
    "hitstun": 22,
    "blockstun": 14,
    "knockback": 18,
    "launchY": 0,
    "knockdown": false,
    "heavy": true,
    "advanceVx": 5.5,
    "meterGain": 12,
    "hitbox": {
     "x": 28,
     "y": -265,
     "w": 182,
     "h": 92
    }
   },
   "fwdHK": {
    "name": "Cast-Iron Front Kick",
    "pose": "kick_high",
    "type": "mid",
    "startup": 8,
    "active": 5,
    "recovery": 15,
    "damage": 13,
    "chipDamage": 3,
    "hitstun": 24,
    "blockstun": 13,
    "knockback": 22,
    "launchY": -8.0,
    "knockdown": true,
    "heavy": true,
    "advanceVx": 6.0,
    "meterGain": 11,
    "hitbox": {
     "x": 28,
     "y": -240,
     "w": 186,
     "h": 96
    }
   }
  },
  "backSpecial": {
   "name": "Audit Repulse",
   "meterCost": 25,
   "cooldownFrames": 90,
   "pose": "block",
   "startup": 4,
   "active": 8,
   "recovery": 13,
   "effect": "guardPushShockwave",
   "summary": "Slams a golden stock-take barrier forward, pushing close attackers to mid-range and destroying incoming standard projectiles.",
   "reflectsProjectiles": true,
   "damage": 9,
   "knockback": 24,
   "hitbox": {
    "x": 20,
    "y": -280,
    "w": 155,
    "h": 210
   }
  },
  "naturalStringNote": "Block to farm 100% meter fast -> Anti-Air Uppercut -> Stock Take Laser"
 },
 "emma": {
  "archetype": "Technical Zoner / Meter Vampire",
  "passive": {
   "id": "xeroReconcile",
   "name": "Xero Meter Drain",
   "summary": "Command Normals and 3-hit Rhythm Finishers siphon 8% meter from the opponent straight into Emma's gauge.",
   "params": {
    "meterStealAmount": 8
   }
  },
  "moveOverrides": {
   "highPunch": {
    "startup": 4,
    "recovery": 8
   },
   "rhythmMixup": {
    "meterSteal": 12,
    "meterGain": 24
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Ledger Palm Strike",
    "pose": "punch_high",
    "type": "mid",
    "startup": 6,
    "active": 4,
    "recovery": 12,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 20,
    "blockstun": 12,
    "knockback": 13,
    "launchY": 0,
    "knockdown": false,
    "heavy": false,
    "meterSteal": 8,
    "advanceVx": 7.5,
    "meterGain": 10,
    "hitbox": {
     "x": 28,
     "y": -250,
     "w": 168,
     "h": 84
    }
   },
   "fwdHK": {
    "name": "Balance-Sheet Low Whip",
    "pose": "kick_low",
    "type": "low",
    "startup": 7,
    "active": 5,
    "recovery": 14,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 24,
    "blockstun": 11,
    "knockback": 11,
    "launchY": -8.5,
    "knockdown": true,
    "heavy": false,
    "meterSteal": 8,
    "advanceVx": 7.0,
    "meterGain": 10,
    "hitbox": {
     "x": 26,
     "y": -100,
     "w": 176,
     "h": 58
    }
   }
  },
  "backSpecial": {
   "name": "Invoice Freeze-Step",
   "meterCost": 25,
   "cooldownFrames": 85,
   "pose": "special",
   "startup": 6,
   "active": 5,
   "recovery": 12,
   "effect": "frostBackstep",
   "summary": "Dashes backward while dropping a quick cyan overdue glyph that slows/stuns chasing foes and steals 10% meter on hit.",
   "backVx": -12.5,
   "damage": 10,
   "meterSteal": 10,
   "hitstun": 24,
   "knockback": 14,
   "hitbox": {
    "x": 18,
    "y": -220,
    "w": 152,
    "h": 150
   }
  },
  "naturalStringNote": "LP -> LK -> HP (Mixup Breaker!) + fwd+HP to starve rivals out of their 50% Specials"
 },
 "bella": {
  "archetype": "Hyper-Mobile Glass Cannon / Aerial Trickster",
  "passive": {
   "id": "spanielZoomies",
   "name": "Spaniel Zoomies",
   "summary": "Unlocks a true Double Jump (1 extra air jump per airtime, tracked via airJumpsUsed) and naturally low-profiles high punches while walking/crouching.",
   "params": {
    "maxAirJumps": 1,
    "doubleJumpVy": -16.5
   }
  },
  "moveOverrides": {
   "highPunch": {
    "startup": 4,
    "recovery": 7
   },
   "lowKick": {
    "startup": 5,
    "recovery": 10
   }
  },
  "commandNormals": {
   "fwdHP": {
    "name": "Carrot Chomp Lunge",
    "pose": "punch_high",
    "type": "mid",
    "startup": 5,
    "active": 5,
    "recovery": 11,
    "damage": 10,
    "chipDamage": 2,
    "hitstun": 20,
    "blockstun": 10,
    "knockback": 11,
    "launchY": 0,
    "knockdown": false,
    "heavy": false,
    "advanceVx": 11.5,
    "meterGain": 10,
    "hitbox": {
     "x": 24,
     "y": -190,
     "w": 148,
     "h": 88
    }
   },
   "fwdHK": {
    "name": "Paw-Flip Overhead",
    "pose": "jump_kick",
    "type": "overhead",
    "startup": 9,
    "active": 5,
    "recovery": 13,
    "damage": 11,
    "chipDamage": 2,
    "hitstun": 24,
    "blockstun": 12,
    "knockback": 12,
    "launchY": -10.5,
    "knockdown": true,
    "heavy": true,
    "hopVy": -10.0,
    "advanceVx": 10.0,
    "meterGain": 11,
    "hitbox": {
     "x": 24,
     "y": -185,
     "w": 152,
     "h": 118
    }
   }
  },
  "backSpecial": {
   "name": "Under-Legs Zoomie",
   "meterCost": 25,
   "cooldownFrames": 75,
   "pose": "crouch",
   "startup": 4,
   "active": 10,
   "recovery": 9,
   "effect": "sideSwitchRoll",
   "summary": "Lightning-fast low roll through the opponent's legs (10f invuln, crosses up to the opposite side) for instant mixups.",
   "invulnFrames": 10,
   "rollVx": 19.5,
   "passThrough": true
  },
  "naturalStringNote": "Double-Jump -> Air Dive Kick -> Back+SP cross-up -> LP -> LP -> HP"
 }
};
(function (FG) {
  const A = FG.DATA.ARCHETYPES;
  (FG.DATA.FIGHTERS || []).forEach((f) => {
    const a = A[f.id];
    if (!a) return;
    f.archetype = a.archetype;
    f.passive = a.passive;
    f.moveOverrides = a.moveOverrides;
    f.commandNormals = a.commandNormals;
    f.backSpecial = a.backSpecial;
    f.naturalStringNote = a.naturalStringNote;
  });
})(window.FightGame);
