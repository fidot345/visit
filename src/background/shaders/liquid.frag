#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
// The copy of the page with its softer levels. Empty where there are neither photos nor texts.
uniform sampler2D u_page;
uniform vec2 u_size;
// Pixels of the canvas in the radius of the trail.
uniform float u_radius;
uniform vec3 u_color;
uniform float u_opacity;
uniform float u_solid;
// How much of the blur there is now.
uniform float u_strength;
// Pixels of the canvas: how far the page blurs and how far the slope of the ink bends it.
uniform float u_blur;
uniform float u_bend;
out vec4 color;

const float NOTHING = 0.01;
const float LOOKS = 12.0;

//include ink-at

// Looks around in a spiral. The softer level of the copy fills the space between the looks.
vec4 blurredPageAt(vec2 place, float reach) {
  float level = log2(max(1.0, 0.6 * reach));
  vec4 sum = textureLod(u_page, place, level);
  float weights = 1.0;
  for (float look = 0.5; look < LOOKS; look += 1.0) {
    float away = look / LOOKS;
    float angle = 2.4 * look;
    float weight = exp(-2.0 * away);
    sum += weight * textureLod(u_page, place + reach * sqrt(away) * vec2(cos(angle), sin(angle)) / u_size, level);
    weights += weight;
  }
  return sum / weights;
}

void main() {
  vec2 place = gl_FragCoord.xy / u_size;
  float ink = textureLod(u_ink, place, 0.0).x;
  if (ink > NOTHING) ink = inkAt(place);
  vec2 rise = u_radius * vec2(dFdx(ink), dFdy(ink));
  if (ink <= NOTHING) discard;

  // The haze and the blur are one stripe: they have the same shape and fade together.
  float fresh = smoothstep(0.0, u_solid, ink);
  // On black every step of a fading haze is seen as a line. The noise hides the steps.
  float noise = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5;
  vec4 haze = vec4(u_color, 1.0) * u_opacity * fresh + noise / 255.0;
  // It lies under the photos and the texts.
  color = haze * (1.0 - textureLod(u_page, place, 0.0).a);

  float wet = u_strength * fresh;
  if (wet <= 0.0) return;
  vec4 page = blurredPageAt(place - wet * u_bend * rise / u_size, wet * u_blur);
  // The page under the canvas is hidden by its copy. At the edge both are the same, so there is no seam.
  color = mix(color, vec4(page.rgb + haze.rgb * (1.0 - page.a), 1.0), min(1.0, 8.0 * wet));
}
