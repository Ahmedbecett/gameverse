import { Pool } from 'pg';

/* Single pooled connection, server-side only. The connection string never reaches the browser. */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 6,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000
});

export type Row = Record<string, any>;

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const r = await pool.query(text, params as any[]);
  return r.rows as T[];
}
export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}
export async function exec(text: string, params: unknown[] = []): Promise<void> {
  await pool.query(text, params as any[]);
}

/* Fixed-window rate limit backed by Postgres so it survives serverless restarts. */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  await pool.query(`DELETE FROM gameverse.rate_limits WHERE ts < now() - interval '1 day'`);
  const r = await pool.query(
    `SELECT count(*)::int AS n FROM gameverse.rate_limits WHERE key = $1 AND ts > now() - make_interval(secs => $2)`,
    [key, windowSeconds]
  );
  if ((r.rows[0]?.n ?? 0) >= max) return false;
  await pool.query(`INSERT INTO gameverse.rate_limits (key) VALUES ($1)`, [key]);
  return true;
}
