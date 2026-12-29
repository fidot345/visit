#version 300 es
precision highp float;

uniform vec2 u_cell;
// Where the stroke begins and ends.
uniform vec4 u_stroke;
uniform float u_radius;
uniform float u_flow;
// What the stroke brings: ink or the speed of the water.
uniform vec2 u_value;
out vec4 color;

// How much of a soft round brush has passed a point at this distance: from -1 to 1.
float passed(float distance) {
  return sign(distance) * sqrt(1.0 - exp(-1.2732 * distance * distance));
}

void main() {
  vec2 way = u_stroke.zw - u_stroke.xy;
  float size = length(way);
  vec2 along = way / size;
  vec2 place = (gl_FragCoord.xy * u_cell - u_stroke.xy) / u_radius;

  // The whole path of the brush in this frame at once. Two short strokes give the same as a long one,
  // so there are no beads after a fast mouse and the trail does not depend on the frame rate.
  float ahead = dot(place, along);
  float aside = dot(place, vec2(-along.y, along.x));
  float amount = 0.5 * (passed(ahead) - passed(ahead - size / u_radius)) * exp(-aside * aside);
  color = vec4(u_value, 0.0, 1.0 - exp(-u_flow * amount));
}
