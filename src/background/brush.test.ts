import { describe, expect, it } from 'vitest';
import { trail } from '../config/background.ts';
import { type Brush, createBrush, fadeOver, type Step } from './brush.ts';
import type { Point } from './renderer.ts';

const start = { x: 200, y: 300 };
const end = { x: 1400, y: 800 };

/** Keeps the mouse in one place for some seconds and returns every step on the way. */
function wait(brush: Brush, pointer: Point | null, seconds: number, fps = 60): (Step | null)[] {
  return Array.from({ length: Math.round(seconds * fps) }, () => brush.update(pointer, 1 / fps));
}

/** Moves the mouse from the start to the end in a straight line. */
function sweep(brush: Brush, seconds: number, fps = 60): (Step | null)[] {
  const frames = Math.round(seconds * fps);
  brush.update(start, 1 / fps);
  return Array.from({ length: frames }, (_, index) => {
    const share = (index + 1) / frames;
    const x = start.x + (end.x - start.x) * share;
    const y = start.y + (end.y - start.y) * share;
    return brush.update({ x, y }, 1 / fps);
  });
}

const strokesOf = (steps: readonly (Step | null)[]) =>
  steps.flatMap((step) => (step?.stroke ? [step.stroke] : []));

describe('the ink', () => {
  it.each([30, 60, 144])('is gone after the same time at %i FPS', (fps) => {
    const { keep, loss } = fadeOver(1 / fps);
    let ink = 1;
    let seconds = 0;
    while (ink > 0 && seconds < 60) {
      ink = Math.max(0, ink * keep - loss);
      seconds += 1 / fps;
    }
    expect(Math.abs(seconds - trail.fade)).toBeLessThanOrEqual(1.01 / fps);
  });
});

describe('the computing', () => {
  it('does not start until the mouse moves', () => {
    const brush = createBrush();
    expect(wait(brush, null, 1).every((step) => step === null)).toBe(true);
    expect(wait(brush, start, 1).every((step) => step === null)).toBe(true);
  });

  it('goes on while the mouse moves and stops when the ink is gone', () => {
    const brush = createBrush();
    expect(sweep(brush, 1).every((step) => step !== null)).toBe(true);

    const after = wait(brush, end, 10);
    const last = after.findLastIndex((step) => step?.stroke);
    const stop = after.indexOf(null);
    expect((stop - last) / 60).toBeCloseTo(trail.fade, 1);
    // Once stopped, it stays so.
    expect(after.slice(stop).every((step) => step === null)).toBe(true);
    // The ink catches up with the cursor soon and does not creep to it for seconds.
    expect(last / 60).toBeLessThan(12 * trail.smoothing);
  });

  it('stops after the mouse has left the page too', () => {
    const brush = createBrush();
    sweep(brush, 1);
    const after = wait(brush, null, trail.fade + 1);
    expect(strokesOf(after)).toEqual([]);
    expect(after[0]).not.toBeNull();
    expect(after.at(-1)).toBeNull();
  });

  it('starts from a clean page every time', () => {
    const brush = createBrush();
    for (let visit = 0; visit < 2; visit += 1) {
      const steps = sweep(brush, 1);
      expect(steps.map((step) => step?.isFirst)).toEqual(steps.map((_, index) => index === 0));
      wait(brush, end, trail.fade + 2);
      // The mouse comes back to where the next movement begins.
      wait(brush, null, 0.1);
    }
  });
});

describe('the path', () => {
  it('trails the cursor, comes to it softly and never runs past it', () => {
    const brush = createBrush();
    brush.update(start, 1 / 60);
    const strokes = strokesOf(wait(brush, end, 3));
    const lengths = strokes.map(({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y));

    const xs = strokes.map(({ to }) => to.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(Math.max(...xs)).toBeLessThanOrEqual(end.x);
    expect(end.x - (xs.at(-1) ?? 0)).toBeLessThan(1);

    const fastest = lengths.indexOf(Math.max(...lengths));
    expect(fastest).toBeGreaterThan(0);
    expect(lengths.at(-1)).toBeLessThan(1);
  });

  it('has no gaps', () => {
    const strokes = strokesOf(sweep(createBrush(), 1));
    expect(strokes[0]?.from).toEqual(start);
    strokes.slice(1).forEach(({ from }, index) => {
      expect(from).toEqual(strokes[index]?.to);
    });
  });

  it('is the same at any frame rate', () => {
    const [slow, fast] = [30, 144].map((fps) => {
      const brush = createBrush();
      brush.update(start, 1 / fps);
      return strokesOf(wait(brush, end, 0.5, fps)).at(-1);
    });
    if (!slow || !fast) throw new Error('No strokes');
    expect(slow.to.x).toBeCloseTo(fast.to.x, 3);
    expect(slow.to.y).toBeCloseTo(fast.to.y, 3);
    expect(slow.travelled).toBeCloseTo(fast.travelled, 3);
  });

  it('has no line from where the mouse left the page to where it came back', () => {
    const brush = createBrush();
    sweep(brush, 0.5);
    wait(brush, null, 0.2);
    expect(strokesOf(wait(brush, start, 1))).toEqual([]);
  });

  it('does not move while the page is only drawn again', () => {
    const brush = createBrush();
    sweep(brush, 0.5);
    expect(brush.update(start, 0)?.stroke).toBeNull();
  });
});
