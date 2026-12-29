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
    draw() {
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
