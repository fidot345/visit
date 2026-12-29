import type { Moment } from '../core/loop.ts';
import { createGradient } from './gradient.ts';
import { createInkTrail } from './ink-trail.ts';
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

/** Everything a layer needs for one frame. Sizes and places are in CSS pixels. */
export interface Scene extends Moment {
  readonly width: number;
  readonly height: number;
  /** Pixels of the canvas in one CSS pixel. */
  readonly ratio: number;
  /** The mouse, if it is over the page. */
  readonly pointer: Point | null;
  /** The device has a mouse. A phone has none and gets no trail. */
  readonly hasMouse: boolean;
  /** Share of the dots to draw. */
  readonly dotShare: number;
  /** The ink behind the mouse flows like in water. */
  readonly hasWater: boolean;
  /** Motion is turned off: the picture is the same in every frame. */
  readonly isStill: boolean;
}

export interface Layer {
  draw(scene: Scene): void;
  dispose(): void;
}

/** Draws all the layers of the background on one canvas. */
export function createRenderer(gl: WebGL2RenderingContext, look: Look): Layer {
  const { canvas } = gl;
  // From back to front.
  const layers: readonly Layer[] = [
    createGradient(gl, look),
    createInkTrail(gl, look),
    createParticles(gl, look),
  ];

  return {
    draw(scene) {
      const width = Math.round(scene.width * scene.ratio);
      const height = Math.round(scene.height * scene.ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      for (const layer of layers) {
        // A layer may draw into its own textures first, so each one starts from the screen.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
        layer.draw(scene);
      }
    },
    dispose() {
      for (const layer of layers) layer.dispose();
    },
  };
}
