// BONK KOMBAT — Arcade & Story Mode Flow + Full Dual-Controller Menu Navigation
window.FightGame = window.FightGame || {};

(function (FG) {
  const $ = (id) => document.getElementById(id);

  const MODES = ["STORY", "1P", "2P", "ONLINE", "PRACTICE"];
  const DIFFS = ["easy", "medium", "hard"];
  const SCORE_KEY = "bonk_kombat_highscores_v2";
  const LAST_INITIALS_KEY = "bonk_kombat_last_initials";
  function loadLastInitials() {
    try {
      return (localStorage.getItem(LAST_INITIALS_KEY) || "").trim().toUpperCase().slice(0, 10);
    } catch (_) {
      return "";
    }
  }
  function saveLastInitials(name) {
    const clean = String(name || "").trim().toUpperCase().slice(0, 10);
    if (!clean) return;
    try {
      localStorage.setItem(LAST_INITIALS_KEY, clean);
    } catch (_) {}
  }
  let modeIdx = 0;
  let diffIdx = 1;
  let titleRowFocus = 0; // 0 = mode pills, 1 = difficulty pills (when 1P selected)
  let mode = MODES[modeIdx];
  let difficulty = DIFFS[diffIdx];
  let storyTotalScore = 0;
  let lastSavedMatchScore = false;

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

  // Arcade 3-Initial Entry state
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let arcadeInitials = [0, 0, 0];
  let activeInitialSlot = 0;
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
    onRoundWin: (winner, flawless) => {
      sound.announceWinner(winner.def.name, flawless, true);
    },
    onMatchEnd: (winner) => {
      postMatchLockUntil = performance.now() + 1200;
      storyPlayerWon = winner.slot === 0;
      if (!sound.isAnnouncing()) sound.announceWinner(winner.def.name, false, true);
      $("post-match-bar").classList.remove("hidden");
      $("post-match-quote").textContent = winner.def.winQuote ? `"${winner.def.winQuote}"` : "";
      const s1 = engine.matchStats[0];
      const s2 = engine.matchStats[1];
      if (mode === "STORY") {
        storyTotalScore += s1.score;
      }
      const displayScore = mode === "STORY" ? storyTotalScore : s1.score;
      $("post-match-stats").textContent =
        `SCORE: ${displayScore.toLocaleString()}   |   ` +
        `P1 — Hits: ${s1.hits} · Blocks: ${s1.blocks} · Best Combo: ${s1.maxCombo}`;

      lastSavedMatchScore = false;
      const canSaveScore = mode === "1P" && winner.slot === 0;
      $("score-save-row").classList.toggle("hidden", !canSaveScore || displayScore <= 0);
      $("post-match-score").textContent = `SCORE: ${displayScore.toLocaleString()}`;
      const savedName = loadLastInitials();
      if (savedName && $("score-name-input")) {
        $("score-name-input").value = savedName;
      }
      $("btn-save-score").disabled = false;
      $("btn-save-score").textContent = "SAVE SCORE";
      if (mode === "STORY" && activeStory) {
        // Hide FIGHTER SELECT on Story post-match so players always proceed to Next Stage / Ending / Run Summary & High Score Initials!
        $("btn-select-return").classList.add("hidden");
        if (storyPlayerWon) {
          const isFinal = storyStep + 1 >= activeStory.stages.length;
          $("post-match-title").textContent = isFinal ? "FINAL BOSS DEFEATED!" : `STAGE ${storyStep + 1} CLEARED!`;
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

    $("vs-p1-name").textContent = f1.name;
    $("vs-p2-name").textContent = f2.name;
    $("vs-stage-name").textContent = `${stage.name} · ONLINE P2P`;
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
      } else {
        netplay.sendLobby({ slot: 1, idx: selectedP2, locked: false });
      }
    },
    onAuthFail: () => {
      if ($("online-join-pass")) $("online-join-pass").focus();
    },
    onDisconnected: () => {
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

  function loadScores() {
    try {
      return JSON.parse(localStorage.getItem(SCORE_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function _cacheScores(list) {
    if (!Array.isArray(list)) return;
    const clean = list
      .filter((s) => s && typeof s.score === "number" && s.score > 0)
      .map((s) => ({
        name: String(s.name || "BONK").trim().toUpperCase().slice(0, 10) || "BONK",
        fighter: String(s.fighter || "FIGHTER").toUpperCase().slice(0, 14),
        mode: String(s.mode || "1P").toUpperCase().slice(0, 16),
        score: Math.round(Number(s.score) || 0)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    try {
      localStorage.setItem(SCORE_KEY, JSON.stringify(clean));
    } catch (_) {}
  }

  async function syncScoresFromCloud() {
    if (!LEADERBOARD_URL) return loadScores();
    try {
      const res = await fetch(`${LEADERBOARD_URL}?t=${Date.now()}`, { method: "GET" });
      if (!res.ok) return loadScores();
      const data = await res.json();
      if (Array.isArray(data)) {
        _cacheScores(data);
        updateTitleTicker();
        if (!$("scores-modal").classList.contains("hidden")) {
          renderHighScores(false);
        }
      }
    } catch (_) {}
    return loadScores();
  }

  function saveHighScore(playerName, fighterName, modeLabel, score) {
    const entry = {
      name: (playerName || "BONK").trim().toUpperCase().slice(0, 10) || "BONK",
      fighter: fighterName,
      mode: modeLabel,
      score: Math.round(Number(score) || 0)
    };
    saveLastInitials(entry.name);
    const scores = loadScores();
    scores.push(entry);
    _cacheScores(scores);
    updateTitleTicker();

    if (LEADERBOARD_URL) {
      fetch(LEADERBOARD_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(entry)
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (Array.isArray(data)) {
            _cacheScores(data);
            updateTitleTicker();
          }
        })
        .catch(() => {});
    }
  }

  function renderHighScores(refreshCloud = true) {
    const scores = loadScores().slice(0, 10);
    const tbody = $("scores-tbody");
    if (!scores.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:18px;">No scores yet — win a 1P Arcade or Story Mode run to claim #1!</td></tr>`;
    } else {
      tbody.innerHTML = scores
        .map(
          (s, i) =>
            `<tr><td>${i + 1}</td><td>${s.name}</td><td>${s.fighter}</td><td>${s.mode}</td><td>${s.score.toLocaleString()}</td></tr>`
        )
        .join("");
    }
    if (refreshCloud && LEADERBOARD_URL) {
      syncScoresFromCloud();
    }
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
    const scores = loadScores();
    const el = $("title-highscore-ticker");
    if (!el) return;
    const fighterCount = FG.DATA.FIGHTERS.length;
    const arenaCount = FG.DATA.STAGES.length;
    if (scores.length > 0) {
      const top = scores[0];
      el.textContent = `👑 #1 HIGH SCORE: ${top.score.toLocaleString()} — ${top.name} (${top.fighter}) · ${fighterCount} FIGHTERS · ${arenaCount} ARENAS`;
    } else {
      el.textContent = `HIGHLAND SHOWROOM EDITION · ${fighterCount} FIGHTERS · ${arenaCount} ARENAS · CLAIM #1 HIGH SCORE!`;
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

  function setDiffByIndex(idx) {
    diffIdx = (idx + DIFFS.length) % DIFFS.length;
    difficulty = DIFFS[diffIdx];
    const pill = $("inline-diff-pill");
    if (pill) pill.textContent = `◄ ${difficulty.toUpperCase()} ►`;
  }

  function setTitleMenuSelection(idx) {
    titleMenuIdx = (idx + titleMenuItems.length) % titleMenuItems.length;
    titleMenuItems.forEach((btn, i) => btn.classList.toggle("active", i === titleMenuIdx));
    const act = titleMenuItems[titleMenuIdx]?.dataset.action;
    if (MODES.includes(act)) {
      mode = act;
      modeIdx = MODES.indexOf(act);
    }
  }

  function executeTitleMenuAction(action) {
    if (action === "ONLINE") {
      $("online-modal").classList.remove("hidden");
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
    $("hud").classList.toggle("hidden", next !== "FIGHT");
    $("pause-modal").classList.add("hidden");
    engine.paused = false;

    if (next === "TITLE") {
      if (netplay && netplay.connected) netplay.disconnect();
      if ($("netplay-hud-badge")) $("netplay-hud-badge").classList.add("hidden");
    }
    if (next !== "FIGHT") {
      engine.phase = "MENU";
      assets.pauseAllVideos();
      $("post-match-bar").classList.add("hidden");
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
      mode === "STORY" ? "STORY LADDER" : p2Joined ? "PLAYER 2" : (mode === "PRACTICE" ? "TRAINING DUMMY" : "CPU OPPONENT");
    $("p2-join-prompt").classList.toggle("hidden", p2Joined || mode === "STORY");

    const p2SpriteWrap = $("p2-sprite-wrap");
    const storyTowerEl = $("story-tower-preview");

    if (mode === "STORY") {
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
        tile.innerHTML = `<img src="${portrait.src}" alt="${f.name}" />`;
      }

      if (idx === selectedP1) {
        const ring = document.createElement("div");
        ring.className = `cursor-ring p1 ${p1Locked ? "locked" : ""}`;
        ring.innerHTML = `<span class="cursor-label">1P</span>`;
        tile.appendChild(ring);
      }

      if (mode !== "STORY" && idx === selectedP2 && (p2Joined || p1Locked)) {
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
        if (mode === "STORY") {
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
            if (mode === "STORY") {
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
        } else if (mode === "STORY") {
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
    const st = activeStory.stages[storyStep];
    const oppIdx = FG.DATA.FIGHTERS.findIndex((f) => f.id === st.opponentId);
    const stgIdx = FG.DATA.STAGES.findIndex((s) => s.id === st.stageId);

    selectedP2 = oppIdx >= 0 ? oppIdx : 1;
    selectedStage = stgIdx >= 0 ? stgIdx : 0;
    difficulty = st.difficulty;
    startFight("1P", st.stageMood || null);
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

  function renderInitialsReels() {
    for (let i = 0; i < 3; i++) {
      $(`init-char-${i}`).textContent = ALPHABET[arcadeInitials[i]];
    }
    document.querySelectorAll(".initial-slot").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.slot) === activeInitialSlot);
    });
  }

  function stepInitialSlot(slot, dir) {
    if (arcadeInitialsSaved) return;
    arcadeInitials[slot] = (arcadeInitials[slot] + dir + 26) % 26;
    renderInitialsReels();
    sound.play("whoosh");
  }

  function saveArcadeInitials() {
    if (arcadeInitialsSaved) return;
    const tag = arcadeInitials.map((i) => ALPHABET[i]).join("");
    const hero = FG.DATA.FIGHTERS[selectedP1];
    const defeatedCount = storyPlayerWon && activeStory ? activeStory.stages.length : storyStep;
    const modeLabel = storyPlayerWon ? "STORY CLEAR" : `STAGE ${defeatedCount + 1}`;
    saveHighScore(tag, hero.name, modeLabel, storyTotalScore);
    arcadeInitialsSaved = true;
    $("btn-arcade-save-initials").disabled = true;
    $("btn-arcade-save-initials").textContent = `SAVED AS ${tag} ✓`;
    const scores = loadScores();
    const rank = scores.findIndex((s) => s.name === tag && s.score === storyTotalScore) + 1;
    $("arcade-rank-feedback").textContent = rank > 0 ? `🏆 RANK #${rank} ON THE HIGH SCORES!` : "SCORE RECORDED!";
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

    // Pre-fill 3-initial arcade entry from last saved initials (or AAA on first run)
    const lastLetters = loadLastInitials().replace(/[^A-Z]/g, "");
    arcadeInitials = [0, 1, 2].map((i) => {
      const idx = lastLetters[i] ? ALPHABET.indexOf(lastLetters[i]) : -1;
      return idx >= 0 ? idx : 0;
    });
    activeInitialSlot = 0;
    arcadeInitialsSaved = false;
    $("btn-arcade-save-initials").disabled = false;
    $("btn-arcade-save-initials").textContent = "SAVE INITIALS";
    $("arcade-rank-feedback").textContent = "";
    renderInitialsReels();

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
    if (mode === "STORY" && activeStory) {
      if (storyPlayerWon) {
        if (storyStep + 1 < activeStory.stages.length) {
          storyStep++;
          showScreen("STORY_CARD");
        } else {
          // Beat Story Mode -> Permanently unlock Secret Fighter BELLA on this device!
          // Celebrate with "NEW FIGHTER UNLOCKED!" right after they enter their High Score initials!
          pendingUnlockReveal = unlockFighter("bella");
          showScreen("ENDING");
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
    if (screen !== "FIGHT" || engine.phase === "MATCH_END") return;
    if (!$("controls-modal").classList.contains("hidden")) {
      $("controls-modal").classList.add("hidden");
      return;
    }
    engine.paused = !engine.paused;
    $("pause-modal").classList.toggle("hidden", !engine.paused);
    if (engine.paused) {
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
      if (mode === "STORY") startStoryFight();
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

  function startFight(overrideEngineMode, presetMood = null) {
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
    const engMode = overrideEngineMode || (mode === "STORY" ? "1P" : mode);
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
    $("vs-stage-name").textContent = stageMood ? `${stage.name} · ${stageMood.label}` : stage.name;
    const banter = FG.getIntroBanter ? FG.getIntroBanter(f1.id, f2.id) : null;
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
      engine.startMatch(f1, f2, stage, { mode: engMode, difficulty, stageMood });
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
        $("scores-modal").classList.add("hidden");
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
        if (activeInitialSlot < 2) {
          activeInitialSlot++;
          renderInitialsReels();
          sound.play("whoosh");
        } else {
          saveArcadeInitials();
        }
      } else {
        showScreen("TITLE");
      }
      return;
    }
    if (screen === "FIGHT" && engine.phase === "MATCH_END") {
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
        $("scores-modal").classList.add("hidden");
        sound.play("whoosh");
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
        if (activeInitialSlot < 2) {
          activeInitialSlot++;
          renderInitialsReels();
          sound.play("whoosh");
        } else {
          saveArcadeInitials();
        }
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
      if (engine.phase === "MATCH_END" && (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ")) {
        e.preventDefault();
        handlePostMatchPrimary();
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        togglePause();
        return;
      }
      if (engine.paused) {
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
        if (e.code === "Escape" || e.code === "Space" || e.code === "Enter") {
          $("scores-modal").classList.add("hidden");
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
      } else if ((e.code === "KeyA" || e.code === "ArrowLeft") && act === "1P") {
        setDiffByIndex(diffIdx - 1);
        sound.play("whoosh");
      } else if ((e.code === "KeyD" || e.code === "ArrowRight") && act === "1P") {
        setDiffByIndex(diffIdx + 1);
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
      if (!arcadeInitialsSaved && /^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.altKey) {
        const idx = ALPHABET.indexOf(e.key.toUpperCase());
        if (idx >= 0) {
          arcadeInitials[activeInitialSlot] = idx;
          if (activeInitialSlot < 2) activeInitialSlot++;
          renderInitialsReels();
          sound.play("whoosh");
        }
        return;
      }
      if (e.code === "ArrowUp") { e.preventDefault(); stepInitialSlot(activeInitialSlot, 1); }
      else if (e.code === "ArrowDown") { e.preventDefault(); stepInitialSlot(activeInitialSlot, -1); }
      else if (e.code === "ArrowLeft" || e.code === "Backspace") {
        e.preventDefault();
        activeInitialSlot = Math.max(0, activeInitialSlot - 1);
        renderInitialsReels();
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        activeInitialSlot = Math.min(2, activeInitialSlot + 1);
        renderInitialsReels();
      } else if (e.code === "Enter" || e.code === "NumpadEnter") {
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

  function pollGamepadsForMenus() {
    input.detectGamepadActivity();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let connectedCount = 0;

    for (let i = 0; i < 2; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      connectedCount++;

      const axX = pad.axes[0] || 0;
      const axY = pad.axes[1] || 0;
      const curr = {
        left: axX < -0.5 || !!pad.buttons[14]?.pressed,
        right: axX > 0.5 || !!pad.buttons[15]?.pressed,
        up: axY < -0.5 || !!pad.buttons[12]?.pressed,
        down: axY > 0.5 || !!pad.buttons[13]?.pressed,
        confirm: !!pad.buttons[0]?.pressed, // A / Cross
        back: !!pad.buttons[1]?.pressed,    // B / Circle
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
      if (allowMenu) {
        if (curr.left && !prev.left) {
          if (screen === "TITLE") {
            if (titleMenuItems[titleMenuIdx]?.dataset.action === "1P") {
              setDiffByIndex(diffIdx - 1);
              sound.play("whoosh");
            }
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, -1);
          else if (screen === "ARENA_SELECT") moveArenaCursor(-1, 0);
          else if (screen === "ARCADE_SUMMARY" && !arcadeInitialsSaved) {
            activeInitialSlot = Math.max(0, activeInitialSlot - 1);
            renderInitialsReels();
            sound.play("whoosh");
          }
        }
        if (curr.right && !prev.right) {
          if (screen === "TITLE") {
            if (titleMenuItems[titleMenuIdx]?.dataset.action === "1P") {
              setDiffByIndex(diffIdx + 1);
              sound.play("whoosh");
            }
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, 1);
          else if (screen === "ARENA_SELECT") moveArenaCursor(1, 0);
          else if (screen === "ARCADE_SUMMARY" && !arcadeInitialsSaved) {
            activeInitialSlot = Math.min(2, activeInitialSlot + 1);
            renderInitialsReels();
            sound.play("whoosh");
          }
        }
        if (curr.up && !prev.up) {
          if (screen === "TITLE") {
            setTitleMenuSelection(titleMenuIdx - 1);
            sound.play("whoosh");
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, -4);
          else if (screen === "ARENA_SELECT") moveArenaCursor(0, -1);
          else if (screen === "ARCADE_SUMMARY") stepInitialSlot(activeInitialSlot, 1);
        }
        if (curr.down && !prev.down) {
          if (screen === "TITLE") {
            setTitleMenuSelection(titleMenuIdx + 1);
            sound.play("whoosh");
          } else if (screen === "FIGHTER_SELECT") moveFighterCursor(pNum, 4);
          else if (screen === "ARENA_SELECT") moveArenaCursor(0, 1);
          else if (screen === "ARCADE_SUMMARY") stepInitialSlot(activeInitialSlot, -1);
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

  // Click Bindings (Vertical Arcade Title Menu)
  titleMenuItems.forEach((btn, idx) => {
    btn.onmouseenter = () => setTitleMenuSelection(idx);
    btn.onclick = (e) => {
      if (e.target && e.target.id === "inline-diff-pill") {
        e.stopPropagation();
        setDiffByIndex(diffIdx + 1);
        sound.play("whoosh");
        return;
      }
      setTitleMenuSelection(idx);
      executeTitleMenuAction(btn.dataset.action);
    };
  });

  const closeScoresModal = () => {
    $("scores-modal").classList.add("hidden");
    sound.play("whoosh");
  };
  $("btn-close-scores").onclick = closeScoresModal;
  if ($("btn-close-scores-x")) $("btn-close-scores-x").onclick = closeScoresModal;
  $("scores-modal").addEventListener("click", (e) => {
    if (e.target === $("scores-modal")) closeScoresModal();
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
    const total = mode === "STORY" ? storyTotalScore : engine.matchStats[0].score;
    const label = mode === "STORY" ? "STORY" : `1P (${difficulty.toUpperCase()})`;
    saveHighScore($("score-name-input").value, f1.name, label, total);
    lastSavedMatchScore = true;
    $("btn-save-score").textContent = "SAVED ✓";
    $("btn-save-score").disabled = true;
    sound.play("cashRegister");
  };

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
  document.querySelectorAll(".reel-arrow").forEach((btn) => {
    btn.onclick = () => {
      activeInitialSlot = Number(btn.dataset.slot);
      stepInitialSlot(activeInitialSlot, Number(btn.dataset.dir));
    };
  });
  document.querySelectorAll(".initial-slot").forEach((slotEl) => {
    slotEl.onclick = () => {
      activeInitialSlot = Number(slotEl.dataset.slot);
      renderInitialsReels();
    };
  });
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
  const closeOnlineModal = () => {
    $("online-modal").classList.add("hidden");
    if (!netplay.connected) netplay.disconnect();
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
        const code = await netplay.createRoom(pass);
        $("online-room-code").textContent = code;
        $("online-host-box").classList.remove("hidden");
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
        await netplay.joinRoom($("online-code-input").value, pass);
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
      if (mode === "ONLINE" && screen === "FIGHT" && netplay.inMatch) {
        netplay.stepMatch(engine, input);
        if (netplay.frame % 15 === 0) {
          const badge = $("netplay-hud-badge");
          if (badge) {
            badge.textContent = netplay.getHudText();
            badge.classList.remove("hidden");
          }
        }
      } else {
        engine.step(input);
      }
      if (bannerTimer > 0) {
        bannerTimer--;
        if (bannerTimer === 0) {
          $("announcer-banner").classList.add("hidden");
        }
      }
      renderer.stepEffects(engine.stage);
      if (screen === "TITLE") {
        stepTitleEmbers();
      }
      acc -= STEP;
    }

    if (screen === "TITLE") {
      renderTitleEmbersAndPulse();
    }
    syncTouchControls();
    renderer.render(engine);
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
  const titleFsBtn = document.querySelector('#title-arcade-menu [data-action="FULLSCREEN"]');
  const pauseFsBtn = document.querySelector('#pause-modal [data-action="fullscreen"]');
  if (ENV.isStandalone) {
    if (titleFsBtn) titleFsBtn.classList.add("hidden");
    if (pauseFsBtn) pauseFsBtn.classList.add("hidden");
    if ($("btn-fullscreen-hud")) $("btn-fullscreen-hud").classList.add("hidden");
  } else if (ENV.isIOS && titleFsBtn) {
    titleFsBtn.innerHTML = '<span class="menu-arrow">▶</span> 📲 ADD TO HOME SCREEN';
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
    const show =
      isTouchDevice &&
      screen === "FIGHT" &&
      !engine.paused &&
      (engine.phase === "FIGHT" || engine.phase === "FINISH_HIM" || engine.phase === "INTRO");
    const wasHidden = touchOverlay.classList.contains("hidden");
    touchOverlay.classList.toggle("hidden", !show);
    if (!show && !wasHidden) {
      resetDpad();
      input.clearVirtual();
    }
    const mySlot = mode === "ONLINE" && netplay ? netplay.localSlot : 0;
    if (show && touchSpecialBtn && engine.fighters && engine.fighters[mySlot]) {
      const myFighter = engine.fighters[mySlot];
      const lbl = touchSpecialBtn.querySelector(".ts-label");
      const sub = touchSpecialBtn.querySelector(".ts-sub");
      touchSpecialBtn.classList.remove("ready-special", "ready-ultimate", "ready-fatality");
      if (engine.phase === "FINISH_HIM" && engine.finishWinnerSlot === mySlot) {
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
  window.addEventListener("pagehide", enterBackgroundSleep);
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
  const urlRoom = new URLSearchParams(window.location.search).get("room");
  if (urlRoom && $("online-modal")) {
    $("online-code-input").value = urlRoom.toUpperCase();
    $("online-modal").classList.remove("hidden");
    netplay.joinRoom(urlRoom).catch(() => {});
  }
  startLoop();
})(window.FightGame);
