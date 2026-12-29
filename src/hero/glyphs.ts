import type { MarkVariant } from '../config/motion.ts';
import { cutMark, type Point, type Segment } from './mark.ts';

/** The painted part of a character, in shares of the font size, from the pen on the baseline. */
export interface Ink {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export type InkTable = ReadonlyMap<string, Ink>;

export interface CodeCharacter {
  readonly char: string;
  readonly isKeyword: boolean;
}

/** A column of code as it stands on the screen. */
export interface CodeColumn {
  /** All characters in reading order, with spaces and line breaks. */
  readonly characters: readonly CodeCharacter[];
  readonly left: number;
  /** Baseline of the first line. */
  readonly baseline: number;
  readonly fontSize: number;
  readonly advance: number;
  readonly lineHeight: number;
}

/** Where a symbol stands: the centre and the size of its ink. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** How far the symbol leans: pixels to the right per pixel down. */
  readonly lean: number;
  readonly alpha: number;
}

export interface CodeSymbol extends CodeCharacter {
  readonly code: Place;
}

/** A symbol with both of its places. Scrolling moves it between them. */
export interface Flight extends CodeSymbol {
  readonly mark: Place;
}

function inkOf(ink: InkTable, char: string): Ink {
  const found = ink.get(char);
  if (!found) throw new Error(`No ink size for "${char}"`);
  return found;
}

/** Places of all visible symbols in the code. The pen stands on whole pixels to keep them sharp. */
export function placeCode(columns: readonly CodeColumn[], ink: InkTable): CodeSymbol[] {
  return columns.flatMap(({ characters, left, baseline, fontSize, advance, lineHeight }) => {
    const symbols: CodeSymbol[] = [];
    let line = 0;
    let position = 0;
    for (const { char, isKeyword } of characters) {
      if (char === '\n') {
        line += 1;
        position = 0;
        continue;
      }
      if (char !== ' ') {
        const size = inkOf(ink, char);
        const width = size.width * fontSize;
        const height = size.height * fontSize;
        const code = {
          x: Math.round(left + position * advance) + size.left * fontSize + width / 2,
          y: Math.round(baseline + line * lineHeight) + size.top * fontSize + height / 2,
          width,
          height,
          lean: 0,
          alpha: 1,
        };
        symbols.push({ char, isKeyword, code });
      }
      position += 1;
    }
    return symbols;
  });
}

function countIn({ left, right, height }: Segment, { aspect, gap }: MarkVariant): number {
  return Math.max(1, Math.round((right.x - left.x + gap * height) / ((aspect + gap) * height)));
}

/** How far letters would cover each other where a notch starts inside a row, in row heights. */
function overlapIn(segments: readonly Segment[]): number {
  const overlaps = segments.slice(1).map((segment, index) => {
    const previous = segments[index];
    if (previous?.middle !== segment.middle) return 0;
    const inMiddle = previous.right.x - segment.left.x;
    const lean = Math.abs(previous.right.slope - segment.left.slope);
    return inMiddle / segment.height + lean / 2;
  });
  return Math.max(0, ...overlaps);
}

/**
 * Cuts the letter into as many rows as it takes to hold about `count` symbols. Of the close numbers
 * it takes one where the notches of the letter start between rows, not in the middle of them.
 */
export function rowsFor(mark: readonly Point[], count: number, variant: MarkVariant): Segment[] {
  const ys = mark.map(({ y }) => y);
  const height = Math.max(...ys) - Math.min(...ys);
  let best: Segment[] = [];
  let bestMiss = Infinity;

  for (let rows = 1, held = 0; held < 1.5 * count; rows += 1) {
    const step = height / (rows * (1 + variant.gap) - variant.gap);
    const segments = cutMark(mark, rows, step * variant.gap);
    held = segments.reduce((sum, segment) => sum + countIn(segment, variant), 0);
    const miss = Math.abs(held / count - 1) + overlapIn(segments) / 2;
    if (miss < bestMiss) [best, bestMiss] = [segments, miss];
  }
  return best;
}

type Size = Pick<Place, 'width' | 'height'>;

/** Size of a symbol in the M. Small ones grow, large ones shrink, so there are no holes. */
export function sizeInMark(
  ink: InkTable,
  char: string,
  height: number,
  { aspect, stretch }: MarkVariant,
): Size {
  const size = inkOf(ink, char);
  const fontSize = height / inkOf(ink, 'H').height;
  return {
    width: Math.min(aspect * height, size.width * fontSize * stretch),
    height: Math.min(height, size.height * fontSize * stretch),
  };
}

/** A free place in the M: which row it is in and about where. */
interface Slot extends Point {
  readonly segment: Segment;
}

/** A symbol on its way to a slot. */
interface Seat {
  readonly symbol: CodeSymbol;
  readonly code: Place;
  /** The point that decides which slot is the nearest. */
  readonly from: Point;
}

/** One seat for every slot: the largest symbols first, and again if there are not enough. */
function seatSymbols(largestFirst: readonly CodeSymbol[], count: number): Seat[] {
  const ys = largestFirst.map(({ code }) => code.y);
  const copyShift = (Math.max(...ys) - Math.min(...ys)) / 5;

  return Array.from({ length: count }, (_, index) => {
    const symbol = largestFirst[index % largestFirst.length];
    if (!symbol) throw new Error('There is no code to build the M from');
    const { code } = symbol;
    if (index < largestFirst.length) return { symbol, code, from: code };
    // A copy is seated as if it stood lower, or it would land right beside its original.
    return { symbol, code: { ...code, alpha: 0 }, from: { x: code.x, y: code.y + copyShift } };
  });
}

