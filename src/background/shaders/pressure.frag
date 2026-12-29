#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_pressure;
uniform sampler2D u_divergence;
out vec4 color;

// One round of looking for the pressure that makes as much water leave every cell as comes in.
void main() {
  vec2 cell = 1.0 / vec2(textureSize(u_pressure, 0));
  vec2 place = gl_FragCoord.xy * cell;
  float around = texture(u_pressure, place - vec2(cell.x, 0.0)).x +
    texture(u_pressure, place + vec2(cell.x, 0.0)).x +
    texture(u_pressure, place - vec2(0.0, cell.y)).x +
    texture(u_pressure, place + vec2(0.0, cell.y)).x;
  color = vec4(0.25 * (around - texture(u_divergence, place).x), 0.0, 0.0, 1.0);
}
