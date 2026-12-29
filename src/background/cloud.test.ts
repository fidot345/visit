import { describe, expect, it } from 'vitest';
import { cloud as config } from '../config/background.ts';
import { type Cloud, countFor, createCloud, valuesPerDot } from './cloud.ts';

type Scene = Parameters<Cloud['update']>[0];

const width = 1920;
const height = 1080;
const start: Scene = {
  width,
  height,
  time: 0,
  delta: 0,
  pointer: null,
  dotShare: 1,
  isStill: false,
};
const still: Scene = { ...start, isStill: true };

function dotsOf({ values }: Cloud, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const [x = 0, y = 0, radius = 0, opacity = 0] = values.slice(index * valuesPerDot);
    return { x, y, radius, opacity };
  });
}

/** Plays the cloud at 60 FPS and returns its dots at the end. */
function play(cloud: Cloud, from: number, seconds: number, scene: Partial<Scene> = {}) {
  let count = 0;
  for (let frame = 1; frame <= seconds * 60; frame += 1) {
    count = cloud.update({ ...start, ...scene, time: from + frame / 60, delta: 1 / 60 });
  }
  return dotsOf(cloud, count);
}

describe('the number of dots', () => {
  it('depends on the screen and the quality', () => {
    expect(countFor(1920, 1)).toBe(4000);
    expect(countFor(390, 1)).toBe(1200);
    expect(countFor(1920, 0.35)).toBe(1400);
    expect(createCloud().update(still)).toBe(4000);
    expect(createCloud().update({ ...still, width: 390 })).toBe(1200);
  });

  it('gets smaller softly when the quality gets lower', () => {
    const cloud = createCloud();
    expect(play(cloud, 0, 3)).toHaveLength(4000);

    const fading = play(cloud, 3, config.appear / 2, { dotShare: 0.35 });
    expect(fading).toHaveLength(4000);
    expect(play(cloud, 4, config.appear, { dotShare: 0.35 })).toHaveLength(1400);
  });
});

describe('the shape', () => {
  const cloud = createCloud();
  const dots = dotsOf(cloud, cloud.update(still));

  const rowAt = (y: number) =>
    dots
      .filter((dot) => Math.abs(dot.y / height - y) < 0.05)
      .map((dot) => dot.x / width)
      .sort((a, b) => a - b);

  it('gets wider down and to the right', () => {
    const rows = [0.4, 0.6, 0.8, 0.95].map(rowAt);
    const widths = rows.map((row) => (row.at(-1) ?? 0) - (row[0] ?? 0));
    const middles = rows.map((row) => row[Math.floor(row.length / 2)] ?? 0);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(middles).toEqual([...middles].sort((a, b) => a - b));
  });

  it('leaves the header free', () => {
    expect(Math.min(...dots.map(({ y }) => y))).toBeGreaterThan(0.25 * height);
  });

  it('has faint dots only, so the text over them is readable', () => {
    expect(Math.max(...dots.map(({ opacity }) => opacity))).toBeLessThanOrEqual(0.5);
  });
});

describe('the movement', () => {
  it('is slow and without jumps', () => {
    const cloud = createCloud();
    const before = play(cloud, 0, 5);
    const after = play(cloud, 5, 1);
    const paths = before
      .map(({ x, y, opacity }, index) => {
        const next = after[index];
        return { opacity, length: Math.hypot((next?.x ?? 0) - x, (next?.y ?? 0) - y) };
      })
      // A dot at the end of its way starts again from the top, where it is not seen.
      .filter(({ length }) => length < height / 2)
      .map(({ length }) => length);

    expect(paths.length).toBeGreaterThan(3900);
    expect(Math.max(...paths)).toBeLessThan(40);
    const average = paths.reduce((sum, path) => sum + path, 0) / paths.length;
    expect(average).toBeGreaterThan(2);
    expect(average).toBeLessThan(12);
  });

  it('is absent when animations are turned off', () => {
    const cloud = createCloud();
    const first = dotsOf(cloud, cloud.update(still));
    const later: Scene = { ...still, time: 30, delta: 1 / 60, pointer: { x: 1100, y: 800 } };
    expect(first).toHaveLength(4000);
    expect(dotsOf(cloud, cloud.update(later))).toEqual(first);
  });
});

describe('the cursor', () => {
  const pointer = { x: 1100, y: 800 };
  const near = (dots: readonly { x: number; y: number }[], radius: number) =>
    dots.filter(({ x, y }) => Math.hypot(x - pointer.x, y - pointer.y) < radius).length;

  it('makes the dots part and then they come back softly', () => {
    const cloud = createCloud();
    const free = createCloud();
    const before = near(play(free, 0, 5), 60);
    expect(before).toBeGreaterThan(20);

    expect(near(play(cloud, 0, 5, { pointer }), 60)).toBe(0);

    // Not at once, but in a few seconds they are where they would be without the cursor.
    const returning = play(cloud, 5, 0.2);
    expect(near(returning, 60)).toBeLessThan(before / 2);
    const back = play(cloud, 5.2, 5);
    const never = play(free, 5.2, 5);
    const distances = back.map(({ x, y }, index) =>
      Math.hypot(x - (never[index]?.x ?? 0), y - (never[index]?.y ?? 0)),
    );
    expect(Math.max(...distances)).toBeLessThan(0.5);
  });

  it('does not touch the dots that are far away', () => {
    const cloud = createCloud();
    const free = createCloud();
    const parted = play(cloud, 0, 2, { pointer: { x: 100, y: 100 } });
    expect(parted).toEqual(play(free, 0, 2));
  });
});
