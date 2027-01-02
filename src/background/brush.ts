import { trail } from '../config/background.ts';
import type { Point } from './renderer.ts';

/** A line of ink that was drawn in one frame, in CSS pixels. */
export interface Stroke {
  readonly from: Point;
  readonly to: Point;
  /** How much ink it leaves, from 0 to 1. Less only after the mouse has been still or very slow. */
  readonly strength: number;
}

/** What the trail has to do in one frame. */
export interface Step {
  /** There was no ink on the screen before this frame. */
  readonly isFirst: boolean;
  readonly stroke: Stroke | null;
}

export interface Brush {
  /**
   * Moves the brush to the cursor. Null means that the mouse stands still and all the ink has
   * faded, so there is nothing to compute.
   */
  update(pointer: Point | null, delta: number): Step | null;
}

/** How ink gets thinner in a frame: `ink * keep - loss`. After `trail.fade` seconds nothing is left. */
export function fadeOver(delta: number): { keep: number; loss: number } {
  const keep = Math.exp((-trail.fadeBend * delta) / trail.fade);
  return { keep, loss: (1 - keep) / (Math.exp(trail.fadeBend) - 1) };
}

export function createBrush(): Brush {
  let place: Point | null = null;
  let strength = 0;
  /** Seconds until the last ink is gone. */
  let inkLeft = 0;

  const strokeTo = (pointer: Point | null, delta: number): Stroke | null => {
    const from = place;
    strength *= Math.exp(-delta / trail.press.release);
    if (!pointer || !from) {
      // The mouse has come from outside the page: no line from the place where it left.
      place = pointer;
      return null;
    }
    if (delta === 0) return null;
    const length = Math.hypot(pointer.x - from.x, pointer.y - from.y);
    if (length < trail.shortest) return null;
    // Right to the cursor and not softly after it: any smoothing here is seen as a lag.
    place = pointer;
    strength = Math.min(1, strength + length / trail.press.distance);
    return { from, to: place, strength };
  };

  return {
    update(pointer, delta) {
      const stroke = strokeTo(pointer, delta);
      const isFirst = inkLeft <= 0;
      inkLeft = stroke ? trail.fade : inkLeft - delta;
      return inkLeft > 0 ? { isFirst, stroke } : null;
    },
  };
}
