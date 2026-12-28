import type { MarkVariant } from '../config/motion.ts';
import { type Flight, type Ink, type InkTable, sizeInMark } from '../hero/glyphs.ts';

/** Steps between the thin grey code and the thick white M, and between upright and leaning. */
const stepsFromCode = 6;
const leansPerSide = 6;
const padding = 2;
const atlasWidth = 2048;

/** A drawn character. `x` and `y` are the centre of its ink inside the sprite. */
export interface Sprite {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
  readonly inkWidth: number;
  readonly inkHeight: number;
}

/** All looks of one character on its way: first it gets thicker and lighter, then it leans. */
export interface Look {
  readonly text: readonly Sprite[];
  readonly keyword: readonly Sprite[];
  /** From leaning left to leaning right, upright in the middle. */
  readonly leans: readonly Sprite[];
}

export interface Atlas {
  readonly image: ImageBitmap;
  readonly looks: ReadonlyMap<string, Look>;
  readonly maxLean: number;
}

export interface CodeStyle {
  readonly family: string;
  readonly fontSize: number;
  readonly color: string;
  readonly keywordColor: string;
}

function createContext(width: number, height: number): OffscreenCanvasRenderingContext2D {
  const context = new OffscreenCanvas(width, height).getContext('2d');
  if (!context) throw new Error('No 2D context');
  return context;
}

export function measureInk(chars: Iterable<string>, family: string): Map<string, Ink> {
  const context = createContext(1, 1);
  const size = 1000;
  context.font = `${size.toString()}px ${family}`;
  return new Map(
    [...chars].map((char) => {
      const box = context.measureText(char);
      const left = -box.actualBoundingBoxLeft;
      const top = -box.actualBoundingBoxAscent;
      const ink = {
        left: left / size,
        top: top / size,
        width: (box.actualBoundingBoxRight - left) / size,
        height: (box.actualBoundingBoxDescent - top) / size,
      };
      return [char, ink];
    }),
  );
}

/** Draws every character once in every look, so a frame only copies ready pictures. */
export function createAtlas(
  flights: readonly Flight[],
  ink: InkTable,
  style: CodeStyle,
  variant: MarkVariant,
): Atlas {
  const chars = [...new Set(flights.map(({ char }) => char))];
  const maxLean = Math.max(...flights.map(({ mark }) => Math.abs(mark.lean)));
  const markHeight = Math.max(...flights.map(({ mark }) => mark.height));
  const jobs: ((context: OffscreenCanvasRenderingContext2D) => void)[] = [];
  let left = 0;
  let top = 0;
  let rowHeight = 0;

  const stroke = variant.weight * markHeight;

  const paint = (
    context: OffscreenCanvasRenderingContext2D,
    color: string,
    char: string,
    x: number,
    y: number,
    lineWidth: number,
  ) => {
    context.fillStyle = color;
    context.fillText(char, x, y);
    if (lineWidth === 0) return;
    context.strokeStyle = color;
    context.lineJoin = 'round';
    context.lineWidth = lineWidth;
    context.strokeText(char, x, y);
  };

  const reserve = (width: number, height: number) => {
    if (left + width > atlasWidth) {
      left = 0;
      top += rowHeight;
      rowHeight = 0;
    }
    const spot = { left, top, width, height };
    left += width;
    rowHeight = Math.max(rowHeight, height);
    return spot;
  };

  const looks = new Map(
    chars.map((char): [string, Look] => {
      const size = ink.get(char);
      if (!size) throw new Error(`No ink size for "${char}"`);

      const inCode = {
        inkWidth: size.width * style.fontSize,
        inkHeight: size.height * style.fontSize,
      };
      const penX = padding + Math.ceil(Math.max(0, -size.left * style.fontSize));
      const penY = padding + Math.ceil(Math.max(0, -size.top * style.fontSize));
      const x = penX + size.left * style.fontSize + inCode.inkWidth / 2;
      const y = penY + size.top * style.fontSize + inCode.inkHeight / 2;
      const growing = (color: string) =>
        Array.from({ length: stepsFromCode }, (_, index) => {
          const spot = reserve(
            Math.ceil(x + inCode.inkWidth / 2) + padding,
            Math.ceil(y + inCode.inkHeight / 2) + padding,
          );
          const share = index / (stepsFromCode - 1);
          const percent = Math.round(100 * share).toString();
          jobs.push((context) => {
            context.setTransform(1, 0, 0, 1, spot.left + penX, spot.top + penY);
            context.font = `${style.fontSize.toString()}px ${style.family}`;
            paint(
              context,
              `color-mix(in srgb, ${style.keywordColor} ${percent}%, ${color})`,
              char,
              0,
              0,
              share * stroke,
            );
          });
          return { ...spot, x, y, ...inCode };
        });

      const inMark = sizeInMark(ink, char, markHeight, variant);
      const scaleX = inMark.width / size.width;
      const scaleY = inMark.height / size.height;
      const leaning = Array.from({ length: 2 * leansPerSide + 1 }, (_, index) => {
        const lean = (maxLean * (index - leansPerSide)) / leansPerSide;
        const width = Math.ceil(inMark.width + Math.abs(lean) * inMark.height) + 2 * padding;
        const height = Math.ceil(inMark.height) + 2 * padding;
        const spot = reserve(width, height);
        jobs.push((context) => {
          // Drawn at 100 px and scaled, because the width and the height change differently.
          const unit = 100;
          const fitX = Math.max(0, inMark.width - stroke) / inMark.width;
          const fitY = Math.max(0, inMark.height - stroke) / inMark.height;
          context.setTransform(1, 0, lean, 1, spot.left + width / 2, spot.top + height / 2);
          context.scale((scaleX * fitX) / unit, (scaleY * fitY) / unit);
          context.font = `${unit.toString()}px ${style.family}`;
          const penLeft = -(size.left + size.width / 2) * unit;
          const penTop = -(size.top + size.height / 2) * unit;
          const lineWidth = (stroke * unit) / Math.sqrt(scaleX * scaleY);
          paint(context, style.keywordColor, char, penLeft, penTop, lineWidth);
        });
        return {
          ...spot,
          x: width / 2,
          y: height / 2,
          inkWidth: inMark.width,
          inkHeight: inMark.height,
        };
      });

      return [
        char,
        { text: growing(style.color), keyword: growing(style.keywordColor), leans: leaning },
      ];
    }),
  );

  const context = createContext(atlasWidth, top + rowHeight);
  for (const draw of jobs) draw(context);
  return { image: context.canvas.transferToImageBitmap(), looks, maxLean };
}
