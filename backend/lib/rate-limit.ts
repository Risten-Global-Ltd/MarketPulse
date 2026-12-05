// Per-user and per-provider daily search budgets.
//
// NOTE ON DURABILITY: this default is an in-memory store. On serverless hosts
// (e.g. Vercel) each instance has its own memory, so limits are per-instance and
// reset on cold start. For production-grade, cross-instance limits, implement the
// Store interface below against Upstash Redis / your database and pass it in.

export interface BudgetStore {
  get(key: string): { day: string; used: number } | undefined;
  set(key: string, value: { day: string; used: number }): void;
}

class MemoryStore implements BudgetStore {
  private m = new Map<string, { day: string; used: number }>();
  get(key: string) { return this.m.get(key); }
  set(key: string, value: { day: string; used: number }) { this.m.set(key, value); }
}

const defaultStore: BudgetStore = new MemoryStore();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function dailyBudget(): number {
  const n = Number(process.env.DAILY_SEARCH_BUDGET);
  return Number.isFinite(n) && n > 0 ? n : 150;
}
export function perUserDailyBudget(): number {
  const n = Number(process.env.PER_USER_DAILY_SEARCH_BUDGET);
  return Number.isFinite(n) && n > 0 ? n : 40;
}
export function overagesEnabled(): boolean {
  return process.env.ALLOW_PAID_OVERAGES === "true";
}

export type BudgetCheck = { allowed: boolean; used: number; limit: number; scope: string };

/** Check and (if allowed) consume one unit from the given budget key. */
export function consume(key: string, limit: number, store: BudgetStore = defaultStore): BudgetCheck {
  const d = today();
  const bucket = store.get(key);
  let used = bucket && bucket.day === d ? bucket.used : 0;
  if (!overagesEnabled() && used >= limit) {
    return { allowed: false, used, limit, scope: key };
  }
  used += 1;
  store.set(key, { day: d, used });
  return { allowed: true, used, limit, scope: key };
}

export function peek(key: string, limit: number, store: BudgetStore = defaultStore): BudgetCheck {
  const d = today();
  const bucket = store.get(key);
  const used = bucket && bucket.day === d ? bucket.used : 0;
  return { allowed: used < limit, used, limit, scope: key };
}

export { defaultStore };
