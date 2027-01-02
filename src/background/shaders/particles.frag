#version 300 es
precision highp float;

const float EXTENT = 3.0;

uniform vec3 u_color;
// The copy of the page, if the canvas lies over it: photos and texts cover the dots.
uniform sampler2D u_page;
uniform bool u_isOver;
in float v_opacity;
out vec4 color;

void main() {
  vec2 place = 2.0 * EXTENT * (gl_PointCoord - 0.5);
  color = vec4(u_color, v_opacity * exp(-0.5 * dot(place, place)));
  if (u_isOver) color.a *= 1.0 - texelFetch(u_page, ivec2(gl_FragCoord.xy), 0).a;
}
