import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }
const client = new pg.Client({ connectionString: url, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } });
await client.connect();
await client.query(`CREATE TABLE IF NOT EXISTS gameverse_schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`).catch(async () => {
  await client.query('CREATE SCHEMA IF NOT EXISTS gameverse');
  await client.query(`CREATE TABLE IF NOT EXISTS gameverse_schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`);
});
const files = readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
for (const f of files) {
  const done = await client.query('SELECT 1 FROM gameverse_schema_migrations WHERE name = $1', [f]);
  if (done.rowCount) { console.log('skip', f); continue; }
  console.log('apply', f);
  await client.query(readFileSync(`migrations/${f}`, 'utf8'));
  await client.query('INSERT INTO gameverse_schema_migrations (name) VALUES ($1)', [f]);
}
await client.end();
console.log('migrations complete');
