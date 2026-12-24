// Phase 6 — Overtime Shift Survival, Daily Shift Roster, Champion Crowns & HR File Achievements
window.FightGame = window.FightGame || {};
window.FightGame.DATA = window.FightGame.DATA || {};
window.FightGame.DATA.PHASE6 = {
  "meta": {
    "version": "1.0.0",
    "targetPhase": "SYNC_ROADMAP #2 — Phase 6: Overtime Shift Survival, Daily Shift Roster & HR Achievements",
    "rollbackNote": "Survival & Daily Shift are 1P/local modes; still use deterministic engine._rand() and seeded PRNG for Daily Shift so every player at Bonk & Co. gets the exact same ladder."
  },
  "overtimeSurvival": {
    "modeId": "SURVIVAL",
    "displayName": "THE OVERTIME SHIFT",
    "description": "Single-health-bar endless gauntlet through the entire Bonk & Co. roster. Keep clocking wins to survive the shift!",
    "rules": {
      "healthCarryOver": true,
      "meterCarryOverPct": 50,
      "roundsPerMatch": 1,
      "bonusStageEveryNWins": 5,
      "bonusStageId": "hilti_van",
      "heals": {
        "normalKoPct": 12,
        "fatalityBonusPct": 10,
        "flawlessBonusPct": 18,
        "justParryBonusPct": 3,
        "bonusStageClearPct": 25,
        "maxHealCapPct": 100
      },
      "difficultyRamp": [
        {
          "winsMin": 0,
          "winsMax": 2,
          "aiTier": "novice"
        },
        {
          "winsMin": 3,
          "winsMax": 5,
          "aiTier": "easy"
        },
        {
          "winsMin": 6,
          "winsMax": 8,
          "aiTier": "medium"
        },
        {
          "winsMin": 9,
          "winsMax": 11,
          "aiTier": "tough"
        },
        {
          "winsMin": 12,
          "winsMax": 15,
          "aiTier": "hard"
        },
        {
          "winsMin": 16,
          "winsMax": 999,
          "aiTier": "boss"
        }
      ],
      "scoring": {
        "perWin": 2500,
        "perFatality": 1500,
        "perFlawless": 3000,
        "perJustParry": 500,
        "perComboHit": 150,
        "hiltiVanClear": 5000
      }
    }
  },
  "dailyShiftRoster": {
    "modeId": "DAILY",
    "displayName": "DAILY SHIFT ROSTER",
    "seedFormat": "YYYYMMDD (deterministic mulberry32 PRNG)",
    "stages": 5,
    "mutators": [
      {
        "id": "turbo_meter",
        "name": "TURBO METER",
        "desc": "All meter gain is doubled (2x) for both fighters.",
        "meterMult": 2.0
      },
      {
        "id": "glass_stoves",
        "name": "GLASS STOVES",
        "desc": "High stakes! All attacks deal 1.6x damage.",
        "damageMult": 1.6
      },
      {
        "id": "iron_chin",
        "name": "NO BLOCKING",
        "desc": "Guard disabled — pure offense and wakeup rolls!",
        "disableBlock": true
      },
      {
        "id": "turbo_speed",
        "name": "DOUBLE ESPRESSO",
        "desc": "Walk speed and dash velocity increased by 25%.",
        "speedMult": 1.25
      },
      {
        "id": "low_gravity",
        "name": "HIGHLAND GALE",
        "desc": "Floaty gravity (0.72x) for huge air juggles.",
        "gravityMult": 0.72
      },
      {
        "id": "no_specials",
        "name": "POWER CUT",
        "desc": "50% Specials and 100% Ultimates disabled — pure fundamentals.",
        "disableSpecials": true
      }
    ]
  },
  "hrAchievements": [
    {
      "id": "first_clock_in",
      "title": "First Clock-In",
      "desc": "Win your very first match in any mode.",
      "condition": "wins >= 1"
    },
    {
      "id": "forklift_certified",
      "title": "Forklift Certified",
      "desc": "Clear Story Mode with Chris.",
      "condition": "storyClear.chris"
    },
    {
      "id": "good_girl_unlocked",
      "title": "Who's a Good Girl?",
      "desc": "Unlock Bella by clearing Story Mode.",
      "condition": "bonk_kombat_unlock_bella === '1'"
    },
    {
      "id": "van_wrecker",
      "title": "Hilti Write-Off",
      "desc": "Total the Hilti Van in the Bonus Stage.",
      "condition": "bonusTotaled"
    },
    {
      "id": "speed_wrecker",
      "title": "Express Demolition",
      "desc": "Total the Hilti Van with 5+ seconds remaining.",
      "condition": "bonusTotaled && timeLeft >= 5"
    },
    {
      "id": "flawless_shift",
      "title": "Untouchable",
      "desc": "Score a Flawless Victory.",
      "condition": "flawlessWins >= 1"
    },
    {
      "id": "parry_master",
      "title": "Office Mum Reflexes",
      "desc": "Land 3 Just-Parries in a single match.",
      "condition": "justParriesInMatch >= 3"
    },
    {
      "id": "wall_bouncer",
      "title": "Pinball Showroom",
      "desc": "Trigger a Corner Wall Bounce.",
      "condition": "wallBounces >= 1"
    },
    {
      "id": "anti_air_ace",
      "title": "No Fly Zone",
      "desc": "Land an Anti-Air Uppercut bonus.",
      "condition": "antiAirs >= 1"
    },
    {
      "id": "double_fatality",
      "title": "Both Barrels",
      "desc": "Perform both Fatality 1 and Fatality 2 with the same fighter.",
      "condition": "bothFatalitiesSameFighter"
    },
    {
      "id": "taunt_bonus",
      "title": "Cheeky Break",
      "desc": "Complete a full Showroom Taunt mid-fight.",
      "condition": "tauntsCompleted >= 1"
    },
    {
      "id": "overtime_5",
      "title": "Time and a Half",
      "desc": "Win 5 straight bouts in The Overtime Shift.",
      "condition": "survivalBest >= 5"
    },
    {
      "id": "overtime_12",
      "title": "Cleared the Payroll",
      "desc": "Defeat all 12 fighters in a single Overtime Shift.",
      "condition": "survivalBest >= 12"
    },
    {
      "id": "daily_regular",
      "title": "Team Player",
      "desc": "Complete a Daily Shift Roster run.",
      "condition": "dailyClears >= 1"
    },
    {
      "id": "hard_mode_champ",
      "title": "Director Material",
      "desc": "Beat Story Mode on Hard difficulty.",
      "condition": "hardStoryClear"
    },
    {
      "id": "full_roster_crown",
      "title": "Managing Director",
      "desc": "Unlock Gold Champion Crowns on 6+ fighters.",
      "condition": "storyClearsCount >= 6"
    }
  ],
  "leaderboardApiContract": {
    "method": "POST",
    "contentType": "text/plain;charset=utf-8",
    "newType": "survival",
    "payloadExample": {
      "type": "survival",
      "name": "REAGAN",
      "fighter": "REAGAN",
      "wins": 11,
      "score": 41250,
      "fatalities": 4,
      "date": "2026-12-24"
    }
  }
};

