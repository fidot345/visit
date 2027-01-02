#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
uniform sampler2D u_velocity;
// The copy of the page with its softer levels. Empty where there are neither photos nor texts.
uniform sampler2D u_page;
uniform vec2 u_size;
// Pixels of the canvas in the radius of a fresh stroke.
uniform float u_radius;
uniform vec3 u_color;
uniform float u_darkness;
uniform vec2 u_visible;
// Which ink blurs the page, and how much of the effect there is now.
uniform vec2 u_fresh;
uniform float u_strength;
// Pixels of the canvas: how far the page blurs, how far the slope of the ink bends it, and how far the
// water drags it for a speed of one CSS pixel per second.
uniform float u_blur;
uniform float u_bend;
uniform float u_drag;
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

  // The haze lies under the photos and the texts, and they have sharp edges where the ink is old.
  float cover = u_darkness * smoothstep(u_visible.x, u_visible.y, ink);
  // On black every step of a fading haze is seen as a line. The noise hides the steps.
  float noise = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5;
  vec4 haze = vec4(u_color, 1.0) * cover + noise / 255.0;
  color = haze * (1.0 - textureLod(u_page, place, 0.0).a);

  float wet = u_strength * smoothstep(u_fresh.x, u_fresh.y, ink);
  if (wet <= 0.0) return;
  vec2 shift = u_bend * rise + u_drag * textureLod(u_velocity, place, 0.0).xy;
  vec4 page = blurredPageAt(place - wet * shift / u_size, wet * u_blur);
  // The page under the canvas is hidden by its copy. At the edge both are the same, so there is no seam.
  color = mix(color, vec4(page.rgb + haze.rgb * (1.0 - page.a), 1.0), min(1.0, 8.0 * wet));
}
