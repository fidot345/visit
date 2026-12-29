import { assembly, type MarkVariant } from '../config/motion.ts';
import {
  type CodeCharacter,
  type Flight,
  type Ink,
  type InkTable,
  type Place,
  sizeInMark,
} from '../hero/glyphs.ts';

/** Steps between an upright symbol and the one that leans most. */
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

/** All looks of one character on its way from the code to the M. */
export interface Look {
  /** Upright. From the thin grey character of the code to the thick white one of the M. */
  readonly steps: readonly Sprite[];
  /** As it stands in the M, from leaning left to leaning right. */
  readonly leans: readonly Sprite[];
}

export interface Atlas {
  readonly image: ImageBitmap;
  readonly looks: ReadonlyMap<string, Look>;
  readonly maxLean: number;
}

/** Keywords have another colour in the code, so they have looks of their own. */
const nameOf = ({ char, isKeyword }: CodeCharacter) => (isKeyword ? `keyword ${char}` : char);

export function lookOf({ looks }: Atlas, character: CodeCharacter): Look {
  const look = looks.get(nameOf(character));
  if (!look) throw new Error(`No picture of "${character.char}"`);
  return look;
}

/** The picture of a symbol that has landed, and its place moved by less than a pixel to fit it. */
export function landingOf(atlas: Atlas, flight: Flight): { mark: Place; landed: Sprite } {
  const { leans } = lookOf(atlas, flight);
  const { mark } = flight;
  const index = Math.round(((1 + mark.lean / atlas.maxLean) / 2) * (leans.length - 1));
  const landed = leans[index];
  if (!landed) throw new Error(`No leaning picture of "${flight.char}"`);

  const offsetX = (landed.x * mark.width) / landed.inkWidth;
  const offsetY = (landed.y * mark.height) / landed.inkHeight;
  return {
    landed,
    mark: {
      ...mark,
      x: Math.round(mark.x - offsetX) + offsetX,
      y: Math.round(mark.y - offsetY) + offsetY,
      lean: atlas.maxLean * ((2 * index) / (leans.length - 1) - 1),
    },
  };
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
  const characters = new Map(flights.map((flight) => [nameOf(flight), flight]));
  const maxLean = Math.max(...flights.map(({ mark }) => Math.abs(mark.lean)));
  const markHeight = Math.max(...flights.map(({ mark }) => mark.height));
  const jobs: ((context: OffscreenCanvasRenderingContext2D) => void)[] = [];
  let left = 0;
  let top = 0;
  let rowHeight = 0;

  const stroke = variant.weight * markHeight;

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

  /** Like in the code: the pen stands on whole pixels, so the character is sharp. */
  const stampCode = (char: string, size: Ink, color: string): Sprite => {
    const { fontSize, family } = style;
    const inkWidth = size.width * fontSize;
    const inkHeight = size.height * fontSize;
    const penX = padding + Math.ceil(Math.max(0, -size.left * fontSize));
    const penY = padding + Math.ceil(Math.max(0, -size.top * fontSize));
    const x = penX + size.left * fontSize + inkWidth / 2;
    const y = penY + size.top * fontSize + inkHeight / 2;
    const spot = reserve(
      Math.ceil(x + inkWidth / 2) + padding,
      Math.ceil(y + inkHeight / 2) + padding,
    );
    jobs.push((context) => {
      context.setTransform(1, 0, 0, 1, spot.left + penX, spot.top + penY);
      context.font = `${fontSize.toString()}px ${family}`;
      context.fillStyle = color;
      context.fillText(char, 0, 0);
    });
    return { ...spot, x, y, inkWidth, inkHeight };
  };

  /** A character of any size, thickness and lean. Its strokes stay inside the given size. */
  const stamp = (
    char: string,
    size: Ink,
    { width: inkWidth, height: inkHeight }: Pick<Place, 'width' | 'height'>,
    { color, lineWidth, lean }: { color: string; lineWidth: number; lean: number },
  ): Sprite => {
    const width = Math.ceil(inkWidth + Math.abs(lean) * inkHeight) + 2 * padding;
    const height = Math.ceil(inkHeight) + 2 * padding;
    const spot = reserve(width, height);
    jobs.push((context) => {
      // Drawn at 100 px and scaled, because the width and the height change differently.
      const unit = 100;
      const scaleX = inkWidth / size.width;
      const scaleY = inkHeight / size.height;
      const fitX = Math.max(0, inkWidth - lineWidth) / inkWidth;
      const fitY = Math.max(0, inkHeight - lineWidth) / inkHeight;
      context.setTransform(1, 0, lean, 1, spot.left + width / 2, spot.top + height / 2);
      context.scale((scaleX * fitX) / unit, (scaleY * fitY) / unit);
      context.font = `${unit.toString()}px ${style.family}`;
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineJoin = 'round';
      context.lineWidth = (lineWidth * unit) / Math.sqrt(scaleX * scaleY);
      const penLeft = -(size.left + size.width / 2) * unit;
      const penTop = -(size.top + size.height / 2) * unit;
      context.fillText(char, penLeft, penTop);
      context.strokeText(char, penLeft, penTop);
    });
    return { ...spot, x: width / 2, y: height / 2, inkWidth, inkHeight };
  };

  const looks = new Map(
    [...characters].map(([name, { char, isKeyword }]): [string, Look] => {
      const size = ink.get(char);
      if (!size) throw new Error(`No ink size for "${char}"`);

      const color = isKeyword ? style.keywordColor : style.color;
      const inMark = sizeInMark(ink, char, markHeight, variant);
      const steps = Array.from({ length: assembly.tintSteps }, (_, index) => {
        if (index === 0) return stampCode(char, size, color);
        const share = index / (assembly.tintSteps - 1);
        const mix = (from: number, to: number) => from + (to - from) * share;
        const place = {
          width: mix(size.width * style.fontSize, inMark.width),
          height: mix(size.height * style.fontSize, inMark.height),
        };
        const percent = (100 * share).toFixed(1);
        return stamp(char, size, place, {
          color: `color-mix(in srgb, ${style.keywordColor} ${percent}%, ${color})`,
          lineWidth: share * stroke,
          lean: 0,
        });
      });
      const leans = Array.from({ length: 2 * leansPerSide + 1 }, (_, index) =>
        stamp(char, size, inMark, {
          color: style.keywordColor,
          lineWidth: stroke,
          lean: (maxLean * (index - leansPerSide)) / leansPerSide,
        }),
      );
      return [name, { steps, leans }];
    }),
  );

  const context = createContext(atlasWidth, top + rowHeight);
  for (const draw of jobs) draw(context);
  return { image: context.canvas.transferToImageBitmap(), looks, maxLean };
}
