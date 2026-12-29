#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_velocity;
out vec4 color;

// How much more water leaves a cell than comes in.
void main() {
  vec2 cell = 1.0 / vec2(textureSize(u_velocity, 0));
  vec2 place = gl_FragCoord.xy * cell;
  float left = texture(u_velocity, place - vec2(cell.x, 0.0)).x;
  float right = texture(u_velocity, place + vec2(cell.x, 0.0)).x;
  float below = texture(u_velocity, place - vec2(0.0, cell.y)).y;
  float above = texture(u_velocity, place + vec2(0.0, cell.y)).y;
  color = vec4(0.5 * (right - left + above - below), 0.0, 0.0, 1.0);
}
