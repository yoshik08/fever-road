import { cleanBindings, codeOf, type Action, type Bindings } from './bindings';
import { clamp } from './math';
import { handheld, Tilt } from './tilt';

/** Exactly what one simulation step sees. */
export interface Controls {
  steer: number;
  boost: boolean;
  /** Boost went down since the last step. Quick hands press and let go between two frames. */
  boostEdge?: boolean;
  /** Jump is held. */
  jump: boolean;
  /** Jump went down since the last step. */
  jumpEdge: boolean;
  /** Slip went down since the last step. */
  slipEdge?: boolean;
  /** How quickly the wheel answers. 1 is normal. */
  feel?: number;
}

export type Command = 'restart' | 'pause' | 'confirm' | 'back' | 'debug' | 'up' | 'down' | 'left' | 'right' | 'retry' | 'photo' | 'closer' | 'further';

const DEADZONE = 0.18;
const pressed = (b: GamepadButton): boolean => b.pressed || b.value > 0.25;

/** Collects keyboard, mouse, gamepad and touch into three verbs. */
export class Input {
  /** Every key, mouse button and pad button that is down, by code. */
  readonly down = new Set<string>();
  private bindings: Bindings = cleanBindings(null);
  private jumpQueued = false;
  private slipQueued = false;
  private boostQueued = false;
  readonly tilt = new Tilt();
  /** A flick says which way to slip, whatever the wheel is doing. */
  private slipSide = 0;
  private touchSteer = 0;
  private touchBoost = false;
  private touchJump = false;
  private touches = new Map<number, { x: number; y: number; t: number; side: number; boost: boolean; from: number; slid: boolean }>();
  private touchedAt = -1e9;
  private stick = 0;
  /** Set by tests and by the title screen. */
  override: Controls | null = null;
  usingTouch = handheld();
  /** The last thing used was a gamepad, so hints should name its buttons. */
  usingPad = false;
  /** What is in the player's hands, for every sentence that names a button. */
  get hands(): 'keys' | 'pad' | 'touch' | 'tilt' {
    return this.usingTouch ? (this.tilt.on ? 'tilt' : 'touch') : this.usingPad ? 'pad' : 'keys';
  }
  feel = 1;
  /** Mouse buttons only drive the car while the car is being driven. */
  driving: () => boolean = () => false;
  onCommand: (c: Command) => void = () => {};
  onAnyKey: () => void = () => {};
  onType: (ch: string) => void = () => {};
  /** While a text field has focus the game must not eat keys. */
  typing = false;
  /** The controls screen waits for the next button. Returns true once it took it. */
  capture: ((code: string) => void) | null = null;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      this.onAnyKey();
      if (this.typing) return;
      const code = codeOf(e);
      if (this.capture) {
        e.preventDefault();
        if (!e.repeat) this.capture(code);
        return;
      }
      // Enter and Space must not also press the focused button by themselves.
      // And on somebody else's page nothing may scroll away under the car.
      if (/^(Arrow|Space|Enter|NumpadEnter|F3|Alt|Backspace)/.test(code) || (this.driving() && (this.bound(code) || /^(Page|Home|End)/.test(code)))) e.preventDefault();
      // Holding an arrow runs through a menu. On the road a held key is just held.
      if (e.repeat) {
        const again = MENU_KEYS[code];
        if (!this.driving() && again && /^Arrow/.test(code)) this.onCommand(again);
        return;
      }
      this.usingPad = false;
      // Phones send their volume buttons as keys. Only one that does something here speaks for a keyboard.
      if (MENU_KEYS[code] || this.bound(code)) this.usingTouch = false;
      this.press(code);
      if (e.key.length === 1) this.onType(e.key.toLowerCase());
      const fixed = MENU_KEYS[code];
      // Space is a jump on the road and a yes in a menu, never both.
      if (fixed && !(this.driving() && this.bound(code))) this.onCommand(fixed);
      else this.command(code);
    });
    addEventListener('keyup', (e) => this.down.delete(codeOf(e)));
    addEventListener('blur', () => {
      if (/Win/.test(navigator.platform) && this.shifts >= 5 && performance.now() - this.shiftAt < 900) this.stuckAt = performance.now();
      this.shifts = 0;
      this.clear();
    });

    surface.addEventListener('mousedown', (e) => {
      // Phones send a fake click after every touch.
      if (performance.now() - this.touchedAt < 900) return;
      const code = `Mouse${e.button}`;
      if (this.capture) {
        e.preventDefault();
        // The click that belongs to this press would open the slot again.
        const eat = (c: Event): void => {
          c.stopPropagation();
          c.preventDefault();
        };
        if (e.button === 0) {
          addEventListener('click', eat, { capture: true, once: true });
          addEventListener('mouseup', () => setTimeout(() => removeEventListener('click', eat, { capture: true })), { once: true });
        }
        this.capture(code);
        return;
      }
      if (!this.driving()) return;
      e.preventDefault();
      // Without its default a click does not give a frame the keyboard.
      if (!document.hasFocus()) window.focus();
      this.press(code);
      this.command(code);
    });
    addEventListener('mouseup', (e) => {
      if (e.button > 2) e.preventDefault();
      this.down.delete(`Mouse${e.button}`);
    });
    surface.addEventListener('wheel', (e) => {
      if (this.capture || this.driving()) e.preventDefault();
      if (this.capture) this.capture(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
      else if (this.driving()) {
        const code = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
        this.press(code);
        this.command(code);
        // A wheel has no "up"; let a notch count as a short press.
        setTimeout(() => this.down.delete(code), 130);
      }
    }, { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());

    surface.addEventListener('pointerdown', (e) => {
      this.onAnyKey();
      if (e.pointerType !== 'touch') return;
      this.usingTouch = true;
      this.usingPad = false;
      this.touchedAt = performance.now();
      const side = e.clientX < innerWidth / 2 ? -1 : 1;
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), side, boost: false, from: e.clientX, slid: false });
      if (this.tilt.on && this.driving()) {
        // The phone is the wheel, so the thumbs are free: left jumps, right boosts, and every tap there is a kick.
        if (side < 0) this.jumpQueued = this.touchJump = true;
        else this.boostQueued = true;
      }
      this.readTouches();
    });
    surface.addEventListener('pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      const dy = e.clientY - t.y;
      if (dy < -46 && !this.tilt.on) {
        // Swipe up jumps, swipe down (and hold) boosts.
        this.jumpQueued = true;
        this.touchJump = true;
        t.y = e.clientY;
      } else if (dy > 46) {
        t.boost = true;
        t.y = e.clientY;
      }
      // A quick flick to one side slips that way.
      const far = e.clientX - t.from;
      if (!t.slid && Math.abs(far) > 54 && performance.now() - t.t < 220) {
        t.slid = true;
        t.side = Math.sign(far);
        this.slipQueued = true;
        this.slipSide = Math.sign(far);
      }
      t.x = e.clientX;
      this.readTouches();
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerType === 'touch') this.touchedAt = performance.now();
      this.touches.delete(e.pointerId);
      this.touchJump = false;
      this.readTouches();
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
  }

  rebind(raw: unknown): void {
    this.bindings = cleanBindings(raw);
    this.clear();
  }

  get map(): Bindings {
    return this.bindings;
  }

  private bound(code: string): boolean {
    return Object.values(this.bindings).some((l) => l.includes(code));
  }

  private is(a: Action, code: string): boolean {
    return this.bindings[a].includes(code);
  }

  private held(a: Action): boolean {
    return this.bindings[a].some((c) => c !== '' && this.down.has(c));
  }

  /** When Shift was last pressed, and how often in a row. Windows answers the fifth time with a window of its own. */
  private shifts = 0;
  private shiftAt = -1e9;
  private stuckAt = -1e9;
  /** The game lost the keyboard right after Shift was hammered. */
  stuck(): boolean {
    return performance.now() - this.stuckAt < 60000;
  }

  private press(code: string): void {
    this.down.add(code);
    const now = performance.now();
    this.shifts = code !== 'Shift' ? 0 : now - this.shiftAt < 1500 ? this.shifts + 1 : 1;
    if (code === 'Shift') this.shiftAt = now;
    if (this.is('jump', code)) this.jumpQueued = true;
    if (this.is('slip', code)) this.slipQueued = true;
    if (this.is('boost', code)) this.boostQueued = true;
  }

  private command(code: string): void {
    for (const a of ['restart', 'pause', 'photo'] as const) if (this.is(a, code)) this.onCommand(a);
  }

  private readTouches(): void {
    let steer = 0;
    let boost = false;
    let left = false;
    let right = false;
    for (const t of this.touches.values()) {
      if (t.side < 0) left = true;
      else right = true;
      steer += t.side;
      boost ||= t.boost;
    }
    if (this.tilt.on) {
      this.touchBoost = right;
      this.touchJump = left;
      this.touchSteer = 0;
      return;
    }
    this.touchBoost = boost || (left && right);
    this.touchSteer = left && right ? 0 : clamp(steer, -1, 1);
  }

  /** Pad buttons that were down when everything was let go of. Like a held key they count again only once they have been up. */
  private spent = new Set<string>();

  clear(): void {
    for (const c of this.down) if (c.startsWith('Pad')) this.spent.add(c);
    this.down.clear();
    this.touches.clear();
    this.touchSteer = 0;
    this.touchBoost = false;
    this.touchJump = false;
    this.jumpQueued = this.slipQueued = this.boostQueued = false;
  }

  private stickWas: Command | null = null;
  private stickAt = 0;

  /** The left stick walks through menus: one step at once, more while it is held. */
  private browse(x: number, y: number): void {
    const to: Command | null = Math.max(Math.abs(x), Math.abs(y)) < 0.55 ? null : Math.abs(y) >= Math.abs(x) ? (y < 0 ? 'up' : 'down') : x < 0 ? 'left' : 'right';
    const now = performance.now();
    if (to === null || this.capture) {
      this.stickWas = null;
      return;
    }
    if (to === this.stickWas && now < this.stickAt) return;
    this.stickAt = now + (to === this.stickWas ? 110 : 340);
    this.stickWas = to;
    this.padTouched();
    this.onCommand(to);
  }

  /** Rumble, if the last thing touched was a gamepad that can. Strong and weak motor, 0..1. */
  buzz(strong: number, weak: number, ms: number): void {
    if (!this.usingPad || !this.rumble) return;
    for (const pad of navigator.getGamepads?.() ?? []) {
      const motor = pad?.connected ? (pad.vibrationActuator as { playEffect?: (type: string, o: object) => Promise<unknown> } | null | undefined) : null;
      void motor?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => undefined);
    }
  }
  rumble = true;

  private padAt = -1;
  /** The pad in his hands: of several the one pressed last. Some dongles claim to be one as well, but hardly ever a standard one. */
  private pad(): Gamepad | null {
    let all: Gamepad[] = [];
    try {
      all = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => p?.connected === true);
    } catch {
      // A frame on somebody else's page may forbid it.
    }
    const real = all.filter((p) => p.mapping === 'standard');
    const list = real.length > 0 ? real : all;
    const busy = (p: Gamepad): boolean => p.buttons.some(pressed);
    const now = list.find((p) => p.index === this.padAt);
    const pad = (now && busy(now) ? now : list.find(busy)) ?? now ?? list[0] ?? null;
    this.padAt = pad?.index ?? -1;
    return pad;
  }

  /** Where the stick was when it last meant something. A worn one never quite comes back, and must not talk over a keyboard. */
  private stickFrom = 0;

  private padTouched(): void {
    this.usingPad = true;
    this.usingTouch = false;
  }

  /** Once per rendered frame: gamepad has no events. */
  poll(): void {
    this.stick = 0;
    const pad = this.pad();
    if (!pad) {
      // It is gone, with everything that was held down on it. The dream waits, nobody loses an eye to an empty battery.
      for (const c of this.down) if (c.startsWith('Pad')) this.down.delete(c);
      this.spent.clear();
      this.stickFrom = 0;
      const lost = this.usingPad;
      this.usingPad = false;
      if (lost && this.driving()) this.onCommand('pause');
      return;
    }
    if (!this.driving()) this.browse(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const raw = pad.axes[0] ?? 0;
    const mag = Math.abs(raw);
    if (mag > DEADZONE) this.stick = Math.sign(raw) * Math.min(1, (mag - DEADZONE) / (0.95 - DEADZONE));
    if (Math.abs(raw - this.stickFrom) > 0.15) {
      this.stickFrom = raw;
      if (mag > DEADZONE) this.padTouched();
    }
    pad.buttons.forEach((b, i) => {
      const code = `Pad${i}`;
      if (!pressed(b)) {
        this.down.delete(code);
        this.spent.delete(code);
        return;
      }
      if (this.down.has(code) || this.spent.has(code)) return;
      this.padTouched();
      this.onAnyKey();
      if (this.capture) {
        this.down.add(code);
        this.capture(code);
        return;
      }
      this.press(code);
      const menu = PAD_MENU[i];
      if (menu && !this.driving()) this.onCommand(menu);
      else this.command(code);
    });
  }

  /** Consumes the jump edge, so call once per simulation step. */
  take(): Controls {
    if (this.override) return this.override;
    let steer = clamp((this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + this.stick + this.touchSteer + (this.usingPad ? 0 : this.tilt.steer()), -1, 1);
    const jumpEdge = this.jumpQueued;
    this.jumpQueued = false;
    const slipEdge = this.slipQueued;
    this.slipQueued = false;
    if (slipEdge && this.slipSide !== 0) steer = this.slipSide;
    this.slipSide = 0;
    const boostEdge = this.boostQueued;
    this.boostQueued = false;
    return { steer, boost: this.held('boost') || this.touchBoost, boostEdge, jump: this.held('jump') || this.touchJump, jumpEdge, slipEdge, feel: this.feel };
  }
}

/** Menus keep these whatever the player has rebound, so nobody can lock themselves out. */
const MENU_KEYS: Record<string, Command | undefined> = {
  KeyT: 'retry', Escape: 'pause', Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Backspace: 'back', F3: 'debug', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Equal: 'closer', NumpadAdd: 'closer', Minus: 'further', NumpadSubtract: 'further',
};
const PAD_MENU: Record<number, Command | undefined> = { 0: 'confirm', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 9: 'pause', 7: 'closer', 6: 'further' };
