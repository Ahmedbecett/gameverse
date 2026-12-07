import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }
// Let pg honour DATABASE_URL TLS options. Do not disable certificate validation.
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  for (const f of readdirSync('migrations').filter((name) => name.endsWith('.sql')).sort()) {
    await client.query('BEGIN');
    try {
      // Transaction-scoped lock works with transaction poolers and serializes runners.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('gameverse-migrations'))");
      await client.query(`CREATE TABLE IF NOT EXISTS gameverse_schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`);
      const done = await client.query('SELECT 1 FROM gameverse_schema_migrations WHERE name = $1', [f]);
      if (done.rowCount) console.log('skip', f);
      else {
        console.log('apply', f);
        await client.query(readFileSync(`migrations/${f}`, 'utf8'));
        await client.query('INSERT INTO gameverse_schema_migrations (name) VALUES ($1)', [f]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
  console.log('migrations complete');
} finally { await client.end(); }
