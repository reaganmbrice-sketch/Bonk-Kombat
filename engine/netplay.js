// WebRTC P2P Transport (PeerJS) + True GGPO-Style Rollback Netcode for Bonk Kombat
// Zero server required: two phones/PCs connect directly via 4-character Room Code or WhatsApp invite link!
window.FightGame = window.FightGame || {};

(function (FG) {
  const PEERJS_CDN = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const ROOM_PREFIX = "bonkkombat-p2p-";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free (no 0/O/1/I)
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

  function packHeld(held) {
    let mask = 0;
    if (!held) return 0;
    for (let i = 0; i < BIT_ACTIONS.length; i++) {
      if (held[BIT_ACTIONS[i]]) mask |= 1 << i;
    }
    return mask;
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

  function generateRoomCode() {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return code;
  }

  let peerJsPromise = null;
  function loadPeerJs() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (peerJsPromise) return peerJsPromise;
    peerJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PEERJS_CDN;
      s.async = true;
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error("PeerJS failed to initialize")));
      s.onerror = () => reject(new Error("Could not load PeerJS (check internet connection)"));
      document.head.appendChild(s);
    });
    return peerJsPromise;
  }

  class NetplayManager {
    constructor(callbacks = {}) {
      this.callbacks = callbacks; // { onStatus, onConnected, onDisconnected, onLobbyMsg, onStartMatch, onRematch }
      this.peer = null;
      this.conn = null;       // Reliable channel: auth, lobby, start, vs_ready, rematch, ping
      this.inputConn = null;  // Fast unordered UDP channel (reliable: false): 60Hz rollback inputs (zero head-of-line blocking!)
      this.role = null; // "host" (P1, slot 0) or "guest" (P2, slot 1)
      this.roomCode = "";
      this.password = "";
      this.localPlayerName = "";
      this.p1PlayerName = "PLAYER 1";
      this.p2PlayerName = "PLAYER 2";
      this.connected = false;
      this.inMatch = false;

      // Rollback state
      this.inputDelay = 2; // 2 frames (~33ms) absorbs Wi-Fi/4G jitter cleanly
      this.maxRollback = 16; // Up to ~266ms rollback window
      this.frame = 0;
      this.localInputs = new Map();
      this.remoteInputs = new Map();
      this.predictedRemote = new Map();
      this.snapshots = new Map();
      this.remoteConfirmedFrame = -1;
      this.lastRemoteSimFrame = 0;
      this.rollbackTargetFrame = null;
      this.rollbackCount = 0;
      this.paceSkipTick = 0;
      this.rttMs = 0;
      this.localVsReady = false;
      this.remoteVsReady = false;
      this._onBothVsReady = null;
      this._pingInterval = null;
      this._openTimeout = null;
      this._authRetryInterval = null;
      this._joinRetryTimer = null;

      // Mobile Safari/Chrome suspend WebSockets while you switch to WhatsApp to share the link:
      // automatically reconnect PeerJS signaling the moment you return to the game tab!
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && this.peer && !this.peer.destroyed && this.peer.disconnected) {
          try { this.peer.reconnect(); } catch (_) {}
        }
      });
    }

    get localSlot() {
      return this.role === "guest" ? 1 : 0;
    }

    get remoteSlot() {
      return this.role === "guest" ? 0 : 1;
    }

    _emitStatus(text, isError = false) {
      if (this.callbacks.onStatus) this.callbacks.onStatus(text, isError);
    }

    _cleanName(val, fallback) {
      const s = String(val || "").trim().toUpperCase().replace(/\s+/g, " ").slice(0, 12);
      return s || fallback;
    }

    async createRoom(password = "", playerName = "") {
      this.disconnect();
      this._emitStatus("Loading P2P engine...");
      const PeerCtor = await loadPeerJs();

      this.role = "host";
      this.password = String(password || "").trim();
      this.localPlayerName = this._cleanName(playerName, "HOST");
      this.p1PlayerName = this.localPlayerName;
      this.p2PlayerName = "PLAYER 2";
      this.roomCode = generateRoomCode();
      const peerId = ROOM_PREFIX + this.roomCode.toLowerCase();

      return new Promise((resolve, reject) => {
        this._emitStatus(`Opening room ${this.roomCode}...`);
        const peer = new PeerCtor(peerId, {
          debug: 0,
          config: { iceServers: ICE_SERVERS }
        });
        this.peer = peer;

        peer.on("open", () => {
          const lockNote = this.password ? " (🔒 Password Protected)" : "";
          this._emitStatus(`Room ${this.roomCode}${lockNote} ready — waiting for rival...`);
          resolve(this.roomCode);
        });
        peer.on("disconnected", () => {
          if (!peer.destroyed) {
            try { peer.reconnect(); } catch (_) {}
          }
        });
        peer.on("connection", (conn) => {
          if (conn.metadata && conn.metadata.channel === "fast") {
            this._attachInputConn(conn);
            return;
          }
          if (this.conn && this.conn.open) {
            conn.close();
            return;
          }
          this._attachConn(conn);
        });
        peer.on("error", (err) => {
          const msg = err?.type === "unavailable-id"
            ? "Room code busy — try creating again."
            : `Connection error: ${err?.message || err?.type || "network"}`;
          this._emitStatus(msg, true);
          reject(err);
        });
      });
    }

    async joinRoom(rawCode, password = "", playerName = "") {
      const clean = String(rawCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (clean.length < 4) {
        this._emitStatus("Enter a valid 4-character Room Code.", true);
        throw new Error("Invalid code");
      }
      this.disconnect();
      this._emitStatus("Loading P2P engine...");
      const PeerCtor = await loadPeerJs();

      this.role = "guest";
      this.password = String(password || "").trim();
      this.localPlayerName = this._cleanName(playerName, "PLAYER 2");
      this.p1PlayerName = "HOST";
      this.p2PlayerName = this.localPlayerName;
      this.roomCode = clean;
      const targetId = ROOM_PREFIX + clean.toLowerCase();

      return new Promise((resolve, reject) => {
        this._emitStatus(`Connecting to room ${clean}...`);
        const peer = new PeerCtor(undefined, {
          debug: 0,
          config: { iceServers: ICE_SERVERS }
        });
        this.peer = peer;

        let unavailableRetries = 0;
        const maxUnavailableRetries = 4;
        const dialHost = () => {
          if (this.peer !== peer || peer.destroyed) return;
          this._emitStatus(
            unavailableRetries > 0
              ? `Waiting for host room ${clean}... (${unavailableRetries}/${maxUnavailableRetries})`
              : `Connected to server — dialing Room ${clean}...`
          );
          const conn = peer.connect(targetId, {
            reliable: true,
            serialization: "json",
            metadata: { channel: "reliable" }
          });
          this._attachConn(conn, resolve, reject);
        };

        peer.on("open", dialHost);
        peer.on("disconnected", () => {
          if (!peer.destroyed) {
            try { peer.reconnect(); } catch (_) {}
          }
        });
        peer.on("error", (err) => {
          if (err?.type === "peer-unavailable" && unavailableRetries < maxUnavailableRetries && !this.connected) {
            unavailableRetries++;
            this._emitStatus(`Waiting for host room ${clean}... (${unavailableRetries}/${maxUnavailableRetries})`);
            if (this._joinRetryTimer) clearTimeout(this._joinRetryTimer);
            this._joinRetryTimer = setTimeout(dialHost, 2000);
            return;
          }
          const msg = err?.type === "peer-unavailable"
            ? `Room "${clean}" not found — check the code or ask Host to keep the tab open.`
            : `Connection error: ${err?.message || err?.type || "network"}`;
          this._emitStatus(msg, true);
          reject(err);
        });
      });
    }

    _attachConn(conn, onOpenResolve, onOpenReject) {
      this.conn = conn;
      let opened = false;
      const clearTimers = () => {
        if (this._openTimeout) { clearTimeout(this._openTimeout); this._openTimeout = null; }
        if (this._authRetryInterval) { clearInterval(this._authRetryInterval); this._authRetryInterval = null; }
      };
      clearTimers();

      this._openTimeout = setTimeout(() => {
        if (!this.connected && this.conn === conn) {
          clearTimers();
          const iceState = conn.peerConnection ? conn.peerConnection.iceConnectionState : "unknown";
          this._emitStatus(`Timed out reaching host (ICE: ${iceState}) — if either player is using a VPN or strict Wi-Fi, turn off VPN and retry.`, true);
          if (onOpenReject) onOpenReject(new Error("Timeout"));
        }
      }, 15000);

      const startGuestAuth = () => {
        if (this.role !== "guest" || this.connected) return;
        this._emitStatus("Channel open — handshaking with host...");
        const sendAuth = () => {
          if (this.connected || this.conn !== conn) {
            if (this._authRetryInterval) { clearInterval(this._authRetryInterval); this._authRetryInterval = null; }
            return;
          }
          this.send({ t: "auth", pass: this.password || "", name: this.localPlayerName || "PLAYER 2" });
        };
        sendAuth();
        if (!this._authRetryInterval) {
          this._authRetryInterval = setInterval(sendAuth, 500);
        }
      };

      const onOpen = () => {
        opened = true;
        if (this.role === "guest") {
          startGuestAuth();
        } else {
          this._emitStatus("Rival connecting — handshaking...");
          this.send({ t: "host_ready" });
        }
      };

      conn.on("open", onOpen);
      if (conn.open) onOpen();

      conn.on("iceStateChanged", (state) => {
        if (!this.connected && this.conn === conn) {
          this._emitStatus(`Linking P2P (${state})...`);
        }
      });

      conn.on("data", (msg) => this._handleMessage(msg, onOpenResolve, onOpenReject));

      const onDrop = (err) => {
        if (this.conn !== conn) return; // Never let a stale closed connection kill a newer active room!
        clearTimers();
        const wasConnected = this.connected;
        this.connected = false;
        this.inMatch = false;
        this._stopPingLoop();
        if (!wasConnected && err) {
          this._emitStatus(`P2P error: ${err.message || err.type || err}`, true);
        }
        if (wasConnected && this.callbacks.onDisconnected) {
          this.callbacks.onDisconnected();
        }
      };
      conn.on("close", () => onDrop(null));
      conn.on("error", (err) => onDrop(err));
    }

    _attachInputConn(fastConn) {
      this.inputConn = fastConn;
      fastConn.on("data", (msg) => this._handleMessage(msg));
      const clearFast = () => {
        if (this.inputConn === fastConn) this.inputConn = null;
      };
      fastConn.on("close", clearFast);
      fastConn.on("error", clearFast);
    }

    sendFast(obj) {
      // Use unordered UDP channel for 60Hz inputs (zero SCTP head-of-line blocking!); fallback to reliable channel if not open yet
      const ch = this.inputConn && this.inputConn.open ? this.inputConn : this.conn;
      if (ch && ch.open) {
        try {
          ch.send(obj);
        } catch (_) {}
      }
    }

    _startPingLoop() {
      this._stopPingLoop();
      this._pingInterval = setInterval(() => {
        if (this.connected && this.conn && this.conn.open) {
          this.send({ t: "ping", ts: performance.now() });
        }
      }, 1500);
    }

    _stopPingLoop() {
      if (this._pingInterval) {
        clearInterval(this._pingInterval);
        this._pingInterval = null;
      }
    }

    send(obj) {
      if (this.conn && this.conn.open) {
        try {
          this.conn.send(obj);
        } catch (_) {}
      }
    }

    sendLobby(payload) {
      this.send({ t: "lobby", ...payload });
    }

    sendStartMatch(payload) {
      this.send({ t: "start", ...payload });
    }

    sendRematch() {
      this.send({ t: "rematch" });
    }

    signalVsReady(onBothReady) {
      this.localVsReady = true;
      this._onBothVsReady = onBothReady || null;
      this.send({ t: "vs_ready" });
      if (this.remoteVsReady && this._onBothVsReady) {
        const fn = this._onBothVsReady;
        this._onBothVsReady = null;
        fn();
      }
    }

    resetMatchState() {
      this.inMatch = true;
      this.localVsReady = false;
      this.remoteVsReady = false;
      this._onBothVsReady = null;
      // Auto-tune input delay from live RTT (zero manual settings needed!)
      if (this.rttMs > 0 && this.rttMs <= 28) this.inputDelay = 1;
      else if (this.rttMs <= 65 || this.rttMs === 0) this.inputDelay = 2;
      else this.inputDelay = 3;
      this.frame = 0;
      this.localInputs.clear();
      this.remoteInputs.clear();
      this.predictedRemote.clear();
      this.snapshots.clear();
      // Pre-seed initial inputDelay frames as neutral so frame 0..inputDelay-1 start immediately!
      for (let f = 0; f < this.inputDelay; f++) {
        this.localInputs.set(f, 0);
        this.remoteInputs.set(f, 0);
      }
      this.remoteConfirmedFrame = this.inputDelay - 1;
      this.lastRemoteSimFrame = 0;
      this.rollbackTargetFrame = null;
      this.rollbackCount = 0;
      this.paceSkipTick = 0;
    }

    _handleMessage(msg, onOpenResolve, onOpenReject) {
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "host_ready" && this.role === "guest" && !this.connected) {
        this.send({ t: "auth", pass: this.password || "", name: this.localPlayerName || "PLAYER 2" });
        return;
      }
      if (msg.t === "auth" && this.role === "host") {
        if (msg.name) this.p2PlayerName = this._cleanName(msg.name, "PLAYER 2");
        if (this.connected) {
          this.send({ t: "auth_ok", hostName: this.p1PlayerName || "HOST" });
          return;
        }
        const expected = this.password || "";
        const provided = String(msg.pass || "").trim();
        if (expected && provided !== expected) {
          this.send({ t: "auth_fail", reason: "Incorrect room password — enter password and tap JOIN." });
          setTimeout(() => {
            try { if (this.conn) this.conn.close(); } catch (_) {}
            this.conn = null;
          }, 120);
          return;
        }
        if (this._openTimeout) { clearTimeout(this._openTimeout); this._openTimeout = null; }
        this.connected = true;
        this.send({ t: "auth_ok", hostName: this.p1PlayerName || "HOST" });
        this._emitStatus(`Rival (${this.p2PlayerName}) joined room ${this.roomCode}!`);
        this._startPingLoop();
        if (this.callbacks.onConnected) this.callbacks.onConnected(this.role, this.roomCode);
        return;
      }
      if (msg.t === "auth_ok" && this.role === "guest") {
        if (msg.hostName) this.p1PlayerName = this._cleanName(msg.hostName, "HOST");
        if (this.connected) return;
        if (this._openTimeout) { clearTimeout(this._openTimeout); this._openTimeout = null; }
        if (this._authRetryInterval) { clearInterval(this._authRetryInterval); this._authRetryInterval = null; }
        if (this._joinRetryTimer) { clearTimeout(this._joinRetryTimer); this._joinRetryTimer = null; }
        this.connected = true;
        this._emitStatus(`Connected to room ${this.roomCode}!`);
        this._startPingLoop();
        // Open parallel unordered UDP fast input channel AFTER auth_ok (zero SCTP head-of-line blocking!)
        if (this.peer && !this.peer.destroyed && !this.inputConn) {
          try {
            const targetId = ROOM_PREFIX + this.roomCode.toLowerCase();
            const fastConn = this.peer.connect(targetId, {
              reliable: false,
              serialization: "json",
              metadata: { channel: "fast" }
            });
            this._attachInputConn(fastConn);
          } catch (_) {}
        }
        if (this.callbacks.onConnected) this.callbacks.onConnected(this.role, this.roomCode);
        if (onOpenResolve) onOpenResolve(this.roomCode);
        return;
      }
      if (msg.t === "auth_fail" && this.role === "guest") {
        if (this._openTimeout) { clearTimeout(this._openTimeout); this._openTimeout = null; }
        if (this._authRetryInterval) { clearInterval(this._authRetryInterval); this._authRetryInterval = null; }
        this._emitStatus(msg.reason || "Incorrect room password.", true);
        if (this.callbacks.onAuthFail) this.callbacks.onAuthFail(msg.reason);
        if (onOpenReject) onOpenReject(new Error("auth_fail"));
        return;
      }
      if (msg.t === "ping") {
        this.send({ t: "pong", ts: msg.ts });
        return;
      }
      if (msg.t === "pong") {
        const sample = Math.max(1, Math.round(performance.now() - msg.ts));
        this.rttMs = this.rttMs ? Math.round(this.rttMs * 0.65 + sample * 0.35) : sample;
        return;
      }
      if (msg.t === "lobby") {
        if (this.callbacks.onLobbyMsg) this.callbacks.onLobbyMsg(msg);
        return;
      }
      if (msg.t === "start") {
        if (this.callbacks.onStartMatch) this.callbacks.onStartMatch(msg);
        return;
      }
      if (msg.t === "rematch") {
        if (this.callbacks.onRematch) this.callbacks.onRematch();
        return;
      }
      if (msg.t === "vs_ready") {
        this.remoteVsReady = true;
        if (this.localVsReady && this._onBothVsReady) {
          const fn = this._onBothVsReady;
          this._onBothVsReady = null;
          fn();
        }
        return;
      }
      if (msg.t === "in" && this.inMatch) {
        if (typeof msg.sim === "number" && msg.sim > this.lastRemoteSimFrame) {
          this.lastRemoteSimFrame = msg.sim;
        }
        // Apply redundant history window (oldest -> newest) so dropped UDP packets recover instantly!
        const entries = Array.isArray(msg.h) ? msg.h : [[msg.f, msg.m]];
        for (const pair of entries) {
          const rf = pair[0];
          const rm = pair[1];
          if (typeof rf !== "number" || rf < 0) continue;
          if (!this.remoteInputs.has(rf)) {
            this.remoteInputs.set(rf, rm);
            if (rf < this.frame && this.predictedRemote.has(rf) && this.predictedRemote.get(rf) !== rm) {
              if (this.rollbackTargetFrame === null || rf < this.rollbackTargetFrame) {
                this.rollbackTargetFrame = rf;
              }
            }
          }
        }
        // Advance contiguous confirmed frame pointer
        while (this.remoteInputs.has(this.remoteConfirmedFrame + 1)) {
          this.remoteConfirmedFrame++;
        }
      }
    }

    _getPairForFrame(f) {
      const locCurr = this.localInputs.get(f) ?? 0;
      const locPrev = f > 0 ? (this.localInputs.get(f - 1) ?? 0) : 0;

      let remCurr;
      if (this.remoteInputs.has(f)) {
        remCurr = this.remoteInputs.get(f);
      } else {
        remCurr = this.remoteConfirmedFrame >= 0 ? (this.remoteInputs.get(this.remoteConfirmedFrame) ?? 0) : 0;
        this.predictedRemote.set(f, remCurr);
      }
      let remPrev = 0;
      if (f > 0) {
        remPrev = this.remoteInputs.has(f - 1)
          ? this.remoteInputs.get(f - 1)
          : (this.predictedRemote.get(f - 1) ?? 0);
      }

      const locIn = unpackInput(locCurr, locPrev);
      const remIn = unpackInput(remCurr, remPrev);
      return this.localSlot === 0 ? [locIn, remIn] : [remIn, locIn];
    }

    _sendInputHistory(upToFrame) {
      const hist = [];
      const startH = Math.max(0, upToFrame - 5);
      for (let hf = startH; hf <= upToFrame; hf++) {
        hist.push([hf, this.localInputs.get(hf) ?? 0]);
      }
      this.sendFast({ t: "in", f: upToFrame, m: this.localInputs.get(upToFrame) ?? 0, h: hist, sim: this.frame });
    }

    // Called once per 60Hz sim tick while Online 2P match is active
    stepMatch(engine, inputManager) {
      if (!this.connected || !this.inMatch) return;

      // 1) Execute pending rollback if a past prediction was corrected!
      if (this.rollbackTargetFrame !== null && this.rollbackTargetFrame < this.frame) {
        const targetF = this.rollbackTargetFrame;
        const snap = this.snapshots.get(targetF);
        if (snap) {
          engine.loadSnapshot(snap);
          engine.suppressSideEffects = true;
          for (let f = targetF; f < this.frame; f++) {
            if (f > this.remoteConfirmedFrame) {
              this.snapshots.set(f, engine.saveSnapshot());
            }
            const [in1, in2] = this._getPairForFrame(f);
            engine.stepWithInputs(in1, in2);
          }
          engine.suppressSideEffects = false;
          this.rollbackCount++;
        }
        this.rollbackTargetFrame = null;
      }

      // 2) Hard cap: never drift further than maxRollback frames ahead of remote confirmation
      // Always re-broadcast latest inputs while waiting so peer is NEVER starved!
      if (this.frame - this.remoteConfirmedFrame > this.maxRollback - 2) {
        this._sendInputHistory(this.frame + this.inputDelay - 1);
        return;
      }

      // 3) True RTT-compensated soft frame-advantage pacing (gentle 1-in-8 yield instead of 25% slowdown!)
      const halfRttFrames = Math.round(((this.rttMs || 16) * 0.5) / 16.67);
      const advantage = (this.frame - this.lastRemoteSimFrame) - halfRttFrames;
      if (advantage > 4) {
        this.paceSkipTick++;
        if (this.paceSkipTick % 8 === 0) {
          this._sendInputHistory(this.frame + this.inputDelay - 1);
          return;
        }
      } else {
        this.paceSkipTick = 0;
      }

      // 4) Sample local P1 input (touch, keyboard, or gamepad) & broadcast with compact 6-frame history
      const rawHeld = inputManager._readRaw(0);
      const mask = packHeld(rawHeld);
      const sendFrame = this.frame + this.inputDelay;
      this.localInputs.set(sendFrame, mask);
      this._sendInputHistory(sendFrame);

      // 5) Only snapshot when remote isn't already confirmed for this frame (saves GC allocations!)
      if (this.frame > this.remoteConfirmedFrame) {
        this.snapshots.set(this.frame, engine.saveSnapshot());
      }
      const [in1, in2] = this._getPairForFrame(this.frame);
      engine.stepWithInputs(in1, in2);
      this.frame++;

      // 6) Prune old history beyond rollback window to keep memory flat
      const pruneBefore = this.frame - (this.maxRollback + 8);
      if (pruneBefore > 0 && this.frame % 16 === 0) {
        for (const k of this.snapshots.keys()) {
          if (k < pruneBefore) this.snapshots.delete(k);
        }
        for (const k of this.localInputs.keys()) {
          if (k < pruneBefore) this.localInputs.delete(k);
        }
        for (const k of this.remoteInputs.keys()) {
          if (k < pruneBefore) this.remoteInputs.delete(k);
        }
        for (const k of this.predictedRemote.keys()) {
          if (k < pruneBefore) this.predictedRemote.delete(k);
        }
      }
    }

    getHudText() {
      if (!this.connected) return "";
      const roleTag = this.role === "host" ? "P1 HOST" : "P2 GUEST";
      return `🌐 ${roleTag} · ${this.rttMs || "--"}ms · RB:${this.rollbackCount}`;
    }

    disconnect() {
      this._stopPingLoop();
      if (this._openTimeout) {
        clearTimeout(this._openTimeout);
        this._openTimeout = null;
      }
      if (this._authRetryInterval) {
        clearInterval(this._authRetryInterval);
        this._authRetryInterval = null;
      }
      if (this._joinRetryTimer) {
        clearTimeout(this._joinRetryTimer);
        this._joinRetryTimer = null;
      }
      this.connected = false;
      this.inMatch = false;
      this.role = null;
      this.roomCode = "";
      if (this.inputConn) {
        try { this.inputConn.close(); } catch (_) {}
        this.inputConn = null;
      }
      if (this.conn) {
        try { this.conn.close(); } catch (_) {}
        this.conn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
    }
  }

  FG.NetplayManager = NetplayManager;
  FG.NetplayPack = { packHeld, unpackInput };
})(window.FightGame);
