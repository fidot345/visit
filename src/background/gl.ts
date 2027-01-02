import screenSource from './shaders/gradient.vert?raw';
import inkAtSource from './shaders/ink-at.glsl?raw';

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('No shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export function createProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram {
  const program = gl.createProgram();
  const shaders = [
    compile(gl, gl.VERTEX_SHADER, vertexSource),
    compile(gl, gl.FRAGMENT_SHADER, fragmentSource),
  ];
  for (const shader of shaders) gl.attachShader(program, shader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = shaders.map((shader) => gl.getShaderInfoLog(shader));
    throw new Error([gl.getProgramInfoLog(program), ...logs].filter(Boolean).join('\n'));
  }
  // The program keeps what it needs.
  for (const shader of shaders) gl.deleteShader(shader);
  return program;
}

/** A shader that fills everything it draws on. Its textures are numbered in the given order. */
export interface Pass<Name extends string> {
  readonly uniforms: Readonly<Record<Name, WebGLUniformLocation | null>>;
  use(textures: readonly WebGLTexture[]): void;
  /** Draws on the sheet, or on the canvas without one. */
  draw(sheet: Sheet | null): void;
  dispose(): void;
}

export function createPass<Name extends string>(
  gl: WebGL2RenderingContext,
  fragmentSource: string,
  textureNames: readonly string[],
  uniformNames: readonly Name[],
): Pass<Name> {
  // Shaders cannot import anything by themselves.
  const source = fragmentSource.replace('//include ink-at', () => inkAtSource);
  const program = createProgram(gl, screenSource, source);
  gl.useProgram(program);
  textureNames.forEach((name, unit) => {
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  });

  return {
    uniforms: Object.fromEntries(
      uniformNames.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Record<Name, WebGLUniformLocation | null>,
    use(textures) {
      gl.useProgram(program);
      textures.forEach((texture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      });
    },
    draw(sheet) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet?.framebuffer ?? null);
      gl.viewport(
        0,
        0,
        sheet?.width ?? gl.drawingBufferWidth,
        sheet?.height ?? gl.drawingBufferHeight,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
    },
  };
}

/** Whether the graphics card can draw on sheets. Some old ones cannot. */
export const canDrawOnSheets = (gl: WebGL2RenderingContext) =>
  (gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float')) !==
  null;

/** A texture that shaders draw on and read from. Its numbers may be below 0 and above 1. */
export interface Sheet {
  readonly texture: WebGLTexture;
  readonly framebuffer: WebGLFramebuffer;
  readonly width: number;
  readonly height: number;
  /** Has to be called before the first use. Whatever is on the sheet is gone. */
  resize(width: number, height: number): void;
  clear(): void;
  dispose(): void;
}

/** `format` is one number in a cell or two. */
export function createSheet(gl: WebGL2RenderingContext, format: 'R16F' | 'RG16F'): Sheet {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  let size = { width: 0, height: 0 };
  return {
    texture,
    framebuffer,
    get width() {
      return size.width;
    },
    get height() {
      return size.height;
    },
    resize(width, height) {
      size = { width, height };
      const parts = format === 'R16F' ? gl.RED : gl.RG;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl[format], width, height, 0, parts, gl.HALF_FLOAT, null);
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dispose() {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
    },
  };
}

/** A picture in colours that can be read softer than it is. Its size does not change. */
export interface Picture {
  readonly texture: WebGLTexture;
  readonly framebuffer: WebGLFramebuffer;
  readonly width: number;
  readonly height: number;
  /** Makes every softer level from the one before it. They keep the old picture until then. */
  soften(): void;
  dispose(): void;
}

/** Levels of a picture: the last one is 16 times smaller, and no blur needs a softer one. */
const pictureLevels = 5;

export function createPicture(gl: WebGL2RenderingContext, width: number, height: number): Picture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const levels = Math.min(pictureLevels, Math.floor(Math.log2(Math.max(width, height))) + 1);
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  return {
    texture,
    framebuffer,
    width,
    height,
    soften() {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    dispose() {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
    },
  };
}

/** Two sheets that take turns, because a shader cannot read the sheet it draws on. */
export interface SheetPair {
  /** The sheet with the latest picture. */
  readonly current: Sheet;
  /** Draws the next picture from the current one with a pass that is ready to draw. */
  advance(pass: Pick<Pass<string>, 'draw'>): void;
  resize(width: number, height: number): void;
  clear(): void;
  dispose(): void;
}

export function createSheetPair(...options: Parameters<typeof createSheet>): SheetPair {
  let current = createSheet(...options);
  let next = createSheet(...options);
  return {
    get current() {
      return current;
    },
    advance(pass) {
      pass.draw(next);
      [current, next] = [next, current];
    },
    resize(width, height) {
      current.resize(width, height);
      next.resize(width, height);
    },
    clear() {
      current.clear();
    },
    dispose() {
      current.dispose();
      next.dispose();
    },
  };
}
