#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D u_ink;
uniform sampler2D u_velocity;
uniform vec2 u_screen;
uniform float u_delta;
// How far the ink spreads in this frame, in CSS pixels.
uniform float u_spread;
uniform float u_keep;
uniform float u_loss;
// Currents that are always in the water: size in CSS pixels, speed in pixels per second, time.
uniform vec3 u_currents;
out vec4 color;

// A few slow waves across each other. Each one only shifts the water along itself, so nowhere does the
// water gather or run out. They pull the smooth edge of the ink into tongues.
vec2 currentsAt(vec2 place) {
  vec2 sum = vec2(0.0);
  for (float wave = 0.0; wave < 5.0; wave += 1.0) {
    // The golden angle: no two waves go the same way.
    float angle = 2.4 * wave;
    vec2 way = vec2(cos(angle), sin(angle));
    float size = u_currents.x * (0.8 + 0.2 * wave);
    float phase = dot(way, place) / size + 1.7 * wave + u_currents.z * (0.5 + 0.1 * wave);
    sum += vec2(-way.y, way.x) * cos(phase);
  }
  return 0.6 * u_currents.y * sum;
}

// The water carries the ink, the ink spreads a little and gets thinner.
void main() {
  vec2 place = gl_FragCoord.xy / vec2(textureSize(u_ink, 0));
  vec2 velocity = texture(u_velocity, place).xy + currentsAt(place * u_screen);
  vec2 from = place - u_delta * velocity / u_screen;
  vec2 reach = u_spread / u_screen;
  float around = texture(u_ink, from - vec2(reach.x, 0.0)).x +
    texture(u_ink, from + vec2(reach.x, 0.0)).x +
    texture(u_ink, from - vec2(0.0, reach.y)).x +
    texture(u_ink, from + vec2(0.0, reach.y)).x;
  float ink = 0.5 * texture(u_ink, from).x + 0.125 * around;
  color = vec4(max(0.0, u_keep * ink - u_loss), 0.0, 0.0, 1.0);
}
