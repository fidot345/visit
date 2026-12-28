import { assembly, markHeight, type MarkVariant, markVariants } from '../config/motion.ts';
import {
  type CodeCharacter,
  type CodeColumn,
  type CodeSymbol,
  type Flight,
  type InkTable,
  placeCode,
  planFlights,
} from '../hero/glyphs.ts';
import { fitMark, parseMark, type Point } from '../hero/mark.ts';
import markSvg from '../ui/mark.svg?raw';
import { type Atlas, type CodeStyle, createAtlas, measureInk } from './atlas.ts';

/** Development page: does the code of the first screen read as an M when it gathers? */

const names = Object.keys(markVariants) as (keyof typeof markVariants)[];
const mark = parseMark(markSvg);
const root = document.documentElement;

function find<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`No ${selector} on the page`);
  return element;
}

function contextOf(element: HTMLCanvasElement): CanvasRenderingContext2D {
  const found = element.getContext('2d');
  if (!found) throw new Error('No 2D context');
  return found;
}

const canvas = find('.stage', HTMLCanvasElement);
const label = find('.variant', HTMLElement);
const footer = find('.hero__footer', HTMLElement);
const context = contextOf(canvas);

interface Scene {
  readonly symbols: readonly CodeSymbol[];
  readonly mark: readonly Point[];
  readonly ink: InkTable;
  readonly style: CodeStyle;
}

interface Cast {
  readonly flights: readonly Flight[];
  readonly atlas: Atlas;
}

function charactersOf(code: Element): CodeCharacter[] {
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  const characters: CodeCharacter[] = [];
  while (walker.nextNode()) {
    const isKeyword = walker.currentNode.parentElement?.className === 'code__keyword';
    for (const char of walker.currentNode.nodeValue ?? '') characters.push({ char, isKeyword });
  }
  return characters;
}

/** Top of the first line of text. The page rounds it, so it is measured and not computed. */
function textTopOf(code: Element): number {
  const range = document.createRange();
  range.selectNodeContents(code);
  return range.getClientRects()[0]?.top ?? 0;
}

/** Reads where the page itself has put the code, in pixels of the screen. */
function measureScene(): Scene {
  const ratio = window.devicePixelRatio;
  const columns = [...document.querySelectorAll('.hero__column')].filter(
    (column) => column.getClientRects().length > 0,
  );
  const first = columns[0];
  if (!first) throw new Error('No code on the page');

  const css = getComputedStyle(first);
  const colors = getComputedStyle(root);
  const family = css.fontFamily;
  const fontSize = parseFloat(css.fontSize);
  const lineHeight = parseFloat(css.lineHeight);
  context.font = `${css.fontSize} ${family}`;
  const line = context.measureText('0');
  const ascent = Math.round(line.fontBoundingBoxAscent);

  const code = columns.map((column): CodeColumn => {
    return {
      characters: charactersOf(column),
      left: column.getBoundingClientRect().left * ratio,
      baseline: (textTopOf(column) + ascent) * ratio,
      fontSize: fontSize * ratio,
      advance: line.width * ratio,
      lineHeight: lineHeight * ratio,
    };
  });

  const chars = new Set(code.flatMap(({ characters }) => characters.map(({ char }) => char)));
  chars.add('H').delete('\n');
  const ink = measureInk(chars, family);
  const gutter = parseFloat(getComputedStyle(find('.header', HTMLElement)).paddingLeft);
  const { clientWidth, clientHeight } = root;
  return {
    symbols: placeCode(code, ink),
    mark: fitMark(mark, {
      x: gutter * ratio,
      y: ((clientHeight * (1 - markHeight)) / 2) * ratio,
      width: (clientWidth - 2 * gutter) * ratio,
      height: clientHeight * markHeight * ratio,
    }),
    ink,
    style: {
      family,
      fontSize: fontSize * ratio,
      color: colors.getPropertyValue('--color-text-muted'),
      keywordColor: colors.getPropertyValue('--color-text'),
    },
  };
}

