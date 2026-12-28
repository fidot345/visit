import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { longestBreak } from '../data/code/longest-break.ts';

const folder = 'src/data/code';
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const token = (name: string): number =>
  Number(new RegExp(`--${name}:\\s*(\\d+);`).exec(tokens)?.[1]);

it.each(readdirSync(folder))('%s fits the grid of the first screen', (file) => {
  const lines = readFileSync(`${folder}/${file}`, 'utf8').trimEnd().split('\n');

  expect(lines.length).toBeGreaterThanOrEqual(25);
  expect(lines.length).toBeLessThanOrEqual(token('code-lines'));
  expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(token('code-columns'));
});

describe('longestBreak really works', () => {
  const day = { start: 9, end: 18 };

  it.each([
    ['a free day', [], { start: 9, end: 18 }],
    ['before the first meeting', [{ start: 14, end: 17 }], { start: 9, end: 14 }],
    [
      'between unsorted and overlapping meetings',
      [
        { start: 15, end: 17 },
        { start: 9, end: 12 },
        { start: 10, end: 11 },
      ],
      { start: 12, end: 15 },
    ],
    ['after the last meeting', [{ start: 8, end: 13 }], { start: 13, end: 18 }],
    ['meetings outside the day', [{ start: 19, end: 20 }], { start: 9, end: 18 }],
    ['no gap at all', [{ start: 8, end: 20 }], { start: 9, end: 9 }],
  ])('%s', (_, meetings, expected) => {
    expect(longestBreak(day, meetings)).toEqual(expected);
  });
});
