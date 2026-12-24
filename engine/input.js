// Auto-Detecting Input Manager (Keyboard Presets + Xbox + PlayStation Gamepad support)
// Tracks the active control scheme & keyboard preset in real time so all on-screen prompts match!
window.FightGame = window.FightGame || {};

(function (FG) {
  const KB_PRESET_KEY = "bonk_kombat_kb_preset";

  // Preset A: Classic PC (Default for 1P / Story / Practice)
  const P1_CLASSIC_MAP = {
    left: ["ArrowLeft"],
    right: ["ArrowRight"],
    up: ["ArrowUp"],
    down: ["ArrowDown"],
    block: ["Space", "ShiftLeft"],
    punch: ["KeyA"],
    kick: ["KeyS"],
    lowPunch: ["KeyZ"],
    lowKick: ["KeyX"],
    special: ["KeyC"],
    throwBtn: ["KeyD"],
    interact: ["Space", "ShiftLeft"],
    dashBtn: [],
    taunt: ["KeyT"]
  };

  // Preset B: Arcade WASD (Default for 2P Local — zero collision with P2 Arrow Keys)
  const P1_WASD_MAP = {
    left: ["KeyA"],
    right: ["KeyD"],
    up: ["KeyW"],
    down: ["KeyS"],
    block: ["Space", "ShiftLeft"],
    punch: ["KeyU"],
    kick: ["KeyI"],
    lowPunch: ["KeyJ"],
    lowKick: ["KeyK"],
    special: ["KeyL"],
    throwBtn: ["KeyO"],
    interact: ["Space", "ShiftLeft"],
    dashBtn: [],
    taunt: ["KeyT"]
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
    interact: ["ShiftRight", "Numpad0"],
    dashBtn: [],
    taunt: ["NumpadDecimal"]
  };

  const ACTIONS = [
    "left", "right", "up", "down", "block",
    "punch", "kick", "lowPunch", "lowKick",
    "special", "throwBtn", "interact", "dashBtn", "taunt"
  ];

  const KEYBOARD_PRESETS = {
    classic: {
      id: "classic",
      name: "KEYBOARD (CLASSIC PC)",
      shortName: "Classic PC",
      map: P1_CLASSIC_MAP,
      move: "ARROW KEYS",
      punch: "A",
      lowPunch: "Z",
      kick: "S",
      lowKick: "X",
      uppercut: "↓ + A",
      sweep: "↓ + S",
      throwMove: "D (or A+Z / Z+X)",
      block: "SPACE / SHIFT",
      parry: "TAP SPACE ON IMPACT",
      special: "C",
      interact: "SPACE / SHIFT",
      confirm: "SPACE / ENTER",
      back: "ESC",
      pause: "ESC / P"
    },
    wasd: {
      id: "wasd",
      name: "KEYBOARD (ARCADE WASD)",
      shortName: "Arcade WASD",
      map: P1_WASD_MAP,
      move: "W A S D",
      punch: "U",
      lowPunch: "J",
      kick: "I",
      lowKick: "K",
      uppercut: "S + U",
      sweep: "S + I",
      throwMove: "O (or U+J / J+K)",
      block: "SPACE / SHIFT",
      parry: "TAP SPACE ON IMPACT",
      special: "L",
      interact: "SPACE / SHIFT",
      confirm: "SPACE / J",
      back: "ESC",
      pause: "ESC / P"
    }
  };

  const CONTROL_SCHEMES = {
    keyboard: {
      id: "keyboard",
      ...KEYBOARD_PRESETS.classic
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
      interact: "RB",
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
      interact: "R1",
      confirm: "✕ / OPTIONS",
      back: "○",
      pause: "OPTIONS"
    }
  };

  function loadSavedPreset() {
    try {
      const saved = localStorage.getItem(KB_PRESET_KEY);
      if (saved && KEYBOARD_PRESETS[saved]) return saved;
    } catch (_) {}
    return "classic";
  }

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
      this.twoPlayerLocal = false;
      this.keyboardPreset = loadSavedPreset();
      this._syncKeyboardSchemeLabels();

      this._onKeyDown = (e) => {
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }
        this.keys.add(e.code);
        this.setScheme("keyboard");
      };
      this._onKeyUp = (e) => this.keys.delete(e.code);
      this._onBlur = () => this.clearKeys();
      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
    }

    clearKeys() {
      this.keys.clear();
      this.clearBuffers();
    }

    _effectivePresetId() {
      // In 2P Local keyboard matches, always use Arcade WASD for P1 so P2 can use Arrow Keys without collision
      return this.twoPlayerLocal ? "wasd" : this.keyboardPreset;
    }

    _syncKeyboardSchemeLabels() {
      const preset = KEYBOARD_PRESETS[this._effectivePresetId()] || KEYBOARD_PRESETS.classic;
      Object.assign(CONTROL_SCHEMES.keyboard, preset, { id: "keyboard" });
    }

    setKeyboardPreset(presetId, persist = true) {
      if (!KEYBOARD_PRESETS[presetId]) return;
      this.keyboardPreset = presetId;
      if (persist) {
        try { localStorage.setItem(KB_PRESET_KEY, presetId); } catch (_) {}
      }
      this._syncKeyboardSchemeLabels();
      if (this.onSchemeChange) this.onSchemeChange(this.activeScheme, this.getLabels());
    }

    setTwoPlayerLocal(enabled) {
      const next = !!enabled;
      if (this.twoPlayerLocal === next) return;
      this.twoPlayerLocal = next;
      this._syncKeyboardSchemeLabels();
      if (this.onSchemeChange) this.onSchemeChange(this.activeScheme, this.getLabels());
    }

    setScheme(next) {
      if (!CONTROL_SCHEMES[next] || this.activeScheme === next) return;
      this.activeScheme = next;
      if (this.onSchemeChange) this.onSchemeChange(next, CONTROL_SCHEMES[next]);
    }

    getLabels() {
      this._syncKeyboardSchemeLabels();
      return CONTROL_SCHEMES[this.activeScheme] || CONTROL_SCHEMES.keyboard;
    }

    getConnectedGamepads() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const connected = [];
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (pad && pad.connected) connected.push(pad);
      }
      return connected;
    }

    detectGamepadActivity() {
      const activePads = this.getConnectedGamepads();
      for (let i = 0; i < Math.min(2, activePads.length); i++) {
        const pad = activePads[i];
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
      const p1Map = (KEYBOARD_PRESETS[this._effectivePresetId()] || KEYBOARD_PRESETS.classic).map;
      const map = playerIndex === 0 ? p1Map : P2_MAP;
      const state = this._emptyState();

      for (const a of ACTIONS) {
        state[a] = map[a].some((code) => this.keys.has(code));
        if (playerIndex === 0 && this.virtualState[a]) state[a] = true;
      }

      // Keyboard Throw Chord support: A+Z or Z+X (Classic PC) / U+J or J+K (Arcade WASD)
      if (playerIndex === 0 && ((state.punch && state.lowPunch) || (state.lowPunch && state.lowKick))) {
        state.throwBtn = true;
      }

      // Gamepad support (Xbox & PlayStation standard mapping — Left Stick + D-Pad active simultaneously!)
      // Compact connected pads so a single controller at hardware idx=1/2/3 still maps to P1!
      const activePads = this.getConnectedGamepads();
      const pad = activePads[playerIndex];
      if (pad && pad.connected) {
        const axX = pad.axes[0] || 0;
        const axY = pad.axes[1] || 0;
        // Tuned analog stick release threshold: registers neutral as soon as |axX| < 0.40 for crisp double-tap dashes!
        const stickLeft = axX <= -0.4;
        const stickRight = axX >= 0.4;
        if (stickLeft || pad.buttons[14]?.pressed) state.left = true;
        if (stickRight || pad.buttons[15]?.pressed) state.right = true;
        if (axY < -0.48 || pad.buttons[12]?.pressed) state.up = true;
        if (axY > 0.45 || pad.buttons[13]?.pressed) state.down = true;
        const lbDown = !!pad.buttons[4]?.pressed;
        const rbDown = !!pad.buttons[5]?.pressed;
        const l3Down = !!pad.buttons[10]?.pressed;
        // 1-Button Dash Macro: L3 (Left Stick click) OR Direction + LB/L1
        if (l3Down) {
          state.dashBtn = true;
        } else if (lbDown && !rbDown && (state.left || state.right)) {
          state.dashBtn = true;
        }
        if ((lbDown && !state.dashBtn) || rbDown) state.block = true;
        if (rbDown) state.interact = true;
        if (pad.buttons[2]?.pressed) state.punch = true;    // X / Square = High Punch (upper-left)
        if (pad.buttons[3]?.pressed) state.kick = true;     // Y / Triangle = High Kick (top)
        if (pad.buttons[0]?.pressed) state.lowPunch = true; // A / Cross = Low Punch (bottom)
        if (pad.buttons[1]?.pressed) state.lowKick = true;  // B / Circle = Low Kick (lower-right)
        if (pad.buttons[6]?.pressed) state.throwBtn = true; // LT / L2 = Dedicated Throw!
        if (pad.buttons[7]?.pressed) state.special = true;  // RT / R2 = Special / Ultimate / Fatality!
        if (pad.buttons[11]?.pressed) state.taunt = true;   // R3 (Right Stick Click) = Showroom Taunt!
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

  FG.KEYBOARD_PRESETS = KEYBOARD_PRESETS;
  FG.CONTROL_SCHEMES = CONTROL_SCHEMES;
  FG.InputManager = InputManager;
})(window.FightGame);
