import { backgroundAppear } from '../config/background.ts';
import { createPicture, createProgram, type Picture } from './gl.ts';
import { marginAt, paintPart } from './page-painter.ts';
import type { View } from './renderer.ts';
import partFragmentSource from './shaders/part.frag?raw';
import partVertexSource from './shaders/part.vert?raw';

/** Photos and texts of the page as they are on the screen now, for the shaders. */
export interface PageCopy {
  readonly texture: WebGLTexture;
  /** Gets the softer levels of the copy ready. Costs nothing if the page has not moved since. */
  soften(): void;
}

interface PageCopier {
  /** Null until everything has been painted and where the page must not be touched. */
  update(view: View): PageCopy | null;
  dispose(): void;
}

interface Part {
  readonly element: HTMLElement;
  /** Always up to date: the browser changes it together with the page. */
  readonly style: CSSStyleDeclaration;
  readonly texture: WebGLTexture;
  /** Looks different from its picture. */
  isStale: boolean;
  /** Size of the picture in pixels. */
  width: number;
  height: number;
  /** Where the corner of the picture is on the screen, in pixels. Null if the part is not seen. */
  corner: { readonly x: number; readonly y: number } | null;
}

function createCopy(gl: WebGL2RenderingContext, elements: readonly HTMLElement[]): PageCopier {
  const context = document.createElement('canvas').getContext('2d');
  const program = createProgram(gl, partVertexSource, partFragmentSource);
  const placeUniform = gl.getUniformLocation(program, 'u_place');
  const known: ReadonlySet<Element> = new Set(elements);
  const parts = elements.map((element): Part => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return {
      element,
      style: getComputedStyle(element),
      texture,
      isStale: true,
      width: 0,
      height: 0,
      corner: null,
    };
  });

  let picture: Picture | null = null;
  let isSoft = false;
  let isComplete = false;
  let arePhotosReady = false;
  let screen = { width: 0, height: 0, pixelRatio: 0 };

  const photos = elements.flatMap((element) => [...element.querySelectorAll('img')]);
  // A photo that cannot be loaded leaves its place empty, as on the page.
  void Promise.allSettled(photos.map((photo) => photo.decode())).then(() => {
    arePhotosReady = true;
  });

  const listeners = new AbortController();
  const { signal } = listeners;
  const repaintAll = () => {
    for (const part of parts) part.isStale = true;
  };
  const repaintAround = (element: Element | null) => {
    for (const part of parts) {
      if (element && part.element.contains(element)) part.isStale = true;
    }
  };
  document.fonts.addEventListener('loadingdone', repaintAll, { signal });
  // Only links change under the mouse and in focus.
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) {
    document.addEventListener(
      type,
      ({ target }) => {
        if (target instanceof Element) repaintAround(target.closest('a'));
      },
      { signal },
    );
  }
  // On a very low screen the text scrolls inside its block. The page itself is not an element here.
  document.addEventListener(
    'scroll',
    ({ target }) => {
      if (target instanceof Element) repaintAround(target);
    },
    { capture: true, passive: true, signal },
  );

  const paint = (part: Part) => {
    if (!context) return;
    paintPart(context, part.element, known, screen.pixelRatio);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, part.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, context.canvas);
    part.width = context.canvas.width;
    part.height = context.canvas.height;
    part.isStale = false;
  };

  /** Paints what has changed. The first time a part in a frame, so that no frame is long. */
  const paintStale = (): boolean => {
    const stale = parts.filter(({ isStale }) => isStale);
    for (const part of isComplete ? stale : stale.slice(0, 1)) paint(part);
    isComplete ||= stale.length <= 1;
    return stale.length > 0;
  };

  /** Finds where the parts are now. True if any of them has moved. */
  const follow = (): boolean => {
    let hasMoved = false;
    const around = marginAt(screen.pixelRatio);
    for (const part of parts) {
      const { left, top, width } = part.element.getBoundingClientRect();
      const x = Math.round(left * screen.pixelRatio) - around;
      const y = Math.round(top * screen.pixelRatio) - around;
      const isSeen =
        width > 0 &&
        part.style.visibility !== 'hidden' &&
        y < screen.height * screen.pixelRatio &&
        y + part.height > 0;
      if (isSeen !== (part.corner !== null)) hasMoved = true;
      else if (part.corner && (part.corner.x !== x || part.corner.y !== y)) hasMoved = true;
      part.corner = isSeen ? { x, y } : null;
    }
    return hasMoved;
  };

  const assemble = ({ framebuffer, width, height }: Picture) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const across = screen.width * screen.pixelRatio;
    const down = screen.height * screen.pixelRatio;
    for (const { corner, texture, width, height } of parts) {
      if (!corner) continue;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform4f(placeUniform, corner.x / across, corner.y / down, width / across, height / down);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    isSoft = false;
  };

  return {
    update({ width, height, pixelRatio, ratio, time }) {
      if (!arePhotosReady || !context) return null;
      if (screen.width !== width || screen.height !== height || screen.pixelRatio !== pixelRatio) {
        screen = { width, height, pixelRatio };
        repaintAll();
      }
      let isChanged = paintStale();
      // While the background comes in, the canvas is half-transparent and could hide nothing.
      if (!isComplete || time < backgroundAppear) return null;

      const size = { width: Math.round(width * ratio), height: Math.round(height * ratio) };
      if (picture?.width !== size.width || picture.height !== size.height) {
        picture?.dispose();
        picture = createPicture(gl, size.width, size.height);
        isChanged = true;
      }
      if (follow() || isChanged) assemble(picture);

      const current = picture;
      return {
        texture: current.texture,
        soften() {
          if (!isSoft) current.soften();
          isSoft = true;
        },
      };
    },
    dispose() {
      listeners.abort();
      for (const { texture } of parts) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      picture?.dispose();
    },
  };
}

/**
 * Keeps a copy of the given elements while they may blur: on a device with a mouse and with animations
 * turned on. A slow device keeps what has been painted, but the copy rests.
 */
export function createPageCopier(
  gl: WebGL2RenderingContext,
  elements: readonly HTMLElement[],
): PageCopier {
  let copy: PageCopier | null = null;

  return {
    update(view) {
      if (elements.length === 0 || !view.hasMouse || view.isStill) {
        copy?.dispose();
        copy = null;
        return null;
      }
      if (!view.hasLiquid) return null;
      copy ??= createCopy(gl, elements);
      return copy.update(view);
    },
    dispose() {
      copy?.dispose();
    },
  };
}
