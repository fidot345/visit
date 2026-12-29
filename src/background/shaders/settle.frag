#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_velocity;
uniform sampler2D u_pressure;
out vec4 color;

// The pressure turns the water aside. This is what makes it swirl.
void main() {
  vec2 cell = 1.0 / vec2(textureSize(u_velocity, 0));
  vec2 place = gl_FragCoord.xy * cell;
  float left = texture(u_pressure, place - vec2(cell.x, 0.0)).x;
  float right = texture(u_pressure, place + vec2(cell.x, 0.0)).x;
  float below = texture(u_pressure, place - vec2(0.0, cell.y)).x;
  float above = texture(u_pressure, place + vec2(0.0, cell.y)).x;
  vec2 push = 0.5 * vec2(right - left, above - below);
  color = vec4(texture(u_velocity, place).xy - push, 0.0, 1.0);
}