(function (FG) {
  const CROWN_KEY = "bonk_kombat_story_clears_v1";
  const HR_KEY = "bonk_kombat_hr_file_v1";

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayInfo() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return { seed: Number(y + m + day), dateStr: y + "-" + m + "-" + day };
  }

  function loadCrowns() {
    try {
      const raw = JSON.parse(localStorage.getItem(CROWN_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveCrowns(map) {
    try { localStorage.setItem(CROWN_KEY, JSON.stringify(map)); } catch (_) {}
  }

  function loadHr() {
    const def = {
      unlocked: {},
      stats: {
        wins: 0,
        flawlessWins: 0,
        wallBounces: 0,
        antiAirs: 0,
        tauntsCompleted: 0,
        survivalBest: 0,
        dailyClears: 0,
        bonusTotaled: false,
        bonusFastClear: false,
        hardStoryClear: false,
        fatalitiesByFighter: {}
      }
    };
    try {
      const parsed = JSON.parse(localStorage.getItem(HR_KEY) || "null");
      if (parsed && typeof parsed === "object") {
        return {
          unlocked: parsed.unlocked || {},
          stats: Object.assign(def.stats, parsed.stats || {})
        };
      }
    } catch (_) {}
    return def;
  }

  function saveHr(hr) {
    try { localStorage.setItem(HR_KEY, JSON.stringify(hr)); } catch (_) {}
  }

  function evaluateHr(hr, extra) {
    const s = hr.stats;
    const crowns = loadCrowns();
    const crownCount = Object.keys(crowns).length;
    const bellaUnlocked = (function () {
      try { return localStorage.getItem("bonk_kombat_unlock_bella") === "1"; } catch (_) { return false; }
    })();
    const bothFat = Object.values(s.fatalitiesByFighter || {}).some((v) => v && v.f1 && v.f2);
    const checks = {
      first_clock_in: s.wins >= 1,
      forklift_certified: !!crowns.chris,
      good_girl_unlocked: bellaUnlocked,
      van_wrecker: !!s.bonusTotaled,
      speed_wrecker: !!s.bonusFastClear,
      flawless_shift: s.flawlessWins >= 1,
      parry_master: !!(extra && extra.justParriesInMatch >= 3),
      wall_bouncer: s.wallBounces >= 1,
      anti_air_ace: s.antiAirs >= 1,
      double_fatality: bothFat,
      taunt_bonus: s.tauntsCompleted >= 1,
      overtime_5: s.survivalBest >= 5,
      overtime_12: s.survivalBest >= 12,
      daily_regular: s.dailyClears >= 1,
      hard_mode_champ: !!s.hardStoryClear,
      full_roster_crown: crownCount >= 6
    };
    const newlyUnlocked = [];
    for (const ach of FG.DATA.PHASE6.hrAchievements) {
      if (!hr.unlocked[ach.id] && checks[ach.id]) {
        hr.unlocked[ach.id] = Date.now();
        newlyUnlocked.push(ach);
      }
    }
    return newlyUnlocked;
  }

  FG.Phase6 = {
    getTodayInfo,

    hasCrown(fighterId) {
      return !!loadCrowns()[fighterId];
    },

    getCrownCount() {
      return Object.keys(loadCrowns()).length;
    },

    recordStoryClear(fighterId, wasHard) {
      const crowns = loadCrowns();
      if (fighterId) crowns[fighterId] = (crowns[fighterId] || 0) + 1;
      saveCrowns(crowns);
      return this.recordEvent("storyClear", { fighterId, wasHard });
    },

    getHrState() {
      const hr = loadHr();
      const newly = evaluateHr(hr, null);
      if (newly.length) saveHr(hr);
      return hr;
    },

    recordEvent(type, payload) {
      const hr = loadHr();
      const s = hr.stats;
      const p = payload || {};
      if (type === "win") s.wins++;
      else if (type === "flawless") s.flawlessWins++;
      else if (type === "wallBounce") s.wallBounces++;
      else if (type === "antiAir") s.antiAirs++;
      else if (type === "taunt") s.tauntsCompleted++;
      else if (type === "survivalWins") s.survivalBest = Math.max(s.survivalBest || 0, p.wins || 0);
      else if (type === "dailyClear") s.dailyClears++;
      else if (type === "bonus") {
        if (p.vanTotaled) s.bonusTotaled = true;
        if (p.vanTotaled && (p.timeLeft || 0) >= 5) s.bonusFastClear = true;
      } else if (type === "fatality" && p.fighterId) {
        s.fatalitiesByFighter = s.fatalitiesByFighter || {};
        const rec = s.fatalitiesByFighter[p.fighterId] || { f1: false, f2: false };
        if (p.isAlt) rec.f2 = true;
        else rec.f1 = true;
        s.fatalitiesByFighter[p.fighterId] = rec;
      } else if (type === "storyClear" && p.wasHard) {
        s.hardStoryClear = true;
      }
      const newly = evaluateHr(hr, p);
      saveHr(hr);
      return newly;
    },

    getSurvivalTier(wins) {
      const ramp = FG.DATA.PHASE6.overtimeSurvival.rules.difficultyRamp;
      for (const r of ramp) {
        if (wins >= r.winsMin && wins <= r.winsMax) return r.aiTier;
      }
      return "boss";
    },

    pickNextSurvivalOpponent(heroId, recentIds, unlockedCheck) {
      const pool = (FG.DATA.FIGHTERS || []).filter((f) => f.id !== heroId && (!f.secret || unlockedCheck(f.id)));
      const fresh = pool.filter((f) => !(recentIds || []).includes(f.id));
      const list = fresh.length ? fresh : pool;
      return list[Math.floor(Math.random() * list.length)] || FG.DATA.FIGHTERS[0];
    },

    buildDailyShiftRun(heroId) {
      const info = getTodayInfo();
      const rng = mulberry32(info.seed);
      const spec = FG.DATA.PHASE6.dailyShiftRoster;
      const mutator = spec.mutators[Math.floor(rng() * spec.mutators.length)];

      const allFighters = (FG.DATA.FIGHTERS || []).map((f) => f.id).filter((id) => id !== heroId);
      const shuffled = allFighters.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
      }
      const stagePool = (FG.DATA.STAGES || []).map((s) => s.id);
      const diffs = ["easy", "medium", "tough", "hard", "boss"];
      const stages = [];
      for (let i = 0; i < spec.stages; i++) {
        const oppId = shuffled[i % shuffled.length];
        const stageId = stagePool[Math.floor(rng() * stagePool.length)] || "bonk";
        stages.push({
          opponentId: oppId,
          stageId,
          difficulty: diffs[i] || "hard",
          headline: `DAILY SHIFT ${i + 1} · ${mutator.name}`,
          blurb: `Today's Shift (${info.dateStr}) mutator: ${mutator.name} — ${mutator.desc}`
        });
      }
      return {
        isDaily: true,
        dateStr: info.dateStr,
        mutator,
        subtitle: `DAILY SHIFT · ${info.dateStr}`,
        endingTitle: `DAILY SHIFT CLEARED (${mutator.name})`,
        endingText: `You conquered the ${info.dateStr} Bonk & Co. Daily Shift Roster under "${mutator.name}" conditions!`,
        stages
      };
    }
  };
})(window.FightGame);
