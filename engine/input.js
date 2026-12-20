// Auto-Detecting Input Manager (Keyboard + Xbox + PlayStation Gamepad support)
// Tracks the active control scheme in real time so all on-screen prompts & layouts match!
window.FightGame = window.FightGame || {};

(function (FG) {
  const P1_MAP = {
    left: ["KeyA"],
    right: ["KeyD"],
    up: ["KeyW"],
    down: ["KeyS"],
    block: ["Space", "ShiftLeft"],
    punch: ["KeyI"],
    kick: ["KeyO"],
    lowPunch: ["KeyJ"],
    lowKick: ["KeyK"],
    special: ["KeyL"],
    throwBtn: ["KeyU"],
    interact: ["KeyE"]
  };

  const P2_MAP = {
    left: ["ArrowLeft"],
    right: ["ArrowRight"],
    up: ["ArrowUp"],
    down: ["ArrowDown"],
    block: ["ShiftRight", "Numpad0"],
    punch: ["Numpad4"],
    kick: ["Numpad5"],
    lowPunch: ["Numpad1"],
    lowKick: ["Numpad2"],
    special: ["Numpad3"],
    throwBtn: ["NumpadEnter"],
    interact: ["Numpad6", "ControlRight"]
  };

  const ACTIONS = [
    "left", "right", "up", "down", "block",
    "punch", "kick", "lowPunch", "lowKick",
    "special", "throwBtn", "interact"
  ];

  const CONTROL_SCHEMES = {
    keyboard: {
      id: "keyboard",
      name: "KEYBOARD",
      move: "W A S D",
      punch: "I",
      lowPunch: "J",
      kick: "O",
      lowKick: "K",
      uppercut: "S + I",
      sweep: "S + O",
      throwMove: "U",
      block: "SPACE / SHIFT",
      parry: "TAP SPACE ON IMPACT",
      special: "L",
      interact: "E",
      confirm: "SPACE / J",
      back: "ESC",
      pause: "ESC / P"
    },
    xbox: {
      id: "xbox",
      name: "XBOX CONTROLLER",
      move: "L-STICK / D-PAD",
      punch: "X",
      lowPunch: "A",
      kick: "Y",
      lowKick: "B",
      uppercut: "↓ + X",
      sweep: "↓ + Y",
      throwMove: "LT",
      block: "LB / RB",
      parry: "TAP LB/RB ON IMPACT",
      special: "RT",
      interact: "RB (NEAR PROP)",
      confirm: "A / START",
      back: "B",
      pause: "START"
    },
    playstation: {
      id: "playstation",
      name: "PLAYSTATION CONTROLLER",
      move: "L-STICK / D-PAD",
      punch: "□",
      lowPunch: "✕",
      kick: "△",
      lowKick: "○",
      uppercut: "↓ + □",
      sweep: "↓ + △",
      throwMove: "L2",
      block: "L1 / R1",
      parry: "TAP L1/R1 ON IMPACT",
      special: "R2",
      interact: "R1 (NEAR PROP)",
      confirm: "✕ / OPTIONS",
      back: "○",
      pause: "OPTIONS"
    }
  };

  function detectPadBrand(pad) {
    const id = String(pad?.id || "");
    if (/dualshock|dualsense|playstation|sony|054c|wireless controller/i.test(id)) {
      return "playstation";
    }
    return "xbox";
  }

  class InputManager {
    constructor(onSchemeChange) {
      this.keys = new Set();
      this.prev = [this._emptyState(), this._emptyState()];
      this.virtualState = this._emptyState();
      this.activeScheme = "keyboard";
      this.onSchemeChange = onSchemeChange || null;

      this._onKeyDown = (e) => {
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }
        this.keys.add(e.code);
        this.setScheme("keyboard");
      };
      this._onKeyUp = (e) => this.keys.delete(e.code);
      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
    }

    setScheme(next) {
      if (!CONTROL_SCHEMES[next] || this.activeScheme === next) return;
      this.activeScheme = next;
      if (this.onSchemeChange) this.onSchemeChange(next, CONTROL_SCHEMES[next]);
    }

    getLabels() {
      return CONTROL_SCHEMES[this.activeScheme] || CONTROL_SCHEMES.keyboard;
    }

    detectGamepadActivity() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < 2; i++) {
        const pad = pads[i];
        if (!pad || !pad.connected) continue;
        const stickMoved = Math.abs(pad.axes[0] || 0) > 0.45 || Math.abs(pad.axes[1] || 0) > 0.45;
        const btnPressed = pad.buttons.some((b) => b && b.pressed);
        if (stickMoved || btnPressed) {
          this.setScheme(detectPadBrand(pad));
          return;
        }
      }
    }

    _emptyState() {
      const s = {};
      for (const a of ACTIONS) s[a] = false;
      return s;
    }

    _readRaw(playerIndex) {
      const map = playerIndex === 0 ? P1_MAP : P2_MAP;
      const state = this._emptyState();

      for (const a of ACTIONS) {
        state[a] = map[a].some((code) => this.keys.has(code));
        if (playerIndex === 0 && this.virtualState[a]) state[a] = true;
      }

      // Gamepad support (Xbox & PlayStation standard mapping)
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[playerIndex];
      if (pad && pad.connected) {
        const axX = pad.axes[0] || 0;
        const axY = pad.axes[1] || 0;
        if (axX < -0.35 || pad.buttons[14]?.pressed) state.left = true;
        if (axX > 0.35 || pad.buttons[15]?.pressed) state.right = true;
        if (axY < -0.45 || pad.buttons[12]?.pressed) state.up = true;
        if (axY > 0.45 || pad.buttons[13]?.pressed) state.down = true;
        if (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) state.block = true;
        if (pad.buttons[5]?.pressed) state.interact = true;
        if (pad.buttons[2]?.pressed) state.punch = true;    // X / Square = High Punch (upper-left)
        if (pad.buttons[3]?.pressed) state.kick = true;     // Y / Triangle = High Kick (top)
        if (pad.buttons[0]?.pressed) state.lowPunch = true; // A / Cross = Low Punch (bottom)
        if (pad.buttons[1]?.pressed) state.lowKick = true;  // B / Circle = Low Kick (lower-right)
        if (pad.buttons[6]?.pressed) state.throwBtn = true; // LT / L2 = Dedicated Throw!
        if (pad.buttons[7]?.pressed) state.special = true;  // RT / R2 = Special / Ultimate / Fatality!
      }

      return state;
    }

    sample(playerIndex) {
      const curr = this._readRaw(playerIndex);
      const prev = this.prev[playerIndex];
      const justPressed = {};

      for (const a of ACTIONS) {
        justPressed[a] = curr[a] && !prev[a];
      }

      this.prev[playerIndex] = curr;
      return { held: curr, pressed: justPressed };
    }

    setVirtualAction(action, down) {
      if (action in this.virtualState) {
        this.virtualState[action] = !!down;
      }
    }

    clearVirtual() {
      this.virtualState = this._emptyState();
    }

    clearBuffers() {
      this.prev = [this._emptyState(), this._emptyState()];
      this.clearVirtual();
    }
  }

  FG.CONTROL_SCHEMES = CONTROL_SCHEMES;
  FG.InputManager = InputManager;
})(window.FightGame);
