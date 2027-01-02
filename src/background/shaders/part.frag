#version 300 es
precision highp float;

uniform sampler2D u_part;
in vec2 v_spot;
out vec4 color;

void main() {
  color = texture(u_part, v_spot);
}
