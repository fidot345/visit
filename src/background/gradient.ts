import { createProgram } from './gl.ts';
import type { Layer, Look } from './renderer.ts';
import fragmentSource from './shaders/gradient.frag?raw';
import vertexSource from './shaders/gradient.vert?raw';

/** The CSS gradient of the page without its rings. Covers the whole canvas. */
export function createGradient(gl: WebGL2RenderingContext, look: Look): Layer {
  const program = createProgram(gl, vertexSource, fragmentSource);
  const sizeUniform = gl.getUniformLocation(program, 'u_size');

  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, 'u_centre'), look.centre.x, look.centre.y);
  gl.uniform3f(gl.getUniformLocation(program, 'u_light'), ...look.light);
  gl.uniform3f(gl.getUniformLocation(program, 'u_corner'), ...look.corner);

  return {
    draw({ page }) {
      if (page) {
        // The canvas lies over the page, and the page has the same colours under its content.
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gl.useProgram(program);
      gl.uniform2f(sizeUniform, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}
