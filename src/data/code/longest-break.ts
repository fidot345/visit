interface Slot {
  readonly start: number;
  readonly end: number;
}

const size = (slot: Slot) =>
  slot.end - slot.start;

// Finds the longest quiet gap in a busy day.
export function longestBreak(
  day: Slot,
  meetings: readonly Slot[],
): Slot {
  const queue = meetings.toSorted(
    (a, b) => a.start - b.start,
  );
  let best: Slot = { ...day, end: day.start };
  let free = day.start;

  for (const { start, end } of queue) {
    const until = Math.min(start, day.end);
    const gap = { start: free, end: until };
    if (size(gap) > size(best)) best = gap;
    free = Math.max(free, end);
  }

  const rest = { start: free, end: day.end };
  return size(rest) > size(best) ? rest : best;
}
