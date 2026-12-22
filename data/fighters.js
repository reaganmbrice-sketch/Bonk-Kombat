// Pure data (JSON-compatible) — transfers 1-to-1 to Godot JSON files.
// To use your own uploaded images for a fighter:
//   1. Drop images into assets/fighters/<id>/
//   2. Set portrait and sprites.mode:
//      - "single": uses sprites.single (e.g. "assets/fighters/viper/idle.webp") with procedural motion/tilt
//      - "poses":  maps pose keys (idle, walk, crouch, block, punch_high, kick_high, uppercut, hit, ko...)
//      - "sheet":  sprite sheet with frameWidth, frameHeight, and animations { idle: { row, frames, fps } }
window.FightGame = window.FightGame || {};
window.FightGame.DATA = window.FightGame.DATA || {};

window.FightGame.DATA.FIGHTERS = [
  {
    id: "chris",
    name: "CHRIS",
    pronoun: "him",
    title: "Warehouse Enforcer",
    bio: "Hard-hitting, no-nonsense brawler in hi-vis armor. Dominates close quarters with brutal uppercuts, high kicks, and heavy rushdowns.",
    stats: {
      maxHealth: 112,
      walkSpeed: 5.2,
      jumpVelocity: -18.2,
      gravity: 0.9,
      height: 252, // 5'10"
      width: 86,
      damageScale: 1.08,
      defenseScale: 0.94,
      ratings: { atk: 8, def: 8, spd: 7 }
    },
    palette: {
      primary: "#c8e629",
      secondary: "#2d3036",
      accent: "#facc15",
      skin: "#d6a485",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/chris/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.437, walk: 0.361, walk_1: 0.361, walk_2: 0.587, walk_3: 0.464,
        crouch: 0.442, jump: 0.411, block: 0.433,
        punch_windup: 0.427, punch_high: 0.38, punch_low: 0.38, throw: 0.38,
        kick_chamber: 0.554, kick_high: 0.32, kick_low: 0.32, jump_kick: 0.32,
        uppercut_windup: 0.462, uppercut: 0.54, sweep: 0.329,
        special: 0.465, ultimate: 0.363, hit: 0.539, victory: 0.489, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/chris/idle.webp",
        walk: "assets/fighters/chris/walk_1.webp",
        walk_1: "assets/fighters/chris/walk_1.webp",
        walk_2: "assets/fighters/chris/walk_2.webp",
        walk_3: "assets/fighters/chris/walk_3.webp",
        crouch: "assets/fighters/chris/crouch.webp",
        jump: "assets/fighters/chris/jump.webp",
        block: "assets/fighters/chris/block.webp",
        punch_windup: "assets/fighters/chris/punch_windup.webp",
        punch_high: "assets/fighters/chris/punch.webp",
        punch_low: "assets/fighters/chris/punch.webp",
        kick_chamber: "assets/fighters/chris/kick_chamber.webp",
        kick_high: "assets/fighters/chris/kick.webp",
        kick_low: "assets/fighters/chris/kick.webp",
        jump_kick: "assets/fighters/chris/kick.webp",
        uppercut_windup: "assets/fighters/chris/uppercut_windup.webp",
        uppercut: "assets/fighters/chris/uppercut.webp",
        sweep: "assets/fighters/chris/sweep.webp",
        throw: "assets/fighters/chris/punch.webp",
        special: "assets/fighters/chris/special.webp",
        hit: "assets/fighters/chris/hit.webp",
        victory: "assets/fighters/chris/victory.webp",
        ko: "assets/fighters/chris/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Hera & Bear Sic 'Em!",
        inputHint: "↓ → + LP  (or Special 1)",
        pose: "special",
        startup: 10,
        active: 4,
        recovery: 16,
        meterCost: 0,
        meterGain: 10,
        projectile: {
          kind: "dogAssist",
          type: "low",
          speed: 15.5,
          radius: 42,
          damage: 13,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 11,
          launchY: -7.5,
          color: "#d9f938",
          glow: "#657d0b",
          offsetX: 60,
          offsetY: -46
        }
      },
      dashSpecial: {
        name: "Pallet Jack Rush",
        inputHint: "↓ ← + LK  (or Special 2)",
        pose: "punch_high",
        startup: 8,
        active: 12,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 14.5,
        damage: 18,
        chipDamage: 4,
        hitstun: 28,
        blockstun: 14,
        knockback: 16,
        launchY: -11.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "HI-VIS JUGGERNAUT!",
      ultimateForm: "HI-VIS JUGGERNAUT",
      ultimateColor: "#facc15",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "dogAssist",
        type: "low",
        speed: 18.0,
        radius: 48,
        damage: 16,
        chipDamage: 4,
        hitstun: 26,
        blockstun: 14,
        knockback: 18,
        launchY: -11.5,
        color: "#facc15",
        glow: "#a16207",
        offsetX: 60,
        offsetY: -46
      }
    },
    fatality: {
      name: "FORKLIFT CERTIFIED",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#facc15",
      effect: "forklift"
    },
    fatality2: {
      name: "PACK ATTACK!",
      color: "#facc15",
      effect: "packAttackFatality"
    },
    winQuote: "Forklift certified. Hera, Bear — let's clock off early!"
  },
  {
    id: "reagan",
    name: "REAGAN",
    pronoun: "him",
    title: "Master of the Hearth & CAD",
    bio: "Stove sales boss, flue designer, and IT/CAD wizard. Wields blazing firelogs, CAD-locked Unlimited Power, and precision Flue Drops.",
    stats: {
      maxHealth: 110,
      walkSpeed: 5.5,
      jumpVelocity: -18.5,
      gravity: 0.9,
      height: 266, // 6'2"
      width: 90,
      damageScale: 1.12,
      defenseScale: 0.98,
      ratings: { atk: 9, def: 7, spd: 8 }
    },
    palette: {
      primary: "#1e3a5f",
      secondary: "#27272a",
      accent: "#ff6b1a",
      skin: "#d8a888",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/reagan/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.444, walk: 0.345, walk_1: 0.345, walk_2: 0.534, walk_3: 0.393,
        crouch: 0.456, jump: 0.43, block: 0.444,
        punch_windup: 0.451, punch_high: 0.376, punch_low: 0.376, throw: 0.376,
        kick_chamber: 0.529, kick_high: 0.36, kick_low: 0.36, jump_kick: 0.36,
        uppercut_windup: 0.454, uppercut: 0.548, sweep: 0.36,
        special: 0.468, ultimate: 0.367, hit: 0.551, victory: 0.472, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/reagan/idle.webp",
        walk: "assets/fighters/reagan/walk_1.webp",
        walk_1: "assets/fighters/reagan/walk_1.webp",
        walk_2: "assets/fighters/reagan/walk_2.webp",
        walk_3: "assets/fighters/reagan/walk_3.webp",
        crouch: "assets/fighters/reagan/crouch.webp",
        jump: "assets/fighters/reagan/jump.webp",
        block: "assets/fighters/reagan/block.webp",
        punch_windup: "assets/fighters/reagan/punch_windup.webp",
        punch_high: "assets/fighters/reagan/punch.webp",
        punch_low: "assets/fighters/reagan/punch.webp",
        kick_chamber: "assets/fighters/reagan/kick_chamber.webp",
        kick_high: "assets/fighters/reagan/kick.webp",
        kick_low: "assets/fighters/reagan/kick.webp",
        jump_kick: "assets/fighters/reagan/kick.webp",
        uppercut_windup: "assets/fighters/reagan/uppercut_windup.webp",
        uppercut: "assets/fighters/reagan/uppercut.webp",
        sweep: "assets/fighters/reagan/sweep.webp",
        throw: "assets/fighters/reagan/punch.webp",
        special: "assets/fighters/reagan/special.webp",
        hit: "assets/fighters/reagan/hit.webp",
        victory: "assets/fighters/reagan/victory.webp",
        ko: "assets/fighters/reagan/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "CAD Wireframe Lock",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 10,
        active: 4,
        recovery: 16,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "cadWireframeLock",
          speed: 16.5,
          radius: 26,
          damage: 14,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 12,
          color: "#ff6b1a",
          glow: "#991b1b",
          offsetX: 135,
          offsetY: -205
        }
      },
      dashSpecial: {
        name: "Hearth Breaker",
        inputHint: "Press [L] at 50% Meter",
        pose: "uppercut",
        startup: 8,
        active: 11,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 13.8,
        damage: 18,
        chipDamage: 4,
        hitstun: 28,
        blockstun: 14,
        knockback: 16,
        launchY: -11.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -225, w: 112, h: 132 }
      }
    },
    superMove: {
      name: "PLAYER ONE: OVERCLOCKED!",
      ultimateForm: "PLAYER ONE: OVERCLOCKED",
      ultimateColor: "#38bdf8",
      pose: "special",
      isSuper: true,
      startup: 10,
      active: 14,
      recovery: 18,
      projectile: {
        kind: "forceLightning",
        damage: 11,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 14,
        knockback: 15,
        launchY: -12,
        color: "#38bdf8",
        glow: "#0284c7",
        offsetX: 140,
        offsetY: -212
      }
    },
    fatality: {
      name: "CTRL+ALT+DELETE",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#38bdf8",
      effect: "ctrlAltDelete"
    },
    fatality2: {
      name: "BLUE SCREEN OF DEATH",
      color: "#2563eb",
      effect: "bsod"
    },
    winQuote: "System optimised. Try turning yourself off and on again."
  },
  {
    id: "bob",
    name: "BOB",
    pronoun: "him",
    title: "Hard-as-Nails Builder",
    bio: "Joiner, stove installer, and petrolhead. Hard as nails — literally — packing a pneumatic nailgun and a roaring motorbike finisher.",
    stats: {
      maxHealth: 118,
      walkSpeed: 4.5,
      jumpVelocity: -17.2,
      gravity: 0.91,
      height: 259, // 6'0"
      width: 90,
      damageScale: 1.14,
      defenseScale: 0.88,
      ratings: { atk: 10, def: 10, spd: 5 }
    },
    palette: {
      primary: "#c8e629",
      secondary: "#18191e",
      accent: "#38bdf8",
      skin: "#d49f82",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/bob/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.436, walk: 0.416, walk_1: 0.416, walk_2: 0.563, walk_3: 0.392,
        crouch: 0.45, jump: 0.388, block: 0.445,
        punch_windup: 0.411, punch_high: 0.389, punch_low: 0.389, throw: 0.389,
        kick_chamber: 0.516, kick_high: 0.314, kick_low: 0.314, jump_kick: 0.314,
        uppercut_windup: 0.465, uppercut: 0.559, sweep: 0.349,
        special: 0.43, ultimate: 0.329, hit: 0.516, victory: 0.505, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/bob/idle.webp",
        walk: "assets/fighters/bob/walk_1.webp",
        walk_1: "assets/fighters/bob/walk_1.webp",
        walk_2: "assets/fighters/bob/walk_2.webp",
        walk_3: "assets/fighters/bob/walk_3.webp",
        crouch: "assets/fighters/bob/crouch.webp",
        jump: "assets/fighters/bob/jump.webp",
        block: "assets/fighters/bob/block.webp",
        punch_windup: "assets/fighters/bob/punch_windup.webp",
        punch_high: "assets/fighters/bob/punch.webp",
        punch_low: "assets/fighters/bob/punch.webp",
        kick_chamber: "assets/fighters/bob/kick_chamber.webp",
        kick_high: "assets/fighters/bob/kick.webp",
        kick_low: "assets/fighters/bob/kick.webp",
        jump_kick: "assets/fighters/bob/kick.webp",
        uppercut_windup: "assets/fighters/bob/uppercut_windup.webp",
        uppercut: "assets/fighters/bob/uppercut.webp",
        sweep: "assets/fighters/bob/sweep.webp",
        throw: "assets/fighters/bob/punch.webp",
        special: "assets/fighters/bob/special.webp",
        hit: "assets/fighters/bob/hit.webp",
        victory: "assets/fighters/bob/victory.webp",
        ko: "assets/fighters/bob/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Paslode Laser Burst",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 9,
        active: 4,
        recovery: 16,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "nailBurst",
          speed: 22.0,
          radius: 12,
          damage: 5,
          chipDamage: 1,
          hitstun: 14,
          blockstun: 8,
          knockback: 6,
          color: "#e2e8f0",
          glow: "#38bdf8",
          offsetX: 145,
          offsetY: -214
        }
      },
      dashSpecial: {
        name: "Highland Ram",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 9,
        active: 12,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 13.5,
        damage: 19,
        chipDamage: 4,
        hitstun: 28,
        blockstun: 14,
        knockback: 17,
        launchY: -10.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "FULL-THROTTLE BIKER!",
      ultimateForm: "FULL-THROTTLE BIKER",
      ultimateColor: "#f97316",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 18,
      projectile: {
        kind: "nailBurst",
        speed: 26.0,
        radius: 14,
        damage: 3,
        chipDamage: 1,
        hitstun: 16,
        blockstun: 9,
        knockback: 5,
        color: "#fde047",
        glow: "#f59e0b",
        offsetX: 145,
        offsetY: -214
      }
    },
    fatality: {
      name: "FULL THROTTLE",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#ff5a1f",
      effect: "motorbike"
    },
    fatality2: {
      name: "NAILGUN PIN-UP",
      color: "#fde047",
      effect: "nailPinup"
    },
    winQuote: "Proper job. Now pass me the nailgun."
  },
  {
    id: "bernie",
    name: "BERNIE",
    pronoun: "her",
    title: "Cake Baker & Sales Closer",
    bio: "18 months into Bonk & Co. and already closing sales like a pro. Bakes lethal cakes and rings the till on every KO.",
    stats: {
      maxHealth: 104,
      walkSpeed: 6.1,
      jumpVelocity: -19.2,
      gravity: 0.88,
      height: 234, // ~5'5"
      width: 78,
      damageScale: 1.0,
      defenseScale: 1.0,
      ratings: { atk: 7, def: 6, spd: 10 }
    },
    palette: {
      primary: "#9ca3af",
      secondary: "#1f2937",
      accent: "#38bdf8",
      skin: "#e2b89c",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/bernie/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.413, walk: 0.393, walk_1: 0.393, walk_2: 0.609, walk_3: 0.377,
        crouch: 0.404, jump: 0.337, block: 0.407,
        punch_windup: 0.41, punch_high: 0.429, punch_low: 0.429, throw: 0.429,
        kick_chamber: 0.566, kick_high: 0.349, kick_low: 0.349, jump_kick: 0.349,
        uppercut_windup: 0.452, uppercut: 0.563, sweep: 0.369,
        special: 0.461, ultimate: 0.293, hit: 0.536, victory: 0.487, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/bernie/idle.webp",
        walk: "assets/fighters/bernie/walk_1.webp",
        walk_1: "assets/fighters/bernie/walk_1.webp",
        walk_2: "assets/fighters/bernie/walk_2.webp",
        walk_3: "assets/fighters/bernie/walk_3.webp",
        crouch: "assets/fighters/bernie/crouch.webp",
        jump: "assets/fighters/bernie/jump.webp",
        block: "assets/fighters/bernie/block.webp",
        punch_windup: "assets/fighters/bernie/punch_windup.webp",
        punch_high: "assets/fighters/bernie/punch.webp",
        punch_low: "assets/fighters/bernie/punch.webp",
        kick_chamber: "assets/fighters/bernie/kick_chamber.webp",
        kick_high: "assets/fighters/bernie/kick.webp",
        kick_low: "assets/fighters/bernie/kick.webp",
        jump_kick: "assets/fighters/bernie/kick.webp",
        uppercut_windup: "assets/fighters/bernie/uppercut_windup.webp",
        uppercut: "assets/fighters/bernie/uppercut.webp",
        sweep: "assets/fighters/bernie/sweep.webp",
        throw: "assets/fighters/bernie/punch.webp",
        special: "assets/fighters/bernie/special.webp",
        hit: "assets/fighters/bernie/hit.webp",
        victory: "assets/fighters/bernie/victory.webp",
        ko: "assets/fighters/bernie/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Spare Parts Barrage",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 9,
        active: 4,
        recovery: 15,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "spareParts",
          speed: 14.5,
          radius: 22,
          damage: 14,
          chipDamage: 3,
          hitstun: 20,
          blockstun: 12,
          knockback: 10,
          color: "#f472b6",
          glow: "#be185d",
          offsetX: 125,
          offsetY: -185
        }
      },
      dashSpecial: {
        name: "Blitz Counter",
        inputHint: "Press [L] at 50% Meter",
        pose: "kick_high",
        startup: 7,
        active: 10,
        recovery: 16,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 15.0,
        damage: 16,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 12,
        knockback: 14,
        launchY: -10.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 30, y: -195, w: 110, h: 115 }
      }
    },
    superMove: {
      name: "MASTER BAKER!",
      ultimateForm: "MASTER BAKER",
      ultimateColor: "#f472b6",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "cakeVolley",
        speed: 17.5,
        radius: 24,
        damage: 10,
        chipDamage: 3,
        hitstun: 22,
        blockstun: 12,
        knockback: 12,
        launchY: -11,
        color: "#fde047",
        glow: "#ec4899",
        offsetX: 125,
        offsetY: -185
      }
    },
    fatality: {
      name: "OVEN FRESH FINISH",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#f472b6",
      effect: "cakeDrop"
    },
    fatality2: {
      name: "SCAFFOLDING HAZARD!",
      color: "#fde047",
      effect: "chandelierDrop"
    },
    winQuote: "Another sale in the bag — anyone for a slice of cake?"
  },
  {
    id: "deborah",
    name: "DEBORAH",
    pronoun: "her",
    title: "Office Mum & Homewares Queen",
    bio: "Rules the showroom homewares, keeps everyone in check, and makes one thing crystal clear: she DOESN'T do stoves!",
    stats: {
      maxHealth: 108,
      walkSpeed: 5.8,
      jumpVelocity: -18.8,
      gravity: 0.89,
      height: 224, // ~5'2" (shortest on roster, balanced next to Emma)
      width: 75,
      damageScale: 1.04,
      defenseScale: 0.93,
      ratings: { atk: 7, def: 8, spd: 9 }
    },
    palette: {
      primary: "#f97316",
      secondary: "#27272a",
      accent: "#fb923c",
      skin: "#e0b398",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/deborah/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.413, walk: 0.376, walk_1: 0.376, walk_2: 0.519, walk_3: 0.386,
        crouch: 0.412, jump: 0.39, block: 0.43,
        punch_windup: 0.424, punch_high: 0.374, punch_low: 0.374, throw: 0.374,
        kick_chamber: 0.498, kick_high: 0.309, kick_low: 0.309, jump_kick: 0.309,
        uppercut_windup: 0.479, uppercut: 0.511, sweep: 0.368,
        special: 0.441, ultimate: 0.33, hit: 0.511, victory: 0.52, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/deborah/idle.webp",
        walk: "assets/fighters/deborah/walk_1.webp",
        walk_1: "assets/fighters/deborah/walk_1.webp",
        walk_2: "assets/fighters/deborah/walk_2.webp",
        walk_3: "assets/fighters/deborah/walk_3.webp",
        crouch: "assets/fighters/deborah/crouch.webp",
        jump: "assets/fighters/deborah/jump.webp",
        block: "assets/fighters/deborah/block.webp",
        punch_windup: "assets/fighters/deborah/punch_windup.webp",
        punch_high: "assets/fighters/deborah/punch.webp",
        punch_low: "assets/fighters/deborah/punch.webp",
        kick_chamber: "assets/fighters/deborah/kick_chamber.webp",
        kick_high: "assets/fighters/deborah/kick.webp",
        kick_low: "assets/fighters/deborah/kick.webp",
        jump_kick: "assets/fighters/deborah/kick.webp",
        uppercut_windup: "assets/fighters/deborah/uppercut_windup.webp",
        uppercut: "assets/fighters/deborah/uppercut.webp",
        sweep: "assets/fighters/deborah/sweep.webp",
        throw: "assets/fighters/deborah/punch.webp",
        special: "assets/fighters/deborah/special.webp",
        hit: "assets/fighters/deborah/hit.webp",
        victory: "assets/fighters/deborah/victory.webp",
        ko: "assets/fighters/deborah/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Cushion Counter",
        inputHint: "Press [L] at 50% Meter",
        pose: "parry",
        startup: 10,
        active: 4,
        recovery: 15,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "cushionCounter",
          speed: 14.0,
          radius: 24,
          damage: 14,
          chipDamage: 3,
          hitstun: 21,
          blockstun: 12,
          knockback: 12,
          color: "#fb923c",
          glow: "#c2410c",
          offsetX: 128,
          offsetY: -188
        }
      },
      dashSpecial: {
        name: "Deadline Dash",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 8,
        active: 10,
        recovery: 16,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 14.5,
        damage: 17,
        chipDamage: 3,
        hitstun: 25,
        blockstun: 13,
        knockback: 14,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 30, y: -200, w: 110, h: 115 }
      }
    },
    superMove: {
      name: "ONLINE ORDER OVERLOAD!",
      ultimateForm: "ONLINE ORDER OVERLOAD",
      ultimateColor: "#fb923c",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "parcelVolley",
        speed: 17.0,
        radius: 25,
        damage: 8,
        chipDamage: 2,
        hitstun: 22,
        blockstun: 12,
        knockback: 12,
        launchY: -11,
        color: "#fb923c",
        glow: "#9a3412",
        offsetX: 128,
        offsetY: -180
      }
    },
    fatality: {
      name: "HOMEWARES AVALANCHE",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#fb923c",
      effect: "homewaresDrop"
    },
    fatality2: {
      name: "I DON'T DO STOVES!",
      color: "#fb923c",
      effect: "stoveKick"
    },
    winQuote: "Lovely cushions, lovely lamps — and I DON'T do stoves!"
  },
  {
    id: "neil",
    name: "NEIL",
    pronoun: "him",
    title: "Cooker Boss & Staggies Fan",
    bio: "Cooker sales manager, Ross County diehard, music lover, and Vic & Bob connoisseur. Lethal with a free kick or a frying pan.",
    stats: {
      maxHealth: 116,
      walkSpeed: 4.9,
      jumpVelocity: -17.6,
      gravity: 0.9,
      height: 255, // ~5'11"
      width: 88,
      damageScale: 1.1,
      defenseScale: 0.89,
      ratings: { atk: 8, def: 9, spd: 6 }
    },
    palette: {
      primary: "#1e3a5f",
      secondary: "#1f2937",
      accent: "#60a5fa",
      skin: "#d8a88c",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/neil/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.455, walk: 0.362, walk_1: 0.362, walk_2: 0.529, walk_3: 0.399,
        crouch: 0.444, jump: 0.379, block: 0.449,
        punch_windup: 0.429, punch_high: 0.412, punch_low: 0.412, throw: 0.412,
        kick_chamber: 0.518, kick_high: 0.331, kick_low: 0.331, jump_kick: 0.331,
        uppercut_windup: 0.461, uppercut: 0.569, sweep: 0.36,
        special: 0.443, ultimate: 0.453, hit: 0.539, victory: 0.535, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/neil/idle.webp",
        walk: "assets/fighters/neil/walk_1.webp",
        walk_1: "assets/fighters/neil/walk_1.webp",
        walk_2: "assets/fighters/neil/walk_2.webp",
        walk_3: "assets/fighters/neil/walk_3.webp",
        crouch: "assets/fighters/neil/crouch.webp",
        jump: "assets/fighters/neil/jump.webp",
        block: "assets/fighters/neil/block.webp",
        punch_windup: "assets/fighters/neil/punch_windup.webp",
        punch_high: "assets/fighters/neil/punch.webp",
        punch_low: "assets/fighters/neil/punch.webp",
        kick_chamber: "assets/fighters/neil/kick_chamber.webp",
        kick_high: "assets/fighters/neil/kick.webp",
        kick_low: "assets/fighters/neil/kick.webp",
        jump_kick: "assets/fighters/neil/kick.webp",
        uppercut_windup: "assets/fighters/neil/uppercut_windup.webp",
        uppercut: "assets/fighters/neil/uppercut.webp",
        sweep: "assets/fighters/neil/sweep.webp",
        throw: "assets/fighters/neil/punch.webp",
        special: "assets/fighters/neil/special.webp",
        hit: "assets/fighters/neil/hit.webp",
        victory: "assets/fighters/neil/victory.webp",
        ko: "assets/fighters/neil/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Stove Rope Whip",
        inputHint: "Press [L] at 50% Meter",
        pose: "kick_high",
        startup: 9,
        active: 4,
        recovery: 16,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "stoveRopeWhip",
          speed: 16.5,
          radius: 22,
          damage: 15,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 13,
          color: "#1e3a8a",
          glow: "#60a5fa",
          offsetX: 140,
          offsetY: -180
        }
      },
      dashSpecial: {
        name: "Iron Spec",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 9,
        active: 11,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 13.8,
        damage: 18,
        chipDamage: 4,
        hitstun: 26,
        blockstun: 14,
        knockback: 16,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "VIC & BOB CHAOS MODE!",
      ultimateForm: "VIC & BOB CHAOS MODE",
      ultimateColor: "#60a5fa",
      pose: "punch_high",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "panVolley",
        speed: 18.5,
        radius: 28,
        damage: 11,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 14,
        knockback: 20,
        launchY: -13,
        color: "#60a5fa",
        glow: "#1e3a8a",
        offsetX: 140,
        offsetY: -195
      }
    },
    fatality: {
      name: "FRYING PAN!",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#60a5fa",
      effect: "fryingPan"
    },
    fatality2: {
      name: "PENALTY SHOOTOUT",
      color: "#60a5fa",
      effect: "penaltyKick"
    },
    winQuote: "Come on the Staggies! Now — who wants an AGA?"
  },
  {
    id: "alex",
    name: "ALEX",
    pronoun: "him",
    title: "Managing Director & Viral Boss",
    bio: "Managing Director, installation surveyor, part-time installer, Man Utd fan, YouTuber, and snowboarder. Carves through rivals on and off the slopes.",
    stats: {
      maxHealth: 114,
      walkSpeed: 5.5,
      jumpVelocity: -18.5,
      gravity: 0.9,
      height: 255, // 5'11"
      width: 86,
      damageScale: 1.12,
      defenseScale: 0.94,
      ratings: { atk: 9, def: 8, spd: 8 }
    },
    palette: {
      primary: "#dc2626",
      secondary: "#1e293b",
      accent: "#38bdf8",
      skin: "#dbb094",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/alex/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.44, walk: 0.327, walk_1: 0.327, walk_2: 0.541, walk_3: 0.351,
        crouch: 0.437, jump: 0.391, block: 0.436,
        punch_windup: 0.447, punch_high: 0.389, punch_low: 0.389, throw: 0.389,
        kick_chamber: 0.523, kick_high: 0.349, kick_low: 0.349, jump_kick: 0.349,
        uppercut_windup: 0.414, uppercut: 0.488, sweep: 0.354,
        special: 0.472, ultimate: 0.375, hit: 0.541, victory: 0.501, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/alex/idle.webp",
        walk: "assets/fighters/alex/walk_1.webp",
        walk_1: "assets/fighters/alex/walk_1.webp",
        walk_2: "assets/fighters/alex/walk_2.webp",
        walk_3: "assets/fighters/alex/walk_3.webp",
        crouch: "assets/fighters/alex/crouch.webp",
        jump: "assets/fighters/alex/jump.webp",
        block: "assets/fighters/alex/block.webp",
        punch_windup: "assets/fighters/alex/punch_windup.webp",
        punch_high: "assets/fighters/alex/punch.webp",
        punch_low: "assets/fighters/alex/punch.webp",
        kick_chamber: "assets/fighters/alex/kick_chamber.webp",
        kick_high: "assets/fighters/alex/kick.webp",
        kick_low: "assets/fighters/alex/kick.webp",
        jump_kick: "assets/fighters/alex/kick.webp",
        uppercut_windup: "assets/fighters/alex/uppercut_windup.webp",
        uppercut: "assets/fighters/alex/uppercut.webp",
        sweep: "assets/fighters/alex/sweep.webp",
        throw: "assets/fighters/alex/punch.webp",
        special: "assets/fighters/alex/special.webp",
        hit: "assets/fighters/alex/hit.webp",
        victory: "assets/fighters/alex/victory.webp",
        ko: "assets/fighters/alex/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Ring-Light Flash",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 9,
        active: 4,
        recovery: 15,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "ringLightFlash",
          speed: 17.5,
          radius: 26,
          damage: 14,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 13,
          color: "#38bdf8",
          glow: "#0284c7",
          offsetX: 135,
          offsetY: -185
        }
      },
      dashSpecial: {
        name: "Survey Rush",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 8,
        active: 11,
        recovery: 16,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 14.5,
        damage: 17,
        chipDamage: 3,
        hitstun: 25,
        blockstun: 13,
        knockback: 15,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 112, h: 125 }
      }
    },
    superMove: {
      name: "VIRAL BOSS!",
      ultimateForm: "VIRAL BOSS",
      ultimateColor: "#ef4444",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "viralVolley",
        speed: 19.0,
        radius: 26,
        damage: 10,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 13,
        knockback: 15,
        launchY: -12,
        color: "#ef4444",
        glow: "#facc15",
        offsetX: 135,
        offsetY: -195
      }
    },
    fatality: {
      name: "AVALANCHE DROP",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#38bdf8",
      effect: "avalancheDrop"
    },
    fatality2: {
      name: "GOING VIRAL!",
      color: "#facc15",
      effect: "viralRain"
    },
    winQuote: "Don't forget to like, subscribe, and book your survey!"
  },
  {
    id: "fraser",
    name: "FRASER",
    pronoun: "him",
    title: "Stove Installer & Pitmaster",
    bio: "Veteran stove installer, Celtic FC loyalist, and Big Green Egg grill master. Brings championship firepower and scorching BBQ embers.",
    stats: {
      maxHealth: 116,
      walkSpeed: 4.9,
      jumpVelocity: -17.6,
      gravity: 0.9,
      height: 259, // 6'0"
      width: 88,
      damageScale: 1.12,
      defenseScale: 0.9,
      ratings: { atk: 9, def: 9, spd: 6 }
    },
    palette: {
      primary: "#16a34a",
      secondary: "#1f2937",
      accent: "#4ade80",
      skin: "#d8a88c",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/fraser/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.434, walk: 0.378, walk_1: 0.378, walk_2: 0.494, walk_3: 0.37,
        crouch: 0.462, jump: 0.407, block: 0.433,
        punch_windup: 0.435, punch_high: 0.414, punch_low: 0.414, throw: 0.414,
        kick_chamber: 0.52, kick_high: 0.343, kick_low: 0.343, jump_kick: 0.343,
        uppercut_windup: 0.451, uppercut: 0.551, sweep: 0.37,
        special: 0.454, ultimate: 0.335, hit: 0.547, victory: 0.49, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/fraser/idle.webp",
        walk: "assets/fighters/fraser/walk_1.webp",
        walk_1: "assets/fighters/fraser/walk_1.webp",
        walk_2: "assets/fighters/fraser/walk_2.webp",
        walk_3: "assets/fighters/fraser/walk_3.webp",
        crouch: "assets/fighters/fraser/crouch.webp",
        jump: "assets/fighters/fraser/jump.webp",
        block: "assets/fighters/fraser/block.webp",
        punch_windup: "assets/fighters/fraser/punch_windup.webp",
        punch_high: "assets/fighters/fraser/punch.webp",
        punch_low: "assets/fighters/fraser/punch.webp",
        kick_chamber: "assets/fighters/fraser/kick_chamber.webp",
        kick_high: "assets/fighters/fraser/kick.webp",
        kick_low: "assets/fighters/fraser/kick.webp",
        jump_kick: "assets/fighters/fraser/kick.webp",
        uppercut_windup: "assets/fighters/fraser/uppercut_windup.webp",
        uppercut: "assets/fighters/fraser/uppercut.webp",
        sweep: "assets/fighters/fraser/sweep.webp",
        throw: "assets/fighters/fraser/punch.webp",
        special: "assets/fighters/fraser/special.webp",
        hit: "assets/fighters/fraser/hit.webp",
        victory: "assets/fighters/fraser/victory.webp",
        ko: "assets/fighters/fraser/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Big Green Egg Eruption",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 10,
        active: 4,
        recovery: 16,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "bgeEruption",
          speed: 16.0,
          radius: 26,
          damage: 15,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 14,
          color: "#22c55e",
          glow: "#f97316",
          offsetX: 135,
          offsetY: -190
        }
      },
      dashSpecial: {
        name: "Hearth Tackle",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 9,
        active: 11,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 13.8,
        damage: 18,
        chipDamage: 4,
        hitstun: 26,
        blockstun: 14,
        knockback: 16,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "CELTIC CHAMPION!",
      ultimateForm: "CELTIC CHAMPION",
      ultimateColor: "#22c55e",
      pose: "kick_high",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "celticVolley",
        speed: 19.0,
        radius: 24,
        damage: 11,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 14,
        knockback: 15,
        launchY: -12,
        color: "#22c55e",
        glow: "#ffffff",
        offsetX: 140,
        offsetY: -185
      }
    },
    fatality: {
      name: "LOW & SLOW",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#22c55e",
      effect: "bigGreenEgg"
    },
    fatality2: {
      name: "PARADISE VOLLEY",
      color: "#22c55e",
      effect: "paradiseVolley"
    },
    winQuote: "Hail Hail — dinner's ready on the Big Green Egg!"
  },
  {
    id: "olaf",
    name: "OLAF",
    pronoun: "him",
    title: "The Forgetful Installer",
    bio: "Stove installer and unpredictable wildcard. Might forget where he left his drill, but never forgets how to eat yoghurt with a 2-metre folding ruler.",
    stats: {
      maxHealth: 114,
      walkSpeed: 5.2,
      jumpVelocity: -18.0,
      gravity: 0.9,
      height: 259, // 6'0"
      width: 86,
      damageScale: 1.08,
      defenseScale: 0.9,
      ratings: { atk: 8, def: 9, spd: 7 }
    },
    palette: {
      primary: "#f59e0b",
      secondary: "#27272a",
      accent: "#fde68a",
      skin: "#d8a88c",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/olaf/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.445, walk: 0.364, walk_1: 0.364, walk_2: 0.464, walk_3: 0.381,
        crouch: 0.448, jump: 0.398, block: 0.433,
        punch_windup: 0.459, punch_high: 0.383, punch_low: 0.383, throw: 0.383,
        kick_chamber: 0.537, kick_high: 0.347, kick_low: 0.347, jump_kick: 0.347,
        uppercut_windup: 0.449, uppercut: 0.591, sweep: 0.374,
        special: 0.449, ultimate: 0.312, hit: 0.543, victory: 0.499, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/olaf/idle.webp",
        walk: "assets/fighters/olaf/walk_1.webp",
        walk_1: "assets/fighters/olaf/walk_1.webp",
        walk_2: "assets/fighters/olaf/walk_2.webp",
        walk_3: "assets/fighters/olaf/walk_3.webp",
        crouch: "assets/fighters/olaf/crouch.webp",
        jump: "assets/fighters/olaf/jump.webp",
        block: "assets/fighters/olaf/block.webp",
        punch_windup: "assets/fighters/olaf/punch_windup.webp",
        punch_high: "assets/fighters/olaf/punch.webp",
        punch_low: "assets/fighters/olaf/punch.webp",
        kick_chamber: "assets/fighters/olaf/kick_chamber.webp",
        kick_high: "assets/fighters/olaf/kick.webp",
        kick_low: "assets/fighters/olaf/kick.webp",
        jump_kick: "assets/fighters/olaf/kick.webp",
        uppercut_windup: "assets/fighters/olaf/uppercut_windup.webp",
        uppercut: "assets/fighters/olaf/uppercut.webp",
        sweep: "assets/fighters/olaf/sweep.webp",
        throw: "assets/fighters/olaf/punch.webp",
        special: "assets/fighters/olaf/special.webp",
        hit: "assets/fighters/olaf/hit.webp",
        victory: "assets/fighters/olaf/victory.webp",
        ko: "assets/fighters/olaf/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "2-Metre Ruler Snap",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 9,
        active: 4,
        recovery: 15,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "rulerSnap",
          speed: 17.0,
          radius: 24,
          damage: 14,
          chipDamage: 3,
          hitstun: 22,
          blockstun: 13,
          knockback: 12,
          color: "#fef3c7",
          glow: "#f59e0b",
          offsetX: 135,
          offsetY: -195
        }
      },
      dashSpecial: {
        name: "Dungaree Charge",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 8,
        active: 11,
        recovery: 17,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 14.0,
        damage: 17,
        chipDamage: 3,
        hitstun: 26,
        blockstun: 13,
        knockback: 15,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "WHERE ARE MY TOOLS?!",
      ultimateForm: "WHERE ARE MY TOOLS?!",
      ultimateColor: "#f59e0b",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 8,
      recovery: 16,
      projectile: {
        kind: "toolStorm",
        speed: 19.5,
        radius: 24,
        damage: 7,
        chipDamage: 2,
        hitstun: 22,
        blockstun: 12,
        knockback: 14,
        launchY: -12,
        color: "#f59e0b",
        glow: "#fef08a",
        offsetX: 130,
        offsetY: -190
      }
    },
    fatality: {
      name: "THE 2-METRE YOGHURT SCOOP",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#fef3c7",
      effect: "yoghurtScoop"
    },
    fatality2: {
      name: "TOOLBOX AVALANCHE",
      color: "#f59e0b",
      effect: "toolboxStorm"
    },
    winQuote: "Wait... who was I fighting again? Pass the yoghurt."
  },
  {
    id: "andrew",
    name: "ANDREW",
    pronoun: "him",
    title: "The Stove & Stock Take Master",
    bio: "Finance Director, Stove Master, and Stock Take Master. Counts every pallet, audits every rival, and writes off anyone who gets in his way.",
    stats: {
      maxHealth: 116,
      walkSpeed: 4.9,
      jumpVelocity: -17.6,
      gravity: 0.9,
      height: 262, // 6'1"
      width: 88,
      damageScale: 1.12,
      defenseScale: 0.9,
      ratings: { atk: 9, def: 9, spd: 6 }
    },
    palette: {
      primary: "#1d4ed8",
      secondary: "#1e293b",
      accent: "#eab308",
      skin: "#dbb094",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/andrew/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.446, walk: 0.387, walk_1: 0.387, walk_2: 0.495, walk_3: 0.364,
        crouch: 0.448, jump: 0.4, block: 0.438,
        punch_windup: 0.415, punch_high: 0.399, punch_low: 0.399, throw: 0.399,
        kick_chamber: 0.54, kick_high: 0.353, kick_low: 0.353, jump_kick: 0.353,
        uppercut_windup: 0.476, uppercut: 0.553, sweep: 0.357,
        special: 0.462, ultimate: 0.337, hit: 0.541, victory: 0.536, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/andrew/idle.webp",
        walk: "assets/fighters/andrew/walk_1.webp",
        walk_1: "assets/fighters/andrew/walk_1.webp",
        walk_2: "assets/fighters/andrew/walk_2.webp",
        walk_3: "assets/fighters/andrew/walk_3.webp",
        crouch: "assets/fighters/andrew/crouch.webp",
        jump: "assets/fighters/andrew/jump.webp",
        block: "assets/fighters/andrew/block.webp",
        punch_windup: "assets/fighters/andrew/punch_windup.webp",
        punch_high: "assets/fighters/andrew/punch.webp",
        punch_low: "assets/fighters/andrew/punch.webp",
        kick_chamber: "assets/fighters/andrew/kick_chamber.webp",
        kick_high: "assets/fighters/andrew/kick.webp",
        kick_low: "assets/fighters/andrew/kick.webp",
        jump_kick: "assets/fighters/andrew/kick.webp",
        uppercut_windup: "assets/fighters/andrew/uppercut_windup.webp",
        uppercut: "assets/fighters/andrew/uppercut.webp",
        sweep: "assets/fighters/andrew/sweep.webp",
        throw: "assets/fighters/andrew/punch.webp",
        special: "assets/fighters/andrew/special.webp",
        hit: "assets/fighters/andrew/hit.webp",
        victory: "assets/fighters/andrew/victory.webp",
        ko: "assets/fighters/andrew/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Barcode Stun Beam",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 10,
        active: 4,
        recovery: 16,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "barcodeBeam",
          speed: 16.0,
          radius: 28,
          damage: 15,
          chipDamage: 4,
          hitstun: 23,
          blockstun: 14,
          knockback: 14,
          color: "#f97316",
          glow: "#eab308",
          offsetX: 135,
          offsetY: -190
        }
      },
      dashSpecial: {
        name: "Audit Slam",
        inputHint: "Press [L] at 50% Meter",
        pose: "punch_high",
        startup: 9,
        active: 11,
        recovery: 18,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 13.8,
        damage: 18,
        chipDamage: 4,
        hitstun: 26,
        blockstun: 14,
        knockback: 16,
        launchY: -11,
        knockdown: true,
        heavy: true,
        hitbox: { x: 34, y: -215, w: 115, h: 125 }
      }
    },
    superMove: {
      name: "STOCK TAKE OVERLORD!",
      ultimateForm: "STOCK TAKE OVERLORD",
      ultimateColor: "#eab308",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 12,
      recovery: 16,
      projectile: {
        kind: "stockTakeLaser",
        damage: 11,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 14,
        knockback: 16,
        launchY: -12,
        color: "#eab308",
        glow: "#ef4444",
        offsetX: 135,
        offsetY: -200
      }
    },
    fatality: {
      name: "WRITTEN OFF",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#eab308",
      effect: "writtenOff"
    },
    fatality2: {
      name: "CLEARANCE SALE!",
      color: "#ef4444",
      effect: "clearanceStamp"
    },
    winQuote: "Counted, audited, and written off."
  },
  {
    id: "emma",
    name: "EMMA",
    pronoun: "her",
    title: "Director & Master Bookkeeper",
    bio: "Balances every penny across Xero, Cin7, and Shopify. Fast, tactical, and ruthless — drains rival momentum to keep the books balanced.",
    stats: {
      maxHealth: 108,
      walkSpeed: 5.8,
      jumpVelocity: -18.8,
      gravity: 0.89,
      height: 238, // 5'6"
      width: 78,
      damageScale: 1.04,
      defenseScale: 0.93,
      ratings: { atk: 7, def: 8, spd: 9 }
    },
    palette: {
      primary: "#06b6d4",
      secondary: "#1e293b",
      accent: "#10b981",
      skin: "#e2b89c",
      blood: "#b80f0a"
    },
    portrait: "assets/fighters/emma/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.418, walk: 0.374, walk_1: 0.374, walk_2: 0.49, walk_3: 0.357,
        crouch: 0.408, jump: 0.372, block: 0.414,
        punch_windup: 0.42, punch_high: 0.389, punch_low: 0.389, throw: 0.389,
        kick_chamber: 0.518, kick_high: 0.367, kick_low: 0.367, jump_kick: 0.367,
        uppercut_windup: 0.441, uppercut: 0.597, sweep: 0.35,
        special: 0.473, ultimate: 0.347, hit: 0.553, victory: 0.491, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/emma/idle.webp",
        walk: "assets/fighters/emma/walk_1.webp",
        walk_1: "assets/fighters/emma/walk_1.webp",
        walk_2: "assets/fighters/emma/walk_2.webp",
        walk_3: "assets/fighters/emma/walk_3.webp",
        crouch: "assets/fighters/emma/crouch.webp",
        jump: "assets/fighters/emma/jump.webp",
        block: "assets/fighters/emma/block.webp",
        punch_windup: "assets/fighters/emma/punch_windup.webp",
        punch_high: "assets/fighters/emma/punch.webp",
        punch_low: "assets/fighters/emma/punch.webp",
        kick_chamber: "assets/fighters/emma/kick_chamber.webp",
        kick_high: "assets/fighters/emma/kick.webp",
        kick_low: "assets/fighters/emma/kick.webp",
        jump_kick: "assets/fighters/emma/kick.webp",
        uppercut_windup: "assets/fighters/emma/uppercut_windup.webp",
        uppercut: "assets/fighters/emma/uppercut.webp",
        sweep: "assets/fighters/emma/sweep.webp",
        throw: "assets/fighters/emma/punch.webp",
        special: "assets/fighters/emma/special.webp",
        hit: "assets/fighters/emma/hit.webp",
        victory: "assets/fighters/emma/victory.webp",
        ko: "assets/fighters/emma/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Overdue Stamp Slam",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 9,
        active: 4,
        recovery: 15,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "overdueStamp",
          speed: 17.5,
          radius: 24,
          damage: 14,
          chipDamage: 3,
          hitstun: 21,
          blockstun: 12,
          knockback: 12,
          color: "#06b6d4",
          glow: "#10b981",
          offsetX: 130,
          offsetY: -185
        }
      },
      dashSpecial: {
        name: "Ledger Counter",
        inputHint: "Press [L] at 50% Meter",
        pose: "kick_high",
        startup: 7,
        active: 10,
        recovery: 16,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 15.0,
        damage: 16,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 12,
        knockback: 14,
        launchY: -10.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 30, y: -195, w: 110, h: 115 }
      }
    },
    superMove: {
      name: "RECONCILED! CLOUD SYNC!",
      ultimateForm: "RECONCILED!",
      ultimateColor: "#06b6d4",
      pose: "special",
      isSuper: true,
      startup: 8,
      active: 12,
      recovery: 16,
      projectile: {
        kind: "cloudSyncDrain",
        damage: 10,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 13,
        knockback: 14,
        launchY: -11,
        color: "#06b6d4",
        glow: "#10b981",
        offsetX: 130,
        offsetY: -190
      }
    },
    fatality: {
      name: "THE FINAL AUDIT",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#06b6d4",
      effect: "finalAudit"
    },
    fatality2: {
      name: "ACCOUNT FROZEN",
      color: "#38bdf8",
      effect: "accountFrozen"
    },
    winQuote: "Books balanced. Xero, Cin7, Shopify — all reconciled."
  },
  {
    id: "bella",
    name: "BELLA",
    secret: true,
    pronoun: "her",
    title: "The Carrot-Powered Spaniel",
    bio: "Andrew & Deborah's beloved chocolate spaniel. Fueled by crunchy carrots and daily treats from the postman — tiny, lightning-fast, and completely unstoppable.",
    stats: {
      maxHealth: 98,
      walkSpeed: 6.4,
      jumpVelocity: -19.8,
      gravity: 0.88,
      height: 192,
      width: 72,
      damageScale: 1.04,
      defenseScale: 0.96,
      ratings: { atk: 8, def: 6, spd: 10 }
    },
    palette: {
      primary: "#78350f",
      secondary: "#451a03",
      accent: "#fb923c",
      skin: "#92400e",
      blood: "#fb923c"
    },
    portrait: "assets/fighters/bella/portrait.jpg",
    sprites: {
      mode: "poses",
      scale: 1.35,
      refHeight: 450,
      offsetY: 4,
      facingRightByDefault: true,
      anchors: {
        idle: 0.456, walk: 0.562, walk_1: 0.562, walk_2: 0.548, walk_3: 0.534,
        crouch: 0.544, jump: 0.507, block: 0.482,
        punch_windup: 0.433, punch_high: 0.369, punch_low: 0.369, throw: 0.369,
        kick_chamber: 0.468, kick_high: 0.476, kick_low: 0.476, jump_kick: 0.476,
        uppercut_windup: 0.555, uppercut: 0.501, sweep: 0.417,
        special: 0.395, hit: 0.518, victory: 0.478, ko: 0.5
      },
      poses: {
        idle: "assets/fighters/bella/idle.webp",
        walk: "assets/fighters/bella/walk_1.webp",
        walk_1: "assets/fighters/bella/walk_1.webp",
        walk_2: "assets/fighters/bella/walk_2.webp",
        walk_3: "assets/fighters/bella/walk_3.webp",
        crouch: "assets/fighters/bella/crouch.webp",
        jump: "assets/fighters/bella/jump.webp",
        block: "assets/fighters/bella/block.webp",
        punch_windup: "assets/fighters/bella/punch_windup.webp",
        punch_high: "assets/fighters/bella/punch.webp",
        punch_low: "assets/fighters/bella/punch.webp",
        kick_chamber: "assets/fighters/bella/kick_chamber.webp",
        kick_high: "assets/fighters/bella/kick.webp",
        kick_low: "assets/fighters/bella/kick.webp",
        jump_kick: "assets/fighters/bella/kick.webp",
        uppercut_windup: "assets/fighters/bella/uppercut_windup.webp",
        uppercut: "assets/fighters/bella/uppercut.webp",
        sweep: "assets/fighters/bella/sweep.webp",
        throw: "assets/fighters/bella/punch.webp",
        special: "assets/fighters/bella/special.webp",
        hit: "assets/fighters/bella/hit.webp",
        victory: "assets/fighters/bella/victory.webp",
        ko: "assets/fighters/bella/ko.webp"
      }
    },
    specials: {
      projectile: {
        name: "Zoomie Cross-Up",
        inputHint: "Press [L] at 50% Meter",
        pose: "special",
        startup: 8,
        active: 4,
        recovery: 14,
        meterCost: 50,
        meterGain: 0,
        projectile: {
          kind: "zoomieCrossUp",
          speed: 17.5,
          radius: 22,
          damage: 14,
          chipDamage: 3,
          hitstun: 20,
          blockstun: 12,
          knockback: 11,
          color: "#fb923c",
          glow: "#22c55e",
          offsetX: 115,
          offsetY: -155
        }
      },
      dashSpecial: {
        name: "Zoomie Tackle",
        inputHint: "Press [L] at 50% Meter",
        pose: "kick_high",
        startup: 6,
        active: 10,
        recovery: 14,
        meterCost: 25,
        kind: "rushStrike",
        rushSpeed: 16.0,
        damage: 15,
        chipDamage: 3,
        hitstun: 24,
        blockstun: 12,
        knockback: 14,
        launchY: -10.5,
        knockdown: true,
        heavy: true,
        hitbox: { x: 28, y: -165, w: 110, h: 110 }
      }
    },
    superMove: {
      name: "POSTMAN'S TREAT!",
      ultimateForm: "ZOOMIES OVERDRIVE!",
      ultimateColor: "#fb923c",
      pose: "special",
      isSuper: true,
      healSelf: 15,
      startup: 8,
      active: 8,
      recovery: 15,
      projectile: {
        kind: "carrotVolley",
        speed: 19.0,
        radius: 24,
        damage: 9,
        chipDamage: 3,
        hitstun: 22,
        blockstun: 12,
        knockback: 13,
        launchY: -11,
        color: "#fb923c",
        glow: "#fde047",
        offsetX: 115,
        offsetY: -155
      }
    },
    fatality: {
      name: "SPECIAL DELIVERY!",
      inputHint: "PRESS [L] FOR FATALITY!",
      color: "#fb923c",
      effect: "postmanDelivery"
    },
    fatality2: {
      name: "ZOOMIES STAMPEDE!",
      color: "#fde047",
      effect: "zoomiesStampede"
    },
    winQuote: "Woof! Now where's the postman with my daily treat and a carrot?!"
  }
];
