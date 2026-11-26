import { Pool, type PoolClient } from 'pg';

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

/** All statements in a unit of work use the same pooled connection. */
export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

/* Serialize each key so concurrent requests cannot pass the limit together. */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
    const r = await client.query(
      `SELECT count(*)::int AS n FROM gameverse.rate_limits WHERE key = $1 AND ts > now() - make_interval(secs => $2)`,
      [key, windowSeconds]
    );
    if ((r.rows[0]?.n ?? 0) >= max) return false;
    await client.query(`INSERT INTO gameverse.rate_limits (key) VALUES ($1)`, [key]);
    if (Math.random() < 0.01) await client.query(`DELETE FROM gameverse.rate_limits WHERE ts < now() - interval '1 day'`);
    return true;
  });
}
