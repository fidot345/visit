#version 300 es

// Smaller than this many pixels a dot would blink while it moves from pixel to pixel.
const float SMALLEST = 0.6;
// The square of a dot in its radii: farther from the centre nothing is seen.
const float EXTENT = 3.0;

// Centre and radius in CSS pixels, opacity.
in vec4 a_dot;
uniform vec2 u_screen;
uniform float u_ratio;
out float v_opacity;

void main() {
  float radius = a_dot.z * u_ratio;
  float drawn = max(radius, SMALLEST);
  // A dot that had to get larger gets fainter by as much.
  v_opacity = a_dot.w * (radius * radius) / (drawn * drawn);
  gl_PointSize = 2.0 * EXTENT * drawn;
  gl_Position = vec4((2.0 * a_dot.xy / u_screen - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
}
