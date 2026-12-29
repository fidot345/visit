import { trail } from '../config/background.ts';
import { createPass, createSheet, createSheetPair, type Sheet } from './gl.ts';
import divergenceSource from './shaders/divergence.frag?raw';
import flowSource from './shaders/flow.frag?raw';
import pressureSource from './shaders/pressure.frag?raw';
import settleSource from './shaders/settle.frag?raw';

/** Water that the cursor stirs. It flows around itself, so the ink in it swirls. */
export interface Water {
  /** The speed of the water in every place, in CSS pixels per second. */
  readonly velocity: WebGLTexture;
  /** Moves the water on. `stir` adds the speed of the cursor to the given sheet. */
  flow(delta: number, stir: ((velocity: Sheet) => void) | null): void;
  /** Takes the size of the page in CSS pixels. Has to be called before the first use. */
  resize(width: number, height: number): void;
  /** Stops the water at once. */
  clear(): void;
  dispose(): void;
}

export function createWater(gl: WebGL2RenderingContext): Water {
  const { waterCell, water } = trail;
  const velocity = createSheetPair(gl, 'RG16F');
  const pressure = createSheetPair(gl, 'R16F');
  const divergence = createSheet(gl, 'R16F');

  const flowPass = createPass(gl, flowSource, ['u_velocity'], ['u_screen', 'u_delta', 'u_keep']);
  const divergencePass = createPass(gl, divergenceSource, ['u_velocity'], []);
  const pressurePass = createPass(gl, pressureSource, ['u_pressure', 'u_divergence'], []);
  const settlePass = createPass(gl, settleSource, ['u_velocity', 'u_pressure'], []);
  const parts = [
    velocity,
    pressure,
    divergence,
    flowPass,
    divergencePass,
    pressurePass,
    settlePass,
  ];

  return {
    get velocity() {
      return velocity.current.texture;
    },
    flow(delta, stir) {
      gl.disable(gl.BLEND);
      flowPass.use([velocity.current.texture]);
      gl.uniform1f(flowPass.uniforms.u_delta, delta);
      gl.uniform1f(flowPass.uniforms.u_keep, Math.exp(-delta / water.slowdown));
      velocity.advance(flowPass);
      stir?.(velocity.current);

      gl.disable(gl.BLEND);
      divergencePass.use([velocity.current.texture]);
      divergencePass.draw(divergence);
      // The pressure of the last frame is a good first guess.
      for (let round = 0; round < water.rounds; round += 1) {
        pressurePass.use([pressure.current.texture, divergence.texture]);
        pressure.advance(pressurePass);
      }
      settlePass.use([velocity.current.texture, pressure.current.texture]);
      velocity.advance(settlePass);
    },
    resize(width, height) {
      for (const sheet of [velocity, pressure, divergence]) {
        sheet.resize(Math.ceil(width / waterCell), Math.ceil(height / waterCell));
      }
      flowPass.use([]);
      gl.uniform2f(flowPass.uniforms.u_screen, width, height);
    },
    clear() {
      velocity.clear();
      pressure.clear();
    },
    dispose() {
      for (const part of parts) part.dispose();
    },
  };
}
