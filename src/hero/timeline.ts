import { assembly } from '../config/motion.ts';
import type { Flight, Place } from './glyphs.ts';

/** Progress that trails the scroll: `lead` runs after the scroll and `value` runs after `lead`. */
export interface Trail {
  readonly lead: number;
  readonly value: number;
}

export const standAt = (progress: number): Trail => ({ lead: progress, value: progress });

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Part of the flight for a scroll position: 0 is the code, 1 is the finished M. */
export const progressAt = (scroll: number, screenHeight: number): number =>
  clamp(scroll / (assembly.flightScreens * screenHeight));

/**
 * Moves the trail on by the time that has passed. It starts softly, slows down softly and never runs
 * past the scroll it follows. This is the exact solution and not a step per frame, so the movement
 * is the same at any frame rate.
 */
export function follow({ lead, value }: Trail, target: number, seconds: number): Trail {
  const time = seconds / assembly.smoothing;
  const rest = Math.exp(-time);
  const gap = lead - target;
  const next = {
    lead: clamp(target + gap * rest),
    value: clamp(target + (value - target + gap * time) * rest),
  };
  const distance = Math.max(Math.abs(next.lead - target), Math.abs(next.value - target));
  return distance < assembly.settled ? standAt(target) : next;
}

const goldenRatio = 0.618034;

/** When each symbol sets off, in shares of the whole flight: a wave from left to right. */
export function planStarts(flights: readonly Flight[]): number[] {
  const { wave, waveTilt, waveScatter } = assembly;
  const xs = flights.map(({ code }) => code.x);
  const ys = flights.map(({ code }) => code.y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const width = Math.max(1, Math.max(...xs) - left);
  const height = Math.max(1, Math.max(...ys) - top);

  return flights.map(({ code }, index) => {
    const across = (code.x - left) / width;
    const down = (code.y - top) / height;
    const front = (across + waveTilt * down) / (1 + waveTilt);
    const scatter = (index * goldenRatio) % 1;
    return wave * clamp(front + (scatter - front) * waveScatter);
  });
}

/** How much of its own way a symbol has flown: it gains speed and lands softly, without a bounce. */
export function shareOf(start: number, progress: number): number {
  const time = clamp((progress - start) / (1 - assembly.wave));
  return time * time * time * (time * (6 * time - 15) + 10);
}

/** Exactly `from` at 0 and exactly `to` at 1. */
const mix = (from: number, to: number, share: number) => from * (1 - share) + to * share;

/** Where a symbol is on its way. `side` is 1 or -1: which way the path bends. */
export function placeAt({ code, mark }: Flight, share: number, side: number): Place {
  const bend = side * assembly.bend * 4 * share * (1 - share);
  return {
    x: mix(code.x, mark.x, share) - (mark.y - code.y) * bend,
    y: mix(code.y, mark.y, share) + (mark.x - code.x) * bend,
    width: mix(code.width, mark.width, share),
    height: mix(code.height, mark.height, share),
    lean: mix(code.lean, mark.lean, share),
    alpha: mix(code.alpha, mark.alpha, share),
  };
}
