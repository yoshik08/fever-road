import { clamp } from './math';

/** Exactly what one simulation step sees. */
export interface Controls {
  steer: number;
  boost: boolean;
  /** Jump is held. */
  jump: boolean;
  /** Jump went down since the last step. */
  jumpEdge: boolean;
}

export type Command = 'restart' | 'pause' | 'confirm' | 'back' | 'debug' | 'up' | 'down' | 'left' | 'right' | 'retry' | 'photo';

const DEADZONE = 0.18;

/** Collects keyboard, gamepad and touch into three verbs. */
export class Input {
  readonly keys = new Set<string>();
  private jumpQueued = false;
  private padJump = false;
  private padButtons: boolean[] = [];
  private touchSteer = 0;
  private touchBoost = false;
  private touchJump = false;
  private touches = new Map<number, { x: number; y: number; t: number; side: number; boost: boolean }>();
  /** Set by tests and by the title screen. */
  override: Controls | null = null;
  usingTouch = false;
  onCommand: (c: Command) => void = () => {};
  onAnyKey: (e: Event) => void = () => {};
  onType: (ch: string) => void = () => {};
  /** While a text field has focus the game must not eat keys. */
  typing = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      this.onAnyKey(e);
      if (this.typing) return;
      // Enter and Space must not also press the focused button by themselves.
      if (/^(Arrow|Space|Enter|NumpadEnter|F3)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') this.jumpQueued = true;
      if (e.key.length === 1) this.onType(e.key.toLowerCase());
      const cmd = KEY_COMMANDS[e.code];
      if (cmd) this.onCommand(cmd);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    surface.addEventListener('pointerdown', (e) => {
      this.onAnyKey(e);
      if (e.pointerType !== 'touch') return;
      this.usingTouch = true;
      const side = e.clientX < innerWidth / 2 ? -1 : 1;
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), side, boost: false });
      this.readTouches();
    });
    surface.addEventListener('pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      const dy = e.clientY - t.y;
      if (dy < -46) {
        // Swipe up jumps, swipe down (and hold) boosts.
        this.jumpQueued = true;
        this.touchJump = true;
        t.y = e.clientY;
      } else if (dy > 46) {
        t.boost = true;
        t.y = e.clientY;
      }
      t.x = e.clientX;
      this.readTouches();
    });
    const end = (e: PointerEvent): void => {
      this.touches.delete(e.pointerId);
      this.touchJump = false;
      this.readTouches();
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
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
    this.touchBoost = boost || (left && right);
    this.touchSteer = left && right ? 0 : clamp(steer, -1, 1);
  }

  clear(): void {
    this.keys.clear();
    this.touches.clear();
    this.touchSteer = 0;
    this.touchBoost = false;
    this.touchJump = false;
    this.jumpQueued = false;
  }

  /** Once per rendered frame: gamepad has no events. */
  poll(): void {
    this.padSteer = 0;
    this.padBoost = false;
    this.padHeld = false;
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (!pad?.connected) continue;
      const raw = pad.axes[0] ?? 0;
      const mag = Math.abs(raw);
      if (mag > DEADZONE) this.padSteer = Math.sign(raw) * Math.pow((mag - DEADZONE) / (1 - DEADZONE), 1.35);
      const down = (i: number): boolean => pad.buttons[i]?.pressed ?? false;
      if (down(14)) this.padSteer = -1;
      if (down(15)) this.padSteer = 1;
      this.padBoost = down(7) || down(2) || down(5) || (pad.buttons[7]?.value ?? 0) > 0.25;
      const jump = down(0) || down(1);
      if (jump && !this.padJump) this.jumpQueued = true;
      this.padJump = jump;
      this.padHeld = jump;
      const edge = (i: number, c: Command): void => {
        if (down(i) && !this.padButtons[i]) this.onCommand(c);
      };
      edge(0, 'confirm');
      edge(9, 'pause');
      edge(8, 'restart');
      edge(3, 'restart');
      edge(12, 'up');
      edge(13, 'down');
      edge(14, 'left');
      edge(15, 'right');
      this.padButtons = pad.buttons.map((b) => b.pressed);
      break;
    }
  }
  private padSteer = 0;
  private padBoost = false;
  private padHeld = false;

  /** Consumes the jump edge, so call once per simulation step. */
  take(): Controls {
    if (this.override) return this.override;
    const k = this.keys;
    const l = k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0;
    const r = k.has('ArrowRight') || k.has('KeyD') ? 1 : 0;
    const steer = clamp(r - l + this.padSteer + this.touchSteer, -1, 1);
    const jump = k.has('Space') || k.has('ArrowUp') || k.has('KeyW') || this.padHeld || this.touchJump;
    const boost =
      k.has('ShiftLeft') || k.has('ShiftRight') || k.has('ArrowDown') || k.has('KeyS') || k.has('KeyX') || this.padBoost || this.touchBoost;
    const jumpEdge = this.jumpQueued;
    this.jumpQueued = false;
    return { steer, boost, jump, jumpEdge };
  }
}

const KEY_COMMANDS: Record<string, Command | undefined> = {
  KeyR: 'restart',
  KeyT: 'retry',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'confirm',
  Backspace: 'back',
  F3: 'debug',
  F9: 'photo',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};
