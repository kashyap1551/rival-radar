// Time limits for work that cannot be cancelled. Used by the steps that run in a route of 60 seconds.

/** Gives `work` this long. When time is up, `late` is the answer, and whatever `work` finds afterwards is ignored. */
export async function within<T>(ms: number, work: Promise<T>, late: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work, new Promise<T>((resolve) => (timer = setTimeout(() => resolve(late), ms)))]);
  } finally {
    clearTimeout(timer);
  }
}
