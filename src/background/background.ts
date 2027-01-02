import { backgroundAppear } from '../config/background.ts';
import { maxPixelRatio, qualityLevels } from '../config/quality.ts';
import { type Moment, onEveryFrame } from '../core/loop.ts';
import { watchQuality } from '../core/quality.ts';
import { type Color, createRenderer, type Look, type Point } from './renderer.ts';

function readLook(element: HTMLElement): Look {
  const style = getComputedStyle(element);
  const color = (name: string): Color => {
    element.style.color = `var(${name})`;
    const [red = 0, green = 0, blue = 0] = (style.color.match(/[\d.]+/g) ?? []).map(Number);
    element.style.color = '';
    return [red / 255, green / 255, blue / 255];
  };
  const share = (name: string) => parseFloat(style.getPropertyValue(name)) / 100;
  return {
    light: color('--color-bg-light'),
    corner: color('--color-bg-corner'),
    dot: color('--color-dot'),
    ink: color('--color-ink'),
    inkRim: color('--color-ink-rim'),
    centre: { x: share('--bg-light-x'), y: share('--bg-light-y') },
  };
}

/**
 * Puts the live background over the CSS gradient. Without WebGL nothing happens and the gradient
 * stays. The canvas lives as long as the page. The returned function removes it.
 * `parts` are the elements that blur under the mouse. For them the canvas lies over the page.
 */
export function startBackground(parts: readonly HTMLElement[]): () => void {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: parts.length > 0,
    antialias: false,
    depth: false,
  });
  if (!gl) return () => undefined;

  canvas.className = 'background';
  canvas.ariaHidden = 'true';
  // Shown only when everything is ready: if something goes wrong, the gradient stays.
  canvas.hidden = true;
  document.body.prepend(canvas);

  const look = readLook(canvas);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const pickLevel = watchQuality();
  const listeners = new AbortController();
  const { signal } = listeners;

  let renderer = createRenderer(gl, look, parts);
  let size = { width: 0, height: 0 };
  let pointer: Point | null = null;
  let time = 0;
  // Kept here because in Chrome the change event is lost if `matches` is read in every frame.
  let isStill = calm.matches;
  let hasMouse = mouse.matches;
  let stopFrames: (() => void) | null = null;
  canvas.hidden = false;

  const draw = (moment: Moment) => {
    time = moment.time;
    const level = pickLevel(moment.delta);
    const { resolution, dots, hasWater, hasLiquid } = qualityLevels[level];
    const pixelRatio = Math.min(maxPixelRatio, window.devicePixelRatio);
    canvas.dataset.quality = level;
    const isOver = renderer.draw({
      ...moment,
      ...size,
      pixelRatio,
      ratio: pixelRatio * resolution,
      pointer,
      hasMouse,
      dotShare: dots,
      hasWater,
      hasLiquid,
      isStill,
    });
    canvas.classList.toggle('background--over', isOver);
  };

  /** Draws at once, so a resized canvas is never seen empty, and moves on if motion is allowed. */
  const refresh = () => {
    stopFrames?.();
    stopFrames = null;
    if (size.width === 0 || gl.isContextLost()) return;
    draw({ time, delta: 0 });
    if (!isStill) stopFrames = onEveryFrame(draw);
  };

  // Also called right after the start, before the canvas is seen for the first time.
  const sizes = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const { width, height } = entry.contentRect;
    size = { width, height };
    refresh();
  });
  sizes.observe(canvas);

  if (!isStill) {
    canvas.animate({ opacity: [0, 1] }, { duration: backgroundAppear * 1000, easing: 'ease-out' });
  }

  calm.addEventListener(
    'change',
    ({ matches }) => {
      isStill = matches;
      refresh();
    },
    { signal },
  );
  mouse.addEventListener('change', ({ matches }) => (hasMouse = matches), { signal });
  window.addEventListener(
    'pointermove',
    ({ pointerType, clientX, clientY }) => {
      // A finger scrolls the page and covers what is under it.
      if (pointerType !== 'touch') pointer = { x: clientX, y: clientY };
    },
    { passive: true, signal },
  );
  document.documentElement.addEventListener('pointerleave', () => (pointer = null), { signal });

  // The system may take the graphics card away for a while: the CSS gradient is seen meanwhile.
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      canvas.hidden = true;
      refresh();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      renderer = createRenderer(gl, look, parts);
      canvas.hidden = false;
      refresh();
    },
    { signal },
  );

  return () => {
    stopFrames?.();
    sizes.disconnect();
    listeners.abort();
    renderer.dispose();
    canvas.remove();
  };
}
