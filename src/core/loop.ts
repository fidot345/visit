import { longestFrame } from '../config/quality.ts';

/** One frame of the animation, in seconds. */
export interface Moment {
  /** Since the first frame. Stands still together with the picture while the tab is hidden. */
  readonly time: number;
  /** Since the last frame. */
  readonly delta: number;
}

type Task = (moment: Moment) => void;

/** The only loop of the site: everything that moves on a canvas is drawn from here. */
const tasks = new Set<Task>();
let request = 0;
let lastFrame: number | null = null;
let time = 0;

function tick(now: number): void {
  request = requestAnimationFrame(tick);
  const delta = lastFrame === null ? 0 : Math.min(longestFrame, (now - lastFrame) / 1000);
  lastFrame = now;
  time += delta;
  for (const task of tasks) task({ time, delta });
}

/** Runs only while there is something to draw and somebody can see it. */
function update(): void {
  const isNeeded = tasks.size > 0 && !document.hidden;
  if (isNeeded && request === 0) {
    lastFrame = null;
    request = requestAnimationFrame(tick);
  } else if (!isNeeded) {
    cancelAnimationFrame(request);
    request = 0;
  }
}

/** Calls the task in every frame until the returned function is called. */
export function onEveryFrame(task: Task): () => void {
  if (tasks.size === 0) document.addEventListener('visibilitychange', update);
  tasks.add(task);
  update();

  return () => {
    tasks.delete(task);
    if (tasks.size === 0) document.removeEventListener('visibilitychange', update);
    update();
  };
}
