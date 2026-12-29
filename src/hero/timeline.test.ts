import { describe, expect, it } from 'vitest';
import { assembly } from '../config/motion.ts';
import type { Flight, Place } from './glyphs.ts';
import {
  follow,
  placeAt,
  planStarts,
  progressAt,
  shareOf,
  standAt,
  type Trail,
} from './timeline.ts';

const steps = (count: number) => Array.from({ length: count + 1 }, (_, index) => index / count);

/** Code in rows of 40 symbols and an M place for each, with numbers that do not add up evenly. */
const flights = Array.from({ length: 1000 }, (_, index): Flight => {
  const code: Place = {
    x: 36.1 + (index % 40) * 14.7,
    y: 140.3 + Math.floor(index / 40) * 33.9,
    width: 11.3,
    height: 18.1,
    lean: 0,
    alpha: index % 7 === 0 ? 0 : 1,
  };
  const mark: Place = {
    x: 957.7 - (index % 31) * 13.3,
    y: 162.9 + (index % 57) * 12.7,
    width: 14.1,
    height: 19.7,
    lean: -0.28 + (index % 5) * 0.14,
    alpha: index % 11 === 0 ? 0 : 1,
  };
  return { char: 'a', isKeyword: false, code, mark };
});
const starts = planStarts(flights);

function placesAt(progress: number): Place[] {
  return flights.map((flight, index) =>
    placeAt(flight, shareOf(starts[index] ?? NaN, progress), index % 2 === 0 ? 1 : -1),
  );
}

/** The trail after every frame of the given length, while the target may change with time. */
function run(from: Trail, target: (time: number) => number, seconds: number, rate: number) {
  const trails: Trail[] = [];
  let trail = from;
  for (let frame = 1; frame <= Math.round(seconds * rate); frame += 1) {
    trail = follow(trail, target((frame - 1) / rate), 1 / rate);
    trails.push(trail);
  }
  return trails;
}

/** Seconds until the trail stands exactly on the target. */
function restTime(from: number, target: number): number {
  const trails = run(standAt(from), () => target, 5, 240);
  return (trails.findIndex(({ lead, value }) => lead === target && value === target) + 1) / 240;
}

describe('the flight of a symbol', () => {
  it('begins exactly in the code and ends exactly in the M', () => {
    expect(placesAt(0)).toEqual(flights.map(({ code }) => code));
    expect(placesAt(1)).toEqual(flights.map(({ mark }) => mark));
  });

  it('is a wave: symbols set off one after another and all of them arrive', () => {
    expect(Math.min(...starts)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...starts)).toBeLessThanOrEqual(assembly.wave);

    // The left third of the code is on its way before the right third.
    const averageStart = (isInside: (x: number) => boolean) => {
      const chosen = starts.filter((_, index) => isInside(flights[index]?.code.x ?? 0));
      return chosen.reduce((sum, start) => sum + start, 0) / chosen.length;
    };
    const wayBetween = averageStart((x) => x > 420) - averageStart((x) => x < 230);
    expect(wayBetween).toBeGreaterThan(assembly.wave / 4);
  });

  it('gains speed and lands softly, without going back', () => {
    const shares = steps(200).map((time) => shareOf(0, time * (1 - assembly.wave)));
    const speeds = shares.slice(1).map((share, index) => share - (shares[index] ?? 0));

    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0);
    expect(speeds.at(0)).toBeLessThan(0.0001);
    expect(speeds.at(-1)).toBeLessThan(0.0001);
  });

  it('stays between its ends for any progress', () => {
    for (const progress of [-1, -0.001, ...steps(50), 1.001, 2]) {
      for (const start of starts) {
        const share = shareOf(start, progress);
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe.each([667, 768, 1080, 1440])('the scroll on a screen %i px high', (height) => {
  const length = assembly.flightScreens * height;
  const inCode = flights.map(({ code }) => code);
  const inMark = flights.map(({ mark }) => mark);
  /** Places of the symbols when the picture has caught up with the scroll. */
  const restAt = (from: number, scroll: number) => {
    const target = progressAt(scroll, height);
    return placesAt(run(standAt(from), () => target, 3, 60).at(-1)?.value ?? NaN);
  };

  it('leaves every symbol exactly in the code at its beginning', () => {
    expect(restAt(1, 0)).toEqual(inCode);
    expect(restAt(1, -50)).toEqual(inCode);
  });

  it('brings every symbol exactly to the M at its end and keeps it there', () => {
    expect(restAt(0, length)).toEqual(inMark);
    expect(restAt(0, length + assembly.holdScreens * height)).toEqual(inMark);
  });

  it('is used from the first pixel to the last', () => {
    expect(progressAt(1, height)).toBeGreaterThan(0);
    expect(progressAt(length / 2, height)).toBeCloseTo(0.5, 10);
    expect(progressAt(length - 1, height)).toBeLessThan(1);
  });
});

describe('the trail behind the scroll', () => {
  it('never leaves the range, however the scroll jumps', () => {
    const jumps = [1, 0, 1, 0.98, 0.02, 0, 0.5, 1, 0.999, 0];
    const target = (time: number) => jumps[Math.floor(time / 0.07) % jumps.length] ?? 0;
    for (const rate of [24, 60, 144, 1000]) {
      for (const { lead, value } of run(standAt(0), target, 3, rate)) {
        expect(Math.min(lead, value)).toBeGreaterThanOrEqual(0);
        expect(Math.max(lead, value)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('goes the same way at 60 and at 144 Hz', () => {
    // Both rates have a frame every 1/12 s: the scroll changes there and the trails are compared.
    const target = (time: number) => (Math.floor(time * 12 + 0.001) % 6 < 3 ? 0.8 : 0.1);
    const slow = run(standAt(0), target, 1, 60).filter((_, index) => index % 5 === 4);
    const fast = run(standAt(0), target, 1, 144).filter((_, index) => index % 12 === 11);

    expect(slow).toHaveLength(12);
    for (const [index, { lead, value }] of slow.entries()) {
      expect(fast[index]?.lead).toBeCloseTo(lead, 10);
      expect(fast[index]?.value).toBeCloseTo(value, 10);
    }
  });

  it('starts softly and does not run past the scroll', () => {
    const values = run(standAt(0), () => 1, 1.5, 144).map(({ value }) => value);
    const speeds = values.map((value, index) => value - (values[index - 1] ?? 0));

    expect(speeds[0]).toBeLessThan(Math.max(...speeds) / 5);
    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0);
  });

  it('comes to rest exactly where the scroll is', () => {
    const notch = progressAt(100, 1080);

    // One notch of the wheel fades out for about a second, the longest scroll within 1.5 seconds.
    expect(restTime(0.5, 0.5 + notch)).toBeGreaterThan(0.8);
    expect(restTime(0.5, 0.5 + notch)).toBeLessThan(1.2);
    expect(restTime(0, 1)).toBeLessThan(1.5);
    expect(restTime(1, 0)).toBeLessThan(1.5);
    expect(follow(standAt(0.3), 0.3, 1 / 60)).toEqual(standAt(0.3));
  });
});