function castFor({ symbols, mark, ink, style }: Scene, variant: MarkVariant): Cast {
  const flights = planFlights(symbols, mark, ink, variant);
  return { flights, atlas: createAtlas(flights, ink, style, variant) };
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const goldenRatio = 0.618034;

/** Draws the whole picture for one moment of the scroll. The same progress gives the same picture. */
function draw({ flights, atlas }: Cast, progress: number): void {
  context.clearRect(0, 0, canvas.width, canvas.height);

  for (const [index, { char, isKeyword, code, mark }] of flights.entries()) {
    const look = atlas.looks.get(char);
    if (!look) continue;

    const start = ((index * goldenRatio) % 1) * assembly.spread;
    const time = Math.min(1, Math.max(0, (progress - start) / (1 - assembly.spread)));
    const share = time * time * time * (time * (6 * time - 15) + 10);
    const alpha = mix(code.alpha, mark.alpha, share);
    if (alpha <= 0) continue;

    const isInCode = share < 0.5;
    const sprites = isInCode ? (isKeyword ? look.keyword : look.text) : look.leans;
    const lean = ((share * 2 - 1) * mark.lean) / atlas.maxLean;
    const sprite =
      sprites[Math.round((isInCode ? share * 2 : (1 + lean) / 2) * (sprites.length - 1))];
    if (!sprite) continue;

    const side = (index % 2 === 0 ? 1 : -1) * assembly.bend * 4 * share * (1 - share);
    const x = mix(code.x, mark.x, share) - (mark.y - code.y) * side;
    const y = mix(code.y, mark.y, share) + (mark.x - code.x) * side;
    const scaleX = mix(code.width, mark.width, share) / sprite.inkWidth;
    const scaleY = mix(code.height, mark.height, share) / sprite.inkHeight;
    const left = x - sprite.x * scaleX;
    const top = y - sprite.y * scaleY;
    // Symbols that stand still sit on whole pixels, so they are sharp.
    const isStill = share === 0 || share === 1;

    context.globalAlpha = alpha;
    context.drawImage(
      atlas.image,
      sprite.left,
      sprite.top,
      sprite.width,
      sprite.height,
      isStill ? Math.round(left) : left,
      isStill ? Math.round(top) : top,
      sprite.width * scaleX,
      sprite.height * scaleY,
    );
  }
}

await document.fonts.load('16px "JetBrains Mono"');
await document.fonts.ready;

let current: keyof typeof markVariants = 'medium';
const casts = new Map<string, Cast>();
let frame = 0;
let drawn: readonly [Cast, number] | null = null;

function render(): void {
  frame = 0;
  const cast = casts.get(current) ?? castFor(measureScene(), markVariants[current]);
  casts.set(current, cast);
  const distance = assembly.flightScreens * root.clientHeight;
  const progress = Math.min(1, Math.max(0, window.scrollY / distance));
  if (drawn?.[0] === cast && drawn[1] === progress) return;

  if (drawn?.[0] !== cast) {
    const count = cast.flights.filter(({ mark }) => mark.alpha > 0).length;
    label.textContent = `${(names.indexOf(current) + 1).toString()} ${current}, ${count.toString()} symbols`;
  }
  footer.style.opacity = Math.max(0, 1 - progress * 5).toString();
  draw(cast, progress);
  drawn = [cast, progress];
}

function requestRender(): void {
  frame ||= requestAnimationFrame(render);
}

function resize(): void {
  const width = Math.round(root.clientWidth * window.devicePixelRatio);
  const height = Math.round(root.clientHeight * window.devicePixelRatio);
  // The address bar of a phone also fires this event, but changes nothing here.
  if (canvas.width === width && canvas.height === height) return;

  canvas.width = width;
  canvas.height = height;
  for (const { atlas } of casts.values()) atlas.image.close();
  casts.clear();
  drawn = null;
  requestRender();
}

document.body.style.height = `${(100 * (1 + assembly.flightScreens + assembly.holdScreens)).toString()}lvh`;
root.classList.add('is-drawn');
resize();

window.addEventListener('scroll', requestRender, { passive: true });
window.addEventListener('resize', resize);
window.addEventListener('keydown', ({ key }) => {
  const name = names[Number(key) - 1];
  if (!name) return;
  current = name;
  requestRender();
});
