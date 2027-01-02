#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
uniform vec2 u_size;
uniform vec3 u_color;
uniform float u_opacity;
uniform float u_solid;
out vec4 color;

const float NOTHING = 0.01;

//include ink-at

void main() {
  vec2 place = gl_FragCoord.xy / u_size;
  // Most of the screen has no ink. One look is enough there: this keeps old cards fast.
  if (textureLod(u_ink, place, 0.0).x <= NOTHING) discard;
  float cover = u_opacity * smoothstep(0.0, u_solid, inkAt(place));
  color = vec4(u_color * cover, cover);
}
