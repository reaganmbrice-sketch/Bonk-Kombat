// BONK KOMBAT — Arcade & Story Mode Flow + Full Dual-Controller Menu Navigation
window.FightGame = window.FightGame || {};

(function (FG) {
  const $ = (id) => document.getElementById(id);

  const MODES = ["STORY", "1P", "2P", "ONLINE", "PRACTICE", "BONUS"];
  const DIFFS = ["easy", "medium", "hard"];
  const SCORE_KEY = "bonk_kombat_scores_v3";
  const PLAYER_NAME_KEY = "bonk_kombat_player_name";
  const P2_NAME_KEY = "bonk_kombat_p2_name";
  const LEGACY_INITIALS_KEY = "bonk_kombat_last_initials";
  const SCORE_TABS = ["story", "arcade", "survival", "versus2p", "online", "hr"];

  function cleanPlayerName(val, fallback = "") {
    const s = String(val || "").trim().toUpperCase().replace(/\s+/g, " ").slice(0, 12);
    return s || fallback;
  }
  function loadPlayerName() {
    try {
      const saved = cleanPlayerName(localStorage.getItem(PLAYER_NAME_KEY), "");
      if (saved) return saved;
      const legacy = cleanPlayerName(localStorage.getItem(LEGACY_INITIALS_KEY), "");
      if (legacy) {
        localStorage.setItem(PLAYER_NAME_KEY, legacy);
        return legacy;
      }
      return "";
    } catch (_) {
      return "";
    }
  }
  function savePlayerName(name) {
    const clean = cleanPlayerName(name, "");
    if (!clean) return;
    try { localStorage.setItem(PLAYER_NAME_KEY, clean); } catch (_) {}
  }
  function loadP2Name() {
    try { return cleanPlayerName(localStorage.getItem(P2_NAME_KEY), ""); } catch (_) { return ""; }
  }
  function saveP2Name(name) {
    const clean = cleanPlayerName(name, "");
    if (!clean) return;
    try { localStorage.setItem(P2_NAME_KEY, clean); } catch (_) {}
  }
  let modeIdx = 0;
  let diffIdx = 1;
  let titleRowFocus = 0; // 0 = mode pills, 1 = difficulty pills (when 1P selected)
  let mode = MODES[modeIdx];
  let difficulty = DIFFS[diffIdx];
  let storyTotalScore = 0;
  let lastSavedMatchScore = false;
  let lastSavedVersusMatch = false;
  let lastReportedOnlineMatchId = "";
  let activeScoreTab = "story";
  let onlineScoresRefreshTimer = null;
  let onlineKeepaliveTimer = null;
  let lastOnlineRoomStatus = null;

  let screen = "TITLE"; // "TITLE", "FIGHTER_SELECT", "ARENA_SELECT", "STORY_CARD", "FIGHT", "ENDING"
  let selectedP1 = 0;
  let selectedP2 = 1;
  let p1Locked = false;
  let p2Locked = false;
  let p2Joined = false;
  const rollingSlot = { 0: false, 1: false };
  const rouletteTimers = [];
  let rouletteFlashIdx = -1;
  let rouletteLandedIdx = -1;
  function clearRouletteTimers() {
    while (rouletteTimers.length) clearTimeout(rouletteTimers.pop());
    rollingSlot[0] = false;
    rollingSlot[1] = false;
    rouletteFlashIdx = -1;
    rouletteLandedIdx = -1;
  }
  let selectedStage = 0;

  // Story Mode state (dynamically randomized each run!)
  let storyStep = 0;
  let storyPlayerWon = false;
  let activeStory = null;
  let bonusActive = false;
  let bonusFromStory = false;
  let storyBonusDone = false;

  // Arcade Story Run Name Entry state
  let arcadeInitialsSaved = false;

  // Pause Menu state
  let pauseIdx = 0;
  const pauseButtons = Array.from(document.querySelectorAll(".pause-btn"));

  let refreshQueued = false;
  const assets = new FG.AssetManager((key) => {
    if ((key.startsWith("portrait:") || key.startsWith("stage:") || key.endsWith(":idle")) && !refreshQueued) {
      refreshQueued = true;
      requestAnimationFrame(() => {
        refreshQueued = false;
        if (screen === "TITLE") updateTitleSpotlights();
        else if (screen === "FIGHTER_SELECT") renderFighterSelect();
        else if (screen === "ARENA_SELECT") renderArenaSelect();
        else if (screen === "STORY_CARD") renderStoryCard();
      });
    }
  });
  assets.preloadAll();

  const sound = new FG.SoundManager();
  const input = new FG.InputManager((schemeId) => applyControlSchemeUI(schemeId));
  const canvas = $("game-canvas");
  const renderer = new FG.Renderer(canvas, assets, sound);
  let viewedControlsScheme = "keyboard";

  function renderControlsModal(schemeId) {
    const sc = FG.CONTROL_SCHEMES[schemeId] || FG.CONTROL_SCHEMES.keyboard;
    viewedControlsScheme = sc.id;
    document.querySelectorAll(".scheme-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.scheme === sc.id);
    });
    const kbBar = $("kb-preset-bar");
    if (kbBar) {
      kbBar.classList.toggle("hidden", sc.id !== "keyboard");
      const activePreset = input._effectivePresetId ? input._effectivePresetId() : "classic";
      kbBar.querySelectorAll(".kb-preset-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.preset === activePreset);
      });
    }
    const abChk = $("toggle-autoblock");
    if (abChk) abChk.checked = !!FG.autoBlockBack;
    const crtChk = $("toggle-crt");
    if (crtChk) crtChk.checked = !!FG.crtScanlines;
    const activeName = input.getLabels().name;
    $("detected-scheme-badge").textContent = `ACTIVE: ${activeName}`;

    const rows = [
      ["Move / Jump / Crouch", sc.move],
      ["High Punch", sc.punch],
      ["Low / Body Punch", sc.lowPunch],
      ["High Kick", sc.kick],
      ["Low Kick (Breaks Stand Block)", sc.lowKick],
      ["Uppercut (Anti-Air)", sc.uppercut],
      ["Low Sweep (Knockdown)", sc.sweep],
      ["Counter Haymaker", `← + ${sc.punch}`],
      ["Overhead Roundhouse", `← + ${sc.kick}`],
      ["Flow Chain Combo", "Chain any 3 High/Low hits!"],
      ["Jump High / Dive Kick", `Jump + ${sc.kick} / ${sc.lowKick}`],
      ["Dash / Backdash", "Double-Tap ← / →"],
      ["Throw (Unblockable)", sc.throwMove],
      ["Block (Builds Meter)", sc.block],
      ["Counter Parry", sc.parry],
      ["Special / Ultimate / Fatality", sc.special]
    ];
    $("controls-visual-grid").innerHTML = rows
      .map(([lbl, key]) => `<div class="ctrl-row"><span class="ctrl-label">${lbl}</span><span class="ctrl-key">${key}</span></div>`)
      .join("");
  }

  function applyControlSchemeUI(schemeId) {
    const sc = FG.CONTROL_SCHEMES[schemeId] || FG.CONTROL_SCHEMES.keyboard;
    renderer.interactHint = sc.interact;
    $("btn-title-continue").textContent = `${sc.move} TO NAVIGATE · ${sc.confirm} TO SELECT`;
    const gridHints = document.querySelector(".grid-instructions");
    if (gridHints) {
      gridHints.innerHTML =
        `<span><b class="txt-blue">P1:</b> ${sc.move} · <b>${sc.confirm}</b> Lock</span>` +
        `<span><b class="txt-red">P2:</b> Arrows / P2 Stick · <b>Enter / Start</b> Join</span>`;
    }
    const pauseHint = document.querySelector(".pause-hint");
    if (pauseHint) {
      pauseHint.textContent = `Press ${sc.pause} to resume · ${sc.move} to navigate`;
    }
    if (!$("controls-modal").classList.contains("hidden")) {
      renderControlsModal(sc.id);
    }
  }

  let bannerTimer = 0;

  const engine = new FG.FightEngine({
    onSound: (name) => sound.play(name),
    onVoice: (fighter, kind) => {
      if (fighter?.def?.voice) {
        sound.playVoice(fighter.slot, fighter.def.voice.type, kind, fighter.def.voice.pitch || 1.0);
      }
    },
    onOptionalClip: (clipName) => sound.playOptionalClip(clipName),
    onToasty: () => triggerBonktasticCameo(),
    onEffect: (type, x, y, color, count) => renderer.spawnEffect(type, x, y, color, count),
    onBanner: (title, subtitle, duration) => showBanner(title, subtitle, duration),
    onHudUpdate: (eng) => {
      updateHud(eng);
      if (eng.fighters && eng.fighters.length === 2) {
        const lowHp = eng.fighters.some((f) => f.health > 0 && f.health / f.maxHealth <= 0.3);
        const finalRd = eng.wins[0] >= 1 && eng.wins[1] >= 1;
        sound.setMusicIntensity(eng.phase === "FIGHT" && (lowHp || finalRd));
      } else {
        sound.setMusicIntensity(false);
      }
    },
    onAnnounce: (clips) => { if (!engine.suppressSideEffects) sound.announceSequence(clips); },
    isAnnouncing: () => sound.isAnnouncing(),
    onAchievementEvent: (type, payload) => {
      if (type === "justParry") {
        matchJustParries++;
        if (FG.Phase6) notifyHrUnlocks(FG.Phase6.recordEvent("justParry", { justParriesInMatch: matchJustParries }));
      } else if (FG.Phase6) {
        notifyHrUnlocks(FG.Phase6.recordEvent(type, payload));
      }
    },
    onRoundWin: (winner, flawless) => {
      if (winner.slot === 0 && flawless) {
        matchHadFlawless = true;
        if (FG.Phase6) notifyHrUnlocks(FG.Phase6.recordEvent("flawless", {}));
      }
      sound.announceWinner(winner.def.name, flawless, true);
    },
    onMatchEnd: (winner) => {
      postMatchLockUntil = performance.now() + 1200;
      storyPlayerWon = winner.slot === 0;
      const loser = engine.fighters[1 - winner.slot];
      if (!sound.isAnnouncing()) sound.announceWinner(winner.def.name, false, true);
      $("post-match-bar").classList.remove("hidden");
      const postBanter = FG.getPostFightBanter && loser
        ? FG.getPostFightBanter(winner.def.id, loser.def.id, (mode === "STORY" || mode === "DAILY") && winner.slot === 0)
        : null;
      $("post-match-quote").textContent = (postBanter && postBanter.winnerLine)
        ? `"${postBanter.winnerLine}"`
        : (winner.def.winQuote ? `"${winner.def.winQuote}"` : "");
      if ($("post-match-defeated-line")) {
        $("post-match-defeated-line").textContent =
          postBanter && postBanter.loserLine && loser
            ? `${loser.def.name}: "${postBanter.loserLine}"`
            : "";
      }
      if (winner.slot === 0 && FG.Phase6) {
        notifyHrUnlocks(FG.Phase6.recordEvent("win", {}));
      }
      const s1 = engine.matchStats[0];
      const s2 = engine.matchStats[1];
      if (mode === "STORY" || mode === "DAILY") {
        storyTotalScore += s1.score;
      } else if (mode === "PARTY" && partyHost && partyHost.active) {
        $("btn-select-return").classList.add("hidden");
        partyHost.recordMatchResult(winner.slot);
        const snap = partyHost.getLobbySnapshot();
        const winName = winner.slot === 0 ? (snap.p1 ? snap.p1.name : winner.def.name) : (snap.p2 ? snap.p2.name : winner.def.name);
        $("post-match-title").textContent = `${winName} (${winner.def.name}) WINS!`;
        $("btn-rematch").textContent = "NEXT CHALLENGER →";
      } else if (mode === "SURVIVAL") {
        const sc = FG.DATA.PHASE6.overtimeSurvival.rules.scoring;
        const hl = FG.DATA.PHASE6.overtimeSurvival.rules.heals;
        if (winner.slot === 0) {
          survivalState.wins++;
          const didFat = !!engine.fatalityCinematic;
          if (didFat) survivalState.fatalities++;
          survivalState.score +=
            sc.perWin +
            (didFat ? sc.perFatality : 0) +
            (matchHadFlawless ? sc.perFlawless : 0) +
            matchJustParries * sc.perJustParry +
            s1.maxCombo * sc.perComboHit;
          const p1 = engine.fighters[0];
          const curPct = p1 ? (p1.health / p1.maxHealth) * 100 : 50;
          const healPct =
            hl.normalKoPct +
            (didFat ? hl.fatalityBonusPct : 0) +
            (matchHadFlawless ? hl.flawlessBonusPct : 0) +
            matchJustParries * hl.justParryBonusPct;
          survivalState.healthPct = Math.min(hl.maxHealCapPct, curPct + healPct) / 100;
          survivalState.meter = p1 ? Math.round(p1.meter * (FG.DATA.PHASE6.overtimeSurvival.rules.meterCarryOverPct / 100)) : 0;
          survivalState.lastHealPct = Math.round(healPct);
          if (FG.Phase6) notifyHrUnlocks(FG.Phase6.recordEvent("survivalWins", { wins: survivalState.wins }));
        }
      }
      const displayScore =
        mode === "SURVIVAL" ? survivalState.score : (mode === "STORY" || mode === "DAILY") ? storyTotalScore : s1.score;
      $("post-match-stats").textContent =
        mode === "SURVIVAL"
          ? `SHIFT WINS: ${survivalState.wins}  |  SCORE: ${displayScore.toLocaleString()}${winner.slot === 0 ? `  |  +${survivalState.lastHealPct || 12}% HP HEAL` : ""}`
          : `SCORE: ${displayScore.toLocaleString()}   |   P1 — Hits: ${s1.hits} · Blocks: ${s1.blocks} · Best Combo: ${s1.maxCombo}`;

      lastSavedMatchScore = false;
      lastSavedVersusMatch = false;
      const canSaveScore = (mode === "1P" && winner.slot === 0) || (mode === "SURVIVAL" && winner.slot !== 0 && survivalState.wins > 0);
      $("score-save-row").classList.toggle("hidden", !canSaveScore || displayScore <= 0);
      $("post-match-score").textContent = `SCORE: ${displayScore.toLocaleString()}`;
      const savedName = loadPlayerName();
      if ($("score-name-input")) {
        $("score-name-input").value = savedName || "";
      }
      $("btn-save-score").disabled = false;
      $("btn-save-score").textContent = mode === "SURVIVAL" ? "SAVE SHIFT" : "SAVE SCORE";

      // Local 2P Versus match logging row
      const vsRow = $("versus-save-row");
      if (vsRow) {
        vsRow.classList.toggle("hidden", mode !== "2P");
        if (mode === "2P") {
          if ($("vs-p1-name-input")) $("vs-p1-name-input").value = savedName || "PLAYER 1";
          if ($("vs-p2-name-input")) $("vs-p2-name-input").value = loadP2Name() || "PLAYER 2";
          if ($("btn-save-versus")) {
            $("btn-save-versus").disabled = false;
            $("btn-save-versus").textContent = "LOG 2P MATCH";
          }
        }
      }

      if (mode === "ONLINE" && netplay.connected) {
        const winPlayer = winner.slot === 0 ? (netplay.p1PlayerName || "PLAYER 1") : (netplay.p2PlayerName || "PLAYER 2");
        const losePlayer = winner.slot === 0 ? (netplay.p2PlayerName || "PLAYER 2") : (netplay.p1PlayerName || "PLAYER 1");
        const loser = engine.fighters[1 - winner.slot];
        $("btn-select-return").classList.remove("hidden");
        $("post-match-title").textContent = `${winPlayer} (${winner.def.name}) WINS!`;
        $("btn-rematch").textContent = "REMATCH";
        // Host-only automatic Online 2P match report (once per match)
        const matchUid = `${netplay.roomCode}:${lastOnlineMatchPayload?.seed || 0}`;
        if (netplay.role === "host" && lastReportedOnlineMatchId !== matchUid) {
          lastReportedOnlineMatchId = matchUid;
          const finishLabel = engine.fatalityCinematic ? "FATALITY" : "KO";
          postLeaderboard({
            type: "online_match",
            v: 2,
            winner: winPlayer,
            winnerFighter: winner.def.name,
            loser: losePlayer,
            loserFighter: loser ? loser.def.name : "FIGHTER",
            rounds: `${engine.wins[0]}-${engine.wins[1]}`,
            finish: finishLabel,
            stage: engine.stage ? engine.stage.name : "ARENA",
            roomCode: netplay.roomCode
          });
          reportOnlineRoom("SELECTING", { p2Name: netplay.p2PlayerName });
        }
      } else if (mode === "PARTY" && partyHost && partyHost.active) {
        $("btn-select-return").classList.add("hidden");
        partyHost.recordMatchResult(winner.slot);
        const snap = partyHost.getLobbySnapshot();
        const winName = winner.slot === 0 ? (snap.p1 ? snap.p1.name : winner.def.name) : (snap.p2 ? snap.p2.name : winner.def.name);
        $("post-match-title").textContent = `${winName} (${winner.def.name}) WINS!`;
        $("btn-rematch").textContent = "NEXT CHALLENGER →";
      } else if (mode === "SURVIVAL") {
        $("btn-select-return").classList.toggle("hidden", storyPlayerWon);
        if (storyPlayerWon) {
          const hitBonus = survivalState.wins > 0 && survivalState.wins % 5 === 0;
          $("post-match-title").textContent = `OVERTIME WIN #${survivalState.wins}!`;
          $("btn-rematch").textContent = hitBonus ? "🚐 HILTI BONUS STAGE →" : "NEXT CHALLENGER →";
        } else {
          $("post-match-title").textContent = `SHIFT OVER — ${survivalState.wins} WINS`;
          $("btn-rematch").textContent = "NEW OVERTIME SHIFT";
        }
      } else if ((mode === "STORY" || mode === "DAILY") && activeStory) {
        // Hide FIGHTER SELECT on Story/Daily post-match so players always proceed to Next Stage / Ending / Run Summary & High Score!
        $("btn-select-return").classList.add("hidden");
        if (storyPlayerWon) {
          const isFinal = storyStep + 1 >= activeStory.stages.length;
          $("post-match-title").textContent = isFinal
            ? (mode === "DAILY" ? "DAILY SHIFT COMPLETE!" : "FINAL BOSS DEFEATED!")
            : `STAGE ${storyStep + 1} CLEARED!`;
          $("btn-rematch").textContent = isFinal ? "VIEW ENDING →" : "NEXT STAGE →";
        } else {
          $("post-match-title").textContent = `GAME OVER — DEFEATED BY ${winner.def.name}`;
          $("btn-rematch").textContent = "RUN SUMMARY →";
        }
      } else {
        $("btn-select-return").classList.remove("hidden");
        $("post-match-title").textContent = `${winner.def.name} WINS THE MATCH`;
        $("btn-rematch").textContent = "REMATCH";
      }
    }
  });
  if (FG.Diag) FG.Diag.attachEngine(engine);

  // --- BONUS STAGE ENGINE ("WRECK THE HILTI VAN") ---
  const bonusEngine = new FG.BonusEngine({
    onSound: (name) => sound.play(name),
    onVoice: (fighter, kind) => {
      if (fighter?.def?.voice) {
        sound.playVoice(fighter.slot, fighter.def.voice.type, kind, fighter.def.voice.pitch || 1.0);
      }
    },
    onEffect: (type, x, y, color, count) => renderer.spawnEffect(type, x, y, color, count),
    onBanner: (title, subtitle, duration) => showBanner(title, subtitle, duration),
    onHudUpdate: (bEng) => updateBonusHud(bEng),
    onBonusEnd: (stats) => showBonusTally(stats)
  });

  function updateBonusHud(bEng) {
    if (!bEng || !bEng.fighters.length || !bEng.bonusVan) return;
    const p1 = bEng.fighters[0];
    $("p1-name").textContent = p1.def.name;
    $("p1-hp").style.width = "100%";
    if ($("p1-hp-trail")) $("p1-hp-trail").style.width = "100%";
    $("p1-pips").innerHTML = "";
    const p1M = Math.min(100, Math.round(p1.meter * 2) / 2);
    const m1El = $("p1-meter");
    m1El.style.width = `${p1M}%`;
    m1El.classList.toggle("super-ready", p1M >= 100);
    m1El.classList.toggle("special-ready", p1M >= 50 && p1M < 100);
    const scSpecial = input.getLabels().special;
    const p1Tag = $("p1-meter-tag");
    if (p1M >= 100) { p1Tag.textContent = `ULTIMATE READY! [${scSpecial}]`; p1Tag.className = "meter-tag super"; }
    else if (p1M >= 50) { p1Tag.textContent = `SPECIAL READY [${scSpecial}]`; p1Tag.className = "meter-tag ready"; }
    else { p1Tag.textContent = ""; p1Tag.className = "meter-tag"; }

    // Swap P2 HUD side cleanly to HILTI VAN integrity + Hoover counter
    $("p2-name").textContent = "HILTI VAN";
    const vanPct = `${Math.round(bEng.getVanHpPct() * 1000) / 10}%`;
    $("p2-hp").style.width = vanPct;
    if ($("p2-hp-trail")) $("p2-hp-trail").style.width = vanPct;
    $("p2-pips").innerHTML = "";
    $("p2-meter").style.width = `${Math.min(100, (bEng.bonusStats.hooversSmashed / 4) * 100)}%`;
    const p2Tag = $("p2-meter-tag");
    p2Tag.textContent = `HOOVERS: ${bEng.bonusStats.hooversSmashed}/4`;
    p2Tag.className = "meter-tag ready";

    const tEl = $("round-timer");
    tEl.textContent = String(bEng.roundTime).padStart(2, "0");
    tEl.classList.toggle("is-urgent", bEng.phase === "FIGHT" && bEng.roundTime <= 8);

    const p1Combo = $("p1-combo");
    if (p1.comboCount >= 2) {
      p1Combo.textContent = `${p1.comboCount} HIT SMASH!`;
      p1Combo.classList.remove("hidden");
      p1Combo.classList.toggle("hot", p1.comboCount >= 5);
    } else {
      p1Combo.classList.add("hidden");
    }
    $("p2-combo").classList.add("hidden");
  }

  let bonusTallyLockUntil = 0;
  let bonusFromSurvival = false;
  let matchJustParries = 0;
  let matchHadFlawless = false;
  const survivalState = { wins: 0, score: 0, fatalities: 0, healthPct: 1, meter: 0, recentOpps: [], lastHealPct: 12 };
  let hrToastTimer = null;

  function notifyHrUnlocks(list) {
    if (!list || !list.length) return;
    const el = $("hr-toast");
    if (!el) return;
    const first = list[0];
    el.textContent = `📋 HR FILE UNLOCKED: ${first.title.toUpperCase()} — ${first.desc}`;
    el.classList.remove("hidden");
    sound.play("cashRegister");
    if (hrToastTimer) clearTimeout(hrToastTimer);
    hrToastTimer = setTimeout(() => { el.classList.add("hidden"); hrToastTimer = null; }, 4200);
  }

  function startSurvivalRun() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    survivalState.wins = 0;
    survivalState.score = 0;
    survivalState.fatalities = 0;
    survivalState.healthPct = 1;
    survivalState.meter = 0;
    survivalState.recentOpps = [];
    survivalState.lastHealPct = 12;
    launchNextSurvivalBout();
  }

  function launchNextSurvivalBout() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    const opp = FG.Phase6.pickNextSurvivalOpponent(hero.id, survivalState.recentOpps, isFighterUnlocked);
    survivalState.recentOpps = [...survivalState.recentOpps, opp.id].slice(-4);
    const oppIdx = FG.DATA.FIGHTERS.findIndex((f) => f.id === opp.id);
    selectedP2 = oppIdx >= 0 ? oppIdx : (selectedP1 + 1) % FG.DATA.FIGHTERS.length;
    selectedStage = Math.floor(Math.random() * FG.DATA.STAGES.length);
    difficulty = FG.Phase6.getSurvivalTier(survivalState.wins);
    startFight("1P", null, {
      roundsToWin: 1,
      carryHealthPct: survivalState.healthPct,
      carryMeter: survivalState.meter
    });
  }

  function startBonusStage(fromStory = false, fromSurvival = false) {
    bonusActive = true;
    bonusFromStory = !!fromStory;
    bonusFromSurvival = !!fromSurvival;
    engine.phase = "MENU"; // Clear previous Stage 3 MATCH_END so Space/J/Enter never skips the Bonus Stage!
    engine.paused = false;
    const f1 = FG.DATA.FIGHTERS[selectedP1];
    const forecourt = FG.DATA.STAGES.find((s) => s.id === "bonk_front") || FG.DATA.STAGES[1] || FG.DATA.STAGES[0];
    assets.preloadFighter(f1.id);
    assets.preloadStage(forecourt.id);
    assets.preloadProps();
    assets.preloadBonusAssets();
    if (f1.voice?.type) sound.preloadVoicePack(f1.voice.type);

    const p1Port = assets.getPortrait(f1.id);
    if (p1Port && $("p1-hud-portrait")) $("p1-hud-portrait").src = p1Port.src;
    if ($("p2-hud-portrait")) $("p2-hud-portrait").src = "assets/bonus/hilti_van_0.png";
    for (const k of Object.keys(_hudCache)) delete _hudCache[k];

    $("bonus-tally-modal").classList.add("hidden");
    showScreen("FIGHT");
    $("post-match-bar").classList.add("hidden");
    $("practice-bar").classList.add("hidden");
    input.setTwoPlayerLocal(false);
    input.clearBuffers();
    bonusEngine.startBonus(f1, forecourt);
    assets.playStageVideo(forecourt.id);
    sound.startStageMusic(forecourt.id);
  }

  function showBonusTally(stats) {
    bonusTallyLockUntil = performance.now() + 1000;
    if (FG.Phase6) {
      notifyHrUnlocks(FG.Phase6.recordEvent("bonus", { vanTotaled: stats.vanTotaled, timeLeft: stats.timeRemaining || 0 }));
    }
    if (bonusFromStory) {
      storyTotalScore += stats.totalBonus;
    } else if (bonusFromSurvival) {
      const hl = FG.DATA.PHASE6.overtimeSurvival.rules.heals;
      const sc = FG.DATA.PHASE6.overtimeSurvival.rules.scoring;
      survivalState.score += stats.totalBonus + (stats.vanTotaled ? sc.hiltiVanClear : 0);
      survivalState.healthPct = Math.min(hl.maxHealCapPct / 100, survivalState.healthPct + hl.bonusStageClearPct / 100);
    }
    $("bonus-tally-heading").textContent = stats.vanTotaled ? "🏆 HILTI VAN TOTALED!" : "🚐 BONUS STAGE COMPLETE!";
    $("bonus-tally-sub").textContent = stats.vanTotaled
      ? `${stats.fighterName} DEMOLISHED THE VAN ON THE FORECOURT!`
      : `${stats.fighterName} WRECKED ${stats.vanDamagePct}% OF THE HILTI VAN`;
    $("bt-van-dmg").textContent = `${stats.vanDamagePct}% (+${stats.vanDamagePts.toLocaleString()})`;
    $("bt-zones").textContent = `${stats.zonesWrecked}/2 (+${stats.zoneBonusPts.toLocaleString()})`;
    $("bt-hoovers").textContent = `${stats.hooversSmashed}/${stats.hooversTotal} (+${stats.hooverPts.toLocaleString()})`;
    $("bt-perfect").textContent = `+${stats.perfectBonus.toLocaleString()}`;
    $("bt-time").textContent = `+${stats.timeBonus.toLocaleString()}`;
    $("bt-total").textContent = `+${stats.totalBonus.toLocaleString()} PTS`;

    $("btn-bonus-continue").classList.toggle("hidden", !(bonusFromStory || bonusFromSurvival));
    $("btn-bonus-replay").classList.toggle("hidden", bonusFromStory || bonusFromSurvival);
    $("btn-bonus-fighter").classList.toggle("hidden", bonusFromStory || bonusFromSurvival);
    $("btn-bonus-title").classList.toggle("hidden", bonusFromStory || bonusFromSurvival);
    $("bonus-tally-modal").classList.remove("hidden");
    sound.play("cashRegister");
  }

  function finishBonusToStoryStage4() {
    $("bonus-tally-modal").classList.add("hidden");
    const wasSurv = bonusFromSurvival;
    bonusActive = false;
    bonusFromStory = false;
    bonusFromSurvival = false;
    if (wasSurv) {
      launchNextSurvivalBout();
      return;
    }
    storyStep = 3; // Proceed directly to Stage 4!
    showScreen("STORY_CARD");
  }

  if ($("btn-bonus-continue")) $("btn-bonus-continue").onclick = finishBonusToStoryStage4;
  if ($("btn-bonus-replay")) $("btn-bonus-replay").onclick = () => startBonusStage(false);
  if ($("btn-bonus-fighter")) {
    $("btn-bonus-fighter").onclick = () => {
      $("bonus-tally-modal").classList.add("hidden");
      bonusActive = false;
      showScreen("FIGHTER_SELECT");
    };
  }
  if ($("btn-bonus-title")) {
    $("btn-bonus-title").onclick = () => {
      $("bonus-tally-modal").classList.add("hidden");
      bonusActive = false;
      showScreen("TITLE");
    };
  }

  // --- ONLINE 2P ROLLBACK NETPLAY MANAGER ---
  let lastOnlineMatchPayload = null;
  const setOnlineStatus = (msg, isError = false) => {
    const el = $("online-status");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
  };

  function startOnlineMatch(payload) {
    lastOnlineMatchPayload = payload;
    selectedP1 = payload.p1Idx;
    selectedP2 = payload.p2Idx;
    selectedStage = payload.stageIdx;
    const f1 = FG.DATA.FIGHTERS[selectedP1];
    const f2 = FG.DATA.FIGHTERS[selectedP2];
    const stage = FG.DATA.STAGES[selectedStage];
    assets.preloadFighter(f1.id);
    assets.preloadFighter(f2.id);
    assets.preloadStage(stage.id);
    assets.preloadProps();
    if (f1.voice?.type) sound.preloadVoicePack(f1.voice.type);
    if (f2.voice?.type) sound.preloadVoicePack(f2.voice.type);

    const p1Label = netplay.p1PlayerName ? `${netplay.p1PlayerName} (${f1.name})` : f1.name;
    const p2Label = netplay.p2PlayerName ? `${netplay.p2PlayerName} (${f2.name})` : f2.name;
    $("vs-p1-name").textContent = p1Label;
    $("vs-p2-name").textContent = p2Label;
    $("vs-stage-name").textContent = `${stage.name} · ONLINE P2P`;
    if (netplay.role === "host") {
      reportOnlineRoom("FIGHTING", {
        p1Fighter: f1.name,
        p2Name: netplay.p2PlayerName,
        p2Fighter: f2.name,
        stage: stage.name
      });
    }
    const p1Port = assets.getPortrait(f1.id);
    const p2Port = assets.getPortrait(f2.id);
    if (p1Port) {
      $("vs-p1-portrait").src = p1Port.src;
      if ($("p1-hud-portrait")) $("p1-hud-portrait").src = p1Port.src;
    }
    if (p2Port) {
      $("vs-p2-portrait").src = p2Port.src;
      if ($("p2-hud-portrait")) $("p2-hud-portrait").src = p2Port.src;
    }
    const banter = FG.getIntroBanter ? FG.getIntroBanter(f1.id, f2.id) : null;
    if ($("vs-p1-quote")) $("vs-p1-quote").textContent = banter ? `"${banter.p1}"` : "";
    if ($("vs-p2-quote")) $("vs-p2-quote").textContent = banter ? `"${banter.p2}"` : "";

    showScreen("VS");
    sound.play("vsClash");
    netplay.localVsReady = false;
    netplay.remoteVsReady = false;
    const launchSynced = () => {
      if (screen !== "VS" || !netplay.connected) return;
      showScreen("FIGHT");
      $("post-match-bar").classList.add("hidden");
      $("practice-bar").classList.add("hidden");
      input.setTwoPlayerLocal(false);
      input.clearBuffers();
      const moods = stage.moods || [];
      const stageMood = moods.length ? moods[(payload.stageMoodIdx || 0) % moods.length] : null;
      netplay.resetMatchState();
      engine.startMatch(f1, f2, stage, { mode: "ONLINE", difficulty: "medium", seed: payload.seed, stageMood });
      assets.playStageVideo(stage.id);
      sound.startStageMusic(stage.id);
    };
    setTimeout(() => {
      if (screen !== "VS" || !netplay.connected) return;
      // Synchronized VS Ready Barrier: both phones start Frame 0 at the exact same instant!
      netplay.signalVsReady(launchSynced);
      // 1.5s safety fallback in case peer is still finishing VS screen
      setTimeout(launchSynced, 1500);
    }, 2400);
  }

  const netplay = new FG.NetplayManager({
    onStatus: (text, isErr) => setOnlineStatus(text, isErr),
    onConnected: (role) => {
      $("online-modal").classList.add("hidden");
      mode = "ONLINE";
      p2Joined = true;
      p1Locked = false;
      p2Locked = false;
      selectedP1 = 0;
      selectedP2 = 1;
      showScreen("FIGHTER_SELECT");
      sound.play("challengerEntered");
      showBanner("CHALLENGER ENTERED!", "A CONTESTANT HAS ENTERED THE ARENA", 160);
      if (role === "host") {
        netplay.sendLobby({ slot: 0, idx: selectedP1, locked: false });
        reportOnlineRoom("SELECTING", { p2Name: netplay.p2PlayerName });
      } else {
        netplay.sendLobby({ slot: 1, idx: selectedP2, locked: false });
      }
    },
    onAuthFail: () => {
      if ($("online-join-pass")) $("online-join-pass").focus();
    },
    onDisconnected: () => {
      if (netplay.role === "host") clearOnlineRoom(false);
      if (mode === "ONLINE") {
        showBanner("RIVAL DISCONNECTED", "RETURNING TO TITLE", 150);
        setTimeout(() => {
          if (!netplay.connected && mode === "ONLINE") showScreen("TITLE");
        }, 1600);
      }
    },
    onLobbyMsg: (msg) => {
      if (mode !== "ONLINE") return;
      if (msg.slot === 0) {
        if (typeof msg.idx === "number") selectedP1 = msg.idx;
        if (typeof msg.locked === "boolean") p1Locked = msg.locked;
      } else if (msg.slot === 1) {
        if (typeof msg.idx === "number") selectedP2 = msg.idx;
        if (typeof msg.locked === "boolean") p2Locked = msg.locked;
      }
      if (screen === "FIGHTER_SELECT") {
        renderFighterSelect();
        if (p1Locked && p2Locked && netplay.role === "host") {
          showScreen("ARENA_SELECT");
        }
      }
    },
    onStartMatch: (payload) => {
      startOnlineMatch(payload);
    },
    onRematch: () => {
      if (mode === "ONLINE" && netplay.role === "host" && lastOnlineMatchPayload) {
        const nextPayload = {
          ...lastOnlineMatchPayload,
          seed: Math.floor(Math.random() * 0x7fffffff) || 1337
        };
        netplay.sendStartMatch(nextPayload);
        startOnlineMatch(nextPayload);
      }
    }
  });

  // Shared Bonk & Co. Google Sheets Web App Leaderboard URL
  const LEADERBOARD_URL = "https://script.google.com/macros/s/AKfycbwK1B-wbw1VmKOsRJ8ukcQzXMUhlBshpuKDPvenjmiw86z7vDeTzMka98E5m13Sy5sgmA/exec";

  // Personal Secret Fighter Unlock (stored per-device in localStorage when Story Mode is cleared!)
  function isFighterUnlocked(id) {
    const def = FG.DATA.FIGHTERS.find((f) => f.id === id);
    if (!def || !def.secret) return true;
    try {
      return localStorage.getItem(`bonk_kombat_unlock_${id}`) === "1";
    } catch (_) {
      return false;
    }
  }
  function unlockFighter(id) {
    try {
      const wasUnlocked = localStorage.getItem(`bonk_kombat_unlock_${id}`) === "1";
      localStorage.setItem(`bonk_kombat_unlock_${id}`, "1");
      return !wasUnlocked;
    } catch (_) {
      return false;
    }
  }
  FG.isFighterUnlocked = isFighterUnlocked;

  function emptyScoreBoard() {
    return { v: 2, story: [], arcade: [], versus2p: [], onlineMatches: [], onlineLive: [] };
  }

  function loadScoreBoard() {
    try {
      const raw = JSON.parse(localStorage.getItem(SCORE_KEY) || "null");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        return {
          v: 2,
          story: Array.isArray(raw.story) ? raw.story : [],
          arcade: Array.isArray(raw.arcade) ? raw.arcade : [],
          versus2p: Array.isArray(raw.versus2p) ? raw.versus2p : [],
          onlineMatches: Array.isArray(raw.onlineMatches) ? raw.onlineMatches : [],
          onlineLive: Array.isArray(raw.onlineLive) ? raw.onlineLive : []
        };
      }
    } catch (_) {}
    return emptyScoreBoard();
  }

  function _cacheScoreBoard(data) {
    if (!data) return;
    let board = emptyScoreBoard();
    if (Array.isArray(data)) {
      // Graceful fallback if legacy flat array is ever returned
      for (const s of data) {
        if (!s || !(Number(s.score) > 0)) continue;
        const item = {
          name: cleanPlayerName(s.name, "BONK"),
          fighter: String(s.fighter || "FIGHTER").toUpperCase().slice(0, 14),
          mode: String(s.mode || "1P").toUpperCase().slice(0, 18),
          score: Math.round(Number(s.score) || 0)
        };
        if (item.mode.startsWith("1P")) board.arcade.push(item);
        else board.story.push(item);
      }
      board.story.sort((a, b) => b.score - a.score);
      board.arcade.sort((a, b) => b.score - a.score);
      board.story = board.story.slice(0, 15);
      board.arcade = board.arcade.slice(0, 15);
    } else if (typeof data === "object") {
      board = {
        v: 2,
        story: Array.isArray(data.story) ? data.story.slice(0, 15) : [],
        arcade: Array.isArray(data.arcade) ? data.arcade.slice(0, 15) : [],
        survival: Array.isArray(data.survival) ? data.survival.slice(0, 15) : [],
        versus2p: Array.isArray(data.versus2p) ? data.versus2p.slice(0, 15) : [],
        onlineMatches: Array.isArray(data.onlineMatches) ? data.onlineMatches.slice(0, 15) : [],
        onlineLive: Array.isArray(data.onlineLive) ? data.onlineLive : []
      };
    }
    try { localStorage.setItem(SCORE_KEY, JSON.stringify(board)); } catch (_) {}
  }

  function postLeaderboard(payload, useBeacon = false) {
    if (!LEADERBOARD_URL || !payload) return;
    const body = JSON.stringify(payload);
    if (useBeacon && navigator.sendBeacon) {
      try {
        navigator.sendBeacon(LEADERBOARD_URL, new Blob([body], { type: "text/plain;charset=utf-8" }));
        return;
      } catch (_) {}
    }
    fetch(LEADERBOARD_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && (data.v === 2 || Array.isArray(data))) {
          _cacheScoreBoard(data);
          updateTitleTicker();
          if ($("scores-modal") && !$("scores-modal").classList.contains("hidden")) {
            renderHighScores(false);
          }
        }
      })
      .catch(() => {});
  }

  function stopOnlineKeepalive() {
    if (onlineKeepaliveTimer) {
      clearInterval(onlineKeepaliveTimer);
      onlineKeepaliveTimer = null;
    }
  }

  function reportOnlineRoom(status, extra = {}) {
    if (netplay.role !== "host" || !netplay.roomCode) return;
    const payload = {
      type: "online_status",
      v: 2,
      roomCode: netplay.roomCode,
      status,
      p1Name: netplay.p1PlayerName || loadPlayerName() || "HOST",
      p1Fighter: extra.p1Fighter || "",
      p2Name: extra.p2Name || "",
      p2Fighter: extra.p2Fighter || "",
      stage: extra.stage || "",
      locked: !!netplay.password
    };
    lastOnlineRoomStatus = payload;
    postLeaderboard(payload, false);
    if (!onlineKeepaliveTimer) {
      onlineKeepaliveTimer = setInterval(() => {
        if (netplay.role === "host" && netplay.roomCode && lastOnlineRoomStatus) {
          postLeaderboard(lastOnlineRoomStatus, false);
        } else {
          stopOnlineKeepalive();
        }
      }, 4 * 60 * 1000);
    }
  }

  function clearOnlineRoom(useBeacon = false) {
    stopOnlineKeepalive();
    const code = (lastOnlineRoomStatus && lastOnlineRoomStatus.roomCode) || (netplay.role === "host" ? netplay.roomCode : "");
    lastOnlineRoomStatus = null;
    if (code) {
      postLeaderboard({ type: "online_clear", roomCode: code }, useBeacon);
    }
  }

  async function syncScoresFromCloud() {
    if (!LEADERBOARD_URL) return loadScoreBoard();
    try {
      const res = await fetch(`${LEADERBOARD_URL}?v=2&t=${Date.now()}`, { method: "GET" });
      if (!res.ok) return loadScoreBoard();
      const data = await res.json();
      if (data && (data.v === 2 || Array.isArray(data))) {
        _cacheScoreBoard(data);
        updateTitleTicker();
        if (!$("scores-modal").classList.contains("hidden")) {
          renderHighScores(false);
        }
      }
    } catch (_) {}
    return loadScoreBoard();
  }

  function saveHighScore(playerName, fighterName, modeLabel, score) {
    const entry = {
      type: "score",
      v: 2,
      name: cleanPlayerName(playerName, "BONK"),
      fighter: fighterName,
      mode: modeLabel,
      score: Math.round(Number(score) || 0)
    };
    savePlayerName(entry.name);
    const board = loadScoreBoard();
    const targetList = String(modeLabel || "").toUpperCase().startsWith("1P") ? board.arcade : board.story;
    targetList.push({ name: entry.name, fighter: entry.fighter, mode: entry.mode, score: entry.score });
    targetList.sort((a, b) => b.score - a.score);
    if (targetList.length > 15) targetList.length = 15;
    _cacheScoreBoard(board);
    updateTitleTicker();
    postLeaderboard(entry, false);
  }

  function stopOnlineScoresRefresh() {
    if (onlineScoresRefreshTimer) {
      clearInterval(onlineScoresRefreshTimer);
      onlineScoresRefreshTimer = null;
    }
  }

  function startOnlineScoresRefreshIfNeeded() {
    stopOnlineScoresRefresh();
    if (activeScoreTab === "online" && $("scores-modal") && !$("scores-modal").classList.contains("hidden")) {
      onlineScoresRefreshTimer = setInterval(() => {
        if (activeScoreTab !== "online" || $("scores-modal").classList.contains("hidden")) {
          stopOnlineScoresRefresh();
          return;
        }
        syncScoresFromCloud();
      }, 15000);
    }
  }

  function setScoreTab(tabId, playSfx = true) {
    if (!SCORE_TABS.includes(tabId)) return;
    activeScoreTab = tabId;
    document.querySelectorAll(".scores-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.scoreTab === tabId);
    });
    if (playSfx) sound.play("whoosh");
    renderHighScores(false);
    startOnlineScoresRefreshIfNeeded();
  }

  function stepScoreTab(dir) {
    const idx = SCORE_TABS.indexOf(activeScoreTab);
    const next = SCORE_TABS[(idx + dir + SCORE_TABS.length) % SCORE_TABS.length];
    setScoreTab(next, true);
  }

  function renderHighScores(refreshCloud = true) {
    const board = loadScoreBoard();
    const thead = $("scores-thead");
    const tbody = $("scores-tbody");
    const liveWrap = $("scores-online-live-wrap");
    const liveList = $("scores-online-live-list");
    const tableHeading = $("scores-table-heading");
    const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    document.querySelectorAll(".scores-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.scoreTab === activeScoreTab);
    });

    if (liveWrap) liveWrap.classList.toggle("hidden", activeScoreTab !== "online");
    if (tableHeading) tableHeading.classList.toggle("hidden", activeScoreTab !== "online");

    if (activeScoreTab === "story") {
      if (thead) thead.innerHTML = "<tr><th>#</th><th>PLAYER</th><th>FIGHTER</th><th>STAGE</th><th>SCORE</th></tr>";
      const list = board.story.slice(0, 15);
      tbody.innerHTML = list.length
        ? list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${esc(s.fighter)}</td><td>${esc(s.mode)}</td><td>${Number(s.score || 0).toLocaleString()}</td></tr>`).join("")
        : `<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:18px;">No Story Mode runs recorded yet — beat the Tower to claim #1!</td></tr>`;
    } else if (activeScoreTab === "arcade") {
      if (thead) thead.innerHTML = "<tr><th>#</th><th>PLAYER</th><th>FIGHTER</th><th>DIFFICULTY</th><th>SCORE</th></tr>";
      const list = board.arcade.slice(0, 15);
      tbody.innerHTML = list.length
        ? list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${esc(s.fighter)}</td><td>${esc(s.mode)}</td><td>${Number(s.score || 0).toLocaleString()}</td></tr>`).join("")
        : `<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:18px;">No 1P Arcade scores yet — win an Arcade match to claim #1!</td></tr>`;
    } else if (activeScoreTab === "survival") {
      if (thead) thead.innerHTML = "<tr><th>#</th><th>PLAYER</th><th>FIGHTER</th><th>WINS</th><th>SCORE</th></tr>";
      const list = (board.survival || []).slice(0, 15);
      tbody.innerHTML = list.length
        ? list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${esc(s.fighter)}</td><td>${Number(s.wins || 0)}</td><td>${Number(s.score || 0).toLocaleString()}</td></tr>`).join("")
        : `<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:18px;">No Overtime Shift runs yet — pick 🔥 OVERTIME SHIFT in Battle Mode!</td></tr>`;
    } else if (activeScoreTab === "hr") {
      const hr = FG.Phase6 ? FG.Phase6.getHrState() : { unlocked: {} };
      const all = (FG.DATA.PHASE6 && FG.DATA.PHASE6.hrAchievements) || [];
      const unlockedCount = all.filter((a) => !!hr.unlocked[a.id]).length;
      if (thead) thead.innerHTML = `<tr><th>STATUS</th><th>HR FILE (${unlockedCount}/${all.length})</th><th>REQUIREMENT</th></tr>`;
      tbody.innerHTML = all
        .map((a) => {
          const ok = !!hr.unlocked[a.id];
          return `<tr class="${ok ? "hr-row-unlocked" : "hr-row-locked"}"><td>${ok ? "✅" : "🔒"}</td><td><b>${esc(a.title)}</b></td><td>${esc(a.desc)}</td></tr>`;
        })
        .join("");
    } else if (activeScoreTab === "versus2p") {
      if (thead) thead.innerHTML = "<tr><th>WINNER</th><th>MATCHUP</th><th>ROUNDS</th><th>FINISH</th></tr>";
      const list = board.versus2p.slice(0, 15);
      tbody.innerHTML = list.length
        ? list.map((m) => `<tr><td><b>${esc(m.winner)}</b></td><td>${esc(m.winnerFighter)} vs ${esc(m.loserFighter)} (${esc(m.loser)})</td><td>${esc(m.rounds)}</td><td>${esc(m.finish)}</td></tr>`).join("")
        : `<tr><td colspan="4" style="text-align:center;color:#9ca3af;padding:18px;">No Local 2P matches logged yet — play 2P Versus and tap LOG 2P MATCH!</td></tr>`;
    } else if (activeScoreTab === "online") {
      // Top: Live & Open Online Rooms
      if (liveList) {
        const rooms = board.onlineLive || [];
        if (!rooms.length) {
          liveList.innerHTML = `<div class="live-room-empty">No live online rooms right now — open Online 2P to host one!</div>`;
        } else {
          liveList.innerHTML = rooms
            .map((r) => {
              const isFighting = r.status === "FIGHTING";
              const isWaiting = r.status === "WAITING";
              const text = isFighting
                ? `<span class="live-dot fighting">🔴 FIGHTING</span> <b>${esc(r.p1Name)}</b> (${esc(r.p1Fighter)}) vs <b>${esc(r.p2Name)}</b> (${esc(r.p2Fighter)}) · ${esc(r.stage)}`
                : `<span class="live-dot waiting">🟡 ${esc(r.status)}</span> <b>${esc(r.p1Name)}</b>${r.p2Name ? ` vs <b>${esc(r.p2Name)}</b>` : ""} · ROOM <code>${esc(r.roomCode)}</code>${r.locked ? " 🔒" : ""}`;
              const joinBtn = isWaiting
                ? `<button type="button" class="live-join-btn" data-join-code="${esc(r.roomCode)}" data-join-locked="${r.locked ? "1" : "0"}">JOIN</button>`
                : "";
              return `<div class="live-room-row"><div class="live-room-info">${text}</div>${joinBtn}</div>`;
            })
            .join("");
          liveList.querySelectorAll(".live-join-btn").forEach((btn) => {
            btn.onclick = () => {
              const code = btn.dataset.joinCode;
              const locked = btn.dataset.joinLocked === "1";
              closeScoresModal();
              openOnlineModal();
              if ($("online-code-input")) $("online-code-input").value = code;
              if (locked) {
                setOnlineStatus(`Room ${code} is password-protected — enter PIN and tap JOIN.`);
                if ($("online-join-pass")) $("online-join-pass").focus();
              } else {
                const pName = $("online-player-name") ? $("online-player-name").value : loadPlayerName();
                netplay.joinRoom(code, "", pName).catch(() => {});
              }
            };
          });
        }
      }
      if (thead) thead.innerHTML = "<tr><th>WINNER</th><th>MATCHUP</th><th>ROUNDS</th><th>FINISH</th><th>ARENA</th></tr>";
      const list = board.onlineMatches.slice(0, 15);
      tbody.innerHTML = list.length
        ? list.map((m) => `<tr><td><b>${esc(m.winner)}</b></td><td>${esc(m.winnerFighter)} vs ${esc(m.loserFighter)} (${esc(m.loser)})</td><td>${esc(m.rounds)}</td><td>${esc(m.finish)}</td><td>${esc(m.stage)}</td></tr>`).join("")
        : `<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:18px;">No Online 2P matches completed yet — challenge a colleague!</td></tr>`;
    }

    if (refreshCloud && LEADERBOARD_URL) {
      syncScoresFromCloud();
    }
    startOnlineScoresRefreshIfNeeded();
  }

  // Vertical Arcade Title Menu state
  let titleMenuIdx = 0;
  const titleMenuItems = Array.from(document.querySelectorAll(".arcade-menu-item"));
  let titleSpotlightIdx = 0;
  let titleSpotlightTimer = 0;
  const titleEmbers = Array.from({ length: 42 }, () => ({
    x: Math.random() * 1280,
    y: Math.random() * 720,
    r: 1.2 + Math.random() * 3.2,
    vy: -0.5 - Math.random() * 1.3,
    vx: (Math.random() - 0.5) * 0.7,
    alpha: 0.25 + Math.random() * 0.6
  }));

  function updateTitleTicker() {
    const board = loadScoreBoard();
    const el = $("title-highscore-ticker");
    if (!el) return;
    const fighterCount = FG.DATA.FIGHTERS.length;
    const arenaCount = FG.DATA.STAGES.length;
    const top = (board.story && board.story[0]) || (board.arcade && board.arcade[0]) || null;
    const topSurv = (board.survival && board.survival[0]) || null;
    const survBadge = topSurv ? ` · 🔥 OVERTIME KING: ${topSurv.name} (${topSurv.wins}W)` : "";
    const liveCount = (board.onlineLive || []).length;
    const liveBadge = liveCount > 0 ? ` · 🔴 ${liveCount} LIVE ONLINE ${liveCount === 1 ? "ROOM" : "ROOMS"}!` : "";
    if (top) {
      el.textContent = `👑 SHOWROOM CHAMPION: ${top.name} (${top.fighter}) — ${Number(top.score || 0).toLocaleString()} PTS${survBadge}${liveBadge}`;
    } else {
      el.textContent = `HIGHLAND SHOWROOM EDITION · ${fighterCount} FIGHTERS · ${arenaCount} ARENAS · CLAIM #1 HIGH SCORE!${survBadge}${liveBadge}`;
    }
  }

  function updateTitleSpotlights() {
    const fighters = FG.DATA.FIGHTERS.filter((f) => !f.secret || isFighterUnlocked(f.id));
    const leftImg = $("title-spotlight-left");
    const rightImg = $("title-spotlight-right");
    if (!leftImg || !rightImg || fighters.length < 2) return;
    const fL = fighters[titleSpotlightIdx % fighters.length];
    const fR = fighters[(titleSpotlightIdx + 5) % fighters.length];
    const pL = assets.getFighterPose(fL.id, "idle");
    const pR = assets.getFighterPose(fR.id, "idle");
    if (pL) leftImg.src = pL.src;
    if (pR) rightImg.src = pR.src;
  }

  function stepTitleEmbers() {
    const ec = $("title-embers-canvas");
    if (!ec) return;
    for (const e of titleEmbers) {
      e.x += e.vx + Math.sin(e.y * 0.015) * 0.35;
      e.y += e.vy;
      if (e.y < -10) { e.y = ec.height + 10; e.x = Math.random() * ec.width; }
      if (e.x < 0) e.x = ec.width;
      if (e.x > ec.width) e.x = 0;
    }
  }

  function renderTitleEmbersAndPulse() {
    const ec = $("title-embers-canvas");
    if (!ec) return;
    const ectx = ec.getContext("2d");
    ectx.clearRect(0, 0, ec.width, ec.height);
    for (const e of titleEmbers) {
      ectx.fillStyle = `rgba(255, ${130 + Math.floor(e.r * 25)}, 35, ${e.alpha})`;
      ectx.beginPath();
      ectx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ectx.fill();
    }
    const beat = sound.getBeatPulse ? sound.getBeatPulse() : 0;
    const emblem = $("title-emblem");
    if (emblem) {
      emblem.style.transform = `scale(${1 + beat * 0.025})`;
    }
    titleSpotlightTimer++;
    if (titleSpotlightTimer > 260) {
      titleSpotlightTimer = 0;
      titleSpotlightIdx = (titleSpotlightIdx + 1) % FG.DATA.FIGHTERS.length;
      updateTitleSpotlights();
    }
  }

  const IS_MOBILE_BATTLE = !!(FG.ENV && FG.ENV.isMobile);
  const BATTLE_OPTIONS = [
    { mode: "1P", diff: "easy", label: "1P · EASY" },
    { mode: "1P", diff: "medium", label: "1P · MEDIUM" },
    { mode: "1P", diff: "hard", label: "1P · HARD" },
    { mode: "SURVIVAL", diff: "novice", label: "🔥 OVERTIME SHIFT" },
    { mode: "DAILY", diff: "easy", label: "📅 DAILY SHIFT" },
    ...(!IS_MOBILE_BATTLE ? [{ mode: "2P", diff: "medium", label: "2P LOCAL" }] : []),
    ...(!IS_MOBILE_BATTLE ? [{ mode: "PARTY", diff: "medium", label: "🎉 PARTY TV" }] : []),
    { mode: "ONLINE", diff: "medium", label: "🌐 ONLINE 2P" }
  ];
  let battleOptIdx = 1; // Default: 1P · MEDIUM

  function setBattleOptionByIndex(idx) {
    battleOptIdx = (idx + BATTLE_OPTIONS.length) % BATTLE_OPTIONS.length;
    const opt = BATTLE_OPTIONS[battleOptIdx];
    difficulty = opt.diff;
    diffIdx = Math.max(0, DIFFS.indexOf(opt.diff));
    const lbl = $("inline-battle-label");
    if (lbl) lbl.textContent = opt.label;
  }

  function setDiffByIndex(idx) {
    diffIdx = (idx + DIFFS.length) % DIFFS.length;
    difficulty = DIFFS[diffIdx];
    const matchIdx = BATTLE_OPTIONS.findIndex((o) => o.mode === "1P" && o.diff === difficulty);
    if (matchIdx >= 0) setBattleOptionByIndex(matchIdx);
  }

  function setTitleMenuSelection(idx) {
    titleMenuIdx = (idx + titleMenuItems.length) % titleMenuItems.length;
    titleMenuItems.forEach((btn, i) => btn.classList.toggle("active", i === titleMenuIdx));
    const act = titleMenuItems[titleMenuIdx]?.dataset.action;
    if (act === "BATTLE") {
      const opt = BATTLE_OPTIONS[battleOptIdx];
      mode = opt.mode;
      modeIdx = MODES.indexOf(opt.mode);
    } else if (MODES.includes(act)) {
      mode = act;
      modeIdx = MODES.indexOf(act);
    }
  }

  function openOnlineModal() {
    if ($("online-player-name")) {
      $("online-player-name").value = loadPlayerName() || "";
    }
    $("online-modal").classList.remove("hidden");
  }

  function executeTitleMenuAction(action) {
    if (action === "BATTLE") {
      const opt = BATTLE_OPTIONS[battleOptIdx];
      difficulty = opt.diff;
      if (opt.mode === "ONLINE") {
        openOnlineModal();
        sound.play("whoosh");
        return;
      }
      if (opt.mode === "PARTY") {
        openPartyHost();
        sound.play("gong");
        return;
      }
      mode = opt.mode;
      modeIdx = MODES.indexOf(opt.mode);
      sound.play("gong");
      showScreen("FIGHTER_SELECT");
      return;
    }
    if (action === "ONLINE") {
      openOnlineModal();
      sound.play("whoosh");
      return;
    }
    if (action === "SCORES") {
      renderHighScores();
      $("scores-modal").classList.remove("hidden");
      sound.play("whoosh");
      return;
    }
    if (action === "CONTROLS") {
      renderControlsModal(input.activeScheme);
      $("controls-modal").classList.remove("hidden");
      sound.play("whoosh");
      return;
    }
    if (action === "FULLSCREEN") {
      toggleFullscreen();
      sound.play("whoosh");
      return;
    }
    if (action === "QUIT") {
      quitGame();
      return;
    }
    if (MODES.includes(action)) {
      mode = action;
      modeIdx = MODES.indexOf(action);
      sound.play("gong");
      showScreen("FIGHTER_SELECT");
    }
  }

  function setModeByIndex(idx) {
    modeIdx = (idx + MODES.length) % MODES.length;
    mode = MODES[modeIdx];
    setTitleMenuSelection(modeIdx);
  }

  function showScreen(next) {
    if (screen === "FIGHTER_SELECT" && next !== "FIGHTER_SELECT") {
      clearRouletteTimers();
    }
    screen = next;
    $("title-screen").classList.toggle("hidden", next !== "TITLE");
    $("select-screen").classList.toggle("hidden", next !== "FIGHTER_SELECT");
    $("arena-screen").classList.toggle("hidden", next !== "ARENA_SELECT");
    $("story-screen").classList.toggle("hidden", next !== "STORY_CARD");
    $("ending-screen").classList.toggle("hidden", next !== "ENDING");
    $("arcade-summary-screen").classList.toggle("hidden", next !== "ARCADE_SUMMARY");
    $("vs-screen").classList.toggle("hidden", next !== "VS");
    if ($("party-lobby-screen")) $("party-lobby-screen").classList.toggle("hidden", next !== "PARTY_LOBBY");
    if ($("party-corner-qr")) {
      $("party-corner-qr").classList.toggle("hidden", !(mode === "PARTY" && partyHost && partyHost.active && next === "FIGHT"));
    }
    $("hud").classList.toggle("hidden", next !== "FIGHT");
    $("pause-modal").classList.add("hidden");
    engine.paused = false;

    if (next === "TITLE") {
      if (netplay && netplay.role === "host") clearOnlineRoom(false);
      if (netplay && netplay.connected) netplay.disconnect();
      if ($("netplay-hud-badge")) $("netplay-hud-badge").classList.add("hidden");
    }
    if (next !== "FIGHT") {
      bonusActive = false;
      engine.phase = "MENU";
      bonusEngine.phase = "MENU";
      assets.pauseAllVideos();
      $("post-match-bar").classList.add("hidden");
      $("bonus-tally-modal").classList.add("hidden");
      $("announcer-banner").classList.add("hidden");
      if (bonktasticTimer) { clearTimeout(bonktasticTimer); bonktasticTimer = null; }
      const cameoEl = $("bonktastic-cameo");
      if (cameoEl) { cameoEl.classList.remove("active"); cameoEl.classList.add("hidden"); }
      if (next === "TITLE" || next === "FIGHTER_SELECT" || next === "ARENA_SELECT" || next === "STORY_CARD") {
        if (sound.ctx) sound.startStageMusic("title");
      } else if (next === "ENDING" || next === "ARCADE_SUMMARY") {
        if (sound.ctx) sound.startStageMusic("ending");
      } else {
        sound.stopMusic();
      }
    }
    if (next === "TITLE") {
      updateTitleTicker();
      updateTitleSpotlights();
      setTitleMenuSelection(titleMenuIdx);
    } else if (next === "FIGHTER_SELECT") {
      p1Locked = false;
      p2Locked = false;
      p2Joined = mode === "2P" || mode === "ONLINE";
      storyStep = 0;
      storyTotalScore = 0;
      storyBonusDone = false;
      renderFighterSelect();
      if (mode !== "ONLINE") sound.announceClip("choose_fighter");
    } else if (next === "ARENA_SELECT") {
      renderArenaSelect();
      sound.announceClip("select_arena");
    } else if (next === "STORY_CARD") {
      renderStoryCard();
    } else if (next === "ENDING") {
      renderEnding();
    } else if (next === "ARCADE_SUMMARY") {
      renderArcadeSummary();
    }
  }

  let bonktasticTimer = null;
  function triggerBonktasticCameo() {
    const cameoEl = $("bonktastic-cameo");
    const imgEl = $("bonktastic-portrait");
    if (!cameoEl || !imgEl) return;
    const activeIds = new Set((engine.fighters || []).map((f) => f?.def?.id).filter(Boolean));
    const pool = FG.DATA.FIGHTERS.filter(
      (f) => !activeIds.has(f.id) && (!f.secret || isFighterUnlocked(f.id))
    );
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const cached = assets.getPortrait ? assets.getPortrait(pick.id) : null;
    imgEl.src = cached ? cached.src : pick.portrait;
    if (bonktasticTimer) clearTimeout(bonktasticTimer);
    cameoEl.classList.remove("hidden", "active");
    void cameoEl.offsetWidth;
    cameoEl.classList.add("active");
    sound.playBonktastic();
    bonktasticTimer = setTimeout(() => {
      cameoEl.classList.remove("active");
      cameoEl.classList.add("hidden");
      bonktasticTimer = null;
    }, 950);
  }

  function showBanner(title, subtitle, duration = 60) {
    $("banner-title").textContent = title;
    $("banner-sub").textContent = subtitle || "";
    const bannerEl = $("announcer-banner");
    bannerEl.classList.remove("hidden");
    const plate = bannerEl.querySelector(".banner-plate-box");
    if (plate) {
      plate.classList.remove("slam");
      void plate.offsetWidth;
      plate.classList.add("slam");
    }
    bannerTimer = duration;
  }

  const _hudCache = {};
  function updateHud(eng) {
    if (eng.fighters.length < 2) return;
    const [p1, p2] = eng.fighters;

    if (_hudCache.p1Name !== p1.def.name) {
      _hudCache.p1Name = p1.def.name;
      $("p1-name").textContent = p1.def.name;
    }
    if (_hudCache.p2Name !== p2.def.name) {
      _hudCache.p2Name = p2.def.name;
      $("p2-name").textContent = p2.def.name;
    }

    const p1HpNum = Math.round(Math.max(0, (p1.health / p1.maxHealth) * 1000)) / 10;
    const p2HpNum = Math.round(Math.max(0, (p2.health / p2.maxHealth) * 1000)) / 10;
    if (_hudCache.p1Hp !== p1HpNum) {
      _hudCache.p1Hp = p1HpNum;
      const p1Pct = `${p1HpNum}%`;
      const p1Bar = $("p1-hp");
      p1Bar.style.width = p1Pct;
      if ($("p1-hp-trail")) $("p1-hp-trail").style.width = p1Pct;
      if (p1Bar.parentElement) p1Bar.parentElement.classList.toggle("is-danger", p1HpNum > 0 && p1HpNum < 25);
    }
    if (_hudCache.p2Hp !== p2HpNum) {
      _hudCache.p2Hp = p2HpNum;
      const p2Pct = `${p2HpNum}%`;
      const p2Bar = $("p2-hp");
      p2Bar.style.width = p2Pct;
      if ($("p2-hp-trail")) $("p2-hp-trail").style.width = p2Pct;
      if (p2Bar.parentElement) p2Bar.parentElement.classList.toggle("is-danger", p2HpNum > 0 && p2HpNum < 25);
    }

    // Reactive HUD Portraits (dirty-checked!)
    const p1Hit = p1.hitFlash > 0;
    const p1Sup = p1.meter >= 100;
    const p1Ko = p1.health <= 0 || p1.state === "dead";
    if (_hudCache.p1Hit !== p1Hit || _hudCache.p1Sup !== p1Sup || _hudCache.p1Ko !== p1Ko) {
      _hudCache.p1Hit = p1Hit; _hudCache.p1Sup = p1Sup; _hudCache.p1Ko = p1Ko;
      const p1Frame = $("p1-hud-frame");
      if (p1Frame) {
        p1Frame.classList.toggle("is-hit", p1Hit);
        p1Frame.classList.toggle("is-super", p1Sup);
        p1Frame.classList.toggle("is-ko", p1Ko);
      }
    }
    const p2Hit = p2.hitFlash > 0;
    const p2Sup = p2.meter >= 100;
    const p2Ko = p2.health <= 0 || p2.state === "dead";
    if (_hudCache.p2Hit !== p2Hit || _hudCache.p2Sup !== p2Sup || _hudCache.p2Ko !== p2Ko) {
      _hudCache.p2Hit = p2Hit; _hudCache.p2Sup = p2Sup; _hudCache.p2Ko = p2Ko;
      const p2Frame = $("p2-hud-frame");
      if (p2Frame) {
        p2Frame.classList.toggle("is-hit", p2Hit);
        p2Frame.classList.toggle("is-super", p2Sup);
        p2Frame.classList.toggle("is-ko", p2Ko);
      }
    }

    const p1M = Math.min(100, Math.round(p1.meter * 2) / 2);
    const scSpecial = input.getLabels().special;
    if (_hudCache.p1M !== p1M || _hudCache.scSpecial !== scSpecial) {
      _hudCache.p1M = p1M;
      _hudCache.scSpecial = scSpecial;
      const m1El = $("p1-meter");
      m1El.style.width = `${p1M}%`;
      m1El.classList.toggle("super-ready", p1M >= 100);
      m1El.parentElement.classList.toggle("is-full", p1M >= 100);
      m1El.parentElement.classList.toggle("is-special", p1M >= 50 && p1M < 100);
      m1El.classList.toggle("special-ready", p1M >= 50 && p1M < 100);
      const p1Tag = $("p1-meter-tag");
      if (p1M >= 100) { p1Tag.textContent = `ULTIMATE READY! [${scSpecial}]`; p1Tag.className = "meter-tag super"; }
      else if (p1M >= 50) { p1Tag.textContent = `SPECIAL READY [${scSpecial}]`; p1Tag.className = "meter-tag ready"; }
      else { p1Tag.textContent = ""; p1Tag.className = "meter-tag"; }
    }

    const p2M = Math.min(100, Math.round(p2.meter * 2) / 2);
    if (_hudCache.p2M !== p2M) {
      _hudCache.p2M = p2M;
      const m2El = $("p2-meter");
      m2El.style.width = `${p2M}%`;
      m2El.classList.toggle("super-ready", p2M >= 100);
      m2El.parentElement.classList.toggle("is-full", p2M >= 100);
      m2El.parentElement.classList.toggle("is-special", p2M >= 50 && p2M < 100);
      m2El.classList.toggle("special-ready", p2M >= 50 && p2M < 100);
      const p2Tag = $("p2-meter-tag");
      if (p2M >= 100) { p2Tag.textContent = "ULTIMATE READY!"; p2Tag.className = "meter-tag super"; }
      else if (p2M >= 50) { p2Tag.textContent = "SPECIAL READY"; p2Tag.className = "meter-tag ready"; }
      else { p2Tag.textContent = ""; p2Tag.className = "meter-tag"; }
    }

    const timerStr = eng.mode === "PRACTICE" ? "∞" : String(eng.roundTime).padStart(2, "0");
    const timerUrgent = eng.mode !== "PRACTICE" && eng.phase === "FIGHT" && eng.roundTime <= 10;
    if (_hudCache.timer !== timerStr || _hudCache.timerUrgent !== timerUrgent) {
      _hudCache.timer = timerStr;
      _hudCache.timerUrgent = timerUrgent;
      const tEl = $("round-timer");
      tEl.textContent = timerStr;
      tEl.classList.toggle("is-urgent", timerUrgent);
    }
    if (eng.mode === "PRACTICE") {
      const pStr = `Last Hit: ${eng.lastHitDamage} · Combo: ${p1.comboDamage}`;
      if (_hudCache.pStr !== pStr) {
        _hudCache.pStr = pStr;
        $("practice-stats").textContent = pStr;
      }
    }

    const w1Key = `${eng.wins[0]}/${eng.roundsToWin}`;
    if (_hudCache.w1 !== w1Key) {
      _hudCache.w1 = w1Key;
      $("p1-pips").innerHTML = renderPips(eng.wins[0], eng.roundsToWin);
    }
    const w2Key = `${eng.wins[1]}/${eng.roundsToWin}`;
    if (_hudCache.w2 !== w2Key) {
      _hudCache.w2 = w2Key;
      $("p2-pips").innerHTML = renderPips(eng.wins[1], eng.roundsToWin);
    }

    const c1Key = `${p1.comboCount}:${Math.round(p1.comboDamage)}`;
    if (_hudCache.c1Key !== c1Key) {
      const prevC1 = _hudCache.c1 || 0;
      _hudCache.c1Key = c1Key;
      _hudCache.c1 = p1.comboCount;
      const p1Combo = $("p1-combo");
      if (p1.comboCount >= 2) {
        p1Combo.textContent = `${p1.comboCount} HIT COMBO · ${Math.round(p1.comboDamage)} DMG`;
        p1Combo.classList.remove("hidden");
        p1Combo.classList.toggle("hot", p1.comboCount >= 3);
        if (p1.comboCount > prevC1) {
          p1Combo.classList.remove("pop");
          void p1Combo.offsetWidth;
          p1Combo.classList.add("pop");
        }
      } else {
        p1Combo.classList.add("hidden");
        p1Combo.classList.remove("hot", "pop");
      }
    }
    const c2Key = `${p2.comboCount}:${Math.round(p2.comboDamage)}`;
    if (_hudCache.c2Key !== c2Key) {
      const prevC2 = _hudCache.c2 || 0;
      _hudCache.c2Key = c2Key;
      _hudCache.c2 = p2.comboCount;
      const p2Combo = $("p2-combo");
      if (p2.comboCount >= 2) {
        p2Combo.textContent = `${p2.comboCount} HIT COMBO · ${Math.round(p2.comboDamage)} DMG`;
        p2Combo.classList.remove("hidden");
        p2Combo.classList.toggle("hot", p2.comboCount >= 3);
        if (p2.comboCount > prevC2) {
          p2Combo.classList.remove("pop");
          void p2Combo.offsetWidth;
          p2Combo.classList.add("pop");
        }
      } else {
        p2Combo.classList.add("hidden");
        p2Combo.classList.remove("hot", "pop");
      }
    }
  }

  function renderPips(wins, total) {
    let html = "";
    for (let i = 0; i < total; i++) {
      html += `<span class="pip ${i < wins ? "won" : ""}"></span>`;
    }
    return html;
  }

  function renderStatBars(f) {
    const r = f.stats.ratings || { atk: 7, def: 7, spd: 7 };
    return (
      `<div class="stat-bars">` +
      `<div class="stat-row"><span>ATK</span><div class="stat-track"><div class="stat-fill atk" style="width:${r.atk * 10}%"></div></div><span>${r.atk}</span></div>` +
      `<div class="stat-row"><span>DEF</span><div class="stat-track"><div class="stat-fill def" style="width:${r.def * 10}%"></div></div><span>${r.def}</span></div>` +
      `<div class="stat-row"><span>SPD</span><div class="stat-track"><div class="stat-fill spd" style="width:${r.spd * 10}%"></div></div><span>${r.spd}</span></div>` +
      `</div>`
    );
  }

  // --- FIGHTER SELECT ---
  function renderFighterSelect() {
    const fighters = FG.DATA.FIGHTERS;
    const f1 = fighters[selectedP1];
    const f2 = fighters[selectedP2];

    $("select-mode-badge").textContent =
      mode === "STORY"
        ? "STORY MODE"
        : mode === "SURVIVAL"
          ? "🔥 THE OVERTIME SHIFT"
          : mode === "DAILY"
            ? "📅 DAILY SHIFT ROSTER"
            : mode === "BONUS"
              ? "BONUS STAGE"
              : mode === "2P"
                ? "2P VERSUS"
                : mode === "PRACTICE"
                  ? "PRACTICE MODE"
                  : `1P ARCADE (${difficulty.toUpperCase()})`;

    const f1LockedSecret = Boolean(f1.secret && !isFighterUnlocked(f1.id));
    const f2LockedSecret = Boolean(f2.secret && !isFighterUnlocked(f2.id));

    $("p1-preview-name").textContent = f1LockedSecret ? "???" : f1.name;
    $("p1-preview-title").textContent = f1LockedSecret ? "SECRET FIGHTER" : f1.title;
    $("p1-preview-kit").innerHTML = f1LockedSecret
      ? `<div class="kit-locked-msg"><b>🔒 LOCKED MYSTERY FIGHTER</b><br>Complete <b>STORY MODE</b> (all 6 stages) to permanently unlock!</div>`
      : renderStatBars(f1) +
        `<div class="kit-list">` +
        `<div class="kit-row"><span class="kit-badge sp">50%</span><span class="kit-val">${f1.specials.projectile.name}</span></div>` +
        `<div class="kit-row"><span class="kit-badge sup">100%</span><span class="kit-val">${f1.superMove?.name || "SUPER"}</span></div>` +
        `<div class="kit-row"><span class="kit-badge fat">FATALITY</span><span class="kit-val">${f1.fatality.name}</span></div>` +
        `</div>`;
    const p1SpriteEl = $("p1-preview-sprite");
    const p1CrestEl = $("p1-mystery-crest");
    p1SpriteEl.classList.remove("secret-silhouette");
    if (f1LockedSecret) {
      p1SpriteEl.classList.add("hidden");
      if (p1CrestEl) p1CrestEl.classList.remove("hidden");
    } else {
      const p1Idle = assets.getFighterPose(f1.id, "idle");
      if (p1Idle) p1SpriteEl.src = p1Idle.src;
      p1SpriteEl.classList.remove("hidden");
      if (p1CrestEl) p1CrestEl.classList.add("hidden");
    }
    $("p1-lock-badge").classList.toggle("hidden", !p1Locked);

    $("p2-role-label").textContent =
      mode === "STORY" ? "STORY LADDER" : mode === "SURVIVAL" ? "ENDLESS GAUNTLET" : mode === "DAILY" ? "TODAY'S SHIFT" : p2Joined ? "PLAYER 2" : (mode === "PRACTICE" ? "TRAINING DUMMY" : "CPU OPPONENT");
    $("p2-join-prompt").classList.toggle("hidden", p2Joined || mode === "STORY" || mode === "SURVIVAL" || mode === "DAILY");

    const p2SpriteWrap = $("p2-sprite-wrap");
    const storyTowerEl = $("story-tower-preview");

    if (mode === "PARTY" && partyHost && partyHost.active) {
      partyHost.advanceToNextMatch();
      showScreen("PARTY_LOBBY");
      return;
    }
    if (mode === "SURVIVAL") {
      $("p2-preview-name").textContent = "OVERTIME SHIFT";
      $("p2-preview-title").textContent = "1-ROUND ENDLESS GAUNTLET";
      $("p2-preview-kit").innerHTML =
        `<div class="kit-locked-msg" style="border-color:rgba(250,204,21,0.55);color:#fef08a;">` +
        `<b>🔥 SINGLE-BAR SURVIVAL!</b><br>HP carries over between bouts (+12% KO heal, +18% Flawless, +10% Fatality, +25% Hilti Van every 5 wins)!</div>`;
      if (p2SpriteWrap) p2SpriteWrap.classList.add("hidden");
      if (storyTowerEl) storyTowerEl.classList.add("hidden");
    } else if (mode === "DAILY") {
      const previewDaily = FG.Phase6 ? FG.Phase6.buildDailyShiftRun(f1.id) : null;
      $("p2-preview-name").textContent = previewDaily ? previewDaily.mutator.name : "DAILY SHIFT";
      $("p2-preview-title").textContent = previewDaily ? `5-STAGE DAILY · ${previewDaily.dateStr}` : "DAILY CHALLENGE";
      $("p2-preview-kit").innerHTML =
        `<div class="kit-locked-msg" style="border-color:rgba(56,189,248,0.55);color:#e0f2fe;">` +
        `<b>📅 TODAY'S MUTATOR: ${previewDaily ? previewDaily.mutator.name : ""}</b><br>${previewDaily ? previewDaily.mutator.desc : ""}</div>`;
      if (p2SpriteWrap) p2SpriteWrap.classList.add("hidden");
      if (storyTowerEl) storyTowerEl.classList.add("hidden");
    } else if (mode === "BONUS") {
      $("p2-preview-name").textContent = "HILTI VAN";
      $("p2-preview-title").textContent = "BONK & CO. FORECOURT · 25s";
      $("p2-preview-kit").innerHTML =
        `<div class="kit-locked-msg" style="border-color:rgba(239,68,68,0.55);color:#fef08a;">` +
        `<b>🚐 WRECK THE HILTI VAN!</b><br>Walk freely in front of the van, wreck both ends, and punt spilled Hilti hoovers for massive bonus points!</div>`;
      if (p2SpriteWrap) p2SpriteWrap.classList.add("hidden");
      if (storyTowerEl) storyTowerEl.classList.add("hidden");
    } else if (mode === "STORY") {
      const meta = FG.DATA.STORY_META[f1.id] || FG.DATA.STORY_META.chris;
      const bellaUnlocked = isFighterUnlocked("bella");
      $("p2-preview-name").textContent = f1LockedSecret ? "LOCKED" : meta.subtitle;
      $("p2-preview-title").textContent = "6-STAGE HIGHLAND TOUR";
      $("p2-preview-kit").innerHTML =
        `<div class="kit-list">` +
        `<div class="kit-row"><span class="kit-badge tier1">S1–2</span><span class="kit-val">Novice → Easy</span></div>` +
        `<div class="kit-row"><span class="kit-badge tier2">S3–4</span><span class="kit-val">Medium → Tough</span></div>` +
        `<div class="kit-row"><span class="kit-badge fat">S5–6</span><span class="kit-val">Hard → Final Boss</span></div>` +
        `</div>`;
      if (p2SpriteWrap) p2SpriteWrap.classList.add("hidden");
      if (storyTowerEl) {
        storyTowerEl.classList.remove("hidden");
        const rungs = [
          { num: 6, label: "FINAL BOSS", diff: "BOSS", boss: true },
          { num: 5, label: "CHALLENGER ?", diff: "HARD" },
          { num: 4, label: "CHALLENGER ?", diff: "TOUGH" },
          { num: 3, label: "CHALLENGER ?", diff: "MEDIUM" },
          { num: 2, label: "CHALLENGER ?", diff: "EASY" },
          { num: 1, label: "CHALLENGER ?", diff: "NOVICE" }
        ];
        storyTowerEl.innerHTML =
          `<div class="tower-preview-reward${bellaUnlocked ? " unlocked" : ""}">` +
          (bellaUnlocked ? "★ SECRET FIGHTER UNLOCKED!" : "🔒 BEAT STAGE 6: UNLOCK ???") +
          `</div>` +
          rungs
            .map(
              (r) =>
                `<div class="tower-preview-rung${r.boss ? " boss" : ""}">` +
                `<span class="tpr-stage">${r.boss ? "👑" : `S${r.num}`}</span>` +
                `<span class="tpr-name">${r.label}</span>` +
                `<span class="tpr-diff">${r.diff}</span>` +
                `</div>`
            )
            .join("");
      }
    } else {
      if (p2SpriteWrap) p2SpriteWrap.classList.remove("hidden");
      if (storyTowerEl) storyTowerEl.classList.add("hidden");
      $("p2-preview-name").textContent = f2LockedSecret ? "???" : f2.name;
      $("p2-preview-title").textContent = f2LockedSecret ? "SECRET FIGHTER" : f2.title;
      $("p2-preview-kit").innerHTML = f2LockedSecret
        ? `<div class="kit-locked-msg"><b>🔒 LOCKED MYSTERY FIGHTER</b><br>Complete <b>STORY MODE</b> (all 6 stages) to permanently unlock!</div>`
        : renderStatBars(f2) +
          `<div class="kit-list">` +
          `<div class="kit-row"><span class="kit-badge sp">50%</span><span class="kit-val">${f2.specials.projectile.name}</span></div>` +
          `<div class="kit-row"><span class="kit-badge sup">100%</span><span class="kit-val">${f2.superMove?.name || "SUPER"}</span></div>` +
          `<div class="kit-row"><span class="kit-badge fat">FATALITY</span><span class="kit-val">${f2.fatality.name}</span></div>` +
          `</div>`;
      const p2SpriteEl = $("p2-preview-sprite");
      const p2CrestEl = $("p2-mystery-crest");
      p2SpriteEl.classList.remove("secret-silhouette");
      if (f2LockedSecret) {
        p2SpriteEl.classList.add("hidden");
        if (p2CrestEl) p2CrestEl.classList.remove("hidden");
      } else {
        const p2Idle = assets.getFighterPose(f2.id, "idle");
        if (p2Idle) p2SpriteEl.src = p2Idle.src;
        p2SpriteEl.classList.remove("hidden");
        if (p2CrestEl) p2CrestEl.classList.add("hidden");
      }
    }
    $("p2-lock-badge").classList.toggle("hidden", !p2Locked);

    const grid = $("portrait-grid");
    grid.innerHTML = "";

    const buildFighterTile = (f, idx) => {
      const lockedSecret = f.secret && !isFighterUnlocked(f.id);
      const tile = document.createElement("button");
      const hopCls = idx === rouletteFlashIdx ? " random-hop" : "";
      const landCls = idx === rouletteLandedIdx ? " random-landed" : "";
      tile.className = `portrait-tile${lockedSecret ? " is-locked-secret" : ""}${hopCls}${landCls}`;
      const portrait = assets.getPortrait(f.id);
      if (lockedSecret) {
        tile.innerHTML =
          `<img src="assets/ui/mystery_fighter.jpg" alt="Secret Fighter" class="mystery-tile-img" />`;
      } else if (portrait) {
        const crownHtml = FG.Phase6 && FG.Phase6.hasCrown(f.id) ? `<span class="portrait-crown" title="Story Mode Champion">👑</span>` : "";
        tile.innerHTML = `<img src="${portrait.src}" alt="${f.name}" />${crownHtml}`;
      }

      if (idx === selectedP1) {
        const ring = document.createElement("div");
        ring.className = `cursor-ring p1 ${p1Locked ? "locked" : ""}`;
        ring.innerHTML = `<span class="cursor-label">1P</span>`;
        tile.appendChild(ring);
      }

      if (mode !== "STORY" && mode !== "SURVIVAL" && mode !== "DAILY" && idx === selectedP2 && (p2Joined || p1Locked)) {
        const ring = document.createElement("div");
        ring.className = `cursor-ring p2 ${p2Locked ? "locked" : ""}`;
        ring.innerHTML = `<span class="cursor-label">${p2Joined ? "2P" : "CPU"}</span>`;
        tile.appendChild(ring);
      }

      tile.onclick = () => {
        if (mode === "ONLINE") {
          const mySlot = netplay.role === "host" ? 0 : 1;
          if (rollingSlot[mySlot]) return;
          if (lockedSecret) { sound.play("block"); return; }
          if (netplay.role === "host" && !p1Locked) {
            selectedP1 = idx;
            netplay.sendLobby({ slot: 0, idx: selectedP1, locked: false });
          } else if (netplay.role === "guest" && !p2Locked) {
            selectedP2 = idx;
            netplay.sendLobby({ slot: 1, idx: selectedP2, locked: false });
          }
          sound.play("whoosh");
          renderFighterSelect();
          return;
        }
        if (rollingSlot[0] || rollingSlot[1]) return;
        if (lockedSecret) {
          sound.play("block");
          if (mode === "STORY" || !p1Locked) selectedP1 = idx;
          else if (!p2Locked) selectedP2 = idx;
          renderFighterSelect();
          return;
        }
        // Highlight the clicked fighter so the player can freely inspect stats & moves before continuing!
        if (mode === "STORY" || mode === "BONUS" || mode === "SURVIVAL" || mode === "DAILY") {
          selectedP1 = idx;
          p1Locked = false;
          sound.play("whoosh");
        } else if (!p1Locked) {
          selectedP1 = idx;
          sound.play("whoosh");
        } else if (!p2Locked) {
          selectedP2 = idx;
          sound.play("whoosh");
        } else {
          // If both already locked, tapping a tile lets you swap P2 cleanly
          p2Locked = false;
          selectedP2 = idx;
          sound.play("whoosh");
        }
        renderFighterSelect();
      };
      return tile;
    };

    const startRandomRoulette = (targetSlot) => {
      if (rollingSlot[targetSlot]) return;
      if (targetSlot === 0 && p1Locked) return;
      if (targetSlot === 1 && p2Locked) return;

      const unlockedIndices = fighters
        .map((f, i) => (!f.secret || isFighterUnlocked(f.id) ? i : -1))
        .filter((i) => i >= 0);
      if (!unlockedIndices.length) return;

      rollingSlot[targetSlot] = true;
      rouletteLandedIdx = -1;
      const delays = [48, 50, 54, 58, 64, 72, 82, 94, 110, 130, 155, 185, 225]; // ~1.33s decelerating arcade roll!
      let lastIdx = targetSlot === 0 ? selectedP1 : selectedP2;
      let elapsed = 0;

      delays.forEach((stepMs, stepNum) => {
        const isFinal = stepNum === delays.length - 1;
        const tId = setTimeout(() => {
          if (screen !== "FIGHTER_SELECT") return;
          const pool = unlockedIndices.length > 1 ? unlockedIndices.filter((i) => i !== lastIdx) : unlockedIndices;
          const nextIdx = pool[Math.floor(Math.random() * pool.length)];
          lastIdx = nextIdx;

          if (targetSlot === 0) selectedP1 = nextIdx;
          else selectedP2 = nextIdx;

          if (!isFinal) {
            rouletteFlashIdx = nextIdx;
            rouletteLandedIdx = -1;
            sound.play("whoosh");
            if (mode === "ONLINE") {
              netplay.sendLobby({ slot: targetSlot, idx: nextIdx, locked: false });
            }
            renderFighterSelect();
            return;
          }

          // Final landing tile: lock fighter, announce name, preload combat sprites, hold 550ms then auto-proceed!
          rouletteFlashIdx = -1;
          rouletteLandedIdx = nextIdx;
          rollingSlot[targetSlot] = false;
          const chosen = fighters[nextIdx];
          if (targetSlot === 0) p1Locked = true;
          else p2Locked = true;

          assets.preloadFighter(chosen.id);
          sound.play("gong");
          sound.announceClip(chosen.id);
          if (mode === "ONLINE") {
            netplay.sendLobby({ slot: targetSlot, idx: nextIdx, locked: true });
          }
          renderFighterSelect();

          const proceedId = setTimeout(() => {
            rouletteLandedIdx = -1;
            if (screen !== "FIGHTER_SELECT") return;
            if (mode === "BONUS") {
              startBonusStage(false);
            } else if (mode === "PARTY" && partyHost && partyHost.active) {
        $("btn-select-return").classList.add("hidden");
        partyHost.recordMatchResult(winner.slot);
        const snap = partyHost.getLobbySnapshot();
        const winName = winner.slot === 0 ? (snap.p1 ? snap.p1.name : winner.def.name) : (snap.p2 ? snap.p2.name : winner.def.name);
        $("post-match-title").textContent = `${winName} (${winner.def.name}) WINS!`;
        $("btn-rematch").textContent = "NEXT CHALLENGER →";
      } else if (mode === "SURVIVAL") {
              startSurvivalRun();
            } else if (mode === "DAILY") {
              storyStep = 0;
              storyTotalScore = 0;
              activeStory = FG.Phase6.buildDailyShiftRun(chosen.id);
              assets.preloadProps();
              showScreen("STORY_CARD");
            } else if (mode === "STORY") {
              storyStep = 0;
              activeStory = FG.buildStoryRun(chosen.id);
              if (activeStory && activeStory[0]) {
                assets.preloadFighter(activeStory[0].opponentId);
                assets.preloadStage(activeStory[0].stageId);
              }
              assets.preloadProps();
              showScreen("STORY_CARD");
            } else if (mode === "ONLINE") {
              if (p1Locked && p2Locked && netplay.role === "host") {
                showScreen("ARENA_SELECT");
              } else {
                renderFighterSelect();
              }
            } else if (p1Locked && p2Locked) {
              assets.preloadProps();
              showScreen("ARENA_SELECT");
            } else {
              renderFighterSelect();
            }
          }, 550);
          rouletteTimers.push(proceedId);
        }, elapsed);
        rouletteTimers.push(tId);
        elapsed += stepMs;
      });
    };

    const buildRandomTile = () => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "portrait-tile is-random-tile";
      tile.title = "Animated Random Fighter Roulette";
      tile.innerHTML =
        `<img src="assets/ui/mystery_emblem.png" alt="Random Fighter" class="mystery-tile-img" />` +
        `<span class="random-tile-badge">RANDOM</span>`;
      tile.onclick = () => {
        if (mode === "ONLINE") {
          const mySlot = netplay.role === "host" ? 0 : 1;
          startRandomRoulette(mySlot);
        } else if (mode === "STORY" || mode === "BONUS" || mode === "SURVIVAL" || mode === "DAILY") {
          p1Locked = false;
          startRandomRoulette(0);
        } else if (!p1Locked) {
          startRandomRoulette(0);
        } else if (!p2Locked) {
          startRandomRoulette(1);
        } else {
          p2Locked = false;
          startRandomRoulette(1);
        }
      };
      return tile;
    };

    // Symmetric 4 - 5 - 4 arcade grid (12 fighters + center RANDOM '?' tile = 13 tiles!)
    const row1 = document.createElement("div");
    row1.className = "portrait-row";
    const row2 = document.createElement("div");
    row2.className = "portrait-row";
    const row3 = document.createElement("div");
    row3.className = "portrait-row";

    fighters.forEach((f, idx) => {
      const tile = buildFighterTile(f, idx);
      if (idx < 4) row1.appendChild(tile);
      else if (idx < 6) row2.appendChild(tile);
      else if (idx === 6) {
        row2.appendChild(buildRandomTile());
        row2.appendChild(tile);
      } else if (idx < 8) row2.appendChild(tile);
      else row3.appendChild(tile);
    });
    if (fighters.length <= 6) row2.appendChild(buildRandomTile());

    grid.appendChild(row1);
    grid.appendChild(row2);
    grid.appendChild(row3);

    const hint = $("select-status-hint");
    const contBtn = $("btn-to-arena");
    if (mode === "ONLINE") {
      const myLocked = netplay.role === "host" ? p1Locked : p2Locked;
      const mySecret = netplay.role === "host" ? f1LockedSecret : f2LockedSecret;
      if (!myLocked) {
        hint.textContent = `ONLINE ${netplay.role === "host" ? "P1 HOST" : "P2 GUEST"}: Pick your fighter and tap LOCK FIGHTER ✓`;
        contBtn.textContent = "LOCK FIGHTER ✓";
        contBtn.classList.toggle("hidden", mySecret);
      } else if (!(p1Locked && p2Locked)) {
        hint.textContent = "Locked in! Waiting for your rival to pick their fighter...";
        contBtn.classList.add("hidden");
      } else if (netplay.role === "host") {
        hint.textContent = "Both fighters ready! Tap CHOOSE ARENA →";
        contBtn.textContent = "CHOOSE ARENA →";
        contBtn.classList.remove("hidden");
      } else {
        hint.textContent = "Both fighters ready! Waiting for Host to pick the Arena...";
        contBtn.classList.add("hidden");
      }
    } else if (mode === "BONUS") {
      hint.textContent = f1LockedSecret
        ? "Locked mystery fighter — beat Story Mode to unlock!"
        : "Pick your fighter, then click WRECK THE VAN → (or press SPACE / A)";
      contBtn.textContent = "WRECK THE VAN →";
      contBtn.classList.toggle("hidden", f1LockedSecret);
    } else if (mode === "STORY") {
      hint.textContent = f1LockedSecret
        ? "Locked mystery fighter — beat Story Mode to unlock!"
        : "Browse fighters to view stats, then click START STORY → (or press SPACE / A)";
      contBtn.textContent = "START STORY →";
      contBtn.classList.toggle("hidden", f1LockedSecret);
    } else if (!p1Locked) {
      hint.textContent = f1LockedSecret
        ? "Locked mystery fighter — pick an unlocked fighter for P1"
        : "Browse fighters to view stats, then click CONFIRM P1 → (or press SPACE / A)";
      contBtn.textContent = "CONFIRM P1 →";
      contBtn.classList.toggle("hidden", f1LockedSecret);
    } else if (!p2Joined && !p2Locked) {
      hint.textContent = f2LockedSecret
        ? "Locked mystery fighter — pick an unlocked opponent"
        : "Pick Opponent to view stats, then click CHOOSE ARENA → (or P2 press ENTER / START)";
      contBtn.textContent = "CHOOSE ARENA →";
      contBtn.classList.toggle("hidden", f2LockedSecret);
    } else if (p2Joined && !p2Locked) {
      hint.textContent = "P2 (Red): Browse fighters, then press ENTER / NUM1 / A or click CHOOSE ARENA →";
      contBtn.textContent = "CHOOSE ARENA →";
      contBtn.classList.toggle("hidden", f2LockedSecret);
    } else {
      hint.textContent = "Matchup Ready! Press SPACE / A or click CHOOSE ARENA →";
      contBtn.textContent = "CHOOSE ARENA →";
      contBtn.classList.remove("hidden");
    }
  }

  function checkBothLocked() {
    // Wait for explicit Continue / Confirm button press so players can review stats before Arena Select
    renderFighterSelect();
  }

  // --- STORY LADDER CARD ---
  function renderStoryCard() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    if (!activeStory) activeStory = FG.buildStoryRun(hero.id);
    const story = activeStory;
    const st = story.stages[storyStep];
    const opp = FG.DATA.FIGHTERS.find((f) => f.id === st.opponentId) || FG.DATA.FIGHTERS[1];
    const stageDef = FG.DATA.STAGES.find((s) => s.id === st.stageId) || FG.DATA.STAGES[0];

    $("story-chapter-title").textContent = `${hero.name}: ${story.subtitle}`;
    $("story-stage-badge").textContent = `STAGE ${storyStep + 1} OF ${story.stages.length}`;

    const p1Port = assets.getPortrait(hero.id);
    const p2Port = assets.getPortrait(opp.id);
    if (p1Port) $("story-p1-portrait").src = p1Port.src;
    if (p2Port) $("story-p2-portrait").src = p2Port.src;
    $("story-p1-name").textContent = hero.name;
    $("story-p2-name").textContent = opp.name;

    // Painted intro page (once per run, Stage 1 only) vs per-stage interaction card with arena backdrop
    const VG = (FG.DATA && FG.DATA.STORY_VIGNETTES) || { intros: {}, stages: {} };
    const introV = VG.intros[hero.id];
    const introMode = storyStep === 0 && !story.introSeen && !!introV;
    const scr = $("story-screen");
    scr.classList.toggle("story-intro-mode", introMode);
    $("story-intro-panel").classList.toggle("hidden", !introMode);
    if (introMode) {
      $("story-intro-title").textContent = introV.title;
      $("story-intro-caption").textContent = introV.caption;
    }
    const vKey = introMode ? `story_intro_${hero.id}` : `story_stage_${st.stageId}`;
    const vImg = $("story-vignette");
    if (vImg) {
      vImg.classList.add("hidden");
      vImg.dataset.key = vKey;
      assets.loadStoryVignette(vKey, () => {
        const im = assets.getStoryVignette(vKey);
        if (im && vImg.dataset.key === vKey) {
          vImg.src = im.src;
          vImg.classList.remove("hidden");
        }
      });
    }
    $("story-headline").textContent = st.headline;
    $("story-location").textContent = `ARENA: ${stageDef.name} (${st.difficulty.toUpperCase()} AI)`;
    $("story-blurb").textContent = st.blurb;

    $("story-ladder").innerHTML = story.stages
      .map((s, i) => {
        const cls = i < storyStep ? "done" : i === storyStep ? "current" : "";
        return `<span class="ladder-step ${cls}">${i < storyStep ? "✓ " : ""}STAGE ${i + 1}: ${s.opponentId.toUpperCase()}</span>`;
      })
      .join("");
  }

  function startStoryFight() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    if (!activeStory) activeStory = FG.buildStoryRun(hero.id);
    if (storyStep === 0 && !activeStory.introSeen && FG.DATA.STORY_VIGNETTES && FG.DATA.STORY_VIGNETTES.intros[hero.id]) {
      activeStory.introSeen = true; // painted intro shows once, then the Stage 1 interaction card
      renderStoryCard();
      return;
    }
    const st = activeStory.stages[storyStep];
    const oppIdx = FG.DATA.FIGHTERS.findIndex((f) => f.id === st.opponentId);
    const stgIdx = FG.DATA.STAGES.findIndex((s) => s.id === st.stageId);

    selectedP2 = oppIdx >= 0 ? oppIdx : 1;
    selectedStage = stgIdx >= 0 ? stgIdx : 0;
    difficulty = st.difficulty;
    startFight("1P", st.stageMood || null, activeStory.mutator ? { mutator: activeStory.mutator } : null);
  }

  function renderEnding() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    const story = activeStory || FG.buildStoryRun(hero.id);
    const vic = assets.getFighterPose(hero.id, "victory") || assets.getFighterPose(hero.id, "idle");
    if (vic) $("ending-sprite").src = vic.src;
    $("ending-title").textContent = `${hero.name} — ${story.endingTitle}`;
    $("ending-text").textContent = story.endingText;
    sound.play("gong");
  }

  function saveArcadeInitials() {
    if (arcadeInitialsSaved) return;
    const inputEl = $("arcade-name-input");
    const tag = cleanPlayerName(inputEl ? inputEl.value : "", loadPlayerName() || "BONK");
    if (inputEl) inputEl.value = tag;
    const hero = FG.DATA.FIGHTERS[selectedP1];
    const defeatedCount = storyPlayerWon && activeStory ? activeStory.stages.length : storyStep;
    const modeLabel = storyPlayerWon ? "STORY CLEAR" : `STAGE ${defeatedCount + 1}`;
    saveHighScore(tag, hero.name, modeLabel, storyTotalScore);
    arcadeInitialsSaved = true;
    $("btn-arcade-save-initials").disabled = true;
    $("btn-arcade-save-initials").textContent = `SAVED AS ${tag} ✓`;
    const board = loadScoreBoard();
    const rank = board.story.findIndex((s) => s.name === tag && s.score === storyTotalScore) + 1;
    $("arcade-rank-feedback").textContent = rank > 0 ? `🏆 RANK #${rank} ON STORY HIGH SCORES!` : "SCORE RECORDED!";
    sound.play("cashRegister");
    if (pendingUnlockReveal) {
      pendingUnlockReveal = false;
      setTimeout(() => {
        showBanner("NEW FIGHTER UNLOCKED!", "BELLA HAS JOINED THE ROSTER!", 220);
        sound.play("newFighterUnlocked");
        setTimeout(() => sound.play("bark"), 550);
      }, 650);
    }
  }

  function renderArcadeSummary() {
    const hero = FG.DATA.FIGHTERS[selectedP1];
    const story = activeStory || FG.buildStoryRun(hero.id);
    const totalStages = story.stages.length;
    const clearedAll = storyPlayerWon && storyStep + 1 >= totalStages;
    const defeatedCount = clearedAll ? totalStages : storyStep;
    const killerStage = !clearedAll ? story.stages[storyStep] : null;
    const killer = killerStage ? FG.DATA.FIGHTERS.find((f) => f.id === killerStage.opponentId) : null;

    $("arcade-summary-heading").textContent = clearedAll ? "BONK KOMBAT CHAMPION — RUN COMPLETE" : "GAME OVER — ARCADE RUN SUMMARY";
    $("arcade-summary-badge").textContent = clearedAll ? `ALL ${totalStages} STAGES CLEARED` : `REACHED STAGE ${storyStep + 1} OF ${totalStages}`;

    const banner = $("arcade-outcome-banner");
    banner.textContent = clearedAll ? "🏆 TOWER CONQUERED!" : `DEFEATED BY ${killer ? killer.name : "RIVAL"}`;
    banner.classList.toggle("champ", clearedAll);
    $("arcade-hero-summary").textContent = `${hero.name} · ${defeatedCount} OF ${totalStages} OPPONENTS DEFEATED`;
    $("arcade-final-score").textContent = storyTotalScore.toLocaleString();

    // Build bottom-to-top tower rungs (Stage 1 at bottom -> Stage 6 Final Boss at top!)
    const track = $("arcade-tower-track");
    track.innerHTML = "";
    story.stages.forEach((st, idx) => {
      const opp = FG.DATA.FIGHTERS.find((f) => f.id === st.opponentId) || FG.DATA.FIGHTERS[0];
      const stageDef = FG.DATA.STAGES.find((s) => s.id === st.stageId) || FG.DATA.STAGES[0];
      const port = assets.getPortrait(opp.id);
      const isDefeated = idx < defeatedCount;
      const isLostHere = !clearedAll && idx === storyStep;
      const cls = isDefeated ? "defeated" : isLostHere ? "lost-here" : "locked";
      const statusHtml = isDefeated
        ? `<span class="tower-status win">DEFEATED ✓</span>`
        : isLostHere
          ? `<span class="tower-status loss">BEAT YOU ✖</span>`
          : `<span class="tower-status dim">LOCKED</span>`;

      const rung = document.createElement("div");
      rung.className = `tower-rung ${cls}`;
      rung.dataset.stageIdx = String(idx);
      rung.innerHTML =
        `<img src="${port ? port.src : ""}" alt="${opp.name}" />` +
        `<div class="tower-rung-info"><strong>${idx === totalStages - 1 ? "FINAL BOSS" : `STAGE ${idx + 1}`}: ${opp.name}</strong>` +
        `<span>${stageDef.name} · ${st.difficulty.toUpperCase()}</span></div>` +
        statusHtml;
      track.appendChild(rung);
    });

    // Autofill full player name from localStorage (editable freely!)
    const nameInput = $("arcade-name-input");
    if (nameInput) {
      nameInput.value = loadPlayerName() || "";
    }
    arcadeInitialsSaved = false;
    $("btn-arcade-save-initials").disabled = false;
    $("btn-arcade-save-initials").textContent = "SAVE SCORE";
    $("arcade-rank-feedback").textContent = "";

    // Smooth bottom-to-top arcade tower scroll from Stage 1 up to where your run finished!
    const vp = $("arcade-tower-viewport");
    requestAnimationFrame(() => {
      vp.scrollTop = vp.scrollHeight; // Start at bottom (Stage 1)
      setTimeout(() => {
        const targetIdx = Math.min(totalStages - 1, clearedAll ? totalStages - 1 : storyStep);
        const targetEl = track.querySelector(`[data-stage-idx="${targetIdx}"]`);
        if (targetEl) targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 450);
    });
  }

  let postMatchLockUntil = 0;
  let pendingUnlockReveal = false;
  function handlePostMatchPrimary() {
    if (performance.now() < postMatchLockUntil) return;
    if (mode === "ONLINE" && netplay.connected && lastOnlineMatchPayload) {
      if (netplay.role === "host") {
        const nextPayload = {
          ...lastOnlineMatchPayload,
          seed: Math.floor(Math.random() * 0x7fffffff) || 1337
        };
        netplay.sendStartMatch(nextPayload);
        startOnlineMatch(nextPayload);
      } else {
        netplay.sendRematch();
        $("btn-rematch").textContent = "WAITING FOR HOST...";
      }
      return;
    }
    if (mode === "PARTY" && partyHost && partyHost.active) {
      partyHost.advanceToNextMatch();
      showScreen("PARTY_LOBBY");
      return;
    }
    if (mode === "SURVIVAL") {
      if (storyPlayerWon) {
        if (survivalState.wins > 0 && survivalState.wins % 5 === 0) {
          startBonusStage(false, true);
        } else {
          launchNextSurvivalBout();
        }
      } else {
        startSurvivalRun();
      }
      return;
    }
    if ((mode === "STORY" || mode === "DAILY") && activeStory) {
      if (storyPlayerWon) {
        if (mode === "STORY" && storyStep === 2 && !storyBonusDone) {
          // Classic SF2 Mid-Ladder Intermission right after clearing Stage 3!
          storyBonusDone = true;
          startBonusStage(true);
          return;
        }
        if (storyStep + 1 < activeStory.stages.length) {
          storyStep++;
          showScreen("STORY_CARD");
        } else {
          if (mode === "DAILY") {
            if (FG.Phase6) notifyHrUnlocks(FG.Phase6.recordEvent("dailyClear", {}));
            showScreen("ENDING");
          } else {
            // Beat Story Mode -> Permanently unlock Secret Fighter BELLA & Gold Champion Crown!
            const hero = FG.DATA.FIGHTERS[selectedP1];
            pendingUnlockReveal = unlockFighter("bella");
            if (FG.Phase6 && hero) notifyHrUnlocks(FG.Phase6.recordStoryClear(hero.id, difficulty === "hard"));
            showScreen("ENDING");
          }
        }
      } else {
        // True Arcade Permadeath: No Retry Stage — straight to Tower Summary & Initials!
        showScreen("ARCADE_SUMMARY");
      }
    } else {
      startFight();
    }
  }

  // --- PAUSE MENU (Start / Esc / P during Fight) ---
  function setPauseSelection(idx) {
    pauseIdx = (idx + pauseButtons.length) % pauseButtons.length;
    pauseButtons.forEach((b, i) => b.classList.toggle("active", i === pauseIdx));
  }

  function togglePause() {
    const activeEng = bonusActive ? bonusEngine : engine;
    if (screen !== "FIGHT" || activeEng.phase === "MATCH_END" || activeEng.phase === "BONUS_END") return;
    if (!$("controls-modal").classList.contains("hidden")) {
      $("controls-modal").classList.add("hidden");
      return;
    }
    activeEng.paused = !activeEng.paused;
    $("pause-modal").classList.toggle("hidden", !activeEng.paused);
    if (activeEng.paused) {
      setPauseSelection(0);
      sound.play("block");
    } else {
      sound.play("whoosh");
    }
  }

  function toggleFullscreen() {
    const env = FG.ENV || {};
    if (env.isIOS && !env.isStandalone) {
      showBanner("ADD TO HOME SCREEN", "TAP SHARE (↑) → ADD TO HOME SCREEN FOR FULLSCREEN", 180);
      return;
    }
    const shell = document.querySelector(".arena-shell");
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      (shell.requestFullscreen || shell.webkitRequestFullscreen || (() => {})).call(shell);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document);
    }
  }

  function executePauseAction(action) {
    if (action === "resume") {
      togglePause();
    } else if (action === "fullscreen") {
      toggleFullscreen();
    } else if (action === "controls") {
      renderControlsModal(input.activeScheme);
      $("controls-modal").classList.remove("hidden");
    } else if (action === "restart") {
      $("pause-modal").classList.add("hidden");
      engine.paused = false;
      bonusEngine.paused = false;
      if (bonusActive) startBonusStage(bonusFromStory);
      else if (mode === "STORY") startStoryFight();
      else startFight();
    } else if (action === "savelog") {
      if (FG.Diag) {
        const fname = FG.Diag.download();
        showBanner("DIAGNOSTIC LOG SAVED", fname, 90);
      }
    } else if (action === "select") {
      showScreen("FIGHTER_SELECT");
    } else if (action === "title") {
      showScreen("TITLE");
    } else if (action === "quit") {
      quitGame();
    }
  }

  // --- ARENA SELECT ---
  function renderArenaSelect() {
    const stages = FG.DATA.STAGES;
    const f1 = FG.DATA.FIGHTERS[selectedP1];
    const f2 = FG.DATA.FIGHTERS[selectedP2];
    $("arena-matchup-badge").textContent = `${f1.name}  VS  ${f2.name}`;

    const grid = $("arena-grid");
    grid.innerHTML = "";
    stages.forEach((s, idx) => {
      const card = document.createElement("button");
      card.className = `arena-card ${idx === selectedStage ? "selected" : ""}`;
      const bgImg = assets.getStageBg(s.id);
      if (bgImg) {
        card.style.backgroundImage = `url(${bgImg.src})`;
      } else {
        card.style.background = `linear-gradient(135deg, ${s.skyTop}, ${s.skyBottom})`;
      }
      card.innerHTML = `<strong>${s.name}</strong><span>${s.subtitle}</span>`;
      card.onclick = () => {
        if (selectedStage === idx) {
          startFight();
        } else {
          selectedStage = idx;
          sound.play("block");
          renderArenaSelect();
        }
      };
      grid.appendChild(card);
    });
  }

  function moveArenaCursor(dx, dy) {
    const len = FG.DATA.STAGES.length;
    const cols = 3;
    let next = selectedStage;
    if (dx !== 0) {
      next = (selectedStage + dx + len) % len;
    } else if (dy !== 0) {
      next = (selectedStage + dy * cols + len) % len;
    }
    if (next !== selectedStage) {
      selectedStage = next;
      sound.play("whoosh");
      renderArenaSelect();
    }
  }

  function startFight(overrideEngineMode, presetMood = null, extraOpts = null) {
    matchJustParries = 0;
    matchHadFlawless = false;
    const f1 = FG.DATA.FIGHTERS[selectedP1];
    const f2 = FG.DATA.FIGHTERS[selectedP2];
    const stage = FG.DATA.STAGES[selectedStage];
    // Stage 2 Priority Load: ensure locked fighters, selected stage, and props are warm immediately!
    assets.preloadFighter(f1.id);
    assets.preloadFighter(f2.id);
    assets.preloadStage(stage.id);
    assets.preloadProps();
    if (f1.voice?.type) sound.preloadVoicePack(f1.voice.type);
    if (f2.voice?.type) sound.preloadVoicePack(f2.voice.type);
    const engMode = overrideEngineMode || (mode === "STORY" || mode === "SURVIVAL" || mode === "DAILY" ? "1P" : mode);
    const moods = stage.moods || [];
    const stageMood = presetMood || (moods.length ? moods[Math.floor(Math.random() * moods.length)] : null);

    // Classic MK VS Splash Screen with Pre-Fight Trash Talk (min 3.4s so both quotes are easy to read!)
    const p1Port = assets.getPortrait(f1.id);
    const p2Port = assets.getPortrait(f2.id);
    if (p1Port) {
      $("vs-p1-portrait").src = p1Port.src;
      if ($("p1-hud-portrait")) $("p1-hud-portrait").src = p1Port.src;
    }
    if (p2Port) {
      $("vs-p2-portrait").src = p2Port.src;
      if ($("p2-hud-portrait")) $("p2-hud-portrait").src = p2Port.src;
    }
    $("vs-p1-name").textContent = f1.name;
    $("vs-p2-name").textContent = f2.name;
    const modeTag =
      mode === "SURVIVAL"
        ? `OVERTIME BOUT #${survivalState.wins + 1}`
        : extraOpts && extraOpts.mutator
          ? `MUTATOR: ${extraOpts.mutator.name}`
          : stageMood
            ? stageMood.label
            : "";
    $("vs-stage-name").textContent = modeTag ? `${stage.name} · ${modeTag}` : stage.name;
    const isBossMatch = (mode === "STORY" || mode === "DAILY") && activeStory && storyStep === activeStory.stages.length - 1;
    const banter = FG.getIntroBanter ? FG.getIntroBanter(f1.id, f2.id, { isBoss: isBossMatch }) : null;
    if ($("vs-p1-quote")) $("vs-p1-quote").textContent = banter ? `"${banter.p1}"` : "";
    if ($("vs-p2-quote")) $("vs-p2-quote").textContent = banter ? `"${banter.p2}"` : "";
    showScreen("VS");
    sound.play("vsClash");

    const vsStart = performance.now();
    const minVsMs = 3400;
    let launched = false;
    const launchRound = () => {
      if (launched || screen !== "VS") return;
      const waitLeft = minVsMs - (performance.now() - vsStart);
      if (waitLeft > 40) {
        setTimeout(launchRound, waitLeft);
        return;
      }
      launched = true;
      showScreen("FIGHT");
      $("post-match-bar").classList.add("hidden");
      $("practice-bar").classList.toggle("hidden", mode !== "PRACTICE");
      input.setTwoPlayerLocal(engMode === "2p");
      input.clearBuffers();
      engine.practiceDummy = $("dummy-mode").value;
      engine.startMatch(f1, f2, stage, Object.assign({ mode: engMode, difficulty, stageMood }, extraOpts || {}));
      assets.playStageVideo(stage.id);
      sound.startStageMusic(stage.id);
    };

    sound.announceMatchup(f1.name, f2.name, launchRound);
    // Hard 4500ms VS-screen safety fallback so a stalled iOS/mobile audio callback can never hang VS!
    setTimeout(launchRound, 4500);
  }

  // --- UNIFIED MENU NAVIGATION (Keyboard + Dual Controllers) ---
  function _stepFighterGrid(curIdx, delta) {
    const len = FG.DATA.FIGHTERS.length;
    if (delta === -1 || delta === 1) {
      return (curIdx + delta + len) % len;
    }
    // Visual spatial up/down navigation based on actual rendered tile positions (works for 4-4-3, 3-3-3-2, etc.!)
    const tiles = Array.from(document.querySelectorAll("#portrait-grid .portrait-tile:not(.is-random-tile)"));
    if (tiles.length === len && tiles[curIdx]) {
      const rects = tiles.map((el, idx) => {
        const r = el.getBoundingClientRect();
        return { idx, cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5 };
      });
      // Group tiles into visual rows
      const rows = [];
      for (const item of rects) {
        let row = rows.find((rw) => Math.abs(rw.cy - item.cy) < 18);
        if (!row) {
          row = { cy: item.cy, items: [] };
          rows.push(row);
        }
        row.items.push(item);
      }
      rows.sort((a, b) => a.cy - b.cy);
      const curRowIdx = rows.findIndex((rw) => rw.items.some((it) => it.idx === curIdx));
      if (curRowIdx >= 0 && rows.length > 1) {
        const step = delta > 0 ? 1 : -1;
        const targetRow = rows[(curRowIdx + step + rows.length) % rows.length];
        const curX = rects[curIdx].cx;
        let best = targetRow.items[0];
        let bestDist = Math.abs(best.cx - curX);
        for (const cand of targetRow.items) {
          const d = Math.abs(cand.cx - curX);
          if (d < bestDist) {
            bestDist = d;
            best = cand;
          }
        }
        return best.idx;
      }
    }
    return (curIdx + delta + len) % len;
  }

  function moveFighterCursor(player, delta) {
    if (player === 1) {
      if (!p1Locked) {
        selectedP1 = _stepFighterGrid(selectedP1, delta);
        sound.play("whoosh");
        renderFighterSelect();
      } else if (mode !== "STORY" && !p2Joined && !p2Locked) {
        selectedP2 = _stepFighterGrid(selectedP2, delta);
        sound.play("whoosh");
        renderFighterSelect();
      }
    } else if (player === 2 && mode !== "STORY" && p2Joined && !p2Locked) {
      selectedP2 = _stepFighterGrid(selectedP2, delta);
      sound.play("whoosh");
      renderFighterSelect();
    }
  }

  function confirmAction(player) {
    if (screen === "TITLE") {
      if ($("online-modal") && !$("online-modal").classList.contains("hidden")) return;
      if (!$("scores-modal").classList.contains("hidden")) {
        closeScoresModal();
        return;
      }
      if (!$("controls-modal").classList.contains("hidden")) {
        $("controls-modal").classList.add("hidden");
        return;
      }
      const act = titleMenuItems[titleMenuIdx]?.dataset.action || "STORY";
      executeTitleMenuAction(act);
      return;
    }
    if (screen === "FIGHTER_SELECT") {
      const f1Sel = FG.DATA.FIGHTERS[selectedP1];
      const f2Sel = FG.DATA.FIGHTERS[selectedP2];
      if (mode === "BONUS") {
        if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
        p1Locked = true;
        sound.announceClip(f1Sel.id);
        startBonusStage(false);
        return;
      }
      if (mode === "PARTY" && partyHost && partyHost.active) {
      partyHost.advanceToNextMatch();
      showScreen("PARTY_LOBBY");
      return;
    }
    if (mode === "SURVIVAL") {
        if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
        p1Locked = true;
        sound.announceClip(f1Sel.id);
        startSurvivalRun();
        return;
      }
      if (mode === "DAILY") {
        if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
        p1Locked = true;
        storyStep = 0;
        storyTotalScore = 0;
        activeStory = FG.Phase6.buildDailyShiftRun(f1Sel.id);
        sound.announceClip(f1Sel.id);
        showScreen("STORY_CARD");
        return;
      }
      if (mode === "STORY") {
        if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
        p1Locked = true;
        storyStep = 0;
        const hero = FG.DATA.FIGHTERS[selectedP1];
        activeStory = FG.buildStoryRun(hero.id);
        sound.announceClip(hero.id);
        showScreen("STORY_CARD");
        return;
      }
      if (player === 1) {
        if (!p1Locked) {
          if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
          p1Locked = true;
          sound.announceClip(FG.DATA.FIGHTERS[selectedP1].id);
          renderFighterSelect();
        } else if (!p2Joined && !p2Locked) {
          if (f2Sel.secret && !isFighterUnlocked(f2Sel.id)) { sound.play("block"); return; }
          p2Locked = true;
          sound.announceClip(FG.DATA.FIGHTERS[selectedP2].id);
          renderFighterSelect();
        } else if (p1Locked && p2Locked) {
          showScreen("ARENA_SELECT");
        }
      } else if (player === 2) {
        if (!p2Joined) {
          p2Joined = true;
          mode = "2P";
          p2Locked = false;
          sound.play("gong");
          renderFighterSelect();
        } else if (!p2Locked) {
          if (f2Sel.secret && !isFighterUnlocked(f2Sel.id)) { sound.play("block"); return; }
          p2Locked = true;
          sound.announceClip(FG.DATA.FIGHTERS[selectedP2].id);
          renderFighterSelect();
          checkBothLocked();
        }
      }
      return;
    }
    if (screen === "STORY_CARD") {
      startStoryFight();
      return;
    }
    if (screen === "ARENA_SELECT") {
      startFight();
      return;
    }
    if (screen === "ENDING") {
      showScreen("ARCADE_SUMMARY");
      return;
    }
    if (screen === "ARCADE_SUMMARY") {
      if (!arcadeInitialsSaved) {
        saveArcadeInitials();
      } else {
        showScreen("TITLE");
      }
      return;
    }
    if (screen === "FIGHT" && bonusActive && !$("bonus-tally-modal").classList.contains("hidden")) {
      if (performance.now() < bonusTallyLockUntil) return;
      if (bonusFromStory) finishBonusToStoryStage4();
      else startBonusStage(false);
      return;
    }
    if (screen === "FIGHT" && !bonusActive && engine.phase === "MATCH_END") {
      handlePostMatchPrimary();
    }
  }

  function backAction(player) {
    if (screen === "TITLE") {
      if ($("online-modal") && !$("online-modal").classList.contains("hidden")) {
        closeOnlineModal();
        return;
      }
      if (!$("scores-modal").classList.contains("hidden")) {
        closeScoresModal();
        return;
      }
      if (!$("controls-modal").classList.contains("hidden")) {
        $("controls-modal").classList.add("hidden");
        sound.play("whoosh");
        return;
      }
      return;
    }
    if (screen === "ARENA_SELECT" || screen === "STORY_CARD") {
      showScreen("FIGHTER_SELECT");
      return;
    }
    if (screen === "ENDING") {
      showScreen("ARCADE_SUMMARY");
      return;
    }
    if (screen === "ARCADE_SUMMARY") {
      if (!arcadeInitialsSaved) {
        saveArcadeInitials();
      } else {
        showScreen("TITLE");
      }
      return;
    }
    if (screen === "FIGHTER_SELECT") {
      if (player === 2 && p2Locked) {
        p2Locked = false;
        renderFighterSelect();
      } else if (player === 1 && p1Locked) {
        p1Locked = false;
        p2Locked = false;
        renderFighterSelect();
      } else {
        showScreen("TITLE");
      }
    }
  }

  // Keyboard Navigation
  window.addEventListener("keydown", (e) => {
    const isTyping = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT");
    if (isTyping) {
      if (e.code === "Escape") e.target.blur();
      return;
    }
    if (e.code === "F2") {
      e.preventDefault();
      renderer.showHitboxes = !renderer.showHitboxes;
      showBanner(
        renderer.showHitboxes ? "HITBOXES: ON" : "HITBOXES: OFF",
        "BLUE=HURT · RED=HIT · YELLOW=PUSH",
        50
      );
      return;
    }
    if (e.code === "F9") {
      e.preventDefault();
      if (FG.Diag) {
        const fname = FG.Diag.download();
        showBanner("DIAGNOSTIC LOG SAVED", fname, 90);
      }
      return;
    }
    if (e.code === "KeyF") {
      toggleFullscreen();
      return;
    }

    if (screen === "FIGHT") {
      if (bonusActive && !$("bonus-tally-modal").classList.contains("hidden")) {
        if (performance.now() >= bonusTallyLockUntil && (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ")) {
          e.preventDefault();
          if (bonusFromStory) finishBonusToStoryStage4();
          else startBonusStage(false);
        }
        return;
      }
      if (!bonusActive && engine.phase === "MATCH_END" && (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ")) {
        e.preventDefault();
        handlePostMatchPrimary();
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        togglePause();
        return;
      }
      const activeEng = bonusActive ? bonusEngine : engine;
      if (activeEng.paused) {
        if (e.code === "KeyW" || e.code === "ArrowUp") { setPauseSelection(pauseIdx - 1); sound.play("whoosh"); }
        else if (e.code === "KeyS" || e.code === "ArrowDown") { setPauseSelection(pauseIdx + 1); sound.play("whoosh"); }
        else if (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ") {
          e.preventDefault();
          executePauseAction(pauseButtons[pauseIdx].dataset.action);
        }
      }
      return;
    }

    if (screen === "TITLE") {
      if ($("online-modal") && !$("online-modal").classList.contains("hidden")) {
        if (e.code === "Escape") closeOnlineModal();
        return;
      }
      if (!$("scores-modal").classList.contains("hidden")) {
        if (e.code === "ArrowLeft" || e.code === "KeyA") {
          e.preventDefault();
          stepScoreTab(-1);
        } else if (e.code === "ArrowRight" || e.code === "KeyD") {
          e.preventDefault();
          stepScoreTab(1);
        } else if (e.code === "Escape" || e.code === "Space" || e.code === "Enter") {
          closeScoresModal();
        }
        return;
      }
      if (!$("controls-modal").classList.contains("hidden")) {
        if (e.code === "Escape" || e.code === "Space" || e.code === "Enter") {
          $("controls-modal").classList.add("hidden");
        }
        return;
      }
      const act = titleMenuItems[titleMenuIdx]?.dataset.action;
      if (e.code === "KeyS" || e.code === "ArrowDown") {
        e.preventDefault();
        setTitleMenuSelection(titleMenuIdx + 1);
        sound.play("whoosh");
      } else if (e.code === "KeyW" || e.code === "ArrowUp") {
        e.preventDefault();
        setTitleMenuSelection(titleMenuIdx - 1);
        sound.play("whoosh");
      } else if ((e.code === "KeyA" || e.code === "ArrowLeft") && act === "BATTLE") {
        setBattleOptionByIndex(battleOptIdx - 1);
        sound.play("whoosh");
      } else if ((e.code === "KeyD" || e.code === "ArrowRight") && act === "BATTLE") {
        setBattleOptionByIndex(battleOptIdx + 1);
        sound.play("whoosh");
      } else if (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ" || e.code === "NumpadEnter") {
        e.preventDefault();
        confirmAction(1);
      }
      return;
    }

    if (screen === "FIGHTER_SELECT") {
      if (e.code === "KeyA") moveFighterCursor(1, -1);
      else if (e.code === "KeyD") moveFighterCursor(1, 1);
      else if (e.code === "KeyW") moveFighterCursor(1, -4);
      else if (e.code === "KeyS") moveFighterCursor(1, 4);
      else if (e.code === "Space" || e.code === "KeyJ") { e.preventDefault(); confirmAction(1); }
      else if (mode !== "STORY" && (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "ArrowUp" || e.code === "ArrowDown")) {
        if (!p2Joined) { p2Joined = true; mode = "2P"; sound.play("gong"); }
        const d = e.code === "ArrowLeft" ? -1 : e.code === "ArrowRight" ? 1 : e.code === "ArrowUp" ? -4 : 4;
        moveFighterCursor(2, d);
      } else if (mode !== "STORY" && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Numpad1")) {
        e.preventDefault();
        confirmAction(2);
      } else if (mode === "STORY" && (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "ArrowUp" || e.code === "ArrowDown")) {
        const d = e.code === "ArrowLeft" ? -1 : e.code === "ArrowRight" ? 1 : e.code === "ArrowUp" ? -4 : 4;
        moveFighterCursor(1, d);
      } else if (e.code === "Escape" || e.code === "Backspace") {
        backAction(1);
      }
      return;
    }

    if (screen === "STORY_CARD" || screen === "ENDING") {
      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ" || e.code === "NumpadEnter") {
        e.preventDefault();
        confirmAction(1);
      } else if (e.code === "Escape" || e.code === "Backspace") {
        backAction(1);
      }
      return;
    }

    if (screen === "ARCADE_SUMMARY") {
      if (e.code === "Enter" || e.code === "NumpadEnter") {
        e.preventDefault();
        if (!arcadeInitialsSaved) saveArcadeInitials();
        else showScreen("TITLE");
      } else if (e.code === "Escape") {
        showScreen("TITLE");
      }
      return;
    }

    if (screen === "ARENA_SELECT") {
      if (e.code === "KeyA" || e.code === "ArrowLeft") moveArenaCursor(-1, 0);
      else if (e.code === "KeyD" || e.code === "ArrowRight") moveArenaCursor(1, 0);
      else if (e.code === "KeyW" || e.code === "ArrowUp") moveArenaCursor(0, -1);
      else if (e.code === "KeyS" || e.code === "ArrowDown") moveArenaCursor(0, 1);
      else if (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ" || e.code === "NumpadEnter") {
        e.preventDefault();
        startFight();
      } else if (e.code === "Escape" || e.code === "Backspace") {
        backAction(1);
      }
    }
  });

  // Dual-Controller (Gamepad 1 & 2) Full 2D Menu Navigation
  const padPrev = [
    { left: false, right: false, up: false, down: false, confirm: false, back: false, start: false },
    { left: false, right: false, up: false, down: false, confirm: false, back: false, start: false }
  ];

  // Diagnostics: record controller connect/disconnect so F9 logs show whether the browser sees the pad.
  window.addEventListener("gamepadconnected", (e) => {
    if (FG.Diag) FG.Diag.log("INPUT", `GAMEPAD CONNECTED idx=${e.gamepad.index} id="${e.gamepad.id}" mapping="${e.gamepad.mapping}" buttons=${e.gamepad.buttons.length} axes=${e.gamepad.axes.length}`);
  });
  window.addEventListener("gamepaddisconnected", (e) => {
    if (FG.Diag) FG.Diag.log("INPUT", `GAMEPAD DISCONNECTED idx=${e.gamepad.index} id="${e.gamepad.id}"`);
  });

  function pollGamepadsForMenus() {
    input.detectGamepadActivity();
    const activePads = input.getConnectedGamepads();
    const connectedCount = activePads.length;

    for (let i = 0; i < Math.min(2, activePads.length); i++) {
      const pad = activePads[i];

      const axX = pad.axes[0] || 0;
      const axY = pad.axes[1] || 0;
      const curr = {
        left: axX < -0.5 || !!pad.buttons[14]?.pressed,
        right: axX > 0.5 || !!pad.buttons[15]?.pressed,
        up: axY < -0.5 || !!pad.buttons[12]?.pressed,
        down: axY > 0.5 || !!pad.buttons[13]?.pressed,
        confirm: !!pad.buttons[0]?.pressed, // A / Cross
        back: !!pad.buttons[1]?.pressed,    // B / Circle
        lb: !!pad.buttons[4]?.pressed,      // LB / L1
        rb: !!pad.buttons[5]?.pressed,      // RB / R1
        start: !!pad.buttons[9]?.pressed    // Start / Options
      };
      const prev = padPrev[i];
      const pNum = i + 1;

      // Controller Start button toggles Pause during active combat!
      if (screen === "FIGHT" && engine.phase !== "MATCH_END") {
        if (curr.start && !prev.start) {
          togglePause();
        } else if (engine.paused) {
          if (curr.up && !prev.up) { setPauseSelection(pauseIdx - 1); sound.play("whoosh"); }
          if (curr.down && !prev.down) { setPauseSelection(pauseIdx + 1); sound.play("whoosh"); }
          if (curr.confirm && !prev.confirm) {
            executePauseAction(pauseButtons[pauseIdx].dataset.action);
          }
          if (curr.back && !prev.back) {
            togglePause();
          }
        }
      }

      const allowMenu = screen !== "FIGHT" || engine.phase === "MATCH_END";
      const scoresOpen = $("scores-modal") && !$("scores-modal").classList.contains("hidden");
      if (allowMenu) {
        if ((curr.left && !prev.left) || (curr.lb && !prev.lb)) {
          if (scoresOpen) {
            stepScoreTab(-1);
          } else if (screen === "TITLE" && curr.left && !prev.left) {
            if (titleMenuItems[titleMenuIdx]?.dataset.action === "BATTLE") {
              setBattleOptionByIndex(battleOptIdx - 1);
              sound.play("whoosh");
            }
          } else if (screen === "FIGHTER_SELECT" && curr.left && !prev.left) moveFighterCursor(pNum, -1);
          else if (screen === "ARENA_SELECT" && curr.left && !prev.left) moveArenaCursor(-1, 0);
        }
        if ((curr.right && !prev.right) || (curr.rb && !prev.rb)) {
          if (scoresOpen) {
            stepScoreTab(1);
          } else if (screen === "TITLE" && curr.right && !prev.right) {
            if (titleMenuItems[titleMenuIdx]?.dataset.action === "BATTLE") {
              setBattleOptionByIndex(battleOptIdx + 1);
              sound.play("whoosh");
            }
          } else if (screen === "FIGHTER_SELECT" && curr.right && !prev.right) moveFighterCursor(pNum, 1);
          else if (screen === "ARENA_SELECT" && curr.right && !prev.right) moveArenaCursor(1, 0);
        }
        if (curr.up && !prev.up && !scoresOpen) {
          if (screen === "TITLE") {
            setTitleMenuSelection(titleMenuIdx - 1);
            sound.play("whoosh");
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, -4);
          else if (screen === "ARENA_SELECT") moveArenaCursor(0, -1);
        }
        if (curr.down && !prev.down && !scoresOpen) {
          if (screen === "TITLE") {
            setTitleMenuSelection(titleMenuIdx + 1);
            sound.play("whoosh");
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, 4);
          else if (screen === "ARENA_SELECT") moveArenaCursor(0, 1);
        }
        if ((curr.confirm && !prev.confirm) || (curr.start && !prev.start)) {
          confirmAction(pNum);
        }
        if (curr.back && !prev.back && screen !== "FIGHT") {
          backAction(pNum);
        }
      }

      padPrev[i] = curr;
    }

    const statusEl = $("gamepad-status");
    if (connectedCount > 0) {
      statusEl.textContent = `🎮 ${connectedCount} CONTROLLER${connectedCount > 1 ? "S" : ""} CONNECTED — D-PAD TO PICK MODE · START / A TO CONTINUE`;
      statusEl.classList.add("connected");
    } else {
      statusEl.textContent = "KEYBOARD & USB / BLUETOOTH CONTROLLERS SUPPORTED";
      statusEl.classList.remove("connected");
    }
  }

  // Click Bindings (Compact 5-Plate Arcade Title Menu + Bottom Utility Row)
  titleMenuItems.forEach((btn, idx) => {
    btn.onmouseenter = () => setTitleMenuSelection(idx);
    btn.onclick = (e) => {
      const arrow = e.target && e.target.closest ? e.target.closest(".pill-arrow") : null;
      if (arrow) {
        e.stopPropagation();
        setTitleMenuSelection(idx);
        setBattleOptionByIndex(battleOptIdx + Number(arrow.dataset.bdir || 1));
        sound.play("whoosh");
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#inline-battle-pill")) {
        e.stopPropagation();
        setTitleMenuSelection(idx);
        setBattleOptionByIndex(battleOptIdx + 1);
        sound.play("whoosh");
        return;
      }
      setTitleMenuSelection(idx);
      executeTitleMenuAction(btn.dataset.action);
    };
  });
  if ($("btn-title-fullscreen")) {
    $("btn-title-fullscreen").onclick = () => executeTitleMenuAction("FULLSCREEN");
  }
  if ($("btn-title-quit")) {
    $("btn-title-quit").onclick = () => executeTitleMenuAction("QUIT");
  }

  const closeScoresModal = () => {
    $("scores-modal").classList.add("hidden");
    stopOnlineScoresRefresh();
    sound.play("whoosh");
  };
  $("btn-close-scores").onclick = closeScoresModal;
  if ($("btn-close-scores-x")) $("btn-close-scores-x").onclick = closeScoresModal;
  $("scores-modal").addEventListener("click", (e) => {
    if (e.target === $("scores-modal")) closeScoresModal();
  });
  document.querySelectorAll(".scores-tab").forEach((tab) => {
    tab.onclick = () => setScoreTab(tab.dataset.scoreTab, true);
  });
  document.querySelectorAll(".scheme-tab").forEach((tab) => {
    tab.onclick = () => {
      renderControlsModal(tab.dataset.scheme);
      sound.play("whoosh");
    };
  });
  document.querySelectorAll(".kb-preset-btn").forEach((btn) => {
    btn.onclick = () => {
      input.setTwoPlayerLocal(false);
      input.setKeyboardPreset(btn.dataset.preset, true);
      renderControlsModal("keyboard");
      sound.play("whoosh");
    };
  });
  const autoBlockEl = $("toggle-autoblock");
  const AUTOBLOCK_KEY = "bonk_kombat_autoblock";
  try {
    FG.autoBlockBack = localStorage.getItem(AUTOBLOCK_KEY) === "1";
  } catch (_) {
    FG.autoBlockBack = false;
  }
  if (autoBlockEl) {
    autoBlockEl.checked = !!FG.autoBlockBack;
    autoBlockEl.onchange = () => {
      FG.autoBlockBack = !!autoBlockEl.checked;
      try { localStorage.setItem(AUTOBLOCK_KEY, FG.autoBlockBack ? "1" : "0"); } catch (_) {}
      sound.play("whoosh");
    };
  }
  const crtEl = $("toggle-crt");
  const crtOverlayEl = $("crt-overlay");
  const CRT_KEY = "bonk_kombat_crt";
  try {
    FG.crtScanlines = localStorage.getItem(CRT_KEY) === "1";
  } catch (_) {
    FG.crtScanlines = false;
  }
  if (crtOverlayEl) crtOverlayEl.classList.toggle("hidden", !FG.crtScanlines);
  if (crtEl) {
    crtEl.checked = !!FG.crtScanlines;
    crtEl.onchange = () => {
      FG.crtScanlines = !!crtEl.checked;
      if (crtOverlayEl) crtOverlayEl.classList.toggle("hidden", !FG.crtScanlines);
      try { localStorage.setItem(CRT_KEY, FG.crtScanlines ? "1" : "0"); } catch (_) {}
      sound.play("whoosh");
    };
  }

  $("btn-save-score").onclick = () => {
    if (lastSavedMatchScore) return;
    const f1 = FG.DATA.FIGHTERS[selectedP1];
    if (mode === "PARTY" && partyHost && partyHost.active) {
      partyHost.advanceToNextMatch();
      showScreen("PARTY_LOBBY");
      return;
    }
    if (mode === "SURVIVAL") {
      const pName = cleanPlayerName($("score-name-input").value, loadPlayerName() || "BONK");
      savePlayerName(pName);
      const entry = {
        type: "survival",
        v: 2,
        name: pName,
        fighter: f1.name,
        wins: survivalState.wins,
        score: Math.round(survivalState.score),
        fatalities: survivalState.fatalities,
        date: FG.Phase6 ? FG.Phase6.getTodayInfo().dateStr : ""
      };
      const board = loadScoreBoard();
      board.survival = [entry, ...(board.survival || [])]
        .sort((a, b) => (b.wins - a.wins) || (b.score - a.score))
        .slice(0, 15);
      _cacheScoreBoard(board);
      updateTitleTicker();
      postLeaderboard(entry, false);
    } else {
      const total = (mode === "STORY" || mode === "DAILY") ? storyTotalScore : engine.matchStats[0].score;
      const label = mode === "DAILY" ? "DAILY SHIFT" : mode === "STORY" ? "STORY" : `1P (${difficulty.toUpperCase()})`;
      saveHighScore($("score-name-input").value, f1.name, label, total);
    }
    lastSavedMatchScore = true;
    $("btn-save-score").textContent = "SAVED ✓";
    $("btn-save-score").disabled = true;
    sound.play("cashRegister");
  };
  if ($("score-name-input")) {
    $("score-name-input").addEventListener("keydown", (e) => {
      if (e.code === "Enter") { e.preventDefault(); $("btn-save-score").click(); }
    });
  }
  if ($("btn-save-versus")) {
    $("btn-save-versus").onclick = () => {
      if (lastSavedVersusMatch || engine.fighters.length < 2) return;
      const p1Name = cleanPlayerName($("vs-p1-name-input")?.value, "PLAYER 1");
      const p2Name = cleanPlayerName($("vs-p2-name-input")?.value, "PLAYER 2");
      savePlayerName(p1Name);
      saveP2Name(p2Name);
      const winSlot = engine.winnerSlot >= 0 ? engine.winnerSlot : 0;
      const loseSlot = 1 - winSlot;
      const wFighter = engine.fighters[winSlot]?.def?.name || "FIGHTER";
      const lFighter = engine.fighters[loseSlot]?.def?.name || "FIGHTER";
      const payload = {
        type: "versus2p",
        v: 2,
        winner: winSlot === 0 ? p1Name : p2Name,
        winnerFighter: wFighter,
        loser: loseSlot === 0 ? p1Name : p2Name,
        loserFighter: lFighter,
        rounds: `${engine.wins[0]}-${engine.wins[1]}`,
        finish: engine.fatalityCinematic ? "FATALITY" : "KO",
        score: engine.matchStats[winSlot]?.score || 0
      };
      const board = loadScoreBoard();
      board.versus2p.unshift({ ts: Date.now(), ...payload });
      if (board.versus2p.length > 15) board.versus2p.length = 15;
      _cacheScoreBoard(board);
      postLeaderboard(payload, false);
      lastSavedVersusMatch = true;
      $("btn-save-versus").disabled = true;
      $("btn-save-versus").textContent = "LOGGED ✓";
      sound.play("cashRegister");
    };
  }

  $("btn-title-continue").onclick = () => confirmAction(1);
  $("btn-back-title").onclick = () => showScreen("TITLE");
  $("btn-to-arena").onclick = () => {
    const f1Sel = FG.DATA.FIGHTERS[selectedP1];
    const f2Sel = FG.DATA.FIGHTERS[selectedP2];
    if (mode === "ONLINE") {
      if (netplay.role === "host") {
        if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
        p1Locked = true;
        assets.preloadFighter(f1Sel.id);
        sound.announceClip(f1Sel.id);
        netplay.sendLobby({ slot: 0, idx: selectedP1, locked: true });
        if (p1Locked && p2Locked) showScreen("ARENA_SELECT");
        else renderFighterSelect();
      } else {
        if (f2Sel.secret && !isFighterUnlocked(f2Sel.id)) { sound.play("block"); return; }
        p2Locked = true;
        assets.preloadFighter(f2Sel.id);
        sound.announceClip(f2Sel.id);
        netplay.sendLobby({ slot: 1, idx: selectedP2, locked: true });
        renderFighterSelect();
      }
      return;
    }
    if (mode === "BONUS") {
      if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
      p1Locked = true;
      sound.announceClip(f1Sel.id);
      startBonusStage(false);
      return;
    }
    if (mode === "PARTY" && partyHost && partyHost.active) {
      partyHost.advanceToNextMatch();
      showScreen("PARTY_LOBBY");
      return;
    }
    if (mode === "SURVIVAL") {
      if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
      p1Locked = true;
      assets.preloadFighter(f1Sel.id);
      assets.preloadProps();
      sound.announceClip(f1Sel.id);
      startSurvivalRun();
      return;
    }
    if (mode === "DAILY") {
      if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
      p1Locked = true;
      assets.preloadFighter(f1Sel.id);
      storyStep = 0;
      storyTotalScore = 0;
      activeStory = FG.Phase6.buildDailyShiftRun(f1Sel.id);
      assets.preloadProps();
      sound.announceClip(f1Sel.id);
      showScreen("STORY_CARD");
      return;
    }
    if (mode === "STORY") {
      if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
      p1Locked = true;
      assets.preloadFighter(f1Sel.id);
      storyStep = 0;
      activeStory = FG.buildStoryRun(f1Sel.id);
      if (activeStory && activeStory[0]) {
        assets.preloadFighter(activeStory[0].opponentId);
        assets.preloadStage(activeStory[0].stageId);
      }
      assets.preloadProps();
      sound.announceClip(f1Sel.id);
      showScreen("STORY_CARD");
      return;
    }
    if (!p1Locked) {
      if (f1Sel.secret && !isFighterUnlocked(f1Sel.id)) { sound.play("block"); return; }
      p1Locked = true;
      assets.preloadFighter(f1Sel.id);
      sound.announceClip(f1Sel.id);
      renderFighterSelect();
      return;
    }
    if (!p2Locked) {
      if (f2Sel.secret && !isFighterUnlocked(f2Sel.id)) { sound.play("block"); return; }
      p2Locked = true;
      assets.preloadFighter(f2Sel.id);
      assets.preloadProps();
      sound.announceClip(f2Sel.id);
    }
    showScreen("ARENA_SELECT");
  };
  $("btn-back-fighters").onclick = () => showScreen("FIGHTER_SELECT");
  $("btn-fight").onclick = () => {
    if (mode === "ONLINE" && netplay.connected) {
      const stage = FG.DATA.STAGES[selectedStage];
      const payload = {
        p1Idx: selectedP1,
        p2Idx: selectedP2,
        stageIdx: selectedStage,
        seed: Math.floor(Math.random() * 0x7fffffff) || 1337,
        stageMoodIdx: Math.floor(Math.random() * Math.max(1, (stage.moods || []).length))
      };
      netplay.sendStartMatch(payload);
      startOnlineMatch(payload);
      return;
    }
    startFight();
  };
  $("btn-story-quit").onclick = () => showScreen("TITLE");
  $("btn-story-fight").onclick = startStoryFight;
  $("btn-ending-title").onclick = () => showScreen("TITLE");
  $("btn-ending-again").onclick = () => showScreen("ARCADE_SUMMARY");
  $("btn-arcade-title").onclick = () => showScreen("TITLE");
  $("btn-arcade-again").onclick = () => showScreen("FIGHTER_SELECT");
  $("btn-arcade-save-initials").onclick = saveArcadeInitials;
  if ($("arcade-name-input")) {
    $("arcade-name-input").addEventListener("keydown", (e) => {
      if (e.code === "Enter") {
        e.preventDefault();
        saveArcadeInitials();
      }
    });
  }
  $("btn-rematch").onclick = handlePostMatchPrimary;
  $("btn-select-return").onclick = () => showScreen("FIGHTER_SELECT");
  $("btn-back-menu").onclick = () => showScreen("FIGHTER_SELECT");

  pauseButtons.forEach((btn, i) => {
    btn.onclick = () => executePauseAction(btn.dataset.action);
    btn.onmouseenter = () => setPauseSelection(i);
  });

  $("btn-fullscreen-hud").onclick = toggleFullscreen;
  $("btn-controls").onclick = () => {
    renderControlsModal(input.activeScheme);
    $("controls-modal").classList.toggle("hidden");
  };
  const closeControlsModal = () => {
    $("controls-modal").classList.add("hidden");
    engine.paused = false;
    sound.play("whoosh");
  };
  $("btn-close-controls").onclick = closeControlsModal;
  if ($("btn-close-controls-x")) $("btn-close-controls-x").onclick = closeControlsModal;
  $("controls-modal").addEventListener("click", (e) => {
    if (e.target === $("controls-modal")) closeControlsModal();
  });
  $("btn-music").onclick = () => {
    sound.musicMuted = !sound.musicMuted;
    $("btn-music").textContent = sound.musicMuted ? "MUSIC: OFF" : "MUSIC: ON";
    if (sound.musicMuted) sound.stopMusic();
    else if (screen === "FIGHT") sound.startStageMusic(engine.stage.id);
  };
  $("btn-mute").onclick = () => {
    sound.muted = !sound.muted;
    $("btn-mute").textContent = sound.muted ? "SFX: OFF" : "SFX: ON";
    if (sound.muted) sound.stopMusic();
    else if (!sound.musicMuted && screen === "FIGHT") sound.startStageMusic(engine.stage.id);
  };
  $("dummy-mode").onchange = (e) => { engine.practiceDummy = e.target.value; };
  $("btn-test-fatality").onclick = () => { engine.triggerPracticeFinishHim(); };

  // Online 2P Modal Controls + ?room=XXXX WhatsApp Auto-Join
  const onlineNameEl = $("online-player-name");
  if (onlineNameEl) {
    onlineNameEl.value = loadPlayerName() || "";
    const persistOnlineName = () => {
      const clean = cleanPlayerName(onlineNameEl.value, "");
      if (clean) savePlayerName(clean);
    };
    onlineNameEl.addEventListener("input", persistOnlineName);
    onlineNameEl.addEventListener("change", persistOnlineName);
  }
  const closeOnlineModal = () => {
    $("online-modal").classList.add("hidden");
    if (!netplay.connected) {
      if (netplay.role === "host") clearOnlineRoom(false);
      netplay.disconnect();
    }
    sound.play("whoosh");
  };
  if ($("btn-close-online")) $("btn-close-online").onclick = closeOnlineModal;
  if ($("btn-close-online-x")) $("btn-close-online-x").onclick = closeOnlineModal;
  if ($("online-modal")) {
    $("online-modal").addEventListener("click", (e) => {
      if (e.target === $("online-modal")) closeOnlineModal();
    });
  }
  if ($("btn-online-create")) {
    $("btn-online-create").onclick = async () => {
      sound.play("whoosh");
      try {
        const pass = $("online-host-pass") ? $("online-host-pass").value : "";
        const pName = cleanPlayerName(onlineNameEl ? onlineNameEl.value : "", loadPlayerName() || "HOST");
        savePlayerName(pName);
        const code = await netplay.createRoom(pass, pName);
        $("online-room-code").textContent = code;
        $("online-host-box").classList.remove("hidden");
        reportOnlineRoom("WAITING");
      } catch (_) {}
    };
  }
  if ($("btn-copy-invite")) {
    $("btn-copy-invite").onclick = async () => {
      const url = `${window.location.origin}${window.location.pathname}?room=${netplay.roomCode}`;
      const shareText = `🥊 Fight me in BONK KOMBAT! Tap to join Room ${netplay.roomCode}:`;
      sound.play("whoosh");
      if (navigator.share) {
        try {
          await navigator.share({
            title: "BONK KOMBAT — 1v1 Challenge!",
            text: shareText,
            url
          });
          $("btn-copy-invite").textContent = "✓ INVITE SHARED!";
          setTimeout(() => { $("btn-copy-invite").textContent = "📲 SHARE INVITE"; }, 2400);
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return; // User closed share sheet
        }
      }
      try {
        await navigator.clipboard.writeText(`${shareText} ${url}`);
        $("btn-copy-invite").textContent = "✓ INVITE LINK COPIED!";
        setTimeout(() => { $("btn-copy-invite").textContent = "📲 SHARE INVITE"; }, 2400);
      } catch (_) {
        prompt("Copy & paste this invite link into WhatsApp:", url);
      }
    };
  }
  if ($("btn-online-join")) {
    $("btn-online-join").onclick = async () => {
      sound.play("whoosh");
      try {
        const pass = $("online-join-pass") ? $("online-join-pass").value : "";
        const pName = cleanPlayerName($("online-player-name")?.value, loadPlayerName() || "PLAYER 2");
        savePlayerName(pName);
        await netplay.joinRoom($("online-code-input").value, pass, pName);
      } catch (_) {}
    };
  }

  // Fixed 60 FPS Loop
  const STEP = 1000 / 60;
  let lastTime = performance.now();
  let acc = 0;
  let rafId = null;
  let gameExited = false;

  function startLoop() {
    if (gameExited || rafId !== null) return;
    lastTime = performance.now();
    acc = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function quitGame() {
    gameExited = true;
    stopLoop();
    clearRouletteTimers();
    bannerTimer = 0;
    if (bonktasticTimer) { clearTimeout(bonktasticTimer); bonktasticTimer = null; }
    if (netplay && netplay.role === "host") clearOnlineRoom(true);
    if (netplay && netplay.connected) netplay.disconnect();
    engine.phase = "MENU";
    engine.paused = false;
    sound.stopMusic();
    sound.suspendForBackground();
    assets.pauseAllVideos();
    clearAllInputs();
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document);
      }
    } catch (_) {}
    try { window.close(); } catch (_) {}

    // Hide all active screens, modals, HUD, and touch controls; show zero-CPU sleep screen
    [
      "title-screen", "select-screen", "arena-screen", "story-screen",
      "ending-screen", "arcade-summary-screen", "vs-screen", "hud",
      "pause-modal", "controls-modal", "scores-modal", "online-modal",
      "post-match-bar", "announcer-banner", "bonktastic-cameo", "touch-controls"
    ].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });
    const sleepEl = $("quit-sleep-screen");
    if (sleepEl) sleepEl.classList.remove("hidden");
  }

  if ($("btn-relaunch-game")) {
    $("btn-relaunch-game").onclick = () => {
      gameExited = false;
      const sleepEl = $("quit-sleep-screen");
      if (sleepEl) sleepEl.classList.add("hidden");
      sound.unlockAudio();
      lastTime = performance.now();
      acc = 0;
      startLoop();
      showScreen("TITLE");
      if (!sound.musicMuted && !sound.muted) sound.startStageMusic("title");
    };
  }

  function loop(now) {
    rafId = null;
    if (gameExited) return;
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    acc += dt;

    pollGamepadsForMenus();

    while (acc >= STEP) {
      if (bonusActive && screen === "FIGHT") {
        bonusEngine.step(input);
      } else if (mode === "ONLINE" && screen === "FIGHT" && netplay.inMatch) {
        netplay.stepMatch(engine, input);
        if (netplay.frame % 15 === 0) {
          const badge = $("netplay-hud-badge");
          if (badge) {
            badge.textContent = netplay.getHudText();
            badge.classList.remove("hidden");
          }
        }
      } else if (mode === "PARTY" && screen === "FIGHT" && partyHost && partyHost.active) {
        engine.step(partyInputBridge);
        partyHost.tickHud(engine);
      } else {
        engine.step(input);
      }
      if (bannerTimer > 0) {
        bannerTimer--;
        if (bannerTimer === 0) {
          $("announcer-banner").classList.add("hidden");
        }
      }
      const activeEng = bonusActive ? bonusEngine : engine;
      renderer.stepEffects(activeEng.stage);
      if (screen === "TITLE") {
        stepTitleEmbers();
      }
      acc -= STEP;
    }

    if (screen === "TITLE") {
      renderTitleEmbersAndPulse();
    }
    syncTouchControls();
    renderer.render(bonusActive ? bonusEngine : engine);
    if (!gameExited) rafId = requestAnimationFrame(loop);
  }

  // --- MOBILE TOUCH CONTROLS (Uses shared FG.ENV including iPadOS detection!) ---
  const ENV = FG.ENV || {
    isIOS: /iP(hone|ad|od)/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    isStandalone: false,
    isInAppBrowser: false,
    isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "")
  };
  let isTouchDevice = ENV.isMobile || ENV.isIOS;
  let rotateDismissed = false;

  // In-App Browser Hint Banner (WhatsApp / Instagram / Facebook / iOS WebViews)
  const inAppBanner = $("inapp-browser-banner");
  if (inAppBanner && ENV.isInAppBrowser) {
    inAppBanner.classList.remove("hidden");
  }
  if ($("btn-dismiss-inapp") && inAppBanner) {
    $("btn-dismiss-inapp").onclick = () => inAppBanner.classList.add("hidden");
  }

  // Smart Fullscreen / iOS Add-to-Home-Screen Button Adaptation
  const titleFsBtn = $("btn-title-fullscreen");
  const pauseFsBtn = document.querySelector('#pause-modal [data-action="fullscreen"]');
  if (ENV.isStandalone) {
    if (titleFsBtn) titleFsBtn.classList.add("hidden");
    if (pauseFsBtn) pauseFsBtn.classList.add("hidden");
    if ($("btn-fullscreen-hud")) $("btn-fullscreen-hud").classList.add("hidden");
  } else if (ENV.isIOS && titleFsBtn) {
    titleFsBtn.textContent = "📲 ADD TO HOME SCREEN";
  }

  const markMobile = () => {
    if (window.matchMedia && window.matchMedia("(pointer: fine)").matches && !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "")) {
      return; // Ignore desktop touchscreen laptops using a mouse
    }
    isTouchDevice = true;
    document.body.classList.add("is-mobile");
  };
  if (isTouchDevice) document.body.classList.add("is-mobile");
  window.addEventListener("touchstart", markMobile, { passive: true, once: true });

  const touchOverlay = $("touch-controls");
  const dpadEl = $("touch-dpad");
  const dpadKnob = $("touch-dpad-knob");
  const touchSpecialBtn = $("touch-btn-special");
  const touchPauseBtn = $("touch-btn-pause");
  if (touchPauseBtn) {
    touchPauseBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePause();
    });
  }
  const rotateOverlay = $("rotate-phone-overlay");
  if ($("btn-dismiss-rotate")) {
    $("btn-dismiss-rotate").onclick = () => {
      rotateDismissed = true;
      rotateOverlay.classList.add("hidden");
    };
  }

  function updateRotatePrompt() {
    if (!rotateOverlay) return;
    const narrowPortrait = isTouchDevice && !rotateDismissed && window.innerHeight > window.innerWidth && window.innerWidth < 760;
    rotateOverlay.classList.toggle("hidden", !narrowPortrait);
  }

  // Unified 8-Way Hybrid Touch Pad (Center Draggable Stick + 8 Interactive Perimeter Points + Smart Arcade Gate Wedges)
  let dpadPointerId = null;
  const dpadSegEls = dpadEl ? Array.from(dpadEl.querySelectorAll("[data-dir]")) : [];
  function setActiveDpadSeg(segKey) {
    for (const el of dpadSegEls) {
      el.classList.toggle("active-seg", el.dataset.dir === segKey);
    }
  }
  function updateDpadFromPoint(clientX, clientY) {
    if (!dpadEl) return;
    const rect = dpadEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const dead = rect.width * 0.11;

    if (dist < dead) {
      if (dpadKnob) dpadKnob.style.transform = "translate(0px, 0px)";
      setActiveDpadSeg("");
      input.setVirtualAction("left", false);
      input.setVirtualAction("right", false);
      input.setVirtualAction("up", false);
      input.setVirtualAction("down", false);
      return;
    }

    // Smart Arcade Gate Wedges: wide 55° Left/Right, tightened 36° Up to prevent accidental jumps!
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180 (0=R, -90=U, 90=D, ±180=L)
    let left = false, right = false, up = false, down = false;
    let seg = "";
    let snapAngle = Math.atan2(dy, dx);

    if (deg >= -27.5 && deg <= 27.5) {
      right = true; seg = "right"; snapAngle = 0;
    } else if (deg >= 152.5 || deg <= -152.5) {
      left = true; seg = "left"; snapAngle = Math.PI;
    } else if (deg >= -108 && deg <= -72) {
      up = true; seg = "up"; snapAngle = -Math.PI / 2;
    } else if (deg >= 70 && deg <= 110) {
      down = true; seg = "down"; snapAngle = Math.PI / 2;
    } else if (deg < -27.5 && deg > -72) {
      up = true; right = true; seg = "ur"; snapAngle = -Math.PI / 4;
    } else if (deg < -108 && deg > -152.5) {
      up = true; left = true; seg = "ul"; snapAngle = (-3 * Math.PI) / 4;
    } else if (deg > 27.5 && deg < 70) {
      down = true; right = true; seg = "dr"; snapAngle = Math.PI / 4;
    } else {
      down = true; left = true; seg = "dl"; snapAngle = (3 * Math.PI) / 4;
    }

    // Perimeter taps snap visual knob crisply to the active segment; inner drags glide smoothly
    const isPerimeterTap = dist > rect.width * 0.24;
    const r = isPerimeterTap ? maxR : Math.min(dist, maxR);
    const a = isPerimeterTap ? snapAngle : Math.atan2(dy, dx);
    if (dpadKnob) {
      dpadKnob.style.transform = `translate(${(Math.cos(a) * r).toFixed(1)}px, ${(Math.sin(a) * r).toFixed(1)}px)`;
    }
    setActiveDpadSeg(seg);
    input.setVirtualAction("left", left);
    input.setVirtualAction("right", right);
    input.setVirtualAction("up", up);
    input.setVirtualAction("down", down);
  }
  function resetDpad() {
    dpadPointerId = null;
    if (dpadEl) dpadEl.classList.remove("active");
    if (dpadKnob) dpadKnob.style.transform = "translate(0px, 0px)";
    setActiveDpadSeg("");
    input.setVirtualAction("left", false);
    input.setVirtualAction("right", false);
    input.setVirtualAction("up", false);
    input.setVirtualAction("down", false);
  }
  if (dpadEl) {
    dpadEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      markMobile();
      dpadPointerId = e.pointerId;
      dpadEl.classList.add("active");
      try { dpadEl.setPointerCapture(e.pointerId); } catch (_) {}
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    dpadEl.addEventListener("pointermove", (e) => {
      if (e.pointerId !== dpadPointerId) return;
      e.preventDefault();
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    const endDpad = (e) => {
      if (e.pointerId !== dpadPointerId) return;
      resetDpad();
    };
    dpadEl.addEventListener("pointerup", endDpad);
    dpadEl.addEventListener("pointercancel", endDpad);
    // Prevent iOS Safari edge-swipes and double-tap zoom from hijacking thumb inputs
    const blockTouchScroll = (e) => { e.preventDefault(); };
    dpadEl.addEventListener("touchstart", blockTouchScroll, { passive: false });
    dpadEl.addEventListener("touchmove", blockTouchScroll, { passive: false });
  }

  // Multi-touch arcade buttons (HP, LP, HK, LK, Guard/Parry, Throw, Special/Ultimate/Fatality)
  document.querySelectorAll("#touch-controls [data-action]").forEach((btn) => {
    const act = btn.dataset.action;
    const activePtrs = new Set();
    const preventTouch = (e) => { e.preventDefault(); };
    btn.addEventListener("touchstart", preventTouch, { passive: false });
    btn.addEventListener("touchmove", preventTouch, { passive: false });
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      isTouchDevice = true;
      activePtrs.add(e.pointerId);
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      btn.classList.add("pressed");
      input.setVirtualAction(act, true);
    });
    const release = (e) => {
      activePtrs.delete(e.pointerId);
      if (activePtrs.size === 0) {
        btn.classList.remove("pressed");
        input.setVirtualAction(act, false);
      }
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
  });

  function syncTouchControls() {
    if (!touchOverlay) return;
    const activeEng = bonusActive ? bonusEngine : engine;
    const show =
      isTouchDevice &&
      screen === "FIGHT" &&
      !activeEng.paused &&
      (activeEng.phase === "FIGHT" || activeEng.phase === "FINISH_HIM" || activeEng.phase === "INTRO");
    const wasHidden = touchOverlay.classList.contains("hidden");
    touchOverlay.classList.toggle("hidden", !show);
    if (!show && !wasHidden) {
      resetDpad();
      input.clearVirtual();
    }
    const mySlot = !bonusActive && mode === "ONLINE" && netplay ? netplay.localSlot : 0;
    if (show && touchSpecialBtn && activeEng.fighters && activeEng.fighters[mySlot]) {
      const myFighter = activeEng.fighters[mySlot];
      const lbl = touchSpecialBtn.querySelector(".ts-label");
      const sub = touchSpecialBtn.querySelector(".ts-sub");
      touchSpecialBtn.classList.remove("ready-special", "ready-ultimate", "ready-fatality");
      if (!bonusActive && activeEng.phase === "FINISH_HIM" && activeEng.finishWinnerSlot === mySlot) {
        touchSpecialBtn.classList.add("ready-fatality");
        if (lbl) lbl.textContent = "FATALITY!";
        if (sub) sub.textContent = "TAP NOW";
      } else if (myFighter.meter >= 100) {
        touchSpecialBtn.classList.add("ready-ultimate");
        if (lbl) lbl.textContent = "ULTIMATE!";
        if (sub) sub.textContent = "100%";
      } else if (myFighter.meter >= 50) {
        touchSpecialBtn.classList.add("ready-special");
        if (lbl) lbl.textContent = "SPECIAL";
        if (sub) sub.textContent = "READY";
      } else {
        if (lbl) lbl.textContent = "SPECIAL";
        if (sub) sub.textContent = `${Math.floor(myFighter.meter)}%`;
      }
    }
  }

  const arenaShellEl = document.querySelector(".arena-shell");
  let resizeCanvasTimer = null;
  function syncViewportMetrics() {
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : window.innerWidth);
    const vh = Math.round(vv ? vv.height : window.innerHeight);
    if (vw > 0 && vh > 0) {
      document.documentElement.style.setProperty("--vw", `${vw}px`);
      document.documentElement.style.setProperty("--vh", `${vh}px`);
      if (arenaShellEl) {
        arenaShellEl.style.setProperty("--vw", `${vw}px`);
        arenaShellEl.style.setProperty("--vh", `${vh}px`);
      }
    }
    updateRotatePrompt();
    if (isTouchDevice) {
      if (resizeCanvasTimer) clearTimeout(resizeCanvasTimer);
      resizeCanvasTimer = setTimeout(() => {
        resizeCanvasTimer = null;
        renderer.resizeResolution();
      }, 120);
    } else {
      renderer.resizeResolution();
    }
  }

  // Automatic Background Sleep & Audio Suspend (zero battery drain / background music on tab switch or lock)
  const clearAllInputs = () => {
    input.clearKeys();
    resetDpad();
    input.clearVirtual();
    document.querySelectorAll("#touch-controls .pressed").forEach((el) => el.classList.remove("pressed"));
  };
  const enterBackgroundSleep = () => {
    stopLoop();
    assets.pauseAllVideos();
    clearAllInputs();
    sound.suspendForBackground();
    // Auto-pause active offline fights (never auto-pause Online P2P matches!)
    if (
      screen === "FIGHT" &&
      mode !== "ONLINE" &&
      engine.phase !== "MATCH_END" &&
      !engine.paused
    ) {
      engine.paused = true;
      $("pause-modal").classList.remove("hidden");
    }
  };
  window.addEventListener("blur", clearAllInputs);
  window.addEventListener("pagehide", () => {
    if (netplay && netplay.role === "host") clearOnlineRoom(true);
    enterBackgroundSleep();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      enterBackgroundSleep();
    } else if (!gameExited) {
      lastTime = performance.now();
      acc = 0;
      startLoop();
      sound.resumeFromBackground();
    }
  });

  // Synchronous iOS AudioContext unlock + "interrupted" recovery on every user gesture
  const recoverAudioOnGesture = () => sound.unlockAudio();
  window.addEventListener("touchstart", recoverAudioOnGesture, { passive: true });
  window.addEventListener("pointerdown", recoverAudioOnGesture, { passive: true });
  window.addEventListener("keydown", recoverAudioOnGesture, { passive: true });

  const onViewportResize = () => {
    requestAnimationFrame(syncViewportMetrics);
    // Mobile browsers often finish animating address bar / orientation ~140ms later
    setTimeout(syncViewportMetrics, 160);
  };
  syncViewportMetrics();
  window.addEventListener("resize", onViewportResize);
  window.addEventListener("orientationchange", onViewportResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onViewportResize);
  }
  document.addEventListener("fullscreenchange", onViewportResize);
  document.addEventListener("webkitfullscreenchange", onViewportResize);

  // Start Title Theme + "BONK KOMBAT!" callout on first interaction (zero tap-shift!)
  const unlockTitleAudio = () => {
    sound.unlockAudio();
    if (screen === "TITLE" && !sound.muted) {
      sound.announceClip("bonk_kombat");
    }
    if (screen !== "FIGHT" && screen !== "VS" && !sound.musicMuted && !sound.muted) {
      sound.startStageMusic("title");
    }
  };
  window.addEventListener("pointerdown", unlockTitleAudio, { once: true });
  window.addEventListener("keydown", unlockTitleAudio, { once: true });

  // Request Fullscreen cleanly on first completed click/tap (never mid-pointerdown!)
  const tryAutoFullscreen = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const req = arenaShellEl && (arenaShellEl.requestFullscreen || arenaShellEl.webkitRequestFullscreen);
    if (!req) return;
    try {
      const p = req.call(arenaShellEl, { navigationUI: "hide" });
      if (p && p.then) {
        p.then(() => {
          if (isTouchDevice && window.screen?.orientation?.lock) {
            window.screen.orientation.lock("landscape").catch(() => {});
          }
          onViewportResize();
        }).catch(() => {});
      }
    } catch (_) {}
  };
  window.addEventListener("click", tryAutoFullscreen, { once: true });

  // --- PWA SERVICE WORKER (Cache-First Assets + Network-First Code) ---
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  if ($("title-version-badge") && FG.VERSION) {
    $("title-version-badge").textContent = FG.VERSION;
  }
  applyControlSchemeUI(input.activeScheme);
  setModeByIndex(0);
  showScreen("TITLE");
  renderer.resizeResolution();
  syncScoresFromCloud();
  // --- JACKBOX-STYLE PARTY MODE TV HOST ---
  const PARTY_REACTION_LABELS = {
    hype: "🔥 HYPE!",
    bonk: "😂 BONK!",
    boo: "🔨 BOO!",
    cake: "🎂 CAKE?!"
  };

  function spawnPartyReaction(kind, name) {
    const layer = $("party-reactions-layer");
    if (!layer) return;
    const el = document.createElement("div");
    el.className = "party-reaction-bubble";
    const sideLeft = Math.random() < 0.5;
    el.style.left = sideLeft ? `${4 + Math.random() * 14}%` : `${76 + Math.random() * 14}%`;
    el.textContent = `${PARTY_REACTION_LABELS[kind] || "🔥"} ${name}`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }

  function renderPartyLobby(snap) {
    if (!snap) return;
    if ($("party-room-code")) $("party-room-code").textContent = snap.code || "----";
    if ($("party-corner-code")) $("party-corner-code").textContent = snap.code || "----";
    const baseDir = window.location.href.split("?")[0].replace(/index\.html$/i, "");
    const joinUrl = `${baseDir.endsWith("/") ? baseDir : baseDir + "/"}party.html?room=${encodeURIComponent(snap.code)}`;
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${encodeURIComponent(joinUrl)}`;
    if ($("party-qr-img") && $("party-qr-img").dataset.code !== snap.code) {
      $("party-qr-img").dataset.code = snap.code;
      $("party-qr-img").src = qrSrc;
    }
    if ($("party-corner-qr-img") && $("party-corner-qr-img").dataset.code !== snap.code) {
      $("party-corner-qr-img").dataset.code = snap.code;
      $("party-corner-qr-img").src = qrSrc;
    }
    if ($("party-join-url")) $("party-join-url").textContent = joinUrl;
    if ($("btn-party-format")) {
      $("btn-party-format").textContent = snap.format === "knockout" ? "🏅 KNOCKOUT BRACKET" : "🏆 WINNER STAYS ON";
    }
    const updateSlot = (slotKey, pl) => {
      const card = $(`party-${slotKey}-card`);
      const img = $(`party-${slotKey}-img`);
      const nameEl = $(`party-${slotKey}-name`);
      const stEl = $(`party-${slotKey}-status`);
      if (!card) return;
      card.classList.toggle("is-ready", !!(pl && pl.ready));
      if (!pl) {
        if (img) img.src = "assets/ui/mystery_emblem.png";
        if (nameEl) nameEl.textContent = "WAITING FOR PHONE…";
        if (stEl) stEl.textContent = "SCAN QR TO JOIN";
      } else {
        const f = FG.DATA.FIGHTERS.find((x) => x.id === pl.fighterId) || FG.DATA.FIGHTERS[0];
        const port = assets.getPortrait(f.id);
        if (img && port) img.src = port.src;
        if (nameEl) nameEl.textContent = `${pl.isVip ? "👑 " : ""}${pl.name}`;
        if (stEl) stEl.textContent = `${f.name} · ${pl.ready ? "READY ✅" : "PICKING…"}`;
      }
    };
    updateSlot("p1", snap.p1);
    updateSlot("p2", snap.p2);

    const cdEl = $("party-countdown");
    if (cdEl) {
      cdEl.classList.toggle("hidden", snap.phase !== "countdown");
      if (snap.phase === "countdown") cdEl.textContent = String(snap.countdownSec);
    }
    const qEl = $("party-queue-list");
    if (qEl) {
      qEl.innerHTML = snap.queue && snap.queue.length
        ? snap.queue.map((q, i) => `<span class="party-q-chip">#${i + 1} ${q.isVip ? "👑 " : ""}${q.name}</span>`).join("")
        : `<span>Scan QR on your phone to join the Challenger Queue!</span>`;
    }
    const pbEl = $("party-pint-board");
    if (pbEl) {
      const leaders = (snap.pintBoard || []).filter((x) => x.pintPoints > 0 || x.wins > 0);
      pbEl.textContent = leaders.length
        ? "🍺 PINT POINTS: " + leaders.map((x) => `${x.name} (${x.pintPoints}pt · ${x.wins}W)`).join("  |  ")
        : "";
    }
    if (snap.phase === "lobby" && screen === "FIGHT" && engine.phase === "MATCH_END") {
      showScreen("PARTY_LOBBY");
    }
  }

  const partyHost = new FG.PartyHost({
    onState: (snap) => renderPartyLobby(snap),
    onStartMatch: ({ p1, p2 }) => {
      const i1 = FG.DATA.FIGHTERS.findIndex((f) => f.id === p1.fighterId);
      const i2 = FG.DATA.FIGHTERS.findIndex((f) => f.id === p2.fighterId);
      selectedP1 = i1 >= 0 ? i1 : 0;
      selectedP2 = i2 >= 0 ? i2 : 1;
      selectedStage = Math.floor(Math.random() * FG.DATA.STAGES.length);
      startFight("2P");
    },
    onReaction: ({ kind, name }) => spawnPartyReaction(kind, name),
    onSoundboard: () => sound.play("gong"),
    onError: (msg) => showBanner("PARTY TV", msg, 120)
  });

  const partyInputBridge = {
    activeScheme: "party",
    sample: (slot) => partyHost.sample(slot, input)
  };

  async function openPartyHost() {
    mode = "PARTY";
    showScreen("PARTY_LOBBY");
    if ($("party-audio-bar")) {
      const needsAudio = !sound.ctx || sound.ctx.state !== "running";
      $("party-audio-bar").classList.toggle("hidden", !needsAudio);
      $("party-audio-bar").onclick = () => {
        sound.unlockAudio();
        $("party-audio-bar").classList.add("hidden");
      };
    }
    if ($("party-room-code")) $("party-room-code").textContent = "OPENING…";
    try {
      await partyHost.openRoom();
    } catch (err) {
      if ($("party-room-code")) $("party-room-code").textContent = "ERROR";
      showBanner("PARTY ROOM FAILED", String(err.message || err), 160);
    }
  }

  if ($("btn-party-format")) $("btn-party-format").onclick = () => partyHost.handleVipCommand("toggle_format");
  if ($("btn-party-start")) $("btn-party-start").onclick = () => partyHost.handleVipCommand("start");
  if ($("btn-party-skip")) $("btn-party-skip").onclick = () => partyHost.handleVipCommand("skip_afk");
  if ($("btn-party-exit")) {
    $("btn-party-exit").onclick = () => {
      partyHost.closeRoom();
      mode = "1P";
      showScreen("TITLE");
    };
  }

  const urlParams = new URLSearchParams(window.location.search);
  const urlRoom = urlParams.get("room");
  const urlMode = urlParams.get("mode");
  if (urlMode === "party") {
    openPartyHost();
  } else if (urlRoom && $("online-modal")) {
    openOnlineModal();
    $("online-code-input").value = urlRoom.toUpperCase();
    netplay.joinRoom(urlRoom, "", loadPlayerName() || "PLAYER 2").catch(() => {});
  }
  startLoop();
})(window.FightGame);
