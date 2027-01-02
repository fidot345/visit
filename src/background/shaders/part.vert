#version 300 es

// Left, top, width and height in shares of the screen from its upper left corner.
uniform vec4 u_place;
out vec2 v_spot;

void main() {
  v_spot = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 place = u_place.xy + u_place.zw * v_spot;
  gl_Position = vec4((2.0 * place - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
}
