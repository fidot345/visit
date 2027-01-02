import { trail } from '../config/background.ts';
import { createBrush, fadeOver, type Step } from './brush.ts';
import { canDrawOnSheets, createPass, createSheetPair } from './gl.ts';
import { createLiquid } from './liquid.ts';
import type { Layer, Look, Scene } from './renderer.ts';
import inkSource from './shaders/ink.frag?raw';
import trailSource from './shaders/trail.frag?raw';

interface Ink {
  draw(scene: Scene, step: Step): void;
  dispose(): void;
}

function createInk(gl: WebGL2RenderingContext, look: Look, canBlur: boolean): Ink {
  const ink = createSheetPair(gl);
  const liquid = canBlur ? createLiquid(gl, look) : null;
  /** Size of the page that the sheets are made for. */
  let width = 0;
  let height = 0;

  const inkPass = createPass(
    gl,
    inkSource,
    ['u_ink'],
    ['u_keep', 'u_loss', 'u_cell', 'u_stroke', 'u_radius', 'u_strength'],
  );
  gl.uniform1f(inkPass.uniforms.u_radius, trail.radius);

  const trailPass = createPass(
    gl,
    trailSource,
    ['u_ink'],
    ['u_size', 'u_color', 'u_opacity', 'u_solid'],
  );
  gl.uniform3f(trailPass.uniforms.u_color, ...look.ink);
  gl.uniform1f(trailPass.uniforms.u_opacity, trail.opacity);
  gl.uniform1f(trailPass.uniforms.u_solid, trail.solid);

  const resize = (scene: Scene) => {
    if (width === scene.width && height === scene.height) return;
    ({ width, height } = scene);
    ink.resize(Math.ceil(width / trail.inkCell), Math.ceil(height / trail.inkCell));
  };

  /** Makes the old ink thinner and adds the stroke of this frame. */
  const advance = (delta: number, stroke: Step['stroke']) => {
    const { uniforms } = inkPass;
    const { keep, loss } = fadeOver(delta);
    gl.disable(gl.BLEND);
    inkPass.use([ink.current.texture]);
    gl.uniform1f(uniforms.u_keep, keep);
    gl.uniform1f(uniforms.u_loss, loss);
    gl.uniform2f(uniforms.u_cell, width / ink.current.width, height / ink.current.height);
    gl.uniform1f(uniforms.u_strength, stroke?.strength ?? 0);
    if (stroke) {
      const { from, to } = stroke;
      // In WebGL the page begins at the bottom.
      gl.uniform4f(uniforms.u_stroke, from.x, height - from.y, to.x, height - to.y);
    }
    ink.advance(inkPass);
  };

  return {
    draw(scene, { isFirst, stroke }) {
      resize(scene);
      if (isFirst) ink.clear();
      advance(scene.delta, stroke);

      if (liquid && scene.page) {
        liquid.draw(scene, scene.page, ink.current.texture);
        return;
      }
      trailPass.use([ink.current.texture]);
      gl.uniform2f(trailPass.uniforms.u_size, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      trailPass.draw(null);
    },
    dispose() {
      for (const part of [ink, inkPass, trailPass]) part.dispose();
      liquid?.dispose();
    },
  };
}

/**
 * A soft stripe that follows the mouse and fades. While the mouse stands still and the ink is gone,
 * nothing is computed. Without a mouse or with animations turned off there is no trail at all.
 * `canBlur` is whether the page may blur under the ink.
 */
export function createInkTrail(gl: WebGL2RenderingContext, look: Look, canBlur: boolean): Layer {
  const canDraw = canDrawOnSheets(gl);
  let brush = createBrush();
  let ink: Ink | null = null;

  return {
    draw(scene) {
      if (!canDraw || !scene.hasMouse || scene.isStill) {
        ink?.dispose();
        ink = null;
        return;
      }
      if (!ink) {
        // Before the mouse moves for the first time: shaders take a while to get ready.
        ink = createInk(gl, look, canBlur);
        brush = createBrush();
      }
      const step = brush.update(scene.pointer, scene.delta);
      if (step) ink.draw(scene, step);
    },
    dispose() {
      ink?.dispose();
    },
  };
}
