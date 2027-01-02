import type { Moment } from '../core/loop.ts';
import { createGradient } from './gradient.ts';
import { canDrawOnSheets } from './gl.ts';
import { createInkTrail } from './ink-trail.ts';
import { createPageCopier, type PageCopy } from './page-copy.ts';
import { createParticles } from './particles.ts';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Red, green and blue from 0 to 1. */
export type Color = readonly [number, number, number];

/** What the shaders take from the styles of the page. */
export interface Look {
  readonly light: Color;
  readonly corner: Color;
  readonly dot: Color;
  readonly ink: Color;
  readonly inkRim: Color;
  /** Centre of the light in shares of the screen. */
  readonly centre: Point;
}

/** What the page gives for one frame. Sizes and places are in CSS pixels. */
export interface View extends Moment {
  readonly width: number;
  readonly height: number;
  /** Pixels of the screen and pixels of the canvas in one CSS pixel. */
  readonly pixelRatio: number;
  readonly ratio: number;
  /** The mouse, if it is over the page. */
  readonly pointer: Point | null;
  /** The device has a mouse. A phone has none and gets no trail. */
  readonly hasMouse: boolean;
  /** Share of the dots to draw. */
  readonly dotShare: number;
  /** The ink behind the mouse flows like in water. */
  readonly hasWater: boolean;
  /** Photos and texts may blur under the ink. */
  readonly hasLiquid: boolean;
  /** Motion is turned off: the picture is the same in every frame. */
  readonly isStill: boolean;
}

/** Everything a layer needs for one frame. */
export interface Scene extends View {
  /** The copy of the page if the canvas lies over it. Otherwise the canvas is behind the page. */
  readonly page: PageCopy | null;
}

export interface Layer {
  draw(scene: Scene): void;
  dispose(): void;
}

export interface Renderer {
  /** Answers whether the canvas has to lie over the page in this frame. */
  draw(view: View): boolean;
  dispose(): void;
}

/** Draws all the layers of the background on one canvas. `parts` are what may blur under the mouse. */
export function createRenderer(
  gl: WebGL2RenderingContext,
  look: Look,
  parts: readonly HTMLElement[],
): Renderer {
  const { canvas } = gl;
  // Without ink nothing blurs, and the canvas stays behind the page.
  const copier = createPageCopier(gl, canDrawOnSheets(gl) ? parts : []);
  // From back to front.
  const layers: readonly Layer[] = [
    createGradient(gl, look),
    createInkTrail(gl, look, parts.length > 0),
    createParticles(gl, look),
  ];

  return {
    draw(view) {
      const width = Math.round(view.width * view.ratio);
      const height = Math.round(view.height * view.ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      const scene = { ...view, page: copier.update(view) };
      for (const layer of layers) {
        // A layer may draw into its own textures first, so each one starts from the screen.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
        layer.draw(scene);
      }
      return scene.page !== null;
    },
    dispose() {
      copier.dispose();
      for (const layer of layers) layer.dispose();
    },
  };
}
