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
