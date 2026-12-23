// Lightweight Ring-Buffer Diagnostic Logger (Inputs + Game State + Announcer + Errors)
// Press F9 anytime or click "SAVE DIAGNOSTIC LOG" in the Pause menu to download a .txt report.
window.FightGame = window.FightGame || {};
window.FightGame.VERSION = "v1.1.15";

// Shared cross-device environment flags (iPhone/iPadOS, Standalone PWA, In-App Browsers, Mobile)
(function (FG) {
  const ua = typeof navigator !== "undefined" ? (navigator.userAgent || "") : "";
  const platform = typeof navigator !== "undefined" ? (navigator.platform || "") : "";
  const maxTouch = typeof navigator !== "undefined" ? (navigator.maxTouchPoints || 0) : 0;
  const mm = typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? (q) => window.matchMedia(q).matches
    : () => false;

  const isIOS = /iP(hone|ad|od)/i.test(ua) || (platform === "MacIntel" && maxTouch > 1);
  const isStandalone =
    mm("(display-mode: standalone)") ||
    mm("(display-mode: fullscreen)") ||
    (typeof window !== "undefined" && window.navigator && window.navigator.standalone === true);
  const isInAppBrowser =
    /WhatsApp|FBAN|FBAV|Instagram|Line\/|MicroMessenger|LinkedInApp|Teams/i.test(ua) ||
    (isIOS && !isStandalone && !/Safari/i.test(ua));
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    isIOS ||
    mm("(pointer: coarse) and (hover: none)");

  FG.ENV = { isIOS, isStandalone, isInAppBrowser, isMobile };
})(window.FightGame);

(function (FG) {
  const MAX_ENTRIES = 1500;

  class DiagnosticLogger {
    constructor() {
      this.entries = [];
      this.startTime = Date.now();
      this.frame = 0;
      this._lastHeldKey = { 0: "", 1: "" };
      this._engineRef = null;

      window.addEventListener("error", (e) => {
        this.log("ERROR", `${e.message} (${e.filename}:${e.lineno})`);
      });
      window.addEventListener("unhandledrejection", (e) => {
        this.log("ERROR", `Unhandled promise rejection: ${e.reason}`);
      });
    }

    attachEngine(engine) {
      this._engineRef = engine;
    }

    tickFrame() {
      this.frame++;
    }

    _fmtTime() {
      const ms = Date.now() - this.startTime;
      const mins = Math.floor(ms / 60000);
      const secs = Math.floor((ms % 60000) / 1000);
      const rem = ms % 1000;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(rem).padStart(3, "0")}`;
    }

    log(category, message) {
      const line = `[${this._fmtTime()} | f${this.frame}] [${category}] ${message}`;
      this.entries.push(line);
      if (this.entries.length > MAX_ENTRIES) {
        this.entries.shift();
      }
    }

    // Logs button presses and meaningful held-state transitions (zero 60fps empty-frame spam)
    logInput(slot, source, inp) {
      if (!inp) return;
      const pressedKeys = [];
      for (const k in inp.pressed) {
        if (inp.pressed[k]) pressedKeys.push(k);
      }
      const heldKeys = [];
      for (const k in inp.held) {
        if (inp.held[k]) heldKeys.push(k);
      }
      const heldSig = heldKeys.join("+");
      const heldChanged = heldSig !== this._lastHeldKey[slot];
      if (pressedKeys.length > 0 || heldChanged) {
        this._lastHeldKey[slot] = heldSig;
        const pTag = pressedKeys.length ? `PRESS(${pressedKeys.join("+")})` : "";
        const hTag = heldChanged ? `HELD(${heldSig || "none"})` : "";
        const sep = pTag && hTag ? " " : "";
        this.log("INPUT", `P${slot + 1}[${source}] ${pTag}${sep}${hTag}`);
      }
    }

    getSnapshot() {
      const eng = this._engineRef;
      if (!eng) return "Engine: not attached";
      const fStr = (eng.fighters || [])
        .map(
          (f) =>
            `P${f.slot + 1}=${f.def.name}(hp:${Math.round(f.health)}/${f.maxHealth}, meter:${Math.round(f.meter)}, state:${f.state}, pose:${f.pose}, flow:${f.flowStep}, x:${Math.round(f.x)}, y:${Math.round(f.y)})`
        )
        .join(" | ");
      const diffLabel = eng.difficulty || (eng.ai && eng.ai.difficulty) || "unknown";
      return [
        `Version=${FG.VERSION || "v1.0.0"} Mode=${eng.mode} Diff=${diffLabel} Stage=${eng.stage ? eng.stage.id : "none"} Round=${eng.round}`,
        `Phase=${eng.phase} PhaseTimer=${eng.phaseTimer} FinishLock=${eng.finishLockFrames} Wins=[${eng.wins.join(",")}] FinishWinner=${eng.finishWinnerSlot} FinishLoser=${eng.finishLoserSlot}`,
        `Fighters: ${fStr}`,
        `Projectiles=${eng.projectiles ? eng.projectiles.length : 0} Hitstop=${eng.hitstop} Paused=${eng.paused}`
      ].join("\n");
    }

    dump() {
      const header = [
        "==================================================",
        `BONK KOMBAT (${FG.VERSION || "v1.0.0"}) — DIAGNOSTIC LOG`,
        `Exported: ${new Date().toISOString()}`,
        `Entries:  ${this.entries.length} (max ${MAX_ENTRIES})`,
        "--- CURRENT GAME SNAPSHOT ---",
        this.getSnapshot(),
        "--- CHRONOLOGICAL EVENT LOG ---",
        ""
      ].join("\n");
      return header + this.entries.join("\n") + "\n";
    }

    download() {
      const text = this.dump();
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const filename = `bonk-kombat-log-${stamp}.txt`;
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.log("SYSTEM", `Exported diagnostic log to ${filename}`);
      return filename;
    }

    clear() {
      this.entries = [];
      this.log("SYSTEM", "Diagnostic log cleared");
    }
  }

  FG.Diag = new DiagnosticLogger();
  window.BONK_LOG = FG.Diag;
})(window.FightGame);
