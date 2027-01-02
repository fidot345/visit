import { trail } from '../config/background.ts';
import { createBrush, fadeOver, type Step, type Stroke } from './brush.ts';
import { canDrawOnSheets, createPass, createSheetPair, type Sheet } from './gl.ts';
import { createLiquid } from './liquid.ts';
import type { Layer, Look, Scene } from './renderer.ts';
import inkSource from './shaders/ink.frag?raw';
import strokeSource from './shaders/stroke.frag?raw';
import trailSource from './shaders/trail.frag?raw';
import { createWater } from './water.ts';

/** An even curve from -1 to 1 that does not look like it repeats. */
const wave = (way: number) => (Math.sin(way) + Math.sin(1.618 * way + 2)) / 2;

interface Ink {
  draw(scene: Scene, step: Step): void;
  dispose(): void;
}

function createInk(gl: WebGL2RenderingContext, look: Look, canBlur: boolean): Ink {
  const { inkCell, water: stir, currents, visible, rim } = trail;
  const ink = createSheetPair(gl, 'R16F');
  const water = createWater(gl);
  const liquid = canBlur ? createLiquid(gl, look) : null;
  /** Size of the page that the sheets are made for. */
  let width = 0;
  let height = 0;

  const strokePass = createPass(
    gl,
    strokeSource,
    [],
    ['u_cell', 'u_stroke', 'u_radius', 'u_flow', 'u_value'],
  );
  gl.uniform1f(strokePass.uniforms.u_flow, trail.flow);

  const inkPass = createPass(
    gl,
    inkSource,
    ['u_ink', 'u_velocity'],
    ['u_screen', 'u_delta', 'u_spread', 'u_keep', 'u_loss', 'u_currents'],
  );

  const trailPass = createPass(
    gl,
    trailSource,
    ['u_ink'],
    [
      'u_size',
      'u_radius',
      'u_color',
      'u_darkness',
      'u_visible',
      'u_rimColor',
      'u_rimEdge',
      'u_rimShade',
    ],
  );
  const { uniforms } = trailPass;
  const [red, green, blue] = look.inkRim;
  gl.uniform3f(uniforms.u_color, ...look.ink);
  gl.uniform1f(uniforms.u_darkness, trail.darkness);
  gl.uniform2f(uniforms.u_visible, visible.from, visible.to);
  gl.uniform3f(
    uniforms.u_rimColor,
    red * rim.brightness,
    green * rim.brightness,
    blue * rim.brightness,
  );
  gl.uniform3f(uniforms.u_rimEdge, rim.from, rim.peak, rim.to);
  gl.uniform1f(uniforms.u_rimShade, rim.shade);

  const resize = (scene: Scene) => {
    if (width === scene.width && height === scene.height) return;
    ({ width, height } = scene);
    ink.resize(Math.ceil(width / inkCell), Math.ceil(height / inkCell));
    water.resize(width, height);
    inkPass.use([]);
    gl.uniform2f(inkPass.uniforms.u_screen, width, height);
  };

  /** Leaves `x` and `y` on the sheet along the stroke. Where the stroke is thin, less of them. */
  const paint = (sheet: Sheet, { from, to }: Stroke, radius: number, x: number, y: number) => {
    strokePass.use([]);
    gl.uniform2f(strokePass.uniforms.u_cell, width / sheet.width, height / sheet.height);
    // In WebGL the page begins at the bottom.
    gl.uniform4f(strokePass.uniforms.u_stroke, from.x, height - from.y, to.x, height - to.y);
    gl.uniform1f(strokePass.uniforms.u_radius, radius);
    gl.uniform2f(strokePass.uniforms.u_value, x, y);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    strokePass.draw(sheet);
  };

  /**
   * The cursor pulls the water along and a little to the left and to the right in turn, so it swirls.
   * It is never fast: the ink has to stay calm.
   */
  const stirBy = (stroke: Stroke, delta: number) => (velocity: Sheet) => {
    const aheadX = (stir.push * (stroke.to.x - stroke.from.x)) / delta;
    const aheadY = (stir.push * (stroke.from.y - stroke.to.y)) / delta;
    const aside = stir.sway * wave(stroke.travelled / stir.swayLength);
    const x = aheadX - aside * aheadY;
    const y = aheadY + aside * aheadX;
    const limit = Math.min(1, stir.fastest / Math.hypot(x, y));
    paint(velocity, stroke, stir.radius, x * limit, y * limit);
  };

  return {
    draw(scene, { isFirst, stroke }) {
      const { time, delta, hasWater, ratio, page } = scene;
      resize(scene);
      if (isFirst) {
        ink.clear();
        water.clear();
      }
      if (hasWater) water.flow(delta, stroke && stirBy(stroke, delta));

      const { keep, loss } = fadeOver(delta);
      gl.disable(gl.BLEND);
      inkPass.use([ink.current.texture, water.velocity]);
      gl.uniform1f(inkPass.uniforms.u_delta, hasWater ? delta : 0);
      gl.uniform1f(inkPass.uniforms.u_spread, Math.sqrt(8 * trail.spread * delta));
      gl.uniform1f(inkPass.uniforms.u_keep, keep);
      gl.uniform1f(inkPass.uniforms.u_loss, loss);
      gl.uniform3f(inkPass.uniforms.u_currents, currents.size, currents.speed, time);
      ink.advance(inkPass);
      if (stroke) {
        const blot = 1 + trail.uneven * wave(stroke.travelled / trail.unevenLength);
        paint(ink.current, stroke, trail.radius * blot, 1, 0);
      }

      if (liquid && page) {
        liquid.draw(scene, page, ink.current.texture, water.velocity);
        return;
      }
      trailPass.use([ink.current.texture]);
      gl.uniform2f(uniforms.u_size, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(uniforms.u_radius, trail.radius * ratio);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      trailPass.draw(null);
    },
    dispose() {
      for (const part of [ink, water, strokePass, inkPass, trailPass]) part.dispose();
      liquid?.dispose();
    },
  };
}

/**
 * Black ink that follows the mouse and fades. While the mouse stands still and the ink is gone,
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