/**
 * Pairs seats with slots so that neighbours stay neighbours: both are split into the same number of
 * vertical strips, and inside a strip the order from top to bottom is kept.
 */
function pair(seats: readonly Seat[], slots: readonly Slot[]): [Seat, Slot][] {
  const strips = Math.max(1, Math.round(Math.sqrt(slots.length) / 2));
  const edge = (strip: number) => Math.round((strip * slots.length) / strips);
  const seatsByX = seats.toSorted((a, b) => a.from.x - b.from.x);
  const slotsByX = slots.toSorted((a, b) => a.x - b.x);

  return Array.from({ length: strips }, (_, strip) => {
    const range = [edge(strip), edge(strip + 1)] as const;
    const slotsByY = slotsByX.slice(...range).sort((a, b) => a.y - b.y);
    return seatsByX
      .slice(...range)
      .sort((a, b) => a.from.y - b.from.y)
      .flatMap((seat, index): [Seat, Slot][] => {
        const slot = slotsByY[index];
        return slot ? [[seat, slot]] : [];
      });
  }).flat();
}

type RowItem = Seat & { readonly size: Size };

/** Puts letters at both ends of a row: signs would leave dents in the edges of the M. */
function withEvenEdges(row: readonly RowItem[]): RowItem[] {
  const letters = row.filter(({ symbol }) => /\w/.test(symbol.char));
  const first = letters.at(0);
  const last = letters.at(-1);
  if (!first || !last || first === last) return [...row];
  return [first, ...row.filter((item) => item !== first && item !== last), last];
}

/** The first and the last symbol touch the edges of the letter, the space between is even. */
function fillRow(row: readonly RowItem[], { left, right, middle }: Segment): (Seat & Flight)[] {
  const width = right.x - left.x;
  const painted = row.reduce((sum, { size }) => sum + size.width, 0);
  const space = row.length > 1 ? (width - painted) / (row.length - 1) : 0;
  let start = row.length > 1 ? left.x : left.x + (width - painted) / 2;

  return row.map(({ size, ...seat }) => {
    const x = start + size.width / 2;
    start += size.width + space;
    const lean = left.slope + ((right.slope - left.slope) * (x - left.x)) / width;
    return { ...seat.symbol, ...seat, mark: { x, y: middle, ...size, lean, alpha: 1 } };
  });
}

/**
 * Gives every symbol of the code its place in the M. If the M has fewer places, the smallest
 * symbols share a place with a neighbour and fade out on the way. If it has more, the largest
 * symbols fly there twice.
 */
export function planFlights(
  symbols: readonly CodeSymbol[],
  mark: readonly Point[],
  ink: InkTable,
  variant: MarkVariant,
): Flight[] {
  const segments = rowsFor(mark, symbols.length * variant.share, variant);
  const slots = segments.flatMap((segment) => {
    const { left, right, middle } = segment;
    const count = countIn(segment, variant);
    return Array.from({ length: count }, (_, index): Slot => {
      const x = left.x + ((right.x - left.x) * (index + 0.5)) / count;
      return { segment, x, y: middle };
    });
  });

  const area = ({ width, height }: Size) => width * height;
  const largestFirst = symbols.toSorted((a, b) => area(b.code) - area(a.code));
  const seats = seatSymbols(largestFirst, slots.length);

  // Small signs are spread evenly over the whole M, or many of them together would look like holes.
  const isSmall = ({ symbol }: Seat) =>
    area(sizeInMark(ink, symbol.char, 1, variant)) < 0.6 * variant.aspect;
  const small = seats.filter(isSmall);
  const smallBefore = (index: number) => Math.floor((index * small.length) / slots.length);
  const isForSmall = (_: Slot, index: number) => smallBefore(index + 1) > smallBefore(index);
  const pairs = [
    ...pair(small, slots.filter(isForSmall)),
    ...pair(
      seats.filter((seat) => !isSmall(seat)),
      slots.filter((slot, index) => !isForSmall(slot, index)),
    ),
  ];

  const seated = segments.flatMap((segment) => {
    const row = pairs
      .filter(([, slot]) => slot.segment === segment)
      .sort(([, a], [, b]) => a.x - b.x)
      .map(([seat]) => ({
        ...seat,
        size: sizeInMark(ink, seat.symbol.char, segment.height, variant),
      }));
    return fillRow(withEvenEdges(row), segment);
  });

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const shared = largestFirst.slice(slots.length).map((symbol): Flight => {
    const { mark: place } = seated.reduce((nearest, next) =>
      distance(next.code, symbol.code) < distance(nearest.code, symbol.code) ? next : nearest,
    );
    const size = sizeInMark(ink, symbol.char, segments[0]?.height ?? 0, variant);
    const width = Math.min(size.width, place.width);
    const height = Math.min(size.height, place.height);
    return { ...symbol, mark: { ...place, width, height, alpha: 0 } };
  });

  return [
    ...shared,
    ...seated.map(({ char, isKeyword, code, mark: place }) => ({
      char,
      isKeyword,
      code,
      mark: place,
    })),
  ];
}
