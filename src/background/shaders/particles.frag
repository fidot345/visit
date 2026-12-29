#version 300 es
precision highp float;

const float EXTENT = 3.0;

uniform vec3 u_color;
in float v_opacity;
out vec4 color;

void main() {
  vec2 place = 2.0 * EXTENT * (gl_PointCoord - 0.5);
  color = vec4(u_color, v_opacity * exp(-0.5 * dot(place, place)));
}
