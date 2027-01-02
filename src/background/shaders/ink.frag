#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
uniform float u_keep;
uniform float u_loss;
// CSS pixels in one cell of the picture of the ink.
uniform vec2 u_cell;
// Where the stroke of this frame begins and ends, in CSS pixels. Without a stroke its ink is 0.
uniform vec4 u_stroke;
uniform float u_radius;
uniform float u_strength;
out vec4 color;

// The old ink gets thinner, and the new stroke lies over it. The stroke is everything near the path of
// the cursor, so it has a round end. Strokes do not add up: where they meet, the stripe stays even.
void main() {
  float old = u_keep * texelFetch(u_ink, ivec2(gl_FragCoord.xy), 0).x - u_loss;

  vec2 way = u_stroke.zw - u_stroke.xy;
  vec2 place = gl_FragCoord.xy * u_cell - u_stroke.xy;
  float share = clamp(dot(place, way) / max(dot(way, way), 0.0001), 0.0, 1.0);
  float away = min(1.0, length(place - share * way) / u_radius);
  float soft = 1.0 - away * away;

  color = vec4(max(max(0.0, old), u_strength * soft * soft), 0.0, 0.0, 1.0);
}
