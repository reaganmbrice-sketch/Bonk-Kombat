// Jackbox-Style Party Mode Host Manager (TV Host + N Phone Controllers & Crowd)
// Authoritative TV runs the full 60Hz engine locally; phones send compact 14-bit input masks over PeerJS.
window.FightGame = window.FightGame || {};

(function (FG) {
  const PEERJS_CDN = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const ROOM_PREFIX = "bonk-party-";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" }
  ];

  const BIT_ACTIONS = [
    "left", "right", "up", "down", "block",
    "punch", "kick", "lowPunch", "lowKick",
    "special", "throwBtn", "interact", "dashBtn", "taunt"
  ];

  function loadPeerJS() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (FG._peerJsPromise) return FG._peerJsPromise;
    FG._peerJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PEERJS_CDN;
      s.async = true;
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error("PeerJS failed")));
      s.onerror = () => reject(new Error("Could not load PeerJS"));
      document.head.appendChild(s);
    });
    return FG._peerJsPromise;
  }

  function genCode() {
    let out = "";
    for (let i = 0; i < 4; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return out;
  }

  function unpackInput(currMask, prevMask) {
    const held = {};
    const pressed = {};
    for (let i = 0; i < BIT_ACTIONS.length; i++) {
      const bit = 1 << i;
      const c = (currMask & bit) !== 0;
      const p = (prevMask & bit) !== 0;
      const a = BIT_ACTIONS[i];
      held[a] = c;
      pressed[a] = c && !p;
    }
    return { held, pressed };
  }

  class PartyHost {
    constructor(callbacks = {}) {
      this.callbacks = callbacks; // onState, onStartMatch, onReaction, onSoundboard, onError
      this.peer = null;
      this.active = false;
      this.roomCode = "";
      this.format = "winner_stays_on"; // "winner_stays_on" | "knockout"
      this.phase = "lobby"; // "lobby" | "countdown" | "fight" | "post"
      this.players = new Map(); // peerId -> player obj
      this.slots = [null, null]; // [p1PeerId, p2PeerId]
      this.queue = []; // waiting peerIds
      this.vipPeerId = null;
      this.countdownSec = 0;
      this._countdownTimer = null;
      this._hudTickCounter = 0;

      // Prediction Poll state
      this.pollOpen = false;
      this.pollVotes = new Map(); // peerId -> "p1" | "p2"
      this._pollTimer = null;

      // Knockout bracket state
      this.bracket = null; // { round, matches: [{ p1, p2, winner }], currentIdx, champion }
      this.streakPeerId = null;
      this.streakCount = 0;
    }

    async openRoom() {
      this.closeRoom();
      const Peer = await loadPeerJS();
      this.roomCode = genCode();
      this.active = true;
      this.phase = "lobby";
      this.slots = [null, null];
      this.queue = [];
      this.players.clear();
      this.vipPeerId = null;
      this.bracket = null;
      this.streakPeerId = null;
      this.streakCount = 0;

      return new Promise((resolve, reject) => {
        const peer = new Peer(ROOM_PREFIX + this.roomCode, {
          config: { iceServers: ICE_SERVERS },
          debug: 0
        });
        this.peer = peer;
        let opened = false;
        const failTimer = setTimeout(() => {
          if (!opened) reject(new Error("Timed out creating Party room"));
        }, 12000);

        peer.on("open", () => {
          opened = true;
          clearTimeout(failTimer);
          this._emitState();
          resolve(this.roomCode);
        });
        peer.on("disconnected", () => {
          if (this.peer === peer && !peer.destroyed) {
            try { peer.reconnect(); } catch (_) {}
          }
        });
        peer.on("connection", (conn) => this._handleIncoming(conn));
        peer.on("error", (err) => {
          if (!opened) {
            clearTimeout(failTimer);
            reject(err);
          } else if (this.callbacks.onError) {
            this.callbacks.onError(String(err.message || err.type || "Party error"));
          }
        });
      });
    }

    closeRoom() {
      this._clearTimers();
      this.active = false;
      for (const p of this.players.values()) {
        try { if (p.conn && p.conn.open) p.conn.close(); } catch (_) {}
      }
      this.players.clear();
      this.slots = [null, null];
      this.queue = [];
      this.vipPeerId = null;
      this.phase = "lobby";
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
    }

    _clearTimers() {
      if (this._countdownTimer) { clearInterval(this._countdownTimer); this._countdownTimer = null; }
      if (this._pollTimer) { clearTimeout(this._pollTimer); this._pollTimer = null; }
    }

    _handleIncoming(conn) {
      const peerId = conn.peer;
      conn.on("open", () => {
        // Wait for "join" message to register name, or create placeholder
        this._sendTo(conn, { type: "hello", code: this.roomCode });
      });
      conn.on("data", (msg) => {
        if (!msg || typeof msg !== "object") return;
        this._onMessage(peerId, conn, msg);
      });
      conn.on("close", () => this._removePlayer(peerId));
      conn.on("error", () => this._removePlayer(peerId));
    }

    _sendTo(conn, payload) {
      if (conn && conn.open) {
        try { conn.send(payload); } catch (_) {}
      }
    }

    _broadcast(payload) {
      for (const p of this.players.values()) {
        this._sendTo(p.conn, payload);
      }
    }

    _cleanName(raw) {
      return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9 _-]/g, "").slice(0, 12) || "PLAYER";
    }

    _onMessage(peerId, conn, msg) {
      const now = performance.now();
      if (msg.type === "join") {
        const existing = this.players.get(peerId);
        const name = this._cleanName(msg.name);
        if (existing) {
          existing.name = name;
          existing.conn = conn;
          existing.connected = true;
        } else {
          const defaultFighter = (FG.DATA.FIGHTERS && FG.DATA.FIGHTERS[this.players.size % FG.DATA.FIGHTERS.length]?.id) || "chris";
          const player = {
            peerId,
            name,
            fighterId: defaultFighter,
            ready: false,
            connected: true,
            pintPoints: 0,
            wins: 0,
            lastInputMask: 0,
            prevInputMask: 0,
            lastReactAt: 0,
            lastHornAt: 0,
            conn
          };
          this.players.set(peerId, player);
          if (!this.vipPeerId) this.vipPeerId = peerId;
          // Assign to open active slot or back of Challenger Queue
          if (!this.slots[0]) {
            this.slots[0] = peerId;
            this._notifyRole(player, "p1");
          } else if (!this.slots[1]) {
            this.slots[1] = peerId;
            this._notifyRole(player, "p2");
          } else {
            this.queue.push(peerId);
            this._notifyRole(player, "crowd");
          }
        }
        this._emitState();
        return;
      }

      const p = this.players.get(peerId);
      if (!p) return;

      if (msg.type === "input") {
        // Compact 14-bit input mask from active P1/P2 phone
        p.lastInputMask = Number(msg.mask) | 0;
        return;
      }

      if (msg.type === "pick" && msg.fighter) {
        const valid = (FG.DATA.FIGHTERS || []).find((f) => f.id === msg.fighter);
        if (valid) {
          p.fighterId = valid.id;
          this._emitState();
        }
        return;
      }

      if (msg.type === "ready") {
        p.ready = !!msg.ready;
        this._emitState();
        this._checkAutoCountdown();
        return;
      }

      if (msg.type === "reaction") {
        if (now - p.lastReactAt < 1400) return;
        p.lastReactAt = now;
        const allowed = ["hype", "bonk", "boo", "cake"];
        const kind = allowed.includes(msg.kind) ? msg.kind : "hype";
        if (this.callbacks.onReaction) this.callbacks.onReaction({ kind, name: p.name });
        return;
      }

      if (msg.type === "soundboard") {
        if (now - p.lastHornAt < 4000) return;
        p.lastHornAt = now;
        if (this.callbacks.onSoundboard) this.callbacks.onSoundboard({ kind: msg.kind || "bell", name: p.name });
        return;
      }

      if (msg.type === "poll_vote" && this.pollOpen) {
        if (peerId === this.slots[0] || peerId === this.slots[1]) return; // Spectators vote!
        if (msg.pick === "p1" || msg.pick === "p2") {
          this.pollVotes.set(peerId, msg.pick);
          this._emitState();
        }
        return;
      }

      if (msg.type === "vip_cmd" && peerId === this.vipPeerId) {
        this.handleVipCommand(msg.cmd);
      }
    }

    handleVipCommand(cmd) {
      if (cmd === "toggle_format") {
        this.format = this.format === "winner_stays_on" ? "knockout" : "winner_stays_on";
        this.bracket = null;
        this._emitState();
      } else if (cmd === "skip_afk") {
        this.skipAfkActivePlayer();
      } else if (cmd === "start" || cmd === "next") {
        if (this.phase === "lobby") {
          if (this.slots[0] && this.slots[1]) {
            this._startCountdown();
          }
        } else if (this.phase === "post") {
          this.advanceToNextMatch();
        }
      }
    }

    skipAfkActivePlayer() {
      if (this.phase !== "lobby" && this.phase !== "countdown") return;
      this._cancelCountdown();
      const p1 = this.slots[0] ? this.players.get(this.slots[0]) : null;
      const p2 = this.slots[1] ? this.players.get(this.slots[1]) : null;
      // Rotate whichever active player is NOT ready (prefer P2 if neither ready)
      const slotIdx = (p2 && !p2.ready) ? 1 : (p1 && !p1.ready) ? 0 : 1;
      const skippedId = this.slots[slotIdx];
      if (!skippedId || !this.queue.length) return;
      const nextId = this.queue.shift();
      this.slots[slotIdx] = nextId;
      this.queue.push(skippedId);
      const sk = this.players.get(skippedId);
      const nx = this.players.get(nextId);
      if (sk) { sk.ready = false; this._notifyRole(sk, "crowd"); }
      if (nx) { nx.ready = false; this._notifyRole(nx, slotIdx === 0 ? "p1" : "p2"); }
      this._emitState();
    }

    _removePlayer(peerId) {
      if (!this.players.has(peerId)) return;
      this.players.delete(peerId);
      this.queue = this.queue.filter((id) => id !== peerId);

      // Reassign VIP if needed
      if (this.vipPeerId === peerId) {
        const first = this.players.keys().next().value || null;
        this.vipPeerId = first;
      }

      // Refill empty active slot from queue if in lobby
      for (let s = 0; s < 2; s++) {
        if (this.slots[s] === peerId) {
          this.slots[s] = null;
          if (this.phase === "lobby" || this.phase === "countdown") {
            this._cancelCountdown();
            if (this.queue.length) {
              const nextId = this.queue.shift();
              this.slots[s] = nextId;
              const np = this.players.get(nextId);
              if (np) { np.ready = false; this._notifyRole(np, s === 0 ? "p1" : "p2"); }
            }
          }
        }
      }
      this._emitState();
    }

    _notifyRole(player, role) {
      const p1 = this.slots[0] ? this.players.get(this.slots[0]) : null;
      const p2 = this.slots[1] ? this.players.get(this.slots[1]) : null;
      this._sendTo(player.conn, {
        type: "role_change",
        role,
        matchup: `${p1 ? p1.name : "P1"} vs ${p2 ? p2.name : "P2"}`
      });
    }

    _checkAutoCountdown() {
      if (this.phase !== "lobby") return;
      const p1 = this.slots[0] ? this.players.get(this.slots[0]) : null;
      const p2 = this.slots[1] ? this.players.get(this.slots[1]) : null;
      if (p1 && p2 && p1.ready && p2.ready) {
        this._startCountdown();
      }
    }

    _cancelCountdown() {
      if (this._countdownTimer) { clearInterval(this._countdownTimer); this._countdownTimer = null; }
      this.countdownSec = 0;
      if (this.phase === "countdown") this.phase = "lobby";
    }

    _startCountdown() {
      if (this.phase === "countdown" || this.phase === "fight") return;
      const p1 = this.slots[0] ? this.players.get(this.slots[0]) : null;
      const p2 = this.slots[1] ? this.players.get(this.slots[1]) : null;
      if (!p1 || !p2) return;

      // Build Knockout bracket on first start if format === "knockout" and no active bracket
      if (this.format === "knockout" && !this.bracket) {
        const allIds = [this.slots[0], this.slots[1], ...this.queue].filter(Boolean);
        const matches = [];
        for (let i = 0; i < allIds.length; i += 2) {
          if (allIds[i + 1]) matches.push({ p1: allIds[i], p2: allIds[i + 1], winner: null });
          else matches.push({ p1: allIds[i], p2: null, winner: allIds[i] }); // bye
        }
        this.bracket = { round: 1, matches, currentIdx: 0, champion: null };
      }

      this.phase = "countdown";
      this.countdownSec = 3;
      // Open 5-second Pre-Fight Prediction Poll for spectators!
      this.pollVotes.clear();
      this.pollOpen = true;
      this._broadcast({ type: "poll_open", p1Name: p1.name, p2Name: p2.name, durationMs: 5000 });
      if (this._pollTimer) clearTimeout(this._pollTimer);
      this._pollTimer = setTimeout(() => {
        this.pollOpen = false;
        this._emitState();
      }, 5000);

      this._emitState();
      this._countdownTimer = setInterval(() => {
        this.countdownSec--;
        if (this.countdownSec <= 0) {
          clearInterval(this._countdownTimer);
          this._countdownTimer = null;
          this.phase = "fight";
          p1.lastInputMask = 0; p1.prevInputMask = 0;
          p2.lastInputMask = 0; p2.prevInputMask = 0;
          this._emitState();
          if (this.callbacks.onStartMatch) {
            this.callbacks.onStartMatch({ p1, p2 });
          }
        } else {
          this._emitState();
        }
      }, 1000);
    }

    // Called by view/main.js when a Party match finishes on the TV!
    recordMatchResult(winnerSlot) {
      if (!this.active) return;
      this.phase = "post";
      this.pollOpen = false;
      const winKey = winnerSlot === 0 ? "p1" : "p2";
      const winId = this.slots[winnerSlot];
      const loseId = this.slots[1 - winnerSlot];
      const winner = winId ? this.players.get(winId) : null;
      if (winner) winner.wins++;

      // Award Pint Points (+100) to spectators who called it!
      for (const [voterId, pick] of this.pollVotes.entries()) {
        if (pick === winKey) {
          const vp = this.players.get(voterId);
          if (vp) vp.pintPoints += 100;
        }
      }
      this.pollVotes.clear();

      if (this.format === "winner_stays_on") {
        if (this.streakPeerId === winId) this.streakCount++;
        else { this.streakPeerId = winId; this.streakCount = 1; }
      } else if (this.bracket) {
        const cur = this.bracket.matches[this.bracket.currentIdx];
        if (cur) cur.winner = winId;
      }
      this._lastWinnerSlot = winnerSlot;
      this._emitState();
    }

    advanceToNextMatch() {
      const winnerSlot = this._lastWinnerSlot === 1 ? 1 : 0;
      const winId = this.slots[winnerSlot];
      const loseId = this.slots[1 - winnerSlot];

      if (this.format === "winner_stays_on") {
        // Winner stays in P1, loser rotates to back of queue, next challenger steps into P2!
        if (this.queue.length > 0) {
          const nextChallenger = this.queue.shift();
          if (loseId && this.players.has(loseId)) {
            this.queue.push(loseId);
            const lp = this.players.get(loseId);
            lp.ready = false;
            this._notifyRole(lp, "crowd");
          }
          this.slots = [winId, nextChallenger];
          const wp = winId ? this.players.get(winId) : null;
          const np = nextChallenger ? this.players.get(nextChallenger) : null;
          if (wp) { wp.ready = false; this._notifyRole(wp, "p1"); }
          if (np) { np.ready = false; this._notifyRole(np, "p2"); }
        } else {
          // Only 2 players connected: rematch ready!
          for (const id of this.slots) {
            const pl = id ? this.players.get(id) : null;
            if (pl) pl.ready = false;
          }
        }
      } else if (this.bracket) {
        // Knockout Bracket progression
        let nextIdx = this.bracket.currentIdx + 1;
        while (nextIdx < this.bracket.matches.length && this.bracket.matches[nextIdx].winner) {
          nextIdx++;
        }
        if (nextIdx < this.bracket.matches.length) {
          this.bracket.currentIdx = nextIdx;
          const m = this.bracket.matches[nextIdx];
          this.slots = [m.p1, m.p2];
        } else {
          // Build next round from winners!
          const winners = this.bracket.matches.map((m) => m.winner).filter((id) => id && this.players.has(id));
          if (winners.length <= 1) {
            this.bracket.champion = winners[0] || winId;
            // Reset bracket for a fresh tournament on next start
            this.bracket = null;
          } else {
            const nextMatches = [];
            for (let i = 0; i < winners.length; i += 2) {
              if (winners[i + 1]) nextMatches.push({ p1: winners[i], p2: winners[i + 1], winner: null });
              else nextMatches.push({ p1: winners[i], p2: null, winner: winners[i] });
            }
            this.bracket = { round: this.bracket.round + 1, matches: nextMatches, currentIdx: 0, champion: null };
            this.slots = [nextMatches[0].p1, nextMatches[0].p2];
          }
        }
        for (const p of this.players.values()) {
          p.ready = false;
          const r = p.peerId === this.slots[0] ? "p1" : p.peerId === this.slots[1] ? "p2" : "crowd";
          this._notifyRole(p, r);
        }
      }

      this.phase = "lobby";
      this._emitState();
    }

    // 60Hz InputManager-compatible sample(slot) for FightEngine.step()!
    sample(slot, fallbackInput = null) {
      const peerId = this.slots[slot];
      const p = peerId ? this.players.get(peerId) : null;
      if (!p) {
        return fallbackInput ? fallbackInput.sample(slot) : unpackInput(0, 0);
      }
      const out = unpackInput(p.lastInputMask, p.prevInputMask);
      p.prevInputMask = p.lastInputMask;
      return out;
    }

    // Called every 60Hz frame during fight; broadcasts throttled ~4Hz HUD update to Crowd phones!
    tickHud(engine) {
      if (!this.active || this.phase !== "fight" || !engine || engine.fighters.length < 2) return;
      this._hudTickCounter++;
      if (this._hudTickCounter % 15 !== 0) return;
      const [f1, f2] = engine.fighters;
      this._broadcast({
        type: "hud_tick",
        p1Name: f1.def.name,
        p2Name: f2.def.name,
        p1Hp: Math.max(0, Math.round((f1.health / f1.maxHealth) * 100)),
        p2Hp: Math.max(0, Math.round((f2.health / f2.maxHealth) * 100)),
        timer: engine.roundTime,
        rounds: [engine.wins[0], engine.wins[1]]
      });
    }

    getLobbySnapshot() {
      const serialize = (id) => {
        const p = id ? this.players.get(id) : null;
        if (!p) return null;
        return {
          peerId: p.peerId,
          name: p.name,
          fighterId: p.fighterId,
          ready: p.ready,
          pintPoints: p.pintPoints,
          wins: p.wins,
          isVip: p.peerId === this.vipPeerId
        };
      };
      const pintBoard = Array.from(this.players.values())
        .map((p) => ({ name: p.name, pintPoints: p.pintPoints, wins: p.wins }))
        .sort((a, b) => (b.pintPoints - a.pintPoints) || (b.wins - a.wins))
        .slice(0, 5);
      return {
        type: "lobby_state",
        code: this.roomCode,
        format: this.format,
        phase: this.phase,
        countdownSec: this.countdownSec,
        vipPeerId: this.vipPeerId,
        p1: serialize(this.slots[0]),
        p2: serialize(this.slots[1]),
        queue: this.queue.map(serialize).filter(Boolean),
        pintBoard,
        streakCount: this.streakCount,
        pollOpen: this.pollOpen,
        pollCount: this.pollVotes.size,
        bracket: this.bracket
      };
    }

    _emitState() {
      const snap = this.getLobbySnapshot();
      this._broadcast(snap);
      if (this.callbacks.onState) this.callbacks.onState(snap);
    }
  }

  FG.PartyHost = PartyHost;
  FG.PARTY_BIT_ACTIONS = BIT_ACTIONS;
})(window.FightGame);
