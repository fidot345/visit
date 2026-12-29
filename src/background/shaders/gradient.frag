#version 300 es
precision highp float;

uniform vec2 u_size;
uniform vec2 u_centre;
uniform vec3 u_light;
uniform vec3 u_corner;
out vec4 color;

float random(vec2 place) {
  vec3 p = fract(place.xyx * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec2 place = gl_FragCoord.xy / u_size;
  place.y = 1.0 - place.y;

  // The same ellipse as in CSS: 0 in the centre of the light, 1 in the farthest corner.
  vec2 reach = sqrt(2.0) * max(u_centre, 1.0 - u_centre);
  float shade = length((place - u_centre) / reach);
  // The light has no peak and no crease. At 0.4 it passes through the middle colour of the CSS.
  vec3 light = mix(u_light, u_corner, smoothstep(0.0, 1.0, shade));

  // A screen has only 256 shades, so a slow gradient falls into rings. The noise hides the steps.
  float noise = random(gl_FragCoord.xy) + random(gl_FragCoord.yx + 71.7) - 1.0;
  color = vec4(light + noise / 255.0, 1.0);
}
