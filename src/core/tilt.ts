import { clamp } from './math';

type Asking = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** A phone or tablet. iPads call themselves Macs, but no Mac has a touch screen. */
export const handheld = (): boolean => navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;

/** Straight ahead is however the phone was held at the start, within reason: nobody starts a drive at a right angle. */
const REST_MOST = 32;
const DEAD = 1.3;
/** Degrees to full lock. */
const LOCK = 21;

/**
 * Which way is up, in the axes of the screen: x to the right, y to the top, z out of it. From the angles of a `deviceorientation`
 * event (rotations about z, x and y, in that order) and the angle the picture is turned by. Unlike the angles themselves
 * this has no jump anywhere, however the phone is held, upright, flat on the knees or over the face in bed.
 */
export function upOf(beta: number, gamma: number, screen: number): [x: number, y: number, z: number] {
  const [b, g, a] = [beta, gamma, screen].map((d) => (d * Math.PI) / 180) as [number, number, number];
  const x = -Math.cos(b) * Math.sin(g);
  const y = Math.sin(b);
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), Math.cos(b) * Math.cos(g)];
}

/** How far it leans to the right, in degrees, as one turns a steering wheel. Works leaning back as well, only a little lighter. */
export function leanOf(up: readonly [number, number, number]): number {
  return (Math.atan2(-up[0], Math.hypot(up[1], up[2] * 0.4)) * 180) / Math.PI;
}

/** Steering by leaning the phone. */
export class Tilt {
  /** Wanted by the player. */
  wanted = false;
  /** 1 is normal, more is quicker. */
  feel = 1;
  private lean = 0;
  private rest = 0;
  private settling = 0;
  /** When the sensor last spoke. It is silent while nothing moves, so silence means nothing. */
  private heard = 0;
  private listening = false;

  /** The sensor answers, and steering by it is wanted. */
  get on(): boolean {
    return this.wanted && this.heard > 0;
  }

  /**
   * Starts listening. iPhones and iPads ask the player first, and only as the direct answer to a tap. Resolves to whether the
   * sensor may be used; whether there is one shows when it speaks.
   */
  async allow(): Promise<boolean> {
    const D = (globalThis as { DeviceOrientationEvent?: Asking }).DeviceOrientationEvent;
    if (!D) return false;
    try {
      if (D.requestPermission && (await D.requestPermission()) !== 'granted') return false;
    } catch {
      // Not the answer to a tap. The next one will do.
      return false;
    }
    if (!this.listening) addEventListener('deviceorientation', this.hear);
    this.listening = true;
    return true;
  }

  private hear = (e: DeviceOrientationEvent): void => {
    if (e.beta === null || e.gamma === null) return;
    const old = globalThis as { orientation?: number };
    const lean = leanOf(upOf(e.beta, e.gamma, old.orientation ?? screen.orientation?.angle ?? 0));
    const now = performance.now();
    // Sensors tremble. Sixty times a second this is smooth and still under two frames late.
    // A phone at rest says nothing for up to ten seconds, so its first word may come long after the start: that is straight ahead then.
    if (this.heard === 0) this.rest = clamp(lean, -REST_MOST, REST_MOST);
    this.lean = this.heard === 0 ? lean : this.lean + (lean - this.lean) * 0.55;
    this.heard = now;
    if (now < this.settling) this.rest += (clamp(lean, -REST_MOST, REST_MOST) - this.rest) * 0.3;
  };

  /** The way it is held now is straight ahead. */
  centre(): void {
    this.rest = clamp(this.lean, -REST_MOST, REST_MOST);
    this.settling = performance.now() + 350;
  }

  /** -1 to 1, fine around the middle. */
  steer(): number {
    if (!this.on) return 0;
    const d = this.lean - this.rest;
    const far = Math.max(0, Math.abs(d) - DEAD) / (LOCK / this.feel - DEAD);
    return Math.sign(d) * Math.min(1, far * 0.72 + far * far * 0.28);
  }
}
