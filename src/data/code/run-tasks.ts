type Task<T> = () => Promise<T>;

// Runs async tasks, a few at a time.
export async function runTasks<T>(
  tasks: readonly Task<T>[],
  limit: number,
  onProgress: (share: number) => void,
): Promise<T[]> {
  const results: T[] = [];
  const queue = tasks.entries();
  let done = 0;

  const work = async () => {
    for (const [index, task] of queue) {
      results[index] = await task();
      done += 1;
      onProgress(done / tasks.length);
    }
  };

  await Promise.all(
    Array.from({ length: limit }, work),
  );

  return results;
}
