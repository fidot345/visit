export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** A side of a segment: its x in the middle of the row and how far it moves per pixel down. */
export interface Side {
  readonly x: number;
  readonly slope: number;
}

/** A piece of one row that lies inside the letter. Its sides run along the edges of the letter. */
export interface Segment {
  readonly middle: number;
  readonly height: number;
  readonly left: Side;
  readonly right: Side;
}

const numbersPerPoint: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1 };

/** Corners of the M, read from the logo file, so the logo and the big M always have one shape. */
export function parseMark(svg: string): Point[] {
  const path = /<path[^>]*\sd="([^"]+)"/.exec(svg)?.[1];
  if (!path) throw new Error('The mark has no path');

  const corners: Point[] = [];
  let x = 0;
  let y = 0;
  for (const [, command = '', values = ''] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
    const type = command.toLowerCase();
    if (type === 'z') continue;
    const size = numbersPerPoint[type];
    if (!size) throw new Error(`The mark may have only straight lines, but has "${command}"`);

    const isRelative = command === type;
    const numbers = (values.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    for (let index = 0; index < numbers.length; index += size) {
      const first = numbers[index] ?? 0;
      const second = numbers[index + 1] ?? 0;
      if (type !== 'v') x = first + (isRelative ? x : 0);
      if (type === 'v') y = first + (isRelative ? y : 0);
      if (size === 2) y = second + (isRelative ? y : 0);
      corners.push({ x, y });
    }
  }
  return corners;
}

/** Puts the letter into the centre of the box, as large as fits. */
export function fitMark(mark: readonly Point[], box: Box): Point[] {
  const xs = mark.map(({ x }) => x);
  const ys = mark.map(({ y }) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const scale = Math.min(box.width / width, box.height / height);
  const offsetX = box.x + (box.width - width * scale) / 2;
  const offsetY = box.y + (box.height - height * scale) / 2;

  return mark.map(({ x, y }) => ({
    x: offsetX + (x - left) * scale,
    y: offsetY + (y - top) * scale,
  }));
}

function sidesAt(mark: readonly Point[], y: number): Side[] {
  return mark
    .flatMap((from, index) => {
      const to = mark[(index + 1) % mark.length] ?? from;
      if (from.y > y === to.y > y) return [];
      const slope = (to.x - from.x) / (to.y - from.y);
      return [{ x: from.x + slope * (y - from.y), slope }];
    })
    .sort((a, b) => a.x - b.x);
}

/** Cuts the letter into rows of equal height with the given space between them. */
export function cutMark(mark: readonly Point[], rows: number, gap: number): Segment[] {
  const ys = mark.map(({ y }) => y);
  const top = Math.min(...ys);
  const step = (Math.max(...ys) - top + gap) / rows;
  const height = step - gap;

  return Array.from({ length: rows }, (_, row) => {
    const start = top + row * step;
    const middle = start + height / 2;
    // Where strokes part inside a row, the parted side counts: symbols never cover the notch.
    const [y, sides] = [start + height * 0.001, start + height * 0.999]
      .map((edge) => [edge, sidesAt(mark, edge)] as const)
      .reduce((most, next) => (next[1].length > most[1].length ? next : most));

    const inMiddle = sides.map(({ x, slope }) => ({ x: x + slope * (middle - y), slope }));
    const segments: Segment[] = [];
    for (let index = 0; index + 1 < inMiddle.length; index += 2) {
      const [left, right] = inMiddle.slice(index, index + 2);
      if (left && right) segments.push({ middle, height, left, right });
    }
    return segments;
  }).flat();
}
