import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cutMark, fitMark, parseMark } from './mark.ts';

const mark = parseMark(readFileSync('src/ui/mark.svg', 'utf8'));

describe('parseMark', () => {
  it('reads all corners of the logo', () => {
    expect(mark).toHaveLength(13);
    expect(mark.slice(0, 4)).toEqual([
      { x: 0, y: 28 },
      { x: 6.75, y: 4 },
      { x: 11.75, y: 4 },
      { x: 16, y: 19.111 },
    ]);
    expect(mark.at(-1)).toEqual({ x: 5, y: 28 });
  });

  it('refuses shapes it cannot follow exactly', () => {
    expect(() => parseMark('<path d="M0 0C1 1 2 2 3 3Z"/>')).toThrow('straight lines');
    expect(() => parseMark('<svg/>')).toThrow('no path');
  });
});

it('fitMark puts the letter into the centre without changing its proportions', () => {
  const xs = (points: typeof mark) => points.map(({ x }) => x);
  const ys = (points: typeof mark) => points.map(({ y }) => y);

  const wide = fitMark(mark, { x: 100, y: 50, width: 2000, height: 240 });
  expect([Math.min(...ys(wide)), Math.max(...ys(wide))]).toEqual([50, 290]);
  expect([Math.min(...xs(wide)), Math.max(...xs(wide))]).toEqual([940, 1260]);

  const narrow = fitMark(mark, { x: 0, y: 0, width: 320, height: 1000 });
  expect([Math.min(...xs(narrow)), Math.max(...xs(narrow))]).toEqual([0, 320]);
  expect([Math.min(...ys(narrow)), Math.max(...ys(narrow))]).toEqual([380, 620]);
});

it('cutMark follows the strokes: two tops, four strokes, three feet', () => {
  const rows = cutMark(mark, 24, 0);
  const inRow = (row: number) =>
    rows.filter(({ middle }) => Math.abs(middle - (4.5 + row)) < 0.001).length;

  expect([inRow(0), inRow(12), inRow(23)]).toEqual([2, 4, 3]);
  expect(rows[0]?.left.slope).toBeCloseTo(-0.28125);
  expect(rows[0]?.right.slope).toBeCloseTo(0.28125, 4);
});
