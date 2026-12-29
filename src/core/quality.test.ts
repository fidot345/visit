import { expect, it } from 'vitest';
import { type QualityLevel, watchQuality } from './quality.ts';

type Watch = ReturnType<typeof watchQuality>;

/** Plays frames of the same length for some seconds and returns every level on the way. */
function play(watch: Watch, fps: number, seconds: number): QualityLevel[] {
  const seen: QualityLevel[] = [];
  for (let frame = 0; frame < fps * seconds; frame += 1) {
    const level = watch(1 / fps);
    if (seen.at(-1) !== level) seen.push(level);
  }
  return seen;
}

it.each([60, 75, 144])('stays high at %i FPS', (fps) => {
  expect(play(watchQuality(), fps, 60)).toEqual(['high']);
});

it('goes down step by step on a slow device and stays there', () => {
  const watch = watchQuality();
  expect(play(watch, 30, 10)).toEqual(['high', 'medium', 'low']);
  expect(play(watch, 30, 60)).toEqual(['low']);
});

it('stops at the first level that is fast enough', () => {
  const watch = watchQuality();
  play(watch, 40, 3.5);
  expect(play(watch, 60, 5)).toEqual(['medium']);
});

it('ignores one long frame and the loading of the page', () => {
  const watch = watchQuality();
  expect(play(watch, 20, 1)).toEqual(['high']);
  play(watch, 60, 3);
  watch(0.1);
  expect(play(watch, 60, 5)).toEqual(['high']);
});

it('goes back up when the device is fast again', () => {
  const watch = watchQuality();
  play(watch, 30, 10);
  expect(play(watch, 60, 40)).toEqual(['low', 'medium', 'high']);
});

it('does not switch back and forth when a level is too much', () => {
  const watch = watchQuality();
  let level: QualityLevel = 'high';
  let switches = 0;
  // A device that holds 60 FPS on medium but never on high, for ten minutes.
  for (let seconds = 0; seconds < 600;) {
    const delta: number = level === 'high' ? 1 / 40 : 1 / 60;
    seconds += delta;
    const next = watch(delta);
    if (next !== level) switches += 1;
    level = next;
  }
  expect(level).toBe('medium');
  expect(switches).toBeLessThanOrEqual(3);
});
