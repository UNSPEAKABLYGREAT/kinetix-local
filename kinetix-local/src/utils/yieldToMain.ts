interface SchedulerLike {
  yield?: () => Promise<void>;
}

/**
 * Yields control back to the browser main thread so heavy loops stay under the 50ms long-task budget.
 */
export async function yieldToMain(): Promise<void> {
  if (typeof window !== 'undefined') {
    const win = window as Window & { scheduler?: SchedulerLike };
    if (win.scheduler && typeof win.scheduler.yield === 'function') {
      await win.scheduler.yield();
      return;
    }
  }
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Tracks a 50ms deadline and yields when exceeded inside async loops.
 */
export function createFrameBudget(budgetMs = 50): () => Promise<void> {
  let deadline = performance.now() + budgetMs;
  return async () => {
    if (performance.now() >= deadline) {
      await yieldToMain();
      deadline = performance.now() + budgetMs;
    }
  };
}
