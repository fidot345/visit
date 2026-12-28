interface Spring {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
}

// Moves a spring from 0 to 1 at 60 fps.
export function springPath(
  { stiffness, damping, mass }: Spring,
  frames: number,
): number[] {
  const step = 1 / 60;
  const path: number[] = [];
  let x = 0;
  let speed = 0;

  while (path.length < frames) {
    const pull = stiffness * (1 - x);
    const friction = damping * speed;
    const force = pull - friction;
    speed += (force / mass) * step;
    x += speed * step;
    path.push(x);
  }
  return path;
}
