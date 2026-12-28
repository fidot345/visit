import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { longestBreak } from '../data/code/longest-break.ts';
import { runTasks } from '../data/code/run-tasks.ts';
import { springPath } from '../data/code/spring-path.ts';

const folder = 'src/data/code';
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const token = (name: string): number =>
  Number(new RegExp(`--${name}:\\s*(\\d+);`).exec(tokens)?.[1]);

it.each(readdirSync(folder))('%s fills its column of the first screen', (file) => {
  const lines = readFileSync(`${folder}/${file}`, 'utf8').trimEnd().split('\n');

  expect(lines).toHaveLength(token('code-lines'));
  expect(Math.max(...lines.map((line) => line.length))).toBe(token('code-columns'));
});

describe('longestBreak really works', () => {
  const day = { from: 9, to: 18 };

  it.each([
    ['a free day', [], { from: 9, to: 18 }],
    ['before the first meeting', [{ from: 14, to: 17 }], { from: 9, to: 14 }],
    [
      'between unsorted and overlapping meetings',
      [
        { from: 15, to: 17 },
        { from: 9, to: 12 },
        { from: 10, to: 11 },
      ],
      { from: 12, to: 15 },
    ],
    ['after the last meeting', [{ from: 8, to: 13 }], { from: 13, to: 18 }],
    ['meetings outside the day', [{ from: 19, to: 20 }], { from: 9, to: 18 }],
    ['no gap at all', [{ from: 8, to: 20 }], { from: 9, to: 9 }],
  ])('%s', (_, meetings, expected) => {
    expect(longestBreak(day, meetings)).toEqual(expected);
  });
});

describe('runTasks really works', () => {
  it('keeps the order of results, the limit and the progress', async () => {
    let running = 0;
    let most = 0;
    const progress: number[] = [];
    const tasks = [30, 5, 20, 10].map((delay) => async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, delay));
      running -= 1;
      return delay;
    });

    const results = await runTasks(tasks, 2, (share) => progress.push(share));

    expect(results).toEqual([30, 5, 20, 10]);
    expect(most).toBe(2);
    expect(progress).toEqual([0.25, 0.5, 0.75, 1]);
  });

  it('has nothing to do without tasks', async () => {
    expect(await runTasks([], 3, () => undefined)).toEqual([]);
  });
});

describe('springPath really works', () => {
  it('gives one position per frame and comes to rest at 1', () => {
    const path = springPath({ stiffness: 120, damping: 14, mass: 1 }, 180);

    expect(path).toHaveLength(180);
    expect(path[0]).toBeGreaterThan(0);
    expect(path.at(-1)).toBeCloseTo(1, 3);
  });

  it('a weak damping overshoots, a strong one does not', () => {
    const highest = (damping: number) =>
      Math.max(...springPath({ stiffness: 120, damping, mass: 1 }, 300));

    expect(highest(4)).toBeGreaterThan(1.2);
    expect(highest(30)).toBeLessThanOrEqual(1);
  });
});
