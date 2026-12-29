#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_velocity;
uniform vec2 u_screen;
uniform float u_delta;
uniform float u_keep;
out vec4 color;

// The water carries its own speed along and slowly loses it.
void main() {
  vec2 place = gl_FragCoord.xy / vec2(textureSize(u_velocity, 0));
  vec2 velocity = texture(u_velocity, place).xy;
  color = vec4(u_keep * texture(u_velocity, place - u_delta * velocity / u_screen).xy, 0.0, 1.0);
}
