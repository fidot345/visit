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
import { follow, placeAt, planStarts, shareOf, standAt } from '../hero/timeline.ts';
import markSvg from '../ui/mark.svg?raw';
import {
  type Atlas,
  type CodeStyle,
  createAtlas,
  landingOf,
  type Look,
  lookOf,
  measureInk,
  type Sprite,
} from './atlas.ts';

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

/** A symbol with everything a frame needs, found once and not in every frame. */
interface Actor extends Flight {
  readonly start: number;
  /** Which way its path bends. */
  readonly side: number;
  readonly look: Look;
  readonly landed: Sprite;
}

interface Cast {
  readonly actors: readonly Actor[];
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
  const starts = planStarts(flights);
  const atlas = createAtlas(flights, ink, style, variant);
  const actors = flights.map((flight, index) => ({
    ...flight,
    ...landingOf(atlas, flight),
    start: starts[index] ?? 0,
    side: index % 2 === 0 ? 1 : -1,
    look: lookOf(atlas, flight),
  }));
  return { actors, atlas };
}

/** Draws the whole picture for one moment of the scroll. The same progress gives the same picture. */
function draw({ actors, atlas }: Cast, progress: number): void {
  context.resetTransform();
  context.clearRect(0, 0, canvas.width, canvas.height);

  for (const actor of actors) {
    const share = shareOf(actor.start, progress);
    const { x, y, width, height, lean, alpha } = placeAt(actor, share, actor.side);
    if (alpha <= 0) continue;

    const { steps } = actor.look;
    const hasLanded = share === 1;
    const sprite = hasLanded ? actor.landed : steps[Math.round(share * (steps.length - 1))];
    if (!sprite) continue;

    const scaleX = width / sprite.inkWidth;
    const scaleY = height / sprite.inkHeight;
    // The picture of a landed symbol leans already.
    const slant = hasLanded ? 0 : lean * scaleY;
    const left = x - sprite.x * scaleX - sprite.y * slant;
    const top = y - sprite.y * scaleY;
    // Symbols that stand still sit on whole pixels, so they are sharp.
    const isStill = hasLanded || share === 0;

    context.setTransform(
      scaleX,
      0,
      slant,
      scaleY,
      isStill ? Math.round(left) : left,
      isStill ? Math.round(top) : top,
    );
    context.globalAlpha = alpha;
    context.drawImage(
      atlas.image,
      sprite.left,
      sprite.top,
      sprite.width,
      sprite.height,
      0,
      0,
      sprite.width,
      sprite.height,
    );
  }
}

await document.fonts.load('16px "JetBrains Mono"');
await document.fonts.ready;

let current: keyof typeof markVariants = 'medium';
const casts = new Map<string, Cast>();
let frame = 0;
let drawn: readonly [Cast, number] | null = null;

function scrolled(): number {
  const distance = assembly.flightScreens * root.clientHeight;
  return Math.min(1, Math.max(0, window.scrollY / distance));
}

let trail = standAt(scrolled());
/** Time of the last frame, or null while everything stands still. */
let lastTime: number | null = null;

/** Draws one frame and asks for the next one only while the symbols still move. */
function render(now: number): void {
  frame = 0;
  const target = scrolled();
  trail = follow(trail, target, lastTime === null ? 0 : (now - lastTime) / 1000);
  const isMoving = trail.lead !== target || trail.value !== target;
  lastTime = isMoving ? now : null;
  if (isMoving) requestRender();

  const cast = casts.get(current) ?? castFor(measureScene(), markVariants[current]);
  casts.set(current, cast);
  const progress = trail.value;
  if (drawn?.[0] === cast && drawn[1] === progress) return;

  if (drawn?.[0] !== cast) {
    const count = cast.actors.filter(({ mark }) => mark.alpha > 0).length;
    label.textContent = `${(names.indexOf(current) + 1).toString()} ${current}, ${count.toString()} symbols`;
  }
  footer.style.opacity = Math.max(0, 1 - progress / assembly.hintFade).toString();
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
