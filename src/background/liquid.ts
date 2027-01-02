import { liquid, trail } from '../config/background.ts';
import { createPass } from './gl.ts';
import type { PageCopy } from './page-copy.ts';
import type { Look, Scene } from './renderer.ts';
import liquidSource from './shaders/liquid.frag?raw';

export interface Liquid {
  /** Draws the haze under the page and the blurred page where the ink is fresh. */
  draw(scene: Scene, page: PageCopy, ink: WebGLTexture, velocity: WebGLTexture): void;
  dispose(): void;
}

/** The trail on a page that the canvas lies over: photos and texts blur and bend like in water. */
export function createLiquid(gl: WebGL2RenderingContext, look: Look): Liquid {
  const { visible } = trail;
  const { fresh } = liquid;
  const pass = createPass(
    gl,
    liquidSource,
    ['u_ink', 'u_velocity', 'u_page'],
    [
      'u_size',
      'u_radius',
      'u_color',
      'u_darkness',
      'u_visible',
      'u_fresh',
      'u_strength',
      'u_blur',
      'u_bend',
      'u_drag',
    ],
  );
  const { uniforms } = pass;
  gl.uniform3f(uniforms.u_color, ...look.ink);
  gl.uniform1f(uniforms.u_darkness, trail.darkness);
  gl.uniform2f(uniforms.u_visible, visible.from, visible.to);
  gl.uniform2f(uniforms.u_fresh, fresh.from, fresh.to);
  let strength = 1;

  return {
    draw({ delta, ratio }, page, ink, velocity) {
      // The copy knows nothing about a selection, so a text that is being selected stays as it is.
      const isSelecting = document.getSelection()?.isCollapsed === false;
      strength += ((isSelecting ? 0 : 1) - strength) * (1 - Math.exp(-delta / liquid.calm));

      page.soften();
      pass.use([ink, velocity, page.texture]);
      gl.uniform2f(uniforms.u_size, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(uniforms.u_radius, trail.radius * ratio);
      gl.uniform1f(uniforms.u_strength, strength);
      gl.uniform1f(uniforms.u_blur, liquid.blur * ratio);
      gl.uniform1f(uniforms.u_bend, liquid.bend * ratio);
      gl.uniform1f(uniforms.u_drag, liquid.drag * ratio);
      gl.disable(gl.BLEND);
      pass.draw(null);
    },
    dispose() {
      pass.dispose();
    },
  };
}
