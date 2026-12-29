import { trail } from '../config/background.ts';
import type { Point } from './renderer.ts';

/** A line of ink that was drawn in one frame, in CSS pixels. */
export interface Stroke {
  readonly from: Point;
  readonly to: Point;
  /** The way of the brush up to here since the mouse came to the page, in pixels. */
  readonly travelled: number;
}

/** What the trail has to do in one frame. */
export interface Step {
  /** There was no ink on the screen before this frame. */
  readonly isFirst: boolean;
  readonly stroke: Stroke | null;
}

export interface Brush {
  /**
   * Moves the brush after the cursor. Null means that the mouse stands still and all the ink has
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
  let speedX = 0;
  let speedY = 0;
  let travelled = 0;
  /** Seconds until the last ink is gone. */
  let inkLeft = 0;

  /** A spring that never swings past the cursor. The exact solution, so it is the same at any FPS. */
  const follow = (from: Point, target: Point, delta: number): Point => {
    const stiffness = 1 / trail.smoothing;
    const rest = Math.exp(-stiffness * delta);
    const gapX = from.x - target.x;
    const gapY = from.y - target.y;
    const pullX = speedX + stiffness * gapX;
    const pullY = speedY + stiffness * gapY;
    speedX = (speedX - stiffness * pullX * delta) * rest;
    speedY = (speedY - stiffness * pullY * delta) * rest;
    return {
      x: target.x + (gapX + pullX * delta) * rest,
      y: target.y + (gapY + pullY * delta) * rest,
    };
  };

  const strokeTo = (pointer: Point | null, delta: number): Stroke | null => {
    const from = place;
    if (!pointer || !from) {
      // The mouse has come from outside the page: no line from the place where it left.
      place = pointer;
      speedX = speedY = 0;
      return null;
    }
    if (delta === 0) return null;
    if (Math.hypot(pointer.x - from.x, pointer.y - from.y) < trail.settled) {
      speedX = speedY = 0;
      return null;
    }
    place = follow(from, pointer, delta);
    travelled += Math.hypot(place.x - from.x, place.y - from.y);
    return { from, to: place, travelled };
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
