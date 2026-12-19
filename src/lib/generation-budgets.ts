/**
 * Generation budgets are shared by the route, browser and lease holders.
 * The provider deadline leaves time to return an error/result before the
 * browser expires, and locks outlive the work they protect.
 */
export const GENERATION_BUDGETS = {
  tutorialProviderMs: 95_000,
  tutorialServerMs: 110_000,
  tutorialClientMs: 130_000,
  tutorialQuotaLeaseMs: 150_000,
  referenceFetchMs: 20_000,
  masterServerMs: 165_000,
  masterEditMs: 125_000,
  masterValidationMs: 12_000,
  masterClientMs: 190_000,
  stageClientMs: 290_000,
  uploadMs: 30_000,
  leaseMs: 120_000,
  leaseRenewMs: 25_000,
  masterQuotaLeaseMs: 210_000,
  authMs: 15_000,
} as const;

export function remainingBudgetMs(startedAt: number, budgetMs: number, now = Date.now()): number {
  return Math.max(0, budgetMs - Math.max(0, now - startedAt));
}

/** Do not begin another paid edit with only a few seconds left on the clock. */
export function hasTimeForAnotherEdit(remainingMs: number): boolean {
  return remainingMs >= 55_000;
}

export class OperationTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationTimeoutError";
  }
}

/** Bounds an SDK call that doesn't accept an AbortSignal. The caller must
 * cancel/ignore late work where applicable. Timers are always cleared. */
export async function withTimeout<T>(
  operation: PromiseLike<T>, ms: number, message: string, cancel?: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new OperationTimeoutError(message));
          try { cancel?.(); } catch { /* best effort */ }
        }, ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
