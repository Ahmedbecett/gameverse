/* Observability: structured logs, metrics registry, timing helpers.
   In-memory with ring buffers — swap the sink in production.
   Headless-testable: no required I/O. */

export type Level = 'debug' | 'info' | 'warn' | 'error';

export type LogRecord = {
  t: number;
  level: Level;
  msg: string;
  ctx?: Record<string, unknown>;
};

const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Ring buffer logger with level filtering. */
export class Logger {
  private buf: LogRecord[] = [];
  private readonly cap: number;
  private readonly minLevel: number;

  constructor(opts: { cap?: number; minLevel?: Level } = {}) {
    this.cap = opts.cap ?? 500;
    this.minLevel = LEVEL_ORDER[opts.minLevel ?? 'info'];
  }

  log(level: Level, msg: string, ctx?: Record<string, unknown>): void {
    if (LEVEL_ORDER[level] < this.minLevel) return;
    this.buf.push({ t: Date.now(), level, msg, ctx });
    if (this.buf.length > this.cap) this.buf.splice(0, this.buf.length - this.cap);
    if (LEVEL_ORDER[level] >= LEVEL_ORDER.warn && typeof console !== 'undefined') {
      const c = console as { warn?: unknown; error?: unknown };
      if (level === 'error' && typeof c.error === 'function') (c.error as Function)(`[${level}] ${msg}`, ctx ?? '');
      else if (typeof c.warn === 'function') (c.warn as Function)(`[${level}] ${msg}`, ctx ?? '');
    }
  }

  debug(msg: string, ctx?: Record<string, unknown>) { this.log('debug', msg, ctx); }
  info(msg: string, ctx?: Record<string, unknown>) { this.log('info', msg, ctx); }
  warn(msg: string, ctx?: Record<string, unknown>) { this.log('warn', msg, ctx); }
  error(msg: string, ctx?: Record<string, unknown>) { this.log('error', msg, ctx); }

  recent(level?: Level, limit = 50): LogRecord[] {
    const rows = level ? this.buf.filter((r) => r.level === level) : this.buf;
    return rows.slice(-limit);
  }

  clear(): void { this.buf = []; }

  summary(): { total: number; byLevel: Record<Level, number>; lastError: LogRecord | null } {
    const byLevel: Record<Level, number> = { debug: 0, info: 0, warn: 0, error: 0 };
    for (const r of this.buf) byLevel[r.level]++;
    const errors = this.buf.filter((r) => r.level === 'error');
    return { total: this.buf.length, byLevel, lastError: errors[errors.length - 1] ?? null };
  }
}

/** Counter / gauge / histogram registry. */
export class Metrics {
  private counters = new Map<string, number>();
  private gauges = new Map<string, number>();
  private histograms = new Map<string, number[]>();

  inc(name: string, value = 1): void {
    this.counters.set(name, (this.counters.get(name) ?? 0) + value);
  }

  setGauge(name: string, value: number): void {
    this.gauges.set(name, value);
  }

  observe(name: string, value: number): void {
    let arr = this.histograms.get(name);
    if (!arr) {
      arr = [];
      this.histograms.set(name, arr);
    }
    arr.push(value);
    if (arr.length > 1000) arr.shift();
  }

  counter(name: string): number {
    return this.counters.get(name) ?? 0;
  }

  gauge(name: string): number | undefined {
    return this.gauges.get(name);
  }

  percentiles(name: string, ps: number[]): Record<string, number> {
    const arr = [...(this.histograms.get(name) ?? [])].sort((a, b) => a - b);
    const out: Record<string, number> = {};
    if (arr.length === 0) {
      for (const p of ps) out[`p${p}`] = 0;
      return out;
    }
    for (const p of ps) {
      const idx = Math.min(arr.length - 1, Math.max(0, Math.ceil((p / 100) * arr.length) - 1));
      out[`p${p}`] = arr[idx];
    }
    return out;
  }

  snapshot(): {
    counters: Record<string, number>;
    gauges: Record<string, number>;
    histograms: Record<string, { count: number; p50: number; p95: number; p99: number }>;
  } {
    const counters: Record<string, number> = {};
    for (const [k, v] of this.counters) counters[k] = v;
    const gauges: Record<string, number> = {};
    for (const [k, v] of this.gauges) gauges[k] = v;
    const histograms: Record<string, { count: number; p50: number; p95: number; p99: number }> = {};
    for (const k of this.histograms.keys()) {
      const pct = this.percentiles(k, [50, 95, 99]);
      histograms[k] = {
        count: (this.histograms.get(k) ?? []).length,
        p50: pct.p50, p95: pct.p95, p99: pct.p99
      };
    }
    return { counters, gauges, histograms };
  }

  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
  }
}

/** Time an async fn, record duration, count failures. Rethrows errors. */
export async function timed<T>(
  metrics: Metrics,
  name: string,
  fn: () => Promise<T>
): Promise<T> {
  const start = Date.now();
  try {
    const out = await fn();
    metrics.inc(`${name}.ok`);
    return out;
  } catch (err) {
    metrics.inc(`${name}.error`);
    throw err;
  } finally {
    metrics.observe(`${name}.ms`, Date.now() - start);
  }
}

/** Process-level singletons for app wiring. */
const envLevel = (typeof process !== 'undefined' && process.env?.LOG_LEVEL) || 'info';
export const appLogger = new Logger({ cap: 1000, minLevel: envLevel as Level });
export const appMetrics = new Metrics();

/** Sliding-window error counter for alerting rules. */
export class ErrorRate {
  private hits: number[] = [];
  private readonly windowMs: number;

  constructor(windowMs = 5 * 60_000) {
    this.windowMs = windowMs;
  }

  hit(now = Date.now()): void {
    this.hits.push(now);
    this.prune(now);
  }

  rate(now = Date.now()): number {
    this.prune(now);
    return this.hits.length;
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs;
    while (this.hits.length && this.hits[0] < cutoff) this.hits.shift();
  }

  shouldAlert(threshold = 20, now = Date.now()): boolean {
    return this.rate(now) >= threshold;
  }
}
