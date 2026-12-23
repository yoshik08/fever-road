/** Everything the player may put on another key. Menus themselves always listen to arrows, Enter and Escape. */
export const ACTIONS = ['left', 'right', 'jump', 'boost', 'slip', 'restart', 'pause', 'photo'] as const;
export type Action = (typeof ACTIONS)[number];
/** Three keys or mouse buttons, any of which works, then one gamepad button. '' is an empty slot. */
export type Bindings = Record<Action, string[]>;
export const PAD_SLOT = 3;

export const ACTION_NAMES: Record<Action, string> = {
  left: 'Steer left', right: 'Steer right', jump: 'Jump', boost: 'Boost', slip: 'Slip', restart: 'Start over', pause: 'Pause', photo: 'Photograph',
};

export const defaultBindings = (): Bindings => ({
  left: ['ArrowLeft', 'KeyA', '', 'Pad14'],
  right: ['ArrowRight', 'KeyD', '', 'Pad15'],
  jump: ['Space', 'ArrowUp', 'Mouse0', 'Pad0'],
  boost: ['Shift', 'Mouse2', 'ArrowDown', 'Pad7'],
  slip: ['KeyE', 'Control', 'Mouse1', 'Pad2'],
  restart: ['KeyR', '', '', 'Pad3'],
  pause: ['KeyP', '', '', 'Pad9'],
  photo: ['F9', '', '', ''],
});

/** Left and right Shift are one key to everybody but the browser. */
export const codeOf = (e: KeyboardEvent): string => e.code.replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');

/** Keys that keep their fixed job and cannot be given away. */
export const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'F3', 'F5', 'F11', 'F12', 'Meta', 'Tab']);

/** Whatever was saved, the result always has the right shape. */
export function cleanBindings(raw: unknown): Bindings {
  const out = defaultBindings();
  if (typeof raw !== 'object' || raw === null) return out;
  for (const a of ACTIONS) {
    const list = (raw as Record<string, unknown>)[a];
    if (Array.isArray(list)) out[a] = Array.from({ length: 4 }, (_, i) => (typeof list[i] === 'string' ? (list[i] as string) : ''));
  }
  return out;
}

const NAMES: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Backspace: 'Backspace', CapsLock: 'Caps Lock', Backquote: '`',
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', WheelUp: 'Wheel up', WheelDown: 'Wheel down',
  Pad0: 'A', Pad1: 'B', Pad2: 'X', Pad3: 'Y', Pad4: 'LB', Pad5: 'RB', Pad6: 'LT', Pad7: 'RT', Pad8: 'View', Pad9: 'Menu', Pad10: 'L stick', Pad11: 'R stick', Pad12: 'Pad ↑', Pad13: 'Pad ↓', Pad14: 'Pad ←', Pad15: 'Pad →',
};
let layout: Map<string, string> | null = null;
// On a French or German keyboard, KeyA is not the key that says A.
void (navigator as unknown as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => (layout = m), () => undefined);

export function labelOf(code: string): string {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code] as string;
  const own = layout?.get(code);
  if (own) return own.toUpperCase();
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}

/** "Shift or Right click", for sentences. */
export function spoken(b: Bindings, a: Action, pad: boolean): string {
  if (pad && b[a][PAD_SLOT]) return labelOf(b[a][PAD_SLOT] as string);
  const list = b[a].slice(0, PAD_SLOT).filter(Boolean).slice(0, 2).map(labelOf);
  return list.length ? list.join(' or ') : '(no key set)';
}
