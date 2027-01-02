import { createCloud, valuesPerDot } from './cloud.ts';
import { createProgram } from './gl.ts';
import type { Layer, Look } from './renderer.ts';
import fragmentSource from './shaders/particles.frag?raw';
import vertexSource from './shaders/particles.vert?raw';

/** Dots that float over the gradient and part around the cursor. */
export function createParticles(gl: WebGL2RenderingContext, look: Look): Layer {
  const cloud = createCloud();
  const program = createProgram(gl, vertexSource, fragmentSource);
  const screenUniform = gl.getUniformLocation(program, 'u_screen');
  const ratioUniform = gl.getUniformLocation(program, 'u_ratio');
  const isOverUniform = gl.getUniformLocation(program, 'u_isOver');
  const dotAttribute = gl.getAttribLocation(program, 'a_dot');

  gl.useProgram(program);
  gl.uniform3f(gl.getUniformLocation(program, 'u_color'), ...look.dot);

  const buffer = gl.createBuffer();
  const attributes = gl.createVertexArray();
  gl.bindVertexArray(attributes);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, cloud.values.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(dotAttribute);
  gl.vertexAttribPointer(dotAttribute, valuesPerDot, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return {
    draw(scene) {
      const count = cloud.update(scene);
      if (count === 0) return;

      gl.useProgram(program);
      gl.uniform2f(screenUniform, scene.width, scene.height);
      gl.uniform1f(ratioUniform, scene.ratio);
      gl.uniform1i(isOverUniform, scene.page ? 1 : 0);
      if (scene.page) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, scene.page.texture);
      }
      gl.bindVertexArray(attributes);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloud.values, 0, count * valuesPerDot);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteVertexArray(attributes);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
