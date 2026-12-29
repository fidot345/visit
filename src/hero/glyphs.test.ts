import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { markVariants } from '../config/motion.ts';
import { type Ink, type Place, placeCode, planFlights } from './glyphs.ts';
import { fitMark, parseMark, type Point } from './mark.ts';

const mark = parseMark(readFileSync('src/ui/mark.svg', 'utf8'));
const snippets = readdirSync('src/data/code').map((file) =>
  readFileSync(`src/data/code/${file}`, 'utf8').trimEnd(),
);

/** Stands in for the font: low letters, tall letters, brackets and tiny signs. */
function inkFor(char: string): Ink {
  if (/[.,:;'-]/.test(char)) return { left: 0.22, top: -0.3, width: 0.16, height: 0.2 };
  if (/[(){}[\]]/.test(char)) return { left: 0.15, top: -0.83, width: 0.3, height: 1 };
  if (/[acemnorsuvwxz]/.test(char)) return { left: 0.07, top: -0.55, width: 0.46, height: 0.55 };
  return { left: 0.07, top: -0.73, width: 0.46, height: 0.73 };
}
const ink = new Map(
  Array.from(new Set(`H${snippets.join('')}`)).map((char) => [char, inkFor(char)]),
);

function codeOf(columnCount: number, fontSize: number) {
  const columns = snippets.slice(0, columnCount).map((code, index) => ({
    characters: Array.from(code, (char) => ({ char, isKeyword: false })),
    left: 36.4 + index * 42 * 0.6 * fontSize,
    baseline: 140.7,
    fontSize,
    advance: 0.6 * fontSize,
    lineHeight: 1.36 * fontSize,
  }));
  return placeCode(columns, ink);
}

const visibleCount = (columnCount: number) =>
  snippets.slice(0, columnCount).join('').replace(/\s/g, '').length;

function isInside(point: Point, polygon: readonly Point[]): boolean {
  return polygon.reduce((inside, from, index) => {
    const to = polygon[(index + 1) % polygon.length] ?? from;
    if (from.y > point.y === to.y > point.y) return inside;
    const x = from.x + ((to.x - from.x) * (point.y - from.y)) / (to.y - from.y);
    return x > point.x ? !inside : inside;
  }, false);
}

/** Corners of a leaning symbol, pulled in by half a pixel: that much is not visible. */
function cornersOf({ x, y, width, height, lean }: Place): Point[] {
  return [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const down = end * (height / 2 - 0.5);
      return { x: x + lean * down + side * (width / 2 - 0.5), y: y + down };
    }),
  );
}

it('placeCode puts every visible symbol on its line and in its column', () => {
  const characters = Array.from('if (a)\n\n  b;', (char) => ({ char, isKeyword: false }));
  const symbols = placeCode(
    [{ characters, left: 10, baseline: 100, fontSize: 10, advance: 6, lineHeight: 20 }],
    new Map(Array.from('if(a)b;', (char) => [char, { left: 0, top: -1, width: 0.5, height: 1 }])),
  );

  expect(symbols.map(({ char, code }) => [char, code.x - 2.5, code.y + 5])).toEqual([
    ['i', 10, 100],
    ['f', 16, 100],
    ['(', 28, 100],
    ['a', 34, 100],
    [')', 40, 100],
    ['b', 22, 140],
    [';', 28, 140],
  ]);
});

const screens = [
  {
    name: '1920×1080',
    columns: 3,
    fontSize: 24.8,
    box: { x: 36, y: 162, width: 1848, height: 756 },
  },
  { name: '768×1024', columns: 2, fontSize: 14, box: { x: 36, y: 154, width: 696, height: 716 } },
  { name: '390×844', columns: 1, fontSize: 14.7, box: { x: 18, y: 127, width: 354, height: 590 } },
];
const cases = screens.flatMap((screen) =>
  Object.entries(markVariants).map(([name, variant]) => ({
    ...screen,
    variant,
    name: `${screen.name}, ${name}`,
  })),
);

describe.each(cases)('planFlights at $name', ({ columns, fontSize, box, variant }) => {
  const symbols = codeOf(columns, fontSize);
  const letter = fitMark(mark, box);
  const flights = planFlights(symbols, letter, ink, variant);
  const landed = flights.filter((flight) => flight.mark.alpha > 0);

  it('gives every symbol of the code both places', () => {
    const keys = ({ x, y }: Place) => `${x.toString()} ${y.toString()}`;
    const started = flights.filter(({ code }) => code.alpha === 1);

    expect(started).toHaveLength(visibleCount(columns));
    expect(new Set(started.map(({ code }) => keys(code)))).toEqual(
      new Set(symbols.map(({ code }) => keys(code))),
    );
    for (const { code, mark: place } of flights) {
      for (const value of Object.values<number>({ ...code, ...place })) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it('keeps every symbol inside the letter', () => {
    const outside = flights.filter(({ mark: place }) =>
      cornersOf(place).some((corner) => !isInside(corner, letter)),
    );
    expect(outside).toEqual([]);
  });

  it('fills the letter without holes and piles', () => {
    expect(landed.length / symbols.length).toBeGreaterThan(variant.share * 0.85);
    expect(landed.length / symbols.length).toBeLessThan(variant.share * 1.15);

    const byRow = landed.toSorted((a, b) => a.mark.y - b.mark.y || a.mark.x - b.mark.x);
    const rowHeight = Math.max(...landed.map(({ mark: place }) => place.height));
    const gaps = byRow.slice(1).flatMap((next, index) => {
      const previous = byRow[index]?.mark;
      if (previous?.y !== next.mark.y) return [];
      const middle = { x: (previous.x + next.mark.x) / 2, y: next.mark.y };
      if (!isInside(middle, letter)) return [];
      return [(next.mark.x - next.mark.width / 2 - previous.x - previous.width / 2) / rowHeight];
    });
    expect(Math.max(...gaps)).toBeLessThan(0.45);
    expect(Math.min(...gaps)).toBeGreaterThan(-0.3);
  });

  it('gives the same plan every time', () => {
    expect(planFlights(symbols, letter, ink, variant)).toEqual(flights);
  });
});
