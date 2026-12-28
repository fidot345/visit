interface Slot {
  readonly from: number;
  readonly to: number;
}

// Finds the longest quiet gap in a day.
export function longestBreak(
  day: Slot,
  meetings: readonly Slot[],
): Slot {
  const queue = meetings
    .filter((m) => m.from < day.to)
    .sort((a, b) => a.from - b.from);
  queue.push({ ...day, from: day.to });

  let free = day.from;
  let best = { from: free, to: free };
  for (const { from, to } of queue) {
    const gap = from - free;
    if (gap > best.to - best.from) {
      best = { from: free, to: from };
    }
    free = Math.max(free, to);
  }
  return best;
}
