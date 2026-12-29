#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
uniform vec2 u_size;
// Pixels of the canvas in the radius of a fresh stroke.
uniform float u_radius;
uniform vec3 u_color;
uniform float u_darkness;
uniform vec2 u_visible;
uniform vec3 u_rimColor;
// Which ink is the edge, and how much light gets to its dark side.
uniform vec3 u_rimEdge;
uniform float u_rimShade;
out vec4 color;

// Where the light comes from, as in the gradient: from above and from the left.
const vec2 LIGHT = vec2(-0.6, 0.8);

// The picture of the ink is small. A cubic curve between its cells hides them, a straight line does not.
float inkAt(vec2 place) {
  vec2 size = vec2(textureSize(u_ink, 0));
  vec2 spot = place * size - 0.5;
  vec2 cell = floor(spot);
  vec2 after = spot - cell;
  vec2 before = 1.0 - after;
  vec2 first = before * before * before / 6.0;
  vec2 second = (4.0 + 3.0 * after * after * (after - 2.0)) / 6.0;
  vec2 last = after * after * after / 6.0;
  vec2 near = first + second;
  vec2 far = 1.0 - near;
  vec2 low = (cell - 0.5 + second / near) / size;
  vec2 high = (cell + 1.5 + last / far) / size;
  return near.y * (near.x * textureLod(u_ink, low, 0.0).x + far.x * textureLod(u_ink, vec2(high.x, low.y), 0.0).x) +
    far.y * (near.x * textureLod(u_ink, vec2(low.x, high.y), 0.0).x + far.x * textureLod(u_ink, high, 0.0).x);
}

void main() {
  vec2 place = gl_FragCoord.xy / u_size;
  // Most of the screen has no ink that can be seen. One look is enough there: this keeps old cards fast.
  float ink = textureLod(u_ink, place, 0.0).x;
  if (ink > u_rimEdge.x) ink = inkAt(place);
  float cover = u_darkness * smoothstep(u_visible.x, u_visible.y, ink);

  // The light lies where the ink gets thin quickly: along the edge and not over a fading spot.
  vec2 rise = u_radius * vec2(dFdx(ink), dFdy(ink));
  float slope = length(rise);
  float lit = 0.5 - 0.5 * dot(rise, LIGHT) / max(slope, 0.001);
  float shine = min(1.0, 1.5 * slope) * mix(u_rimShade, 1.0, lit);
  float edge = smoothstep(u_rimEdge.x, u_rimEdge.y, ink) * (1.0 - smoothstep(u_rimEdge.y, u_rimEdge.z, ink));
  if (ink <= u_rimEdge.x) discard;
  color = vec4(u_color * cover + u_rimColor * edge * shine, cover);
}
